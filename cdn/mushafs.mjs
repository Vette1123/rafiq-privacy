#!/usr/bin/env node
// Build the page images and page data of Rafiq's image muṣḥafs, for mushafs/v1/<book>/.
//
//   node cdn/mushafs.mjs --out _mushafs              # every book, every page
//   node cdn/mushafs.mjs --out d --book warsh --pages 1-3,50,604
//
// Runs in CI (.github/workflows/mushafs.yml), which keeps the result as a release, so the
// ~400 MB never crosses the owner's connection and never enters git. Writes per book:
//   <out>/<book>/NNN.png     ink on nothing, 16 levels of alpha: the app tints it to its theme
//   <out>/<book>/book.json   where every āyah sits (the app's assets/data/mushafs/<book>.json)
//
// book.json, coordinates in each image's own pixels, page p at index p-1:
//   size[p-1]  = [width, height]
//   lines[p-1] = [[y0, y1] | null, ...]                 line n's band, index n-1
//   segs[p-1]  = [sura, ayah, line, x0, x1, ...]        one āyah's run on one line, flat
//   heads[p-1] = [[y0, y1], ...]                        each surah title's rows
//   juz / hizb = the page each opens on
//   hafs[sura] = [from, to, ...]                        only for a riwāyah that counts its āyāt
//                differently: printed āyah n covers Ḥafṣ āyāt from..to (index 2(n-1)).
//                segs then carry the PRINTED number. A surah counted alike has no entry.
//
// Sources and terms:
//   quran.ws SVG pages (KFGQPC art, free for apps; polygons CC BY 4.0, waived in a product)
//   quran.ws ayah-map.json (CC BY 4.0, waived in a product)
//   files.quran.app Naskh ayahinfo db: layout only, the app loads its pages from there
//   github.com/legeRise/quran-indopak-ayah-coordinates (MIT): Taj Company, 16 lines
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SVG = 'https://cdn.quran.ws/svg/pages/v1.1.1';
const MAP = 'https://raw.githubusercontent.com/quran-ws/quran-text/main/data/ayah-map.json';
const TAJ = 'https://raw.githubusercontent.com/legeRise/quran-indopak-ayah-coordinates/HEAD/all_paras_150mb_pack';
const NASKH = 'https://files.quran.app/hafs/naskh';

/** The width every rendered page is drawn at; Shamarly's own is 1200 too. */
const WIDTH = 1200;
const VIEW_W = 345;
const VIEW_H = 550;
/** A line in viewBox units, a little under 550/15: the page keeps a margin above and below. */
export const LINE_H = 35.4;

export const BOOKS = {
  madani1441: { kind: 'svg', edition: 'hafs-kfqc', pages: 604 },
  warsh: { kind: 'svg', edition: 'warsh-kfqc', map: 'warsh', pages: 604 },
  qaloun: { kind: 'svg', edition: 'qalon-kfqc', map: 'qalun', pages: 604 },
  douri: { kind: 'svg', edition: 'douri-kfqc', map: 'duri', pages: 604 },
  shubah: { kind: 'svg', edition: 'shubah-kfqc', map: 'shubah', pages: 604 },
  naskh15: { kind: 'naskh', pages: 611, indopak: true },
  taj16: { kind: 'taj', pages: 549, indopak: true },
};

/** Each hizb's first āyah in the Ḥafṣ count; every second one opens a juz. */
const HIZB = [
  [1, 1], [2, 75], [2, 142], [2, 203], [2, 253], [3, 15], [3, 93], [3, 171], [4, 24], [4, 88],
  [4, 148], [5, 27], [5, 82], [6, 36], [6, 111], [7, 1], [7, 88], [7, 171], [8, 41], [9, 34],
  [9, 93], [10, 26], [11, 6], [11, 84], [12, 53], [13, 19], [15, 1], [16, 51], [17, 1], [17, 99],
  [18, 75], [20, 1], [21, 1], [22, 1], [23, 1], [24, 21], [25, 21], [26, 111], [27, 56], [28, 51],
  [29, 46], [31, 22], [33, 31], [34, 24], [36, 28], [37, 145], [39, 32], [40, 41], [41, 47], [43, 24],
  [46, 1], [48, 18], [51, 31], [55, 1], [58, 1], [62, 1], [67, 1], [72, 1], [78, 1], [87, 1],
];
/** The paras South Asian prints open a few āyāt away from the Arab ones. */
const INDOPAK_PARA = { 4: [3, 92], 7: [5, 83], 11: [9, 94], 14: [15, 2], 20: [27, 60], 21: [29, 45], 23: [36, 22] };

