/* Green Graphite: small helpers for sites with one page per language. Load it with defer.
   The language switch is plain links and works without this file. The script adds three things:
   - a link in the switch keeps the #section the visitor is reading
   - the language a visitor picks is remembered
   - a visitor whose language differs from the page gets a hint with a link, never a redirect

   These run only on pages that list their languages with <link rel="alternate" hreflang="..."> in <head>.
   Hint text: data-hint (and data-close for the button) on the links of the switch, each in its own language.
   On every page it also closes an open language menu on Escape or a click outside. */
(function () {
  const openMenus = () => document.querySelectorAll(".gg-lang details[open]");
  document.addEventListener("click", (e) => openMenus().forEach((d) => { if (!d.contains(e.target)) d.open = false; }));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") openMenus().forEach((d) => { d.open = false; d.querySelector("summary").focus(); });
  });

  const KEY = "gg-lang", page = document.documentElement.lang;
  const nav = document.querySelector(".gg-lang");
  if (!nav || !document.querySelector('link[rel="alternate"][hreflang]')) return;
  const links = [...nav.querySelectorAll("a[hreflang]")];

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function remember(lang) { try { localStorage.setItem(KEY, lang); } catch (e) { /* storage blocked: the hint may come back */ } }

  function keepSection() { links.forEach((a) => { a.hash = location.hash; }); }
  keepSection();
  addEventListener("hashchange", keepSection);
  links.forEach((a) => a.addEventListener("click", () => remember(a.hreflang)));

  // earlier choice first, then the browser's languages; the first one this page exists in wins
  const wanted = [read(), ...navigator.languages.map((l) => l.toLowerCase().split("-")[0])]
    .find((l) => links.some((a) => a.hreflang === l));
  const target = links.find((a) => a.hreflang === wanted);
  if (!target || wanted === page || !target.dataset.hint) return;

  const hint = document.createElement("div");
  hint.className = "gg-lang-hint";
  hint.lang = wanted;
  const go = document.createElement("a");
  go.href = target.href;
  go.hreflang = wanted;
  go.textContent = target.dataset.hint;
  go.addEventListener("click", () => { go.hash = location.hash; remember(wanted); });
  const close = document.createElement("button");
  close.type = "button";
  close.className = "gg-icon-btn";
  close.setAttribute("aria-label", target.dataset.close || "Close");
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  close.addEventListener("click", () => { remember(page); hint.remove(); });
  hint.append(go, close);
  document.querySelector("main").prepend(hint);
})();
