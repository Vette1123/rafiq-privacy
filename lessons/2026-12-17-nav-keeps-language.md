# The header nav never switches language (2026-12-17)

## What
Ported the masareef-privacy fix. lang-pick now stores the language a page shows in
`sessionStorage` (`rafiq-privacy-shown`) and uses it before the phone locale. Only the
toggle writes `localStorage`. Nav links were already right (EN to `/go` and `/privacy`, AR to
`/go-ar` and `/privacy`). New tests: `scripts/lang-pick.test.mjs` runs the real lang-pick.js
in `vm`; `scripts/nav.test.mjs` checks the header partial and every generated page.
The policy was brought in line with the app (share-card QR link, footer wording, dates).

## Mistakes
- `build-pages.mjs` never rebuilt `features/en/*` and `reciters/en/*`, so a partial change
  would have skipped 50 pages. Now it rebuilds them with the English footer.
- `localStorage` is per origin: github.io and www.mohamedgado.com do not share the toggle,
  so the session value only helps inside one tab.
- A "no account" footer contradicted the optional Cloud sync account.

## What worked
Writing the vm test first: 3 of 10 failed on the old lang-pick, all pass on the fix. The nav
test passed on old code, which proved cause 1 (Arabic-only link) was not present here.

## Rule
A language shown is remembered for the session; a phone locale is only a first-visit guess.
Every nav link targets the URL in its own language.
