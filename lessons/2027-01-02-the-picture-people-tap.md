# The picture people tap

**What.** The phone picture on the feature, reciter and index pages is a link: to the install page on a computer, to the phone's own store on a phone. Its taps are filed under `data-place="shot"`.

The English pages show the English app now (`go-img/<name>-en-*`), and the install page's small cards say the times its picture shows.

**Mistakes**
- The English pages showed the Arabic app, to 192 people in 28 days, while English captures of the same five screens sat in the app repo.
- Five people in 28 days tapped it again and again with nothing happening. The pages were checked for layout, never for what a tap does.

**Rules**
- `.shot a` is in the selector of `partials/header.js` that sends Download to the store. A new way to the install page goes there too.
- The generator and its tests are in the app repo: `lessons/2027-01-02-the-picture-people-tap.md` there.
