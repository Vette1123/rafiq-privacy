#!/usr/bin/env node
// Stage everything the app downloads into .cdn-dist for the Worker to serve:
//   audio/, fonts/          from this repo
//   mosques/                map tiles, written by cdn/mosques.mjs
//   recitations/            the .mp3 files of Vette1123/rafiq-recitations
//                           (--recitations <checkout>, default ../rafiq-recitations)
//   mushafs/v1/<book>/      page images from the release `mushafs-v1`, unpacked
//                           (--mushafs <dir>, default _mushafs)
// The site pages are not here: mohamedgado.com serves them. Fails before a deploy
// Cloudflare would refuse.
//
// Every audio file's size goes in MANIFEST; one over PART bytes is also cut into parts
// under /_parts/, which the Worker reads to stitch it back (cdn/worker.mjs).
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

import { BOOKS } from './mushafs.mjs';
import { AUDIO, HASHES, MANIFEST, PART, partPath } from './parts.mjs';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, '.cdn-dist');
const MAX_FILES = 20_000; // free plan, per Worker version
const MAX_BYTES = 25 * 1024 * 1024; // per asset, every plan

export function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue; // .git, .nojekyll
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

/** Every served file: its path on the CDN (`audio/…`, no leading slash) and on disk. */
export function sources(argv = process.argv.slice(2)) {
  const at = argv.indexOf('--recitations');
  const rec = at >= 0 ? argv[at + 1] : join(ROOT, '..', 'rafiq-recitations');
  const atBooks = argv.indexOf('--mushafs');
  const books = atBooks >= 0 ? argv[atBooks + 1] : join(ROOT, '_mushafs');
  const trees = [
    ['audio', join(ROOT, 'audio'), () => true],
    ['fonts', join(ROOT, 'fonts'), () => true],
    ['mosques', join(ROOT, 'mosques'), (f) => f.endsWith('.json')],
    ['recitations', rec, (f) => f.endsWith('.mp3')],
    ['mushafs/v1', books, (f) => f.endsWith('.png')],
  ];
  // The app's minimum supported versions (rafiq lib/updates/minVersion.ts).
  // cdn/app-config.json is served at /config.json. Not named config.json on disk: cf detects a
  // config.json as a Hugo site and runs hugo instead of building the Worker.
  const config = { path: 'config.json', file: join(ROOT, 'cdn', 'app-config.json') };
  return [
    config,
    ...trees.flatMap(([top, dir, keep]) =>
      [...walk(dir)]
        .filter(keep)
        .map((file) => ({ path: `${top}/${relative(dir, file).split(sep).join('/')}`, file }))
    ),
  ];
}

/**
 * What is missing from the muṣḥaf pages. A deploy replaces the whole site, so staging without
 * them would take a book away from everyone reading it.
 */
export function missingPages(paths) {
  const have = new Set(paths);
  return Object.entries(BOOKS)
    .filter(([, b]) => b.kind !== 'naskh') // its pages load from quran.com's own host
    .flatMap(([id, b]) =>
      Array.from({ length: b.pages }, (_, i) => `mushafs/v1/${id}/${String(i + 1).padStart(3, '0')}.png`)
    )
    .filter((p) => !have.has(p));
}

// Fonts and config.json: audio answers from the Worker, which sets its own headers.
export const HEADERS =
  '/*\n  Cache-Control: public, max-age=86400\n  Access-Control-Allow-Origin: *\n' +
  // A font's path carries its version (fonts/qcf-marks/v1), so its bytes never change.
  '/fonts/*\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable\n' +
  '/mushafs/*\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable\n' +
  // Five minutes, so a raised minimum version reaches phones within the hour.
  '/config.json\n  ! Cache-Control\n  Cache-Control: public, max-age=300\n';

function put(rel, buf) {
  const dest = join(OUT, rel);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, buf);
}

if (import.meta.main ?? process.argv[1]?.endsWith('stage.mjs')) {
  rmSync(OUT, { recursive: true, force: true });
  const list = sources();
  if (!list.some((s) => s.path.startsWith('recitations/'))) {
    throw new Error('no recitations found: pass --recitations <rafiq-recitations checkout>');
  }
  const missing = missingPages(list.map((s) => s.path));
  if (missing.length) {
    throw new Error(`${missing.length} muṣḥaf pages missing (${missing[0]}…): gh release download mushafs-v1 -p '*.tar'`);
  }
  const sizes = {};
  const hashes = {};
  let assets = 0;
  let bytes = 0;
  for (const { path, file } of list) {
    const size = statSync(file).size;
    bytes += size;
    const isAudio = AUDIO.includes(path.split('/')[0]);
    if (isAudio) sizes[`/${path}`] = size; // the Worker's only source for a file's size
    if (isAudio) hashes[`/${path}`] = createHash('sha256').update(readFileSync(file)).digest('hex');
    if (isAudio && size > PART) {
      const buf = readFileSync(file);
      for (let i = 0; i * PART < size; i++) {
        put(partPath(`/${path}`, i).slice(1), buf.subarray(i * PART, (i + 1) * PART));
        assets += 1;
      }
      continue;
    }
    if (size > MAX_BYTES) throw new Error(`${path} is ${size} bytes, over 25 MiB`);
    mkdirSync(dirname(join(OUT, path)), { recursive: true });
    copyFileSync(file, join(OUT, path));
    assets += 1;
  }
  if (assets + 3 > MAX_FILES) throw new Error(`${assets} assets, over the ${MAX_FILES} a version allows`);
  writeFileSync(join(OUT, '_headers'), HEADERS);
  put(MANIFEST.slice(1), JSON.stringify(sizes));
  put(HASHES.slice(1), JSON.stringify(hashes));
  console.log(
    `staged ${list.length} files (${(bytes / 1048576).toFixed(1)} MB) as ${assets} assets; ` +
      `${Object.values(sizes).filter((n) => n > PART).length} split into ${PART / 1048576} MiB parts`
  );
}
