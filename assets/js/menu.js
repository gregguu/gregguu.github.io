/*
 * The menu in the header: every project, the pages, and a setting to turn
 * the warp animation off. It's a <dialog>, so focus stays inside it and Esc
 * closes it.
 */
(function () {
  "use strict";

  var dialog = document.getElementById("site-menu");
  var opener = document.querySelector("[data-menu-open]");
  if (!dialog || !opener || typeof dialog.showModal !== "function") return;
  var root = document.documentElement;
  var KEY = "gg-anim";

  function open() {
    dialog.showModal();
    opener.setAttribute("aria-expanded", "true");
    root.classList.add("menu-open");
  }
  function close() {
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener("close", function () {
    opener.setAttribute("aria-expanded", "false");
    root.classList.remove("menu-open");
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
