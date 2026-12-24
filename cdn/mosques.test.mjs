import assert from 'node:assert/strict';
import { join } from 'node:path';
import test from 'node:test';

import { countIn, dedupe, parse, refuseLoss, tiles } from './mosques.mjs';

const at = (lat, lon, name = '', ar = '', en = '') => ({ lat, lon, name, ar, en });

test('names lose their line breaks, a row with no place is dropped, and the order is fixed', () => {
  const row = (more) => ({ osm_type: 'N', osm_id: 2, name: null, ar: null, en: null, lon: 31.2, lat: 30.1, ...more });
  const json = JSON.stringify({
    result: [row({ osm_type: 'W', name: 'B' }), row({ name: 'مسجد\n النور ' }), row({ lat: null }), row({ osm_id: 1, name: 'A' })],
  });
  assert.deepEqual(parse(json).map((m) => m.name), ['A', 'مسجد النور', 'B']);
  assert.deepEqual(parse(json)[1], { name: 'مسجد النور', ar: '', en: '', lon: 31.2, lat: 30.1 });
});

test('a building and its point are one mosque; two names side by side are two', () => {
  assert.equal(dedupe([at(30, 31), at(30.0002, 31, 'النور')]).length, 1);
  assert.equal(dedupe([at(30, 31, 'النور'), at(30.0002, 31, 'النور')]).length, 1);
  assert.equal(dedupe([at(30, 31, 'النور'), at(30.0002, 31, 'الهدى')]).length, 2);
  assert.equal(dedupe([at(30, 31, 'النور'), at(30.01, 31, 'النور')]).length, 2);
});

test('tiles floor south and west of zero, and keep only names that differ', () => {
  assert.deepEqual(tiles([at(-0.5, -0.25, 'A', 'A', 'B')]), { '-1_-1': [[50000, 75000, 'A', '', 'B']] });
  assert.deepEqual(tiles([at(30.5, 31.25)]), { '30_31': [[50000, 25000]] });
});

test('a rebuild that loses more than three in a hundred is refused; the first one is not', () => {
  assert.throws(() => refuseLoss(96_999, 100_000), /nothing written/);
  assert.doesNotThrow(() => refuseLoss(97_000, 100_000));
  assert.doesNotThrow(() => refuseLoss(250_000, 0));
});

test('the tiles in the repo are counted row by row, and a missing folder is none', () => {
  assert.ok(countIn(join(import.meta.dirname, '..', 'mosques', 'v1')) > 250_000);
  assert.equal(countIn(join(import.meta.dirname, 'no-such-folder')), 0);
});
