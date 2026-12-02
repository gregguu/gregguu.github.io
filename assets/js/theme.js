/*
 * Light/dark switch in the header.
 * The head script already picked a theme before the page drew; this file
 * wires up the button, remembers the choice, and keeps following the
 * system setting until someone picks a theme themselves.
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var button = document.querySelector(".theme-toggle");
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
      button.title = dark ? "Switch to light mode" : "Switch to dark mode";
    }
    // surface.js listens for this to recolour the dot grid
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: theme } }));
  }

  apply(root.getAttribute("data-theme") === "dark" ? "dark" : "light");

  if (button) {
    button.hidden = false;
    button.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      try { localStorage.setItem("theme", next); } catch (e) {}
      apply(next);
      // short buzz on phones, like the game does
      if (navigator.vibrate) navigator.vibrate(8);
    });
  }

  var onSystem = function (e) {
    if (!saved()) apply(e.matches ? "dark" : "light");
  };
  if (system.addEventListener) system.addEventListener("change", onSystem);
  else if (system.addListener) system.addListener(onSystem);
})();
