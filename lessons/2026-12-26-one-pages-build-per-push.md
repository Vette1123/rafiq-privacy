# One Pages build per push

**What.** `publish.yml` replaces `lastmod.yml` and the Pages branch build: it dates the pages, then
publishes once (Pages source: GitHub Actions). `deploy-portfolio.yml` skips pushes that change
nothing mohamedgado.com copies. Both call the shared workflows in masareef-privacy.

**Mistakes.** The dates commit landed seconds after every page push and started a second Pages
build, which cancelled the first: 18 of 44 Pages builds in 30 days ended red. masareef-privacy
had fixed exactly this for itself and nobody carried it over.

**What worked.** Every tracked file was compared with what Pages served, before and after.

**Rules.** A CI change for this site goes in masareef-privacy's `publish-site.yml` or
`portfolio-hook.yml`, so all four sites get it. Its lesson: `2026-12-26-one-publish-for-four-sites.md`.
