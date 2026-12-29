// The hand-written pages (the privacy policy, the 404) carry the shared look from partials/
// between <!--partial:NAME--> markers. This fills them in place and minifies every inline
// <style>, as build-go.mjs does. Edit a partial, then run this and commit.
//
//   node scripts/build-pages.mjs           rewrite the pages
//   node scripts/build-pages.mjs --check   exit 1 naming pages that are stale, write nothing
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPartials, css, labelCells, localImages, SITE } from './partials.mjs';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = {
  // The policy ships both languages: the show-one-language rules and both footers.
  'index.html': [...SITE, 'lang.css', 'doc.css', 'footer.en.html', 'footer.ar.html'],
  'delete-account.html': [...SITE, 'lang.css', 'doc.css', 'footer.en.html', 'footer.ar.html'],
  '404.html': [...SITE, 'footer.en.html'],
};

// The generated Arabic pages (made in the app repo; the English ones under */en) carry the same footer markers: refresh them too.
for (const [dir, footer] of [["features", "footer.ar.html"], ["reciters", "footer.ar.html"], ["features/en", "footer.en.html"], ["ramadan", "footer.ar.html"], ["ramadan/en", "footer.en.html"], ["reciters/en", "footer.en.html"]]) {
  for (const f of fs.readdirSync(path.join(repo, dir)).filter((n) => n.endsWith('.html'))) PAGES[`${dir}/${f}`] = [...SITE, footer];
}

// The Ramadan tables have no stacked phone layout, and their generator writes no labels.
const build = (html, require, label) =>
  label(applyPartials(html, { require })).replace(/<style>([\s\S]*?)<\/style>/g, (_, c) => `<style>${css(c)}</style>`);

const check = process.argv.includes('--check');
const stale = [];
for (const [file, require] of Object.entries(PAGES)) {
  const p = path.join(repo, file);
  // A Windows checkout holds CRLF (core.autocrlf); compare as git stores it, or every page reads stale.
  const old = fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  // localImages: reciter and feature pages load images from whichever host served them (partials.mjs says why).
  const next = localImages(build(old, require, file.startsWith('ramadan/') ? (h) => h : labelCells), file);
  if (next === old) continue;
  stale.push(file);
  if (!check) fs.writeFileSync(p, next);
}
if (check && stale.length) {
  console.error('stale (run node scripts/build-pages.mjs): ' + stale.join(', '));
  process.exit(1);
}
console.log(check ? 'pages up to date' : stale.length ? 'rebuilt: ' + stale.join(', ') : 'nothing to rebuild');