export const juzRefs = (indopak) =>
  Array.from({ length: 30 }, (_, i) => (indopak && INDOPAK_PARA[i + 1]) || HIZB[i * 2]);

const nums = (s) => (s.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

/**
 * An āyah polygon as rects [x0, y0, x1, y1]. Pages 3+ give one closed subpath per line;
 * pages 1-2 give one staircase of points, which is cut at every corner's height.
 */
export function polygonRects(polygon) {
  if (polygon.trimStart().startsWith('M')) {
    return polygon.split('Z').filter((p) => p.trim()).map((p) => {
      const n = nums(p);
      const xs = n.filter((_, i) => i % 2 === 0);
      const ys = n.filter((_, i) => i % 2 === 1);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    });
  }
  const n = nums(polygon);
  const pts = [];
  for (let i = 0; i + 1 < n.length; i += 2) pts.push([n[i], n[i + 1]]);
  const ys = [...new Set(pts.map((p) => p[1]))].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < ys.length; i++) {
    // Two corners meant to share a height are often a hair apart; a line is 27 units tall.
    if (ys[i + 1] - ys[i] < 8) continue;
    const mid = (ys[i] + ys[i + 1]) / 2;
    const xs = [];
    pts.forEach((p, k) => {
      const q = pts[(k + 1) % pts.length];
      if (Math.min(p[1], q[1]) < mid && Math.max(p[1], q[1]) > mid) {
        xs.push(p[0] + ((q[0] - p[0]) * (mid - p[1])) / (q[1] - p[1]));
      }
    });
    if (xs.length >= 2) out.push([Math.min(...xs), ys[i], Math.max(...xs), ys[i + 1]]);
  }
  return out;
}

/** A passage filling whole lines comes as one tall box: cut it back into its lines. */
export function splitTall(boxes, pitch) {
  return boxes.flatMap((b) => {
    const [x0, y0, x1, y1] = b.r;
    const n = Math.max(1, Math.round((y1 - y0) / pitch));
    const step = (y1 - y0) / n;
    return Array.from({ length: n }, (_, i) => ({ ...b, r: [x0, y0 + i * step, x1, y0 + (i + 1) * step] }));
  });
}

/**
 * A surah never opens on the line another one ends on, but the Warsh and Qālūn polygons of
 * āyah 1 sometimes start in the blank tail of that line. Those boxes go.
 */
export function dropTails(boxes) {
  const { lineOf } = toLines(boxes.map((b) => b.r));
  return boxes.filter((b, i) => b.ayah !== 1 || !boxes.some((o, k) => lineOf[k] === lineOf[i] && o.sura < b.sura));
}

/** Group boxes into lines by the middle of their height; returns bands and each box's line. */
export function toLines(rects) {
  const order = rects.map((r, i) => [i, (r[1] + r[3]) / 2]).sort((a, b) => a[1] - b[1]);
  const bands = [];
  const lineOf = new Array(rects.length);
  for (const [i, mid] of order) {
    const [, y0, , y1] = rects[i];
    const cur = bands[bands.length - 1];
    if (cur && mid < cur.y1 && mid - cur.mid < (cur.y1 - cur.y0) * 0.5) {
      cur.y0 = Math.min(cur.y0, y0);
      cur.y1 = Math.max(cur.y1, y1);
    } else bands.push({ y0, y1, mid });
    lineOf[i] = bands.length;
  }
  return { bands: bands.map((b) => [b.y0, b.y1]), lineOf };
}

