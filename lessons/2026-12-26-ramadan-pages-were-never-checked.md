# The Ramadan pages were never checked

## What
42 more Ramadan 2027 cities (78 in all, Arabic and English), and the Qibla table grew with them. While
landing them, `seo-check` turned out to skip `ramadan/`: it said "122 pages checked: ok" over a site
of about 200.

## Mistakes
- The folder list in `seo-check.mjs` was typed by hand when only `features` and `reciters` existed. The
  74 Ramadan pages shipped later and the green line was read as "all pages". They were clean, by luck
  and by the generator's own rules in rafiq-app, not by this check.

## What worked
- Comparing the count in the "ok" line with the number of files. The test now does that on every run.

## Rules
- A check that walks named folders asserts its count against every page on disk.
