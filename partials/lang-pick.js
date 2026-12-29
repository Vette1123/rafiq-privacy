// Resolve the language BEFORE first paint. The whole document flips direction, so deciding
// after paint moved the header across the viewport: a visible LTR to RTL flash and a layout
// shift on every Arabic visit. ONE storage key for the whole site, install page included, so a
// choice made on any page holds on every other.
//
// Two kinds of page: most carry both languages and flip in place; the install page is one URL
// per language (go, go-ar), names the other in <html data-alt>, and is swapped for it instead.
(function () {
  var root = document.documentElement;
  var served = root.lang === "ar" ? "ar" : "en";
  var alt = root.getAttribute("data-alt");
  function stored() {
    try {
      // go-lang: the install page's own key until 6 Nov 2026, read so an old choice still counts.
      return localStorage.getItem("rafiq-privacy-lang") || localStorage.getItem("go-lang");
    } catch (e) {
      return null; // private browsing can block storage
    }
  }
  // The language this tab last showed. sessionStorage: it ends with the tab, so a fresh visit
  // later follows the phone again.
  function shownLang() {
    try {
      var v = sessionStorage.getItem("rafiq-privacy-shown");
      return v === "ar" || v === "en" ? v : null;
    } catch (e) {
      return null;
    }
  }
  // A deep link to a section anchor wins over the stored choice, so a shared section link
  // always lands on the section it names.
  function pick() {
    // #ar: the policy link in the Arabic menu and footer. Without it an Arabic page sent a reader whose
    // browser is in English to the English policy.
    if (/^#ar(-|$)/.test(location.hash)) return "ar";
    if (/^#en-/.test(location.hash)) return "en";
    var saved = stored();
    if (saved === "ar" || saved === "en") return saved;
    // A crawler reads the page in the language it is served in: the bank pages earn their
    // impressions in Arabic, and Googlebot's en-US would otherwise hide that copy.
    if (/bot|crawl|spider|slurp/i.test(navigator.userAgent || "")) return served;
    // Someone who opened the Arabic install URL asked for Arabic, whatever their phone's locale.
    if (alt && served === "ar") return "ar";
    // The language this tab was last SHOWN carries to the next page, so a link never changes it:
    // only the toggle (stored above) does. Without this, an English page on an Arabic-locale phone
    // flipped to Arabic the moment a nav link opened a two-language page.
    var shown = shownLang();
    if (shown) return shown;
    return (navigator.language || "en").toLowerCase().indexOf("ar") === 0 ? "ar" : "en";
  }
  var lang = pick();
  if (alt && lang !== served) {
    // Nothing paints in the wrong language on the way out.
    root.style.visibility = "hidden";
    location.replace(alt + location.search + location.hash);
    return;
  }
  try {
    sessionStorage.setItem("rafiq-privacy-shown", lang);
  } catch (e) {
    // Blocked storage: the next page falls back to the phone language.
  }
  root.lang = lang;
  root.dir = lang === "ar" ? "rtl" : "ltr";
  root.classList.add("lang-" + lang);
})();
