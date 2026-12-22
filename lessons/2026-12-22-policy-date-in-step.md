# The policy date is in three places

## What
The JSON-LD `dateModified` said 19 December while the page said 21. Both now say 21. The 84 reciter pages also link the tasbih and offline listening pages.

## Mistakes
The 21 December policy edit changed the visible date in both languages and missed the JSON-LD.

## What worked
`pnpm check:legal` in portfolio-v1 caught it.

## Rules
After a policy edit, run `pnpm check:legal` in portfolio-v1 before the push goes live.
