# Lessons

| Date | Lesson | The one thing |
|---|---|---|
| 2026-12-26 | [The Ramadan pages were never checked](2026-12-26-ramadan-pages-were-never-checked.md) | A check that walks named folders asserts its count against every page on disk. |
| 2026-12-26 | [One Pages build per push](2026-12-26-one-pages-build-per-push.md) | CI for the four app sites lives in masareef-privacy's shared workflows. |
| 2026-12-25 | [Phone tables are one card per row](2026-12-25-phone-tables-as-cards.md) | A fix in one privacy repo is owed to the other three; open the screenshot, passing checks missed a broken caption. |
| 2026-12-24 | [The header's Download opened another page](2026-12-24-download-went-to-a-page.md) | 59 of 132 phone visits that tapped it never reached a store; it now takes the page's own badge link. Read the taps that are not conversions. |
| 2026-12-23 | [Adhkar text pages](2026-12-23-adhkar-text-pages.md) | A new page family gets a link from `/go` and `/go-ar` the day it ships; hand-kept JSON is edited in place |
| 2026-12-22 | [Policy date in step](2026-12-22-policy-date-in-step.md) | A policy edit moves three dates; `check:legal` in portfolio-v1 compares them. |
| 2026-12-17 | [Nav keeps language](2026-12-17-nav-keeps-language.md) | A shown language is remembered for the session; the phone locale is only a first-visit guess. |
| 2026-12-01 | [Reciter pages play al-Fatiha](2026-12-01-reciter-player.md) | A check over an empty list passes: assert the count. Verify playback in real time, not by seeking. |
| 2026-11-29 | [IndexNow ping removed](2026-11-29-indexnow-ping-removed.md) | Only the deploy that makes a page live announces it. |
| 2026-11-01 | [Install page indexable](2026-11-01-go-page-indexable.md) | The install page becomes indexable, in two languages. |
| 2026-11-05 | [Install page story](2026-11-05-go-page-story.md) | The install page tells the app's story. |
| 2026-11-06 | [One header, sticky, visits](2026-11-06-one-header-sticky-analytics.md) | One header, one remembered language, visits counted. |
| 2026-11-06 | [Site partials ported](2026-11-06-site-partials-port.md) | Masareef's partials, nav and footer ported. |
| 2026-11-07 | [Real marks, same origin](2026-11-07-real-marks-same-origin.md) | Real social marks, images served same-origin. |
| 2026-11-07 | [Social links, sameAs](2026-11-07-social-links-sameas.md) | Social links in the footer, profiles in sameAs. |
| 2026-11-07 | [Subdomain pageviews](2026-11-07-subdomain-pageviews.md) | Subdomain pageviews log under their canonical page. |
| 2026-11-10 | [Policy breadcrumb](2026-11-10-policy-breadcrumb.md) | The JSON-LD trail matches the first visible trail, pinned by a test on the real page. |
| 2026-11-12 | [Reciter and feature pages](2026-11-12-reciter-feature-pages.md) | Generated Arabic reciter and feature pages, linked from the install page; the site repo only holds the output. |
| 2026-11-14 | [Contact email moved to Gmail](2026-11-14-contact-email-gmail.md) | Exclude paths with `:(exclude)`, never `:!_`; generators and their output change together |
| 2026-11-14 | [SEO polish](2026-11-14-seo-polish.md) | One SEO/link check pins titles, hreflang, JSON-LD and sibling-app links; footers regenerate on every page. |
| 2026-11-17 | [Landing features and images on www](2026-11-17-landing-features-and-images.md) | New app features join `more` (and so `featureList`); every image URL is www go-img. |
| 2026-11-17 | [Reciter and feature pages load images from the host that served them](2026-11-17-relative-page-images.md) | Pages served from two hosts get relative asset URLs; index pages stay absolute. |
| 2026-11-17 | [build-go runs from any folder](2026-11-17-build-go-cwd.md) | Scripts resolve the repo from import.meta.url, never cwd; --check compares through CRLF normalisation. |
| 2026-11-19 | [Pageviews go to PostHog, not Vercel](2026-11-19-posthog-pageviews.md) | A host move needs a grep for its dead paths; the beacon uses the absolute www ingest URL. |
| 2026-11-23 | [Policy for optional Cloud sync](2026-11-23-optional-sync-policy.md) | Grep the claim, not the section; new pages join build-pages PAGES. |
| 2026-11-23 | [The CDN Worker never copies audio in JS](2026-11-23-cdn-cpu-flat.md) | Skip with BYOB into one small buffer; a spy on getReader() misses pipeThrough and arrayBuffer(). |
| 2026-11-23 | [The deploy check stops spending the Worker quota](2026-11-23-verify-spends-no-quota.md) | Static files are free; only changed audio goes through the metered Worker. Tally by user agent first. |
| 2026-11-28 | [SEO audit: already at the bar](2026-11-28-seo-audit-already-at-bar.md) | Canonical host is mohamedgado.com; use seo-check.mjs not grep; no rating or FAQ schema without real data. |
| 2026-12-01 | [The Person entity carries no gaming handle](2026-12-01-one-person-entity.md) | Pages that share an @id are one entity: their sameAs lists add up. |
| 2026-12-05 | [Design detector pass](2026-12-05-design-detector-pass.md) | The reading-column cap lives in every grid that holds .prose; fix the partial and rebuild |
| 2026-12-09 | [cf CLI migration](2026-12-09-cf-cli-migration.md) | A config.json beside a Worker makes cf run hugo; read what cf deploy delegates to. |
| 2026-12-14 | [The CDN Worker shares the manifest, never the read](2026-12-14-cdn-orphaned-manifest-promise.md) | Never keep a pending promise in module scope in a Worker; cache the resolved value. |
| 2026-12-27 | [The weekly recovery copy](2026-12-27-weekly-recovery-copy.md) | Said on the page before the first copy is kept; every page that promises a deletion time says it, in both languages |
| 2026-12-29 | [One page, one language](2026-12-29-one-page-one-language.md) | The way to the other language is the switch, never a link in a list; a check reads every page for text in the wrong language. |
| 2027-01-02 | [The words people type](2027-01-02-words-people-type.md) | Two pages that give the same date are read side by side; titles under measurement stay, the text under them may change. |
| 2027-01-02 | [The adhkar on paper](2027-01-02-the-adhkar-on-paper.md) | A page that says it prints is printed before it ships; the white days page says the year people type |
| 2027-01-02 | [A store button with no reason beside it](2027-01-02-a-button-with-no-reason.md) | The button says what the app adds to this page; a style only some pages need goes only into those |
| 2027-01-02 | [The picture people tap](2027-01-02-the-picture-people-tap.md) | A large picture of the app is a link; a new way to the install page joins the selector in `partials/header.js`. |
