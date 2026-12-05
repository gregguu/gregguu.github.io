/*
 * The home page playfield. No box and no Play button: a ship flies over the
 * page and fires on its own, and its shots fly right off the top of the screen.
 *
 * Move the mouse over the field (or press WASD) and the ship follows you.
 * Leave it alone for a few seconds and it goes back to flying itself.
 *
 * The ship has three hits of hull. Lose them all and it catches fire, spins
 * out and explodes, then a new one flies in, blinking until it's safe.
 * Now and then a rock hides a heart that mends one hit (rare, and only
 * while the ship is damaged).
 *
 * The projects are big asteroids, placed somewhere new on every visit and
 * drifting slowly. Click one and the ship flies over and shoots it open to
 * show the project. A refresh closes them all again.
 */
(function () {
  "use strict";

  // Started by pages.js each time the home page is shown, and stopped when you leave it
  function start() {
    var field = document.querySelector("[data-field]");
    if (!field) return null;
    if (window.ggBusiness && window.ggBusiness()) return calmField(field); // business mode: no game (see below)
    var dead = false, offs = [];
    function on(target, type, fn, opt) {
      target.addEventListener(type, fn, opt);
      offs.push(function () { target.removeEventListener(type, fn, opt); });
    }

    var canvas = field.querySelector(".field__canvas");
    var ctx = canvas.getContext("2d");
    var scoreEl = field.querySelector("[data-score]");
    var hullEl = field.querySelector("[data-hull]");
    var bestEl = field.querySelector("[data-best]");
    var hint = field.querySelector("[data-hint]");
    var rockEls = Array.prototype.slice.call(field.querySelectorAll("[data-rock]"));

    var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
    var calm = mq("(prefers-reduced-motion: reduce)");

    var BEST_KEY = "gg-field-best";

    var W = 0, H = 0, dpr = 1;
    var C = {};
    var ship, bullets = [], rocks = [], drops = [], sparks = [], chunks = [], projects = [];
    var smoke = [], rings = [], glints = [], impacts = [], pending = null, smokeTimer = 0, land = null;
    // Detailed graphics: pixel art from art.js; Simple: the drawn shapes below
    function fancy() { return !!(window.ggArt && window.ggArt.detailed()); }
    function pick(list, k) { return list.length ? list[k % list.length] : null; }
    var HULL = 3;
    var control = "auto", lastInput = 0, keys = {};
    // Leave the game alone for a minute and the ship dozes off: it stops,
    // stops shooting, tilts over and Zs float up. Rocks pass by it. Anything
    // you do wakes it with a start.
    var NAP_AFTER = 60, lastStir = performance.now();
    var nap = { on: false, k: 0, zt: 0, zs: [], bang: 0 };
    // A click on an asteroid: the ship flies under it and shoots until it cracks
    var attack = null; // { p, fx, fy, tx, ty, t, dur, after }
    var pointer = { inside: false, x: 0, y: 0 };
    var score = 0, best = 0, t = 0;
    var fireTimer = 0, spawnTimer = 1, shakeTime = 0, shakeMag = 0, muzzle = 0;
    var raf = 0, last = 0, visible = true, hintFaded = false;

    try { best = parseInt(localStorage.getItem(BEST_KEY), 10) || 0; } catch (e) { best = 0; }
    // scores are arcade-sized now (100 a rock): bring an old best up to match, once
    try {
      if (!localStorage.getItem("gg-field-x100")) {
        best *= 100;
        localStorage.setItem(BEST_KEY, String(best));
        localStorage.setItem("gg-field-x100", "1");
      }
    } catch (e) { /* storage unavailable */ }
    // Past 9,000 points: a power-up. The ship blazes with an aura, speed lines
    // rush in, the score flashes and the game shouts about it. Once a run.
    var POWER_AT = 9000, powered = false, power = 0, powerEl = null;
    // A rare heart: some rocks hide one, but only while the ship is damaged,
    // one at a time, and not again for a while after. Catching it mends one
    // point of hull (never above 3).
    var LIFE_CHANCE = { big: 0.05, small: 0.012 }, LIFE_REST = 45, lastLife = -1e9, floats = [];
    bestEl.textContent = best;

    function readColours() {
      var css = getComputedStyle(document.documentElement);
      var get = function (n) { return css.getPropertyValue(n).trim(); };
      C = {
        ship: get("--game-ship"), shade: get("--game-ship-shade"), cockpit: get("--game-cockpit"),
        shot: get("--game-shot"), rock: get("--game-rock"), edge: get("--game-rock-edge"),
        crack: get("--game-crack"), shield: get("--game-shield"), ink: get("--ink")
      };
    }

    // A rock outline: a ring of points at slightly random distances
    function outline(n, rand) {
      var pts = [];
      for (var i = 0; i < n; i++) pts.push(0.74 + rand() * 0.3);
      return pts;
    }

    // Same shapes every visit for the big rocks, so the page looks the same
    function seeded(seed) {
      return function () {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
    }

    function setupProjects() {
      projects = rockEls.map(function (el, i) {
        var rand = seeded(97 + i * 131);
        var cracks = [];
        for (var k = 0; k < 6; k++) {
          var a = (k / 6) * Math.PI * 2 + rand() * 0.8;
          var line = [[0, 0]];
          var d = 0;
          while (d < 0.85) {
            d += 0.2 + rand() * 0.2;
            a += (rand() - 0.5) * 0.7;
            line.push([Math.cos(a) * d, Math.sin(a) * d]);
          }
          cracks.push(line);
        }
        var p = {
          el: el, key: el.getAttribute("data-rock"),
          x: 0, y: 0, r: 0, hp: 6, maxHp: 6, flash: 0, jitter: 0,
          rot: rand() * Math.PI * 2, spin: (rand() - 0.5) * 0.12,
          points: outline(13, rand), cracks: cracks, open: false, art: i,
          // where it sits, as a share of the field, and how it drifts around that spot
          fx: null, fy: null, bx: 0, by: 0, ox: 0, oy: 0,
          ax: 8 + Math.random() * 10, ay: 6 + Math.random() * 8,
          wx: 0.25 + Math.random() * 0.25, wy: 0.2 + Math.random() * 0.25,
          px: Math.random() * 6.3, py: Math.random() * 6.3
        };
        return p;
      });
    }

    // Scatter the project rocks: away from the name, the score, the hint and the
    // ship's lane, and not on top of each other. Falls back to the CSS spots.
    // Sound: what you do makes noise; the autopilot playing by itself stays quiet
    function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }
    function yours() { return control === "player" || !!attack || performance.now() - lastInput < 6000; }
    // Your own play is full volume. When the ship flies itself the game keeps
    // going quietly in the background instead of going silent.
    var AUTO = 0.35;
    function gameSfx(name, opt) {
      opt = opt || {};
      if (!yours()) opt.gain = AUTO;
      sfx(name, opt);
    }

    // Where the ship rests: low on the field, and on phones just above the hint
    function shipHome() { return W < 760 ? H - 68 : H - 80; }

    // the spot nearest the middle of the ship's lane that no rock or name tag covers
    function clearSpot() {
      var rect = field.getBoundingClientRect(), y = shipHome();
      var boxes = projects.map(function (p) {
        var a = p.el.getBoundingClientRect(), n = p.el.querySelector(".rock__name").getBoundingClientRect();
        return { l: Math.min(a.left, n.left) - rect.left - 18, r: Math.max(a.right, n.right) - rect.left + 18,
          t: a.top - rect.top - 18, b: Math.max(a.bottom, n.bottom) - rect.top + 18 };
      });
      for (var k = 0; k <= 16; k++) {
        var off = Math.ceil(k / 2) * W * 0.05 * (k % 2 ? -1 : 1);
        var x = W / 2 + off;
        if (x < 40 || x > W - 40) continue;
        var free = boxes.every(function (b) { return x + 26 < b.l || x - 26 > b.r || y + 30 < b.t || y - 34 > b.b; });
        if (free) return x;
      }
      return W / 2;
    }

    function placeRocks(rect) {
      var w = rect.width, h = rect.height;
      var keepOut = [];
      function avoid(sel, pad) {
        var el = field.querySelector(sel);
        if (!el) return;
        var r = el.getBoundingClientRect();
        if (!r.width) return;
        keepOut.push({ l: r.left - rect.left - pad, t: r.top - rect.top - pad, r: r.right - rect.left + pad, b: r.bottom - rect.top + pad });
      }
      var introPad = rect.width < 760 ? 14 : 28;
      avoid(".field__name", introPad);
      avoid(".field__line", introPad);
      avoid(".field__mode", introPad); // the "switch to business mode" link
      avoid(".field__hud", 16);
      avoid(".field__hint", 12);

      var size = projects[0].el.offsetWidth;
      var narrow = w < 760;
      var halfW = Math.max(size / 2, narrow ? 68 : 108);
      var label = narrow ? 64 : 58; // the name tag under the rock wraps to more lines on phones
      var minX = narrow ? 80 : 130, maxX = w - minX;
      var minY = size / 2 + 20, maxY = h - (narrow ? 150 : 120) - size / 2 - label;
      function boxAt(x, y) { return { l: x - halfW, t: y - size / 2, r: x + halfW, b: y + size / 2 + label }; }
      function hits(a, b, pad) { return a.l < b.r + pad && a.r > b.l - pad && a.t < b.b + pad && a.b > b.t - pad; }

      // Phones: the whole game has to fit on one screen, so rocks zigzag down
      // the space between the intro and the score, sized to whatever room there is.
      // Rows alternate sides, so a rock only has to clear the one two rows up.
      if (narrow) {
        var top = 0, bottom = h;
        keepOut.forEach(function (k) { if (k.t < h * 0.5) top = Math.max(top, k.b); else bottom = Math.min(bottom, k.t); });
        top += 4;
        // give the ship its own lane above the hint when the screen is tall enough
        var lane = Math.min(bottom, h - 68 - 13 - 12);
        var avail = lane - top;
        var steps = Math.max(1, projects.length - 1);
        var gap = 14; // room for the gentle drift
        function tagHeight() {
          var most = 0;
          projects.forEach(function (p) { most = Math.max(most, p.el.querySelector(".rock__name").offsetHeight); });
          return most + 6;
        }
        function fitSize(tag) {
          var room = steps >= 2 ? (2 * avail - gap * steps) / (steps + 2) : avail;
          return Math.min(82, Math.floor(room - tag));
        }
        field.classList.remove("field--tight");
        var tag = tagHeight();
        var rs = fitSize(tag);
        if (rs < 58) { // short screen: drop the taglines under the names (the card still shows them)
          field.classList.add("field--tight");
          tag = tagHeight();
          rs = fitSize(tag);
        }
        if (rs < 56 && lane < bottom) { // very short screen: let the bottom row share the ship's lane
          avail = bottom - top;
          rs = fitSize(tag);
        }
        rs = Math.max(48, rs);
        field.style.setProperty("--rock-size", rs + "px");
        var step = Math.max(0, (avail - rs - tag) / steps);
        var slack = Math.max(0, Math.min(10, (2 * step - rs - tag - gap) / 2));
        var order = projects.slice().sort(function () { return Math.random() - 0.5; });
        var leftFirst = Math.random() < 0.5;
        order.forEach(function (p, i) {
          var left = (i % 2 === 0) === leftFirst;
          var x = (left ? 0.28 : 0.72) * w + (Math.random() - 0.5) * 20;
          var y = top + rs / 2 + i * step + (Math.random() - 0.5) * slack;
          p.fx = x / w;
          p.fy = y / h;
        });
        return;
      }

      // short screens: if no layout fits, try slightly smaller rocks before giving up
      var sizes = [150, 132, 116, 104, 94, 86];
      for (var si = 0; si < sizes.length; si++) {
        if (si > 0) {
          field.style.setProperty("--rock-size", sizes[si] + "px");
          size = projects[0].el.offsetWidth;
          halfW = Math.max(size / 2, 108);
          minY = size / 2 + 20;
          maxY = h - 120 - size / 2 - label;
        }
        if (tryScatter()) return;
      }
      field.style.removeProperty("--rock-size");
      function tryScatter() {
      for (var attempt = 0; attempt < 40; attempt++) {
        var placed = [], ok = true;
        for (var i = 0; i < projects.length && ok; i++) {
          var found = null;
          for (var tries = 0; tries < 250 && !found; tries++) {
            var x = minX + Math.random() * (maxX - minX);
            var y = minY + Math.random() * (maxY - minY);
            var b = boxAt(x, y);
            var clash = keepOut.some(function (k) { return hits(b, k, 0); }) ||
              placed.some(function (q) { return hits(b, q.box, 22); });
            if (!clash) found = { x: x, y: y, box: b };
          }
          if (found) placed.push(found); else ok = false;
        }
        if (ok) {
          placed.forEach(function (q, i) { projects[i].fx = q.x / w; projects[i].fy = q.y / h; });
          return true;
        }
      }
      return false;
      }
      // no room for a random layout: use the spots written in the page
      projects.forEach(function (p) {
        var r = p.el.getBoundingClientRect();
        p.fx = (r.left - rect.left + r.width / 2) / w;
        p.fy = (r.top - rect.top + r.height / 2) / h;
      });
    }

    function layout() {
      var rect = field.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (projects.length && projects[0].fx === null) placeRocks(rect);
      projects.forEach(function (p) {
        p.bx = p.fx * W;
        p.by = p.fy * H;
        p.el.style.left = p.bx + "px";
        p.el.style.top = p.by + "px";
        p.r = p.el.offsetWidth * 0.42;
        p.x = p.bx + p.ox;
        p.y = p.by + p.oy;
      });
      if (!ship) {
        ship = { x: W * 0.5, y: shipHome(), r: 13, shield: 0, triple: 0, hurt: 0,
          hp: HULL, state: "alive", timer: 0, angle: 0, vx: 0, vy: 0, spin: 0, fromY: 0 };
      }
      ship.x = Math.min(Math.max(ship.x, 20), W - 20);
      ship.y = Math.min(Math.max(ship.y, H * 0.12), H - 30);
      draw();
    }

    // ---------- Feedback ----------
    function shake(mag, time) {
      if (calm) return;
      if (mag >= shakeMag || shakeTime <= 0) { shakeMag = mag; shakeTime = time; }
    }

    function burst(x, y, color, count) {
      for (var i = 0; i < count; i++) {
        var a = Math.random() * Math.PI * 2;
        var s = 40 + Math.random() * 170;
        sparks.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, color: color });
      }
    }

    function addScore(n) {
      score = Math.max(0, score + n * 100);
      if (!powered && score > POWER_AT) powerUp();
      scoreEl.textContent = score;
      scoreEl.classList.remove("is-bumped");
      void scoreEl.offsetWidth;
      scoreEl.classList.add("is-bumped");
      if (score > best) {
        best = score;
        bestEl.textContent = best;
        try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* storage unavailable */ }
      }
    }

    // ---------- Small rocks ----------
    function spawnRock() {
      var r = Math.random() < 0.3 ? 24 + Math.random() * 6 : 11 + Math.random() * 8;
      rocks.push({
        x: r + Math.random() * (W - r * 2), y: -r - 4, r: r,
        vx: (Math.random() - 0.5) * 40, vy: 45 + Math.random() * 55,
        hp: r > 22 ? 3 : r > 15 ? 2 : 1, rot: Math.random() * 6.3, spin: (Math.random() - 0.5) * 1.6,
        points: outline(10, Math.random), flash: 0, art: Math.floor(Math.random() * 64)
      });
    }

    function smash(i, scored) {
      if (scored) gameSfx("smash");
      var r = rocks[i];
      rocks.splice(i, 1);
      burst(r.x, r.y, C.edge, Math.round(r.r / 2));
      if (r.r > 22) {
        shake(3, 0.12);
        rocks.push({ x: r.x - 6, y: r.y, r: r.r * 0.55, vx: -60, vy: r.vy, hp: 1, rot: 0, spin: 1.2, points: outline(9, Math.random), flash: 0, art: Math.floor(Math.random() * 64) });
        rocks.push({ x: r.x + 6, y: r.y, r: r.r * 0.55, vx: 60, vy: r.vy, hp: 1, rot: 0, spin: -1.2, points: outline(9, Math.random), flash: 0, art: Math.floor(Math.random() * 64) });
      }
      if (scored) addScore(r.r > 22 ? 3 : r.r > 15 ? 2 : 1);
      if (scored && lifeReady() && Math.random() < (r.r > 22 ? LIFE_CHANCE.big : LIFE_CHANCE.small)) {
        lastLife = performance.now() / 1000;
        drops.push({ x: r.x, y: r.y, t: 0, type: "life" });
        gameSfx("drop", { type: "life" });
      } else if (scored && Math.random() < (r.r > 22 ? 0.3 : 0.06)) {
        var drop = { x: r.x, y: r.y, t: 0, type: Math.random() < 0.6 ? "triple" : "shield" };
        drops.push(drop);
        gameSfx("drop", { type: drop.type });
      }
    }

    function lifeReady() {
      return ship && ship.state === "alive" && ship.hp < HULL &&
        performance.now() / 1000 - lastLife > LIFE_REST &&
        !drops.some(function (d) { return d.type === "life"; });
    }

    // catching the heart: one point of hull back, a "+1" and the hull number glows
    function heal(d) {
      burst(d.x, d.y, "#FF4D6D", 14);
      if (ship.hp < HULL) {
        setHull(ship.hp + 1);
        gameSfx("heal");
        floats.push({ x: ship.x + 24, y: ship.y - 20, t: 0, text: "+1" }); // beside the ship, clear of its shots
        if (hullEl) { hullEl.classList.remove("is-healed"); void hullEl.offsetWidth; hullEl.classList.add("is-healed"); }
        if (navigator.vibrate) navigator.vibrate([15, 40, 15]);
      } else {
        // already mended (a new ship flew in): points instead
        gameSfx("power");
        addScore(5);
        floats.push({ x: ship.x + 30, y: ship.y - 20, t: 0, text: "+500" });
      }
    }

    // ---------- Project rocks ----------
    // the newest open card is big and on top; the others shrink to tags
    var zTop = 10;
    // One card is big at a time. With animations on, swapping folds them: the
    // big one closes down to a line and opens again as a small tag, while the
    // tag you picked closes to a line and unfolds into the full card.
    function focusCard(p) {
      projects.forEach(function (q) {
        if (q !== p && q.open && !q.el.classList.contains("is-compact")) setCompact(q, true);
      });
      if (p.el.classList.contains("is-compact")) setCompact(p, false);
      p.el.style.zIndex = ++zTop;
    }
    function setCompact(q, small) {
      var el = q.el;
      clearTimeout(q.swapT);
      el.classList.remove("is-closing", "is-reopening");
      if (calm || !animOn() || el.classList.contains("is-bursting")) { el.classList.toggle("is-compact", small); return; }
      el.classList.add("is-closing");
      q.swapT = setTimeout(function () {
        el.classList.remove("is-closing");
        el.classList.toggle("is-compact", small);
        el.classList.add("is-reopening");
        q.swapT = setTimeout(function () { el.classList.remove("is-reopening"); }, 460);
      }, 180);
    }

    // The animation switch in the menu (and reduced motion) turns the break-apart off:
    // then the card just appears
    function animOn() {
      try { return window.ggAnimOn(); } catch (e) { return true; }
    }

    // A project rock giving way: it shudders and glows for a moment, then bursts
    // into pieces of itself. The pieces hang for a beat, then get pulled back
    // together, glowing, into the spot where its card forms
    var CHARGE = 0.16, OUT = 0.24, MEET = 0.6, breaks = [];
    function crack(p) {
      if (p.open || p.hidden || p.cracking != null) return;
      sfx("crack");
      addScore(10);
      if (calm || !animOn()) { openCard(p, false); return; }
      p.cracking = 0; // update() counts this up, then calls breakRock()
      p.jitter = CHARGE + 0.05;
      shake(4, CHARGE);
    }

    function breakRock(p) {
      p.cracking = null;
      shake(6, 0.2);
      var to = placeCard(p);
      // pie-slice pieces with jagged edges, each one flying out along its middle
      var n = 7, start = Math.random() * Math.PI * 2, cuts = [];
      for (var i = 0; i < n; i++) cuts.push(start + (i + (Math.random() - 0.5) * 0.5) * (Math.PI * 2 / n));
      var shards = cuts.map(function (a0, i) {
        var a1 = cuts[(i + 1) % n] + (i === n - 1 ? Math.PI * 2 : 0), mid = (a0 + a1) / 2, sp = (300 + Math.random() * 140) * Math.min(1.2, p.r / 60);
        return { a0: a0, a1: a1, j0: 0.35 + Math.random() * 0.3, j1: 0.35 + Math.random() * 0.3, mid: mid,
          dx: 0, dy: 0, vx: Math.cos(mid) * sp, vy: Math.sin(mid) * sp, rot: 0, spin: (Math.random() - 0.5) * 7,
          swirl: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 18), k: 0 };
      });
      breaks.push({ x: p.x, y: p.y, r: p.r, rot: p.rot, art: p.art, points: p.points, cracks: p.cracks, shards: shards, t: 0,
        tx: to.x - p.x, ty: to.y - p.y, cw: to.w, ch: to.h, met: false, p: p });
      rings.push({ x: p.x, y: p.y, r: p.r * 0.6, life: 0.35, max: 0.35, speed: 300, color: C.shot, width: fancy() ? 4 : 3 });
      burst(p.x, p.y, C.edge, 22);
      p.hidden = true; // the rock itself is now in pieces
      p.el.classList.add("is-breaking");
    }

    // the pieces meet in a point of light, and the card forms out of it (the
    // canvas draws its glowing edges, the CSS opens the card between them)
    function meet(b) {
      b.met = true;
      sfx("sparkle");
      openCard(b.p, true);
    }

    function updateBreaks(dt) {
      projects.forEach(function (p) {
        if (p.cracking == null) return;
        p.cracking += dt;
        p.flash = 0.05;
        if (p.cracking >= CHARGE) breakRock(p);
      });
      for (var i = breaks.length - 1; i >= 0; i--) {
        var b = breaks[i];
        b.t += dt;
        b.shards.forEach(function (sh) {
          sh.rot += sh.spin * dt * (1 + sh.k * 3); // spins faster as it's pulled in
          if (b.t < OUT) { // burst out, slowing right down
            sh.dx += sh.vx * dt; sh.dy += sh.vy * dt;
            sh.vx *= Math.pow(0.0008, dt); sh.vy *= Math.pow(0.0008, dt);
            sh.fx = sh.dx; sh.fy = sh.dy;
          } else { // pulled back in, curving, to where the card will be
            var k = Math.min(1, (b.t - OUT) / (MEET - OUT));
            sh.k = k * k * k;
            var ox = sh.fx + (b.tx - sh.fx) * sh.k, oy = sh.fy + (b.ty - sh.fy) * sh.k;
            var nx = -(b.ty - sh.fy), ny = b.tx - sh.fx, nl = Math.hypot(nx, ny) || 1, bend = Math.sin(sh.k * Math.PI) * sh.swirl;
            sh.dx = ox + nx / nl * bend; sh.dy = oy + ny / nl * bend;
          }
        });
        if (!b.met && b.t >= MEET) meet(b);
        if (b.t > MEET + 0.85) breaks.splice(i, 1);
      }
    }

    // Keep the card on screen when the rock sits near an edge. Worked out before
    // it opens, so the pieces know where to meet. Returns the card's centre.
    function placeCard(p) {
      var card = p.el.querySelector(".rock__card");
      p.el.classList.remove("is-compact");
      var half = card.offsetWidth / 2, shift = 0;
      if (p.x - half < 12) shift = 12 + half - p.x;
      else if (p.x + half > W - 12) shift = W - 12 - half - p.x;
      p.el.style.setProperty("--shift", Math.round(shift) + "px");
      var halfH = card.offsetHeight / 2, shiftY = 0;
      if (p.y - halfH < 10) shiftY = 10 + halfH - p.y;
      else if (p.y + halfH > H - 10) shiftY = H - 10 - halfH - p.y;
      p.el.style.setProperty("--shift-y", Math.round(shiftY) + "px");
      return { x: p.x + Math.round(shift), y: p.y + Math.round(shiftY), w: card.offsetWidth, h: card.offsetHeight };
    }

    function openCard(p, animated) {
      if (!animated) placeCard(p);
      p.open = true;
      p.el.classList.toggle("is-bursting", !!animated);
      if (animated) {
        var formed = function (e) {
          if (e.animationName !== "card-form") return;
          p.el.classList.remove("is-bursting");
          p.el.removeEventListener("animationend", formed);
        };
        p.el.addEventListener("animationend", formed);
      }
      p.el.classList.add("is-open");
      focusCard(p);
      var clip = p.el.querySelector("video[data-clip]");
      if (clip) {
        if (!clip.src) clip.src = clip.getAttribute("data-clip");
        if (!calm) { var pr = clip.play(); if (pr && pr.catch) pr.catch(function () {}); }
      }
    }

    // ---------- Autopilot ----------
    function autopilotTarget() {
      var best = null, bestScore = Infinity;
      for (var i = 0; i < rocks.length; i++) {
        var r = rocks[i];
        if (r.y < 0 || r.y > ship.y - 40) continue;
        var s = Math.abs(r.x - ship.x) + (ship.y - r.y) * 0.4;
        if (s < bestScore) { bestScore = s; best = r; }
      }
      for (i = 0; i < drops.length; i++) {
        if (drops[i].y > H * 0.4) return drops[i].x;
      }
      return best ? best.x : W * 0.5 + Math.sin(t * 0.6) * W * 0.3;
    }

    // ---------- Damage, burning, explosion, respawn ----------
    function setHull(n) {
      ship.hp = n;
      if (hullEl) hullEl.textContent = n;
    }

    function damageShip() {
      gameSfx("damage");
      setHull(ship.hp - 1);
      ship.hurt = 1.2;
      shake(8, 0.3);
      burst(ship.x, ship.y, C.shot, 18);
      if (navigator.vibrate) navigator.vibrate(40);
      if (ship.hp <= 0) {
        // out of hull: catch fire and spin out
        ship.state = "burning";
        ship.timer = 0.95;
        ship.vx = (Math.random() - 0.5) * 80;
        ship.vy = -20;
        ship.spin = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 3);
        ship.hurt = 0;
      }
    }

    // Detailed graphics (with animations on): the ship goes up in a pixel-art
    // fireball (PixelLab frames played in order) and breaks into pieces of itself
    var booms = [];
    function boomOn() { return fancy() && !calm && animOn() && window.ggArt.boom.ball; }
    function boomShip() {
      var n = 6, start = Math.random() * Math.PI * 2, cuts = [], i;
      for (i = 0; i < n; i++) cuts.push(start + (i + (Math.random() - 0.5) * 0.5) * (Math.PI * 2 / n));
      var shards = cuts.map(function (a0, i) {
        var a1 = cuts[(i + 1) % n] + (i === n - 1 ? Math.PI * 2 : 0), mid = (a0 + a1) / 2, sp = 150 + Math.random() * 130;
        return { a0: a0, a1: a1, j0: 0.35 + Math.random() * 0.3, j1: 0.35 + Math.random() * 0.3,
          dx: 0, dy: 0, vx: Math.cos(mid) * sp + ship.vx * 0.5, vy: Math.sin(mid) * sp - 40, rot: ship.angle, spin: (Math.random() - 0.5) * 12 };
      });
      var bits = [];
      for (i = 0; i < 3; i++) bits.push({ a: Math.random() * Math.PI * 2, d: 14 + Math.random() * 16, at: 0.1 + i * 0.07, s: 0.45 + Math.random() * 0.25 });
      booms.push({ x: ship.x, y: ship.y, t: 0, rot: Math.random() * Math.PI * 2, shards: shards, bits: bits, sprite: window.ggArt.ship() });
    }
    function updateBooms(dt) {
      for (var i = booms.length - 1; i >= 0; i--) {
        var b = booms[i];
        b.t += dt;
        b.shards.forEach(function (sh) {
          sh.dx += sh.vx * dt; sh.dy += sh.vy * dt;
          sh.vx *= 0.97; sh.vy = sh.vy * 0.97 + 140 * dt;
          sh.rot += sh.spin * dt;
          if (b.t < 0.55 && Math.random() < dt * 30) puff(b.x + sh.dx, b.y + sh.dy, "fire", 0.4); // the pieces burn as they fly
        });
        if (b.t > 1.5) booms.splice(i, 1);
      }
    }

    function powerUp() {
      powered = true;
      power = 6;
      ship.triple = Math.max(ship.triple, 6);
      ship.shield = Math.max(ship.shield, 6);
      sfx("charge");
      setTimeout(function () { if (!dead) sfx("success"); }, 450);
      shake(6, 0.5);
      scoreEl.classList.remove("is-over");
      void scoreEl.offsetWidth;
      scoreEl.classList.add("is-over");
      if (!powerEl) {
        powerEl = document.createElement("p");
        powerEl.className = "field__power";
        powerEl.setAttribute("role", "status");
        field.appendChild(powerEl);
      }
      powerEl.textContent = window.ggLang ? window.ggLang.t("My power is over 9000!", "Ma puissance dépasse 9000!") : "My power is over 9000!";
      powerEl.classList.remove("is-on");
      void powerEl.offsetWidth;
      powerEl.classList.add("is-on");
      setTimeout(function () { if (powerEl) powerEl.classList.remove("is-on"); }, 3200);
    }
    // the aura: a flickering blaze around the ship with sparks rising off it
    function drawPower(dark) {
      if (power <= 0 || ship.state !== "alive") return;
      var k = Math.min(1, power / 1.2) * Math.min(1, (6 - power) * 4), x = ship.x, y = ship.y, now = t;
      if (animOn() && power > 4.6) focusLines(x, y, (power - 4.6) / 1.4, dark);
      ctx.save();
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      for (var layer = 0; layer < 3; layer++) {
        var R = (34 - layer * 8) * (1 + 0.08 * Math.sin(now * 18 + layer)), spikes = 14;
        ctx.beginPath();
        for (var i = 0; i <= spikes * 2; i++) {
          var a = (i / (spikes * 2)) * Math.PI * 2, out = i % 2 ? 0.72 : 1 + 0.25 * Math.sin(now * 23 + i * 1.7);
          var rr = R * out * (a > Math.PI ? 1 : 1.25); // taller flames upward
          var px = x + Math.cos(a + Math.PI / 2) * rr * 0.8, py = y - 4 + Math.sin(a + Math.PI / 2) * rr * (Math.sin(a + Math.PI / 2) < 0 ? 1.35 : 0.8);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.globalAlpha = k * [0.28, 0.4, 0.6][layer];
        ctx.fillStyle = ["#FFB300", "#FFD54A", "#FFF6C9"][layer];
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      if (Math.random() < 0.6) sparks.push({ x: x + (Math.random() - 0.5) * 40, y: y + 10, vx: (Math.random() - 0.5) * 30, vy: -120 - Math.random() * 120, life: 0.5, color: "#FFE066" });
    }

    function explodeShip() {
      gameSfx("explode");
      shake(13, 0.45);
      burst(ship.x, ship.y, C.shot, 46);
      burst(ship.x, ship.y, C.edge, 24);
      if (boomOn()) boomShip();
      else {
        rings.push({ x: ship.x, y: ship.y, r: 6, life: 0.6 });
        for (var i = 0; i < 14; i++) puff(ship.x, ship.y, "smoke", 1.4);
      }
      if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
      score = 0;
      scoreEl.textContent = 0;
      powered = false; power = 0;
      ship.state = "dead";
      ship.timer = 1.1;
      ship.angle = 0;
      ship.shield = 0;
      ship.triple = 0;
    }

    // A new ship warps in: a small portal opens on its spot, light gathers, the
    // ship builds up out of it (pixel by pixel in detailed graphics, scanned in
    // from the bottom in simple graphics), then a shield pulse and the portal closes.
    // With the Animations switch off (or reduced motion) it just flies in, blinking.
    var RS_BUILD0 = 0.22, RS_BUILT = 0.8, RS_DONE = 1.1;
    function easeOutBack(k) { var c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }
    function respawnShip() {
      ship.state = "respawn";
      ship.timer = 0;
      ship.x = W * 0.5;
      setHull(HULL);
      ship.fx = !calm && animOn();
      if (ship.fx) {
        ship.y = shipHome();
        ship.angle = 0;
        ship.hurt = 0;
        ship.built = false;
        ship.bits = fancy() ? shipBits() : null;
        gameSfx("portalOpen", { gain: 0.5 });
        return;
      }
      ship.fromY = H + 50;
      ship.y = ship.fromY;
      ship.hurt = 2.4; // blinks, and can't be hit, while it settles in
    }

    // the ship's picture cut into small squares, each starting somewhere around
    // the portal and flying into its place
    function shipBits() {
      var sp = window.ggArt.ship(), W0 = 42, H0 = 42 * sp.h / sp.w, cell = 6, bits = [];
      var g = sp.c.getContext("2d"), data = g.getImageData(0, 0, sp.c.width, sp.c.height).data, k = sp.c.width / W0;
      for (var y = 0; y < H0; y += cell) for (var x = 0; x < W0; x += cell) {
        var sx = Math.floor(x * k), sy = Math.floor(y * k), sw = Math.ceil(Math.min(cell, W0 - x) * k), sh = Math.ceil(Math.min(cell, H0 - y) * k), seen = false;
        for (var j = sy; j < sy + sh && !seen; j += 2) for (var i = sx; i < sx + sw; i += 2) if (data[(j * sp.c.width + i) * 4 + 3] > 20) { seen = true; break; }
        if (!seen) continue;
        var a = Math.random() * Math.PI * 2, d = 45 + Math.random() * 60;
        bits.push({ sp: sp, sx: sx, sy: sy, sw: sw, sh: sh, x: x - W0 / 2, y: y - H0 / 2, w: Math.min(cell, W0 - x), h: Math.min(cell, H0 - y),
          fx: Math.cos(a) * d, fy: Math.sin(a) * d, at: RS_BUILD0 + Math.random() * 0.32, dur: 0.24 + Math.random() * 0.1 });
      }
      return bits;
    }

    // light gathering into the portal, then the finished ship's shield pulse
    function updateRespawn(dt) {
      ship.timer += dt;
      var t = ship.timer;
      if (t < RS_BUILT && Math.random() < dt * 40) {
        var a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 30, life = 0.3 + Math.random() * 0.15;
        sparks.push({ x: ship.x + Math.cos(a) * d, y: ship.y + Math.sin(a) * d, vx: -Math.cos(a) * d / life, vy: -Math.sin(a) * d / life,
          life: life, color: Math.random() < 0.5 ? C.cockpit : C.shield });
      }
      if (!ship.built && t >= RS_BUILT) {
        ship.built = true;
        gameSfx("respawn");
        rings.push({ x: ship.x, y: ship.y, r: 12, life: 0.45, max: 0.45, speed: 110, width: 2.5, color: C.shield });
        burst(ship.x, ship.y, C.shield, 12);
      }
      if (t >= RS_DONE) {
        ship.state = "alive";
        ship.fx = false;
        ship.bits = null;
        ship.hurt = 1.4; // a short blink while it can't be hit yet
      }
    }

    function puff(x, y, kind, power) {
      var a = Math.random() * Math.PI * 2, sp = (kind === "fire" ? 30 : 18) * (power || 1);
      smoke.push({
        x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === "fire" ? 10 : 25),
        life: kind === "fire" ? 0.35 : 0.9 + Math.random() * 0.5, max: 0,
        size: kind === "fire" ? 3 + Math.random() * 3 : 4 + Math.random() * 4, kind: kind, rot: Math.random() * 6.3
      });
      smoke[smoke.length - 1].max = smoke[smoke.length - 1].life;
    }

    function updateShipLife(dt) {
      if (ship.state === "burning") {
        ship.x += ship.vx * dt;
        ship.y += ship.vy * dt;
        ship.vy += 90 * dt;
        ship.angle += ship.spin * dt;
        if (!calm) { puff(ship.x, ship.y, "fire", 1); puff(ship.x, ship.y, "fire", 1); puff(ship.x, ship.y, "smoke", 1); }
        ship.timer -= dt;
        if (ship.timer <= 0) explodeShip();
      } else if (ship.state === "dead") {
        ship.timer -= dt;
        if (ship.timer <= 0) respawnShip();
      } else if (ship.state === "landing") {
        updateLanding(dt);
      } else if (ship.state === "respawn" && ship.fx) {
        updateRespawn(dt);
      } else if (ship.state === "respawn") {
        ship.timer += dt;
        var k = Math.min(1, ship.timer / 0.8);
        var c = 1.7, e = 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); // ease out with a small overshoot
        ship.y = ship.fromY + (shipHome() - ship.fromY) * e;
        if (k >= 1) {
          ship.state = "alive";
          gameSfx("respawn");
        }
      } else if (ship.hp < HULL && !calm) {
        // a damaged ship trails smoke, and fire on its last hit
        smokeTimer -= dt;
        if (smokeTimer <= 0) {
          smokeTimer = ship.hp === 1 ? 0.04 : 0.09;
          puff(ship.x + 8, ship.y + 6, "smoke", 0.6);
          if (ship.hp === 1) puff(ship.x + 8, ship.y + 4, "fire", 0.5);
        }
      }
      for (var i = smoke.length - 1; i >= 0; i--) {
        var m = smoke[i];
        m.x += m.vx * dt; m.y += m.vy * dt;
        m.vx *= 0.97; m.vy *= 0.97;
        m.life -= dt;
        if (m.kind === "smoke") m.size += 10 * dt;
        if (m.life <= 0) smoke.splice(i, 1);
      }
      for (i = rings.length - 1; i >= 0; i--) {
        rings[i].r += (rings[i].speed || 260) * dt;
        rings[i].life -= dt;
        if (rings[i].life <= 0) rings.splice(i, 1);
      }
      for (i = glints.length - 1; i >= 0; i--) {
        glints[i].y += glints[i].vy * dt;
        glints[i].life -= dt;
        if (glints[i].life <= 0) glints.splice(i, 1);
      }
    }

    // ---------- Landing after a warp jump ----------
    // warp.js flies the ship out of the portal and hands it over here. It comes
    // in fast, fires its thrusters to brake, swings round to face up with a
    // little wobble, and touches down in a puff of dust. No shooting until then.
    window.ggShipLand = function (v) {
      if (!ship || calm) return false;
      var rect = field.getBoundingClientRect();
      var a = v.angle + Math.PI / 2; // warp angles point along the flight; here 0 is nose up
      a = Math.atan2(Math.sin(a), Math.cos(a));
      var speed = Math.hypot(v.vx, v.vy), cap = 460, f = speed > cap ? cap / speed : 1;
      ship.state = "landing";
      ship.angle = a;
      ship.hurt = 0;
      land = { t: 0, hx: ship.x, hy: ship.y, ox: v.x - rect.left - ship.x, oy: v.y - rect.top - ship.y,
        vx: v.vx * f, vy: v.vy * f, a: a, va: 0, touched: false, exhaust: 0 };
      ship.x = land.hx + land.ox;
      ship.y = land.hy + land.oy;
      bullets.length = 0;
      burst(ship.x, ship.y, C.cockpit, 10);
      window.ggWarping = false;
      kick();
      return true;
    };

    function updateLanding(dt) {
      var L = land;
      L.t += dt;
      // springs: the ship settles on its spot and its nose swings round to face up
      L.vx += (-90 * L.ox - 11 * L.vx) * dt; L.ox += L.vx * dt;
      L.vy += (-90 * L.oy - 11 * L.vy) * dt; L.oy += L.vy * dt;
      L.va += (-34 * L.a - 6.2 * L.va) * dt; L.a += L.va * dt; // a slower swing, so you see it turn and wobble upright
      ship.x = L.hx + L.ox;
      ship.y = L.hy + L.oy;
      ship.angle = L.a;
      // braking thrusters: puffs blow out of the engine while it turns
      L.exhaust -= dt;
      if (L.t < 0.75 && L.exhaust <= 0) {
        L.exhaust = fancy() ? 0.012 : 0.022; // detailed graphics: a thicker pixel plume
        var ex = -Math.sin(ship.angle), ey = Math.cos(ship.angle); // the way the engine points
        var power = 1 - L.t / 0.75;
        smoke.push({ x: ship.x + ex * 15, y: ship.y + ey * 15,
          vx: ex * (90 + Math.random() * 60) * power + (Math.random() - 0.5) * 30,
          vy: ey * (90 + Math.random() * 60) * power + (Math.random() - 0.5) * 30,
          life: 0.45, max: 0.45, size: 2 + Math.random() * 2.5, kind: L.t < 0.3 ? "fire" : "smoke" });
      }
      if (!L.touched && L.t > 0.4 && (L.t > 0.7 || (Math.abs(L.a) < 0.12 && Math.hypot(L.ox, L.oy) < 6))) {
        L.touched = true;
        touchdown(ship.x, ship.y + 12);
      }
      if (L.t > 1.2 && L.touched) {
        ship.state = "alive";
        ship.angle = 0;
        land = null;
        fireTimer = 0.3; // a short breath, then it opens fire
      }
    }

    // Detailed graphics: the landing leaves more behind it: a squashed shockwave
    // rolling along the ground, a flash of light, a scorch mark that fades, and a
    // thicker cloud of pixel dust
    var landFx = [];
    var BLUE = { core: "235,250,255", mid: "110,220,255", edge: "39,90,230", fade: "20,40,120" };
    function touchdown(x, y) {
      sfx("land");
      shake(3, 0.15);
      if (fancy()) {
        landFx.push({ x: x, y: y, t: 0 });
        for (var d = 0; d < 10; d++) {
          var sd = d % 2 ? 1 : -1, spd = 40 + Math.random() * 120;
          smoke.push({ x: x + sd * Math.random() * 14, y: y - Math.random() * 4, vx: sd * spd, vy: -6 - Math.random() * 22,
            life: 0.8 + Math.random() * 0.5, max: 1.3, size: 4 + Math.random() * 4, kind: "smoke", rot: Math.random() * 6.3 });
        }
      }
      // a flat shockwave along the "ground" and a quick pulse around the ship
      rings.push({ x: x, y: y, r: 8, life: 0.55, max: 0.55, sy: 0.3, speed: 330, width: 2.5, color: C.shot });
      rings.push({ x: x, y: y - 12, r: 4, life: 0.35, max: 0.35, speed: 150, width: 2, color: C.cockpit });
      var i, a, sp;
      // dust rolls out to both sides
      for (i = 0; i < 12; i++) {
        var side = i % 2 ? 1 : -1;
        sp = 50 + Math.random() * 90;
        smoke.push({ x: x + side * Math.random() * 8, y: y + (Math.random() - 0.5) * 4,
          vx: side * sp, vy: -Math.random() * 18, life: 0.7 + Math.random() * 0.4, max: 1.1,
          size: 3 + Math.random() * 3, kind: "smoke" });
      }
      // sparks skid along the ground, a few kick up
      for (i = 0; i < 16; i++) {
        a = (i % 2 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.5;
        sp = 130 + Math.random() * 150;
        sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.4 - 10, life: 0.35 + Math.random() * 0.3, color: i % 3 ? C.shot : C.cockpit });
      }
      for (i = 0; i < 5; i++) {
        a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
        sp = 70 + Math.random() * 80;
        sparks.push({ x: x, y: y - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, color: C.shield });
      }
      // and a few twinkles drift up around it
      for (i = 0; i < 6; i++) {
        glints.push({ x: x + (Math.random() - 0.5) * 70, y: y - 10 - Math.random() * 30, vy: -14 - Math.random() * 16,
          life: 0.5 + Math.random() * 0.5, max: 1, size: 3 + Math.random() * 3.5, color: i % 2 ? C.cockpit : C.shield });
        glints[glints.length - 1].max = glints[glints.length - 1].life;
      }
    }

    // ---------- Update ----------
    function update(dt) {
      t += dt;
      shakeTime = Math.max(0, shakeTime - dt);
      muzzle = Math.max(0, muzzle - dt);

      if (control === "player" && performance.now() - lastInput > 3500) control = "auto";
      updateShipLife(dt);
      updateBreaks(dt);
      updateBooms(dt);
      for (var lf = landFx.length - 1; lf >= 0; lf--) { landFx[lf].t += dt; if (landFx[lf].t > 1.8) landFx.splice(lf, 1); }
      // while the warp ship is still flying in, this one holds still and holds fire
      var alive = ship.state === "alive" && !window.ggWarping;
      var dozing = alive && !attack && !pending && performance.now() - lastStir > NAP_AFTER * 1000;
      if (dozing && !nap.on) { nap.on = true; nap.zt = 1.2; }
      else if (!dozing && nap.on) { nap.on = false; nap.bang = 0.8; sfx("blip"); } // awake!
      nap.k += ((nap.on ? 1 : 0) - nap.k) * Math.min(1, dt * (nap.on ? 0.9 : 7));
      nap.bang = Math.max(0, nap.bang - dt);
      if (nap.on) {
        nap.zt -= dt;
        if (nap.zt <= 0) { nap.zt = 1.15; nap.zs.push({ x: ship.x + 12, y: ship.y - 20, t: 0, big: nap.zs.length % 2 }); }
      }
      for (var zi = nap.zs.length - 1; zi >= 0; zi--) { nap.zs[zi].t += dt; if (nap.zs[zi].t > 2.6) nap.zs.splice(zi, 1); }
      if (pending && alive && !attack) { var waiting = pending; pending = null; if (!waiting.open) startAttack(waiting); }

      if (attack) {
        attack.t += dt;
        var k = Math.min(1, attack.t / attack.dur);
        var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // ease in and out
        ship.x = attack.fx + (attack.tx - attack.fx) * e;
        ship.y = attack.fy + (attack.ty - attack.fy) * e;
        if (attack.p.open) {
          attack.after -= dt;
          if (attack.after <= 0) { attack = null; control = "auto"; }
        }
      }

      var dx = 0, dy = 0, speed = 320;
      if (attack || !alive) { dx = 0; } else {
      if (keys.left) dx -= 1;
      if (keys.right) dx += 1;
      if (keys.up) dy -= 1;
      if (keys.down) dy += 1;
      if (control === "player" && (dx || dy)) {
        var len = Math.hypot(dx, dy);
        ship.x += (dx / len) * speed * dt;
        ship.y += (dy / len) * speed * dt;
      } else if (control === "player" && pointer.inside) {
        var tx = pointer.x - ship.x, ty = pointer.y + 34 - ship.y;
        var dist = Math.hypot(tx, ty);
        if (dist > 1) {
          var step = Math.min(dist, 620 * dt);
          ship.x += (tx / dist) * step;
          ship.y += (ty / dist) * step;
        }
      } else if (nap.on) { // asleep: settles on its spot, rising and falling slowly
        var rest = shipHome() + Math.sin(t * 0.8) * 3;
        ship.y += (rest - ship.y) * Math.min(1, dt * 1.5);
      } else {
        var goal = autopilotTarget();
        var mx = goal - ship.x;
        ship.x += Math.max(-220 * dt, Math.min(220 * dt, mx));
        var home = shipHome() + Math.sin(t * 1.4) * 6;
        ship.y += (home - ship.y) * Math.min(1, dt * 2);
      }
      }
      if (alive) {
        ship.x = Math.min(Math.max(ship.x, 20), W - 20);
        ship.y = Math.min(Math.max(ship.y, H * 0.12), H - 30);
      }
      ship.shield = Math.max(0, ship.shield - dt);
      ship.triple = Math.max(0, ship.triple - dt);
      power = Math.max(0, power - dt);
      ship.hurt = Math.max(0, ship.hurt - dt);
      ship.bonk = Math.max(0, (ship.bonk || 0) - dt);

      // Fires on its own, always
      fireTimer -= dt;
      var inPosition = attack && attack.t >= attack.dur && !attack.p.open && !attack.p.hidden && attack.p.cracking == null;
      if (attack && attack.beam && alive) updateBeam(attack, dt, inPosition);
      if (fireTimer <= 0 && alive && !nap.on && (!attack || (inPosition && !attack.beam))) {
        fireTimer = inPosition ? 0.08 : 0.22;
        muzzle = 0.05;
        var mine = control === "player" || !!inPosition;
        sfx("shoot", mine ? null : { gain: 0.22 });
        bullets.push({ x: ship.x, y: ship.y - 16, vx: 0, vy: -560, mine: mine });
        if (ship.triple > 0) {
          bullets.push({ x: ship.x - 6, y: ship.y - 12, vx: -120, vy: -540, mine: mine });
          bullets.push({ x: ship.x + 6, y: ship.y - 12, vx: 120, vy: -540, mine: mine });
        }
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        if (rocks.length < 9 && !nap.on) spawnRock();
        spawnTimer = 0.9 + Math.random() * 0.8;
      }

      var i, j, b, r, p;
      // Shots keep going until they leave the top of the screen
      for (i = bullets.length - 1; i >= 0; i--) {
        b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -30 || b.x < -30 || b.x > W + 30) { bullets.splice(i, 1); continue; }
        // Only your shots crack the projects; the autopilot's fly past them
        if (b.mine) {
          for (j = 0; j < projects.length; j++) {
            p = projects[j];
            if (p.open || p.hidden || p.cracking != null) continue;
            if (Math.hypot(b.x - p.x, b.y - p.y) < p.r) {
              bullets.splice(i, 1);
              impacts.push({ x: b.x, y: b.y, life: 0.16 });
              p.hp -= 1;
              p.flash = 0.08;
              p.jitter = 0.12;
              sfx("hit");
              burst(b.x, b.y, C.edge, 4);
              if (p.hp <= 0) crack(p);
              break;
            }
          }
        }
      }

      for (i = rocks.length - 1; i >= 0; i--) {
        r = rocks[i];
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.rot += r.spin * dt;
        r.flash = Math.max(0, r.flash - dt);
        if (r.x < r.r || r.x > W - r.r) r.vx *= -1;
        if (r.y > H + r.r + 10) { rocks.splice(i, 1); continue; }
        for (j = bullets.length - 1; j >= 0; j--) {
          b = bullets[j];
          if (Math.hypot(b.x - r.x, b.y - r.y) < r.r) {
            bullets.splice(j, 1);
            if (r.y > 0) impacts.push({ x: b.x, y: b.y, life: 0.12 });
            r.hp -= 1;
            r.flash = 0.08;
            if (r.hp <= 0) break;
          }
        }
        if (r.hp <= 0) { smash(i, true); continue; }
        if (alive && !nap.on && Math.hypot(ship.x - r.x, ship.y - r.y) < r.r + ship.r * 0.75) {
          if (ship.shield > 0) {
            smash(i, true);
          } else if (ship.hurt <= 0 && !attack) { // safe while flying to a clicked asteroid
            smash(i, false);
            damageShip();
          }
        }
      }

      for (i = drops.length - 1; i >= 0; i--) {
        var d = drops[i];
        d.y += (d.type === "life" ? 55 : 70) * dt; // the heart falls a little slower, so it can be caught
        d.t += dt;
        if (d.y > H + 20) { drops.splice(i, 1); continue; }
        if (alive && Math.hypot(ship.x - d.x, ship.y - d.y) < ship.r + 12) {
          drops.splice(i, 1);
          if (d.type === "life") { heal(d); continue; }
          if (d.type === "triple") ship.triple = 8; else ship.shield = 6;
          gameSfx("power");
          burst(d.x, d.y, d.type === "triple" ? C.shot : C.shield, 12);
        }
      }
      for (i = floats.length - 1; i >= 0; i--) {
        floats[i].t += dt;
        if (floats[i].t > 1.1) floats.splice(i, 1);
      }

      projects.forEach(function (p) {
        p.rot += p.spin * dt;
        p.flash = Math.max(0, p.flash - dt);
        p.jitter = Math.max(0, p.jitter - dt);
        // drift around its spot; an open card holds still so it's easy to click
        if (!p.open) {
          var sway = W < 760 ? 0.4 : 1;
          p.ox = Math.sin(t * p.wx + p.px) * p.ax * sway;
          p.oy = Math.cos(t * p.wy + p.py) * p.ay * sway;
          p.el.style.setProperty("--fx", p.ox.toFixed(1) + "px");
          p.el.style.setProperty("--fy", p.oy.toFixed(1) + "px");
        }
        p.x = p.bx + p.ox;
        p.y = p.by + p.oy;
      });

      for (i = impacts.length - 1; i >= 0; i--) {
        impacts[i].life -= dt;
        if (impacts[i].life <= 0) impacts.splice(i, 1);
      }
      for (i = sparks.length - 1; i >= 0; i--) {
        var s = sparks[i];
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vx *= 0.96; s.vy *= 0.96;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (i = chunks.length - 1; i >= 0; i--) {
        var c = chunks[i];
        c.x += c.vx * dt; c.y += c.vy * dt;
        c.vx *= 0.97; c.vy = c.vy * 0.97 + 120 * dt;
        c.rot += c.spin * dt;
        c.life -= dt;
        if (c.life <= 0) chunks.splice(i, 1);
      }
    }

    // ---------- Drawing ----------
    function polygon(x, y, r, rot, points) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (var i = 0; i < points.length; i++) {
        var a = (i / points.length) * Math.PI * 2;
        var rr = r * points[i];
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
    }

    // A broken project rock: light pouring out of the middle, and the pieces of
    // the rock itself (cut from the same picture) tumbling away with hot edges
    function wedge(sh, R) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sh.a0 + 0.16) * R * sh.j0, Math.sin(sh.a0 + 0.16) * R * sh.j0);
      ctx.lineTo(Math.cos(sh.a0) * R, Math.sin(sh.a0) * R);
      ctx.arc(0, 0, R, sh.a0, sh.a1);
      ctx.lineTo(Math.cos(sh.a1 - 0.16) * R * sh.j1, Math.sin(sh.a1 - 0.16) * R * sh.j1);
      ctx.closePath();
    }
    function glowAt(x, y, R, a, dark) {
      if (a <= 0 || R <= 0) return;
      ctx.save();
      if (dark) ctx.globalCompositeOperation = "lighter";
      var g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, "rgba(255,250,235," + (dark ? 0.95 : 0.85) * a + ")");
      g.addColorStop(0.4, "rgba(255,190,90," + 0.6 * a + ")");
      g.addColorStop(1, "rgba(255,140,40,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // The card forming: the point of light stretches into a line as wide as the
    // card, then the line splits into the card's top and bottom edges, which open
    // apart. Glints catch the corners once it's whole. Timed with the CSS above.
    function formCard(b, cx, cy, dark) {
      var ft = b.t - MEET;
      if (ft > 0.85) return;
      var k1 = Math.min(1, ft / 0.2), k2 = Math.max(0, Math.min(1, (ft - 0.2) / 0.35));
      var lw = b.cw * (1 - Math.pow(1 - k1, 3)), half = (b.ch / 2) * (1 - Math.pow(1 - k2, 3));
      var a = ft < 0.55 ? 1 : Math.max(0, 1 - (ft - 0.55) / 0.25);
      ctx.save();
      if (dark) ctx.globalCompositeOperation = "lighter";
      ctx.shadowColor = dark ? "rgba(255,214,150,0.95)" : "rgba(242,163,58,0.9)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = dark ? "rgba(255,248,230," + a + ")" : "rgba(242,163,58," + a + ")";
      ctx.fillRect(Math.round(cx - lw / 2), Math.round(cy - half - 1.5), Math.round(lw), 3);
      if (half > 1) {
        ctx.fillRect(Math.round(cx - lw / 2), Math.round(cy + half - 1.5), Math.round(lw), 3);
        ctx.globalAlpha = 0.6;
        ctx.fillRect(Math.round(cx - lw / 2 - 1), Math.round(cy - half), 2, Math.round(half * 2));
        ctx.fillRect(Math.round(cx + lw / 2 - 1), Math.round(cy - half), 2, Math.round(half * 2));
        ctx.globalAlpha = 1;
      }
      // the four corners glint as it finishes
      var g = Math.max(0, Math.min(1, (ft - 0.45) / 0.15)) * Math.max(0, 1 - (ft - 0.6) / 0.25);
      if (g > 0) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c, i) {
        var gx = cx + c[0] * b.cw / 2, gy = cy + c[1] * b.ch / 2, len = (6 + 7 * g) * (i % 2 ? 0.8 : 1);
        ctx.globalAlpha = g;
        ctx.fillRect(Math.round(gx - len), Math.round(gy - 1), Math.round(len * 2), 2);
        ctx.fillRect(Math.round(gx - 1), Math.round(gy - len), 2, Math.round(len * 2));
      });
      ctx.restore();
    }

    function drawBreaks(art) {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      breaks.forEach(function (b) {
        var sp = art ? pick(art.rocksBig, b.art) : null;
        var mx = b.x + b.tx, my = b.y + b.ty;
        // a quick flash where it broke, then light gathering where the pieces will meet
        glowAt(b.x, b.y, b.r * (0.6 + 1.2 * Math.min(1, b.t / 0.2)), Math.max(0, 1 - b.t / 0.2), dark);
        var gather = b.t < OUT ? 0 : b.t < MEET ? Math.pow((b.t - OUT) / (MEET - OUT), 2) : Math.max(0, 1 - (b.t - MEET) / 0.18);
        glowAt(mx, my, b.r * (b.t < MEET ? 0.4 + 0.9 * gather : 0.9), gather, dark);
        if (b.t >= MEET) { formCard(b, mx, my, dark); return; } // the pieces have become the card
        var R = b.r * 1.4;
        b.shards.forEach(function (sh) {
          var scale = 1 - 0.72 * sh.k, hot = Math.max(Math.max(0, 1 - b.t / 0.3), sh.k);
          ctx.save();
          ctx.translate(b.x + sh.dx, b.y + sh.dy);
          ctx.rotate(sh.rot);
          ctx.scale(scale, scale);
          ctx.save();
          wedge(sh, R);
          ctx.clip();
          if (sp) art.draw(ctx, sp, 0, 0, b.r * 2.3, b.rot);
          else {
            polygon(0, 0, b.r, b.rot, b.points);
            ctx.fillStyle = C.rock;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = C.edge;
            ctx.stroke();
            ctx.restore();
          }
          if (sh.k > 0) { // heating up as it's pulled in
            if (dark) ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = sh.k * 0.85;
            ctx.fillStyle = C.shot;
            ctx.fillRect(-R, -R, R * 2, R * 2);
          }
          ctx.restore();
          if (hot > 0) { // the broken edges glow
            ctx.globalAlpha = hot;
            ctx.strokeStyle = C.shot;
            ctx.lineWidth = 2.5 / scale;
            ctx.beginPath();
            ctx.moveTo(Math.cos(sh.a0) * b.r * 0.95, Math.sin(sh.a0) * b.r * 0.95);
            ctx.lineTo(Math.cos(sh.a0 + 0.16) * R * sh.j0, Math.sin(sh.a0 + 0.16) * R * sh.j0);
            ctx.lineTo(0, 0);
            ctx.lineTo(Math.cos(sh.a1 - 0.16) * R * sh.j1, Math.sin(sh.a1 - 0.16) * R * sh.j1);
            ctx.lineTo(Math.cos(sh.a1) * b.r * 0.95, Math.sin(sh.a1) * b.r * 0.95);
            ctx.stroke();
          }
          ctx.restore();
        });
      });
    }

    function drawLanding(art) {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      // while it comes in: brackets close in on the spot where it will land, blinking
      if (ship.state === "landing" && land && land.t < 0.55) {
        var k = Math.min(1, land.t / 0.35), gx = land.hx, gy = land.hy + 16, w = 34 - 14 * k;
        ctx.save();
        ctx.globalAlpha = (Math.floor(land.t * 14) % 2 ? 0.55 : 1) * (1 - Math.max(0, (land.t - 0.4) / 0.15));
        ctx.fillStyle = dark ? "#8FE3FF" : "#2747C9";
        [-1, 1].forEach(function (sd) {
          ctx.fillRect(Math.round(gx + sd * w - (sd > 0 ? 2 : 0)), gy - 6, 2, 8);
          ctx.fillRect(Math.round(gx + sd * w - (sd > 0 ? 6 : 0)), gy, 6, 2);
        });
        ctx.restore();
      }
      landFx.forEach(function (f) {
        var t = f.t;
        // scorch mark
        ctx.save();
        ctx.globalAlpha = 0.28 * Math.max(0, 1 - t / 1.8);
        ctx.fillStyle = dark ? "#000000" : "#2A3147";
        ctx.beginPath(); ctx.ellipse(f.x, f.y + 1, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        // flash of light under the ship
        var la = Math.max(0, 1 - t / 0.35);
        if (la > 0) {
          ctx.save();
          if (dark) ctx.globalCompositeOperation = "lighter";
          var g = ctx.createRadialGradient(f.x, f.y - 6, 0, f.x, f.y - 6, 46);
          g.addColorStop(0, "rgba(235,250,255," + 0.9 * la + ")");
          g.addColorStop(0.4, "rgba(110,220,255," + 0.5 * la + ")");
          g.addColorStop(1, "rgba(39,90,230,0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(f.x, f.y - 6, 46, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        // a pixel shockwave, squashed flat along the ground
        var ra = Math.max(0, 1 - t / 0.55);
        if (ra > 0 && art.boom.ring) {
          ctx.save();
          ctx.globalAlpha = ra;
          if (dark) ctx.globalCompositeOperation = "lighter";
          ctx.translate(f.x, f.y);
          ctx.scale(1, 0.28);
          art.draw(ctx, art.tinted(art.boom.ring, BLUE), 0, 0, 30 + t * 260, 0);
          ctx.restore();
        }
      });
    }

    // The explosion, frame by frame: a flash, a white-hot core, the fireball
    // billowing out, then grey smoke rising, with a shockwave, scattered fire
    // and the ship's pieces tumbling away
    var BOOM = [ // sprite, from, to (seconds), size from, size to
      ["flash", 0, 0.12, 0.5, 1.5], ["core", 0.04, 0.26, 0.7, 1.4], ["ball", 0.15, 0.45, 1.05, 1.5], ["billow", 0.3, 0.7, 1.25, 1.75]
    ];
    function drawBooms(art) {
      var B = art.boom, dark = document.documentElement.getAttribute("data-theme") === "dark", base = 64;
      booms.forEach(function (b) {
        var t = b.t;
        function frame(img, a, size, x, y, rot, add) {
          if (!img || a <= 0) return;
          ctx.save();
          ctx.globalAlpha = Math.min(1, a);
          if (add && dark) ctx.globalCompositeOperation = "lighter";
          art.draw(ctx, img, x, y, base * size, rot);
          ctx.restore();
        }
        // smoke that lingers and rises
        if (t > 0.45) for (var k = 0; k < 3; k++) {
          var st = t - 0.45 - k * 0.08;
          if (st > 0) frame(B.ash, 0.75 * Math.max(0, 1 - st / 0.9), 0.9 + st * 0.9, b.x + (k - 1) * 16, b.y - st * 34 - k * 6, b.rot + k, false);
        }
        // the shockwave
        frame(B.ring, 1 - t / 0.4, 0.5 + t * 6, b.x, b.y, b.rot, true);
        // the main fireball, crossfading through the frames
        BOOM.forEach(function (f) {
          if (t < f[1] || t > f[2]) return;
          var k = (t - f[1]) / (f[2] - f[1]), a = Math.min(1, k / 0.15) * Math.min(1, (1 - k) / 0.4);
          frame(B[f[0]], a, f[3] + (f[4] - f[3]) * k, b.x, b.y, b.rot, f[0] === "flash");
        });
        // little fireballs going off around it
        b.bits.forEach(function (q) {
          var k = (t - q.at) / 0.35;
          if (k < 0 || k > 1) return;
          frame(B.scatter, Math.min(1, k / 0.2) * (1 - k), q.s + k * 0.5, b.x + Math.cos(q.a) * q.d * (1 + k), b.y + Math.sin(q.a) * q.d * (1 + k), q.a, false);
        });
        frame(B.embers, Math.max(0, 1 - Math.abs(t - 0.3) / 0.3), 0.8 + t * 2.4, b.x, b.y, b.rot * 2, true);
        // the ship's pieces, tumbling away with hot edges, then gone
        var fade = Math.max(0, Math.min(1, (1.2 - t) / 0.5)), R = 28, hot = Math.max(0, 1 - t / 0.7);
        b.shards.forEach(function (sh) {
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.translate(b.x + sh.dx, b.y + sh.dy);
          ctx.rotate(sh.rot);
          ctx.save();
          wedge(sh, R);
          ctx.clip();
          art.draw(ctx, b.sprite, 0, 0, 42, 0);
          ctx.restore();
          if (hot > 0) {
            ctx.globalAlpha = fade * hot;
            ctx.strokeStyle = "#FFB347";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(sh.a0 + 0.16) * R * sh.j0, Math.sin(sh.a0 + 0.16) * R * sh.j0);
            ctx.lineTo(0, 0);
            ctx.lineTo(Math.cos(sh.a1 - 0.16) * R * sh.j1, Math.sin(sh.a1 - 0.16) * R * sh.j1);
            ctx.stroke();
          }
          ctx.restore();
        });
      });
    }

    function drawProject(p) {
      if (p.open || p.hidden) return;
      var jx = p.jitter > 0 ? (Math.random() - 0.5) * 4 : 0;
      var jy = p.jitter > 0 ? (Math.random() - 0.5) * 4 : 0;
      var y = p.y;
      if (fancy()) {
        var art = window.ggArt, sp = pick(art.rocksBig, p.art);
        art.draw(ctx, sp, p.x + jx, y + jy, p.r * 2.3, p.rot);
        if (p.flash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5; art.draw(ctx, sp, p.x + jx, y + jy, p.r * 2.3, p.rot); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
        ctx.save();
        ctx.translate(p.x + jx, y + jy);
        ctx.rotate(p.rot);
      } else {
      polygon(p.x + jx, y + jy, p.r, p.rot, p.points);
      ctx.fillStyle = p.flash > 0 ? C.edge : C.rock;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = C.edge;
      ctx.stroke();
      // a couple of craters
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(-p.r * 0.3, -p.r * 0.2, p.r * 0.16, 0, Math.PI * 2);
      ctx.moveTo(p.r * 0.28 + p.r * 0.11, p.r * 0.25);
      ctx.arc(p.r * 0.28, p.r * 0.25, p.r * 0.11, 0, Math.PI * 2);
      ctx.moveTo(p.r * 0.05 + p.r * 0.07, -p.r * 0.5);
      ctx.arc(p.r * 0.05, -p.r * 0.5, p.r * 0.07, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      }
      // cracks spread as it takes hits
      var n = Math.round((1 - p.hp / p.maxHp) * p.cracks.length);
      ctx.strokeStyle = C.crack;
      ctx.lineWidth = 2;
      if (p.cracking != null) { // about to give way: every crack glows
        n = p.cracks.length;
        ctx.strokeStyle = C.shot;
        ctx.shadowColor = C.shot;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3;
      }
      for (var k = 0; k < n; k++) {
        var line = p.cracks[k];
        ctx.beginPath();
        for (var m = 0; m < line.length; m++) {
          var px = line[m][0] * p.r, py = line[m][1] * p.r;
          if (m === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawRespawnBack(s, t) {
      var K = window.ggWarpKit, dark = document.documentElement.getAttribute("data-theme") === "dark";
      var open = t < 0.3 ? easeOutBack(t / 0.3) : t < RS_BUILT ? 1 : Math.max(0, 1 - (t - RS_BUILT) / (RS_DONE - RS_BUILT));
      if (K && open > 0) K.drawPortal(ctx, s.x, s.y + 2, 27 * open, t * 7, dark, false);
    }
    function drawRespawnFront(s, t) {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      if (!s.bits && t >= RS_BUILD0 && t < RS_BUILT) { // simple graphics: the line scanning the ship in
        var k = (t - RS_BUILD0) / (RS_BUILT - RS_BUILD0), y = s.y + 20 - 46 * k;
        ctx.save();
        ctx.shadowColor = C.cockpit;
        ctx.shadowBlur = 10;
        ctx.fillStyle = C.cockpit;
        ctx.fillRect(s.x - 20, y - 1, 40, 2);
        ctx.restore();
      }
      var fl = t >= RS_BUILT ? Math.max(0, 1 - (t - RS_BUILT) / 0.25) : 0; // a flash as it's finished
      if (fl > 0) {
        ctx.save();
        if (dark) ctx.globalCompositeOperation = "lighter";
        var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 34);
        g.addColorStop(0, "rgba(235,250,255," + 0.85 * fl + ")");
        g.addColorStop(1, "rgba(110,220,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s.x, s.y, 34, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    function drawBits(s, t) {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      s.bits.forEach(function (b) {
        var k = Math.max(0, Math.min(1, (t - b.at) / b.dur));
        if (k <= 0) return;
        var e = 1 - Math.pow(1 - k, 3), x = b.x + b.fx * (1 - e), y = b.y + b.fy * (1 - e);
        ctx.globalAlpha = Math.min(1, k * 2);
        ctx.drawImage(b.sp.c, b.sx, b.sy, b.sw, b.sh, x, y, b.w, b.h);
        if (k < 1) { // each square glows white-hot until it lands
          ctx.globalAlpha = (1 - k) * 0.9;
          ctx.fillStyle = dark ? "#EAFBFF" : "#2E7FE0";
          ctx.fillRect(x, y, b.w, b.h);
        }
      });
      ctx.globalAlpha = 1;
    }

    function drawShip() {
      var s = ship;
      if (s.state === "dead") return;
      var rs = s.state === "respawn" && s.fx ? s.timer : -1; // warping in
      if (rs >= 0) {
        drawRespawnBack(s, rs);
        if (rs < RS_BUILD0) return;
        if (rs < RS_BUILT && s.bits) { // detailed graphics: the squares flying into place
          ctx.save();
          ctx.translate(s.x, s.y);
          drawBits(s, rs);
          ctx.restore();
          drawRespawnFront(s, rs);
          return;
        }
      }
      if (s.hurt > 0 && Math.floor(s.hurt * 10) % 2 === 0) return;
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.angle) ctx.rotate(s.angle);
      if (nap.k > 0.01) ctx.rotate(-0.32 * nap.k); // nodding off
      if (s.bonk > 0) { // a wizard's staff just knocked it: it rocks, and keeps sleeping
        var bk = s.bonk / 0.5;
        ctx.rotate(Math.sin((1 - bk) * 24) * 0.22 * bk * s.bonkDir);
      }
      if (rs >= RS_BUILD0 && rs < RS_BUILT) { // simple graphics: scanned in from the bottom up
        var sk = (rs - RS_BUILD0) / (RS_BUILT - RS_BUILD0);
        ctx.beginPath(); ctx.rect(-30, 20 - 46 * sk, 60, 46 * sk + 4); ctx.clip();
      }
      if (s.state === "burning") ctx.globalAlpha = 0.6 + Math.random() * 0.4;
      if (fancy()) {
        var art = window.ggArt, boost = s.state === "landing" && land ? 1 + 1.6 * Math.max(0, 1 - land.t / 0.7) : 1;
        var fl = (calm ? 1 : 0.75 + Math.random() * 0.5) * boost * (1 - 0.8 * nap.k);
        ctx.globalCompositeOperation = "lighter";
        var g = ctx.createRadialGradient(0, 22, 0, 0, 22, 10 * fl);
        g.addColorStop(0, "rgba(255,210,120,0.85)");
        g.addColorStop(1, "rgba(255,120,40,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 22, 10 * fl, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        if (muzzle > 0) {
          ctx.fillStyle = C.shot;
          ctx.globalAlpha = muzzle / 0.05;
          ctx.beginPath(); ctx.arc(0, -22, 4, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = s.state === "burning" ? 0.8 : 1;
        }
        art.draw(ctx, art.ship(), 0, 0, 42, 0);
        if (s.shield > 0) {
          ctx.strokeStyle = C.shield;
          ctx.globalAlpha = s.shield < 1.5 && Math.floor(s.shield * 8) % 2 === 0 ? 0.3 : 0.85;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
        if (rs >= 0) drawRespawnFront(s, rs);
        return;
      }
      if (muzzle > 0) {
        ctx.fillStyle = C.shot;
        ctx.globalAlpha = muzzle / 0.05;
        ctx.beginPath(); ctx.arc(0, -20, 4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      var flicker = (calm ? 1 : 0.75 + Math.random() * 0.5) * (1 - 0.8 * nap.k);
      if (s.state === "landing" && land) flicker *= 1 + 1.6 * Math.max(0, 1 - land.t / 0.7);
      ctx.fillStyle = C.shot;
      ctx.beginPath(); ctx.moveTo(-5, 12); ctx.lineTo(0, 12 + 12 * flicker); ctx.lineTo(5, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.shade;
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(16, 10); ctx.lineTo(16, 14); ctx.lineTo(0, 9); ctx.lineTo(-16, 14); ctx.lineTo(-16, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.ship;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(6, -2); ctx.lineTo(6, 13); ctx.lineTo(-6, 13); ctx.lineTo(-6, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.cockpit;
      ctx.beginPath(); ctx.ellipse(0, -4, 2.6, 5, 0, 0, Math.PI * 2); ctx.fill();
      if (s.shield > 0) {
        ctx.strokeStyle = C.shield;
        ctx.globalAlpha = s.shield < 1.5 && Math.floor(s.shield * 8) % 2 === 0 ? 0.3 : 0.85;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      if (rs >= 0) drawRespawnFront(s, rs);
    }

    // the heart in pixel art (drawn here, 13 x 12): outline, red, a darker
    // shade on the right and a shine on the top left
    var HEART = [
      "..XXX...XXX..",
      ".XRRRX.XRRRX.",
      "XRWWRRXRRRRRX",
      "XRWRRRRRRRRRX",
      "XRRRRRRRRRRDX",
      "XRRRRRRRRRRDX",
      ".XRRRRRRRRDX.",
      "..XRRRRRRDX..",
      "...XRRRRDX...",
      "....XRRDX....",
      ".....XDX.....",
      "......X......"
    ];
    var heartArt = null;
    function heartSprite() {
      if (heartArt) return heartArt;
      var c = document.createElement("canvas"), g = c.getContext("2d"), INKS = { X: "#2A0F1A", R: "#FF4D6D", D: "#C9184A", W: "#FFD6DE" };
      c.width = 13; c.height = 12;
      HEART.forEach(function (row, y) {
        for (var x = 0; x < row.length; x++) if (INKS[row[x]]) { g.fillStyle = INKS[row[x]]; g.fillRect(x, y, 1, 1); }
      });
      return (heartArt = c);
    }
    function drawLife(d) {
      var pulse = calm ? 1 : 1 + Math.sin(d.t * 5) * 0.1, bob = calm ? 0 : Math.sin(d.t * 3) * 1.5;
      if (fancy()) {
        var glow = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, 24 * pulse);
        glow.addColorStop(0, "rgba(255,77,109,0.5)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.save();
        if (document.documentElement.getAttribute("data-theme") === "dark") ctx.globalCompositeOperation = "lighter";
        else ctx.globalAlpha = 0.6;
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(d.x, d.y, 24 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        var px = Math.round(2 * pulse * 4) / 4; // 2 screen pixels per art pixel, breathing a little
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(heartSprite(), Math.round(d.x - 6.5 * px), Math.round(d.y + bob - 6 * px), 13 * px, 12 * px);
        ctx.restore();
        return;
      }
      // simple graphics: a ring with a heart in it, like the other power-ups
      ctx.save();
      ctx.translate(d.x, d.y + bob);
      ctx.strokeStyle = "#FF4D6D";
      ctx.fillStyle = "#FF4D6D";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 10 * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 4.5);
      ctx.bezierCurveTo(-7, -0.5, -4.5, -6.5, 0, -2.8);
      ctx.bezierCurveTo(4.5, -6.5, 7, -0.5, 0, 4.5);
      ctx.fill();
      ctx.restore();
    }
    function drawFloats() {
      if (!floats.length) return;
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "700 18px " + getComputedStyle(document.body).fontFamily;
      ctx.lineWidth = 3;
      ctx.strokeStyle = document.documentElement.getAttribute("data-theme") === "dark" ? "rgba(10,14,28,0.8)" : "rgba(255,255,255,0.85)";
      floats.forEach(function (f) {
        var k = f.t / 1.1;
        ctx.globalAlpha = Math.min(1, f.t * 6) * (1 - k * k);
        ctx.fillStyle = "#FF4D6D";
        ctx.strokeText(f.text, f.x, f.y - k * 26);
        ctx.fillText(f.text, f.x, f.y - k * 26);
      });
      ctx.restore();
    }

    function drawDrop(d) {
      if (d.type === "life") return drawLife(d);
      var color = d.type === "triple" ? C.shot : C.shield;
      var pulse = calm ? 1 : 1 + Math.sin(d.t * 6) * 0.12;
      if (fancy()) { // Detailed graphics: the pixel orb, with a soft glow that breathes
        var art = window.ggArt, glow = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, 22 * pulse);
        glow.addColorStop(0, d.type === "triple" ? "rgba(255,170,60,0.45)" : "rgba(90,200,255,0.45)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.save();
        if (document.documentElement.getAttribute("data-theme") === "dark") ctx.globalCompositeOperation = "lighter";
        else ctx.globalAlpha = 0.6; // adding light to a light page would wash out
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(d.x, d.y, 22 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        art.draw(ctx, d.type === "triple" ? art.triple : art.shield, d.x, d.y + (calm ? 0 : Math.sin(d.t * 3) * 1.5), 24 * (1 + (pulse - 1) * 0.4), 0);
        return;
      }
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 9 * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = color;
      if (d.type === "triple") {
        ctx.fillRect(-4.5, -3, 2, 6); ctx.fillRect(-1, -4, 2, 8); ctx.fillRect(2.5, -3, 2, 6);
      } else {
        ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // the Zs over the sleeping ship (pixel letters in detailed graphics), and
    // the "!" when it wakes up
    var ZPIX = ["#####", "...#.", "..#..", ".#...", "#####"];
    function drawNap(pixel) {
      ctx.save();
      ctx.fillStyle = C.ink || "#888";
      nap.zs.forEach(function (z) {
        var k = z.t / 2.6, x = z.x + Math.sin(z.t * 2.2) * 6 + z.t * 10, y = z.y - z.t * 26, sz = (z.big ? 1.3 : 1) * (0.7 + k * 0.6);
        ctx.globalAlpha = Math.min(1, z.t * 3) * (1 - k);
        if (pixel) {
          var q = Math.max(1, Math.round(2 * sz));
          for (var r = 0; r < 5; r++) for (var c = 0; c < 5; c++) if (ZPIX[r].charAt(c) === "#") ctx.fillRect(Math.round(x + c * q), Math.round(y + r * q), q, q);
        } else {
          ctx.font = "700 " + Math.round(12 * sz) + "px " + getComputedStyle(document.body).fontFamily;
          ctx.fillText("z", x, y + 10 * sz);
        }
      });
      if (nap.bang > 0) { // a start
        ctx.globalAlpha = Math.min(1, nap.bang * 3);
        var bx = ship.x + 14, by = ship.y - 40 - (0.8 - nap.bang) * 10;
        if (pixel) { ctx.fillRect(Math.round(bx), Math.round(by), 4, 12); ctx.fillRect(Math.round(bx), Math.round(by + 15), 4, 4); }
        else { ctx.font = "700 20px " + getComputedStyle(document.body).fontFamily; ctx.fillText("!", bx, by + 18); }
      }
      ctx.restore();
    }

    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (shakeTime > 0) {
        var m = shakeMag * (shakeTime > 0.1 ? 1 : shakeTime / 0.1);
        ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
      }
      drops.forEach(drawDrop);
      var art = fancy() ? window.ggArt : null;
      rocks.forEach(function (r) {
        if (art) {
          var sr = pick(art.rocksSmall, r.art);
          art.draw(ctx, sr, r.x, r.y, r.r * 2.5, r.rot);
          if (r.flash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.55; art.draw(ctx, sr, r.x, r.y, r.r * 2.5, r.rot); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
          return;
        }
        polygon(r.x, r.y, r.r, r.rot, r.points);
        ctx.fillStyle = r.flash > 0 ? C.edge : C.rock;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = C.edge;
        ctx.stroke();
        ctx.restore();
      });
      // shots go behind the project rocks, so the autopilot's look like they fly past
      ctx.fillStyle = C.shot;
      if (art) {
        bullets.forEach(function (b) {
          art.draw(ctx, b.mine ? art.bolt : art.boltAuto, b.x, b.y - 2, 7, b.vx ? Math.atan2(b.vx, -b.vy) : 0);
        });
      } else {
        bullets.forEach(function (b) { ctx.fillRect(b.x - 1.5, b.y - 7, 3, 11); });
      }
      projects.forEach(drawProject);
      drawBreaks(art);
      chunks.forEach(function (c) {
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 1.5));
        if (art) { art.draw(ctx, pick(art.rocksSmall, c.art), c.x, c.y, c.r * 2.6, c.rot); ctx.globalAlpha = 1; return; }
        polygon(c.x, c.y, c.r, c.rot, c.points);
        ctx.fillStyle = C.rock;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = C.edge;
        ctx.stroke();
        ctx.restore();
      });
      smoke.forEach(function (m) {
        var f = Math.max(0, m.life / m.max);
        ctx.globalAlpha = m.kind === "fire" ? f : f * 0.45;
        ctx.fillStyle = m.kind === "fire" ? (f > 0.75 ? "#FFF1B8" : f > 0.5 ? "#FFD34D" : f > 0.25 ? "#FF8A3D" : "#C2381F") : m.color || C.edge;
        if (art && m.kind === "smoke" && art.boom.ash) { // Detailed graphics: little pixel smoke clouds, turning as they drift
          ctx.globalAlpha = f * 0.7;
          art.draw(ctx, art.boom.ash, m.x, m.y, m.size * 3.4, (m.rot || 0) + (1 - f) * 1.5);
          return;
        }
        if (art) { // and fire as square pixels, snapped to a 2px grid
          var q = Math.max(2, Math.round(m.size * 1.5 / 2) * 2);
          ctx.fillRect(Math.round((m.x - q / 2) / 2) * 2, Math.round((m.y - q / 2) / 2) * 2, q, q);
          return;
        }
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      rings.forEach(function (rg) {
        ctx.globalAlpha = Math.max(0, rg.life / (rg.max || 0.6));
        ctx.strokeStyle = rg.color || C.shot;
        ctx.lineWidth = rg.width || 3;
        ctx.beginPath();
        ctx.ellipse(rg.x, rg.y, rg.r, rg.r * (rg.sy || 1), 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      glints.forEach(function (g) {
        var k = 1 - g.life / g.max, z = g.size * Math.sin(Math.PI * k);
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y - z);
        ctx.quadraticCurveTo(g.x, g.y, g.x + z, g.y);
        ctx.quadraticCurveTo(g.x, g.y, g.x, g.y + z);
        ctx.quadraticCurveTo(g.x, g.y, g.x - z, g.y);
        ctx.quadraticCurveTo(g.x, g.y, g.x, g.y - z);
        ctx.fill();
      });
      sparks.forEach(function (s) {
        ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 2));
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
      });
      ctx.globalAlpha = 1;
      if (art) {
        ctx.globalCompositeOperation = "lighter";
        impacts.forEach(function (m) {
          ctx.globalAlpha = Math.min(1, m.life / 0.1);
          art.draw(ctx, art.burst, m.x, m.y, 14 + (0.16 - m.life) * 60, 0);
        });
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
      if (art) drawLanding(art);
      if (!window.ggWarping) drawPower(document.documentElement.getAttribute("data-theme") === "dark");
      if (!window.ggWarping) drawShip();
      if (!window.ggWarping) drawNap(!!art);
      if (!window.ggWarping) drawFloats();
      if (art) drawBooms(art);
      drawSpecial();
    }

    // ---------- Loop ----------
    function frame(now) {
      raf = 0;
      var dt = Math.min((now - last) / 1000 || 0, 0.05);
      last = now;
      update(dt);
      draw();
      if (running()) raf = requestAnimationFrame(frame);
    }
    function running() { return !calm && !dead && visible && !document.hidden; }
    function kick() {
      if (!raf && running()) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }

    // ---------- Input ----------
    function takeOver() {
      if (attack) return;
      control = "player";
      lastInput = performance.now();
      if (!hintFaded && hint) {
        hintFaded = true;
        setTimeout(function () { hint.classList.add("is-faded"); }, 2500);
      }
    }

    field.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var rect = field.getBoundingClientRect();
      pointer.inside = true;
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      takeOver();
    });
    field.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") pointer.inside = false; });

    // Phones: tap anywhere on the field to fly there (a drag still scrolls the page)
    var tapStart = null;
    field.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") return;
      tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    field.addEventListener("pointerup", function (e) {
      if (e.pointerType === "mouse" || !tapStart) return;
      var moved = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y);
      var quick = performance.now() - tapStart.t < 500;
      tapStart = null;
      if (moved > 10 || !quick || (e.target.closest && e.target.closest("a"))) return;
      var rect = field.getBoundingClientRect();
      pointer.inside = true;
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top - 34; // the ship's nose lands on your finger
      takeOver();
      kick();
    });
    field.addEventListener("pointercancel", function () { tapStart = null; });

    function stir() { lastStir = performance.now(); if (nap.on) kick(); }
    ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"].forEach(function (type) { on(window, type, stir, { passive: true }); });

    var KEYMAP = { a: "left", A: "left", d: "right", D: "right", w: "up", W: "up", s: "down", S: "down" };
    function typing(el) {
      return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    }
    on(window, "keydown", function (e) {
      var k = KEYMAP[e.key];
      if (!k || !visible || typing(document.activeElement) || e.ctrlKey || e.metaKey || e.altKey) return;
      keys[k] = true;
      takeOver();
    });
    on(window, "keyup", function (e) {
      var k = KEYMAP[e.key];
      if (k) keys[k] = false;
      if (k) lastInput = performance.now();
    });
    on(window, "blur", function () { keys = {}; });

    // ---------- The special move ----------
    // Clicking a big asteroid: the ship charges a ball of energy on its nose
    // while speed lines close in, then fires one big beam into the rock. The
    // rock shakes and cracks under it, then breaks open into its card.
    var BEAM_CHARGE = 0.65, BEAM_FIRE = 0.7;
    function updateBeam(a, dt, ready) {
      var o = a.beam, p = a.p;
      if (o.phase === "wait") { if (!ready) return; o.phase = "charge"; o.t = 0; sfx("charge"); }
      o.t += dt;
      o.x = ship.x; o.y = ship.y - 28; // the ship's nose
      if (o.phase === "charge") {
        var k = Math.min(1, o.t / BEAM_CHARGE);
        o.r = 3 + 11 * k; o.lines = k;
        if (Math.random() < dt * 70) { // energy pulled in from all round
          var ang = Math.random() * Math.PI * 2, d = 55 + Math.random() * 45, life = 0.28;
          sparks.push({ x: o.x + Math.cos(ang) * d, y: o.y + Math.sin(ang) * d, vx: -Math.cos(ang) * d / life, vy: -Math.sin(ang) * d / life, life: life, color: Math.random() < 0.5 ? "#BDEBFF" : C.cockpit });
        }
        if (o.t >= BEAM_CHARGE) {
          o.phase = "fire"; o.t = 0; sfx("blast"); shake(8, BEAM_FIRE); muzzle = 0.15;
          p.el.classList.add("is-breaking"); // its name tag moves out of the beam's way
        }
      } else if (o.phase === "fire") {
        var f = Math.min(1, o.t / BEAM_FIRE);
        o.r = 14; o.lines = Math.max(0, 1 - f * 2);
        o.w = Math.min(1, o.t / 0.08) * (f > 0.82 ? Math.max(0, 1 - (f - 0.82) / 0.18) : 1); // snaps open, holds, then thins out
        ship.y += 40 * dt * (1 - f); // pushed back by it
        p.jitter = 0.1; p.flash = 0.05;
        p.hp = Math.max(1, Math.round(p.maxHp * (1 - f))); // cracks spread under the beam
        var hitY = p.y + p.r * 0.75;
        if (Math.random() < dt * 90) { // spray off the point where it hits
          var sa = -Math.PI / 2 + (Math.random() - 0.5) * 2.6 + Math.PI;
          sparks.push({ x: p.x + (Math.random() - 0.5) * 20, y: hitY, vx: Math.cos(sa) * (160 + Math.random() * 200), vy: -Math.abs(Math.sin(sa)) * (60 + Math.random() * 160), life: 0.35, color: Math.random() < 0.5 ? "#FFFFFF" : "#8FE3FF" });
        }
        if (o.t >= BEAM_FIRE) { // the rock gives way
          shake(10, 0.25);
          p.hp = 0;
          crack(p);
          if (p.cracking != null) p.cracking = CHARGE; // it has shaken enough already
          a.beam = null;
        }
      }
    }

    // focus lines: thin wedges from the edges of the screen pointing at the
    // centre of the action, flickering (dark lines by day, light ones at night)
    function focusLines(cx, cy, a, dark) {
      if (a <= 0) return;
      ctx.save();
      ctx.fillStyle = dark ? "rgba(220,240,255," + 0.35 * a + ")" : "rgba(14,20,36," + 0.4 * a + ")";
      var R = Math.hypot(W, H), inner = 70 + 140 * (1 - a);
      for (var i = 0; i < 46; i++) {
        var ang = (i / 46) * Math.PI * 2 + Math.random() * 0.12, w = 0.004 + Math.random() * 0.012, r0 = inner + Math.random() * 80;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
        ctx.lineTo(cx + Math.cos(ang - w) * R, cy + Math.sin(ang - w) * R);
        ctx.lineTo(cx + Math.cos(ang + w) * R, cy + Math.sin(ang + w) * R);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // the ball of energy on the ship's nose: a white core in a blue glow, with
    // little arcs crackling round it
    function drawBall(x, y, r, dark) {
      ctx.save();
      if (dark) ctx.globalCompositeOperation = "lighter";
      var g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.3, "rgba(170,232,255,0.95)");
      g.addColorStop(0.6, dark ? "rgba(60,160,255,0.45)" : "rgba(40,120,235,0.45)");
      g.addColorStop(1, "rgba(40,120,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = dark ? "rgba(225,248,255,0.9)" : "rgba(46,127,224,0.9)";
      ctx.lineWidth = 1.5;
      for (var i = 0; i < 4; i++) { // crackling arcs, new ones every frame
        var a = Math.random() * Math.PI * 2, rr = r * (1.2 + Math.random() * 0.6);
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
        ctx.lineTo(x + Math.cos(a + 0.25) * rr, y + Math.sin(a + 0.25) * rr);
        ctx.lineTo(x + Math.cos(a + 0.05) * rr * 1.25, y + Math.sin(a + 0.05) * rr * 1.25);
        ctx.stroke();
      }
      ctx.restore();
    }

    // the beam: a wide glow, a bright band and a white-hot core, all wobbling as
    // the energy pours through, with rings racing up it and a flare where it hits
    function drawBeam(o, p, dark) {
      var x = o.x, y0 = o.y, y1 = p.y + p.r * 0.75, w = (o.w || 0) * 36, now = performance.now() / 1000;
      if (w <= 0.5) return;
      ctx.save();
      if (dark) ctx.globalCompositeOperation = "lighter";
      var layers = [[2.2, dark ? "rgba(60,150,255,0.35)" : "rgba(40,110,230,0.35)"], [1.3, "rgba(120,215,255,0.8)"], [0.55, "rgba(255,255,255,1)"]];
      layers.forEach(function (L) {
        ctx.fillStyle = L[1];
        ctx.beginPath();
        var steps = 18, i, yy, ww;
        for (i = 0; i <= steps; i++) { // one edge going up
          yy = y0 + (y1 - y0) * (i / steps);
          ww = w * L[0] * (1 + 0.12 * Math.sin(now * 40 + i * 1.3)) * 0.5;
          if (i === 0) ctx.moveTo(x - ww, yy); else ctx.lineTo(x - ww, yy);
        }
        for (i = steps; i >= 0; i--) { // and the other coming back down
          yy = y0 + (y1 - y0) * (i / steps);
          ww = w * L[0] * (1 + 0.12 * Math.sin(now * 40 + i * 1.3 + 2)) * 0.5;
          ctx.lineTo(x + ww, yy);
        }
        ctx.closePath();
        ctx.fill();
      });
      // rings of energy racing up it
      ctx.strokeStyle = dark ? "rgba(220,246,255,0.8)" : "rgba(46,127,224,0.8)";
      ctx.lineWidth = 2;
      for (var r = 0; r < 4; r++) {
        var u = (now * 2.6 + r / 4) % 1, ry = y0 + (y1 - y0) * u;
        ctx.beginPath(); ctx.ellipse(x, ry, w * 1.25, w * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      drawBall(x, y0, 12 * (o.w || 0) + 4, dark); // where it leaves the ship
      drawBall(x, y1, w * 1.1 * (1 + 0.15 * Math.sin(now * 50)), dark); // and where it hits
    }

    function drawSpecial() {
      var o = attack && attack.beam;
      if (!o || o.phase === "wait") return;
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      if (o.lines > 0) focusLines(o.x, o.y, Math.min(1, o.lines * 1.4), dark);
      if (o.phase === "charge") drawBall(o.x, o.y, o.r, dark);
      else drawBeam(o, attack.p, dark);
    }

    function startAttack(p) {
      if (calm) { crack(p); draw(); return; }
      if (ship.state !== "alive" || window.ggWarping) { pending = p; kick(); return; }
      var tx = p.x, ty = Math.min(H - 40, p.y + p.r + 110);
      var dist = Math.hypot(tx - ship.x, ty - ship.y);
      attack = { p: p, fx: ship.x, fy: ship.y, tx: tx, ty: ty, t: 0, dur: Math.min(0.75, 0.3 + dist / 1400), after: 1.4,
        beam: animOn() ? { t: 0, phase: "wait" } : null }; // with animations on: the energy beam instead of plain shots
      control = "auto";
      lastInput = performance.now(); // a click counts as playing, so the sound stays up afterwards
      kick();
    }

    function bindRocks() {
      projects.forEach(function (p) {
        p.el.querySelector(".rock__link").addEventListener("click", function (e) {
          // a shrunk tag grows back first; a big card goes to the project
          if (p.open && p.el.classList.contains("is-compact")) { e.preventDefault(); focusCard(p); return; }
          if (p.open) return;
          e.preventDefault();
          if (attack && attack.p === p) return;
          startAttack(p);
        });
      });
    }

    // after the secret: put the ship back on its spot, ready to land
    window.ggShipPark = function () {
      if (!ship) return;
      layout();
      if (ship.state !== "alive" && ship.state !== "landing") { ship.state = "alive"; ship.angle = 0; ship.hurt = 0; }
      attack = null;
      ship.y = shipHome();
      ship.x = clearSpot();
    };

    // where the ship is on screen, so the warp jump can start from it
    window.ggShipPosition = function () {
      var rect = field.getBoundingClientRect();
      if (!ship || rect.bottom < 0 || rect.top > innerHeight) return null;
      return { x: rect.left + ship.x, y: rect.top + ship.y };
    };

    // the wizard (wizard.js) looks here for the ship, and whether you're flying it
    window.ggField = {
      el: field,
      calm: calm,
      ship: function () {
        if (!ship) return null;
        return { x: ship.x, y: ship.y, r: ship.r, alive: ship.state === "alive" && !window.ggWarping, player: control === "player", asleep: nap.on && nap.k > 0.6 };
      },
      // a wizard bonking the sleeping ship with his staff (dir: the way he hit it)
      poke: function (dir) { if (ship) { ship.bonk = 0.5; ship.bonkDir = dir < 0 ? -1 : 1; kick(); } }
    };

    on(document, "themechange", function () { readColours(); draw(); });
    on(document, "gfxchange", function () { draw(); });
    on(document, "visibilitychange", kick);
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        kick();
      }, { threshold: 0.05 });
      io.observe(field);
      offs.push(function () { io.disconnect(); });
    }
    var resizeTimer = 0;
    on(window, "resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var wasNarrow = W < 760;
        var nowNarrow = field.getBoundingClientRect().width < 760;
        if (wasNarrow !== nowNarrow) {
          projects.forEach(function (p) { p.fx = null; p.fy = null; });
          field.style.removeProperty("--rock-size");
          field.classList.remove("field--tight");
        }
        layout();
      }, 100);
    });
    // coming back with the browser's Back button: show cracked rocks as they were
    on(window, "pageshow", function (e) { if (e.persisted) { layout(); kick(); } });

    // ---------- Start ----------
    readColours();
    setupProjects();
    bindRocks();
    layout();
    if (window.ggWarping) ship.x = clearSpot(); // where the warp ship will land
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
      var anyOpen = projects.some(function (p) { return p.open; });
      if (W < 760 && !anyOpen) projects.forEach(function (p) { p.fx = null; p.fy = null; });
      layout();
      if (window.ggWarping && ship.state === "alive") ship.x = clearSpot();
    });
    kick();

    return function stop() {
      dead = true;
      cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(resizeTimer);
      offs.forEach(function (off) { off(); });
      delete window.ggShipLand;
      delete window.ggShipPark;
      delete window.ggShipPosition;
      delete window.ggField;
    };
  }

  // ---------- Business mode ----------
  // No game: the projects are a plain grid of cards (main.css) and the ship is
  // only the pointer (cursor.js), never shooting. Behind the page, a handful of
  // asteroids drift, barely moving. The Space Raider card plays its clip like a GIF.
  function calmField(field) {
    var canvas = field.querySelector(".field__canvas"), ctx = canvas.getContext("2d");
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var dpr = 1, W = 0, H = 0, rocks = [], raf = 0, last = 0, seen = true, offs = [], ink = null, inkAt = 0;
    function on(t, type, fn, opt) { t.addEventListener(type, fn, opt); offs.push(function () { t.removeEventListener(type, fn, opt); }); }
    function fancy() { return !!(window.ggArt && window.ggArt.detailed()); }
    function colours() { // read from the theme now and then, not every frame
      var now = Date.now();
      if (!ink || now - inkAt > 1000) {
        var css = getComputedStyle(document.documentElement);
        ink = { rock: css.getPropertyValue("--game-rock").trim() || "#5A6478", edge: css.getPropertyValue("--game-rock-edge").trim() || "#2A3142" };
        inkAt = now;
      }
      return ink;
    }
    function size() {
      var oldW = W, oldH = H;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = field.clientWidth; H = field.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      if (oldW && oldH) rocks.forEach(function (r) { r.x *= W / oldW; r.y *= H / oldH; });
    }
    function make() {
      var n = Math.max(6, Math.min(12, Math.round(W * H / 110000)));
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 6; // a few pixels a second
        var pts = [];
        for (var k = 0; k < 10; k++) pts.push(0.74 + Math.random() * 0.3);
        rocks.push({ x: Math.random() * W, y: Math.random() * H, r: 8 + Math.random() * 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          rot: Math.random() * 6.3, spin: (Math.random() < 0.5 ? -1 : 1) * (0.03 + Math.random() * 0.09), pts: pts, art: (Math.random() * 64) | 0 });
      }
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var art = fancy() ? window.ggArt : null, c = colours();
      ctx.globalAlpha = 0.55;
      rocks.forEach(function (r) {
        if (art && art.rocksSmall.length) return art.draw(ctx, art.rocksSmall[r.art % art.rocksSmall.length], r.x, r.y, r.r * 2.5, r.rot);
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.rot);
        ctx.beginPath();
        r.pts.forEach(function (p, i) {
          var a = (i / r.pts.length) * Math.PI * 2;
          if (i) ctx.lineTo(Math.cos(a) * r.r * p, Math.sin(a) * r.r * p); else ctx.moveTo(Math.cos(a) * r.r * p, Math.sin(a) * r.r * p);
        });
        ctx.closePath();
        ctx.fillStyle = c.rock; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = c.edge; ctx.stroke();
        ctx.restore();
      });
      ctx.globalAlpha = 1;
    }
    function frame(now) {
      raf = 0;
      var dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      rocks.forEach(function (r) {
        r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.spin * dt;
        var m = r.r * 1.4; // off one edge, back in from the other
        if (r.x < -m) r.x = W + m; else if (r.x > W + m) r.x = -m;
        if (r.y < -m) r.y = H + m; else if (r.y > H + m) r.y = -m;
      });
      draw();
      go();
    }
    function go() { if (!raf && !still && seen && !document.hidden) raf = requestAnimationFrame(function (t) { last = last || t; frame(t); }); }

    size(); make(); draw();
    if (window.ggArt) window.ggArt.onReady(draw);
    if ("ResizeObserver" in window) {
      var ro = new ResizeObserver(function () { size(); draw(); });
      ro.observe(field);
      offs.push(function () { ro.disconnect(); });
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { seen = es[0].isIntersecting; last = 0; go(); });
      io.observe(field);
      offs.push(function () { io.disconnect(); });
    }
    on(document, "visibilitychange", function () { last = 0; go(); });

    // the gameplay clip on its card: plays (muted, looping) while it's on screen
    var clips = Array.prototype.slice.call(field.querySelectorAll("video[data-clip]"));
    if (clips.length && !still && "IntersectionObserver" in window) {
      var vo = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var v = e.target;
          if (e.isIntersecting) {
            if (!v.src) v.src = v.getAttribute("data-clip");
            var p = v.play();
            if (p && p.catch) p.catch(function () {});
          } else v.pause();
        });
      }, { threshold: 0.25 });
      clips.forEach(function (v) { vo.observe(v); });
      offs.push(function () { vo.disconnect(); clips.forEach(function (v) { v.pause(); }); });
    }
    go();
    return function () {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      offs.forEach(function (off) { off(); });
    };
  }

  if (window.ggPages) window.ggPages.page(start);
  else start();
})();
