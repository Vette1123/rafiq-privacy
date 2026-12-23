import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BOOKS, HAFS_COUNTS, dropTails, hafsRanges, juzRefs, layoutOf, polygonRects, splitTall, toLines } from './mushafs.mjs';
import { missingPages } from './stage.mjs';

test('a closed polygon is one rect a line', () => {
  const d = 'M 0.0 74.75 L 114.88 74.75 L 114.88 112.75 L 0.0 112.75 Z M 25.88 112.75 L 342.5 112.75 L 342.5 149.75 L 25.88 149.75 Z';
  assert.deepEqual(polygonRects(d), [
    [0, 74.75, 114.88, 112.75],
    [25.88, 112.75, 342.5, 149.75],
  ]);
});

test('an opening page staircase is cut at each line, hair-width steps ignored', () => {
  // al-Fātiḥah 2 in the Warsh print: the end of one line and the start of the next.
  const steps = '66,38 25,38 25,70 225,70 225,102 168,102 168,70.2 66,70.2';
  assert.deepEqual(polygonRects(steps).map((r) => r.map(Math.round)), [
    [25, 38, 66, 70],
    [168, 70, 225, 102],
  ]);
});

test('a passage filling whole lines is cut back into them', () => {
  const out = splitTall([{ sura: 3, ayah: 7, r: [0, 294.25, 342.5, 434] }], 35.4);
  assert.equal(out.length, 4);
  assert.deepEqual(out.map((b) => Math.round(b.r[1])), [294, 329, 364, 399]);
});

test('a surah does not begin on the line the last one ended on', () => {
  const boxes = [
    { sura: 112, ayah: 4, r: [64, 115, 337, 154] },
    { sura: 113, ayah: 1, r: [-6, 115, 64, 154] },
    { sura: 113, ayah: 1, r: [190, 228, 337, 261] },
  ];
  assert.deepEqual(dropTails(boxes).map((b) => b.r[1]), [115, 228]);
});

test('lines group by height and runs of one āyah on a line join', () => {
  const { bands, lineOf } = toLines([[0, 10, 5, 40], [5, 12, 9, 41], [0, 42, 9, 70]]);
  assert.deepEqual(bands, [[10, 41], [42, 70]]);
  assert.deepEqual(lineOf, [1, 1, 2]);
  assert.deepEqual(layoutOf([{ sura: 1, ayah: 2, r: [0, 0, 5, 9] }, { sura: 1, ayah: 2, r: [5, 0, 9, 9] }]).segs, [1, 2, 1, 0, 9]);
});

test('the Ḥafṣ ranges follow merges, splits and an unnumbered basmalah', () => {
  const row = (surah, ayah, n, last) => ({ surah, ayah, warsh: { surah, ayah: n, ...(last ? { ayah_last: last } : {}) } });
  const out = hafsRanges(
    [row(1, 1, 0), row(1, 2, 1), row(1, 3, 2, 3), row(2, 1, 1), row(2, 2, 1), row(2, 3, 2), row(3, 1, 1)],
    'warsh'
  );
  // 1: the basmalah is left out, and Ḥafṣ 3 is printed as two. 2: two printed as one. 3: alike.
  assert.deepEqual(out, { 1: [2, 2, 3, 3, 3, 3], 2: [1, 2, 3, 3] });
});

test("al-Mulk in al-Dūrī is counted as its page prints it, not as the map says", () => {
  const same = (ayah) => ({ surah: 67, ayah, duri: { ayah } });
  const out = hafsRanges(
    [{ ...same(1), warsh: { ayah: 1 } }, { ...same(2), warsh: { ayah: 2, ayah_last: 3 } }, { ...same(3), warsh: { ayah: 4 } }],
    'duri'
  );
  assert.deepEqual(out, { 67: [1, 1, 2, 2, 2, 2, 3, 3] });
});

test('the tables hold what they claim', () => {
  assert.equal(HAFS_COUNTS.reduce((a, b) => a + b, 0), 6236);
  assert.equal(juzRefs(false).length, 30);
  assert.deepEqual(juzRefs(true)[6], [5, 83]);
  assert.deepEqual(juzRefs(false)[6], [5, 82]);
});

test('a deploy without the muṣḥaf pages is refused', () => {
  const total = Object.values(BOOKS).reduce((n, b) => n + (b.kind === 'naskh' ? 0 : b.pages), 0);
  assert.equal(missingPages([]).length, total);
  assert.equal(missingPages(['mushafs/v1/warsh/050.png']).length, total - 1);
});
