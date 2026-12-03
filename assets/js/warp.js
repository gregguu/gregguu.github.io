/*
 * Warp jump between pages. Click a link to another page on this site and the
 * ship flies to it, goes to warp with the stars streaking past, and dives
 * through a blue portal that opens on the link. In between pages you see the
 * ship racing through hyperspace, then it bursts out of a portal on the new page.
 *
 * Skipped with reduced motion, for links that leave the site, new tabs,
 * and links within the same page.
 */
(function () {
  "use strict";

  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;
  var KEY = "gg-warp";

  // the visitor can turn the warp off in the menu
  function animOff() {
    try { return localStorage.getItem("gg-anim") === "off"; } catch (e) { return false; }
  }

  function colours() {
    var css = getComputedStyle(root);
    var get = function (n) { return css.getPropertyValue(n).trim(); };
    return {
      paper: get("--paper") || "#EEF1F5",
      ship: get("--game-ship"), shade: get("--game-ship-shade"), cockpit: get("--game-cockpit"),
      flame: get("--game-shot"),
      dark: root.getAttribute("data-theme") === "dark"
    };
  }

  function makeCanvas() {
    var c = document.createElement("canvas");
    c.className = "warp";
    c.setAttribute("aria-hidden", "true");
    document.body.appendChild(c);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(innerWidth * dpr);
    c.height = Math.round(innerHeight * dpr);
    var ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { el: c, ctx: ctx };
  }

  function sfx(name) { if (window.ggSound) window.ggSound.play(name); }
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var easeOutBack = function (x) { var c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  var easeIn = function (x) { return x * x * x; };

  // Colour sets for the secret's portals and the world behind them (breach.js
  // brings its own for each story; `true` means this red one)
  var RED = { core: "255,235,235", mid: "255,80,90", edge: "170,0,25", fade: "120,0,15", ring: "#FF3B4E", glow: "255,30,50",
    arc: "255,210,210", hot: "255,90,100", bg: ["#3A0008", "#120003", "#050001"], speck: "255,40,60", speck2: "255,230,230" };
  function palette(p) { return p === true ? RED : p || null; }

  // The blue portal: a glowing ring with a bright core and spinning arcs.
  // The secret (breach.js) uses coloured ones.
  function drawPortal(ctx, x, y, r, spin, dark, red) {
    if (r <= 0.5) return;
    var P = palette(red), art = window.ggArt;
    if (art && art.detailed() && art.portal) { portalArt(ctx, art, x, y, r, spin, dark, P); portalSparks(ctx, x, y, r, P, dark, true); return; }
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (P) {
      g.addColorStop(0, "rgba(" + P.core + ",0.95)");
      g.addColorStop(0.35, "rgba(" + P.mid + ",0.9)");
      g.addColorStop(0.75, "rgba(" + P.edge + ",0.8)");
      g.addColorStop(1, "rgba(" + P.fade + ",0)");
    } else {
      g.addColorStop(0, "rgba(235,250,255,0.95)");
      g.addColorStop(0.35, "rgba(110,220,255,0.85)");
      g.addColorStop(0.75, "rgba(39,90,230,0.75)");
      g.addColorStop(1, "rgba(39,71,201,0)");
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = P ? "rgba(" + P.glow + ",0.95)" : "rgba(90,200,255,0.9)";
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3;
    ctx.strokeStyle = P ? P.ring : dark ? "#8FE3FF" : "#2E7FE0";
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = P ? "rgba(" + P.arc + ",0.9)" : "rgba(200,245,255,0.9)";
    for (var i = 0; i < 3; i++) {
      var a = spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.72, r * 0.66, 0, a, a + 1.1);
      ctx.stroke();
    }
    ctx.restore();
    portalSparks(ctx, x, y, r, P, dark, false);
  }

  // Sparks around a portal: most get pulled in, spiralling with the swirl, and
  // every fourth one flies off the rim. Worked out from the clock, so every
  // portal on screen gets its own without keeping any state. Detailed graphics
  // draw them as square pixels, simple graphics as round dots.
  function frac(v) { return v - Math.floor(v); }
  function portalSparks(ctx, x, y, r, P, dark, pixel) {
    if (calm || r < 8) return;
    var t = performance.now() / 1000, n = Math.round(clamp(r / 2.2, 14, 44));
    var hot = P ? (dark ? P.core : P.edge) : dark ? "225,250,255" : "39,71,201";
    var mid = P ? (dark ? P.mid : P.edge) : dark ? "110,220,255" : "46,127,224";
    ctx.save();
    if (dark) ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < n; i++) {
      var h1 = frac(Math.sin(i * 12.9898) * 43758.5453), h2 = frac(Math.sin(i * 78.233) * 24634.6345);
      var out = i % 4 === 0, alpha, sz;
      // where it is now, and a moment ago for its little trail
      var spot = function (dt) {
        var u = frac((t - dt) * (out ? 0.8 : 0.45) + h1), ang, rad;
        if (out) { ang = h2 * Math.PI * 2 + (t - dt) * 0.3; rad = r * (1.0 + 0.9 * u); }
        else { ang = h2 * Math.PI * 2 - u * 2.8 - (t - dt) * 0.25; rad = r * (2.0 - 1.45 * u); }
        return { x: x + Math.cos(ang) * rad, y: y + Math.sin(ang) * rad * 0.92, u: u };
      };
      var a = spot(0), b = spot(0.05);
      alpha = Math.sin(a.u * Math.PI) * (dark ? 1 : 0.85);
      sz = Math.max(pixel ? 3 : 2.2, r * (out ? 0.06 : 0.045)) * (out ? 1 - a.u * 0.45 : 0.55 + a.u * 0.45);
      var ink = i % 3 ? mid : hot;
      if (b.u > a.u) b = a; // just wrapped round: no trail this frame
      if (pixel) {
        var q = Math.max(3, Math.round(sz));
        ctx.fillStyle = "rgba(" + ink + "," + alpha * 0.4 + ")";
        ctx.fillRect(Math.round(b.x - q / 2), Math.round(b.y - q / 2), q, q);
        ctx.fillStyle = "rgba(" + ink + "," + alpha + ")";
        ctx.fillRect(Math.round(a.x - q / 2), Math.round(a.y - q / 2), q, q);
      } else {
        ctx.strokeStyle = "rgba(" + ink + "," + alpha * 0.5 + ")";
        ctx.lineWidth = sz * 0.7;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(a.x, a.y); ctx.stroke();
        ctx.fillStyle = "rgba(" + ink + "," + alpha + ")";
        ctx.beginPath(); ctx.arc(a.x, a.y, sz * 0.55, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }


  // Detailed graphics: the pixel-art vortex turning inward, a wispy edge turning
  // the other way over it, and a soft halo around both
  function portalArt(ctx, art, x, y, r, spin, dark, P) {
    var glow = P ? P.glow : "90,200,255";
    ctx.save();
    var g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r * 1.5);
    g.addColorStop(0, "rgba(" + glow + "," + (dark ? 0.4 : 0.28) + ")");
    g.addColorStop(1, "rgba(" + glow + ",0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.translate(x, y);
    ctx.scale(1, 0.92);
    ctx.save();
    ctx.rotate(-spin * 0.3);
    art.draw(ctx, art.tinted(art.portal, P), 0, 0, r * 2.1, 0);
    ctx.restore();
    if (dark) ctx.globalCompositeOperation = "lighter";
    var beat = Math.sin(performance.now() / 1000 * 5); // the rim breathes
    ctx.globalAlpha = (dark ? 0.55 : 0.4) * (0.85 + 0.15 * beat);
    ctx.rotate(spin * 0.17);
    art.draw(ctx, art.tinted(art.portalEdge, P), 0, 0, r * 2.4 * (1 + 0.04 * beat), 0);
    ctx.restore();
  }

  function drawShip(ctx, C, x, y, angle, scale, flame) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.scale(scale, scale);
    var art = window.ggArt;
    if (art && art.detailed()) { // Detailed graphics: the pixel ship, with its engine glow
      ctx.globalCompositeOperation = "lighter";
      var r = 9 + 14 * flame, g = ctx.createRadialGradient(0, 22, 0, 0, 22 + r * 0.4, r);
      g.addColorStop(0, "rgba(255,215,130,0.9)");
      g.addColorStop(1, "rgba(255,110,40,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 22 + r * 0.4, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      art.draw(ctx, art.ship(), 0, 0, 42, 0);
      ctx.restore();
      return;
    }
    ctx.fillStyle = C.flame;
    ctx.beginPath(); ctx.moveTo(-5, 12); ctx.lineTo(0, 12 + 30 * flame); ctx.lineTo(5, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.shade;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(16, 10); ctx.lineTo(16, 14); ctx.lineTo(0, 9); ctx.lineTo(-16, 14); ctx.lineTo(-16, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.ship;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(6, -2); ctx.lineTo(6, 13); ctx.lineTo(-6, 13); ctx.lineTo(-6, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.cockpit;
    ctx.beginPath(); ctx.ellipse(0, -4, 2.6, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---------- Hyperspace: the ship alone, racing down a tunnel of light ----------
  // Hyperspace follows the page's theme: a deep blue tunnel in dark mode,
  // a bright one in light mode. The ship keeps the same colours as on the page.
  function spaceColour(dark) { return dark ? "#060A18" : "#D6E3F8"; }
  function makeTunnel(W, H) {
    var streaks = [];
    for (var i = 0; i < 160; i++) {
      streaks.push({ a: Math.random() * Math.PI * 2, r: Math.random() * Math.hypot(W, H) * 0.6, z: 0.3 + Math.random() * 0.7 });
    }
    return { streaks: streaks, rings: [0, 0.33, 0.66] };
  }

  function drawHyperspace(ctx, C, tun, W, H, t, dt, shipY, shipScale) {
    var cx = W / 2, cy = H * 0.42;
    var far = Math.hypot(W, H) * 0.65;
    var bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, far);
    if (C.dark) {
      bg.addColorStop(0, "#16306E");
      bg.addColorStop(0.35, "#0B1838");
    } else {
      bg.addColorStop(0, "#FFFFFF");
      bg.addColorStop(0.35, "#E6EEFC");
    }
    bg.addColorStop(1, spaceColour(C.dark));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // rings of light rushing past, like the inside of the portal
    for (var k = 0; k < tun.rings.length; k++) {
      tun.rings[k] = (tun.rings[k] + dt * 1.6) % 1;
      var q = tun.rings[k];
      var rr = 20 + q * q * far * 1.3;
      ctx.strokeStyle = (C.dark ? "rgba(90,190,255," : "rgba(39,90,220,") + (0.35 * (1 - q)) + ")";
      ctx.lineWidth = 2 + q * 10;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr, rr * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // star streaks flying outward from the middle
    ctx.lineCap = "round";
    for (var i = 0; i < tun.streaks.length; i++) {
      var st = tun.streaks[i];
      var v = (300 + st.r * 3.2) * st.z;
      st.r += v * dt;
      if (st.r > far * 1.2) { st.r = Math.random() * 40; st.a = Math.random() * Math.PI * 2; }
      var len = 10 + st.r * 0.35 * st.z;
      var x1 = cx + Math.cos(st.a) * st.r, y1 = cy + Math.sin(st.a) * st.r * 0.85;
      var x0 = cx + Math.cos(st.a) * Math.max(0, st.r - len), y0 = cy + Math.sin(st.a) * Math.max(0, st.r - len) * 0.85;
      ctx.strokeStyle = (C.dark ? "rgba(210,240,255," : "rgba(39,71,201,") + (0.2 + 0.6 * st.z) + ")";
      ctx.lineWidth = 0.8 + st.z * 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // the ship, shaking a little at full speed, with a long flame
    var sx = cx + (calm ? 0 : (Math.random() - 0.5) * 2.5);
    var sy = shipY + (calm ? 0 : (Math.random() - 0.5) * 2.5);
    if (shipScale <= 0) return;
    ctx.save();
    ctx.shadowColor = C.dark ? "rgba(120,200,255,0.8)" : "rgba(39,90,220,0.45)";
    ctx.shadowBlur = 24;
    drawShip(ctx, C, sx, sy, -Math.PI / 2, shipScale, 1.6 + Math.random() * 0.6);
    ctx.restore();
  }

  // A curved path into the light: the ship swings around the portal and
  // spirals in, getting smaller as if flying away into the distance.
  // Played backwards, it's the ship flying out toward you.
  function spiralPath(px, py, sx, sy, W, H) {
    var r0 = Math.hypot(sx - px, sy - py) || 1;
    var a0 = Math.atan2(sy - py, sx - px);
    var sweep = Math.PI * clamp(1.5 - r0 / 900, 0.75, 1.4);
    // keep the curve on screen: past the edge it's squashed flat instead of cut off
    function soft(v, lo, hi) {
      if (v < lo) return lo - (lo - v) * 0.15;
      if (v > hi) return hi + (v - hi) * 0.15;
      return v;
    }
    function at(u, dir) {
      var a = a0 + dir * sweep * u;
      var r = r0 * Math.pow(1 - u, 1.6);
      return { x: soft(px + Math.cos(a) * r, 16, W - 16), y: soft(py + Math.sin(a) * r, 16, H - 16) };
    }
    function offscreen(dir) {
      var out = 0;
      for (var k = 1; k < 20; k++) {
        var q = at(k / 20, dir);
        out += Math.max(0, 10 - q.x) + Math.max(0, q.x - W + 10) + Math.max(0, 10 - q.y) + Math.max(0, q.y - H + 10);
      }
      return out;
    }
    var prefer = Math.cos(a0) < 0 ? 1 : -1;
    var dir = offscreen(prefer) <= offscreen(-prefer) + 40 ? prefer : -prefer;
    return function (u) { return at(clamp(u, 0, 1), dir); };
  }

  // The ship melting into (or out of) the light: a bright glow around it
  function glowAt(ctx, x, y, r, alpha, red) {
    if (alpha <= 0) return;
    var P = palette(red);
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255," + alpha + ")");
    g.addColorStop(0.4, (P ? "rgba(" + P.hot + "," : "rgba(150,225,255,") + alpha * 0.7 + ")");
    g.addColorStop(1, P ? "rgba(" + P.edge + ",0)" : "rgba(90,180,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  var scan = null;
  function drawRealm(ctx, W, H, t, pal) {
    var P = palette(pal) || RED;
    var bg = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.hypot(W, H) * 0.6);
    bg.addColorStop(0, P.bg[0]);
    bg.addColorStop(0.5, P.bg[1]);
    bg.addColorStop(1, P.bg[2]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (!scan) {
      var c = document.createElement("canvas");
      c.width = 4; c.height = 4;
      var g = c.getContext("2d");
      g.fillStyle = "rgba(0,0,0,0.45)";
      g.fillRect(0, 0, 4, 2);
      scan = ctx.createPattern(c, "repeat");
    }
    ctx.fillStyle = scan;
    ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < 70; i++) { // static
      ctx.fillStyle = Math.random() < 0.7 ? "rgba(" + P.speck + "," + Math.random() * 0.35 + ")" : "rgba(" + P.speck2 + "," + Math.random() * 0.25 + ")";
      ctx.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1);
    }
  }

  function drawTrail(ctx, C, trail) {
    ctx.lineCap = "round";
    for (var j = 1; j < trail.length; j++) {
      var a1 = trail[j - 1], a2 = trail[j];
      ctx.strokeStyle = C.flame;
      ctx.globalAlpha = (j / trail.length) * 0.55;
      ctx.lineWidth = Math.max(1, 5 * a2.w);
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Leaving: fly to the link and jump ----------
  var busy = false;

  function jump(box, href) {
    busy = true;
    window.ggWarping = true;
    var C = colours();
    var cv = makeCanvas(), ctx = cv.ctx;
    var W = innerWidth, H = innerHeight;
    var px = box.left + box.width / 2, py = box.top + box.height / 2;
    var R = clamp(Math.max(box.width, box.height) * 0.9, 52, 110);

    // Start from the home page ship, or the ship following the pointer (cursor.js),
    // else fly in from below
    var start = typeof window.ggShipPosition === "function" ? window.ggShipPosition()
      : window.ggCursorShip ? window.ggCursorShip.take() : null;
    var sx = start ? start.x : W / 2, sy = start ? start.y : H + 40;

    var path = spiralPath(px, py, sx, sy, W, H);
    var trail = [];

    var stars = [];
    for (var i = 0; i < 110; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, z: 0.4 + Math.random() * 0.6 });
    }

    var t0 = performance.now(), lastS = 0, done = false, prev = t0;
    var tunnel = makeTunnel(W, H);
    var cues = [[0, "portalOpen"], [1.45, "suck"], [1.75, "enter"], [2.2, "hyper"], [2.45, "portalOpen"], [3.7, "suck"], [4.0, "enter"]];
    // continuous sound: the portal hums while it's open, the engine follows the ship
    var snd = window.ggSound, hum = snd ? snd.loop("hum") : null, eng = null, eng2 = null;
    function quiet() { if (hum) hum.stop(0.2); if (eng) eng.stop(0.1); if (eng2) eng2.stop(0.1); }
    // 0-0.55s portal opens, 0.25-1.75s ship curves in, 1.9-2.2s the portal
    // swallows the screen, then hyperspace until the page changes
    // in hyperspace a second portal opens ahead and the ship curves into that one too
    var END = 4250;
    var hsPath = null, hsTrail = [];
    var r0 = Math.hypot(sx - px, sy - py) || 1;

    // The next page loads while the ship flies (pages.js), so it can be swapped
    // in without a reload and the ship comes straight out on the other side.
    var pages = window.ggPages, soft = !!(pages && pages.on && pages.swappable(href));
    var ready = !soft, failed = false;
    if (soft) pages.load(href).then(function () { ready = true; }, function () { failed = true; ready = true; });

    function mark() {
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now() })); } catch (e) { /* storage unavailable */ }
    }
    function go() {
      if (done) return;
      done = true;
      document.removeEventListener("click", skip, true);
      quiet();
      if (!soft || failed) { mark(); location.href = href; return; }
      pages.go(href, { fallback: mark }).then(function () {
        comeOut({ handoff: cv.el, done: function () { busy = false; } });
      });
    }

    function frame(now) {
      if (done) return;
      var ms = now - t0, t = ms / 1000;
      var dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      ctx.clearRect(0, 0, W, H);
      while (cues.length && t >= cues[0][0]) sfx(cues.shift()[1]);

      // after the dive: only the ship, racing through hyperspace
      if (t >= 2.2) {
        var k = clamp((t - 2.2) / 0.3, 0, 1);
        var hsx = W / 2, hsy = H * 0.8, hcx = W / 2, hcy = H * 0.42;
        var into = clamp((t - 2.65) / 1.35, 0, 1);
        drawHyperspace(ctx, C, tunnel, W, H, t, dt, hsy, t < 2.65 ? 1.6 + 0.4 * k : 0);
        // the way to the next page opens up ahead
        var gate = easeOutBack(clamp((t - 2.45) / 0.45, 0, 1));
        var hit = clamp((t - 4.0) / 0.15, 0, 1);
        drawPortal(ctx, hcx, hcy, 75 * gate * (1 + Math.sin(t * 6) * 0.04) * (1 + hit * 0.3), t * 6, C.dark);
        if (hum) { hum.stop(0.15); hum = null; }
        if (t >= 2.65 && into < 1) {
          if (!hsPath) hsPath = spiralPath(hcx, hcy, hsx, hsy, W, H);
          var v = 1 - Math.pow(1 - into, 1.7);
          if (snd && !eng2) eng2 = snd.loop("engine");
          if (eng2) eng2.set({ speed: 0.5 + 0.5 * Math.pow(1 - into, 0.7), pan: (hsPath(v).x / W) * 2 - 1, depth: 1 - into * 0.8 });
          if (into > 0.96 && eng2) { eng2.stop(0.08); eng2 = { set: function () {}, stop: function () {} }; }
          var hp = hsPath(v), ha = hsPath(Math.min(1, v + 0.005));
          var hd = Math.hypot(hp.x - hcx, hp.y - hcy) / Math.max(1, Math.hypot(hsx - hcx, hsy - hcy));
          var hdepth = Math.max(0.07, 2.0 * Math.pow(Math.min(1, hd), 0.75));
          hsTrail.push({ x: hp.x, y: hp.y, w: hdepth / 2 });
          if (hsTrail.length > 30) hsTrail.shift();
          drawTrail(ctx, C, hsTrail);
          ctx.save();
          ctx.globalAlpha = 1 - clamp((v - 0.97) / 0.03, 0, 1);
          ctx.shadowColor = C.dark ? "rgba(120,200,255,0.8)" : "rgba(39,90,220,0.45)";
          ctx.shadowBlur = 20;
          drawShip(ctx, C, hp.x, hp.y, Math.atan2(ha.y - hp.y, ha.x - hp.x), hdepth, 1.4);
          ctx.restore();
        }
        if (hit > 0) glowAt(ctx, hcx, hcy, 90 + 120 * hit, 0.9 * hit);
        if (ms >= END && (ready || ms > END + 8000)) { go(); return; } // a slow connection: keep flying until the page is here
        requestAnimationFrame(frame);
        return;
      }

      var open = easeOutBack(clamp(t / 0.55, 0, 1));
      var lin = clamp((t - 0.25) / 1.5, 0, 1);
      var s = 1 - Math.pow(1 - lin, 2.2); // quick launch, then slows as it gets far away
      var speed = (s - lastS) * 60;
      lastS = s;

      // warp streaks pour into the portal, fainter at first so the portal shows
      var warp = clamp(t / 1.75, 0, 1);
      ctx.lineCap = "round";
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var dx = px - st.x, dy = py - st.y, d = Math.hypot(dx, dy) || 1;
        var pull = (40 + 1100 * warp * warp) * st.z / 60;
        st.x += (dx / d) * pull;
        st.y += (dy / d) * pull;
        if (d < R * 0.7) { st.x = Math.random() * W; st.y = Math.random() < 0.5 ? -10 : H + 10; continue; }
        var len = 2 + warp * warp * 80 * st.z;
        var fade = 0.25 + 0.75 * warp;
        ctx.strokeStyle = C.dark ? "rgba(200,235,255," + fade * (0.2 + 0.55 * st.z) + ")" : "rgba(39,90,200," + fade * (0.12 + 0.4 * st.z) + ")";
        ctx.lineWidth = 1 + st.z * 1.3;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - (dx / d) * len, st.y - (dy / d) * len);
        ctx.stroke();
      }

      // the portal opens and stays open, pulsing, then flares when the ship goes in
      var entered = clamp((t - 1.75) / 0.15, 0, 1);
      var pulse = 1 + Math.sin(t * 6) * 0.04;
      if (hum) hum.set({ level: open * (1 - clamp((t - 1.9) / 0.3, 0, 1)), pan: (px / W) * 2 - 1 });
      drawPortal(ctx, px, py, R * open * pulse * (1 + entered * 0.25), t * 6, C.dark);

      if (s < 1) {
        var here = path(s), ahead = path(Math.min(1, s + 0.005));
        // size follows how far it still has to go, so it keeps shrinking all the way in
        var dist = Math.hypot(here.x - px, here.y - py);
        var depth = Math.max(0.07, Math.pow(Math.min(1, dist / r0), 0.7));
        trail.push({ x: here.x, y: here.y, w: depth });
        if (trail.length > 30) trail.shift();
        drawTrail(ctx, C, trail); // the curve it took
        var heading = Math.atan2(ahead.y - here.y, ahead.x - here.x);
        ctx.save();
        ctx.globalAlpha = 1 - clamp((s - 0.97) / 0.03, 0, 1);
        drawShip(ctx, C, here.x, here.y, heading, depth, clamp(0.6 + speed * 6, 0.6, 2));
        ctx.restore();
        if (t >= 0.25 && snd && !eng) eng = snd.loop("engine");
        if (eng) eng.set({ speed: clamp(speed / 1.5, 0.15, 1), pan: (here.x / W) * 2 - 1, depth: depth });
      }
      if (entered > 0 && eng) { eng.stop(0.06); eng = { set: function () {}, stop: function () {} }; }
      if (entered > 0) glowAt(ctx, px, py, R * (1.2 + entered), 0.9 * entered); // the flash as it goes through

      // the portal grows until it swallows the screen: hyperspace pours out of it
      if (t > 1.9) {
        var f = clamp((t - 1.9) / 0.3, 0, 1);
        var far = Math.hypot(Math.max(px, W - px), Math.max(py, H - py));
        var rr = R * 1.25 + (far - R * 1.25) * easeIn(f);
        ctx.fillStyle = spaceColour(C.dark);
        ctx.beginPath();
        ctx.arc(px, py, rr, 0, Math.PI * 2);
        ctx.fill();
        drawPortal(ctx, px, py, Math.min(rr, R * 1.6), t * 6, C.dark);
        ctx.save();
        ctx.lineWidth = 6;
        ctx.shadowColor = "rgba(90,200,255,0.9)";
        ctx.shadowBlur = 18;
        ctx.strokeStyle = "rgba(90,200,255," + (1 - f * 0.6) + ")";
        ctx.beginPath();
        ctx.arc(px, py, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    // a second click skips the show
    function skip(e) { e.preventDefault(); go(); }
    document.addEventListener("click", skip, true);
  }

  function shouldWarp(e, a) {
    if (calm || busy || animOff()) return false;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
    if (!a || a.target === "_blank" || a.hasAttribute("download") || a.hasAttribute("data-no-warp")) return false;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return false; }
    if (url.origin !== location.origin) return false;
    if (url.pathname === location.pathname && url.search === location.search) return false; // a link within the same page
    // the game is its own app; just open it
    if (/^\/space-raider-xd\//.test(url.pathname)) return false;
    return true;
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a[href]") : null;
    if (!shouldWarp(e, a)) return;
    e.preventDefault();
    jump(a.getBoundingClientRect(), a.href);
  });

  // used by the menu: warp from a link that has just been hidden
  window.ggWarpTo = function (href, box) {
    if (busy) return;
    if (calm || animOff()) {
      if (window.ggPages) window.ggPages.go(href); else location.href = href;
      return;
    }
    jump(box, href);
  };

  // ---------- Arriving: open out of the portal ----------
  function arrive() {
    var info = null;
    try { info = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) { info = null; }
    root.classList.remove("warp-arriving");
    root.style.backgroundColor = "";
    if (!info || Date.now() - info.t > 4000 || calm) return;
    comeOut(info);
  }

  // the ship bursts out of a portal at the top of the page (red after the secret)
  function comeOut(info) {
    var red = !!info.red;
    window.ggWarping = true; // the home page ship waits until this one lands
    var C = colours();
    if (red) C.flame = "#FF3346";
    var cues = red ? [[0, "redPortal"], [0.85, "arrive"]] : [[0.85, "arrive"]];
    var snd = window.ggSound, eng = null, hum = snd ? snd.loop(red ? "humRed" : "hum") : null;
    var cv = makeCanvas(), ctx = cv.ctx;
    var W = innerWidth, H = innerHeight;
    var head = document.querySelector(".site-header");
    var px = W / 2, py = (head ? head.getBoundingClientRect().bottom : 60) + 70;
    var far = Math.hypot(W, H);
    var tunnel = makeTunnel(W, H);
    var t0 = performance.now(), prev = t0;
    var target = null, outPath = null, trail = [], landed = false;

    function frame(now) {
      var t = (now - t0) / 1000;
      var dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      ctx.clearRect(0, 0, W, H);
      while (cues.length && t >= cues[0][0]) sfx(cues.shift()[1]);

      // 1. still racing through hyperspace for a moment
      // 2. the tunnel shrinks into a portal near the top of the page
      var PR = 70; // size of the portal once it settles
      var close = clamp((t - 0.35) / 0.45, 0, 1);
      var hole = far * (1 - easeIn(close)) + PR * easeIn(close);
      var hx = W / 2 + (px - W / 2) * close, hy = H * 0.42 + (py - H * 0.42) * close;
      if (close < 1) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(hx, hy, hole, 0, Math.PI * 2);
        ctx.clip();
        if (red) drawRealm(ctx, W, H, t);
        else drawHyperspace(ctx, C, tunnel, W, H, t, dt, H * 0.62 - 20, 0);
        ctx.restore();
      }
      // stays open, pulsing, while the ship comes out, then closes behind it
      var shut = clamp((t - 2.0) / 0.4, 0, 1);
      if (hum) hum.set({ level: close * (1 - shut) });
      var ringR = close < 1 ? hole : PR * (1 + Math.sin(t * 6) * 0.04) * (1 - easeIn(shut));
      if (ringR > 1) drawPortal(ctx, hx, hy, Math.min(ringR, 110), t * 6, C.dark, red);

      // 3. the ship flies out of the light toward you, curving down the page
      var fly = clamp((t - 0.85) / 1.3, 0, 1);
      // 4. on the home page it reaches the game's ship spot and the game takes
      //    over for the landing; its trail catches up with it as it goes
      if (fly >= 1 && target && !landed) {
        landed = true;
        if (eng) eng.stop(0.25);
        var handTo = target.home && typeof window.ggShipLand === "function" ? window.ggShipLand
          : target.cursor && window.ggCursorShip ? window.ggCursorShip.land : null;
        if (handTo) {
          var back = outPath(0.01);
          var spd = Math.hypot(target.x - back.x, target.y - back.y) / 0.01 * (2.2 / 1.3); // speed at the end of the curve
          var dir = Math.atan2(target.y - back.y, target.x - back.x);
          handTo({ x: target.x, y: target.y, angle: dir, vx: Math.cos(dir) * spd, vy: Math.sin(dir) * spd });
        }
      }
      if (landed && trail.length) {
        trail.splice(0, 3);
        if (trail.length) drawTrail(ctx, C, trail);
      }
      if (t >= 0.85 && fly < 1) {
        if (!target) {
          var home = typeof window.ggShipPosition === "function" ? window.ggShipPosition() : null;
          var by = !home && window.ggCursorShip && window.ggCursorShip.active() ? window.ggCursorShip.spot() : null;
          target = home ? { x: home.x, y: home.y, home: true }
            : by ? { x: by.x, y: by.y, cursor: true } // it becomes the ship that follows the pointer
            : { x: px + (px > W / 2 ? -1 : 1) * W * 0.22, y: H + 70 };
          outPath = spiralPath(px, py, target.x, target.y, W, H);
        }
        var u = Math.pow(fly, 2.2); // slow out of the light, then picks up speed
        var here = outPath(1 - u), next = outPath(Math.max(0, 1 - u - 0.005));
        var gone = Math.hypot(here.x - px, here.y - py);
        var depth = Math.max(0.07, Math.min(1, Math.pow(gone / Math.max(1, Math.hypot(target.x - px, target.y - py)), 0.7))); // grows as it gets closer
        trail.push({ x: here.x, y: here.y, w: depth });
        if (trail.length > 26) trail.shift();
        drawTrail(ctx, C, trail);
        if (snd && !eng) eng = snd.loop("engine");
        if (eng) eng.set({ speed: 0.3 + 0.7 * fly, pan: (here.x / W) * 2 - 1, depth: depth });
        drawShip(ctx, C, here.x, here.y, Math.atan2(next.y - here.y, next.x - here.x), depth, 1.2 - u * 0.5);
        glowAt(ctx, here.x, here.y, 26, 0.6 * (1 - clamp(fly / 0.3, 0, 1)), red); // still glowing as it leaves the light
      }

      // the canvas it came from (the jump, or the secret) goes once this one is drawn
      if (info.handoff) { info.handoff.remove(); info.handoff = null; }

      if (t < 2.45) { requestAnimationFrame(frame); return; }
      if (hum) hum.stop(0.2);
      if (eng) eng.stop(0.2);
      window.ggWarping = false;
      cv.el.remove();
      if (info.done) info.done();
    }
    requestAnimationFrame(frame);
  }
  arrive();

  // pieces the secret (breach.js) borrows
  window.ggWarpKit = {
    calm: calm, colours: colours, makeCanvas: makeCanvas, drawPortal: drawPortal, drawShip: drawShip,
    drawTrail: drawTrail, glowAt: glowAt, spiralPath: spiralPath, drawRealm: drawRealm, comeOut: comeOut, RED: RED,
    setBusy: function (b) { busy = b; }, isBusy: function () { return busy; }
  };

  // Back button: the page comes back from cache mid-jump, so clean up
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    busy = false;
    window.ggWarping = false;
    root.classList.remove("warp-arriving");
    Array.prototype.forEach.call(document.querySelectorAll("canvas.warp"), function (c) { c.remove(); });
  });
})();
