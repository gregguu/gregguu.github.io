/*
 * The ship follows you around. On every page but the game (which has its own
 * ship), a small ship trails just behind the mouse pointer: it turns toward
 * where it's going, its engine burns harder the faster it flies, and it settles
 * nose-up when you stop. The real cursor stays as it is.
 *
 * The warp hands its ship over: arriving on a page, the ship that came through
 * the portal becomes this one, and leaving, this one is the ship that flies in.
 *
 * Contact page: the links start powered down, and the ship flies across them,
 * switching each one on as it passes, then goes back to your pointer.
 *
 * Only with a mouse (not touch), motion allowed and the Animations switch on.
 * Business mode keeps it (on the home page too, where the game is off), but
 * skips the contact page fly-past.
 */
(function () {
  "use strict";

  var OFFSET = { x: 18, y: 26 }; // where it sits from the pointer's tip
  var cv = null, ctx = null, dpr = 1, W = 0, H = 0, raf = 0, last = 0, offs = [];
  var ship = null, mouse = null, path = null, trail = [];

  function animOn() {
    try { return window.ggAnimOn(); } catch (e) { return true; }
  }
  function mq(q) { return window.matchMedia && matchMedia(q).matches; }
  function business() { return !!(window.ggBusiness && window.ggBusiness()); }
  function allowed() {
    if (!mq("(pointer: fine)") || mq("(prefers-reduced-motion: reduce)")) return false;
    if (business()) return true; // no game in business mode, so the home page gets this ship too
    return animOn() && !document.querySelector("[data-field]");
  }
  function on(target, type, fn, opt) {
    target.addEventListener(type, fn, opt);
    offs.push(function () { target.removeEventListener(type, fn, opt); });
  }
  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---------- the tour of the Contact links ----------
  // Each link: fly to its left edge, then sweep across it. It switches on as the
  // sweep starts, timed with its light sweep in the CSS.
  function tourOf(list) {
    var steps = [];
    Array.prototype.forEach.call(list.querySelectorAll("a"), function (a) {
      steps.push({ el: a, edge: "left" }, { el: a, edge: "right" });
    });
    return steps;
  }
  function stepPoint(st) {
    var r = st.el.getBoundingClientRect();
    return { x: st.edge === "left" ? r.left - 6 : r.right + 6, y: r.top + r.height * 0.5 };
  }
  function arrive(st) {
    if (st.edge !== "left") return;
    st.el.classList.add("is-lit");
    sfx("on", { gain: 0.6 });
  }
  function finishTour(list) {
    path = null;
    Array.prototype.forEach.call(list.querySelectorAll("a"), function (a) { a.classList.add("is-lit"); });
    list.classList.add("is-docked");
  }

  // ---------- motion ----------
  function update(dt) {
    var s = ship, tx, ty, k = 70, d = 2 * Math.sqrt(70);
    if (path) { // touring: faster and stiffer, and it waits for nothing
      var st = path.steps[path.i], p = stepPoint(st);
      tx = p.x; ty = p.y;
      k = st.edge === "right" ? 120 : 90; d = 2 * Math.sqrt(k) * 0.9;
      if (Math.hypot(tx - s.x, ty - s.y) < 16) {
        arrive(st);
        path.i++;
        if (path.i >= path.steps.length) finishTour(path.list);
      }
    } else if (mouse) {
      tx = mouse.x + OFFSET.x; ty = mouse.y + OFFSET.y;
    } else { // nowhere to go yet: hover where it is
      tx = s.x; ty = s.y + Math.sin(performance.now() / 600) * 0.6;
    }
    s.vx += ((tx - s.x) * k - s.vx * d) * dt;
    s.vy += ((ty - s.y) * k - s.vy * d) * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    var sp = Math.hypot(s.vx, s.vy);
    var want = sp > 40 ? Math.atan2(s.vy, s.vx) : -Math.PI / 2; // nose-up when it stops
    var da = Math.atan2(Math.sin(want - s.a), Math.cos(want - s.a));
    s.a += da * Math.min(1, dt * (sp > 40 ? 14 : 4));
    s.flame = Math.max(0.12, Math.min(1, sp / 700));
    s.scale += (0.62 - s.scale) * Math.min(1, dt * 3); // the warp's full-size ship shrinks down to follow you
    if (sp > 60) trail.push({ x: s.x - Math.cos(s.a) * 12, y: s.y - Math.sin(s.a) * 12, life: 0.35 });
    for (var i = trail.length - 1; i >= 0; i--) { trail[i].life -= dt; if (trail[i].life <= 0) trail.splice(i, 1); }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (!ship.shown) return;
    var K = window.ggWarpKit, C = K.colours(), pixel = window.ggArt && window.ggArt.detailed();
    // the engine trail: square pixels in detailed graphics, soft dots in simple
    trail.forEach(function (t) {
      var f = t.life / 0.35;
      ctx.globalAlpha = f * 0.7;
      ctx.fillStyle = f > 0.6 ? "#FFD34D" : "#FF8A3D";
      if (pixel) { var q = f > 0.5 ? 4 : 2; ctx.fillRect(Math.round(t.x - q / 2), Math.round(t.y - q / 2), q, q); }
      else { ctx.beginPath(); ctx.arc(t.x, t.y, 1 + 2 * f, 0, Math.PI * 2); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
    K.drawShip(ctx, C, ship.x, ship.y, ship.a, ship.scale, ship.flame);
  }

  function frame(now) {
    raf = 0;
    if (!ship) return;
    var dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    if (ship.shown) { // (hidden while the warp's own ship is on screen)
      update(dt);
      draw();
    } else ctx.clearRect(0, 0, W, H);
    raf = requestAnimationFrame(frame);
  }

  // ---------- starting and stopping with each page ----------
  function start() {
    if (!allowed() || !window.ggWarpKit) return null;
    cv = document.createElement("canvas");
    cv.className = "cursor-ship";
    cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    ctx = cv.getContext("2d");
    size();
    ship = { x: W * 0.5, y: H + 40, vx: 0, vy: 0, a: -Math.PI / 2, flame: 0.3, scale: 0.62, shown: false };
    trail = [];
    path = null;

    var list = business() ? null : document.querySelector("[data-dock]");
    if (list) list.classList.add("is-docking"); // powered down until the ship comes by
    function begin() { // the ship shows up: from below, unless the warp brought it
      ship.shown = true;
      if (list && !list.classList.contains("is-docked")) path = { steps: tourOf(list), i: 0, list: list };
    }

    on(window, "pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      mouse = { x: e.clientX, y: e.clientY };
      if (!ship.shown && !window.ggWarping && !waitingForWarp) { ship.x = mouse.x; ship.y = H + 40; begin(); }
    }, { passive: true });
    on(window, "resize", size);

    // arriving through the warp: wait for its ship; otherwise start the tour (if
    // any) after a moment, or wait for the pointer
    var waitingForWarp = !!window.ggWarping;
    if (!waitingForWarp && list) setTimeout(function () { if (ship && !ship.shown) begin(); }, 350);

    window.ggCursorShip = {
      active: function () { return !!ship; },
      // where the warp should bring its ship (by the pointer if we know it)
      spot: function () {
        if (list && !list.classList.contains("is-docked")) { var r = list.getBoundingClientRect(); return { x: r.left - 30, y: r.top + 40 }; }
        return mouse ? { x: mouse.x + OFFSET.x, y: mouse.y + OFFSET.y } : { x: W * 0.78, y: H * 0.7 };
      },
      // the warp's ship has arrived: it carries on as this one
      land: function (v) {
        waitingForWarp = false;
        ship.x = v.x; ship.y = v.y; ship.vx = v.vx * 0.35; ship.vy = v.vy * 0.35; ship.a = v.angle; ship.scale = 1;
        begin();
      },
      // leaving through the warp: hand this ship over and hide it
      take: function () {
        if (!ship || !ship.shown) return null;
        ship.shown = false;
        return { x: ship.x, y: ship.y, angle: ship.a };
      }
    };

    last = performance.now();
    raf = requestAnimationFrame(frame);

    return function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      offs.splice(0).forEach(function (off) { off(); });
      if (cv) cv.remove();
      cv = ctx = ship = null;
      path = null;
      delete window.ggCursorShip;
    };
  }

  if (window.ggPages) window.ggPages.page(start);
  else start();
})();
