# A store button with no reason beside it

## What

Ten tools and countdowns and every Ramadan page (337 pages) now say, in one sentence above the store
buttons, what the app adds to that page. Every city timetable prints on one A4 sheet. The code, the
baseline numbers and the re-check dates (30 January, then after 8 February) are in the app repo's lesson of
the same name.

## Mistakes

- The sheet was called ready to print after one print, of Cairo in Arabic. In English and French the last
  line of a note came out on a second sheet, and in Canada a whole note did. Print the page with the most text.
- A rule in the shared CSS would have changed all 86 reciter pages, and their dates in the sitemap, for a
  sentence they do not carry.

## Rules

- A style only some pages need goes only into those pages.
- After a rebuild, count the changed files by folder before committing: a folder that should not be there is the bug.
