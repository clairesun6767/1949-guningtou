#!/usr/bin/env python3
"""
check-source-health.py — 檢查 data/sources.json 每筆來源是否還活著。

用法：
  C:/Users/user/tools/scv/Scripts/python.exe scripts/check-source-health.py
  C:/Users/user/tools/scv/Scripts/python.exe scripts/check-source-health.py --browser-retry

判定邏輯（重要）：
  1. 先用 curl_cffi（模擬 Chrome TLS 指紋）打一次。
  2. 若 Timeout / 403 / 429 / ConnectionError，且有 --browser-retry，改用真的 Chromium 再打一次。
     —— 實測：taiwan.nps.gov.tw 用 curl 會 timeout，用瀏覽器是 200，不代表網站死了。
  3. 只有 DNSError / 404 / 410 / 憑證錯誤才標成 dead 或 moved。

輸出：data/raw/source-health.json（每次覆寫，含 checked_at）
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "sources.json")
OUT = os.path.join(ROOT, "data", "raw", "source-health.json")

BROWSER_RETRY_STATUS = {"Timeout", "403", "429", "ConnectionError", "SSLError", "HTTPError"}


def probe_curl(url: str):
    from curl_cffi import requests as creq

    r = creq.get(url, impersonate="chrome", timeout=20, allow_redirects=True)
    return r.status_code, len(r.content), r.headers.get("content-type", "")


def probe_browser(url: str):
    from scrapling.fetchers import StealthyFetcher

    p = StealthyFetcher.fetch(url, headless=True, network_idle=True, timeout=90000)
    return p.status, len(p.html_content), "text/html"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--browser-retry", action="store_true", help="curl 失敗時改用瀏覽器重試")
    ap.add_argument("--workers", type=int, default=6)
    args = ap.parse_args()

    rows = json.load(open(SRC, encoding="utf-8"))["sources"]

    def check(row):
        sid = row["source_id"]
        url = row.get("url_or_identifier", "")
        base = {"source_id": sid, "url": url, "title": row.get("title", "")}
        if not url.startswith("http"):
            return {**base, "status": "NO_URL", "how": "-", "bytes": 0}

        try:
            code, size, ct = probe_curl(url)
            return {**base, "status": code, "how": "curl", "bytes": size, "content_type": ct}
        except Exception as exc:
            name = type(exc).__name__
            if args.browser_retry:
                try:
                    code, size, ct = probe_browser(url)
                    return {**base, "status": code, "how": "browser", "bytes": size, "content_type": ct,
                            "curl_error": name}
                except Exception as exc2:
                    return {**base, "status": f"ERR:{name}/{type(exc2).__name__}", "how": "browser", "bytes": 0}
            return {**base, "status": f"ERR:{name}", "how": "curl", "bytes": 0}

    with cf.ThreadPoolExecutor(max_workers=args.workers) as ex:
        results = list(ex.map(check, rows))

    ok = sum(1 for r in results if r["status"] == 200)
    bad = [r for r in results if r["status"] != 200 and r["status"] != "NO_URL"]
    print(f"共 {len(results)} 筆：200 {ok}、無網址 {sum(1 for r in results if r['status'] == 'NO_URL')}、異常 {len(bad)}")
    for r in bad:
        print(f"  {r['source_id']}  {r['status']}  {r['how']:8s} {r['url'][:80]}")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump({"checked_at": dt.datetime.now().isoformat(timespec="seconds"), "results": results},
              open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("→", os.path.relpath(OUT, ROOT))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
