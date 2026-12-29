// One page, one language. On 29 Dec 2026 English pages showed Arabic links in their footer and
// carried Arabic menus in their code. Two things keep that from coming back:
//   oneLanguage(html)  the build step: a page with its own URL per language keeps only its half of
//                      the shared header (partials.mjs runs it on every page it fills)
//   strays(html)       the check: every text and label a page shows in the other language
//                      (one-language.test.mjs fails on any, for every page of the site)
const AR = /[\u0600-\u06ff]/;
const LATIN = /[A-Za-z]{3}/;
// Names stay as they are in either language.
const NAMES = /^(\S+@\S+\.\w+|Mohamed Gado|Everkinetic|Workout Guide|CC BY-SA 4\.0|Rafiq|PostHog|Anthropic|OpenAI|Google( Play)?|NFC|App Store|TikTok|LinkedIn|RevenueCat|BigDataCloud|OpenFreeMap|Open-Meteo|Version française|OpenStreetMap( \(Nominatim\))?|AlQuran Cloud|everyayah\.com|mp3quran(\.net)?|Radiojar|Anchor|SoundCloud|Spreaker|EAS Observe|Aladhan|Cloudflare|Expo|Android|iPhone|iPad|iOS)$/i;
// A dhikr or ayah is recited in Arabic, so an English adhkar page quotes it as it is.
const ADHKAR = /<p class="txt" lang="ar"[\s\S]*?<\/p>/g;
// A reciter page names the reciter in both scripts, and the tasbih choices are the dhikr itself.
const RECITER = /(<p class="meta">[^<]*)<span lang="(?:ar|en)" dir="(?:rtl|ltr)">[^<]*<\/span>/g;
const TASBIH = /<b lang="ar" dir="rtl">[^<]*<\/b>(?=\s*<small>)/g;
const count = (re, t) => (t.match(re) ?? []).length;
const VOID = new Set(['meta', 'link', 'img', 'br', 'hr', 'input', 'source', 'path', 'circle', 'rect', 'line', 'use', 'polyline', 'polygon']);

/** The page's language when each language has its own URL (<html data-alt>), or null when one URL holds both. */
export const pageLang = (html) => (/<html[^>]*\sdata-alt="/.test(html) ? html.match(/<html[^>]*\slang="(\w+)"/)?.[1] ?? null : null);

export function oneLanguage(html) {
  const lang = pageLang(html);
  if (!lang) return html;
  const other = lang === 'ar' ? 'en' : 'ar';
  return html.replace(/<header class="top"[\s\S]*?<\/header>/, (h) =>
    h
      .replace(new RegExp(`\\s*<a class="brand" lang="${other}"[\\s\\S]*?</a>`, 'g'), '')
      .replace(new RegExp(`\\s*<nav class="topnav" lang="${other}"[\\s\\S]*?</nav>`), '')
      .replace(new RegExp(` data-(?:dark|light)-${other}="[^"]*"`, 'g'), '')
      .replace(/(data-dark-\w+="([^"]*)"[^>]*? aria-label=")[^"]*"/, '$1$2"')
      .replace('aria-label="Language · اللغة"', `aria-label="${lang === 'ar' ? 'اللغة' : 'Language'}"`)
      .replace(/(id="btn-(en|ar)"[^>]*aria-pressed=")[^"]*"/g, (_, a, l) => `${a}${l === lang}"`)
  );
}

/** Every piece of text or label in `html` that is in the wrong language, where it stands. */
export function strays(html) {
  const root = html.match(/<html[^>]*\slang="(\w+)"/)?.[1] ?? 'en';
  // The French Ramadan pages have their own frame and no data-alt.
  const own = pageLang(html) ?? (root === 'fr' ? root : null);
  const found = new Set();
  const stack = [];
  // Marking a link lang="ar" does not make it belong on an English page. Only a page that holds both
  // languages on purpose is read block by block, by the nearest lang.
  const lang = () => own ?? stack.findLast((t) => t.lang)?.lang ?? root;
  const look = (text, where) => {
    const t = text
      .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
      .replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t || stack.some((x) => /^btn-(en|ar)$/.test(x.id) || x.cls === 'frlang')) return; // the language switch names each language in itself
    // An Arabic page may name an app or a gym word in Latin letters; a line that is mostly Latin is English.
    const bare = t.replace(/^[^\p{L}]+|[^\p{L}\d]+$/gu, '');
    const wrong = lang() === 'ar' ? LATIN.test(t) && !NAMES.test(t) && !NAMES.test(bare) && (!AR.test(t) || (count(/[A-Za-z]/g, t) > 24 && count(/[A-Za-z]/g, t) > 2 * count(/[\u0600-\u06ff]/g, t))) : AR.test(t);
    if (wrong) found.add(`${where}: ${t.slice(0, 80)}`);
  };
  const body = html.replace(/<!doctype[^>]*>/i, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|code)\b[\s\S]*?<\/\1>/g, '').replace(ADHKAR, '').replace(/rel="canonical" href="[^"]*\/reciters\b/.test(html) ? RECITER : /$^/, '$1').replace(TASBIH, '');
  for (const [, close, tag, attrs = '', text] of body.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g)) {
    if (text !== undefined) {
      look(text, stack.at(-1)?.tag ?? 'page');
    } else if (close) {
      const i = stack.findLastIndex((t) => t.tag === tag);
      if (i >= 0) stack.length = i;
    } else {
      const at = Object.fromEntries([...attrs.matchAll(/([\w:-]+)=(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1], m[2] ?? m[3]]));
      stack.push({ tag, id: at.id ?? '', cls: at.class, lang: at.lang });
      // On a two-language page the theme button is relabelled by switch.js, and the switch is named in both.
      for (const k of ['alt', 'aria-label', 'title', 'placeholder', 'data-some', 'data-none']) if (at[k] && (own || (!/\btheme\b/.test(at.class) && !/^Language · /.test(at[k])))) look(at[k], `${tag} ${k}`);
      if (VOID.has(tag) || attrs.endsWith('/')) stack.pop();
    }
  }
  return [...found];
}
