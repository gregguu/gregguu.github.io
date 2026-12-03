/*
 * Mining, the way a block game does it. Hold the mouse button down on an empty
 * spot of any page: a pickaxe swings by the pointer, the block of page under
 * it gets an outline, and cracks spread across it in ten steps while bits of
 * it chip off. When it breaks it bursts into a shower of little pieces of
 * itself, and drops a small copy of the block that spins slowly and bobs in
 * the air; after half a second, bring the pointer close and it jumps to you
 * with a pop. The hole fills back in after a few seconds. Keep holding and
 * drag to dig the next block.
 *
 * On the 404 page the screen itself cracks: a hit lands next to the message,
 * cracks spread across the glass in slow steps and the page jolts with each
 * one. Then the screen breaks apart block by block, and the home page is
 * underneath.
 *
 * Everything is drawn here, nothing is taken from any game. Off with the
 * Animations switch or reduced motion. Holding to mine needs a mouse;
 * pressing on text still selects it.
 */
(function () {
  "use strict";

  var HOLD = 0.16;        // a press this long starts mining (a click doesn't)
  var BREAK = 1.25;       // seconds to break a block of page
  var CRACK_START = 0.6, CRACK_STEP = 0.32; // the 404's cracks: when they start, and each step after
  var SHATTER_AFTER = 0.9; // and how long the cracked screen holds before it breaks
  var STAGES = 10;        // the cracks spread in this many steps
  var HEAL = 7;           // seconds before a hole fills back in
  var PICKUP_DELAY = 0.5; // a dropped block can't be picked up straight away
  var MAX_HOLES = 48;
  var TX = 16;            // texels across one block
  var TAU = Math.PI * 2;
  var SKIP = "a, button, input, textarea, select, label, summary, video, iframe, dialog, [role='button'], [role='switch'], [contenteditable], [data-field], .cozy, .dog";

  var COL = {
    dark: {
      hole: ["#1A1E26", "#22272F", "#2A303A", "#343A45"], shadow: "#05060A", lip: "#4E5566", ore: ["#93A8FF", "#CBD5FF"],
      gone: "#020307",
      page: { core: "rgba(0,0,0,0.92)", chip: "rgba(0,0,0,0.55)", hi: "rgba(185,200,250,0.5)", face: "rgba(150,170,225,0.13)" },
      outline: "rgba(228,233,242,0.7)"
    },
    light: {
      hole: ["#5F6571", "#6C727E", "#79808C", "#878D99"], shadow: "#3A3F49", lip: "#C9CFDA", ore: ["#2747C9", "#6C86EE"],
      gone: "#1C212C",
      page: { core: "rgba(22,26,36,0.84)", chip: "rgba(22,26,36,0.4)", hi: "rgba(255,255,255,0.75)" },
      outline: "rgba(16,20,30,0.75)"
    }
  };

  function animOn() {
    try { return localStorage.getItem("gg-anim") !== "off"; } catch (e) { return true; }
  }
  function mq(q) { return !!(window.matchMedia && matchMedia(q).matches); }
  function motionOK() { return !mq("(prefers-reduced-motion: reduce)") && animOn(); }
  function dark() { return document.documentElement.getAttribute("data-theme") === "dark"; }
  function pal() { return dark() ? COL.dark : COL.light; }
  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }
  function rgbOf(str) {
    if (str.charAt(0) === "#") { var n = parseInt(str.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    var v = str.match(/[\d.]+/g).map(Number);
    return [v[0], v[1], v[2]];
  }
  function shade(str, f) { // darker below 1, lighter above
    var c = rgbOf(str);
    return "rgb(" + c.map(function (v) { return Math.max(0, Math.min(255, Math.round(v * f + (f > 1 ? (f - 1) * 18 : 0)))); }).join(",") + ")";
  }

  // a small seeded random, so each block always cracks and looks the same way
  function rnd(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(x, y) { return ((x * 73856093) ^ (y * 19349663)) >>> 0; }

  // ---------- textures (16 x 16 texels, enlarged with hard edges) ----------
  var tex = {};
  function texture(kind, v, P, key) {
    var k = kind + v + key;
    if (tex[k]) return tex[k];
    var c = document.createElement("canvas");
    c.width = c.height = TX;
    var g = c.getContext("2d"), R = rnd(9001 + v * 131), shades = P.hole, i;
    g.fillStyle = shades[1];
    g.fillRect(0, 0, TX, TX);
    // rough stone: little slabs of lighter and darker grey, wider than tall
    for (i = 0; i < 26; i++) {
      var w = 2 + ((R() * 3) | 0), h = 1 + (R() < 0.35 ? 1 : 0), r = R();
      g.fillStyle = shades[r < 0.3 ? 0 : r < 0.75 ? 2 : 3];
      g.fillRect((R() * TX) | 0, (R() * TX) | 0, w, h);
    }
    for (i = 0; i < 14; i++) { // and specks
      g.fillStyle = shades[R() < 0.5 ? 0 : 3];
      g.fillRect((R() * TX) | 0, (R() * TX) | 0, 1, 1);
    }
    { // a pit: shadow under the top and left lips, a bit of light at the far side
      g.globalAlpha = 0.75; g.fillStyle = P.shadow;
      g.fillRect(0, 0, TX, 2); g.fillRect(0, 0, 2, TX);
      g.globalAlpha = 0.4; g.fillRect(0, 2, TX, 1); g.fillRect(2, 0, 1, TX);
      g.globalAlpha = 0.8; g.fillStyle = P.lip; g.fillRect(1, TX - 1, TX - 1, 1); g.fillRect(TX - 1, 1, 1, TX - 1);
      g.globalAlpha = 1;
      if (R() < 0.22) { // now and then, a vein of ore in the site's colour
        var ox = 4 + ((R() * 8) | 0), oy = 5 + ((R() * 7) | 0);
        for (i = 0; i < 6; i++) {
          g.fillStyle = P.ore[i % 3 === 0 ? 1 : 0];
          g.fillRect(ox + ((R() * 3) | 0) - 1, oy + ((R() * 3) | 0) - 1, 1, 1);
        }
      }
    }
    tex[k] = c;
    return c;
  }

  // ---------- the cracks of one block ----------
  // Like a block game's breaking overlay: a 16 x 16 mosaic that starts as a
  // small split in the middle and, over ten steps, spreads out in jagged,
  // branching cracks with rough edges until it covers the block. Each texel
  // gets the step it appears at and a tone: 2 the crack, 1 its rough edge.
  var crackCache = {};
  function crackMap(seed) {
    if (crackCache[seed]) return crackCache[seed];
    var R = rnd(seed), N = TX * TX, S = new Uint8Array(N), T = new Uint8Array(N), i, j;
    function set(x, y, st, tone) {
      if (x < 0 || y < 0 || x >= TX || y >= TX) return false;
      var k = y * TX + x;
      if (!S[k]) { S[k] = st; T[k] = tone; }
      else if (tone === 2 && T[k] !== 2) T[k] = 2;
      return true;
    }
    var cx = 6 + ((R() * 4) | 0), cy = 6 + ((R() * 4) | 0), tips = [], n = 3 + ((R() * 2) | 0);
    set(cx, cy, 1, 2); set(cx + 1, cy, 1, 1); set(cx, cy + 1, 1, 1);
    for (i = 0; i < n; i++) tips.push({ x: cx, y: cy, a: i / n * TAU + R() * 0.9 });
    for (var st = 1; st <= STAGES; st++) {
      var grow = st < 3 ? 1 : 2, born = [];
      tips.forEach(function (t) {
        if (t.dead) return;
        for (var k = 0; k < grow; k++) {
          t.a += (R() - 0.5) * 0.9;
          var dx = Math.round(Math.cos(t.a)), dy = Math.round(Math.sin(t.a));
          if (R() < 0.35) { if (R() < 0.5) dx = 0; else dy = 0; } // square steps keep it jagged
          if (!dx && !dy) dx = Math.cos(t.a) > 0 ? 1 : -1;
          t.x += dx; t.y += dy;
          if (!set(t.x, t.y, st, 2)) { t.dead = true; return; }
          if (R() < 0.5) set(t.x + (dy ? (R() < 0.5 ? 1 : -1) : 0), t.y + (dx ? (R() < 0.5 ? 1 : -1) : 0), st, 1); // rough edges
        }
        if (st < 9 && R() < 0.26) born.push({ x: t.x, y: t.y, a: t.a + (R() < 0.5 ? 1 : -1) * (0.8 + R() * 0.8) });
      });
      tips = tips.concat(born);
      if (st >= 4) { // the older cracks crumble wider
        for (j = 0; j < N; j++) {
          if (S[j] && S[j] < st && T[j] === 2 && R() < 0.06 * st / STAGES) set(j % TX + (R() < 0.5 ? 1 : -1), ((j / TX) | 0) + (R() < 0.5 ? 1 : -1), st, 1);
        }
      }
      if (st >= 7) set((R() * TX) | 0, (R() * TX) | 0, st, 1); // and grit
    }
    return (crackCache[seed] = { S: S, T: T });
  }
  var crackImgs = {}, crackCount = 0;
  function crackImage(seed, stage, cols, key) {
    var k = seed + ":" + stage + key;
    if (crackImgs[k]) return crackImgs[k];
    if (crackCount > 3000) { crackImgs = {}; crackCount = 0; }
    var m = crackMap(seed), c = document.createElement("canvas");
    c.width = c.height = TX;
    var g = c.getContext("2d"), x, y, j;
    function on(j) { return m.S[j] && m.S[j] <= stage; }
    if (cols.face) { g.fillStyle = cols.face; g.fillRect(0, 0, TX, TX); } // (on a dark page the block catches a little light, so the cracks show)
    for (y = 0; y < TX; y++) for (x = 0; x < TX; x++) { // light catching the lower edge of the cracks (and the right one, on a dark page)
      j = y * TX + x;
      if (!on(j) || m.T[j] !== 2) continue;
      g.fillStyle = cols.hi;
      if (y + 1 < TX && !on(j + TX) && (cols.face || (x * 7 + y * 3) % 3)) g.fillRect(x, y + 1, 1, 1);
      if (cols.face && x + 1 < TX && !on(j + 1)) g.fillRect(x + 1, y, 1, 1);
    }
    for (y = 0; y < TX; y++) for (x = 0; x < TX; x++) {
      j = y * TX + x;
      if (!on(j)) continue;
      g.clearRect(x, y, 1, 1);
      g.fillStyle = m.T[j] === 2 ? cols.core : cols.chip;
      g.fillRect(x, y, 1, 1);
    }
    crackImgs[k] = c; crackCount++;
    return c;
  }

  // ---------- the pickaxe that swings while you dig ----------
  // 16 x 16, held at the bottom left; drawn here, outlined automatically
  var pickImg = null;
  function pickaxe() {
    if (pickImg) return pickImg;
    var grid = [], x, y, i;
    for (i = 0; i < 256; i++) grid.push(null);
    function put(x, y, col) { if (x >= 0 && y >= 0 && x < 16 && y < 16) grid[y * 16 + x] = col; }
    for (i = 0; i <= 9; i++) { put(2 + i, 13 - i, i % 3 === 1 ? "#A06A38" : "#8A5A2E"); put(2 + i, 14 - i, "#6A4220"); } // the handle
    [[6, 2], [7, 1], [8, 1], [9, 1], [10, 2], [11, 2], [12, 3], [13, 4], [13, 5], [14, 6], [14, 7], [14, 8]].forEach(function (p, k) { put(p[0], p[1], k < 2 || k > 9 ? "#A9B4C8" : "#E3E8F1"); }); // the head
    [[8, 2], [9, 2], [10, 3], [11, 3], [12, 4], [12, 5], [13, 6], [13, 7]].forEach(function (p) { put(p[0], p[1], "#B9C4D6"); });
    var c = document.createElement("canvas");
    c.width = c.height = 16;
    var g = c.getContext("2d");
    for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) { // a dark outline round it
      if (grid[y * 16 + x]) continue;
      var near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { var a = x + d[0], b = y + d[1]; return a >= 0 && b >= 0 && a < 16 && b < 16 && grid[b * 16 + a]; });
      if (near) { g.fillStyle = "#1E1A22"; g.fillRect(x, y, 1, 1); }
    }
    for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) if (grid[y * 16 + x]) { g.fillStyle = grid[y * 16 + x]; g.fillRect(x, y, 1, 1); }
    return (pickImg = c);
  }

  // ---------- the 404's cracked screen ----------
  // One big crack map over the whole screen, in chunky texels. Each texel gets
  // the moment (0..1) it splits: jagged trunks run from the hit out to the
  // edges, with branches, chips and a broken ring around the hit. A few chips
  // of glass fall out at the very end (kept off the message).
  function screenMap(cols, rows, hx, hy, keep, seed) {
    var R = rnd(seed), N = cols * rows, T = new Float32Array(N), K = new Uint8Array(N), i;
    for (i = 0; i < N; i++) T[i] = 9;
    var reach = 1.05 * Math.max(Math.hypot(hx, hy), Math.hypot(cols - hx, hy), Math.hypot(hx, rows - hy), Math.hypot(cols - hx, rows - hy));
    function mark(x, y, t, k) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return;
      var j = y * cols + x;
      t = Math.min(1, t);
      if (t < T[j]) T[j] = t;
      if (k === 1 || !K[j]) K[j] = k;
    }
    function inKeep(x, y) { return keepsHave(keep, x, y); }
    function walk(x, y, a, d, depth, len) {
      var aim = a;
      for (var n = 0; n < len; n++) {
        a += (R() - 0.5) * 0.6 + (aim - a) * 0.06; // wobbles, but keeps heading out
        if (d > reach * 1.25) return;
        var dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a));
        if (R() < 0.3) { if (R() < 0.5) dx = 0; else dy = 0; } // square steps keep it jagged
        if (!dx && !dy) dx = Math.cos(a) > 0 ? 1 : -1;
        x += dx; y += dy;
        if (x < 0 || y < 0 || x >= cols || y >= rows) return;
        d += 1;
        var t = d / reach;
        mark(x, y, t, 1);
        var clear = !inKeep(x, y); // over the message: thinner, so it stays readable
        if (clear && d < 16 && R() < 0.6) mark(x + (dy ? 1 : 0), y + (dx ? 1 : 0), t, 1); // wider near the hit
        if (clear && R() < 0.16) mark(x + (R() < 0.5 ? 1 : -1), y + (R() < 0.5 ? 1 : -1), t + 0.02, 2);
        if (depth < 3 && n > 4 && R() < (depth ? 0.03 : 0.045) * (clear ? 1 : 0.4)) walk(x, y, a + (R() < 0.5 ? 1 : -1) * (0.6 + R() * 0.8), d, depth + 1, ((len - n) * (0.3 + R() * 0.35)) | 0);
      }
    }
    for (var oy = -2; oy <= 2; oy++) for (var ox = -2; ox <= 2; ox++) if (ox * ox + oy * oy <= 5 && R() < 0.75) mark(hx + ox, hy + oy, 0, R() < 0.6 ? 1 : 2); // crushed at the hit
    var trunks = 7 + ((R() * 3) | 0);
    for (i = 0; i < trunks; i++) walk(hx, hy, i / trunks * TAU + (R() - 0.5) * 0.6, 0, 0, (reach * 1.3) | 0);
    for (i = 0; i < 3; i++) { // pieces of a ring around the hit
      var r = 6 + R() * 6, a0 = R() * TAU, span = 0.8 + R() * 1.4;
      for (var a = a0; a < a0 + span; a += 0.6 / r) mark(Math.round(hx + Math.cos(a) * r), Math.round(hy + Math.sin(a) * r * 0.9), r / reach + 0.03, 1);
    }
    // chips of glass that fall out at the end, where the cracks are, never on the message
    var chips = [], cand = [];
    for (i = 0; i < N; i++) {
      if (K[i] !== 1 || T[i] < 0.25 || T[i] > 0.95) continue;
      var cx = i % cols, cy = (i / cols) | 0;
      if (inKeep(cx, cy)) continue;
      cand.push(i);
    }
    for (var c = 0; c < 6 && cand.length; c++) {
      var at = cand[(R() * cand.length) | 0], px = at % cols, py = (at / cols) | 0, rad = 1.6 + R() * 1.8;
      chips.push({ x: px, y: py, r: rad });
      for (var yy = -4; yy <= 4; yy++) for (var xx = -4; xx <= 4; xx++) {
        var qx = px + xx, qy = py + yy;
        if (qx < 0 || qy < 0 || qx >= cols || qy >= rows) continue;
        if (inKeep(qx, qy)) continue;
        if (Math.hypot(xx, yy * 1.15) <= rad + R() * 0.8) { var q = qy * cols + qx; K[q] = 3; T[q] = 1; }
      }
    }
    return { T: T, K: K, chips: chips };
  }
  // areas to keep readable (the message, the footer): cracks there are faint
  function keepsHave(keeps, x, y) {
    for (var i = 0; i < keeps.length; i++) { var k = keeps[i]; if (x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1) return true; }
    return false;
  }
  function keepFade(keeps, x, y) { // 0.3 inside, back to full strength a few texels out
    var f = 1;
    for (var i = 0; i < keeps.length; i++) {
      var k = keeps[i], d = Math.max(k.x0 - x, x - k.x1, k.y0 - y, y - k.y1, 0);
      f = Math.min(f, d >= 5 ? 1 : 0.3 + 0.7 * (d / 5));
    }
    return f;
  }
  function rgba(str) {
    if (str.charAt(0) === "#") { var n = parseInt(str.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255, 255]; }
    var v = str.match(/[\d.]+/g).map(Number);
    return [v[0], v[1], v[2], Math.round((v[3] == null ? 1 : v[3]) * 255)];
  }
  function screenImage(sc, stage, P) {
    var key = stage + (dark() ? "d" : "l");
    if (sc.imgs[key]) return sc.imgs[key];
    var c = document.createElement("canvas");
    c.width = sc.cols; c.height = sc.rows;
    var g = c.getContext("2d"), img = g.createImageData(sc.cols, sc.rows), d = img.data, m = sc.m, cols = sc.cols, N = cols * sc.rows;
    var core = rgba(P.page.core), chip = rgba(P.page.chip), hi = rgba(P.page.hi), gone = rgba(P.gone), lim = stage / STAGES + 0.001, j;
    function put(j, col) { d[j * 4] = col[0]; d[j * 4 + 1] = col[1]; d[j * 4 + 2] = col[2]; d[j * 4 + 3] = col[3] * keepFade(sc.keeps, j % cols, (j / cols) | 0); }
    function shown(j) { return j >= 0 && j < N && m.K[j] && m.T[j] <= lim; }
    for (j = 0; j < N; j++) { // light on the lower edge of each split, and on the far lip of each hole
      if (!shown(j) || m.K[j] === 2) continue;
      if (!shown(j + cols)) put(j + cols, hi);
      if (m.K[j] === 3 && (j % cols) < cols - 1 && !shown(j + 1)) put(j + 1, hi);
    }
    for (j = 0; j < N; j++) if (shown(j)) put(j, m.K[j] === 3 ? gone : m.K[j] === 1 ? core : chip);
    g.putImageData(img, 0, 0);
    sc.imgs[key] = c;
    return c;
  }

  // ---------- the 404 screen breaking apart into the home page ----------
  // The old page (cracks and all) stays as a still picture; blocks of it pop
  // out from the hit outward, each in a puff of pieces, and the home page
  // shows through the holes. Lives outside the page's own lifecycle, since
  // the page changes in the middle of it.
  function shatter(o) {
    var html = document.documentElement, W = innerWidth, H = innerHeight, B = W < 600 ? 48 : 64;
    var blocks = [], far = 1, x, y;
    for (y = o.top; y < H; y += B) for (x = 0; x < W; x += B) {
      var d = Math.hypot(x + B / 2 - o.hit.x, y + B / 2 - o.hit.y);
      far = Math.max(far, d);
      blocks.push({ x: x, y: y, d: d, popped: false });
    }
    var POP = 0.12, END = 0;
    blocks.forEach(function (b) { b.t = 0.12 + (b.d / far) * 1.05 + Math.random() * 0.18; END = Math.max(END, b.t + POP); });

    var cv = document.createElement("canvas"), ctx = cv.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.className = "shatter-fx";
    cv.setAttribute("aria-hidden", "true");
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    document.body.appendChild(cv);

    var vt = null, clip = null, parts = [], t0 = 0, last = 0, done = false, raf = 0;
    function cleanup() {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      cv.remove();
      html.classList.remove("is-shattering");
    }
    // The home page sits on top, showing only through the holes, which open
    // from each block's middle as it pops (the header is the same on both).
    function pathAt(T) {
      var p = "";
      blocks.forEach(function (b) {
        var k = T < b.t ? 0 : Math.min(1, (T - b.t) / POP), s = B * k;
        p += "M" + (b.x + (B - s) / 2).toFixed(1) + " " + (b.y + (B - s) / 2).toFixed(1) + "h" + s.toFixed(1) + "v" + s.toFixed(1) + "h" + (-s).toFixed(1) + "z";
      });
      return "path('" + p + "')";
    }
    function step(now) {
      if (done) return;
      if (!t0) t0 = last = now;
      var T = (now - t0) / 1000, dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (clip) clip.currentTime = Math.min(T, END) * 1000;
      blocks.forEach(function (b) {
        if (b.popped || T < b.t) return;
        b.popped = true;
        sfx("crumble", { gain: 0.5 });
        for (var i = 0; i < 9; i++) {
          var px = b.x + Math.random() * B, py = b.y + Math.random() * B;
          parts.push({ x: px, y: py, vx: (px - (b.x + B / 2)) * 3 + (Math.random() - 0.5) * 60, vy: (py - (b.y + B / 2)) * 2 - 80 - Math.random() * 120,
            col: o.cols[(Math.random() * o.cols.length) | 0], sz: B / 16 * (1.5 + Math.random() * 1.5), life: 0.5 + Math.random() * 0.5 });
        }
      });
      ctx.clearRect(0, 0, W, H);
      for (var i = parts.length - 1; i >= 0; i--) {
        var q = parts[i];
        q.life -= dt;
        if (q.life <= 0) { parts.splice(i, 1); continue; }
        q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        ctx.globalAlpha = Math.min(1, q.life * 3);
        ctx.fillStyle = q.col;
        ctx.fillRect(Math.round(q.x), Math.round(q.y), q.sz, q.sz);
      }
      ctx.globalAlpha = 1;
      if (T >= END && clip) { try { clip.finish(); } catch (e) {} clip = null; }
      if (T >= END && !parts.length) { if (!vt) cleanup(); return; }
      raf = requestAnimationFrame(step);
    }
    function go() { return window.ggPages ? window.ggPages.go(o.home) : (location.href = o.home); }

    sfx("shatter");
    if (document.startViewTransition && window.ggPages) {
      html.classList.add("is-shattering");
      try { vt = document.startViewTransition(go); } catch (e) { vt = null; }
    }
    if (vt) {
      vt.ready.then(function () {
        try {
          var frames = [];
          for (var i = 0; i <= 40; i++) frames.push({ offset: i / 40, clipPath: pathAt(END * i / 40) });
          clip = html.animate(frames, { duration: END * 1000, easing: "linear", fill: "both", pseudoElement: "::view-transition-new(root)" });
          clip.pause();
          clip.currentTime = 0;
        } catch (e) { clip = null; }
        raf = requestAnimationFrame(step);
      }, cleanup);
      vt.finished.then(function () { setTimeout(cleanup, 900); }, cleanup); // (the last pieces finish falling first)
    } else {
      html.classList.remove("is-shattering");
      go();
      raf = requestAnimationFrame(step);
    }
    setTimeout(cleanup, (END + 3) * 1000);
  }

  // ---------- one page's worth of mining ----------
  function start() {
    if (!motionOK()) return null;
    var hold = mq("(pointer: fine)");
    var screenEl = document.querySelector("[data-screen-crack]");
    var tip = document.querySelector("[data-mine-tip]");
    if (tip && hold) tip.hidden = false;
    if (!hold && !screenEl) return null;

    var cv = document.createElement("canvas"), ctx = cv.getContext("2d"), dpr = 1, W = 0, H = 0;
    cv.className = "mine-fx";
    cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    }
    size();

    var offs = [], raf = 0, last = 0;
    function on(t, type, fn, opt) { t.addEventListener(type, fn, opt); offs.push(function () { t.removeEventListener(type, fn, opt); }); }

    var CELL = innerWidth < 600 ? 32 : 48;
    var holes = [], bits = [], items = [];
    var press = null, target = null, mouse = null, screen = null, swing = 0;

    // ---------- where things are ----------
    function sx() { return window.scrollX || window.pageXOffset || 0; }
    function sy() { return window.scrollY || window.pageYOffset || 0; }
    function headerBottom() { var h = document.querySelector(".site-header"); return h ? h.getBoundingClientRect().bottom : 0; }
    function holeAt(gx, gy) { for (var i = 0; i < holes.length; i++) if (holes[i].gx === gx && holes[i].gy === gy) return holes[i]; return null; }
    function onText(x, y) {
      var r = null;
      if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
      else if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); }
      }
      if (!r || !r.startContainer || r.startContainer.nodeType !== 3) return false;
      var whole = document.createRange();
      whole.selectNodeContents(r.startContainer);
      var rects = whole.getClientRects();
      for (var i = 0; i < rects.length; i++) {
        var q = rects[i];
        if (x >= q.left - 2 && x <= q.right + 2 && y >= q.top - 2 && y <= q.bottom + 2) return true;
      }
      return false;
    }
    function blocked() {
      var html = document.documentElement;
      return html.classList.contains("menu-open") || window.ggWarping || (window.ggShuriken && window.ggShuriken.busy());
    }

    // ---------- what a block of page is made of ----------
    var pageCols = {};
    function pageColours() { // the page's own colours (looked up once per theme)
      var k = dark() ? "d" : "l";
      if (!pageCols[k]) {
        var cs = getComputedStyle(document.documentElement);
        pageCols[k] = { paper: cs.getPropertyValue("--paper").trim() || "#888888", ink: cs.getPropertyValue("--ink").trim() || "#444444" };
      }
      return pageCols[k];
    }
    // the pieces a block breaks into: shades of the page (so they show up on
    // it), with ink in them if the block had writing on it
    function pieceColours(t) {
      var pc = pageColours(), d = dark();
      var cols = d ? [shade(pc.paper, 1.7), shade(pc.paper, 2.3), shade(pc.paper, 1.35)] : [shade(pc.paper, 0.86), shade(pc.paper, 0.76), shade(pc.paper, 0.93)];
      if (t.text) cols.push(pc.ink, pc.ink);
      return cols;
    }
    function hasText(x, y, C) { // client coordinates of the block
      for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) if (onText(x + C * (0.2 + i * 0.3), y + C * (0.2 + j * 0.3))) return true;
      return false;
    }

    // ---------- pieces ----------
    function bit(x, y, vx, vy, col, sz, life, floor) { bits.push({ x: x, y: y, vx: vx, vy: vy, col: col, sz: sz, life: life, max: life, floor: floor }); }

    // ---------- breaking ----------
    function breakBlock(t) {
      var x = t.x + t.C / 2, y = t.y + t.C / 2, cols = pieceColours(t), q = t.C / TX;
      holes.push({ gx: t.gx, gy: t.gy, x: t.x, y: t.y, C: t.C, age: 0, v: hash(t.gx, t.gy) % 6 });
      if (holes.length > MAX_HOLES) holes[0].age = Math.max(holes[0].age, HEAL);
      for (var i = 0; i < 8; i++) for (var j = 0; j < 8; j++) { // 64 little pieces of it, flung out from where they were
        var px = t.x + (i + 0.5) * t.C / 8, py = t.y + (j + 0.5) * t.C / 8;
        bit(px, py, (px - x) * 4 + (Math.random() - 0.5) * 50, (py - y) * 3 - 90 - Math.random() * 110, cols[(Math.random() * cols.length) | 0],
            q * (1.5 + Math.random() * 1.5), 0.5 + Math.random() * 0.7, t.y + t.C + Math.random() * t.C * 0.6);
      }
      items.push({ x: x, y: y, vx: (Math.random() - 0.5) * 80, vy: -150, age: 0, floor: t.y + t.C * 0.62, spin: Math.random() * TAU, text: t.text, got: null });
      sfx("crumble");
    }

    // ---------- the pointer ----------
    on(document, "pointerdown", function (e) {
      if (!hold || e.button !== 0 || e.pointerType !== "mouse" || blocked()) return;
      var x = e.clientX, y = e.clientY;
      if (x >= document.documentElement.clientWidth) return; // the scrollbar
      if (e.target.closest && e.target.closest(SKIP)) return;
      if (y < headerBottom() || onText(x, y)) return; // pressing on text still selects it
      press = { x: x, y: y, t: performance.now(), started: false };
      mouse = { x: x, y: y };
      kick();
    });
    on(window, "pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      mouse = { x: e.clientX, y: e.clientY };
      if (press && !press.started && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) press = null; // a drag: let it select
      if (items.length) kick();
    }, { passive: true });
    function release() {
      press = null; target = null;
      document.documentElement.classList.remove("is-mining");
    }
    on(window, "pointerup", release);
    on(window, "pointercancel", release);
    on(window, "blur", release);
    on(document, "selectstart", function (e) { if (press && press.started) e.preventDefault(); });
    on(document, "contextmenu", function (e) { if (press && press.started) e.preventDefault(); });
    on(window, "resize", function () {
      size();
      if (screen) { var was = screen; buildScreen(); screen.t = was.t; screen.stage = was.stage; screen.done = was.done; screen.doneAt = was.doneAt; kick(); }
    });
    on(window, "scroll", kick, { passive: true });

    // ---------- the 404: the screen cracks, then breaks into the home page ----------
    var main = document.getElementById("main");
    var homeLink = document.querySelector(".wordmark"), home = homeLink ? homeLink.href : "/";
    function buildScreen() {
      var TS = innerWidth < 600 ? 5 : 6, top = headerBottom();
      var cols = Math.ceil(innerWidth / TS), rows = Math.ceil((innerHeight - top) / TS) + 1;
      var box = screenEl.getBoundingClientRect(), wide = Math.min(box.width, 820);
      var side = box.left + wide + 140 < innerWidth; // the hit lands beside the message if there's room, otherwise under it
      var hx = Math.round((side ? Math.min(innerWidth - 80, box.left + wide + 90) : innerWidth * 0.6) / TS);
      var hy = Math.round((side ? box.top + box.height * 0.45 : Math.min(innerHeight - 90, box.bottom + 70)) - top) / TS;
      hx = Math.max(6, Math.min(cols - 7, hx)); hy = Math.max(6, Math.min(rows - 7, Math.round(hy)));
      function area(r, pad, w) { return { x0: Math.floor((r.left - pad) / TS), y0: Math.floor((r.top - pad - top) / TS), x1: Math.ceil((r.left + (w || r.width) + pad) / TS), y1: Math.ceil((r.bottom + pad - top) / TS) }; }
      var keeps = [], foot = document.querySelector(".site-footer");
      Array.prototype.forEach.call(screenEl.children, function (el) { // each line of the message, as tight as its text
        if (el.hidden || el.tagName === "SCRIPT") return;
        var r = document.createRange(); r.selectNodeContents(el);
        var b = r.getBoundingClientRect();
        if (b.width) keeps.push(area(b, 8));
      });
      if (!keeps.length) keeps.push(area(box, 10, wide));
      if (foot) keeps.push(area(foot.getBoundingClientRect(), 4));
      var m = screenMap(cols, rows, hx, hy, keeps, 404 + cols * 7 + rows);
      var byStage = [];
      for (var k = 0; k <= STAGES; k++) byStage.push([]);
      for (var j = 0; j < m.T.length; j++) if (m.K[j] === 1) byStage[Math.min(STAGES, Math.ceil(m.T[j] * STAGES))].push(j);
      screen = { TS: TS, top: top, cols: cols, rows: rows, m: m, keeps: keeps, byStage: byStage, imgs: {}, t: 0, stage: 0, done: false, doneAt: 0, hit: { x: hx * TS, y: top + hy * TS } };
    }
    function jolt(n) { // the page jumps a little with each crack, more as it goes
      if (!main) return;
      main.style.setProperty("--hit", (1 + n * 0.3).toFixed(1));
      main.classList.remove("is-hit");
      void main.offsetWidth;
      main.classList.add("is-hit");
    }
    function screenStep(n) {
      var sc = screen, P = pal(), list = sc.byStage[n] || [], pc = pageColours();
      for (var i = 0; i < 3 && list.length; i++) { // grit off the new cracks
        var j = list[(Math.random() * list.length) | 0];
        bit((j % sc.cols) * sc.TS + sx(), sc.top + ((j / sc.cols) | 0) * sc.TS + sy(), (Math.random() - 0.5) * 80, -30 - Math.random() * 60, pc.ink, sc.TS * 0.6, 0.4);
      }
      jolt(n);
      if (n < STAGES) { sfx("split", { gain: 0.6 + n * 0.06 }); return; }
      sc.done = true;
      sc.doneAt = sc.t;
      sfx("crumble");
      sc.m.chips.forEach(function (c) { // the loose chips fall out
        var x = c.x * sc.TS + sx(), y = sc.top + c.y * sc.TS + sy();
        for (var b = 0; b < 7; b++) bit(x + (Math.random() - 0.5) * c.r * sc.TS * 2, y + (Math.random() - 0.5) * c.r * sc.TS * 2, (Math.random() - 0.5) * 120, -60 - Math.random() * 120,
          b % 3 ? pc.paper : P.page.chip, sc.TS * (1 + ((Math.random() * 2) | 0)), 0.8 + Math.random() * 0.4);
      });
    }
    function breakScreen() {
      screen.broken = true;
      var pc = pageColours(), d = dark();
      shatter({ top: screen.top, hit: screen.hit, home: home,
        cols: [pc.paper, pc.paper, d ? shade(pc.paper, 1.7) : shade(pc.paper, 0.85), pc.ink, d ? "#000000" : "#1C212C"] });
    }
    if (screenEl) {
      buildScreen();
      if (window.ggPages) window.ggPages.load(home).catch(function () {}); // so the home page is ready to show
    }

    // ---------- each frame ----------
    function update(dt, real) {
      var now = performance.now();
      if (press && !press.started && now - press.t > HOLD * 1000) {
        press.started = true;
        document.documentElement.classList.add("is-mining");
        try { window.getSelection().removeAllRanges(); } catch (e) {}
      }
      // the block being mined
      if (press && press.started && mouse && !blocked()) {
        swing += dt;
        var px = mouse.x + sx(), py = mouse.y + sy(), t = null;
        if (mouse.y > headerBottom()) {
          var gx = Math.floor(px / CELL), gy = Math.floor(py / CELL);
          if (!holeAt(gx, gy)) t = { key: gx + "," + gy, gx: gx, gy: gy, x: gx * CELL, y: gy * CELL, C: CELL, seed: hash(gx, gy) };
        }
        if (!t) target = null;
        else {
          if (!target || target.key !== t.key) {
            target = t; target.prog = 0; target.stage = 0; target.hit = 0;
            target.text = hasText(t.x - sx(), t.y - sy(), CELL);
          }
          target.prog += dt / BREAK;
          var stage = Math.floor(target.prog * STAGES);
          if (stage > target.stage) target.stage = stage;
          target.hit -= dt;
          if (target.hit <= 0) { // each swing: a knock and a piece chipping off the face
            target.hit = 0.2;
            sfx("dig");
            var cols = pieceColours(target), ex = target.x + Math.random() * target.C, ey = target.y + Math.random() * target.C;
            bit(ex, ey, (ex - target.x - target.C / 2) * 2 + (Math.random() - 0.5) * 40, -70 - Math.random() * 70, cols[(Math.random() * cols.length) | 0],
                target.C / TX * 2, 0.5, target.y + target.C + 10);
          }
          if (target.prog >= 1) { breakBlock(target); target = null; }
        }
      } else { target = null; swing = 0; }

      // the 404's screen cracking, one step at a time (by the clock), then breaking
      if (screen && !screen.broken) {
        screen.t += real;
        if (!screen.done) {
          var n = Math.max(0, Math.min(STAGES, Math.floor((screen.t - CRACK_START) / CRACK_STEP) + 1));
          while (screen.stage < n) { screen.stage++; screenStep(screen.stage); }
        } else if (screen.t - screen.doneAt > SHATTER_AFTER && !press && !blocked()) breakScreen();
      }

      // holes fill back in
      for (var h = holes.length - 1; h >= 0; h--) {
        holes[h].age += dt;
        if (holes[h].age > HEAL + 0.25) holes.splice(h, 1);
      }
      // pieces fall, land, and are gone
      for (var b = bits.length - 1; b >= 0; b--) {
        var q = bits[b];
        q.life -= dt;
        if (q.life <= 0) { bits.splice(b, 1); continue; }
        q.vy += 1100 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.floor && q.y > q.floor) { q.y = q.floor; q.vy = 0; q.vx *= 0.8; }
      }
      // dropped blocks: pop up, land, spin slowly and bob; picked up when you come close
      for (var k = items.length - 1; k >= 0; k--) {
        var it = items[k];
        it.age += dt;
        it.spin += 1.0 * dt; // about a turn every six seconds
        if (it.got) {
          it.got += dt;
          var aim = mouse ? { x: mouse.x + sx(), y: mouse.y + sy() } : { x: it.x, y: it.y };
          var f = Math.min(1, it.got / 0.15);
          it.x += (aim.x - it.x) * f; it.y += (aim.y - it.y) * f;
          if (f >= 1) { items.splice(k, 1); sfx("collect"); }
          continue;
        }
        it.vy += 900 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= 0.96;
        if (it.y > it.floor) { it.y = it.floor; it.vy = it.vy > 120 ? -it.vy * 0.3 : 0; }
        var near = mouse && Math.hypot(mouse.x + sx() - it.x, mouse.y + sy() - it.y) < CELL * 1.4;
        if (it.age > PICKUP_DELAY && near) it.got = 0.0001;
        else if (it.age > 12) items.splice(k, 1);
      }
    }

    function drawHole(hl, P, key, ox, oy) {
      var k = hl.age > HEAL ? 1 - (hl.age - HEAL) / 0.25 : Math.min(1, hl.age / 0.06); // fills back in from the edges
      if (k <= 0) return;
      var C = hl.C, s = C * k;
      ctx.drawImage(texture("hole", hl.v, P, key), hl.x - ox + (C - s) / 2, hl.y - oy + (C - s) / 2, s, s);
    }

    // a small block of page, turning about its upright axis
    function drawItem(it, x, y, s, P) {
      var pc = pageColours(), r = s * 0.62, h = s * 0.62, top = [], bot = [], k, a;
      for (k = 0; k < 4; k++) { a = it.spin + k * Math.PI / 2; top.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5 - h / 2]); }
      for (k = 0; k < 4; k++) bot.push([top[k][0], top[k][1] + h]);
      var d = dark(), face = d ? shade(pc.paper, 1.6) : pc.paper, edge = d ? "rgba(228,233,242,0.75)" : "rgba(16,20,30,0.7)";
      ctx.lineWidth = 1;
      ctx.strokeStyle = edge;
      for (k = 0; k < 4; k++) {
        var k2 = (k + 1) % 4, mid = it.spin + k * Math.PI / 2 + Math.PI / 4;
        if (Math.sin(mid) <= 0) continue; // only the sides facing you
        ctx.beginPath();
        ctx.moveTo(top[k][0], top[k][1]); ctx.lineTo(top[k2][0], top[k2][1]); ctx.lineTo(bot[k2][0], bot[k2][1]); ctx.lineTo(bot[k][0], bot[k][1]); ctx.closePath();
        ctx.fillStyle = shade(face, 0.7 + 0.2 * Math.cos(mid)); ctx.fill(); ctx.stroke();
        if (it.text) { // a line of writing on it
          ctx.strokeStyle = pc.ink; ctx.globalAlpha = 0.7;
          ctx.beginPath();
          ctx.moveTo(top[k][0] + (top[k2][0] - top[k][0]) * 0.2, top[k][1] + (top[k2][1] - top[k][1]) * 0.2 + h * 0.45);
          ctx.lineTo(top[k][0] + (top[k2][0] - top[k][0]) * 0.75, top[k][1] + (top[k2][1] - top[k][1]) * 0.75 + h * 0.45);
          ctx.stroke();
          ctx.globalAlpha = 1; ctx.strokeStyle = edge;
        }
      }
      ctx.beginPath();
      ctx.moveTo(top[0][0], top[0][1]); for (k = 1; k < 4; k++) ctx.lineTo(top[k][0], top[k][1]); ctx.closePath();
      ctx.fillStyle = shade(face, d ? 1.15 : 1.02); ctx.fill(); ctx.stroke();
    }

    function drawPick(x, y) {
      // a quick strike down, then back up, five times a second
      var ph = (swing % 0.2) / 0.2, a = ph < 0.35 ? -0.9 + (ph / 0.35) * 1.3 : 0.4 - ((ph - 0.35) / 0.65) * 1.3;
      ctx.save();
      ctx.translate(x - 6, y + 4);
      ctx.rotate(a);
      ctx.drawImage(pickaxe(), -4, -26, 30, 30);
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var P = pal(), key = dark() ? "d" : "l", ox = sx(), oy = sy();
      holes.forEach(function (hl) { drawHole(hl, P, key, ox, oy); });
      if (target) {
        var tx = target.x - ox, ty = target.y - oy;
        if (target.stage > 0) ctx.drawImage(crackImage(target.seed, target.stage, P.page, key), tx, ty, target.C, target.C);
        ctx.strokeStyle = P.outline; ctx.lineWidth = 2;
        ctx.strokeRect(tx + 1, ty + 1, target.C - 2, target.C - 2);
      }
      // the cracked screen, on the glass: it stays put when you scroll
      if (screen && screen.stage > 0) ctx.drawImage(screenImage(screen, screen.stage, P), 0, screen.top, screen.cols * screen.TS, screen.rows * screen.TS);
      bits.forEach(function (q) {
        ctx.globalAlpha = Math.min(1, q.life / q.max * 3);
        ctx.fillStyle = q.col;
        ctx.fillRect(Math.round(q.x - ox), Math.round(q.y - oy), q.sz, q.sz);
      });
      ctx.globalAlpha = 1;
      items.forEach(function (it) {
        var bob = it.got ? 0 : Math.sin(it.age * 2.6) * 2.5 - 3;
        drawItem(it, it.x - ox, it.y - oy + bob, CELL * 0.3, P);
      });
      if (press && press.started && mouse) drawPick(mouse.x, mouse.y);
    }

    function busy() { return press || target || holes.length || bits.length || items.length || (screen && !screen.broken); }
    function frame(now) {
      raf = 0;
      var real = Math.min(0.12, (now - last) / 1000 || 0.016), dt = Math.min(0.033, real);
      last = now;
      update(dt, real);
      draw();
      if (busy()) raf = requestAnimationFrame(frame); // (when it stops, the last picture stays: the cracked screen, or nothing)
    }
    function kick() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    if (screen) kick();
    on(document, "themechange", function () { kick(); });

    return function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      offs.splice(0).forEach(function (off) { off(); });
      cv.remove();
      document.documentElement.classList.remove("is-mining");
      if (main) main.classList.remove("is-hit");
    };
  }

  if (window.ggPages) window.ggPages.page(start);
  else start();
})();
