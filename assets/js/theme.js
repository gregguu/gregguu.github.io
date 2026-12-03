/*
 * Light/dark switch in the header.
 * The head script already picked a theme before the page drew; this file
 * wires up the button, remembers the choice, and keeps following the
 * system setting until someone picks a theme themselves.
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var button = document.querySelector("button.theme-toggle");
  var setting = document.querySelector("[data-theme-setting]"); // the same switch, inside the menu
  var meta = document.querySelector('meta[name="theme-color"]');
  var system = window.matchMedia("(prefers-color-scheme: dark)");

  function saved() {
    try { return localStorage.getItem("theme"); } catch (e) { return null; }
  }

  function apply(theme) {
    var dark = theme === "dark";
    root.setAttribute("data-theme", theme);
    if (meta) meta.setAttribute("content", dark ? "#0E1424" : "#EEF1F5");
    if (button) {
      button.setAttribute("aria-pressed", dark ? "true" : "false");
      var t = window.ggLang ? window.ggLang.t : function (en) { return en; };
      button.title = dark ? t("Switch to light mode", "Passer au mode clair") : t("Switch to dark mode", "Passer au mode sombre");
    }
    if (setting) setting.setAttribute("aria-checked", dark ? "true" : "false");
    // surface.js listens for this to recolour the dot grid
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: theme } }));
  }

  apply(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
  // the button's tooltip follows bonjour mode (lang.js)
  document.addEventListener("langchange", function () { apply(root.getAttribute("data-theme") === "dark" ? "dark" : "light"); });

  function flip(e) {
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", next); } catch (err) {}
    // with animations on, the switch throws a shuriken and the new theme opens
    // up behind it (shuriken.js); it plays its own sounds
    var from = e && e.currentTarget;
    if (from === setting) from = setting.querySelector(".theme-toggle") || setting;
    if (window.ggShuriken && window.ggShuriken.slice(from, function () { apply(next); }, next === "dark")) return;
    apply(next);
    if (window.ggSound) window.ggSound.play(next === "dark" ? "off" : "on");
    // short buzz on phones, like the game does
    if (navigator.vibrate) navigator.vibrate(8);
  }
  if (button) {
    button.hidden = false;
    button.addEventListener("click", flip);
  }
  if (setting) setting.addEventListener("click", flip);

  var onSystem = function (e) {
    if (!saved()) apply(e.matches ? "dark" : "light");
  };
  if (system.addEventListener) system.addEventListener("change", onSystem);
  else if (system.addListener) system.addListener(onSystem);
})();
