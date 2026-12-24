# Phone tables are one card per row

## What

Privacy and deletion tables were 560px wide in a phone frame, so the last column sat behind a sideways
scroll that a keyboard could not reach (axe `scrollable-region-focusable`). A phone now gets one
labelled card per row, the way masareef-privacy has done it since 6 Nov: `labelCells` in
`scripts/partials.mjs` copies each header onto its cells at build time.

## Mistakes

- masareef-privacy fixed the same table on 6 Nov and nobody carried it here. The partials are copies,
  so a fix in one repo is a fix owed to the other three.
- The first version passed axe and the overflow check while its caption printed one word a line. Only
  the screenshot showed it.

## What worked

- Rendering every table at 320, 390 and 700px in both languages, then opening the pictures.

## Rules

- A change to `partials/` or `labelCells` goes to all four privacy repos the same day.
- `display: block` on a table needs `display: block` on its caption.
