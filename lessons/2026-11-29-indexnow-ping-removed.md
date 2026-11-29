# IndexNow ping removed from this repo

## What

- `.github/workflows/indexnow.yml` is gone, with its `scripts/indexnow-url*.mjs` helpers where they
  existed. mohamedgado.com's deploy (portfolio-v1 `scripts/seo-submit.ts`) pings IndexNow after the
  pages are live, and only for indexable pages.

## Mistakes

- The workflow pinged 90 s after a push, while the deploy hook waits 120 s before it even starts.
  Where it probed GitHub Pages instead of www, a new page answered 200 there and 404 on www.
- It sent noindex pages too.

## Rules

- A page is announced only by the deploy that makes it live.
  portfolio-v1 `lib/deploy-hook-workflow.test.ts` fails if this workflow comes back.