/**
 * Printed āyah → the Ḥafṣ āyāt it covers, for one edition of quran.ws's map (which runs the
 * other way). Only surahs where the two counts differ are kept.
 *
 * The map gives al-Mulk 30 āyāt in al-Dūrī. The page itself prints 31, ending 67:9 of Ḥafṣ at
 * «نذير» and again at «كبير» as Warsh does, and the page's own boxes agree, so Warsh's rows stand in.
 */
export function hafsRanges(ayahs, edition) {
  const by = {};
  for (const e of ayahs) {
    const n = e[edition === 'duri' && e.surah === 67 ? 'warsh' : edition];
    if (!n || n.ayah < 1) continue; // the basmalah of al-Fātiḥah, unnumbered outside the Kūfī count
    for (let k = n.ayah; k <= (n.ayah_last ?? n.ayah); k++) {
      const cur = ((by[e.surah] ??= [])[k - 1] ??= [e.ayah, e.ayah]);
      cur[0] = Math.min(cur[0], e.ayah);
      cur[1] = Math.max(cur[1], e.ayah);
    }
  }
  const out = {};
  for (const [sura, list] of Object.entries(by)) {
    for (let k = 0; k < list.length; k++) if (!list[k]) throw new Error(`${edition} ${sura}:${k + 1} covers nothing`);
    if (list.some(([f, t], k) => f !== k + 1 || t !== k + 1)) out[sura] = list.flat();
  }
  return out;
}

const pad3 = (n) => String(n).padStart(3, '0');

async function get(url, as = 'buffer') {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return as === 'json' ? await res.json() : Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (attempt >= 5) throw new Error(`${url}: ${e.message}`);
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    })
  );
  return out;
}

let sharpMod;
const sharp = async (...a) => (sharpMod ??= (await import('sharp')).default)(...a);

const encodeInk = async (alpha, w, h) => {
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < alpha.length; i++) rgba[i * 4 + 3] = alpha[i];
  return (await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }))
    .png({ palette: true, colours: 16, effort: 10, compressionLevel: 9 })
    .toBuffer();
};

/** Dark pixels in a box, for the checks: an āyah's run with no ink under it is a wrong box. */
function inkIn(alpha, w, h, [x0, y0, x1, y1]) {
  let n = 0;
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(h, y1); y++)
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(w, x1); x++) if (alpha[y * w + x] > 100) n++;
  return n;
}

/** Turn boxes [{sura, ayah, r:[x0,y0,x1,y1]}] into the page's lines and flat runs. */
export function layoutOf(boxes) {
  const { bands, lineOf } = toLines(boxes.map((b) => b.r));
  const runs = new Map();
  boxes.forEach((b, i) => {
    const k = `${lineOf[i]}:${b.sura}:${b.ayah}`;
    const cur = runs.get(k);
    if (cur) {
      cur[3] = Math.min(cur[3], Math.round(b.r[0]));
      cur[4] = Math.max(cur[4], Math.round(b.r[2]));
    } else runs.set(k, [b.sura, b.ayah, lineOf[i], Math.round(b.r[0]), Math.round(b.r[2])]);
  });
  return {
    lines: bands.map(([a, b]) => [Math.round(a), Math.round(b)]),
    segs: [...runs.values()].sort((a, b) => a[2] - b[2] || b[4] - a[4]).flat(),
  };
}

/** Per surah opened on a page: the free rows between the text above and its first āyah. */
function openings(lines, segs) {
  const out = [];
  for (let k = 0; k < segs.length; k += 5) {
    if (segs[k + 1] !== 1) continue;
    const line = segs[k + 2];
    if (out.some((o) => o.sura === segs[k]) || segs.some((_, j) => j % 5 === 0 && segs[j] === segs[k] && segs[j + 1] === 1 && segs[j + 2] < line)) continue;
    out.push({ sura: segs[k], top: line > 1 ? lines[line - 2][1] : 0, bottom: lines[line - 1][0] });
  }
  return out;
}

