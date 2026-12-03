/*
 * About page: each section opens as it scrolls into view. Its top rule draws
 * across as a bright line, the section opens down from it, then the parts
 * inside come in order (the "How I got here" timeline joins up step by step).
 *
 * Only sections marked data-reveal, and only with script, motion allowed and
 * the Animations switch on. Otherwise everything is simply there.
 */
(function () {
  "use strict";

  function animOn() {
    try { return localStorage.getItem("gg-anim") !== "off"; } catch (e) { return true; }
  }

  function start() {
    var blocks = document.querySelectorAll("[data-reveal]");
    if (!blocks.length) return null;
    var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || !animOn() || !("IntersectionObserver" in window)) return null;

    var root = document.documentElement, timers = [];
    root.classList.add("reveal-on");
    Array.prototype.forEach.call(blocks, function (b) {
      b.classList.add("will-reveal");
      // number the parts of each list, so they come in one after another
      Array.prototype.forEach.call(b.querySelectorAll("ol, ul, dl"), function (list) {
        Array.prototype.forEach.call(list.children, function (item, i) { item.style.setProperty("--i", i); });
      });
    });

    function reveal(el) {
      if (window.ggWarping) { timers.push(setTimeout(function () { reveal(el); }, 200)); return; } // wait for the ship to land
      el.classList.remove("will-reveal");
      el.classList.add("is-revealed");
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        reveal(e.target);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0 }); // 0: a hidden (clipped) section has no visible area to measure
    Array.prototype.forEach.call(blocks, function (b) { io.observe(b); });

    return function stop() {
      io.disconnect();
      timers.forEach(clearTimeout);
      root.classList.remove("reveal-on");
    };
  }

  if (window.ggPages) window.ggPages.page(start);
  else start();
})();
