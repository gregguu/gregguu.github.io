/*
 * The wizard. Now and then an old wizard in a random colour wanders across
 * the game on the home page. He's quick: when the ship comes close he runs,
 * dodging from side to side, and sometimes he blinks away in a puff of
 * sparks. Fly into him and he stops, types out a tip about one of the site's
 * secrets in a speech bubble, letter by letter, then takes off running.
 *
 * The tips live in _data/wizard.yml: one entry per secret, a few ways of
 * saying each. He gives a different secret each time until he's told them
 * all, so adding a secret means adding an entry there, nothing here. An
 * entry with hours is only said then, and first (late at night he just
 * tells you to go to bed).
 *
 * Only the ship you're flying can catch him, not the autopilot. Pixel art in
 * detailed graphics, flat shapes in simple. Not shown with reduced motion.
 *
 * If nobody touches the page for a while, the ship falls asleep. A wizard who
 * comes by then may tiptoe up, bonk it with his staff a few times, say
 * something about being stuck in a 2D world, and run. Each robe has its own
 * lines (_data/wizard_afk.yml). Once per nap, and never while you're playing:
 * touch anything and he takes off.
 */
(function () {
  "use strict";

  var FIRST = [5, 9], AGAIN = [16, 30]; // seconds before he first turns up, and between visits
  var STAY = 32;                        // if nobody catches him, he wanders off after this long
  var WALK = 85, RUN = 480, TIRED = 170, LEAVE = 580; // how fast he goes (px a second)
  var NOTICE = 210;                     // the ship this close and he runs
  var CPS = 34;                         // letters a second when he talks
  var READ = 1.9;                       // how long he waits after the last letter
  var PX = 2;                           // size of one pixel of his picture (3 on wide screens)
  var BONK_CHANCE = 0.7;                // a wizard who finds the ship asleep goes over to bonk it this often
  var SNEAK = 95, BONKS = 3, BONK_T = 0.55, SWING = 0.45; // tiptoe speed, how many bonks, each one's length, how far he swings
  var TAU = Math.PI * 2;

  // his robe and hat, a different one each visit (h and r are the shadows),
  // and the glow of the orb on his staff
  var ROBES = [
    { name: "Blue", fr: "Sorcier bleu", H: "#3B5BDB", h: "#2B44A8", R: "#4263EB", r: "#2F4BB8", O: "#99E9F2", L: "#91A7FF" },
    { name: "Violet", fr: "Sorcier violet", H: "#7048E8", h: "#5534B8", R: "#7950F2", r: "#5B3CC4", O: "#FFD8A8", L: "#B197FC" },
    { name: "Green", fr: "Sorcier vert", H: "#2F9E44", h: "#237A34", R: "#37B24D", r: "#2B8A3E", O: "#FFF3BF", L: "#8CE99A" },
    { name: "Red", fr: "Sorcier rouge", H: "#E03131", h: "#B02525", R: "#F03E3E", r: "#C92A2A", O: "#FFE066", L: "#FFA8A8" },
    { name: "Teal", fr: "Sorcier sarcelle", H: "#0C8599", h: "#096775", R: "#1098AD", r: "#0B7285", O: "#E5DBFF", L: "#66D9E8" },
    { name: "Orange", fr: "Sorcier orange", H: "#E8590C", h: "#B34509", R: "#F76707", r: "#C2550A", O: "#D0EBFF", L: "#FFC078" },
    { name: "Rose", fr: "Sorcier rose", H: "#C2255C", h: "#9C1D4A", R: "#D6336C", r: "#A61E4D", O: "#C3FAE8", L: "#FAA2C1" }
  ];
  var FIXED = { W: "#F1F3F5", w: "#C9CED6", S: "#F2C9A0", s: "#D9A77C", E: "#1E1E24", G: "#FCC419", B: "#FFE066", K: "#3B2F2F", T: "#8B5A2B" };

  // his picture, facing right: hat, face, beard, robe, belt, staff. The feet
  // are the last row and change as he walks and runs.
  var BODY = [
    ".....H......o..",
    ".....HH....oOo.",
    "....hHH.....o..",
    "....hHHH....T..",
    "...hHHHHh...T..",
    "...hHHBHH...T..",
    "...hHHHHHh..T..",
    ".hhHHHHHHHHhT..",
    "....wSSSES..T..",
    "....WSSSSSs.T..",
    "...RWWWWWWW.T..",
    "..RRWWWWWWWST..",
    "..RRWWWWWWW.T..",
    "..RRRWWWWWR.T..",
    "..rRRWWWWRR.T..",
    "..rGGGWWGGG.T..",
    "..rRRRRWRRR.T..",
    ".rrRRRRRRRRRT..",
    ".rRRRRRRRRRRT..",
    ".rRRRRRRRRRRT.."
  ];
  var FEET = { stand: "..KK....KK..T..", stepA: "...KK...KK..T..", stepB: "..KK...KK...T..", runA: ".KK......KK.T..", runB: "....KKKK....T.." };
  var SW = 15, SH = BODY.length + 1;

  function mq(q) { return !!(window.matchMedia && matchMedia(q).matches); }
  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }
  function rand(a) { return a[0] + Math.random() * (a[1] - a[0]); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fancy() { return !!(window.ggArt && window.ggArt.detailed && window.ggArt.detailed()); }

  // his picture in one robe and one step, drawn once with a dark outline and kept
  var sprites = {};
  function sprite(robe, feet) {
    var k = robe.H + feet;
    if (sprites[k]) return sprites[k];
    var rows = BODY.concat([FEET[feet]]), cols = {}, c = document.createElement("canvas"), x, y;
    for (var n in FIXED) cols[n] = FIXED[n];
    ["H", "h", "R", "r", "O"].forEach(function (n) { cols[n] = robe[n]; });
    cols.o = robe.O;
    c.width = SW + 2; c.height = SH + 2;
    var g = c.getContext("2d");
    function at(x, y) { return y >= 0 && y < SH && x >= 0 && x < SW && rows[y].charAt(x) !== "." ? rows[y].charAt(x) : null; }
    g.fillStyle = "#1E1A22";
    for (y = -1; y <= SH; y++) for (x = -1; x <= SW; x++) {
      if (at(x, y)) continue;
      if (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1)) g.fillRect(x + 1, y + 1, 1, 1);
    }
    for (y = 0; y < SH; y++) for (x = 0; x < SW; x++) {
      var ch = at(x, y);
      if (!ch) continue;
      g.globalAlpha = ch === "o" ? 0.55 : 1;
      g.fillStyle = cols[ch] || "#FF00FF";
      g.fillRect(x + 1, y + 1, 1, 1);
    }
    return (sprites[k] = c);
  }

  function start() {
    var field = document.querySelector("[data-field]");
    var say = document.querySelector("[data-wizard-say]");
    var data = document.querySelector("[data-wizard-tips]");
    if (!field || !say || mq("(prefers-reduced-motion: reduce)")) return null;
    if (window.ggBusiness && window.ggBusiness()) return null; // no wizards in business mode
    var eggs = [], afk = {};
    try { eggs = JSON.parse(data.textContent) || []; } catch (e) { eggs = []; }
    try { afk = JSON.parse(document.querySelector("[data-wizard-afk]").textContent) || {}; } catch (e) { afk = {}; }
    eggs = eggs.filter(function (e) { return e && e.tips && e.tips.length; });
    if (!eggs.length) return null;
    var sayText = say.querySelector(".wizard-say__text"), sayRead = say.querySelector("[data-wizard-read]");
    var sayName = say.querySelector(".wizard-say__name"), sayFace = say.querySelector(".wizard-say__face");
    // the typed part, and the rest of the tip laid out but invisible, so the
    // bubble is its full size from the first letter and doesn't jump around
    var typed = document.createElement("span"), rest = document.createElement("span");
    typed.className = "wizard-say__typed"; rest.className = "wizard-say__rest";
    sayText.textContent = "";
    sayText.appendChild(typed); sayText.appendChild(rest);

    var cv = document.createElement("canvas"), ctx = cv.getContext("2d"), dpr = 1, W = 0, H = 0;
    cv.className = "field__wizard";
    cv.setAttribute("aria-hidden", "true");
    var under = field.querySelector(".field__canvas");
    field.insertBefore(cv, under ? under.nextSibling : field.firstChild);
    function size() {
      var r = field.getBoundingClientRect();
      PX = r.width >= 900 ? 3 : 2;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    }
    size();

    var offs = [], raf = 0, last = 0, clock = 0, visible = true, dead = false;
    function on(t, type, fn, opt) { t.addEventListener(type, fn, opt); offs.push(function () { t.removeEventListener(type, fn, opt); }); }

    var wiz = null, nextAt = rand(FIRST), lastRobe = -1, puffs = [], bubbleOff = 0;
    var napBonked = false; // one bonking per nap

    // ---------- which secret he tells ----------
    function nextTip() {
      var told = [], hour = new Date().getHours();
      try { told = JSON.parse(sessionStorage.getItem("gg-wizard") || "[]"); } catch (e) { told = []; }
      // some are only said at certain hours (the late-night one), and those come first
      var now = eggs.filter(function (e) { return !e.hours || (hour >= e.hours[0] && hour < e.hours[1]); });
      var left = now.filter(function (e) { return told.indexOf(e.id) < 0; });
      var timed = left.filter(function (e) { return e.hours; });
      if (timed.length) left = timed;
      if (!left.length) { told = []; left = now.filter(function (e) { return !e.hours; }); }
      if (!left.length) left = now;
      var egg = left[(Math.random() * left.length) | 0];
      told.push(egg.id);
      try { sessionStorage.setItem("gg-wizard", JSON.stringify(told)); } catch (e) { /* private mode */ }
      // in bonjour mode he speaks French (the fr: tips), when there are any
      var list = window.ggLang && window.ggLang.fr() && egg.fr && egg.fr.length ? egg.fr : egg.tips;
      return String(list[(Math.random() * list.length) | 0]);
    }

    // what this wizard says when he finds the ship asleep
    function afkLine(robe) {
      var set = afk[robe.name] || {};
      var list = window.ggLang && window.ggLang.fr() && set.fr && set.fr.length ? set.fr : set.en;
      return list && list.length ? String(list[(Math.random() * list.length) | 0]) : null;
    }

    // ---------- bonking the sleeping ship ----------
    // where the head of his staff is, from his feet, facing right, leaning by a
    function staffHead(a) {
      var lx, ly;
      if (fancy()) { lx = -Math.round((SW + 2) * PX * 0.4) + 13.5 * PX; ly = -(SH + 2) * PX + 2.5 * PX; }
      else { lx = 6 * PX; ly = -20.5 * PX; }
      return { x: lx * Math.cos(a) - ly * Math.sin(a), y: lx * Math.sin(a) + ly * Math.cos(a) };
    }
    // where to stand so a full swing lands his staff on the ship's near shoulder
    function bonkSpot(w, s) {
      var b = bounds(), side = w.x < s.x ? -1 : 1, h = staffHead(SWING);
      if (side < 0 && s.x - h.x - s.r < b.x0) side = 1;
      if (side > 0 && s.x + h.x + s.r > b.x1) side = -1;
      var face = -side, tx = s.x - face * s.r * 0.5, ty = s.y - s.r * 0.3;
      return inside(tx - face * h.x, ty - h.y);
    }
    function bonk(w, s) {
      var h = staffHead(SWING);
      if (window.ggField && window.ggField.poke) window.ggField.poke(w.face);
      sfx("bonk");
      puff(w.x + w.face * h.x, w.y + h.y, 6, [w.robe.O, "#FFFFFF"], 70);
    }
    function startle(w) { // the player's back: he bolts
      w.lean = 0;
      w.state = "flee"; w.t = 0; w.stamina = 1.1 + Math.random() * 0.4;
      sfx("worried", { gain: 0.4 });
    }

    // ---------- coming and going ----------
    function bounds() { return { x0: 18, x1: W - 18, y0: H * 0.24, y1: H - 22 }; }
    function inside(x, y) { var b = bounds(); return { x: clamp(x, b.x0, b.x1), y: clamp(y, b.y0, b.y1) }; }
    function somewhere() { var b = bounds(); return { x: b.x0 + Math.random() * (b.x1 - b.x0), y: b.y0 + Math.random() * (b.y1 - b.y0) }; }
    function spawn() {
      var i;
      do { i = (Math.random() * ROBES.length) | 0; } while (i === lastRobe && ROBES.length > 1);
      lastRobe = i;
      var left = Math.random() < 0.5, b = bounds();
      wiz = { x: left ? -24 : W + 24, y: b.y0 + Math.random() * (b.y1 - b.y0), robe: ROBES[i], state: "walk", t: 0, age: 0,
        face: left ? 1 : -1, goal: somewhere(), stamina: 0, juke: 0, jukeA: 0, blinkCd: 0, step: 0, tip: "", typed: 0, speed: 0 };
    }
    function edgeOut(w) { // the nearest way off the field
      var d = [w.x, W - w.x, H - w.y], m = Math.min.apply(null, d);
      if (m === d[0]) return { x: -40, y: w.y };
      if (m === d[1]) return { x: W + 40, y: w.y };
      return { x: w.x, y: H + 60 };
    }
    function puff(x, y, n, cols, sp) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * TAU, v = (sp || 60) * (0.4 + Math.random());
        puffs.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.35 + Math.random() * 0.35, col: cols[(Math.random() * cols.length) | 0], sz: 2 + ((Math.random() * 2) | 0) * 2 });
      }
    }

    // ---------- the speech bubble ----------
    function placeBubble() {
      if (!wiz || say.hidden) return;
      var bw = say.offsetWidth, bh = say.offsetHeight;
      var left = clamp(wiz.x - bw / 2, 8, Math.max(8, W - bw - 8)), top = wiz.y - SH * PX - 18 - bh, below = top < 8;
      if (below) top = wiz.y + 12;
      say.style.left = Math.round(left) + "px";
      say.style.top = Math.round(top) + "px";
      say.style.setProperty("--tail", Math.round(clamp(wiz.x - left, 18, bw - 18)) + "px");
      say.classList.toggle("is-below", below);
    }
    // in detailed graphics, a game dialogue box with his face and name
    function drawFace(robe) {
      if (!sayFace) return;
      var g = sayFace.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, 14, 14);
      g.drawImage(sprite(robe, "stand"), 1, 0, 14, 14, 0, 1, 14, 14); // his hat, face and beard
    }
    function openBubble(text) {
      clearTimeout(bubbleOff);
      var fx = fancy();
      say.classList.toggle("is-fancy", fx);
      if (fx && wiz) {
        sayName.textContent = window.ggLang && window.ggLang.fr() ? wiz.robe.fr : wiz.robe.name + " Wizard";
        say.style.setProperty("--robe-dark", wiz.robe.h);
        say.style.setProperty("--robe-light", wiz.robe.L);
        drawFace(wiz.robe);
      }
      say.hidden = false;
      say.classList.remove("is-leaving", "is-done");
      say.classList.add("is-typing");
      typed.textContent = ""; rest.textContent = text;
      sayRead.textContent = text; // screen readers get it all at once
      placeBubble();
    }
    function closeBubble(after) {
      clearTimeout(bubbleOff);
      bubbleOff = setTimeout(function () {
        say.classList.add("is-leaving");
        bubbleOff = setTimeout(function () { say.hidden = true; say.classList.remove("is-leaving"); sayRead.textContent = ""; }, 400);
      }, after);
    }

    // ---------- each frame ----------
    function moveToward(w, goal, speed, dt) {
      var dx = goal.x - w.x, dy = goal.y - w.y, d = Math.hypot(dx, dy);
      if (d < 2) return true;
      var s = Math.min(d, speed * dt);
      w.x += dx / d * s; w.y += dy / d * s;
      if (Math.abs(dx) > 2) w.face = dx > 0 ? 1 : -1;
      w.speed = speed;
      return false;
    }
    // Which way to run. Away from the ship (dodging side to side), with the
    // walls pushing him back toward open space. If he's backed against a wall
    // and running away would mean running at the ship, he breaks along the
    // wall instead, on the side away from the ship, and sticks with that for
    // a moment (or blinks out, if he can). So he never just presses against
    // the edge of the screen.
    function fleeWay(w, s, bx, by, dt) {
      var b = bounds(), M = 70;
      if (w.dodge && w.dodge.t > 0) { w.dodge.t -= dt; return w.dodge; }
      var away = s ? Math.atan2(by - s.y, bx - s.x) : Math.random() * TAU;
      var a = away + (w.state === "flee" ? w.jukeA : 0), dx = Math.cos(a), dy = Math.sin(a), px = 0, py = 0;
      if (w.x - b.x0 < M) px += 1 - (w.x - b.x0) / M;
      if (b.x1 - w.x < M) px -= 1 - (b.x1 - w.x) / M;
      if (w.y - b.y0 < M) py += 1 - (w.y - b.y0) / M;
      if (b.y1 - w.y < M) py -= 1 - (b.y1 - w.y) / M;
      var push = Math.hypot(px, py);
      if (push > 0.45 && s) {
        var nxw = px / push, nyw = py / push; // the way out from the wall(s)
        var awx = Math.cos(away), awy = Math.sin(away);
        if (awx * nxw + awy * nyw < 0.25) { // away from the ship is into the wall: break along it
          if (w.blinkCd <= 0 && Math.random() < 0.6) { blink(w, s, bx, by); return { x: 0, y: 0 }; }
          var tx = -nyw, ty = nxw; // along the wall...
          if (tx * (bx - s.x) + ty * (by - s.y) < 0) { tx = -tx; ty = -ty; } // ...on the side away from the ship
          var ox = tx * 0.85 + nxw * 0.55, oy = ty * 0.85 + nyw * 0.55, ol = Math.hypot(ox, oy) || 1; // and a little out into the open
          w.dodge = { x: ox / ol, y: oy / ol, t: 0.4 + Math.random() * 0.2 };
          return w.dodge;
        }
      }
      dx += px * 1.5; dy += py * 1.5;
      var l = Math.hypot(dx, dy) || 1;
      return { x: dx / l, y: dy / l };
    }
    function blink(w, s, bx, by) { // he pops up somewhere else, away from the ship
      w.blinkCd = 5;
      var ax = bx - s.x, ay = by - s.y, al = Math.hypot(ax, ay) || 1, jump = 170 + Math.random() * 80;
      var to = inside(w.x + ax / al * jump + (Math.random() - 0.5) * 80, w.y + ay / al * jump + (Math.random() - 0.5) * 80);
      if (Math.hypot(to.x - s.x, to.y - SH * PX * 0.45 - s.y) < 160) { // the way away is a wall: go past the ship instead
        to = inside(w.x - ax / al * (al + 200), w.y - ay / al * (al + 200));
      }
      puff(bx, by, 14, [w.robe.O, w.robe.R, "#FFFFFF"], 120);
      w.x = to.x; w.y = to.y;
      puff(w.x, w.y - SH * PX * 0.45, 14, [w.robe.O, w.robe.R, "#FFFFFF"], 120);
      sfx("sparkle", { gain: 0.6 });
    }

    function update(dt) {
      clock += dt;
      for (var i = puffs.length - 1; i >= 0; i--) {
        var p = puffs[i];
        p.life -= dt;
        if (p.life <= 0) { puffs.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
      }
      if (!wiz) { if (clock >= nextAt) spawn(); return; }
      var w = wiz, F = window.ggField, s = F && F.ship ? F.ship() : null;
      if (!s || !s.asleep) napBonked = false; // awake again: the next nap can have its own visit
      w.t += dt; w.age += dt; w.blinkCd -= dt;
      var bx = w.x, by = w.y - SH * PX * 0.45; // his middle
      var flying = s && s.player && s.alive, dist = s ? Math.hypot(s.x - bx, s.y - by) : 1e9;
      w.speed = 0;

      // caught!
      if (flying && w.state !== "talk" && w.state !== "run" && dist < s.r + 6 * PX) {
        w.state = "talk"; w.t = 0; w.tip = nextTip(); w.typed = 0;
        w.face = s.x > w.x ? 1 : -1;
        sfx("aha", { gain: 0.7 });
        puff(bx, by - 10, 10, [w.robe.O, "#FFFFFF", FIXED.G], 70);
        openBubble(w.tip);
        return;
      }
      // a blink: sometimes, when the ship is right on him, he pops up somewhere else
      if (flying && (w.state === "flee" || w.state === "tired") && dist < 75 && w.blinkCd <= 0) {
        if (Math.random() < 0.55) blink(w, s, bx, by); else w.blinkCd = 5;
      }

      switch (w.state) {
        case "walk": // wander to a spot, look around, wander again
          if (moveToward(w, w.goal, WALK, dt)) { w.state = "look"; w.t = 0; w.pause = 0.6 + Math.random() * 1.2; }
          break;
        case "look":
          if (w.t > w.pause) { w.state = "walk"; w.goal = somewhere(); }
          break;
        case "flee": // run from the ship, dodging, until he's out of breath
        case "tired":
          if (w.state === "flee") {
            w.stamina -= dt;
            w.juke -= dt;
            if (w.juke <= 0) { w.juke = 0.22 + Math.random() * 0.3; w.jukeA = (Math.random() - 0.5) * 2.2; }
            if (w.stamina <= 0) { w.state = "tired"; w.t = 0; }
          } else if (w.t > 0.75) {
            if (dist < NOTICE) { w.state = "flee"; w.stamina = 1.0 + Math.random() * 0.5; }
            else { w.state = "walk"; w.goal = somewhere(); }
          }
          var sp = w.state === "flee" ? RUN : TIRED, d = fleeWay(w, s, bx, by, dt), b = bounds();
          var nx = clamp(w.x + d.x * sp * dt, b.x0, b.x1), ny = clamp(w.y + d.y * sp * dt, b.y0, b.y1);
          if (Math.abs(nx - w.x) > 0.3) w.face = nx > w.x ? 1 : -1;
          w.x = nx; w.y = ny; w.speed = sp;
          if (w.state === "flee" && Math.random() < dt * 14) puff(w.x - w.face * 8, w.y - 2, 1, ["rgba(160,170,190,0.8)"], 30);
          break;
        case "talk": // he types his tip out, waits a moment, then he's off
          var n = Math.min(w.tip.length, Math.floor(w.t * CPS));
          if (n > w.typed) {
            if (Math.floor(n / 2) > Math.floor(w.typed / 2) && w.tip.charAt(n - 1) !== " ") sfx("key", { gain: 0.3 });
            w.typed = n;
            typed.textContent = w.tip.slice(0, n); rest.textContent = w.tip.slice(n);
            if (n === w.tip.length) { say.classList.remove("is-typing"); say.classList.add("is-done"); }
          }
          if (s) w.face = s.x > w.x ? 1 : -1;
          if (n === w.tip.length && w.t > w.tip.length / CPS + READ) {
            w.state = "run"; w.t = 0; w.goal = edgeOut(w);
            sfx("whoosh", { gain: 0.6 });
            closeBubble(3200); // the words stay a moment after he's gone
          }
          break;
        case "sneak": // tiptoeing up to the sleeping ship
          if (!s || !s.asleep || s.player) { startle(w); break; }
          if (moveToward(w, bonkSpot(w, s), SNEAK, dt)) { w.state = "bonk"; w.t = 0; w.bonks = 0; }
          break;
        case "bonk": // three knocks with the staff, then he says his piece
          if (!s || !s.asleep || s.player) { startle(w); break; }
          w.face = s.x > w.x ? 1 : -1;
          var n2 = Math.floor(w.t / BONK_T), c = w.t - n2 * BONK_T;
          if (n2 >= BONKS) {
            w.lean = 0;
            if (w.t > BONKS * BONK_T + 0.5) {
              w.state = "talk"; w.t = 0; w.tip = w.line; w.typed = 0;
              sfx("aha", { gain: 0.7 });
              openBubble(w.tip);
            }
            break;
          }
          // lean back, swing, hold on the hit, come back up
          w.lean = c < 0.16 ? -0.12 * c / 0.16 : c < 0.24 ? -0.12 + (SWING + 0.12) * (c - 0.16) / 0.08 : c < 0.32 ? SWING : SWING * (1 - (c - 0.32) / (BONK_T - 0.32));
          if (n2 === w.bonks && c >= 0.24) { w.bonks++; bonk(w, s); }
          break;
        case "run": // off he goes
        case "leave":
          if (w.state === "run" && Math.random() < dt * 20) puff(w.x - w.face * 8, w.y - 2, 1, ["rgba(160,170,190,0.8)"], 40);
          if (moveToward(w, w.goal, w.state === "run" ? LEAVE : WALK * 1.6, dt)) { wiz = null; nextAt = clock + rand(AGAIN); return; }
          break;
      }
      if (w.state === "walk" || w.state === "look") {
        // the ship's asleep and nobody's around: maybe he goes over and bonks it
        if (s && s.asleep && !s.player && !napBonked && !w.rolled && w.age > 1.2) {
          w.rolled = true;
          var said = Math.random() < BONK_CHANCE ? afkLine(w.robe) : null;
          if (said) { napBonked = true; w.line = said; w.state = "sneak"; w.t = 0; return; }
        }
        if (flying && dist < NOTICE) { w.state = "flee"; w.t = 0; w.stamina = 1.2 + Math.random() * 0.5; sfx("worried", { gain: 0.4 }); }
        else if (w.age > STAY) { w.state = "leave"; w.goal = edgeOut(w); }
      }
      if (w.speed) w.step += dt * (w.speed > 200 ? 12 : 6);
    }

    // ---------- drawing ----------
    function feetFor(w) {
      if (!w.speed) return "stand";
      var odd = Math.floor(w.step) % 2;
      return w.speed > 200 ? (odd ? "runA" : "runB") : (odd ? "stepA" : "stepB");
    }
    function leanOf(w) { return (w.speed > 200 ? 0.14 : w.lean || 0) * w.face; }
    function drawPixel(w) {
      var img = sprite(w.robe, feetFor(w)), iw = img.width * PX, ih = img.height * PX;
      var lean = leanOf(w), bob = w.speed ? (Math.floor(w.step) % 2) * PX : 0;
      ctx.save();
      ctx.translate(Math.round(w.x), Math.round(w.y - bob));
      ctx.rotate(lean);
      ctx.scale(w.face, 1);
      ctx.drawImage(img, -Math.round(iw * 0.4), -ih, iw, ih);
      ctx.restore();
    }
    function drawSimple(w) { // the same wizard in flat shapes
      var R = w.robe, lean = leanOf(w), bob = w.speed ? (Math.floor(w.step) % 2) * 1.5 : 0, odd = Math.floor(w.step) % 2;
      ctx.save();
      ctx.translate(w.x, w.y - bob);
      ctx.rotate(lean);
      ctx.scale(w.face * PX / 2, PX / 2);
      ctx.lineJoin = "round";
      ctx.fillStyle = FIXED.K; // feet
      var fs = w.speed ? (odd ? 5 : -5) : 0;
      ctx.beginPath(); ctx.ellipse(-6 + fs, -2, 4, 2.5, 0, 0, TAU); ctx.ellipse(6 - fs, -2, 4, 2.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = R.R; ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(4, -24); ctx.lineTo(11, -3); ctx.lineTo(-13, -3); ctx.closePath(); ctx.fill(); // robe
      ctx.fillStyle = FIXED.G; ctx.fillRect(-9, -13, 18, 3); // belt
      ctx.fillStyle = FIXED.W; ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(6, -24); ctx.quadraticCurveTo(5, -14, 0, -9); ctx.quadraticCurveTo(-5, -14, -6, -24); ctx.fill(); // beard
      ctx.fillStyle = FIXED.S; ctx.beginPath(); ctx.arc(0, -27, 4.5, 0, TAU); ctx.fill(); // face
      ctx.fillStyle = FIXED.E; ctx.fillRect(1.5, -28.5, 1.6, 1.6);
      ctx.fillStyle = R.H; ctx.beginPath(); ctx.moveTo(-11, -30); ctx.lineTo(11, -30); ctx.lineTo(2, -38); ctx.quadraticCurveTo(-3, -48, -6, -50); ctx.quadraticCurveTo(-4, -40, -6, -36); ctx.closePath(); ctx.fill(); // hat
      ctx.fillStyle = FIXED.B; ctx.beginPath(); ctx.arc(0, -35, 1.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = FIXED.T; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(12, -40); ctx.stroke(); // staff
      ctx.fillStyle = FIXED.S; ctx.beginPath(); ctx.arc(10, -18, 2, 0, TAU); ctx.fill(); // hand
      ctx.restore();
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      puffs.forEach(function (p) {
        ctx.globalAlpha = Math.min(1, p.life * 3);
        ctx.fillStyle = p.col;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
      });
      ctx.globalAlpha = 1;
      if (!wiz) return;
      var w = wiz, glow = w.state === "talk" ? 1 : 0.55 + 0.25 * Math.sin(clock * 4);
      // the orb on his staff glows (brighter while he talks)
      var head = staffHead(leanOf(w) * w.face), ox = w.x + w.face * head.x, oy = w.y + head.y; // it swings with him
      var g = ctx.createRadialGradient(ox, oy, 0, ox, oy, 14);
      g.addColorStop(0, w.robe.O); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = 0.55 * glow; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, 14, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      if (fancy()) drawPixel(w); else drawSimple(w);
      if (!fancy()) { ctx.fillStyle = w.robe.O; ctx.beginPath(); ctx.arc(ox, oy, 1.8 * PX, 0, TAU); ctx.fill(); }
    }

    function frame(now) {
      raf = 0;
      if (dead) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      update(dt);
      draw();
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function kick() {
      if (raf || dead || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    on(window, "resize", function () { size(); if (wiz) { var p = inside(wiz.x, wiz.y); if (wiz.state !== "run" && wiz.state !== "leave") { wiz.x = p.x; wiz.y = p.y; } placeBubble(); } });
    on(document, "visibilitychange", kick);
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; kick(); }, { threshold: 0.05 });
      io.observe(field);
      offs.push(function () { io.disconnect(); });
    }
    kick();

    return function stop() {
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(bubbleOff);
      offs.splice(0).forEach(function (off) { off(); });
      cv.remove();
      say.hidden = true;
      say.classList.remove("is-typing", "is-leaving", "is-done", "is-fancy");
    };
  }

  if (window.ggPages) window.ggPages.page(start);
  else start();
})();