/** The quran.ws books: SVG in, ink PNG out, polygons for the boxes. */
async function svgPage(book, p) {
  const base = `${SVG}/${book.edition}/${pad3(p)}`;
  const [svg, polys] = await Promise.all([get(`${base}.svg`), get(`${base}.json`, 'json')]);
  let text = svg.toString('utf8');
  const view = nums(/viewBox="([^"]+)"/.exec(text)[1]);
  if (view[2] !== VIEW_W || view[3] !== VIEW_H) throw new Error(`page ${p}: viewBox ${view}`);
  let [vx, vy, vw, vh] = view;
  let boxes = polys.flatMap((a) => polygonRects(a.polygon).map((r) => ({ sura: a.surahNumber, ayah: a.ayahNumber, r })));
  if (p > 2) boxes = dropTails(splitTall(boxes, LINE_H));
  else {
    // The opening spread's text fills a fifth of the page, inside a frame this art leaves
    // out: crop to it, so al-Fātiḥah is not the smallest page in the book.
    const x0 = Math.min(...boxes.map((b) => b.r[0]));
    const x1 = Math.max(...boxes.map((b) => b.r[2]));
    const y1 = Math.max(...boxes.map((b) => b.r[3]));
    // Its viewBox starts wherever this spread was drawn, and the title sits 100 units down it.
    const top = view[1] + 100;
    [vx, vy, vw, vh] = [x0 - 14, top, x1 - x0 + 28, y1 - top + 16];
    text = text.replace(/viewBox="[^"]+"/, `viewBox="${[vx, vy, vw, vh].join(' ')}"`);
  }
  const scale = WIDTH / vw;
  const h = Math.round(vh * scale);
  const { data, info } = await (await sharp(Buffer.from(text), { density: 72 * scale, limitInputPixels: false }))
    .resize(WIDTH, h, { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const alpha = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
  const px = boxes.map((b) => ({
    ...b,
    r: [
      Math.max(0, (b.r[0] - vx) * scale),
      Math.max(0, (b.r[1] - vy) * scale),
      Math.min(WIDTH, (b.r[2] - vx) * scale),
      Math.min(h, (b.r[3] - vy) * scale),
    ],
  }));
  const page = { w: WIDTH, h, alpha, boxes: px, pitch: (scale * VIEW_H) / 15 };
  return p <= 2 ? closeGap(page) : page;
}

/** On the opening spread, bring the title down to the text: the frame that held them apart is not in this art. */
function closeGap(page) {
  const { w, h, alpha, boxes, pitch } = page;
  const [title, text] = inkRows(page, 0, h);
  const [from, to] = [title[1] + Math.round(pitch * 0.55), text[0] - Math.round(pitch * 0.25)];
  if (to < from) throw new Error(`opening page: title ${title}, text ${text}`);
  const cut = to - from;
  return {
    ...page,
    title: (title[0] + title[1]) / 2,
    h: h - cut,
    alpha: Buffer.concat([alpha.subarray(0, from * w), alpha.subarray(to * w)]),
    boxes: boxes.map((b) => ({ ...b, r: [b.r[0], b.r[1] - cut, b.r[2], b.r[3] - cut] })),
  };
}

/** Taj Company: a white-ground scan, so its darkness becomes the ink's alpha. */
async function tajPage(paraOf, p) {
  const dir = `${TAJ}/para_${String(paraOf[p]).padStart(2, '0')}/page_${pad3(p)}`;
  const [img, meta] = await Promise.all([get(`${dir}.webp`), get(`${dir}.json`, 'json')]);
  const { data, info } = await (await sharp(img)).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: sw, height: sh, channels } = info;
  const ink = Buffer.alloc(sw * sh);
  // The scan's paper is not quite white and its black not quite black: stretch both ends.
  for (let i = 0; i < ink.length; i++) ink[i] = Math.max(0, Math.min(255, ((228 - data[i * channels]) * 255) / 178));
  // Trim the empty paper. A row or column counts once it holds more than a speck of ink.
  const rows = new Array(sh).fill(0);
  const cols = new Array(sw).fill(0);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (ink[y * sw + x] > 120) { rows[y]++; cols[x]++; }
  const first = (a) => a.findIndex((n) => n > 3);
  const last = (a) => a.length - 1 - [...a].reverse().findIndex((n) => n > 3);
  const M = 6;
  const x0 = Math.max(0, first(cols) - M);
  const x1 = Math.min(sw, last(cols) + 1 + M);
  const y0 = Math.max(0, first(rows) - M);
  const y1 = Math.min(sh, last(rows) + 1 + M);
  const [w, h] = [x1 - x0, y1 - y0];
  const alpha = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) ink.copy(alpha, y * w, (y + y0) * sw + x0, (y + y0) * sw + x1);
  const boxes = (meta.ayahBoxes ?? []).map((b) => ({
    sura: b.surahNumber,
    ayah: b.ayahNumber,
    r: [
      Math.max(0, b.bbox.x * sw - x0),
      Math.max(0, b.bbox.y * sh - y0),
      Math.min(w, (b.bbox.x + b.bbox.width) * sw - x0),
      Math.min(h, (b.bbox.y + b.bbox.height) * sh - y0),
    ],
  }));
  return { w, h, alpha, boxes, pitch: 0 };
}

