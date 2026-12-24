#!/usr/bin/env node
// Build mosques/v1/<lat>_<lon>.json, the tiles behind Rafiq's «Nearby mosques».
//
//   node cdn/mosques.mjs            # download, build, replace mosques/v1
//   node cdn/mosques.mjs --in f.json # build from a saved download
//
// .github/workflows/mosques.yml runs it on the 2nd of every month and publishes what changed.
//
// Why tiles of our own and not a live lookup: on 2026-12-21 the public Overpass servers
// failed 15 of 16 requests. And a phone asks for a one-degree square, never for the
// places around a point, so nobody learns where its reader is standing.
//
// Data: © OpenStreetMap contributors, ODbL 1.0, read through Geofabrik's Postpass. The tiles
// are a derived database under the same licence (mosques/README.md). QLever's endpoint gave
// the same mosques until 2026-12-24, and answers GitHub's runners with a 403.
//
// Tile shape: [[lat, lon, name?, ar?, en?], …]. lat and lon count 1e-5 degrees (about a
// metre) from the tile's south-west corner; `ar` / `en` only where they differ from `name`.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join(import.meta.dirname, '..', 'mosques', 'v1');
const ENDPOINT = 'https://postpass.geofabrik.de/api/interpreter';
/** 296,588 on 2026-12-21. Far fewer means a broken read, not a world with fewer mosques. */
const MIN_MOSQUES = 250_000;
/** Nobody reads the monthly run, so a rebuild that loses more than this share is refused. */
const MAX_LOSS = 0.03;
const E5 = 1e5;
const SAME_PLACE_M = 60;

/** `@>` uses the server's index on tags. With `tags->>'amenity' = …` it read the whole planet. */
const QUERY = `SELECT osm_type, osm_id, tags->>'name' AS name, tags->>'name:ar' AS ar, tags->>'name:en' AS en,
  ST_X(ST_Centroid(geom)) AS lon, ST_Y(ST_Centroid(geom)) AS lat
FROM postpass_pointpolygon
WHERE tags @> '{"amenity":"place_of_worship","religion":"muslim"}'::jsonb`;

const clean = (text) => (text ?? '').replace(/\s+/g, ' ').trim();

/**
 * The download's rows, names on one line; one with no place on the map is dropped. Sorted here
 * because which of two twins stays depends on the order, and ORDER BY took the query from 18
 * seconds to over three minutes.
 */
export function parse(json) {
  return JSON.parse(json)
    .result.filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lon))
    .sort((a, b) => (a.osm_type < b.osm_type ? -1 : a.osm_type > b.osm_type ? 1 : a.osm_id - b.osm_id))
    .map((m) => ({ name: clean(m.name), ar: clean(m.ar), en: clean(m.en), lon: m.lon, lat: m.lat }));
}

const metres = (a, b) =>
  Math.hypot((a.lat - b.lat) * 111_320, (a.lon - b.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180));

const named = (m) => m.name || m.ar || m.en;

/**
 * One mosque is often mapped twice, as a point and as its building. Within SAME_PLACE_M
 * two entries are one place when their names agree or one has none; two different names
 * stay two mosques.
 */
export function dedupe(list) {
  const kept = [];
  const grid = new Map();
  const cell = (v) => Math.floor(v * 1000);
  for (const m of [...list].sort((a, b) => Boolean(named(b)) - Boolean(named(a)))) {
    let twin = false;
    for (let i = -1; i <= 1 && !twin; i++)
      for (let j = -1; j <= 1 && !twin; j++)
        twin = (grid.get(`${cell(m.lat) + i}_${cell(m.lon) + j}`) ?? []).some(
          (k) => (!named(m) || named(k) === named(m)) && metres(k, m) < SAME_PLACE_M
        );
    if (twin) continue;
    kept.push(m);
    const key = `${cell(m.lat)}_${cell(m.lon)}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(m);
  }
  return kept;
}

/** `{ "30_31": [[4440, 23570, "…"], …] }`, sorted so a rebuild only changes what changed. */
export function tiles(list) {
  const out = {};
  for (const m of list) {
    const la = Math.floor(m.lat);
    const lo = Math.floor(m.lon);
    const row = [Math.round((m.lat - la) * E5), Math.round((m.lon - lo) * E5)];
    const name = named(m);
    const extra = [name, m.ar === name ? '' : m.ar, m.en === name ? '' : m.en];
    while (extra.length && !extra.at(-1)) extra.pop();
    (out[`${la}_${lo}`] ??= []).push([...row, ...extra]);
  }
  for (const rows of Object.values(out)) rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return out;
}

/** The mosques in the tiles already here; 0 when there are none. */
export function countIn(dir) {
  if (!existsSync(dir)) return 0;
  return readdirSync(dir).reduce((n, f) => n + JSON.parse(readFileSync(join(dir, f), 'utf8')).length, 0);
}

/** Throws when `next` mosques would replace far more of them. */
export function refuseLoss(next, before) {
  if (next < before * (1 - MAX_LOSS)) throw new Error(`${next} mosques would replace ${before}: nothing written`);
}

async function download() {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'user-agent': 'nearby-mosques-tiles (monthly)' },
    body: new URLSearchParams({ 'options[geojson]': 'false', data: QUERY }),
    // 18 s on 2026-12-24. A large query can stand in Postpass's queue first.
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) throw new Error(`${ENDPOINT}: HTTP ${res.status}`);
  return res.text();
}

if (process.argv[1]?.endsWith('mosques.mjs')) {
  const at = process.argv.indexOf('--in');
  const all = parse(at > 0 ? readFileSync(process.argv[at + 1], 'utf8') : await download());
  if (all.length < MIN_MOSQUES) throw new Error(`only ${all.length} mosques, expected at least ${MIN_MOSQUES}: nothing written`);
  const list = dedupe(all);
  refuseLoss(list.length, countIn(OUT));
  const byTile = Object.entries(tiles(list));
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  let biggest = 0;
  for (const [key, rows] of byTile) {
    const text = JSON.stringify(rows);
    biggest = Math.max(biggest, Buffer.byteLength(text));
    writeFileSync(join(OUT, `${key}.json`), text);
  }
  console.log(`${all.length} mosques, ${list.length} after duplicates, ${byTile.length} tiles, biggest ${Math.round(biggest / 1024)} KB`);
}
