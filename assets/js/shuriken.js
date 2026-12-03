/*
 * The light/dark switch throws an energy shuriken. It spins up on the switch,
 * gets thrown across the page, and the new theme opens up behind it, as if it
 * had cut the old one away. Gold when it brings the day, violet for the night.
 * In detailed graphics it's drawn in big pixels.
 *
 * The reveal uses a view transition: the old page is a still picture, the new
 * one is live inside a circle that grows from the switch, and the shuriken
 * rides the edge of that circle. Browsers without view transitions still get
 * the throw, with the theme changing as it leaves the switch.
 *
 * Only with motion allowed and the Animations switch on; otherwise the theme
 * just changes, like before.
 */
(function () {
  "use strict";

  var CHARGE = 0.32, FLY = 0.78, TOTAL = CHARGE + FLY;
  var TAU = Math.PI * 2, PX = 3; // size of one pixel in detailed graphics
  var PAL = {
    day:   { deep: "#B8500A", main: "#FFB524", light: "#FFE7A0", hot: "#FFFDF4", glow: "255,181,36" },
    night: { deep: "#3F2FB0", main: "#9B8BFF", light: "#DCD6FF", hot: "#FFFFFF", glow: "155,139,255" }
  };

  var run = null; // the throw in progress

  function animOn() {
    try { return localStorage.getItem("gg-anim") !== "off"; } catch (e) { return true; }
  }
  function allowed() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    if (!animOn() || window.ggWarping) return false;
    if (window.ggWarpKit && window.ggWarpKit.isBusy && window.ggWarpKit.isBusy()) return false;
    return true;
  }
  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOutBack(t) { var c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

  // ---------- the shape ----------
  // One blade, pointing along +x. It spins clockwise, so the leading edge (+y)
  // bows out and the tip hooks back.
  function blade(c, R) {
    c.beginPath();
    c.moveTo(R * 0.16, R * 0.13);
    c.quadraticCurveTo(R * 0.72, R * 0.38, R, -R * 0.2);
    c.quadraticCurveTo(R * 0.56, -R * 0.02, R * 0.16, -R * 0.15);
    c.closePath();
  }
  function edge(c, R) { // just the leading edge, for the bright rim
    c.beginPath();
    c.moveTo(R * 0.2, R * 0.16);
    c.quadraticCurveTo(R * 0.72, R * 0.36, R * 0.96, -R * 0.17);
  }
  function blades(c, a, R, fill) {
    for (var i = 0; i < 4; i++) {
      c.save();
      c.rotate(a + i * TAU / 4);
      fill(i);
      c.restore();
    }
  }

  // the smooth version
  function drawSmooth(c, s, P) {
    var R = s.R * s.grow;
    if (R < 1) return;
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.tilt);
    c.scale(1, s.squash);
    // the blur of the spin
    var g = c.createRadialGradient(0, 0, R * 0.15, 0, 0, R * 1.25);
    g.addColorStop(0, "rgba(" + P.glow + ",0.6)");
    g.addColorStop(0.55, "rgba(" + P.glow + ",0.2)");
    g.addColorStop(1, "rgba(" + P.glow + ",0)");
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, R * 1.25, 0, TAU); c.fill();
    // ghosts of where the blades just were
    for (var k = 3; k >= 1; k--) {
      c.globalAlpha = 0.13 * (4 - k) * s.blur;
      c.fillStyle = P.main;
      blades(c, s.a - k * 0.2, R, function () { blade(c, R); c.fill(); });
    }
    c.globalAlpha = 1;
    // the blades
    blades(c, s.a, R, function () {
      var lg = c.createLinearGradient(R * 0.15, 0, R, 0);
      lg.addColorStop(0, P.hot);
      lg.addColorStop(0.35, P.light);
      lg.addColorStop(1, P.main);
      blade(c, R);
      c.fillStyle = lg; c.fill();
      c.lineWidth = Math.max(1.2, R * 0.05); c.strokeStyle = P.deep; c.stroke();
      edge(c, R);
      c.lineWidth = Math.max(1, R * 0.04); c.strokeStyle = P.hot; c.stroke();
    });
    // the hub
    c.fillStyle = P.deep; c.beginPath(); c.arc(0, 0, R * 0.27, 0, TAU); c.fill();
    c.fillStyle = P.main; c.beginPath(); c.arc(0, 0, R * 0.21, 0, TAU); c.fill();
    c.fillStyle = P.hot;  c.beginPath(); c.arc(0, 0, R * 0.11, 0, TAU); c.fill();
    c.restore();
  }

  // the pixel version: drawn small, cut to hard edges, then blown up
  var bufs = {};
  function buffer(name, n) {
    var b = bufs[name];
    if (!b) {
      b = bufs[name] = document.createElement("canvas");
      b.ctx = b.getContext("2d", { willReadFrequently: true });
    }
    if (b.width !== n) { b.width = n; b.height = n; }
    return b;
  }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  // every pixel gets a hard edge and one of the palette's four colours
  function pixLayer(name, size, P, draw) {
    var n = Math.ceil(size / PX), b = buffer(name, n), c = b.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, n, n);
    c.setTransform(1 / PX, 0, 0, 1 / PX, n / 2, n / 2);
    draw(c);
    var cols = P.rgb || (P.rgb = [rgb(P.deep), rgb(P.main), rgb(P.light), rgb(P.hot)]);
    var img = c.getImageData(0, 0, n, n), d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 110) { d[i + 3] = 0; continue; }
      var best = 0, bd = 1e9;
      for (var k = 0; k < 4; k++) {
        var dr = d[i] - cols[k][0], dg = d[i + 1] - cols[k][1], db = d[i + 2] - cols[k][2], dd = dr * dr + dg * dg + db * db;
        if (dd < bd) { bd = dd; best = k; }
      }
      d[i] = cols[best][0]; d[i + 1] = cols[best][1]; d[i + 2] = cols[best][2]; d[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    return b;
  }
  function blit(ctx, b, x, y, alpha) {
    var size = b.width * PX;
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(b, Math.round((x - size / 2) / PX) * PX, Math.round((y - size / 2) / PX) * PX, size, size);
    ctx.globalAlpha = 1;
  }
  function drawPixel(ctx, s, P) {
    var R = s.R * s.grow;
    if (R < 2) return;
    var size = R * 2.3;
    function frame(c) { c.rotate(s.tilt); c.scale(1, s.squash); }
    // the blur: the blades a moment ago, see-through
    var ghost = pixLayer("ghost", size, P, function (c) {
      frame(c);
      c.fillStyle = P.main;
      blades(c, s.a - 0.34, R, function () { blade(c, R); c.fill(); });
    });
    blit(ctx, ghost, s.x, s.y, 0.35 * s.blur);
    var star = pixLayer("star", size, P, function (c) {
      frame(c);
      blades(c, s.a, R, function () {
        blade(c, R);
        c.fillStyle = P.main; c.fill();
        c.lineWidth = PX; c.strokeStyle = P.deep; c.stroke();
        edge(c, R); c.lineWidth = PX; c.strokeStyle = P.light; c.stroke();
      });
      c.fillStyle = P.deep; c.beginPath(); c.arc(0, 0, R * 0.3, 0, TAU); c.fill();
      c.fillStyle = P.main; c.beginPath(); c.arc(0, 0, R * 0.2, 0, TAU); c.fill();
      c.fillStyle = P.hot;  c.fillRect(-PX, -PX, PX * 2, PX * 2);
    });
    blit(ctx, star, s.x, s.y, 1);
  }

  // ---------- one throw ----------
  function makeCanvas() {
    var cv = document.createElement("canvas");
    cv.className = "shuriken-fx";
    cv.setAttribute("aria-hidden", "true");
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { el: cv, ctx: ctx, W: W, H: H };
  }

  function plan(O, W, H) {
    // fly toward the farthest corner of the screen, so the circle behind it
    // covers everything by the time it leaves
    var C = [[0, 0], [W, 0], [0, H], [W, H]].reduce(function (best, p) {
      return Math.hypot(p[0] - O.x, p[1] - O.y) > Math.hypot(best[0] - O.x, best[1] - O.y) ? p : best;
    });
    var L = Math.hypot(C[0] - O.x, C[1] - O.y) || 1;
    var dx = (C[0] - O.x) / L, dy = (C[1] - O.y) / L;
    var R = clamp(Math.min(W, H) * 0.045, 20, 36);
    var E = { x: C[0] + dx * R * 2.4, y: C[1] + dy * R * 2.4 };
    var px = -dy, py = dx;
    if (py < 0) { px = -px; py = -py; } // a gentle curve, bowing downward
    var M = { x: (O.x + E.x) / 2 + px * L * 0.16, y: (O.y + E.y) / 2 + py * L * 0.16 };
    return { O: O, M: M, E: E, R: R };
  }
  function along(pl, u) {
    var a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
    return { x: a * pl.O.x + b * pl.M.x + c * pl.E.x, y: a * pl.O.y + b * pl.M.y + c * pl.E.y };
  }
  function flyU(t) { return 0.45 * t + 0.55 * t * t; } // thrown hard, and still speeding up

  // the circle the new theme shows through, over the whole throw
  function clipFrames(pl) {
    var frames = [], n = 48;
    function at(T) {
      var r = 0;
      if (T > CHARGE) { var p = along(pl, flyU((T - CHARGE) / FLY)); r = Math.hypot(p.x - pl.O.x, p.y - pl.O.y); }
      frames.push({ offset: T / TOTAL, clipPath: "circle(" + r.toFixed(1) + "px at " + pl.O.x.toFixed(1) + "px " + pl.O.y.toFixed(1) + "px)" });
    }
    at(0); at(CHARGE);
    for (var i = 1; i <= n; i++) at(CHARGE + FLY * (i / n));
    return frames;
  }

  function cleanup(r) {
    if (!r || r.done) return;
    r.done = true;
    cancelAnimationFrame(r.raf);
    clearTimeout(r.safety);
    if (r.clip) { try { r.clip.finish(); } catch (e) {} }
    if (r.vt && r.vt.skipTransition) { try { r.vt.skipTransition(); } catch (e) {} } // (only matters if it got stuck)
    if (r.cv.el.parentNode) r.cv.el.remove();
    document.documentElement.classList.remove("is-slicing");
    if (run === r) run = null;
  }

  function slice(el, apply, toDark) {
    if (run) { // a second click while one is flying: finish it now
      if (run.vt && run.vt.skipTransition) { try { run.vt.skipTransition(); } catch (e) {} }
      cleanup(run);
      return false;
    }
    if (!el || !allowed()) return false;
    var box = el.getBoundingClientRect();
    if (!box.width) return false;

    var cv = makeCanvas();
    var pl = plan({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, cv.W, cv.H);
    var P = toDark ? PAL.night : PAL.day;
    var pixel = !!(window.ggArt && window.ggArt.detailed && window.ggArt.detailed());
    var r = run = { cv: cv, vt: null, done: false, raf: 0, applied: false };
    var html = document.documentElement;

    document.body.appendChild(cv.el);
    if (document.startViewTransition) {
      html.classList.add("is-slicing");
      try { r.vt = document.startViewTransition(function () { r.applied = true; apply(); }); } catch (e) { r.vt = null; }
    }
    if (!r.vt) html.classList.remove("is-slicing");

    var s = { x: pl.O.x, y: pl.O.y, a: 0, spin: 0, R: pl.R, grow: 0, tilt: 0, squash: 1, blur: 0 };
    var sparks = [], wake = [], t0 = 0, last = 0, launched = false;
    sfx("whirl");

    function spark(x, y, vx, vy, life) { sparks.push({ x: x, y: y, vx: vx, vy: vy, life: life, max: life }); }

    function step(now) {
      if (r.done) return;
      if (!t0) { t0 = last = now; }
      var T = (now - t0) / 1000, dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      var c = cv.ctx;
      c.clearRect(0, 0, cv.W, cv.H);
      // the circle is moved from here too, so it can never get ahead of the shuriken
      if (r.clip) r.clip.currentTime = Math.min(T, TOTAL) * 1000;
      if (T >= TOTAL) { // done: the view transition ends with the circle, then cleans up
        if (r.clip) { try { r.clip.finish(); } catch (e) {} }
        if (!r.vt) cleanup(r);
        return;
      }

      if (T < CHARGE) { // spinning up on the switch
        var k = T / CHARGE;
        s.grow = easeOutBack(Math.min(1, k * 1.25));
        s.spin = 30 * k * k;
        s.blur = k;
        // energy rushing in
        if (Math.random() < 0.9) {
          var ang = Math.random() * TAU, dist = pl.R * (2.6 + Math.random() * 1.6), sp = dist / 0.18;
          spark(pl.O.x + Math.cos(ang) * dist, pl.O.y + Math.sin(ang) * dist, -Math.cos(ang) * sp, -Math.sin(ang) * sp, 0.16);
        }
      } else {
        if (!launched) {
          launched = true;
          sfx("slash");
          if (navigator.vibrate) navigator.vibrate(12);
          if (!r.vt && !r.applied) { r.applied = true; apply(); }
          for (var j = 0; j < 14; j++) { // a ring of sparks where it left
            var a2 = j / 14 * TAU;
            spark(pl.O.x, pl.O.y, Math.cos(a2) * 260, Math.sin(a2) * 260, 0.3);
          }
          r.ring = 0;
        }
        var f = (T - CHARGE) / FLY, u = flyU(f), p = along(pl, u), q = along(pl, Math.min(1, u + 0.01));
        s.x = p.x; s.y = p.y;
        s.grow = 1 + 0.12 * f;
        s.spin = 30;
        s.blur = 1;
        s.tilt = Math.atan2(q.y - p.y, q.x - p.x);
        s.squash = 1 - 0.2 * Math.min(1, f * 4); // tips over into the throw
        wake.push({ x: p.x, y: p.y, life: 0.1 });
        // sparks thrown off the tips
        for (var m = 0; m < 2; m++) {
          var ta = s.a + Math.floor(Math.random() * 4) * TAU / 4, rr = s.R * s.grow;
          var tx = p.x + Math.cos(ta) * rr, ty = p.y + Math.sin(ta) * rr * s.squash;
          spark(tx, ty, -Math.sin(ta) * 220 + (Math.random() - 0.5) * 80, Math.cos(ta) * 220 + (Math.random() - 0.5) * 80, 0.25 + Math.random() * 0.15);
        }
      }
      s.a += s.spin * dt;

      // the ring where it was thrown from
      if (r.ring !== undefined && r.ring < 0.3) {
        r.ring += dt;
        var rk = r.ring / 0.3;
        c.strokeStyle = "rgba(" + P.glow + "," + (1 - rk).toFixed(3) + ")";
        c.lineWidth = pixel ? PX : 2.5;
        c.beginPath(); c.arc(pl.O.x, pl.O.y, pl.R * (1 + rk * 2.2), 0, TAU); c.stroke();
      }

      // the cut: a bright line along the edge of the circle, either side of it
      if (r.vt && launched) {
        var cx = pl.O.x, cy = pl.O.y, rad = Math.hypot(s.x - cx, s.y - cy), phi = Math.atan2(s.y - cy, s.x - cx);
        var span = Math.min(0.9, 160 / Math.max(rad, 1)), segs = 14;
        for (var i2 = -segs; i2 < segs; i2++) {
          var a0 = phi + span * i2 / segs, a1 = phi + span * (i2 + 1) / segs;
          var fade = 1 - Math.abs(i2 + 0.5) / segs;
          if (pixel) {
            c.fillStyle = fade > 0.55 ? P.hot : P.main;
            c.globalAlpha = Math.min(1, fade * 1.4);
            var ax = cx + Math.cos(a0) * rad, ay = cy + Math.sin(a0) * rad;
            c.fillRect(Math.round(ax / PX) * PX - PX, Math.round(ay / PX) * PX - PX, PX * 2, PX * 2);
          } else {
            c.strokeStyle = fade > 0.6 ? P.hot : P.light;
            c.globalAlpha = fade * fade;
            c.lineWidth = 1 + 2 * fade;
            c.beginPath(); c.arc(cx, cy, rad, a0, a1 + 0.002); c.stroke();
          }
        }
        c.globalAlpha = 1;
      }

      // the wake behind it
      for (var w = wake.length - 1; w >= 0; w--) { wake[w].life -= dt; if (wake[w].life <= 0) wake.splice(w, 1); }
      if (wake.length > 1) {
        if (pixel) {
          wake.forEach(function (pt) {
            var lf = pt.life / 0.1, sz = Math.max(1, Math.round(lf * 4)) * PX;
            c.globalAlpha = lf * 0.8;
            c.fillStyle = lf > 0.5 ? P.light : P.main;
            c.fillRect(Math.round(pt.x / PX) * PX - sz / 2, Math.round(pt.y / PX) * PX - sz / 2, sz, sz);
          });
        } else {
          c.lineCap = "round";
          for (var n2 = 1; n2 < wake.length; n2++) {
            var lf2 = wake[n2].life / 0.1;
            c.strokeStyle = "rgba(" + P.glow + "," + (lf2 * 0.55).toFixed(3) + ")";
            c.lineWidth = s.R * 0.5 * lf2;
            c.beginPath(); c.moveTo(wake[n2 - 1].x, wake[n2 - 1].y); c.lineTo(wake[n2].x, wake[n2].y); c.stroke();
          }
        }
        c.globalAlpha = 1;
      }

      // sparks
      for (var sI = sparks.length - 1; sI >= 0; sI--) {
        var sp2 = sparks[sI];
        sp2.life -= dt;
        if (sp2.life <= 0) { sparks.splice(sI, 1); continue; }
        sp2.x += sp2.vx * dt; sp2.y += sp2.vy * dt;
        sp2.vx *= 0.96; sp2.vy *= 0.96;
        var l = sp2.life / sp2.max;
        c.globalAlpha = Math.min(1, l * 1.5);
        c.fillStyle = l > 0.5 ? P.hot : P.main;
        if (pixel) { var z = l > 0.5 ? PX * 2 : PX; c.fillRect(Math.round(sp2.x / PX) * PX, Math.round(sp2.y / PX) * PX, z, z); }
        else { c.beginPath(); c.arc(sp2.x, sp2.y, 1 + 1.6 * l, 0, TAU); c.fill(); }
      }
      c.globalAlpha = 1;

      if (pixel) drawPixel(c, s, P); else drawSmooth(c, s, P);
      r.raf = requestAnimationFrame(step);
    }

    function go() {
      if (r.done) return;
      if (r.vt) {
        try {
          r.clip = html.animate(clipFrames(pl), { duration: TOTAL * 1000, easing: "linear", fill: "both", pseudoElement: "::view-transition-new(root)" });
          r.clip.pause();
          r.clip.currentTime = 0;
        } catch (e) { r.clip = null; }
      }
      r.raf = requestAnimationFrame(step);
    }

    if (r.vt) {
      r.vt.ready.then(go, function () { cleanup(r); });
      r.vt.finished.then(function () { cleanup(r); }, function () { cleanup(r); });
    } else go();
    r.safety = setTimeout(function () { cleanup(r); }, TOTAL * 1000 + 1500);
    return true;
  }

  window.ggShuriken = { slice: slice, busy: function () { return !!run; } };
})();