/** quran_android's Naskh edition: its db's glyph rows, and each page's size from its header. */
async function naskhPages(pages) {
  const dir = mkdtempSync(join(tmpdir(), 'naskh-'));
  writeFileSync(join(dir, 'a.zip'), await get(`${NASKH}/databases/ayahinfo/ayahinfo_1280.zip`));
  execFileSync('unzip', ['-oq', join(dir, 'a.zip'), 'ayahinfo_1280.db', '-d', dir]);
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(join(dir, 'ayahinfo_1280.db'), { readOnly: true });
  const rows = db
    .prepare(
      'select page_number p, line_number l, sura_number s, ayah_number a, min_x x0, max_x x1, min_y y0, max_y y1 from glyphs order by page_number, line_number, position'
    )
    .all();
  const sizes = await pool(pages, 12, async (p) => {
    const res = await fetch(`${NASKH}/width_1280/page${pad3(p)}.png`, { headers: { Range: 'bytes=0-63' } });
    const b = Buffer.from(await res.arrayBuffer());
    if (b.toString('ascii', 12, 16) !== 'IHDR') throw new Error(`naskh page ${p}: not a PNG`);
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  });
  return pages.map((p, i) => {
    const lines = [];
    const runs = new Map();
    for (const r of rows) {
      if (r.p !== p) continue;
      const band = lines[r.l - 1];
      lines[r.l - 1] = band ? [Math.min(band[0], r.y0), Math.max(band[1], r.y1)] : [r.y0, r.y1];
      const k = `${r.l}:${r.s}:${r.a}`;
      const cur = runs.get(k);
      if (cur) [cur[3], cur[4]] = [Math.min(cur[3], r.x0), Math.max(cur[4], r.x1)];
      else runs.set(k, [r.s, r.a, r.l, r.x0, r.x1]);
    }
    for (let l = 0; l < lines.length; l++) lines[l] ??= null;
    return { size: sizes[i], lines, segs: [...runs.values()].flat(), heads: [] };
  });
}

/** A few faults of the source, each checked by hand against its page image. */
function check(id, page, p) {
  const { w, h, alpha, boxes } = page;
  const share = inkIn(alpha, w, h, [0, 0, w, h]) / (w * h);
  if (share < 0.015 || share > 0.5) throw new Error(`${id} page ${p}: ink covers ${(share * 100).toFixed(1)}%`);
  for (const b of boxes) {
    if (b.r[2] - b.r[0] < 3 || b.r[3] - b.r[1] < 3) continue;
    if (inkIn(alpha, w, h, b.r) < 8) throw new Error(`${id} page ${p}: no ink under ${b.sura}:${b.ayah} ${b.r.map(Math.round)}`);
  }
}

