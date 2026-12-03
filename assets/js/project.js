/*
 * Project pages:
 *  - the cover tilts a little toward the mouse, with a glare on the glass
 *  - "On this page" is built from the write-up's headings and follows the scroll
 *  - clicking a cover or screenshot opens it full size
 */
(function () {
  "use strict";

  // Started by pages.js each time a project page is shown, and stopped when you leave it
  function start() {
    if (!document.querySelector(".project")) return null;
    var offs = [];

    var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
    var calm = mq("(prefers-reduced-motion: reduce)");
    var mouse = mq("(hover: hover) and (pointer: fine)");

    /* ---------- Tilt ---------- */
    var MAX = 3.5; // degrees
    var screens = document.querySelectorAll("[data-tilt]");
    if (!calm && mouse) {
      Array.prototype.forEach.call(screens, function (el) {
        var raf = 0, px = 0.5, py = 0.5;
        function paint() {
          raf = 0;
          el.style.setProperty("--ry", ((px - 0.5) * 2 * MAX).toFixed(2) + "deg");
          el.style.setProperty("--rx", ((0.5 - py) * 2 * MAX).toFixed(2) + "deg");
          el.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
          el.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
        }
        el.addEventListener("pointermove", function (e) {
          var r = el.getBoundingClientRect();
          px = (e.clientX - r.left) / r.width;
          py = (e.clientY - r.top) / r.height;
          el.classList.add("is-tilting");
          el.style.setProperty("--glare", "0.12");
          if (!raf) raf = requestAnimationFrame(paint);
        });
        el.addEventListener("pointerleave", function () {
          el.classList.remove("is-tilting");
          el.style.setProperty("--rx", "0deg");
          el.style.setProperty("--ry", "0deg");
          el.style.setProperty("--glare", "0");
        });
      });
    }

    /* ---------- On this page ---------- */
    var toc = document.querySelector(".toc");
    var heads = document.querySelectorAll(".project-write-up h2");
    if (toc && heads.length > 2) {
      var list = toc.querySelector("ul");
      var items = [];
      Array.prototype.forEach.call(heads, function (h) {
        if (!h.id) {
          h.id = h.textContent.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        }
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = "#" + h.id;
        a.textContent = h.textContent;
        li.appendChild(a);
        list.appendChild(li);
        items.push({ head: h, link: a });
      });
      toc.hidden = false;

      var active = null;
      var ticking = false;
      function spy() {
        ticking = false;
        var line = window.innerHeight * 0.3;
        var found = items[0];
        for (var i = 0; i < items.length; i++) {
          if (items[i].head.getBoundingClientRect().top <= line) found = items[i];
        }
        if (found !== active) {
          if (active) active.link.classList.remove("is-active");
          found.link.classList.add("is-active");
          active = found;
        }
      }
      var onScroll = function () {
        if (!ticking) { ticking = true; requestAnimationFrame(spy); }
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      offs.push(function () { window.removeEventListener("scroll", onScroll); });
      spy();
    }

    /* ---------- Gameplay clips ---------- */
    // They loop like GIFs. For people who asked for less motion, stop them and
    // give them normal video controls instead.
    Array.prototype.forEach.call(document.querySelectorAll("video.screen__clip"), function (v) {
      if (calm) {
        v.removeAttribute("autoplay");
        v.pause();
        v.controls = true;
      }
    });

    /* ---------- Full-size viewer ---------- */
    var zoomable = document.querySelectorAll("img.zoomable");
    if (zoomable.length && typeof HTMLDialogElement === "function") {
      var dialog = document.createElement("dialog");
      dialog.className = "lightbox";
      dialog.setAttribute("aria-label", window.ggLang ? window.ggLang.t("Full-size image", "Image en taille réelle") : "Full-size image");
      var big = document.createElement("img");
      dialog.appendChild(big);
      document.body.appendChild(dialog);
      offs.push(function () { dialog.remove(); });
      // any click closes it, Esc works on its own
      dialog.addEventListener("click", function () { dialog.close(); });

      Array.prototype.forEach.call(zoomable, function (img) {
        img.tabIndex = 0;
        img.setAttribute("role", "button");
        img.setAttribute("aria-label", (window.ggLang && window.ggLang.fr() ? "Voir en taille réelle\u00a0: " : "Open full size: ") + (img.alt || "image"));
        var open = function () {
          big.src = img.currentSrc || img.src;
          big.alt = img.alt;
          dialog.showModal();
        };
        img.addEventListener("click", open);
        img.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
        });
      });
    }

    return function stop() {
      offs.forEach(function (off) { off(); });
    };
  }

  if (window.ggPages) window.ggPages.page(start);
  else start();
})();
