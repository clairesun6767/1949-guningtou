#!/usr/bin/env node
// 上線前 dist 自檢：內部連結存在性、sitemap ↔ dist/html 一致性、三語 slug 齊全度。
// 只讀 dist/，不修改任何產物。用法：node scripts/check-dist.mjs [--verbose]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const BASE = '/1949-guningtou'; // 與 astro.config.mjs 的 BASE_PATH 同步
const VERBOSE = process.argv.includes('--verbose');

if (!fs.existsSync(DIST)) {
  console.error('dist/ not found — run `npm run build` first');
  process.exit(2);
}

/** 遞迴列出 dist 下所有檔案（相對 dist 的 posix 路徑，開頭帶 /） */
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(abs, out);
    else if (entry.isFile()) out.push('/' + path.relative(DIST, abs).split(path.sep).join('/'));
  }
  return out;
}

const allFiles = walk(DIST);
const fileSet = new Set(allFiles);
const htmlFiles = allFiles.filter((f) => f.endsWith('.html'));

const SKIP_SCHEMES = /^(?:[a-zA-Z][a-zA-Z0-9+.-]*:|\/\/)/; // 任何 scheme（http: mailto: tel: data: blob: …）與 protocol-relative

/** 把 HTML 內的引用值解析成 dist 內的相對路徑；非內部引用回 null */
function toInternalPath(fromPage, rawValue) {
  const value = rawValue.trim();
  if (!value || value.startsWith('#')) return null;
  if (SKIP_SCHEMES.test(value)) return null;
  let url;
  try {
    url = new URL(value, 'https://internal.invalid' + fromPage);
  } catch {
    return null;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    pathname = url.pathname;
  }
  // 同源絕對路徑必須落在 base path 底下，否則上線必定 404
  if (pathname === BASE) return '/';
  if (pathname.startsWith(BASE + '/')) return pathname.slice(BASE.length);
  if (value.startsWith('/')) return { outsideBase: pathname };
  return pathname; // 相對引用：new URL 已對 page 目錄解析
}

/** dist 內是否真的存在該路徑（目錄 → index.html；無副檔名 → 也試 /index.html） */
function existsInDist(relPath) {
  if (relPath === '/') return fileSet.has('/index.html');
  if (fileSet.has(relPath)) return true;
  if (relPath.endsWith('/')) return fileSet.has(relPath + 'index.html');
  if (fileSet.has(relPath + '/index.html')) return true;
  if (fileSet.has(relPath + '.html')) return true;
  return false;
}

const TAG_PATTERN = /<(a|link|script|img)\b([^>]*)>/gi;
const ATTR_PATTERN = /\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
const WANTED = { a: 'href', link: 'href', script: 'src', img: 'src' };

let linksChecked = 0;
const broken = [];
const outsideBase = [];

for (const page of htmlFiles) {
  const source = fs.readFileSync(path.join(DIST, page), 'utf8');
  for (const tagMatch of source.matchAll(TAG_PATTERN)) {
    const tag = tagMatch[1].toLowerCase();
    const want = WANTED[tag];
    const attrBlock = tagMatch[2];
    for (const attrMatch of attrBlock.matchAll(ATTR_PATTERN)) {
      if (attrMatch[1].toLowerCase() !== want) continue;
      const raw = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';
      const resolved = toInternalPath(page, raw);
      if (!resolved) continue;
      linksChecked += 1;
      if (typeof resolved === 'object') {
        outsideBase.push({ page, raw, target: resolved.outsideBase, tag });
        continue;
      }
      if (!existsInDist(resolved)) broken.push({ page, raw, target: resolved, tag });
    }
  }
}

// ---- sitemap ↔ dist/html 雙向比對 ----
const sitemapFiles = allFiles.filter((f) => /^\/sitemap-\d+\.xml$/.test(f) || f === '/sitemap.xml');
const sitemapPaths = new Set();
const locs = [];
for (const file of sitemapFiles) {
  const xml = fs.readFileSync(path.join(DIST, file), 'utf8');
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) locs.push({ file, url: m[1] });
}

