# The weekly recovery copy (2026-12-27)

**What:** the server's databases now get one encrypted copy a week, kept 30 days at most, so a deleted
account can outlive its deletion inside one. `index.html` section 14 and `delete-account.html` say so, in Arabic and English.

**Mistakes:** the deletion page promised "immediately" and named no exception, though Cloudflare's own
recovery history already kept deleted rows for days. That was true before the copies began, and nobody had written it down.

**What worked:** the pages went live before the first copy was kept, and a headless browser read the
computed direction of each new Arabic block.

**Rules:**
- A new copy of people's data is a policy change first and a script second.
- Every page that promises a deletion time says how long a copy can outlive it, in both languages.
- A promise of 30 days needs a deletion set earlier than 30, for the day the machine that deletes is off.
