# The Person entity carries no gaming handle

## What
JSON-LD listed the owner's gaming TikTok under the portfolio's Person @id. It is out; the footer link stays.

## Mistakes
The first regression test failed to load (a heredoc ate its backslashes), so its "red" proved nothing.

## What worked
Putting the committed file back, one at a time, and seeing the test fail on it.

## Rules
A red test counts only when its own assertion is what fails.
