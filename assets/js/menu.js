/*
 * The menu in the header: every project, the pages, and a setting to turn
 * the warp animation off. It's a <dialog>, so focus stays inside it and Esc
 * closes it.
 *
 * When the header links are showing, they fly into the menu button one by
 * one before the menu opens, and fly back out to their places when it closes.
 */
(function () {
  "use strict";

  var dialog = document.getElementById("site-menu");
  var opener = document.querySelector("[data-menu-open]");
  if (!dialog || !opener || typeof dialog.showModal !== "function") return;
  var root = document.documentElement;
  var KEY = "gg-anim";

  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".site-nav li"));
  var busy = false, tucked = [];

  function navShowing() {
    return !calm && navLinks.length && navLinks[0].offsetParent !== null && typeof navLinks[0].animate === "function";
  }

  // how far each link has to travel to land in the middle of the button
  function offsetToButton(el) {
    var a = el.getBoundingClientRect(), b = opener.getBoundingClientRect();
    return { x: b.left + b.width / 2 - (a.left + a.width / 2), y: b.top + b.height / 2 - (a.top + a.height / 2) };
  }

  // the button gives a little bounce as each link lands in it
  function gulp() {
    opener.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }],
      { duration: 180, easing: "ease-out" });
  }

  function showMenu() {
    dialog.showModal();
    opener.setAttribute("aria-expanded", "true");
    root.classList.add("menu-open");
  }

  function open() {
    if (busy || dialog.open) return;
    if (!navShowing()) { showMenu(); return; }
    busy = true;
    // the link closest to the button goes in first
    var order = navLinks.slice().reverse();
    var left = order.length;
    tucked = order.map(function (li, i) {
      var d = offsetToButton(li);
      var anim = li.animate([
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        { transform: "translate(" + d.x + "px, " + d.y + "px) scale(0.15)", opacity: 0 }
      ], { duration: 300, delay: i * 80, easing: "cubic-bezier(0.55, 0, 0.75, 0.2)", fill: "forwards" });
      anim.onfinish = function () {
        gulp();
        left -= 1;
        if (left === 0) { busy = false; showMenu(); }
      };
      return { li: li, anim: anim };
    });
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  // links come back out in the reverse order they went in
  function untuck() {
    if (!tucked.length) return;
    var back = tucked.slice().reverse();
    tucked = [];
    back.forEach(function (t, i) {
      t.anim.cancel(); // back in place first, so the distance is measured from home
      var d = offsetToButton(t.li);
      var out = t.li.animate([
        { transform: "translate(" + d.x + "px, " + d.y + "px) scale(0.15)", opacity: 0 },
        { transform: "translate(0, 0) scale(1)", opacity: 1 }
      ], { duration: 360, delay: i * 80, easing: "cubic-bezier(0.2, 1.3, 0.4, 1)", fill: "backwards" });
      if (i === 0) gulp();
      out.onfinish = function () { out.cancel(); };
    });
  }

  dialog.addEventListener("close", function () {
    opener.setAttribute("aria-expanded", "false");
    root.classList.remove("menu-open");
    untuck();
  });

  opener.addEventListener("click", open);
  dialog.querySelector("[data-menu-close]").addEventListener("click", close);
  // a click on the dark backdrop (outside the panel) closes it
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog) {
      var r = dialog.getBoundingClientRect();
      var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) close();
    }
  });

  // links: close the menu, then warp from where the link was
  Array.prototype.forEach.call(dialog.querySelectorAll("a[href]"), function (a) {
    a.addEventListener("click", function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var url = new URL(a.href, location.href);
      if (url.pathname === location.pathname) { e.preventDefault(); close(); return; }
      if (typeof window.ggWarpTo !== "function") return;
      e.preventDefault();
      var box = a.getBoundingClientRect();
      close();
      window.ggWarpTo(a.href, box);
    });
  });

  // the warp setting, remembered in this browser
  var toggle = dialog.querySelector("[data-setting-warp]");
  function warpOn() {
    try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; }
  }
  function render() { toggle.setAttribute("aria-checked", warpOn() ? "true" : "false"); }
  toggle.addEventListener("click", function () {
    try { localStorage.setItem(KEY, warpOn() ? "off" : "on"); } catch (e) { /* storage unavailable */ }
    render();
  });
  render();
})();
