# 2026-12-24: the header's Download opened another page, not a store

## What
- 28 days of phone visits across the app sites: 79 on Rafiq and 53 on Masareef tapped the header's
  Download (or the logo beside it, same link). 39 and 20 of them never reached a store.
- On the install page itself that link pointed at the install page: 28 of 66 phone visits to Rafiq's
  Arabic one tapped it, 51 taps, and it only reloaded.
- `partials/header.js` now gives Download the link of the page's own store badge on an iPhone or an
  Android phone, so the campaign tag and an invite code (`?s=ref-`) stay true. A computer keeps the
  install page, and so does Android on an app with no public Play listing (Hadeed).
- The same block is in rafiq-, masareef-, nafis- and hadeed-privacy. `scripts/download-link.test.mjs`
  runs the script each built page carries as an iPhone, an Android phone, Windows and a Mac.

## Mistakes
- "Download" went to a page that asks the same question again, on every page, since the header was
  made. The clicks were in PostHog as `element_clicked` the whole time; only store clicks were read.
- I first read a week-on-week fall in Rafiq store taps as a break and looked for the commit. By week
  the rate runs 28%, 37%, 23%, 31%: one good week, no break. The leak was in the same table.
- The old header test's fake browser had no `navigator`, so four suites went red on the first run.

## Rules
- Read what people tap that is NOT a conversion: a tap on "Download" with no store after it is a leak.
- A link to the page it sits on is a dead button. Point it at the action or drop it.
- The logo and Download share an href, so the two taps cannot be told apart in the old numbers.
