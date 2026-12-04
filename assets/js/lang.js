/*
 * Bonjour mode. Type "bonjour" anywhere on the site (not in a text box) and
 * the whole site switches to French on the spot. Type "hello" to switch back.
 * It lasts while you browse (this tab), so the next visit starts in English.
 * On a phone there's no keyboard on the page, so the terminal does it: hold
 * the >_ button in the footer to open it, then type bonjour.
 *
 * Pages keep their French right next to the English:
 *   data-fr="..."              this element's content in French (HTML)
 *   data-fr-label / -title / -alt / -placeholder   the same for those attributes
 *   <main data-title-fr="..."> the page's title in French
 * Scripts ask ggLang.t("English", "Français") for their words, and listen for
 * "langchange" if something on screen needs redrawing when it flips.
 *
 * This loads first, so a page opened in French is French before it shows.
 */
(function () {
  "use strict";

  var KEY = "gg-lang";
  var root = document.documentElement;
  var EN = root.getAttribute("lang") || "en-CA";
  var lang = "en";
  try { lang = sessionStorage.getItem(KEY) === "fr" ? "fr" : "en"; } catch (e) { /* storage blocked */ }

  var ATTRS = [["data-fr-label", "aria-label"], ["data-fr-title", "title"], ["data-fr-alt", "alt"], ["data-fr-placeholder", "placeholder"]];

  function fr() { return lang === "fr"; }
  function t(en, frText) { return fr() && frText != null ? frText : en; }

  function each(scope, sel, fn) { Array.prototype.forEach.call(scope.querySelectorAll(sel), fn); }

  // Swap every marked element in `scope` to the current language. The
  // English is kept on the element itself, so switching back restores it.
  function apply(scope) {
    scope = scope || document;
    each(scope, "[data-fr]", function (el) {
      if (fr()) {
        if (el.__en == null) el.__en = el.innerHTML;
        el.innerHTML = el.getAttribute("data-fr");
      } else if (el.__en != null) {
        el.innerHTML = el.__en;
        el.__en = null;
      }
    });
    ATTRS.forEach(function (pair) {
      each(scope, "[" + pair[0] + "]", function (el) {
        var keep = "__en_" + pair[1];
        if (fr()) {
          if (el[keep] == null) el[keep] = el.getAttribute(pair[1]) || "";
          el.setAttribute(pair[1], el.getAttribute(pair[0]));
        } else if (el[keep] != null) {
          el.setAttribute(pair[1], el[keep]);
          el[keep] = null;
        }
      });
    });
    root.setAttribute("lang", fr() ? "fr-CA" : EN);
    root.classList.toggle("lang-fr", fr());
    root.classList.remove("lang-pending");
    title();
  }

  // the tab title follows too (pages.js copies the English one over on every page)
  function title() {
    var main = document.getElementById("main");
    if (!main) return;
    if (main.__titleEn == null) main.__titleEn = document.title;
    var frTitle = main.getAttribute("data-title-fr");
    document.title = fr() && frTitle ? frTitle : main.__titleEn;
  }

  function set(next, quiet) {
    next = next === "fr" ? "fr" : "en";
    if (next === lang) { if (!quiet) toast(); return; }
    lang = next;
    try { if (fr()) sessionStorage.setItem(KEY, "fr"); else sessionStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
    apply(document);
    document.dispatchEvent(new CustomEvent("langchange", { detail: { lang: lang } }));
    if (!quiet) {
      toast();
      if (window.ggSound) window.ggSound.play("success", { gain: 0.7 });
    }
  }

  // A little note at the bottom of the screen, in the language you just chose,
  // with a button to switch straight back. It stays while the pointer is on it.
  var note = null, noteTimer = 0;
  function hideSoon(ms) {
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { if (note) note.classList.remove("is-on"); }, ms);
  }
  function toast() {
    if (!note) {
      note = document.createElement("div");
      note.className = "lang-toast";
      note.setAttribute("role", "status");
      note.addEventListener("click", function (e) {
        if (e.target.closest(".lang-toast__undo")) set(fr() ? "en" : "fr");
      });
      note.addEventListener("pointerenter", function () { clearTimeout(noteTimer); });
      note.addEventListener("pointerleave", function () { hideSoon(2500); });
      note.addEventListener("focusin", function () { clearTimeout(noteTimer); });
      note.addEventListener("focusout", function () { hideSoon(2500); });
      document.body.appendChild(note);
    }
    note.innerHTML = fr()
      ? "<p><b>Bonjour!</b> Le site est maintenant en français.</p>" +
        "<p><button type=\"button\" class=\"lang-toast__undo\">Revenir à l’anglais</button>" +
        " <span>ou tapez le mot <kbd>hello</kbd> au clavier</span></p>"
      : "<p><b>Hello!</b> The site's back in English.</p>" +
        "<p><button type=\"button\" class=\"lang-toast__undo\">Back to French</button>" +
        " <span>or type the word <kbd>bonjour</kbd> on your keyboard</span></p>";
    note.classList.remove("is-on");
    void note.offsetWidth;
    note.classList.add("is-on");
    hideSoon(7000);
  }

  // Listen for the words. Letters typed into a text box don't count, so
  // writing "bonjour" in a message never flips the site by accident.
  var typed = "";
  function inField(t) {
    return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  }
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || inField(e.target)) return;
    if (window.ggTerminal && window.ggTerminal.isOpen()) return; // the terminal has its own bonjour command
    if (!e.key || e.key.length !== 1 || !/[a-z]/i.test(e.key)) return;
    typed = (typed + e.key.toLowerCase()).slice(-7);
    if (/bonjour$/.test(typed)) { typed = ""; set("fr"); }
    else if (/hello$/.test(typed)) { typed = ""; set("en"); }
  });

  // pages.js swaps the content on every page: translate the new content
  document.addEventListener("pagechange", function () { if (fr()) apply(document.getElementById("main") || document); else title(); });

  window.ggLang = { fr: fr, t: t, get: function () { return lang; }, set: set, apply: apply };

  if (fr()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { apply(document); });
    else apply(document);
  } else root.classList.remove("lang-pending");
})();
