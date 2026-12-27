#!/usr/bin/env node
/**
 * Stage the eight Xiamen 1943 aerial candidate JPEGs into the gitignored
 * local-only directory that `tests/v2/xiamen-aerial.test.mjs` asserts against.
 *
 * The pixels never enter Git (see `assetPolicy: LOCAL ONLY — PIXELS NOT IN GIT`
 * in v2/config/xiamen1943Aerial.ts and .gitignore `/.local/aerial-poc/`), so a
 * fresh clone has metadata but no pixels. This script copies them from wherever
 * the maintainer keeps the candidate archive and then proves every copy against
 * the manifest's own `bytes` + `sha256`, so a half-copied or wrong-revision file
 * cannot silently pass.
 *
 * Usage:
 *   npm run stage:xiamen-poc                       # auto-discover a source dir
 *   npm run stage:xiamen-poc -- --from <dir>       # explicit source dir
 *   npm run stage:xiamen-poc -- --check            # verify only, never copy
 *   npm run stage:xiamen-poc -- --help
 *
 * Source resolution order: --from <dir> → $XIAMEN_POC_SOURCE → sibling
 * checkouts of this repo that already contain the eight files.
 *
 * Exit codes:
 *   0  all eight files staged (or already staged) and verified
 *   1  source found but a file is missing, wrong size or wrong sha256
 *   2  no usable source directory: the original candidate pixels must be
 *      supplied manually
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..');
const MANIFEST_PATH = path.join(PROJECT_ROOT, 'public', 'research', 'xiamen-1943', 'manifest.json');
const EXPECTED_PHOTO_COUNT = 8;
const EXIT_OK = 0;
const EXIT_VERIFY_FAILED = 1;
const EXIT_NO_SOURCE = 2;

const HELP = `stage-xiamen-poc — stage the local-only Xiamen 1943 aerial candidate pixels

The eight source JPEGs are NOT in Git (assetPolicy: LOCAL ONLY — PIXELS NOT IN GIT,
.gitignore: /.local/aerial-poc/). This script copies them into
\`.local/aerial-poc/xiamen/\` and verifies each file against
public/research/xiamen-1943/manifest.json (bytes + sha256).

  node scripts/stage-xiamen-poc.mjs [--from <dir>] [--check] [--help]

  --from <dir>   directory holding the eight amoy-1943-11-22-set-{a,b}-NN.jpg files
  --check        verify the destination only; copy nothing, exit non-zero on drift
  --help         print this text

Without --from the script honours $XIAMEN_POC_SOURCE, then looks for a sibling
checkout of this repository whose .local/aerial-poc/xiamen already holds all
eight files.`;

function argValue(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) {
    console.error(`${name} requires a directory argument`);
    process.exit(EXIT_NO_SOURCE);
  }
  return value;
}

function basenameOf(localAssetPath) {
  return path.basename(localAssetPath.replaceAll('\\', '/'));
}

function toPosix(value) {
  return path.relative(PROJECT_ROOT, value).replaceAll('\\', '/');
}

async function sha256Of(filePath) {
  return createHash('sha256').update(await readFile(filePath)).digest('hex');
}

/** @returns {Promise<string[]>} list of problems (empty when the file is valid) */
async function verifyFile(filePath, photo) {
  if (!existsSync(filePath)) return [`missing file: ${toPosix(filePath)}`];
  const info = await stat(filePath);
  const problems = [];
  if (info.size !== photo.bytes) {
    problems.push(`${photo.id}: bytes ${info.size} != manifest ${photo.bytes}`);
  }
  const digest = await sha256Of(filePath);
  if (digest !== photo.sha256) {
    problems.push(`${photo.id}: sha256 ${digest} != manifest ${photo.sha256}`);
  }
  return problems;
}

async function holdsAllPixels(dir, photos) {
  if (!existsSync(dir)) return false;
  for (const photo of photos) {
    if (!existsSync(path.join(dir, basenameOf(photo.localAssetPath)))) return false;
  }
  return true;
}

/** Sibling checkouts of this repo that already staged the pixels. */
async function discoverSourceCandidates(photos) {
  const candidates = [];
  const parent = path.dirname(PROJECT_ROOT);
  let siblings = [];
  try {
    siblings = await readdir(parent, { withFileTypes: true });
  } catch {
    siblings = [];
  }
  for (const entry of siblings.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const candidate = path.join(parent, entry.name, '.local', 'aerial-poc', 'xiamen');
    if (candidate === path.join(PROJECT_ROOT, '.local', 'aerial-poc', 'xiamen')) continue;
    if (await holdsAllPixels(candidate, photos)) candidates.push(candidate);
  }
  return candidates;
}

