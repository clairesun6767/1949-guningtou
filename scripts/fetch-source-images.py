#!/usr/bin/env python3
"""
fetch-source-images.py — 依 data/sources.json 抓取來源頁面的圖片，落地並產生 manifest。

用法（必須用裝了 scrapling 的 Python）：
  C:/Users/user/tools/scv/Scripts/python.exe scripts/fetch-source-images.py --dry-run
  C:/Users/user/tools/scv/Scripts/python.exe scripts/fetch-source-images.py --only SRC-0001
  C:/Users/user/tools/scv/Scripts/python.exe scripts/fetch-source-images.py --limit 40 --solve-cloudflare

輸出：
  data/raw/images/<source_id>/001.jpg …
  data/raw/images/<source_id>/manifest.json

原則（對齊 Battlefield_Database 規範）：
  - 只抓「已在 sources.json 登錄」的頁面，不自行擴張來源。
  - 每張圖都留 page_url / image_url / sha256 / bytes / fetched_at / usage_rights，可回溯。
  - 不覆寫既有檔案：同 sha256 直接跳過。
  - 每張圖間隔 1.5 秒，單頁預設上限 40 張，避免打爆公部門網站。
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import sys
import time
from urllib.parse import urljoin

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = os.path.join(ROOT, "data", "sources.json")
OUTBASE = os.path.join(ROOT, "data", "raw", "images")

IMG_ATTRS = ("data-src", "data-original", "data-lazy-src", "data-echo", "src")
SKIP_EXT = (".svg", ".gif", ".ico")


def load_sources(only: str | None):
    with open(SOURCES, encoding="utf-8") as fh:
        data = json.load(fh)
    rows = data["sources"]
    if only:
        rows = [r for r in rows if r["source_id"] in only.split(",")]
    return rows


def extract_img_urls(html: str, page_url: str):
    urls = []
    for m in re.finditer(r"<img[^>]+>", html, re.I):
        tag = m.group(0)
        for attr in IMG_ATTRS:
            mm = re.search(attr + r"\s*=\s*[\"']([^\"']+)[\"']", tag, re.I)
            if mm:
                u = urljoin(page_url, mm.group(1).strip())
                if u.startswith("http") and not u.split("?")[0].lower().endswith(SKIP_EXT):
                    urls.append(u)
                break
    # 去重、保序
    seen, out = set(), []
    for u in urls:
        if u not in seen:
            seen.add(u)
            out.append(u)
    return out


def fetch_page(url: str, solve_cloudflare: bool):
    from scrapling.fetchers import StealthyFetcher, Fetcher

    if solve_cloudflare:
        p = StealthyFetcher.fetch(url, headless=True, network_idle=True,
                                  solve_cloudflare=True, timeout=120000)
        return p.html_content, p.status
    try:
        f = Fetcher.get(url, impersonate="chrome", timeout=40)
        if f.status == 200 and len(f.html_content) > 2000:
            return f.html_content, f.status
    except Exception:
        pass
    p = StealthyFetcher.fetch(url, headless=True, network_idle=True, timeout=90000)
    return p.html_content, p.status


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="只處理指定 source_id，逗號分隔")
    ap.add_argument("--limit", type=int, default=40, help="單頁最多下載張數")
    ap.add_argument("--dry-run", action="store_true", help="只列出會抓幾張，不下載")
    ap.add_argument("--solve-cloudflare", action="store_true", help="遇到 Cloudflare 挑戰時嘗試破解（較慢）")
    ap.add_argument("--sleep", type=float, default=1.5)
    args = ap.parse_args()

    from curl_cffi import requests as creq

    rows = load_sources(args.only)
    print(f"sources: {len(rows)}")
    total_ok = total_skip = total_fail = 0

    for row in rows:
        sid = row["source_id"]
        url = row.get("url_or_identifier", "")
        if not url.startswith("http"):
            print(f"[skip] {sid} 無有效 URL")
            continue
        print(f"\n=== {sid} {url}")
        try:
            html, status = fetch_page(url, args.solve_cloudflare)
            imgs = extract_img_urls(html, url)
            if not imgs or len(html) < 20000:          # SPA／JS 渲染：改走瀏覽器
                from scrapling.fetchers import StealthyFetcher
                p = StealthyFetcher.fetch(url, headless=True, network_idle=True,
                                          solve_cloudflare=args.solve_cloudflare,
                                          timeout=120000)
                if len(p.html_content) > len(html):
                    html, status = p.html_content, p.status
        except Exception as exc:
            print(f"  page FAIL {type(exc).__name__}: {str(exc)[:120]}")
            total_fail += 1
            continue
        imgs = extract_img_urls(html, url)[: args.limit]
        print(f"  page {status}  html {len(html)}  图片 {len(imgs)}")
        if args.dry_run:
            for u in imgs[:5]:
                print("   -", u[:110])
            continue

        outdir = os.path.join(OUTBASE, sid)
        os.makedirs(outdir, exist_ok=True)
        man_path = os.path.join(outdir, "manifest.json")
        manifest = []
        if os.path.exists(man_path):
            with open(man_path, encoding="utf-8") as fh:
                manifest = json.load(fh)
        known = {m["sha256"] for m in manifest}

        for i, u in enumerate(imgs):
            try:
                r = creq.get(u, impersonate="chrome",
                             headers={"Referer": url,
                                      "Accept": "image/avif,image/webp,image/*,*/*;q=0.8"},
                             timeout=30)
            except Exception as exc:
                print(f"  [{i:02d}] ERR {type(exc).__name__}")
                total_fail += 1
                continue
            ct = (r.headers.get("content-type") or "").lower()
            if r.status_code != 200 or not ct.startswith("image"):
                print(f"  [{i:02d}] {r.status_code} {ct[:30]} {len(r.content)}B")
                total_fail += 1
                continue
            sha = hashlib.sha256(r.content).hexdigest()
            if sha in known:
                total_skip += 1
                continue
            ext = ct.split("/")[1].split(";")[0].replace("jpeg", "jpg")
            name = f"{len(manifest) + 1:03d}.{ext}"
            with open(os.path.join(outdir, name), "wb") as fh:
                fh.write(r.content)
            manifest.append({
                "file": name,
                "image_url": u,
                "page_url": url,
                "source_id": sid,
                "usage_rights": row.get("usage_rights", ""),
                "bytes": len(r.content),
                "sha256": sha,
                "fetched_at": dt.datetime.now().isoformat(timespec="seconds"),
            })
            known.add(sha)
            total_ok += 1
            time.sleep(args.sleep)

        with open(man_path, "w", encoding="utf-8") as fh:
            json.dump(manifest, fh, ensure_ascii=False, indent=2)
        print(f"  saved {len(manifest)} 張 → {os.path.relpath(outdir, ROOT)}")

    print(f"\n完成：新增 {total_ok}、已存在 {total_skip}、失敗 {total_fail}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
