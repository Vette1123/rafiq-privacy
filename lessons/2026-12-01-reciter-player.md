# Reciter pages play al-Fatiha

## What
Reciter pages ranked 5th to 8th on Bing for "listen" searches with 209 impressions and 2 clicks, and
none of them could play anything. 40 of the 42 reciter pages, in both languages, now carry a native
player over al-Fatiha, built from the app's own sources. The adhkar page plays Ayat al-Kursi. The two
per-surah reciters (Ahmad Talib, Saud al-Jumah) have no ayah files, so they have no player.

## Mistakes
- The generator edit went through a shell heredoc, which ate every regex backslash. The source parser
  then matched nothing, and the audio probe said "1 url, 0 bad": a pass over an empty list. Only the
  missing count gave it away.
- A seek-to-the-end probe said the ayat never hand over. Playing in real time showed 1 to 7 in order:
  the first file's header states 39 s for a clip under 3 s, so seeking near the end means nothing.
- The other adhkar recordings were nearly put on the page. They name no reciter and no license.

## What worked
Checking all 281 URLs before publishing, and playing a page in headless Chrome at 320 px.

## Rules
- A null audio source is allowed only for a surahFile reciter; the test fails on any other.
- Publish only recordings whose reciter is named.