async function buildBook(id, out, only) {
  const book = BOOKS[id];
  const all = Array.from({ length: book.pages }, (_, i) => i + 1);
  const pages = only ? all.filter((p) => only.has(p)) : all;
  const dir = join(out, id);
  mkdirSync(dir, { recursive: true });
  let built;
  let paraOf;
  let bytes = 0;
  if (book.kind === 'naskh') built = await naskhPages(pages);
  else {
    if (book.kind === 'taj') {
      const tree = await get('https://api.github.com/repos/legeRise/quran-indopak-ayah-coordinates/git/trees/HEAD?recursive=1', 'json');
      paraOf = {};
      for (const { path } of tree.tree) {
        const m = /^all_paras_150mb_pack\/para_(\d+)\/page_(\d+)\.webp$/.exec(path);
        if (m) paraOf[Number(m[2])] = Number(m[1]);
      }
    }
    built = await pool(pages, 6, async (p) => {
      const page = book.kind === 'svg' ? await svgPage(book, p) : await tajPage(paraOf, p);
      check(id, page, p);
      const png = await encodeInk(page.alpha, page.w, page.h);
      bytes += png.length;
      writeFileSync(join(dir, `${pad3(p)}.png`), png);
      const { lines, segs } = layoutOf(page.boxes);
      return { size: [page.w, page.h], lines, segs, heads: openingHeads(page, lines, segs) };
    });
  }
  const map = book.map ? hafsRanges((await get(MAP, 'json')).ayahs, book.map) : undefined;
  const data = { v: 1, pages: book.pages, size: built.map((b) => b.size), lines: built.map((b) => b.lines), segs: built.map((b) => b.segs), heads: built.map((b) => b.heads) };
  if (map) data.hafs = map;
  if (!only) {
    finish(id, book, data, paraOf);
  }
  const json = JSON.stringify(data);
  writeFileSync(join(dir, 'book.json'), json);
  console.log(`${id}: ${pages.length} pages, ${(bytes / 1048576).toFixed(1)} MB of images, ${(json.length / 1024).toFixed(0)} KB of data`);
}

/** Where a page's surah titles sit: a band one line tall, centred on the title's own ink. */
function openingHeads(page, lines, segs) {
  if (!page.pitch) return [];
  const half = page.pitch * 0.46;
  const band = (mid) => [Math.max(0, Math.round(mid - half)), Math.round(mid + half)];
  if (page.title) return [band(page.title)];
  return openings(lines, segs).map((o) => {
    // At-Tawbah has a title and no basmalah; every other surah has both.
    const end = o.sura === 9 ? o.bottom : o.top + (o.bottom - o.top) / 2;
    const { alpha, w } = page;
    let sum = 0;
    let n = 0;
    for (let y = Math.round(o.top); y < end; y++) {
      const row = inkIn(alpha, w, page.h, [w * 0.36, y, w * 0.64, y + 1]);
      sum += row * y;
      n += row;
    }
    if (n < 200) throw new Error(`surah ${o.sura}: no title above its first āyah`);
    return band(sum / n);
  });
}

/** Bands of rows holding ink between y0 and y1, marks a few rows apart joined. */
function inkRows({ alpha, w, h }, y0, y1) {
  const out = [];
  for (let y = Math.floor(y0); y < Math.min(h, y1); y++) {
    if (inkIn(alpha, w, h, [0, y, w, y + 1]) === 0) continue;
    const cur = out[out.length - 1];
    if (cur && y - cur[1] < 30) cur[1] = y;
    else out.push([y, y]);
  }
  return out;
}

