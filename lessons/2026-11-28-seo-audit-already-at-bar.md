# SEO audit: the site was already at the bar

## What

Full SEO pass against masareef and hadeed. Rafiq already had everything they have and more: per-page
title and description in the page language, hreflang en/ar/x-default on /go and /go-ar, canonicals on
mohamedgado.com, MobileApplication with both store URLs, WebSite, Person, BreadcrumbList, OG and Twitter
with 2400x1260 og:image, `apple-itunes-app`, 56 Rafiq URLs in the portfolio sitemap with lastmod, 404
noindex, AI crawlers allowed, Lighthouse 100 on all four categories. The only change: rebuilt the stale
`delete-account.html` so `build-pages --check` (and the test suite) pass again.

## Mistakes

- The brief assumed Pages serves `rafiq.mohamedgado.com` with its own sitemap. It does not: the
  canonical host is `www.mohamedgado.com/projects/rafiq/...`, the sitemap and robots live in the
  portfolio repo, and this repo's `sitemap.xml` is empty on purpose. Editing it would have created
  cross-host sitemap entries Google ignores.
- A regex for `name="description"` missed the policy page because the tag spans lines, and I briefly
  reported it as missing. Check with the repo's own `seo-check.mjs`, not a one-line grep.
- First Lighthouse run on /go showed TBT 28 s and performance 64. Two reruns gave 100. One run is noise.

## What worked

- Reading `lessons/` and the existing `seo-check.mjs` first showed what was already pinned.
- Checking the live sitemap URLs (56, all 200, no redirects) instead of trusting the local files.

## Rules

- Do not add SEO features by copying masareef: it has an English feature set and a FAQ, Rafiq's feature
  and reciter pages are Arabic-only on purpose. Add FAQPage only with a visible FAQ.
- No aggregateRating: the App Store lookup returns 0 ratings. Add it only from real public numbers.
- Rafiq has no associatedDomains or intent filters, so no assetlinks or apple-app-site-association for it.
- Run `node scripts/build-pages.mjs` after any partial change, then `node --test scripts/`.
- Superseded the same day: the feature and reciter pages now have English twins under `features/en` and
  `reciters/en` (see the app repo's `lessons/2026-11-28-english-site-pages.md`). Arabic-only was never a rule, only
  "do not copy masareef's FAQ".