function noSourceMessage(photos, destDir) {
  const wanted = photos.map(photo => `    ${basenameOf(photo.localAssetPath)}`).join('\n');
  return [
    'STAGING REQUIRED — the original Xiamen candidate pixels must be supplied manually.',
    '',
    'These eight JPEGs are LOCAL ONLY (assetPolicy: "LOCAL ONLY — PIXELS NOT IN GIT")',
    'and are excluded by .gitignore (/.local/aerial-poc/), so no clone contains them.',
    '',
    `    destination : ${toPosix(destDir)}/`,
    '    required files:',
    wanted,
    '',
    'Obtain the eight candidate JPEGs (user-supplied archive, backup disk, or another',
    'checkout of this repository that already staged them) and re-run:',
    '',
    '    npm run stage:xiamen-poc -- --from <directory-with-those-8-jpgs>',
    '',
    'Nothing was copied. Metadata, manifest and the public research directory are untouched.',
  ].join('\n');
}

async function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log(HELP);
    return EXIT_OK;
  }

  const checkOnly = process.argv.includes('--check') || process.argv.includes('--verify-only');
  const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
  const photos = Array.isArray(manifest.photos) ? manifest.photos : [];
  if (photos.length !== EXPECTED_PHOTO_COUNT) {
    console.error(`manifest photos length ${photos.length} != expected ${EXPECTED_PHOTO_COUNT} (${toPosix(MANIFEST_PATH)})`);
    return EXIT_VERIFY_FAILED;
  }

  const destDir = path.join(PROJECT_ROOT, manifest.localAssetRoot);
  const resolvedDestRoot = path.resolve(destDir);
  if (!resolvedDestRoot.startsWith(path.resolve(PROJECT_ROOT) + path.sep)) {
    console.error(`refusing to write outside the project root: ${resolvedDestRoot}`);
    return EXIT_VERIFY_FAILED;
  }

  // --- already staged? that alone is a success, even without a source dir ---
  const pending = [];
  const alreadyStaged = [];
  for (const photo of photos) {
    const destination = path.join(PROJECT_ROOT, photo.localAssetPath);
    const problems = await verifyFile(destination, photo);
    if (problems.length === 0) alreadyStaged.push(photo.id);
    else pending.push({ photo, destination });
  }

  if (pending.length === 0) {
    console.log(`OK — all ${photos.length} Xiamen candidate pixels already staged and verified in ${toPosix(destDir)}/`);
    return EXIT_OK;
  }

  if (checkOnly) {
    console.error(`FAILED — ${pending.length}/${photos.length} files missing or drifted in ${toPosix(destDir)}/`);
    for (const { photo, destination } of pending) {
      for (const problem of await verifyFile(destination, photo)) console.error(`  - ${problem}`);
    }
    console.error('');
    console.error('Stage them with:  npm run stage:xiamen-poc -- --from <directory-with-those-8-jpgs>');
    return EXIT_VERIFY_FAILED;
  }

  // --- resolve source ---
  let sourceDir;
  const explicit = argValue('--from') ?? process.env.XIAMEN_POC_SOURCE;
  if (explicit) {
    sourceDir = path.resolve(explicit);
    if (!existsSync(sourceDir)) {
      console.error(noSourceMessage(photos, destDir));
      console.error('');
      console.error(`--from directory does not exist: ${sourceDir}`);
      return EXIT_NO_SOURCE;
    }
  } else {
    const candidates = await discoverSourceCandidates(photos);
    sourceDir = candidates[0];
    if (!sourceDir) {
      console.error(noSourceMessage(photos, destDir));
      return EXIT_NO_SOURCE;
    }
    console.log(`source: ${sourceDir} (auto-discovered sibling checkout)`);
  }

  if (path.resolve(sourceDir) === resolvedDestRoot) {
    console.error(`source and destination are the same directory: ${sourceDir}`);
    console.error('Pass --from with a directory that actually holds the original candidate JPEGs.');
    return EXIT_NO_SOURCE;
  }

  await mkdir(destDir, { recursive: true });

  const copied = [];
  const problems = [];
  for (const { photo, destination } of pending) {
    const source = path.join(sourceDir, basenameOf(photo.localAssetPath));
    if (!existsSync(source)) {
      problems.push(`${photo.id}: source missing: ${source}`);
      continue;
    }
    await copyFile(source, destination);
    const fileProblems = await verifyFile(destination, photo);
    if (fileProblems.length > 0) problems.push(...fileProblems);
    else copied.push(photo.id);
  }

  console.log(`source : ${sourceDir}`);
  console.log(`target : ${toPosix(destDir)}/`);
  console.log(`copied : ${copied.length}/${pending.length}${alreadyStaged.length ? ` (already staged: ${alreadyStaged.length})` : ''}`);

  if (problems.length > 0) {
    console.error('');
    console.error(`FAILED — ${problems.length} problem(s); staged copies do not match the manifest:`);
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error('');
    console.error('Fix or replace the offending source files and re-run; do not relax the manifest or the test.');
    return EXIT_VERIFY_FAILED;
  }

  console.log(`OK — ${photos.length}/${photos.length} files match manifest bytes + sha256`);
  return EXIT_OK;
}

main()
  .then(code => {
    process.exitCode = code;
  })
  .catch(error => {
    console.error(error instanceof Error ? error.stack ?? error.message : String(error));
    process.exitCode = EXIT_VERIFY_FAILED;
  });
