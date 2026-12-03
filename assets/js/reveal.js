/*
 * Content that opens up instead of just being there, in the same language as
 * the project cards (a line, then it opens):
 *
 * - About: each section (data-reveal) opens as it scrolls into view. Its top
 *   rule draws across as a bright line, the section opens down from it, then
 *   its parts come in order (the timeline joins up step by step).
 * - Project pages: the header writes itself in once the ship has landed
 *   (data-reveal-load), screens form like the cards (data-reveal-screen), the
 *   write-up comes in piece by piece as you scroll (data-reveal-each), and the
 *   numbers count up (data-count).
 *
 * Only with script, motion allowed and the Animations switch on. Otherwise
 * everything is simply there.
 */
(function () {
  "use strict";

  function animOn() {
    try { return localStorage.getItem("gg-anim") !== "off"; } catch (e) { return true; }
  }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  function start() {
    var blocks = document.querySelectorAll("[data-reveal]"), load = document.querySelector("[data-reveal-load]");
    var screens = document.querySelectorAll("[data-reveal-screen]"), flows = document.querySelectorAll("[data-reveal-each]");
    var counts = document.querySelectorAll("[data-count]");
    if (!blocks.length && !load && !screens.length && !flows.length && !counts.length) return null;
    var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || !animOn() || !("IntersectionObserver" in window)) return null;

    var root = document.documentElement, timers = [], ios = [];
    root.classList.add("reveal-on");

    // wait until the warp's ship has landed, so nothing opens behind it
    function landed(fn) {
      if (window.ggWarping) { timers.push(setTimeout(function () { landed(fn); }, 120)); return; }
      fn();
    }
    // watch elements and call fn for each one as it scrolls into view
    function watch(list, fn) {
      if (!list.length) return;
      // threshold 0: a hidden (clipped) element has no visible area to measure
      var io = new IntersectionObserver(function (entries) {
        var n = 0;
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          var k = n++;
          landed(function () { fn(e.target, k); });
        });
      }, { rootMargin: "0px 0px -10% 0px", threshold: 0 });
      each(list, function (el) { io.observe(el); });
      ios.push(io);
    }
    // a part writes itself in, left to right, after `delay` seconds; once it's
    // done its classes go, so nothing stays clipped
    function part(el) { el.classList.add("rv-part"); }
    function show(el, delay, last) {
      el.style.setProperty("--d", (delay || 0).toFixed(2) + "s");
      el.classList.add("is-in");
      el.addEventListener("animationend", function done(e) {
        if (e.target !== el || e.animationName !== last) return;
        el.classList.remove("rv-part", "rv-screen", "is-in");
        el.style.removeProperty("--d");
        el.removeEventListener("animationend", done);
      });
    }

    // About: whole sections
    each(blocks, function (b) {
      b.classList.add("will-reveal");
      each(b.querySelectorAll("ol, ul, dl"), function (list) {
        each(list.children, function (item, i) { item.style.setProperty("--i", i); });
      });
    });
    watch(blocks, function (el) {
      el.classList.remove("will-reveal");
      el.classList.add("is-revealed");
    });

    // Project page header: each line in turn, the facts one by one
    if (load) {
      var bits = [];
      each(load.children, function (c) {
        if (c.tagName === "DL" || c.tagName === "UL") each(c.children, function (k) { bits.push(k); });
        else bits.push(c);
      });
      bits.forEach(part);
      landed(function () { bits.forEach(function (el, i) { show(el, 0.05 + i * 0.07, "part-in"); }); });
    }

    // Screens form like the cards: a line, then they open, with a flash
    each(screens, function (el) { el.classList.add("rv-screen"); });
    watch(screens, function (el, k) { show(el, (el.closest("[data-reveal-first]") ? 0.35 : 0) + k * 0.12, "screen-flash"); });

    // The write-up, the side column and captions: piece by piece as you scroll
    var pieces = [];
    each(flows, function (f) { each(f.children, function (c) { part(c); pieces.push(c); }); });
    watch(pieces, function (el, k) { show(el, k * 0.07, "part-in"); });

    // Numbers count up to their value (keeping the "+" and the thousands
    // separator: a comma in English, a space in French)
    watch(counts, function (el) {
      var text = el.textContent, m = text.match(/\d(?:[\d,\u00a0\u202f ]*\d)?/);
      if (!m) return;
      var goal = parseInt(m[0].replace(/\D/g, ""), 10), t0 = performance.now();
      var sep = m[0].indexOf(",") >= 0 ? "," : /[\u00a0\u202f ]/.test(m[0]) ? "\u00a0" : "";
      function fmt(v) { return sep ? String(v).replace(/\B(?=(\d{3})+(?!\d))/g, sep) : String(v); }
      (function tick(now) {
        var k = Math.min(1, (now - t0) / 900), v = Math.round(goal * (1 - Math.pow(1 - k, 3)));
        el.textContent = text.slice(0, m.index) + fmt(v) + text.slice(m.index + m[0].length);
        if (k < 1) requestAnimationFrame(tick); else el.textContent = text;
      })(t0);
    });

    return function stop() {
      ios.forEach(function (io) { io.disconnect(); });
      timers.forEach(clearTimeout);
      root.classList.remove("reveal-on");
    };
  }

  if (window.ggPages) window.ggPages.page(start);
  else start();
})();
