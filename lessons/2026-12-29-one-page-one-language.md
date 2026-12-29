# One page, one language

**What.** The English footer listed Arabic links, the Arabic footer English ones, and each page carried the other language's menu in its code. The owner saw it on the Hadeed site; this one had the same footer.

**Mistakes**
- A link marked with its `lang` was treated as fine. It helps a screen reader. Everyone else still meets a foreign word in the list.
- The French Ramadan pages kept a small Arabic name in the header. They have no `data-alt`, so the check read them as two-language pages and let it pass. Those pages are written in the app repo (`pnpm site:pages`), so the fix is there too.
- A reader who opened the policy in Arabic and picked English was sent back to Arabic on reload, because the address still ended in `#ar`.

**What worked**
- `scripts/one-language.mjs`: the build drops the other language's half of the header, and the check fails on any text or label in the wrong one. Only names are let through.

**Rules**
- The way to the other language is the switch and hreflang, never a link in a list.
- A link to the policy opens it in the page's language (`#ar` from Arabic pages).
- Every page is in the check, whichever repo writes it.
