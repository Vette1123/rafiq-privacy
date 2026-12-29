// node --test scripts/nav.test.mjs
// The header nav must send each language to a page IN that language, on every page that wears it:
// English reads go, privacy; Arabic reads go-ar, privacy (privacy holds both languages in one URL).
import { pageLang } from './one-language.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = 'https://www.mohamedgado.com/projects/rafiq';
const EN = [`${B}/go`, `${B}/privacy`];
const AR = [`${B}/go-ar`, `${B}/privacy#ar`];
const hrefs = (nav) => [...(nav ?? '').matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
const navs = (html) => Object.fromEntries([...html.matchAll(/<nav class="topnav" lang="(\w+)"[\s\S]*?<\/nav>/g)].map((m) => [m[1], m[0]]));
const brands = (html) => Object.fromEntries([...html.matchAll(/<a class="brand" lang="(\w+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]));
const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');

function pages() {
  const out = ['index.html', 'delete-account.html', 'go.html', 'go-ar.html', '404.html'];
  const walk = (d) => {
    for (const e of fs.readdirSync(path.join(repo, d), { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${d}/${e.name}`);
      else if (e.name.endsWith('.html')) out.push(`${d}/${e.name}`);
    }
  };
  for (const d of ['features', 'reciters']) walk(d);
  return out.filter((f) => /class="topnav"/.test(read(f)));
}

test('the header partial: English nav and brand go to English pages, Arabic to Arabic ones', () => {
  const h = read('partials/header.html');
  assert.deepEqual(hrefs(navs(h).en), EN);
  assert.deepEqual(hrefs(navs(h).ar), AR);
  assert.deepEqual(brands(h), { en: `${B}/go`, ar: `${B}/go-ar` });
});

test('every built page carries the same nav targets', () => {
  const list = pages();
  assert.ok(list.length > 50, `only ${list.length} pages carry the header`);
  const bad = [];
  for (const f of list) {
    const html = read(f);
    const n = navs(html);
    const b = brands(html);
    // A page with a URL per language keeps only its own half (one-language.mjs).
    const own = pageLang(html);
    const [en, ar] = [own !== 'ar', own !== 'en'];
    if ((en && (JSON.stringify(hrefs(n.en ?? '')) !== JSON.stringify(EN) || b.en !== `${B}/go`)) || (ar && (JSON.stringify(hrefs(n.ar ?? '')) !== JSON.stringify(AR) || b.ar !== `${B}/go-ar`))) bad.push(f);
  }
  assert.deepEqual(bad.slice(0, 10), [], `${bad.length} pages with a wrong nav`);
});
