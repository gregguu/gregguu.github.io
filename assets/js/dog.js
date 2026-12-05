/*
 * Now and then a black Lab trots along the bottom of the page. He doesn't
 * stay long. Catch him (click or tap) and he takes you to his cozy room
 * (cozy.js, loaded only then).
 *
 * He shows up on about one page in six, never twice within a couple of
 * minutes, and never while something else is going on (the menu, the
 * terminal, a warp). With less motion he sits in a corner instead of trotting.
 * The sprite was made in PixelLab and recoloured to match the real dog.
 */
(function () {
  "use strict";

  var me = document.currentScript && document.currentScript.src;
  var BASE = me ? me.replace(/js\/dog\.js.*$/, "") : "/assets/";
  var VER = me && /\?v=([^&]+)/.test(me) ? "?v=" + RegExp.$1 : "";
  var CHANCE = 0.16;      // on about one page in six
  var REST = 120 * 1000;  // then not again for two minutes
  var FRAMES = 9, FW = 64, FH = 64, FPS = 11;
  var KEY = "gg-dog-last";

  var timer = 0, dog = null, sheet = null;

  function mq(q) { return window.matchMedia && matchMedia(q).matches; }
  function quiet() {
    var off = false;
    try { off = !window.ggAnimOn(); } catch (e) { /* storage blocked */ }
    return off || mq("(prefers-reduced-motion: reduce)");
  }
  function sfx(n, o) { if (window.ggSound) window.ggSound.play(n, o); }
  function busy() {
    return document.hidden ||
      document.documentElement.classList.contains("menu-open") ||
      document.documentElement.classList.contains("cozy-open") ||
      (window.ggTerminal && window.ggTerminal.isOpen()) ||
      (window.ggWarpKit && window.ggWarpKit.isBusy && window.ggWarpKit.isBusy()) ||
      !!document.querySelector(".shatter-fx, .warp");
  }
  function rested() {
    var last = 0;
    try { last = +sessionStorage.getItem(KEY) || 0; } catch (e) { /* storage blocked */ }
    return Date.now() - last > REST;
  }

  // Each page gets one roll of the dice.
  function plan() {
    clearTimeout(timer);
    if (window.ggBusiness && window.ggBusiness()) return; // no dog in business mode
    if (dog || !rested() || Math.random() > CHANCE) return;
    timer = setTimeout(come, 5000 + Math.random() * 15000);
  }

  function loadSheet() {
    if (sheet) return Promise.resolve(sheet);
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { sheet = im; res(im); };
      im.onerror = rej;
      im.src = BASE + "cozy/dog-trot.png" + VER;
    });
  }
  function preloadRoom() {
    if (window.ggCozy || document.querySelector("script[data-cozy]")) return;
    var s = document.createElement("script");
    s.src = BASE + "js/cozy.js" + VER;
    s.dataset.cozy = "1";
    document.body.appendChild(s);
  }
  function whenRoom(fn) {
    preloadRoom();
    (function wait(n) {
      if (window.ggCozy) fn(window.ggCozy);
      else if (n > 0) setTimeout(function () { wait(n - 1); }, 50);
    })(200);
  }

  function come(force) {
    if (dog) return;
    if (!force && busy()) { timer = setTimeout(come, 4000); return; }
    try { sessionStorage.setItem(KEY, String(Date.now())); } catch (e) { /* storage blocked */ }
    loadSheet().then(start, function () { /* no sprite, no dog */ });
    preloadRoom(); // so the room's ready if he's caught
  }

  function start() {
    if (dog) return;
    var W = innerWidth, S = W < 520 ? 1.5 : 2;
    var el = document.createElement("button");
    el.type = "button";
    el.className = "dog";
    el.setAttribute("aria-label", window.ggLang ? window.ggLang.t("A black Lab is trotting by. Catch him!", "Un labrador noir passe en trottinant. Attrapez-le!") : "A black Lab is trotting by. Catch him!");
    var cv = document.createElement("canvas");
    cv.width = FW; cv.height = FH;
    cv.style.width = FW * S + "px";
    cv.style.height = FH * S + "px";
    el.appendChild(cv);
    document.body.appendChild(el);
    var g = cv.getContext("2d");
    g.imageSmoothingEnabled = false;

    var calm = quiet(), size = FW * S;
    var dir = Math.random() < 0.5 ? 1 : -1;
    var x0 = dir > 0 ? -size : W, x1 = dir > 0 ? W : -size;
    var stopAt = W * (0.3 + Math.random() * 0.4) - size / 2;
    var speed = Math.max(140, Math.min(420, W / 4.2));
    var t = 0, last = performance.now(), raf = 0, x = calm ? stopAt : x0, paused = 0, done = false;
    var sniffed = false;

    dog = { el: el, stop: stop };

    function draw(frame) {
      g.clearRect(0, 0, FW, FH);
      g.drawImage(sheet, frame * FW, 0, FW, FH, 0, 0, FW, FH);
    }

    function step(now) {
      raf = requestAnimationFrame(step);
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (calm) {
        // less motion: he just sits in the corner for a while, then goes
        draw(0);
        el.style.opacity = String(Math.min(1, t * 2, (7 - t) * 2));
        el.style.transform = "translateX(" + Math.round(stopAt) + "px)";
        if (t > 7) stop();
        return;
      }
      var walking = paused <= 0;
      if (!sniffed && (dir > 0 ? x >= stopAt : x <= stopAt)) { sniffed = true; paused = 1.3; } // stops to sniff the page
      if (paused > 0) paused -= dt;
      else x += dir * speed * dt;
      var frame = walking ? Math.floor(t * FPS) % FRAMES : 0;
      draw(frame);
      var bob = walking ? 0 : Math.round(Math.sin(t * 10) * 1.5); // sniffing
      el.style.transform = "translate(" + Math.round(x) + "px," + bob + "px) scaleX(" + dir + ")";
      if (dir > 0 ? x >= x1 : x <= x1) stop();
    }

    function stop() {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      el.remove();
      dog = null;
    }

    el.addEventListener("click", function () {
      if (done) return;
      var r = el.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      cancelAnimationFrame(raf);
      sfx("pop");
      el.classList.add("is-caught");
      whenRoom(function (room) {
        stop();
        room.open({ x: cx, y: cy });
      });
    });

    raf = requestAnimationFrame(step);
  }

  document.addEventListener("pagechange", plan);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && dog) dog.stop(); // he left while you were away
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", plan); else plan();

  // ggDog.come() calls him (the terminal knows how)
  window.ggDog = { come: function () { clearTimeout(timer); come(true); } };
})();
