// ============================================================
// head 標籤稽核：<html lang> / rel=alternate hreflang / rel=canonical
// 用途：部署前驗收與回歸檢查，量化「三語互指是否正確」。
// 用法：node scripts/quality/head-tag-audit.mjs [distRoot] [--json]
// 報告 only（永遠 exit 0）；要做成閘門請在外層解析 JSON 後自行判定。
// ============================================================
import fs from 'node:fs';
import path from 'node:path';

const BASE = '/1949-guningtou';
const ORIGIN = 'https://clairesun6767.github.io';
const HREFLANG_TO_LANG = { 'zh-Hant': 'zh-tw', 'zh-Hans': 'zh-cn', en: 'en', 'x-default': 'zh-tw' };

// hreflang/canonical 的 href 允許相對路徑或完整絕對 URL，比對一律以 pathname 為準
// （Google 要求 hreflang 用絕對 URL；工具不能因為寫法正確就誤判成錯指）。
function hrefPathname(href) {
  if (!href) return null;
  try {
    return new URL(href, ORIGIN).pathname;
  } catch {
    return null;
  }
}

const args = process.argv.slice(2);
const jsonOnly = args.includes('--json');
const distRoot = path.resolve(args.find((arg) => !arg.startsWith('--')) ?? 'dist');

function walk(directory, collected = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(absolute, collected);
    else if (entry.isFile() && entry.name.endsWith('.html')) collected.push(absolute);
  }
  return collected;
}

function urlPathFor(file) {
  const relative = path.relative(distRoot, file).split(path.sep).join('/');
  return relative === 'index.html' ? '/' : `/${relative.replace(/index\.html$/, '')}`;
}

function readTags(html) {
  const hreflang = [...html.matchAll(/<link[^>]*rel="alternate"[^>]*>/gi)]
    .map((match) => ({
      hreflang: match[0].match(/hreflang="([^"]*)"/i)?.[1] ?? null,
      href: match[0].match(/href="([^"]*)"/i)?.[1] ?? null,
    }))
    .filter((tag) => tag.hreflang);
  const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i)?.[1]
    ?? html.match(/<link[^>]*href="([^"]*)"[^>]*rel="canonical"/i)?.[1]
    ?? null;
  return { hreflang, canonical };
}

if (!fs.existsSync(distRoot)) {
  console.error(`dist 目錄不存在：${distRoot}（先跑 npm run build）`);
  process.exit(2);
}

const rows = walk(distRoot).map((file) => {
  const html = fs.readFileSync(file, 'utf8');
  const urlPath = urlPathFor(file);
  const lang = urlPath.split('/')[1] ?? '';
  const suffix = urlPath.split('/').slice(2).join('/');
  const { hreflang, canonical } = readTags(html);
  return {
    urlPath,
    lang,
    suffix,
    htmlLang: html.match(/<html[^>]*\blang="([^"]*)"/i)?.[1] ?? null,
    hreflang,
    canonical,
  };
});

const withHreflang = rows.filter((row) => row.hreflang.length > 0);
const wrongTargets = [];
const missingTargetFiles = [];

for (const row of withHreflang) {
  for (const tag of row.hreflang) {
    const otherLang = HREFLANG_TO_LANG[tag.hreflang];
    const expected = otherLang ? `${BASE}/${otherLang}/${row.suffix}` : null;
    const hrefPath = hrefPathname(tag.href);
    if (expected && hrefPath !== expected) {
      wrongTargets.push({ urlPath: row.urlPath, hreflang: tag.hreflang, got: tag.href, expected });
    }
    const relative = (hrefPath ?? '').replace(BASE, '').replace(/^\/+/, '');
    const targetFile = relative.endsWith('/') || relative === ''
      ? path.join(distRoot, relative, 'index.html')
      : path.join(distRoot, relative);
    if (!fs.existsSync(targetFile)) missingTargetFiles.push({ urlPath: row.urlPath, href: tag.href });
  }
}