const sitemapMissing = [];
for (const { url, file } of locs) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url).pathname);
  } catch {
    sitemapMissing.push({ url, file, reason: 'unparseable-url' });
    continue;
  }
  if (!pathname.startsWith(BASE + '/')) {
    sitemapMissing.push({ url, file, reason: 'outside-base' });
    continue;
  }
  const rel = pathname.slice(BASE.length) || '/';
  sitemapPaths.add(rel);
  if (!existsInDist(rel)) sitemapMissing.push({ url, file, reason: 'no-file' });
}

// 反向：dist 有 html 但 sitemap 沒列 —— 先排除 astro.config.mjs 的 filter 規則與站根 stub
// 與 astro.config.mjs 的 SITEMAP_EXCLUDED_PATTERNS 對齊（含語言前綴版本）
const NOT_INDEXABLE = [/^\/$/, /^\/index\.html$/, /^\/404(?:\.html)?$/, /^\/dev\//, /^\/v2\/region/, /\/research\/battle-map-editor\//];
const orphans = htmlFiles
  .map((f) => (f.endsWith('/index.html') ? f.slice(0, -'index.html'.length) : f))
  .filter((rel) => !NOT_INDEXABLE.some((re) => re.test(rel)))
  .filter((rel) => !sitemapPaths.has(rel) && !sitemapPaths.has(rel.replace(/\/$/, '')))
  .sort();

// ---- 三語 slug 齊全度 ----
const LANGS = ['zh-tw', 'zh-cn', 'en'];
const byLang = new Map(LANGS.map((l) => [l, new Set()]));
for (const file of htmlFiles) {
  const m = /^\/(zh-tw|zh-cn|en)(\/.*)$/.exec(file);
  if (!m) continue;
  const slug = m[2].endsWith('/index.html') ? m[2].slice(0, -'index.html'.length) : m[2];
  byLang.get(m[1]).add(slug);
}
const allSlugs = new Set([...LANGS.flatMap((l) => [...byLang.get(l)])]);
const missingTranslations = [];
for (const slug of [...allSlugs].sort()) {
  const lacking = LANGS.filter((l) => !byLang.get(l).has(slug));
  // 只在意「有任一語言存在但缺另一語言」的 slug；首頁 stub 不算
  if (lacking.length > 0 && lacking.length < LANGS.length) {
    missingTranslations.push({ slug, present: LANGS.filter((l) => !lacking.includes(l)), lacking });
  }
}

// ---- 報告 ----
const print = (line) => console.log(line);
print(`dist files=${allFiles.length} html=${htmlFiles.length} sitemap_files=${sitemapFiles.length}`);
print(`internal-links checked=${linksChecked} broken=${broken.length} outside_base=${outsideBase.length}`);
print(`sitemap urls=${locs.length} missing=${sitemapMissing.length} orphan_html=${orphans.length}`);
print(
  `lang-triplets slugs=${allSlugs.size} per-lang=${LANGS.map((l) => `${l}:${byLang.get(l).size}`).join(',')} incomplete=${missingTranslations.length}`
);

const limit = VERBOSE ? 1000 : 40;
const dump = (label, rows) => {
  if (rows.length === 0) return;
  print(`\n${label} (${rows.length}):`);
  for (const row of rows.slice(0, limit)) print('  ' + JSON.stringify(row));
  if (rows.length > limit) print(`  … ${rows.length - limit} more`);
};

dump('BROKEN', broken);
dump('OUTSIDE_BASE', outsideBase);
dump('SITEMAP_MISSING', sitemapMissing);
dump('ORPHAN_HTML', orphans.map((rel) => ({ rel })));
dump('LANG_INCOMPLETE', missingTranslations);

const failed = broken.length + outsideBase.length + sitemapMissing.length + orphans.length + missingTranslations.length;
print(`\nverdict=${failed === 0 ? 'PASS' : 'FAIL'}`);
process.exit(failed === 0 ? 0 : 1);
