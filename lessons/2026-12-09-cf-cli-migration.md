# 2026-12-09 rafiq-cdn: Wrangler to cf 1.0

## What
`cdn/` deploys with `cf deploy` from `cdn/cloudflare.config.ts` (Wrangler bundler, `cdn/wrangler.config.ts`
holds the asset source `../.cdn-dist`). `cdn/package.json` is new (cf + wrangler, pnpm); CI installs it
and runs `pnpm exec cf deploy` in `cdn/` instead of `npx wrangler@4 deploy`.

## Mistakes
- `cf migrate` saw `cdn/config.json` (the app's remote config) and decided the folder was a Hugo site:
  it wrote `"deploy": "hugo && cf deploy public"` and `cf deploy` ran hugo. Fixed by renaming the file on
  disk to `app-config.json`; it is still served at `/config.json`.
- It also ran npm (no lockfile here), left a half-installed wrangler and a stray tsconfig.json; I redid it with pnpm.
- `minimumReleaseAge: 0` (owner-approved) is needed for cf 1.0.0 in the new cdn/pnpm-workspace.yaml; remove after 2026-12-09 19:10 UTC.

## What worked
- Dry-run upload 5.04 KiB, 991 asset files, identical to `wrangler deploy --dry-run`.

## Rules
- A file named config.json next to a Worker triggers framework detection; read what `cf deploy` delegates to.
