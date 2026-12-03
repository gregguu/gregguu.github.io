/*
 * Mining. Hold the mouse button down on an empty spot of any page and the
 * page under it cracks like a block, a little more each moment, then breaks
 * into bits and drops a small cube that flies back to you. The hole fills back
 * in after a few seconds. Keep holding and drag to dig the next block.
 *
 * On the 404 page the screen starts buried under blocks, and they get mined
 * away from the message outward, showing the way home.
 *
 * Cracks, blocks and textures are all drawn here. Pixel textures in detailed
 * graphics, flat shapes in simple. Off with the Animations switch or reduced
 * motion. Holding to mine needs a mouse; pressing on text still selects it.
 */
(function () {
  "use strict";

  var HOLD = 0.16;        // a press this long starts mining (a click doesn't)
  var BREAK = 0.7;        // seconds to break a block of page
  var WALL_BREAK = 0.3;   // the 404 wall is softer
  var HEAL = 7;           // seconds before a hole fills back in
  var MAX_HOLES = 48;
  var TX = 16;            // texels across one block
  var TAU = Math.PI * 2;
  var SKIP = "a, button, input, textarea, select, label, summary, video, iframe, dialog, [role='button'], [role='switch'], [contenteditable], [data-field]";

  var COL = {
    dark: {
      hole: ["#151D31", "#1D2742", "#26324F", "#303D5F"], shadow: "#03050B", lip: "#4A5A84", ore: ["#93A8FF", "#CBD5FF"],
      wall: ["#253049", "#2C3854", "#33405F", "#3B496B"], edgeLo: "#161E31", edgeHi: "#4C5C84",
      crack: "rgba(0,2,8,0.95)", crackHi: "rgba(200,215,255,0.5)", outline: "rgba(228,233,242,0.65)", hurt: "rgba(0,0,0,0.22)"
    },
    light: {
      hole: ["#7D879A", "#8B95A8", "#98A2B4", "#A6AFC0"], shadow: "#566074", lip: "#C9CFDA", ore: ["#2747C9", "#6C86EE"],
      wall: ["#B6BECC", "#C1C8D4", "#CBD1DB", "#D5DAE2"], edgeLo: "#8F98AA", edgeHi: "#E9ECF1",
      crack: "rgba(16,22,38,0.88)", crackHi: "rgba(255,255,255,0.65)", outline: "rgba(26,34,53,0.55)", hurt: "rgba(26,34,53,0.12)"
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
    var g = c.getContext("2d"), R = rnd(9001 + v * 131 + (kind === "wall" ? 7 : 0));
    var shades = kind === "wall" ? P.wall : P.hole;
    // blotchy stone: random values, smoothed once, then cut into four shades
    var n = [], x, y, i;
    for (i = 0; i < TX * TX; i++) n.push(R());
    var m = n.map(function (val, j) {
      var xx = j % TX, yy = (j / TX) | 0, s = val * 2, w = 2;
      if (xx > 0) { s += n[j - 1]; w++; }
      if (xx < TX - 1) { s += n[j + 1]; w++; }
      if (yy > 0) { s += n[j - TX] * 0.5; w += 0.5; }
      return s / w;
    });
    for (y = 0; y < TX; y++) for (x = 0; x < TX; x++) {
      var val = m[y * TX + x];
      g.fillStyle = shades[val < 0.38 ? 0 : val < 0.5 ? 1 : val < 0.62 ? 2 : 3];
      g.fillRect(x, y, 1, 1);
    }
    if (kind === "wall") { // a bevel, so each block reads as its own block
      g.fillStyle = P.edgeHi; g.fillRect(0, 0, TX, 1); g.fillRect(0, 0, 1, TX);
      g.fillStyle = P.edgeLo; g.fillRect(0, TX - 1, TX, 1); g.fillRect(TX - 1, 0, 1, TX);
    } else { // a pit: shadow under the top and left lips, a bit of light at the far side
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

  // the cracks of one block: a few branches spreading out from near the middle,
  // each texel tagged with how far along (0..1) it appears
  var crackCache = {};
  function cracks(seed) {
    if (crackCache[seed]) return crackCache[seed];
    var R = rnd(seed), cx = 6 + ((R() * 4) | 0), cy = 6 + ((R() * 4) | 0), n = 5 + ((R() * 3) | 0), branches = [];
    for (var b = 0; b < n; b++) {
      var a = b / n * TAU + R() * 0.9, x = cx, y = cy, len = 6 + ((R() * 6) | 0), pts = [{ x: cx, y: cy, s: 0 }];
      for (var i = 1; i <= len; i++) {
        a += (R() - 0.5) * 1.1;
        x += Math.cos(a); y += Math.sin(a);
        var tx = Math.round(x), ty = Math.round(y);
        if (tx < 1 || ty < 1 || tx > TX - 2 || ty > TX - 2) break;
        pts.push({ x: tx, y: ty, s: i / len });
        if (i > 1 && R() < 0.25) { // a little twig off the side
          var side = R() < 0.5 ? 1 : -1, wx = Math.round(tx - Math.sin(a) * side), wy = Math.round(ty + Math.cos(a) * side);
          if (wx > 0 && wy > 0 && wx < TX - 1 && wy < TX - 1) pts.push({ x: wx, y: wy, s: i / len + 0.06, twig: true });
        }
      }
      branches.push(pts);
    }
    return (crackCache[seed] = branches);
  }

  // ---------- one page's worth of mining ----------
  function start() {
    if (!motionOK()) return null;
    var hold = mq("(pointer: fine)");
    var wallEl = document.querySelector("[data-mine-wall]");
    var tip = document.querySelector("[data-mine-tip]");
    if (tip && hold) tip.hidden = false;
    if (!hold && !wallEl) return null;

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
    var press = null, target = null, mouse = null, wall = null;

    // ---------- where things are ----------
    function sx() { return window.scrollX || window.pageXOffset || 0; }
    function sy() { return window.scrollY || window.pageYOffset || 0; }
    function headerBottom() { var h = document.querySelector(".site-header"); return h ? h.getBoundingClientRect().bottom : 0; }
    function holeAt(gx, gy) { for (var i = 0; i < holes.length; i++) if (holes[i].gx === gx && holes[i].gy === gy) return holes[i]; return null; }
    function wallAt(x, y) { // page coordinates
      if (!wall) return null;
      var i = Math.floor((x - wall.x0) / wall.C), j = Math.floor((y - wall.y0) / wall.C);
      if (i < 0 || j < 0 || i >= wall.cols || j >= wall.rows) return null;
      var c = wall.cells[j * wall.cols + i];
      return c && !c.done ? c : null;
    }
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
      if (t.wall) {
        t.wall.done = true;
        burst(x, y, t.C, P.wall, 10);
        sfx("crumble");
      } else {
        holes.push({ gx: t.gx, gy: t.gy, x: t.x, y: t.y, C: t.C, age: 0, v: hash(t.gx, t.gy) % 6 });
        if (holes.length > MAX_HOLES) holes[0].age = Math.max(holes[0].age, HEAL);
        burst(x, y, t.C, pageColours().concat([P.hole[2]]), 16);
        items.push({ x: x, y: y, vx: (Math.random() - 0.5) * 120, vy: -220, age: 0, floor: t.y + t.C * 0.8, landed: false });
        sfx("crumble");
      }
    }

    // ---------- the pointer ----------
    on(document, "pointerdown", function (e) {
      if (!hold || e.button !== 0 || e.pointerType !== "mouse" || blocked()) return;
      var x = e.clientX, y = e.clientY, overWall = wallAt(x + sx(), y + sy());
      if (x >= document.documentElement.clientWidth) return; // the scrollbar
      if (!overWall) {
        if (e.target.closest && e.target.closest(SKIP)) return;
        if (y < headerBottom() || onText(x, y)) return; // pressing on text still selects it
      }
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
    on(window, "resize", size);
    on(window, "scroll", kick, { passive: true });

    // ---------- the 404 wall ----------
    if (wallEl) {
      var top = headerBottom(), C = innerWidth < 600 ? 48 : 64;
      var box = wallEl.getBoundingClientRect(), mx = box.left + box.width * 0.3 + sx(), my = box.top + box.height * 0.45 + sy();
      wall = { C: C, x0: sx(), y0: top + sy(), cols: Math.ceil(innerWidth / C), rows: Math.ceil((innerHeight - top) / C) + 1, cells: [], t: 0 };
      var far = 1, R0 = rnd(404);
      for (var j = 0; j < wall.rows; j++) for (var i = 0; i < wall.cols; i++) {
        var cx = wall.x0 + i * C, cy = wall.y0 + j * C, d = Math.hypot(cx + C / 2 - mx, cy + C / 2 - my);
        far = Math.max(far, d);
        wall.cells.push({ x: cx, y: cy, C: C, gx: i, gy: j, d: d, prog: 0, done: false, v: hash(i, j) % 6, seed: hash(i + 99, j + 7), at: 0 });
      }
      wall.cells.forEach(function (c) { c.at = 0.5 + (c.d / far) * 2.1 + R0() * 0.35; }); // from the message outward
      draw();
      document.documentElement.classList.remove("mine-pending");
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
        var px = mouse.x + sx(), py = mouse.y + sy(), w = wallAt(px, py), t = null;
        if (w) t = { key: "w" + w.gx + "," + w.gy, wall: w, x: w.x, y: w.y, C: w.C, seed: w.seed };
        else if (mouse.y > headerBottom()) {
          var gx = Math.floor(px / CELL), gy = Math.floor(py / CELL);
          if (!holeAt(gx, gy)) t = { key: gx + "," + gy, gx: gx, gy: gy, x: gx * CELL, y: gy * CELL, C: CELL, seed: hash(gx, gy) };
        }
        if (!t) target = null;
        else {
          if (!target || target.key !== t.key) { target = t; target.prog = t.wall ? t.wall.prog : 0; target.stage = 0; target.dust = 0; }
          target.prog += dt / (target.wall ? WALL_BREAK * 0.8 : BREAK);
          if (target.wall) target.wall.prog = Math.max(target.wall.prog, target.prog);
          var stage = Math.floor(target.prog * 8);
          if (stage > target.stage) { target.stage = stage; if (stage < 8) sfx("dig"); }
          target.dust -= dt;
          if (target.dust <= 0) { // dust while you dig
            target.dust = 0.08;
            var P = pal(), cols = target.wall ? P.wall : pageColours();
            bit(target.x + Math.random() * target.C, target.y + target.C * (0.3 + Math.random() * 0.6), (Math.random() - 0.5) * 90, -60 - Math.random() * 90,
                cols[(Math.random() * cols.length) | 0], target.C / TX, 0.35);
          }
          if (target.prog >= 1) { breakBlock(target); target = null; }
        }
      } else target = null;

      // the wall mining itself away
      if (wall) {
        wall.t += real; // by the clock, so a slow computer doesn't drag it out
        var left = 0;
        wall.cells.forEach(function (c) {
          if (c.done) return;
          left++;
          var p = (wall.t - (c.at - WALL_BREAK)) / WALL_BREAK;
          if (p > c.prog) c.prog = p;
          if (c.prog >= 1) breakBlock({ wall: c, x: c.x, y: c.y, C: c.C });
        });
        if (!left) wall = null;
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

    function drawCracks(x, y, C, seed, prog, P, px) {
      var stage = Math.floor(Math.min(prog, 0.999) * 8) / 8;
      if (stage <= 0) return;
      ctx.globalAlpha = stage; ctx.fillStyle = P.hurt; ctx.fillRect(x, y, C, C); ctx.globalAlpha = 1; // the block darkens as it gives
      var t = C / TX, br = cracks(seed);
      if (px) {
        br.forEach(function (pts) {
          pts.forEach(function (p) {
            if (p.s > stage + 0.01) return;
            ctx.fillStyle = P.crackHi; ctx.fillRect(x + p.x * t + t, y + p.y * t + t, t, t);
          });
        });
        br.forEach(function (pts) {
          pts.forEach(function (p) {
            if (p.s > stage + 0.01) return;
            ctx.fillStyle = P.crack; ctx.fillRect(x + p.x * t, y + p.y * t, t, t);
          });
        });
      } else {
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        [[P.crackHi, 1], [P.crack, 0]].forEach(function (L) {
          ctx.strokeStyle = L[0]; ctx.lineWidth = Math.max(1.4, t * 0.6);
          br.forEach(function (pts) {
            ctx.beginPath();
            var first = true;
            for (var i = 0; i < pts.length && pts[i].s <= stage + 0.07; i++) {
              if (pts[i].twig) continue;
              if (pts[i].s > stage + 0.01) break;
              var X = x + (pts[i].x + 0.5) * t + L[1], Y = y + (pts[i].y + 0.5) * t + L[1];
              if (first) { ctx.moveTo(X, Y); first = false; } else ctx.lineTo(X, Y);
            }
            ctx.stroke();
          });
        });
      }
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
      if (wall) {
        wall.cells.forEach(function (c) {
          if (c.done) return;
          var x = c.x - ox, y = c.y - oy;
          if (y > H || y + c.C < 0) return;
          if (px) ctx.drawImage(texture("wall", c.v, P, key), x, y, c.C, c.C);
          else {
            ctx.fillStyle = P.wall[c.v % 4]; ctx.fillRect(x, y, c.C, c.C);
            ctx.strokeStyle = P.edgeLo; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, c.C - 2, c.C - 2);
          }
          if (c.prog > 0) drawCracks(x, y, c.C, c.seed, c.prog, P, px);
        });
      }
      if (target) {
        var tx = target.x - ox, ty = target.y - oy;
        if (!target.wall) drawCracks(tx, ty, target.C, target.seed, target.prog, P, px);
        ctx.strokeStyle = P.outline; ctx.lineWidth = px ? 2 : 1.5;
        ctx.strokeRect(tx + 1, ty + 1, target.C - 2, target.C - 2);
      }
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

    function busy() { return press || target || holes.length || bits.length || items.length || wall; }
    function frame(now) {
      raf = 0;
      var real = Math.min(0.12, (now - last) / 1000 || 0.016), dt = Math.min(0.033, real);
      last = now;
      update(dt, real);
      draw();
      if (busy()) raf = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, W, H);
    }
    function kick() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    if (wall) kick();

    return function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      offs.splice(0).forEach(function (off) { off(); });
      cv.remove();
      document.documentElement.classList.remove("is-mining", "mine-pending");
    };
  }

  if (window.ggPages) window.ggPages.page(start);
  else start();
})();
