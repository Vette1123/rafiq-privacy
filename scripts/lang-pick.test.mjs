// node --test scripts/lang-pick.test.mjs
// partials/lang-pick.js decides the language before paint. Run the real file against a fake
// browser: the language a reader is SHOWN carries to the next page whatever their phone's
// locale; only the toggle (stored key) or a section anchor changes it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const SRC = fs.readFileSync(new URL('../partials/lang-pick.js', import.meta.url), 'utf8');

// One tab: `session` survives page loads, `local` survives the browser.
function load({ lang = 'en', alt = null, hash = '', locale = 'en-US', ua = 'Mozilla/5.0 Mobile', local = {}, session = {} }) {
  const attrs = { 'data-alt': alt };
  const classes = new Set();
  const store = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: (k) => { delete o[k]; } });
  const root = { lang, dir: '', style: {}, classList: { add: (c) => classes.add(c) }, getAttribute: (k) => attrs[k] ?? null };
  let redirect = null;
  const ctx = {
    document: { documentElement: root },
    localStorage: store(local),
    sessionStorage: store(session),
    navigator: { language: locale, userAgent: ua },
    location: { hash, search: '', replace: (u) => { redirect = u; } },
  };
  vm.runInNewContext(SRC, ctx);
  return { lang: root.lang, redirect, session, local };
}

test('English shown on an Arabic phone: the next two-language page stays English', () => {
  const session = {};
  const first = load({ lang: 'en', alt: 'go-ar', locale: 'ar-EG', local: { 'rafiq-privacy-lang': 'en' }, session });
  assert.equal(first.lang, 'en');
  const next = load({ lang: 'en', locale: 'ar-EG', session }); // another origin: no stored key
  assert.equal(next.lang, 'en');
});

test('a language shown carries across a hop to a one-URL-per-language page', () => {
  const session = { 'rafiq-privacy-shown': 'ar' };
  assert.equal(load({ lang: 'en', alt: 'go-ar', locale: 'en-US', session }).redirect, 'go-ar');
});

test('the toggle beats what was last shown', () => {
  const r = load({ lang: 'en', locale: 'en-US', local: { 'rafiq-privacy-lang': 'ar' }, session: { 'rafiq-privacy-shown': 'en' } });
  assert.equal(r.lang, 'ar');
});

test('a section anchor beats the toggle and what was shown', () => {
  const r = load({ lang: 'en', hash: '#ar-privacy', local: { 'rafiq-privacy-lang': 'en' }, session: { 'rafiq-privacy-shown': 'en' } });
  assert.equal(r.lang, 'ar');
});

test('the Arabic install URL stays Arabic on an English phone', () => {
  assert.equal(load({ lang: 'ar', alt: 'go', locale: 'en-US' }).lang, 'ar');
});

test('a first visit with nothing shown still follows the phone language', () => {
  assert.equal(load({ lang: 'en', locale: 'ar-SA' }).lang, 'ar');
  assert.equal(load({ lang: 'en', locale: 'en-GB' }).lang, 'en');
});

test('a crawler gets the served language and never a remembered one', () => {
  const r = load({ lang: 'ar', ua: 'Googlebot/2.1', locale: 'en-US', session: { 'rafiq-privacy-shown': 'en' } });
  assert.equal(r.lang, 'ar');
});

test('the language a page resolves is remembered for the next page', () => {
  assert.equal(load({ lang: 'en', locale: 'ar-EG' }).session['rafiq-privacy-shown'], 'ar');
});

// 29 Dec 2026: the Arabic menu and footer began to link privacy#ar, and nothing on the page had that id.
test('the policy has the #ar anchor the Arabic links point at', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<[a-z]+[^>]*\sid="ar"/);
});
