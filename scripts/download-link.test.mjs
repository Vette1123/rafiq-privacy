// node --test scripts/download-link.test.mjs
// On a phone, the header's Download goes to that phone's store, by the link of the page's own
// badge. 28 days to 24 Dec 2026: 59 of 132 phone visits that tapped it, or the logo beside it,
// never reached a store. Runs the script each built page really carries.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const feature = fs.readdirSync(path.join(repo, 'features')).find((f) => f.endsWith('.html') && f !== 'index.html');
const PAGES = ['index.html', 'go.html', 'go-ar.html', `features/${feature}`, 'reciters/minshawi.html', 'reciters/en/minshawi.html'];
const PHONES = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
};

const links = (html, nav) =>
  [...html.matchAll(new RegExp(`<(nav|div) class="${nav}[^>]*>([\\s\\S]*?)</\\1>`, 'g'))].flatMap((m) =>
    [...m[2].matchAll(/<a\b([^>]*)>/g)].map(([, a]) => {
      const el = { href: a.match(/href="([^"]*)"/)[1].replaceAll('&amp;', '&'), cls: a.match(/class="([^"]*)"/)?.[1] ?? '', current: /aria-current/.test(a) };
      el.removeAttribute = (n) => { if (n === 'aria-current') el.current = false; };
      return el;
    }));

/** The page's header links and store badges after its own header script ran for this browser. */
function open(page, ua) {
  const html = fs.readFileSync(path.join(repo, page), 'utf8');
  const script = html.match(/<!--partial:header\.js--><script>([\s\S]*?)<\/script>/)[1];
  // The phone picture is the other way to the install page, so it follows the same rule.
  const shots = [...html.matchAll(/<figure class="shot"[\s\S]*?<\/figure>/g)].map(([f]) => f.match(/<a href="([^"]*)"/)).filter(Boolean).map((m) => ({ href: m[1], shot: true, removeAttribute() {} }));
  const nav = [...links(html, 'topnav'), ...shots];
  const badges = links(html, 'badges');
  const document = {
    documentElement: {},
    // Just enough CSS for the script: `.badges a.<class>[href^="<start>"]`, and no `.top`, so the scroll half stays out.
    querySelector(s) {
      const m = s.match(/^\.badges a\.(\w+)\[href\^="([^"]+)"\]$/);
      return m ? badges.find((b) => b.cls.split(' ').includes(m[1]) && b.href.startsWith(m[2])) ?? null : null;
    },
    querySelectorAll: (s) => nav.filter((a) => (a.shot ? /(^|, )\.shot a(,|$)/.test(s) : [...s.matchAll(/\.topnav a\[href\$="([^"]+)"\]/g)].some((m) => a.href.endsWith(m[1])))),
  };
  vm.runInNewContext(script, { document, navigator: { userAgent: ua }, window: {} });
  return { nav, badges };
}
// Until 2 Jan 2027 the English pages showed the Arabic app.
test('each language shows the app in that language, from files that exist', () => {
  for (const [page, en] of [['go.html', true], ['go-ar.html', false], ['reciters/en/minshawi.html', true], ['reciters/minshawi.html', false]]) {
    const html = fs.readFileSync(path.join(repo, page), 'utf8');
    const files = [...new Set([...html.matchAll(/go-img\/([a-z-]+)-((?:480|720)\.(?:avif|webp))/g)].map(([, name, rest]) => `${name}-${rest}`))];
    assert.ok(files.length >= 4, `${page}: ${files.length} pictures`);
    for (const f of files) {
      assert.equal(/-en-(480|720)\./.test(f), en, `${page}: ${f}`);
      assert.ok(fs.existsSync(path.join(repo, 'go-img', f)), `${page}: no go-img/${f}`);
    }
  }
});

const installLinks = (nav) => nav.filter((a) => /\/go(-ar)?$/.test(a.href));

for (const page of PAGES) {
  test(`${page}: Download is one tap from the phone's own store`, () => {
    const before = installLinks(open(page, PHONES.windows).nav);
    if (page.startsWith('reciters/')) assert.equal(before.filter((a) => a.shot).length, 1, 'the phone picture is a link too');
    assert.ok(before.length, 'a computer keeps the install page');
    assert.equal(installLinks(open(page, PHONES.mac).nav).length, before.length, 'so does a Mac');

    const ios = open(page, PHONES.iphone);
    assert.equal(installLinks(ios.nav).length, 0, 'iPhone: no header link back to the install page');
    assert.equal(ios.nav.filter((a) => a.href === ios.badges.find((b) => b.cls === 'apple').href).length, before.length);
    assert.ok(ios.nav.filter((a) => a.href.startsWith('https://apps.apple.com/')).every((a) => !a.current), 'a store link is not the current page');

    const android = open(page, PHONES.android);
    const play = android.badges.find((b) => b.href.startsWith('https://play.google.com/store/apps/details'));
    // No public listing (closed testing): the install page explains how to join, so the link stays.
    assert.equal(installLinks(android.nav).length, play ? 0 : before.length);
    if (play) assert.equal(android.nav.filter((a) => a.href === play.href).length, before.length);
  });
}
