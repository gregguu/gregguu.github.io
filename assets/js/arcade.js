/*
 * Asteroid run: a small canvas game for the home page hero.
 * A tribute to Space Raider XD, written from scratch with no libraries.
 *
 * Move with WASD / arrow keys, or drag on the canvas. The ship fires on its own.
 * Large asteroids split in two. Some drop a power-up:
 *   triple shot (amber) or shield (blue).
 *
 * Feedback: screen shake and a short freeze on hits, a muzzle flash,
 * a score that pops when it changes, phone vibration where supported,
 * and optional synthesized sound effects (off by default).
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-arcade]");
  if (!root) return;

  var canvas = root.querySelector("canvas");
  var ctx = canvas.getContext("2d");
  var overlay = root.querySelector("[data-arcade-overlay]");
  var titleEl = root.querySelector("[data-arcade-title]");
  var msgEl = root.querySelector("[data-arcade-msg]");
  var playBtn = root.querySelector("[data-arcade-play]");
  var scoreEl = root.querySelector("[data-arcade-score]");
  var bestEl = root.querySelector("[data-arcade-best]");
  var livesEl = root.querySelector("[data-arcade-lives]");
  var soundBtn = root.querySelector("[data-arcade-sound]");

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Logical playfield size. The canvas is scaled to fit its box.
  var W = 640, H = 400;
  var scale = 1;

  var COLORS = {
    space: "#131B33",
    hull: "#DCE3F2",
    hullShade: "#9AA6C2",
    cockpit: "#2747C9",
    amber: "#F2A33A",
    shield: "#8FC9FF",
    rock: "#2B3657",
    rockEdge: "#7C88A8",
    star: "#C9D2E6"
  };

  var BEST_KEY = "gg-asteroid-run-best";
  var SOUND_KEY = "gg-asteroid-run-sound";

  // ---------- State ----------
  var state = "idle"; // idle | running | paused | over
  var keys = {};
  var pointer = { active: false, x: 0, y: 0 };
  var stars = [];
  var player, bullets, rocks, drops, sparks;
  var score = 0, lives = 3, elapsed = 0, spawnTimer = 0, fireTimer = 0;
  var best = readBest();
  var lastTime = 0, rafId = 0, onScreen = true;
  var shakeTime = 0, shakeMag = 0, freeze = 0, muzzle = 0;

  bestEl.textContent = best;

  function readBest() {
    try { return parseInt(localStorage.getItem(BEST_KEY), 10) || 0; } catch (e) { return 0; }
  }
  function writeBest(v) {
    try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* storage unavailable */ }
  }

  // ---------- Feedback: sound, vibration, shake ----------
  var audio = null;
  var soundOn = false;
  try { soundOn = localStorage.getItem(SOUND_KEY) === "on"; } catch (e) { /* storage unavailable */ }

  function getAudio() {
    if (!audio) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio = new AC();
    }
    if (audio.state === "suspended") audio.resume();
    return audio;
  }

  // A short tone that slides from one pitch to another
  function tone(type, from, to, dur, vol, delay) {
    var ac = getAudio();
    if (!ac) return;
    var t = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // A filtered noise burst, for impacts
  function crunch(dur, vol, cutoff) {
    var ac = getAudio();
    if (!ac) return;
    var len = Math.floor(ac.sampleRate * dur);
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource();
    var filter = ac.createBiquadFilter();
    var gain = ac.createGain();
    src.buffer = buf;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  }

  var sfx = {
    shoot: function () { tone("square", 880, 440, 0.05, 0.018); },
    crack: function () { crunch(0.07, 0.12, 2400); },
    smash: function () { crunch(0.22, 0.22, 900); tone("sine", 160, 60, 0.2, 0.12); },
    pickup: function () { tone("triangle", 520, 780, 0.08, 0.08); tone("triangle", 780, 1170, 0.1, 0.08, 0.07); },
    hit: function () { crunch(0.3, 0.3, 600); tone("sawtooth", 220, 55, 0.3, 0.08); },
    over: function () { tone("triangle", 440, 330, 0.18, 0.09); tone("triangle", 330, 220, 0.2, 0.09, 0.17); tone("triangle", 220, 110, 0.4, 0.09, 0.36); }
  };

  function play(name) {
    if (soundOn && sfx[name]) {
      try { sfx[name](); } catch (e) { /* audio unavailable */ }
    }
  }

  function buzz(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (e) { /* not allowed */ }
    }
  }

  function shake(mag, time) {
    if (reduceMotion) return;
    if (mag >= shakeMag || shakeTime <= 0) { shakeMag = mag; shakeTime = time; }
  }

  function bump(el) {
    el.classList.remove("is-bumped");
    void el.offsetWidth; // restart the animation
    el.classList.add("is-bumped");
  }

  function renderSoundButton() {
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    soundBtn.textContent = soundOn ? "Sound on" : "Sound off";
  }
  renderSoundButton();
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    try { localStorage.setItem(SOUND_KEY, soundOn ? "on" : "off"); } catch (e) { /* storage unavailable */ }
    renderSoundButton();
    if (soundOn) play("pickup");
    if (state === "running") canvas.focus({ preventScroll: true });
  });

  // ---------- Setup ----------
  function resize() {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.width * (H / W) * dpr);
    scale = canvas.width / W;
    draw();
  }

  function makeStars() {
    stars = [];
    for (var i = 0; i < 90; i++) {
      var layer = i % 3; // 0 far, 2 near
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        layer: layer,
        size: 0.6 + layer * 0.5,
        alpha: 0.35 + layer * 0.25
      });
    }
  }

  function reset() {
    player = { x: W / 2, y: H - 56, r: 13, speed: 280, shield: 0, triple: 0, hurt: 0 };
    bullets = [];
    rocks = [];
    drops = [];
    sparks = [];
    score = 0;
    lives = 3;
    elapsed = 0;
    spawnTimer = 0.4;
    fireTimer = 0;
    updateHud();
  }

  function updateHud() {
    setHud(scoreEl, score, true);
    setHud(livesEl, lives, true);
    setHud(bestEl, best, false);
  }

  function setHud(el, value, pop) {
    var text = String(value);
    if (el.textContent === text) return;
    el.textContent = text;
    if (pop && state === "running") bump(el);
  }

  // ---------- Spawning ----------
  function makeRock(x, y, r, vx, vy) {
    var points = [];
    var n = 9 + Math.floor(Math.random() * 4);
    for (var i = 0; i < n; i++) {
      points.push(0.72 + Math.random() * 0.32);
    }
    return {
      x: x, y: y, r: r, vx: vx, vy: vy,
      hp: r > 24 ? 3 : r > 15 ? 2 : 1,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.6,
      points: points,
      flash: 0
    };
  }

  function spawnRock() {
    var r = Math.random() < 0.35 ? 28 + Math.random() * 6 : 14 + Math.random() * 10;
    var speed = 55 + Math.random() * 45 + Math.min(elapsed * 1.6, 90);
    rocks.push(makeRock(
      r + Math.random() * (W - r * 2),
      -r - 4,
      r,
      (Math.random() - 0.5) * 50,
      speed
    ));
  }

  function burst(x, y, color, count) {
    if (reduceMotion) count = Math.ceil(count / 3);
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = 40 + Math.random() * 160;
      sparks.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, color: color });
    }
  }

  // ---------- Update ----------
  function update(dt) {
    shakeTime = Math.max(0, shakeTime - dt);
    muzzle = Math.max(0, muzzle - dt);
    // A brief freeze on impact makes hits land
    if (freeze > 0) { freeze -= dt; return; }

    elapsed += dt;

    // Stars drift faster while playing
    var drift = state === "running" ? 1 : 0.25;
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      st.y += (12 + st.layer * 22) * drift * dt;
      if (st.y > H) { st.y = -2; st.x = Math.random() * W; }
    }

    if (state !== "running") return;

    // Player movement: keyboard first, then pointer drag
    var dx = 0, dy = 0;
    if (keys.left) dx -= 1;
    if (keys.right) dx += 1;
    if (keys.up) dy -= 1;
    if (keys.down) dy += 1;
    if (dx || dy) {
      var len = Math.hypot(dx, dy);
      player.x += (dx / len) * player.speed * dt;
      player.y += (dy / len) * player.speed * dt;
    } else if (pointer.active) {
      var tx = pointer.x - player.x, ty = pointer.y - 28 - player.y;
      var dist = Math.hypot(tx, ty);
      if (dist > 2) {
        var step = Math.min(dist, player.speed * 1.3 * dt);
        player.x += (tx / dist) * step;
        player.y += (ty / dist) * step;
      }
    }
    player.x = Math.max(player.r, Math.min(W - player.r, player.x));
    player.y = Math.max(H * 0.35, Math.min(H - player.r - 6, player.y));

    player.shield = Math.max(0, player.shield - dt);
    player.triple = Math.max(0, player.triple - dt);
    player.hurt = Math.max(0, player.hurt - dt);

    // Auto-fire
    fireTimer -= dt;
    if (fireTimer <= 0) {
      fireTimer = 0.2;
      muzzle = 0.05;
      play("shoot");
      bullets.push({ x: player.x, y: player.y - 16, vx: 0, vy: -480 });
      if (player.triple > 0) {
        bullets.push({ x: player.x - 6, y: player.y - 12, vx: -110, vy: -460 });
        bullets.push({ x: player.x + 6, y: player.y - 12, vx: 110, vy: -460 });
      }
    }

    // Spawn rocks, more often as time goes on
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnRock();
      spawnTimer = Math.max(0.32, 1.05 - elapsed * 0.012) * (0.7 + Math.random() * 0.6);
    }

    var b, r, d, j;

    for (i = bullets.length - 1; i >= 0; i--) {
      b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -10 || b.x < -10 || b.x > W + 10) bullets.splice(i, 1);
    }

    for (i = rocks.length - 1; i >= 0; i--) {
      r = rocks[i];
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.rot += r.spin * dt;
      r.flash = Math.max(0, r.flash - dt);
      if (r.x < r.r || r.x > W - r.r) r.vx *= -1;
      if (r.y > H + r.r + 10) { rocks.splice(i, 1); continue; }

      // Bullet hits
      for (j = bullets.length - 1; j >= 0; j--) {
        b = bullets[j];
        if (Math.hypot(b.x - r.x, b.y - r.y) < r.r) {
          bullets.splice(j, 1);
          r.hp -= 1;
          r.flash = 0.08;
          if (r.hp > 0) play("crack");
          if (r.hp <= 0) break;
        }
      }
      if (r.hp <= 0) {
        destroyRock(i);
        continue;
      }

      // Player collision
      if (Math.hypot(player.x - r.x, player.y - r.y) < r.r + player.r * 0.75) {
        if (player.shield > 0) {
          destroyRock(i);
        } else if (player.hurt <= 0) {
          hitPlayer();
          destroyRock(i, true);
        }
      }
    }

    for (i = drops.length - 1; i >= 0; i--) {
      d = drops[i];
      d.y += 70 * dt;
      d.t += dt;
      if (d.y > H + 20) { drops.splice(i, 1); continue; }
      if (Math.hypot(player.x - d.x, player.y - d.y) < player.r + 12) {
        if (d.type === "triple") player.triple = 8;
        else player.shield = 6;
        play("pickup");
        buzz(15);
        burst(d.x, d.y, d.type === "triple" ? COLORS.amber : COLORS.shield, 12);
        drops.splice(i, 1);
      }
    }

    updateSparks(dt);
  }

  function updateSparks(dt) {
    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.96;
      s.vy *= 0.96;
      s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }
  }

  function destroyRock(index, noScore) {
    var r = rocks[index];
    rocks.splice(index, 1);
    burst(r.x, r.y, COLORS.rockEdge, Math.round(r.r / 2));
    if (r.r > 24) { shake(3, 0.12); play("smash"); } else { play("crack"); }
    if (!noScore) {
      score += r.r > 24 ? 3 : r.r > 15 ? 2 : 1;
      if (score > best) { best = score; writeBest(best); }
      updateHud();
    }
    // Big rocks split into two smaller ones
    if (r.r > 24) {
      rocks.push(makeRock(r.x - 8, r.y, r.r * 0.55, -60 - Math.random() * 30, r.vy * 0.9));
      rocks.push(makeRock(r.x + 8, r.y, r.r * 0.55, 60 + Math.random() * 30, r.vy * 0.9));
    }
    // Occasional power-up
    if (!noScore && Math.random() < (r.r > 24 ? 0.35 : 0.08)) {
      drops.push({ x: r.x, y: r.y, t: 0, type: Math.random() < 0.6 ? "triple" : "shield" });
    }
  }

  function hitPlayer() {
    lives -= 1;
    player.hurt = 1.6;
    freeze = 0.07;
    shake(9, 0.32);
    play("hit");
    buzz(60);
    burst(player.x, player.y, COLORS.amber, 22);
    updateHud();
    if (lives <= 0) endGame();
  }

  // ---------- Drawing ----------
  function draw() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = COLORS.space;
    ctx.fillRect(0, 0, W, H);
    if (shakeTime > 0) {
      var m = shakeMag * (shakeTime > 0.1 ? 1 : shakeTime / 0.1);
      ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
    }

    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      ctx.globalAlpha = st.alpha;
      ctx.fillStyle = COLORS.star;
      ctx.fillRect(st.x, st.y, st.size, st.size);
    }
    ctx.globalAlpha = 1;

    if (!player) return;

    drops.forEach(drawDrop);
    rocks.forEach(drawRock);

    ctx.fillStyle = COLORS.amber;
    bullets.forEach(function (b) {
      ctx.fillRect(b.x - 1.5, b.y - 6, 3, 10);
    });

    sparks.forEach(function (s) {
      ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 2));
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    });
    ctx.globalAlpha = 1;

    if (state === "running" || state === "paused") drawShip();
  }

  function drawShip() {
    var p = player;
    // Blink while recovering from a hit
    if (p.hurt > 0 && Math.floor(p.hurt * 10) % 2 === 0) return;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Muzzle flash
    if (muzzle > 0) {
      ctx.fillStyle = COLORS.amber;
      ctx.globalAlpha = muzzle / 0.05;
      ctx.beginPath();
      ctx.arc(0, -20, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Thruster flame
    var flicker = reduceMotion ? 1 : 0.75 + Math.random() * 0.5;
    ctx.fillStyle = COLORS.amber;
    ctx.beginPath();
    ctx.moveTo(-5, 12);
    ctx.lineTo(0, 12 + 12 * flicker);
    ctx.lineTo(5, 12);
    ctx.closePath();
    ctx.fill();

    // Wings
    ctx.fillStyle = COLORS.hullShade;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(16, 10);
    ctx.lineTo(16, 14);
    ctx.lineTo(0, 9);
    ctx.lineTo(-16, 14);
    ctx.lineTo(-16, 10);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = COLORS.hull;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(6, -2);
    ctx.lineTo(6, 13);
    ctx.lineTo(-6, 13);
    ctx.lineTo(-6, -2);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = COLORS.cockpit;
    ctx.beginPath();
    ctx.ellipse(0, -4, 2.6, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.shield > 0) {
      ctx.strokeStyle = COLORS.shield;
      ctx.globalAlpha = p.shield < 1.5 && Math.floor(p.shield * 8) % 2 === 0 ? 0.3 : 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawRock(r) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rot);
    ctx.beginPath();
    var n = r.points.length;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      var rr = r.r * r.points[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = r.flash > 0 ? COLORS.rockEdge : COLORS.rock;
    ctx.fill();
    ctx.strokeStyle = COLORS.rockEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawDrop(d) {
    var color = d.type === "triple" ? COLORS.amber : COLORS.shield;
    var pulse = reduceMotion ? 1 : 1 + Math.sin(d.t * 6) * 0.12;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    if (d.type === "triple") {
      ctx.fillRect(-4.5, -3, 2, 6);
      ctx.fillRect(-1, -4, 2, 8);
      ctx.fillRect(2.5, -3, 2, 6);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- Loop ----------
  function frame(now) {
    rafId = 0;
    var dt = Math.min((now - lastTime) / 1000 || 0, 0.05);
    lastTime = now;
    update(dt);
    if (state !== "running") updateSparks(dt);
    draw();
    if (shouldAnimate()) rafId = requestAnimationFrame(frame);
  }

  function shouldAnimate() {
    if (!onScreen || document.hidden) return false;
    if (state === "running") return true;
    // Idle drift only when motion is welcome, and while sparks are settling
    return (!reduceMotion && state !== "paused") || sparks.length > 0;
  }

  function kick() {
    if (!rafId && shouldAnimate()) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }

  // ---------- Game flow ----------
  function showOverlay(title, msg, button) {
    titleEl.textContent = title;
    msgEl.textContent = msg;
    playBtn.textContent = button;
    overlay.hidden = false;
    root.classList.remove("is-running");
  }

  function start() {
    reset();
    state = "running";
    overlay.hidden = true;
    root.classList.add("is-running");
    canvas.focus({ preventScroll: true });
    kick();
  }

  function pause() {
    if (state !== "running") return;
    state = "paused";
    keys = {};
    pointer.active = false;
    showOverlay("Paused", "Score: " + score + ". Pick up where you left off.", "Resume");
    draw();
  }

  function resume() {
    state = "running";
    overlay.hidden = true;
    root.classList.add("is-running");
    canvas.focus({ preventScroll: true });
    kick();
  }

  function endGame() {
    play("over");
    buzz([40, 60, 90]);
    state = "over";
    keys = {};
    pointer.active = false;
    var msg = score >= best && score > 0
      ? "New best: " + score + " points."
      : "You scored " + score + " points. Your best is " + best + ".";
    showOverlay("Game over", msg, "Play again");
    playBtn.focus({ preventScroll: true });
    kick();
  }

  playBtn.addEventListener("click", function () {
    if (state === "paused") resume();
    else start();
  });

  // ---------- Input ----------
  var KEYMAP = {
    ArrowLeft: "left", a: "left", A: "left",
    ArrowRight: "right", d: "right", D: "right",
    ArrowUp: "up", w: "up", W: "up",
    ArrowDown: "down", s: "down", S: "down"
  };

  window.addEventListener("keydown", function (e) {
    if (state !== "running") return;
    if (e.key === "Escape" || e.key === "p" || e.key === "P") {
      e.preventDefault();
      pause();
      return;
    }
    var k = KEYMAP[e.key];
    if (k) {
      e.preventDefault(); // keep the page from scrolling while playing
      keys[k] = true;
    }
  });

  window.addEventListener("keyup", function (e) {
    var k = KEYMAP[e.key];
    if (k) keys[k] = false;
  });

  function toPlayfield(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  canvas.addEventListener("pointerdown", function (e) {
    if (state !== "running") return;
    var pt = toPlayfield(e);
    pointer.active = true;
    pointer.x = pt.x;
    pointer.y = pt.y;
    if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!pointer.active) return;
    var pt = toPlayfield(e);
    pointer.x = pt.x;
    pointer.y = pt.y;
  });
  ["pointerup", "pointercancel"].forEach(function (type) {
    canvas.addEventListener(type, function () { pointer.active = false; });
  });

  window.addEventListener("blur", function () { keys = {}; pause(); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) pause();
    else kick();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      if (!onScreen) pause();
      else kick();
    }, { threshold: 0.2 }).observe(canvas);
  }

  window.addEventListener("resize", resize);

  // ---------- Boot ----------
  makeStars();
  reset();
  resize();
  kick();
})();