/** Whole-book facts, and the assertions that make a bad source fail here, not on a phone. */
function finish(id, book, data, paraOf) {
  const firstPage = new Map();
  const seen = new Map();
  data.segs.forEach((flat, i) => {
    for (let k = 0; k < flat.length; k += 5) {
      const key = flat[k] * 1000 + flat[k + 1];
      if (!firstPage.has(key)) firstPage.set(key, i + 1);
      seen.set(flat[k], Math.max(seen.get(flat[k]) ?? 0, flat[k + 1]));
    }
  });
  const printedOf = (sura, ayah) => {
    const flat = data.hafs?.[sura];
    if (!flat) return ayah;
    for (let k = 0; k < flat.length; k += 2) if (flat[k] <= ayah && ayah <= flat[k + 1]) return k / 2 + 1;
    return 1;
  };
  let total = 0;
  for (let s = 1; s <= 114; s++) {
    const count = data.hafs?.[s] ? data.hafs[s].length / 2 : HAFS_COUNTS[s - 1];
    if (seen.get(s) !== count) throw new Error(`${id}: surah ${s} prints ${seen.get(s)} āyāt, the count says ${count}`);
    for (let a = 1; a <= count; a++) if (!firstPage.has(s * 1000 + a)) throw new Error(`${id}: ${s}:${a} is on no page`);
    total += count;
  }
  const pageOf = ([s, a]) => firstPage.get(s * 1000 + printedOf(s, a));
  data.juz = juzRefs(book.indopak).map(pageOf);
  data.hizb = HIZB.map((ref, i) => (i % 2 === 0 ? data.juz[i / 2] : pageOf(ref)));
  for (const list of [data.juz, data.hizb])
    list.forEach((p, i) => { if (!p || (i && p < list[i - 1])) throw new Error(`${id}: division ${i + 1} opens on ${p}`); });
  if (paraOf) {
    const starts = {};
    for (const [p, para] of Object.entries(paraOf)) starts[para] = Math.min(starts[para] ?? Infinity, Number(p));
    const off = data.juz.map((p, i) => (i && Math.abs(p - starts[i + 1]) > 1 ? `${i + 1}: ${p} vs ${starts[i + 1]}` : null)).filter(Boolean);
    if (off.length) throw new Error(`${id}: paras open elsewhere: ${off.join(', ')}`);
  }
  if (book.kind === 'svg') {
    const n = data.heads.flat().length;
    if (n !== 114) throw new Error(`${id}: ${n} surah titles, not 114`);
    // Fifteen lines a page: the āyāt's own, a title for each opening and its basmalah.
    data.lines.forEach((l, i) => {
      if (i < 2) return;
      const nine = data.segs[i].some((v, k, a) => k % 5 === 0 && v === 9 && a[k + 1] === 1);
      const sum = l.length + data.heads[i].length * 2 - (nine ? 1 : 0);
      if (sum !== 15) throw new Error(`${id} page ${i + 1}: ${sum} lines, not 15`);
    });
  }
  data.segs.forEach((flat, i) => {
    const [w] = data.size[i];
    for (let k = 0; k < flat.length; k += 5) if (flat[k + 3] < -8 || flat[k + 4] > w + 8) throw new Error(`${id} page ${i + 1}: x ${flat[k + 3]}..${flat[k + 4]} outside ${w}`);
  });
  console.log(`${id}: ${total} āyāt, ${Object.keys(data.hafs ?? {}).length} surahs counted differently from Ḥafṣ`);
}

export const HAFS_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227,
  93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78,
  96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25,
  22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];

const parsePages = (s) =>
  new Set(s.split(',').flatMap((r) => {
    const [a, b = a] = r.split('-').map(Number);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }));

if (import.meta.main ?? process.argv[1]?.endsWith('mushafs.mjs')) {
  const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : undefined);
  const out = arg('--out');
  const id = arg('--book');
  if (!out || (id && !BOOKS[id])) throw new Error(`usage: mushafs.mjs --out <dir> [--book ${Object.keys(BOOKS).join('|')}] [--pages 1-3,50]`);
  for (const b of id ? [id] : Object.keys(BOOKS)) await buildBook(b, out, arg('--pages') && parsePages(arg('--pages')));
}
