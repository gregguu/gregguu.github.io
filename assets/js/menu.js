/*
 * The menu in the header: every project, the pages, and a setting to turn
 * the warp animation off. It's a <dialog>, so focus stays inside it and Esc
 * closes it.
 *
 * When the header links and the two switches are showing, they fly into
 * the menu button one by one. Only then does the menu open: it grows out of the button as a circle
 * with a glowing rim and a burst of star streaks, and its items appear one
 * after another. Closing shrinks it back into the button, then the links
 * fly back out to their places.
 */
(function () {
  "use strict";

  var dialog = document.getElementById("site-menu");
  var opener = document.querySelector("[data-menu-open]");
  if (!dialog || !opener || typeof dialog.showModal !== "function") return;
  var root = document.documentElement;
  var KEY = "gg-anim";

  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // everything in the header that tucks into the menu, left to right
  var tuckable = Array.prototype.slice.call(document.querySelectorAll(".site-nav li, .site-header button.mode-toggle, .site-header button.theme-toggle"));
  var busy = false, tucked = [];

  function showing() {
    if (calm || !tuckable.length || typeof tuckable[0].animate !== "function") return [];
    return tuckable.filter(function (el) { return el.offsetParent !== null && !el.hidden; });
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

  // ---------- The space reveal ----------
  var fx = document.createElement("canvas");
  fx.className = "menu__fx";
  fx.setAttribute("aria-hidden", "true");
  dialog.insertBefore(fx, dialog.firstChild);
  var items = dialog.querySelectorAll(".menu__top, .menu__heading, .menu__projects li, .menu__pages li, .setting");
  Array.prototype.forEach.call(items, function (el, i) {
    el.classList.add("stagger");
    el.style.setProperty("--i", i);
  });
  var REVEAL = 1100;

  function burst(ox, oy, radius) {
    var w = dialog.clientWidth, h = dialog.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.width = Math.round(w * dpr);
    fx.height = Math.round(h * dpr);
    var ctx = fx.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var dark = root.getAttribute("data-theme") === "dark";
    var stars = [];
    for (var i = 0; i < 80; i++) {
      stars.push({ a: Math.random() * Math.PI * 2, d: Math.random() * 20, v: 250 + Math.random() * 700, z: 0.3 + Math.random() * 0.7 });
    }
    var t0 = performance.now();
    function frame(now) {
      var t = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      var k = Math.min(1, t / (REVEAL / 1000));
      var e = 1 - Math.pow(1 - k, 3);
      // star streaks shooting out from the button
      var fade = Math.max(0, 1 - Math.max(0, t - 0.6) / 0.6);
      ctx.lineCap = "round";
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        st.d += st.v * (1 - k * 0.7) / 60;
        var len = 6 + st.v * 0.04 * (1 - k);
        var x1 = ox + Math.cos(st.a) * st.d, y1 = oy + Math.sin(st.a) * st.d;
        var x0 = ox + Math.cos(st.a) * Math.max(0, st.d - len), y0 = oy + Math.sin(st.a) * Math.max(0, st.d - len);
        ctx.strokeStyle = (dark ? "rgba(200,235,255," : "rgba(39,90,200,") + (fade * (0.25 + 0.6 * st.z)) + ")";
        ctx.lineWidth = 0.8 + st.z * 1.6;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      // the glowing rim of the opening circle
      if (k < 1) {
        ctx.save();
        ctx.shadowColor = "rgba(90,200,255,0.9)";
        ctx.shadowBlur = 18;
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(110,215,255," + (1 - k * 0.8) + ")";
        ctx.beginPath(); ctx.arc(ox, oy, Math.max(1, radius * e), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (t < 1.25) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w, h);
    }
    requestAnimationFrame(frame);
  }

  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }

  function showMenu() {
    dialog.showModal();
    sfx("menuOpen");
    opener.setAttribute("aria-expanded", "true");
    root.classList.add("menu-open");
    if (calm) { dialog.classList.add("is-shown"); return; }
    // grow out of the button
    var r = dialog.getBoundingClientRect(), b = opener.getBoundingClientRect();
    var ox = b.left + b.width / 2 - r.left, oy = b.top + b.height / 2 - r.top;
    var radius = Math.hypot(Math.max(ox, r.width - ox), Math.max(oy, r.height - oy)) + 30;
    dialog.style.setProperty("--ox", ox + "px");
    dialog.style.setProperty("--oy", oy + "px");
    dialog.style.setProperty("--or", radius + "px");
    dialog.classList.remove("is-closing");
    dialog.classList.add("is-opening");
    requestAnimationFrame(function () { dialog.classList.add("is-shown"); });
    burst(ox, oy, radius);
    setTimeout(function () { dialog.classList.remove("is-opening"); }, REVEAL + 20);
  }

  function open() {
    if (busy || dialog.open) return;
    var visible = showing();
    if (!visible.length) { showMenu(); return; }
    busy = true;
    // the one closest to the button goes in first
    var order = visible.slice().reverse();
    var left = order.length;
    tucked = order.map(function (li, i) {
      var d = offsetToButton(li);
      var anim = li.animate([
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        { transform: "translate(" + d.x + "px, " + d.y + "px) scale(0.15)", opacity: 0 }
      ], { duration: 300, delay: i * 80, easing: "cubic-bezier(0.55, 0, 0.75, 0.2)", fill: "forwards" });
      setTimeout(function () { sfx("swish", { i: i }); }, i * 80 + 60); // as it picks up speed
      anim.onfinish = function () {
        gulp();
        sfx("pop", { i: i }); // as it lands in the button
        left -= 1;
        if (left === 0) { busy = false; showMenu(); }
      };
      return { li: li, anim: anim };
    });
  }

  // shrink back into the button, then really close
  function close(quick) {
    if (!dialog.open || dialog.classList.contains("is-closing")) return;
    if (!quick) sfx("menuClose");
    if (quick || calm) { dialog.classList.remove("is-shown"); dialog.close(); return; }
    dialog.classList.remove("is-shown", "is-opening");
    dialog.classList.add("is-closing");
    setTimeout(function () {
      dialog.classList.remove("is-closing");
      dialog.close();
    }, 340);
  }
  // Esc: play the closing animation instead of vanishing
  dialog.addEventListener("cancel", function (e) { e.preventDefault(); close(); });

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
      setTimeout(function () { sfx("unpop", { i: i }); }, i * 80); // as it springs back out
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
  dialog.querySelector("[data-menu-close]").addEventListener("click", function () { close(); });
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
      close(true);
      window.ggWarpTo(a.href, box);
    });
  });

  // the animation setting (the warp and breaking asteroids), remembered in this browser
  var toggle = dialog.querySelector("[data-setting-warp]");
  function warpOn() {
    try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; }
  }
  function render() {
    toggle.setAttribute("aria-checked", warpOn() && !business() ? "true" : "false");
    document.documentElement.setAttribute("data-anim", window.ggAnimOn() ? "on" : "off"); // the CSS follows it too
  }
  toggle.addEventListener("click", function () {
    if (business()) return; // off while business mode is on
    try { localStorage.setItem(KEY, warpOn() ? "off" : "on"); } catch (e) { /* storage unavailable */ }
    render();
    sfx(warpOn() ? "on" : "off");
  });
  render();

  // Business mode: one switch for the plain site (no game, animations or
  // sound), for anyone who just wants the projects. In the header, in the
  // menu and as a link on the home page. It reloads the page in the new mode;
  // the visitor's own animation and sound settings come back when it's off.
  function business() { return !!(window.ggBusiness && window.ggBusiness()); }
  function renderMode() {
    var on = business();
    Array.prototype.forEach.call(document.querySelectorAll("[data-mode-toggle]"), function (b) {
      if (b.getAttribute("role") === "switch") b.setAttribute("aria-checked", on ? "true" : "false");
      else if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    // animations and sound are off while it's on: their switches say so and wait
    Array.prototype.forEach.call(document.querySelectorAll("[data-setting-warp], [data-setting-sound]"), function (b) {
      if (on) { b.setAttribute("aria-disabled", "true"); b.setAttribute("aria-checked", "false"); }
      else b.removeAttribute("aria-disabled");
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-mode-toggle]") : null;
    if (!b) return;
    e.preventDefault();
    try { localStorage.setItem("gg-mode", business() ? "play" : "business"); } catch (err) { return; }
    document.documentElement.classList.add("is-switching-mode");
    setTimeout(function () { location.reload(); }, 160);
  });
  renderMode();
  document.addEventListener("langchange", renderMode);
})();
