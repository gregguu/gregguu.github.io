/*
 * Mining. Hold the mouse button down on an empty spot of any page and the
 * page under it cracks like a block, a little more each moment, then breaks
 * into bits and drops a small cube that flies back to you. The hole fills back
 * in after a few seconds. Keep holding and drag to dig the next block.
 *
 * On the 404 page the screen itself cracks: a hit lands next to the message
 * and jagged cracks spread out across the glass in slow steps, the page jolts
 * with each one, and at the end a few chips of screen fall out.
 *
 * Cracks, blocks and textures are all drawn here. Pixel textures in detailed
 * graphics, flat shapes in simple. Off with the Animations switch or reduced
 * motion. Holding to mine needs a mouse; pressing on text still selects it.
 */
(function () {
  "use strict";

  var HOLD = 0.16;        // a press this long starts mining (a click doesn't)
  var BREAK = 1.25;       // seconds to break a block of page
  var CRACK_START = 0.6, CRACK_STEP = 0.32; // the 404's cracks: when they start, and each step after
  var STAGES = 10;        // the cracks spread in this many steps
  var HEAL = 7;           // seconds before a hole fills back in
  var MAX_HOLES = 48;
  var TX = 16;            // texels across one block
  var TAU = Math.PI * 2;
  var SKIP = "a, button, input, textarea, select, label, summary, video, iframe, dialog, [role='button'], [role='switch'], [contenteditable], [data-field]";

  var COL = {
    dark: {
      hole: ["#1A1E26", "#22272F", "#2A303A", "#343A45"], shadow: "#05060A", lip: "#4E5566", ore: ["#93A8FF", "#CBD5FF"],
      gone: "#020307",
      page: { core: "rgba(0,0,0,0.92)", chip: "rgba(0,0,0,0.5)", hi: "rgba(175,195,245,0.45)" },
      outline: "rgba(228,233,242,0.65)", hurt: "rgba(0,0,0,0.22)"
    },
    light: {
      hole: ["#5F6571", "#6C727E", "#79808C", "#878D99"], shadow: "#3A3F49", lip: "#C9CFDA", ore: ["#2747C9", "#6C86EE"],
      gone: "#1C212C",
      page: { core: "rgba(30,36,50,0.9)", chip: "rgba(30,36,50,0.42)", hi: "rgba(255,255,255,0.75)" },
      outline: "rgba(26,34,53,0.55)", hurt: "rgba(26,34,53,0.12)"
    }
  };

  function animOn() {
    try { return localStorage.getItem("gg-anim") !== "off"; } catch (e) { return true; }
  }
  function mq(q) { return !!(window.matchMedia && matchMedia(q).matches); }
  function motionOK() { return !mq("(prefers-reduced-motion: reduce)") && animOn(); }
  function dark() { return document.documentElement.getAttribute("data-theme") === "dark"; }
  function pal() { return dark() ? COL.dark : COL.light; }
  function pixel() { return !!(window.ggArt && window.ggArt.detailed && window.ggArt.detailed()); }
  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }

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

  // The cracks of one block, as a 16 x 16 map: each texel gets the moment
  // (0..1) it splits. A few jagged trunks run from near the middle out to the
  // edges, with branches off them and chipped bits along the way, so the first
  // steps are a small split in the middle and the last ones cover the block.
  var crackCache = {};
  function crackMap(seed) {
    if (crackCache[seed]) return crackCache[seed];
    var R = rnd(seed), T = [], K = [], i;
    for (i = 0; i < TX * TX; i++) { T.push(9); K.push(0); }
    function mark(x, y, t, kind) { // kind 1: the crack itself, 2: a chipped edge
      if (x < 0 || y < 0 || x >= TX || y >= TX) return;
      var j = y * TX + x;
      if (t < T[j]) T[j] = t;
      if (kind === 1 || !K[j]) K[j] = kind;
    }
    function walk(x, y, a, t0, len, depth) {
      for (var n = 1; n <= len; n++) {
        a += (R() - 0.5) * 0.8;
        var dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a));
        if (R() < 0.35) { if (R() < 0.5) dx = 0; else dy = 0; } // square steps, so it stays jagged
        if (!dx && !dy) dx = Math.cos(a) > 0 ? 1 : -1;
        x += dx; y += dy;
        if (x < 0 || y < 0 || x >= TX || y >= TX) return;
        var t = t0 + (n / len) * (0.92 - t0);
        mark(x, y, t, 1);
        if (depth === 0 && n < len * 0.55 && R() < 0.4) mark(x + (dy ? 1 : 0), y + (dx ? 1 : 0), t + 0.03, 1); // wider near the middle
        if (R() < 0.4) mark(x + (R() < 0.5 ? 1 : -1), y + (R() < 0.5 ? 1 : -1), t + 0.07, 2);
        if (depth < 2 && n > 1 && R() < 0.24) walk(x, y, a + (R() < 0.5 ? 1 : -1) * (0.9 + R() * 0.7), t, Math.max(3, ((len - n) * (0.5 + R() * 0.4)) | 0), depth + 1);
      }
    }
    var cx = 7 + ((R() * 2) | 0), cy = 7 + ((R() * 2) | 0), trunks = 3 + ((R() * 2) | 0);
    mark(cx, cy, 0, 1);
    for (i = 0; i < trunks; i++) walk(cx, cy, i / trunks * TAU + R() * 0.9, 0.04, 9 + ((R() * 4) | 0), 0);
    return (crackCache[seed] = { T: T, K: K });
  }
  // one step of the cracks, drawn once and kept
  var crackImgs = {}, crackCount = 0;
  function crackImage(seed, stage, cols, key) {
    var k = seed + ":" + stage + key;
    if (crackImgs[k]) return crackImgs[k];
    if (crackCount > 4000) { crackImgs = {}; crackCount = 0; }
    var m = crackMap(seed), c = document.createElement("canvas");
    c.width = c.height = TX;
    var g = c.getContext("2d"), lim = stage / STAGES + 0.001, x, y, j;
    for (y = 0; y < TX; y++) for (x = 0; x < TX; x++) { // light catching the lower edge of each split
      j = y * TX + x;
      if (m.K[j] === 1 && m.T[j] <= lim && y + 1 < TX && !(m.K[j + TX] && m.T[j + TX] <= lim)) { g.fillStyle = cols.hi; g.fillRect(x, y + 1, 1, 1); }
    }
    for (y = 0; y < TX; y++) for (x = 0; x < TX; x++) {
      j = y * TX + x;
      if (!m.K[j] || m.T[j] > lim) continue;
      g.clearRect(x, y, 1, 1);
      g.fillStyle = m.K[j] === 1 ? cols.core : cols.chip;
      g.fillRect(x, y, 1, 1);
    }
    crackImgs[k] = c; crackCount++;
    return c;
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
    var press = null, target = null, mouse = null, screen = null;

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

    // ---------- the bits ----------
    function bit(x, y, vx, vy, col, sz, life) { bits.push({ x: x, y: y, vx: vx, vy: vy, col: col, sz: sz, life: life, max: life }); }
    var pageCols = {};
    function pageColours() { // the page's own colours, for the bits of page that fly off (looked up once per theme)
      var k = dark() ? "d" : "l";
      if (!pageCols[k]) {
        var cs = getComputedStyle(document.documentElement);
        pageCols[k] = [cs.getPropertyValue("--paper").trim() || "#888", cs.getPropertyValue("--ink").trim() || "#444", cs.getPropertyValue("--rule").trim() || "#999"];
      }
      return pageCols[k];
    }
    function burst(x, y, C, cols, n) {
      var t = C / TX;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * TAU, sp = 60 + Math.random() * 200;
        bit(x + (Math.random() - 0.5) * C * 0.7, y + (Math.random() - 0.5) * C * 0.7,
            Math.cos(a) * sp, Math.sin(a) * sp - 140, cols[(Math.random() * cols.length) | 0], t * (1 + ((Math.random() * 2) | 0)), 0.45 + Math.random() * 0.35);
      }
    }

    // ---------- breaking ----------
    function breakBlock(t) {
      var P = pal(), x = t.x + t.C / 2, y = t.y + t.C / 2;
      holes.push({ gx: t.gx, gy: t.gy, x: t.x, y: t.y, C: t.C, age: 0, v: hash(t.gx, t.gy) % 6 });
      if (holes.length > MAX_HOLES) holes[0].age = Math.max(holes[0].age, HEAL);
      burst(x, y, t.C, pageColours().concat([P.hole[2]]), 16);
      items.push({ x: x, y: y, vx: (Math.random() - 0.5) * 120, vy: -220, age: 0, floor: t.y + t.C * 0.8 });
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
      if (screen) { var was = screen; buildScreen(); screen.t = was.t; screen.stage = was.stage; screen.done = was.done; kick(); }
    });
    on(window, "scroll", kick, { passive: true });

    // ---------- the 404: the screen cracks ----------
    var main = document.getElementById("main");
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
      screen = { TS: TS, top: top, cols: cols, rows: rows, m: m, keeps: keeps, byStage: byStage, imgs: {}, t: 0, stage: 0, done: false };
    }
    function jolt(n) { // the page jumps a little with each crack, more as it goes
      if (!main) return;
      main.style.setProperty("--hit", (1 + n * 0.3).toFixed(1));
      main.classList.remove("is-hit");
      void main.offsetWidth;
      main.classList.add("is-hit");
    }
    function screenStep(n) {
      var sc = screen, P = pal(), list = sc.byStage[n] || [], cols = pageColours();
      for (var i = 0; i < 3 && list.length; i++) { // grit off the new cracks
        var j = list[(Math.random() * list.length) | 0];
        bit((j % sc.cols) * sc.TS + sx(), sc.top + ((j / sc.cols) | 0) * sc.TS + sy(), (Math.random() - 0.5) * 80, -30 - Math.random() * 60, cols[1], sc.TS * 0.6, 0.4);
      }
      jolt(n);
      if (n < STAGES) { sfx("split", { gain: 0.6 + n * 0.06 }); return; }
      sc.done = true;
      sfx("crumble");
      sc.m.chips.forEach(function (c) { // the loose chips fall out
        var x = c.x * sc.TS + sx(), y = sc.top + c.y * sc.TS + sy();
        for (var b = 0; b < 7; b++) bit(x + (Math.random() - 0.5) * c.r * sc.TS * 2, y + (Math.random() - 0.5) * c.r * sc.TS * 2, (Math.random() - 0.5) * 120, -60 - Math.random() * 120,
          b % 3 ? cols[0] : P.page.chip, sc.TS * (1 + ((Math.random() * 2) | 0)), 0.8 + Math.random() * 0.4);
      });
    }
    if (screenEl) buildScreen();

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
        var px = mouse.x + sx(), py = mouse.y + sy(), t = null;
        if (mouse.y > headerBottom()) {
          var gx = Math.floor(px / CELL), gy = Math.floor(py / CELL);
          if (!holeAt(gx, gy)) t = { key: gx + "," + gy, gx: gx, gy: gy, x: gx * CELL, y: gy * CELL, C: CELL, seed: hash(gx, gy) };
        }
        if (!t) target = null;
        else {
          if (!target || target.key !== t.key) { target = t; target.prog = 0; target.stage = 0; target.dust = 0; }
          target.prog += dt / BREAK;
          var stage = Math.floor(target.prog * STAGES);
          if (stage > target.stage) { target.stage = stage; if (stage < STAGES) sfx("dig"); }
          target.dust -= dt;
          if (target.dust <= 0) { // dust while you dig
            target.dust = 0.08;
            var cols = pageColours();
            bit(target.x + Math.random() * target.C, target.y + target.C * (0.3 + Math.random() * 0.6), (Math.random() - 0.5) * 90, -60 - Math.random() * 90,
                cols[(Math.random() * cols.length) | 0], target.C / TX, 0.35);
          }
          if (target.prog >= 1) { breakBlock(target); target = null; }
        }
      } else target = null;

      // the 404's screen cracking, one step at a time (by the clock)
      if (screen && !screen.done) {
        screen.t += real;
        var n = Math.max(0, Math.min(STAGES, Math.floor((screen.t - CRACK_START) / CRACK_STEP) + 1));
        while (screen.stage < n) { screen.stage++; screenStep(screen.stage); }
      }

      // holes fill back in
      for (var h = holes.length - 1; h >= 0; h--) {
        holes[h].age += dt;
        if (holes[h].age > HEAL + 0.25) holes.splice(h, 1);
      }
      // bits fall
      for (var b = bits.length - 1; b >= 0; b--) {
        var q = bits[b];
        q.life -= dt;
        if (q.life <= 0) { bits.splice(b, 1); continue; }
        q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      }
      // dropped cubes: hop out, land, bob, then fly to you
      for (var k = items.length - 1; k >= 0; k--) {
        var it = items[k];
        it.age += dt;
        if (it.age < 0.7) {
          it.vy += 900 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= 0.98;
          if (it.y > it.floor && it.vy > 0) { it.y = it.floor; it.vy *= -0.35; it.vx *= 0.6; }
        } else {
          var aim = mouse ? { x: mouse.x + sx(), y: mouse.y + sy() } : { x: it.x, y: it.y - 200 };
          var dx = aim.x - it.x, dy = aim.y - it.y, dd = Math.hypot(dx, dy) || 1, sp = Math.min(1400, 200 + (it.age - 0.7) * 2200);
          it.x += dx / dd * sp * dt; it.y += dy / dd * sp * dt;
          if (dd < 14 || it.age > 2.5) { items.splice(k, 1); sfx("collect"); }
        }
      }
    }

    function drawCracks(x, y, C, seed, prog, P) {
      var stage = Math.floor(Math.min(prog, 0.999) * STAGES);
      if (stage <= 0) return;
      ctx.globalAlpha = stage / STAGES; ctx.fillStyle = P.hurt; ctx.fillRect(x, y, C, C); ctx.globalAlpha = 1; // the page darkens as it gives
      ctx.drawImage(crackImage(seed, stage, P.page, dark() ? "d" : "l"), x, y, C, C);
    }

    function drawHole(hl, P, px, key, ox, oy) {
      var k = hl.age > HEAL ? 1 - (hl.age - HEAL) / 0.25 : Math.min(1, hl.age / 0.06); // fills back in from the edges
      if (k <= 0) return;
      var C = hl.C, s = C * k, x = hl.x - ox + (C - s) / 2, y = hl.y - oy + (C - s) / 2;
      if (px) ctx.drawImage(texture("hole", hl.v, P, key), x, y, s, s);
      else {
        ctx.fillStyle = P.hole[1]; ctx.fillRect(x, y, s, s);
        var g = ctx.createLinearGradient(x, y, x, y + s * 0.35);
        g.addColorStop(0, P.shadow); g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g; ctx.fillRect(x, y, s, s * 0.35);
      }
    }

    function drawCube(x, y, sz, P, ink) { // a little block, seen from a corner
      var h = sz * 0.5, cols = pageColours();
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(sz * 0.5, -h * 0.5); ctx.lineTo(0, 0); ctx.lineTo(-sz * 0.5, -h * 0.5); ctx.closePath();
      ctx.fillStyle = P.hole[3]; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-sz * 0.5, -h * 0.5); ctx.lineTo(0, 0); ctx.lineTo(0, h); ctx.lineTo(-sz * 0.5, h * 0.5); ctx.closePath();
      ctx.fillStyle = cols[0]; ctx.fill();
      ctx.beginPath(); ctx.moveTo(sz * 0.5, -h * 0.5); ctx.lineTo(0, 0); ctx.lineTo(0, h); ctx.lineTo(sz * 0.5, h * 0.5); ctx.closePath();
      ctx.fillStyle = P.hole[0]; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-sz * 0.38, -h * 0.1); ctx.lineTo(-sz * 0.12, h * 0.05); ctx.stroke(); // a line of "text" on its side
      ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(sz * 0.5, -h * 0.5); ctx.lineTo(sz * 0.5, h * 0.5); ctx.lineTo(0, h); ctx.lineTo(-sz * 0.5, h * 0.5); ctx.lineTo(-sz * 0.5, -h * 0.5); ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var P = pal(), px = pixel(), key = dark() ? "d" : "l", ox = sx(), oy = sy();
      holes.forEach(function (hl) { drawHole(hl, P, px, key, ox, oy); });
      if (target) {
        var tx = target.x - ox, ty = target.y - oy;
        drawCracks(tx, ty, target.C, target.seed, target.prog, P);
        ctx.strokeStyle = P.outline; ctx.lineWidth = px ? 2 : 1.5;
        ctx.strokeRect(tx + 1, ty + 1, target.C - 2, target.C - 2);
      }
      // the cracked screen, on top: it's the glass, so it stays put when you scroll
      if (screen && screen.stage > 0) ctx.drawImage(screenImage(screen, screen.stage, P), 0, screen.top, screen.cols * screen.TS, screen.rows * screen.TS);
      bits.forEach(function (q) {
        ctx.globalAlpha = Math.min(1, q.life / q.max * 2);
        ctx.fillStyle = q.col;
        if (px) ctx.fillRect(Math.round(q.x - ox), Math.round(q.y - oy), q.sz, q.sz);
        else { ctx.beginPath(); ctx.arc(q.x - ox, q.y - oy, q.sz * 0.6, 0, TAU); ctx.fill(); }
      });
      ctx.globalAlpha = 1;
      var ink = pageColours()[1];
      items.forEach(function (it) {
        var bob = it.age > 0.45 && it.age < 0.7 ? Math.sin((it.age - 0.45) * 18) * 2 : 0;
        drawCube(it.x - ox, it.y - oy + bob, CELL * 0.32, P, ink);
      });
    }

    function busy() { return press || target || holes.length || bits.length || items.length || (screen && !screen.done); }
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
    on(document, "themechange", function () { if (screen) kick(); });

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