// canonical 必須指自己（不得指語言首頁或他頁），且應為完整絕對 URL。
const canonicalWrong = rows
  .filter((row) => row.canonical)
  .map((row) => ({ row, expected: `${BASE}${row.urlPath}`.replace(/\/{2,}/g, '/') }))
  .filter(({ row, expected }) => hrefPathname(row.canonical) !== expected);


const summary = {
  distRoot,
  totalHtml: rows.length,
  perLang: {
    'zh-tw': rows.filter((row) => row.lang === 'zh-tw').length,
    'zh-cn': rows.filter((row) => row.lang === 'zh-cn').length,
    en: rows.filter((row) => row.lang === 'en').length,
    other: rows.filter((row) => !['zh-tw', 'zh-cn', 'en'].includes(row.lang)).length,
  },
  withHtmlLang: rows.filter((row) => row.htmlLang).length,
  withHreflang: withHreflang.length,
  withoutHreflang: rows.length - withHreflang.length,
  withCanonical: rows.filter((row) => row.canonical).length,
  withoutCanonical: rows.filter((row) => !row.canonical).length,
  hreflangWrongTargetCount: wrongTargets.length,
  hreflangWrongTargetDistinctPages: new Set(wrongTargets.map((target) => target.urlPath)).size,
  hreflangTargetFileMissing: missingTargetFiles.length,
  hreflangRelativeHrefPages: withHreflang.filter((row) => row.hreflang.some((tag) => !/^https?:\/\//.test(tag.href ?? ''))).length,
  canonicalWrongTargetCount: canonicalWrong.length,
  canonicalWrongTargetPages: canonicalWrong.map(({ row, expected }) => ({ urlPath: row.urlPath, got: row.canonical, expected })),
  canonicalRelativeHrefPages: rows.filter((row) => row.canonical && !/^https?:\/\//.test(row.canonical)).length,
  pagesWithoutHreflang: rows.filter((row) => row.hreflang.length === 0).map((row) => row.urlPath),
  wrongTargetSamples: wrongTargets.slice(0, 5),
};

if (jsonOnly) {
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

console.log(`dist: ${distRoot}`);
console.log(`HTML 頁數: ${summary.totalHtml}（zh-tw ${summary.perLang['zh-tw']} / zh-cn ${summary.perLang['zh-cn']} / en ${summary.perLang.en} / 其他 ${summary.perLang.other}）`);
console.log(`<html lang> 有值: ${summary.withHtmlLang}/${summary.totalHtml}`);
console.log(`有 hreflang: ${summary.withHreflang}/${summary.totalHtml}（缺 ${summary.withoutHreflang}）`);
console.log(`有 canonical: ${summary.withCanonical}/${summary.totalHtml}（缺 ${summary.withoutCanonical}）`);
console.log(`hreflang 指錯同頁他語版本: ${summary.hreflangWrongTargetCount} 個標籤 / ${summary.hreflangWrongTargetDistinctPages} 頁`);
console.log(`hreflang 目標檔不存在: ${summary.hreflangTargetFileMissing}`);
console.log(`hreflang 使用相對路徑的頁數: ${summary.hreflangRelativeHrefPages}`);
console.log(`canonical 指錯自身頁面: ${summary.canonicalWrongTargetCount}`);
console.log(`canonical 使用相對路徑的頁數: ${summary.canonicalRelativeHrefPages}`);
if (summary.canonicalWrongTargetPages.length > 0) {
  console.log('\ncanonical 指錯樣本：');
  for (const page of summary.canonicalWrongTargetPages.slice(0, 5)) {
    console.log(`  ${page.urlPath} got=${page.got} expected=${page.expected}`);
  }
}
if (summary.pagesWithoutHreflang.length > 0) {
  console.log(`\n無 hreflang 的頁面（${summary.pagesWithoutHreflang.length}）：`);
  for (const page of summary.pagesWithoutHreflang) console.log(`  ${page}`);
}
if (summary.wrongTargetSamples.length > 0) {
  console.log('\n指錯樣本：');
  for (const sample of summary.wrongTargetSamples) {
    console.log(`  ${sample.urlPath} [${sample.hreflang}] got=${sample.got} expected=${sample.expected}`);
  }
}
