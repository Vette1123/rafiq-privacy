// node --test scripts/seo-check.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('every indexable page passes the SEO and link check', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./seo-check.mjs', import.meta.url))], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  // The 74 Ramadan pages went unchecked until 26 Dec 2026: their folder was never on the list.
  const root = fileURLToPath(new URL('..', import.meta.url));
  const pages = fs.readdirSync(root, { recursive: true })
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => f.endsWith('.html') && !f.includes('template') && !/^(partials|\.claude|node_modules)\//.test(f));
  assert.equal(Number(r.stdout.match(/(\d+) pages checked/)?.[1]), pages.length, 'seo-check skips a folder of pages');
});

test('the footer sends sibling apps to their own domain root with the source tag, never /go', () => {
  for (const l of ['en', 'ar']) {
    const f = fs.readFileSync(new URL(`../partials/footer.${l}.html`, import.meta.url), 'utf8');
    assert.match(f, /href="https:\/\/masareef\.mohamedgado\.com\/\?s=rafiq-site"/);
    assert.match(f, /href="https:\/\/nafis\.mohamedgado\.com\/\?s=rafiq-site"/);
    assert.doesNotMatch(f, /projects\/(masareef|nafis)/);
  }
});

test('every feature, Ramadan and reciter page has an English twin that names it back', () => {
  const dir = fileURLToPath(new URL('..', import.meta.url));
  for (const d of ['features', 'ramadan', 'reciters']) {
    const ar = fs.readdirSync(`${dir}${d}`).filter((f) => f.endsWith('.html'));
    const en = fs.readdirSync(`${dir}${d}/en`).filter((f) => f.endsWith('.html'));
    assert.deepEqual(en.sort(), ar.sort(), `${d}/en must mirror ${d}/`);
    for (const f of ar) {
      const a = fs.readFileSync(`${dir}${d}/${f}`, 'utf8');
      const e = fs.readFileSync(`${dir}${d}/en/${f}`, 'utf8');
      const slug = f === 'index.html' ? d : `${d}/${f.replace('.html', '')}`;
      assert.match(a, new RegExp(`hreflang="en" href="https://www.mohamedgado.com/projects/rafiq/${d}/en${f === 'index.html' ? '' : '/' + f.replace('.html', '')}"`));
      assert.match(e, new RegExp(`hreflang="ar" href="https://www.mohamedgado.com/projects/rafiq/${slug}"`));
    }
  }
});
