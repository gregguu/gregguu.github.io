/*
 * The secret: a dim >_ at the end of the footer. Click it and the site gets
 * "hacked". A red alert, a red portal, the ship dives in, and on the other
 * side a glitching skull runs `sudo rm -rf / --no-preserve-root`. The ship
 * gets spotted, pulls a U-turn, and flies back out to the home page.
 *
 * A click or Esc skips it. With reduced motion it's one still frame, and the
 * red flashes are slow, soft pulses (well under three a second).
 */
(function () {
  "use strict";

  var btn = document.querySelector("[data-breach]");
  var K = window.ggWarpKit;
  if (!btn || !K) return;

  var root = document.documentElement;
  var HOME = btn.getAttribute("data-home") || "/";
  var status = document.querySelector("[data-breach-status]");
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var running = false;

  function sfx(n) { if (window.ggSound) window.ggSound.play(n); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
  function easeInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function easeOutBack(x) { var c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
  function onHome() { var p = location.pathname; return p === HOME || p === HOME + "index.html"; }

  // ---------- What the terminal types ----------
  var CMD = "sudo rm -rf / --no-preserve-root";
  var LINES = [
    { at: 0.3, prompt: "guest@gregguu:~$ ", typed: CMD, cps: 64 },
    { at: 1.0, text: "[sudo] password for guest: ", typed: "********", cps: 30 },
    { at: 1.45, text: "ACCESS GRANTED", tone: "ok", cue: "granted" },
    { at: 1.7, text: "rm: removing /home/greg/portfolio ", bar: [1.7, 2.3, 0.7] },
    { at: 2.4, text: "!! ERROR: unauthorised ship in the system", tone: "err", cue: "error" },
    { at: 2.95, text: "rollback complete. returning to base...", tone: "dim" }
  ];
  var INK = { prompt: "#FFB3BB", typed: "#FFFFFF", text: "#FF7A86", ok: "#7CFFB2", err: "#FF3B4E", dim: "#C98A92", bar: "#FF8A95" };
  var READ = "Secret found. Someone typed " + CMD + ", the ship was spotted, pulled a U-turn and flew back home.";

  function rows(rt, cols, live) {
    var out = [], typing = false;
    LINES.forEach(function (ln) {
      if (rt < ln.at) return;
      var chars = [];
      function add(str, ink) { for (var i = 0; i < str.length; i++) chars.push([str[i], ink]); }
      if (ln.prompt) add(ln.prompt, INK.prompt);
      if (ln.text) add(ln.text, INK[ln.tone || "text"]);
      if (ln.typed) {
        var n = Math.min(ln.typed.length, Math.floor((rt - ln.at) * ln.cps));
        if (n < ln.typed.length) typing = true;
        if (live && n > (ln.shown || 0)) { ln.shown = n; sfx("key"); }
        add(ln.typed.slice(0, n), INK.typed);
      }
      if (ln.bar) {
        var p = clamp((rt - ln.bar[0]) / (ln.bar[1] - ln.bar[0]), 0, 1) * ln.bar[2];
        var c = Math.round(p * 10), cells = "";
        for (var k = 0; k < 10; k++) cells += k < c ? "█" : "░";
        add("[" + cells + "] " + Math.round(p * 100) + "%", INK.bar);
      }
      if (live && ln.cue && !ln.cued) { ln.cued = true; sfx(ln.cue); }
      for (var i = 0; i < Math.max(1, chars.length); i += cols) out.push({ chars: chars.slice(i, i + cols), tone: ln.tone });
    });
    return { rows: out, typing: typing };
  }

  // ---------- The skull ----------
  // Drawn in a 100-unit-wide box; eyes and nose are holes, the jaw moves.
  function skullShape(c, jaw) {
    c.beginPath();
    c.moveTo(0, -58);
    c.bezierCurveTo(30, -58, 50, -38, 50, -10);
    c.bezierCurveTo(50, 6, 46, 16, 40, 22);
    c.bezierCurveTo(38, 26, 38, 32, 35, 36);
    c.lineTo(24, 40); c.lineTo(24, 50); c.lineTo(-24, 50); c.lineTo(-24, 40); c.lineTo(-35, 36);
    c.bezierCurveTo(-38, 32, -38, 26, -40, 22);
    c.bezierCurveTo(-46, 16, -50, 6, -50, -10);
    c.bezierCurveTo(-50, -38, -30, -58, 0, -58);
    c.closePath();
    [-1, 1].forEach(function (s) {
      c.moveTo(8 * s, 3);
      c.bezierCurveTo(8 * s, -9, 16 * s, -16, 26 * s, -16);
      c.bezierCurveTo(36 * s, -16, 40 * s, -8, 38 * s, 2);
      c.bezierCurveTo(36 * s, 12, 28 * s, 16, 20 * s, 16);
      c.bezierCurveTo(12 * s, 16, 8 * s, 11, 8 * s, 3);
      c.closePath();
    });
    c.moveTo(0, 18); c.lineTo(6, 30); c.quadraticCurveTo(3, 33, 0, 30); c.quadraticCurveTo(-3, 33, -6, 30); c.closePath();
    c.fill("evenodd");
    c.beginPath();
    c.moveTo(-24, 52 + jaw); c.lineTo(24, 52 + jaw); c.lineTo(27, 60 + jaw);
    c.bezierCurveTo(22, 71 + jaw, 12, 75 + jaw, 0, 75 + jaw);
    c.bezierCurveTo(-12, 75 + jaw, -22, 71 + jaw, -27, 60 + jaw);
    c.closePath();
    c.fill();
    // teeth and a crack, cut out
    c.globalCompositeOperation = "destination-out";
    c.lineWidth = 2.4;
    c.beginPath();
    for (var x = -16; x <= 16; x += 8) { c.moveTo(x, 42); c.lineTo(x, 50.5); c.moveTo(x, 52 + jaw); c.lineTo(x, 60 + jaw); }
    c.stroke();
    c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-6, -58); c.lineTo(-2, -46); c.lineTo(-9, -38); c.lineTo(-4, -28); c.stroke();
    c.globalCompositeOperation = "source-over";
  }

  var skRed = document.createElement("canvas"), skCyan = document.createElement("canvas");
  function renderSkull(cv, ink, k, jaw) {
    var w = Math.ceil(116 * k), h = Math.ceil(150 * k);
    if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    var c = cv.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(dpr * k, 0, 0, dpr * k, (w * dpr) / 2, 64 * k * dpr);
    c.fillStyle = ink;
    skullShape(c, jaw);
    return { w: w, h: h };
  }

  // red skull with a cyan ghost beside it, sliced and shifted when it glitches
  function drawSkull(ctx, cx, cy, S, jaw, g, eyes, t, steady) {
    var k = S / 140;
    var d = renderSkull(skRed, "#FF2B40", k, jaw);
    renderSkull(skCyan, "#22E6FF", k, jaw);
    var w = d.w, h = d.h, x = cx - w / 2, y = cy - h / 2;
    if (!steady && Math.random() < 0.02 + g * 0.08) return; // blinks out now and then
    var ab = steady ? 2 : 1.5 + g * 7 + Math.sin(t * 9);
    ctx.save();
    // the cyan ghost sits behind, so it only shows as a fringe on one side
    ctx.globalAlpha = 0.75;
    ctx.drawImage(skCyan, x + ab, y + (g > 0.5 ? (Math.random() - 0.5) * 4 : 0), w, h);
    ctx.globalAlpha = 1;
    ctx.shadowColor = "rgba(255,30,50,0.8)";
    ctx.shadowBlur = 28;
    ctx.drawImage(skRed, x - ab * 0.4, y, w, h);
    ctx.shadowBlur = 0;
    var n = steady ? 0 : Math.floor(g * 6 + (Math.random() < 0.15 ? 2 : 0));
    for (var i = 0; i < n; i++) {
      var sy = Math.random() * h * 0.95, sh = Math.min(3 + Math.random() * h * 0.12, h - sy);
      var dx = (Math.random() - 0.5) * 50 * Math.max(0.3, g);
      ctx.drawImage(skRed, 0, sy * dpr, w * dpr, sh * dpr, x + dx, y + sy, w, sh);
    }
    if (eyes > 0) { // glowing eyes
      [-1, 1].forEach(function (s) {
        var ex = cx + 23 * k * s, ey = y + 64 * k;
        var r = (6 + eyes * 10) * k * (steady ? 1 : 0.85 + Math.random() * 0.3);
        var gr = ctx.createRadialGradient(ex, ey, 0, ex, ey, r * 2.2);
        gr.addColorStop(0, "rgba(255,255,255," + eyes + ")");
        gr.addColorStop(0.3, "rgba(255,60,80," + eyes * 0.9 + ")");
        gr.addColorStop(1, "rgba(255,0,30,0)");
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(ex, ey, r * 2.2, 0, Math.PI * 2); ctx.fill();
      });
    }
    ctx.restore();
  }

  // ---------- The terminal ----------
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTerminal(ctx, L, rt, live, alpha) {
    var x = L.bx, y = L.by, w = L.bw, h = L.bh;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(255,30,50,0.5)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "rgba(16,0,4,0.92)";
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,70,90,0.6)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,60,80,0.1)";
    ctx.fillRect(x + 1, y + 1, w - 2, 23);
    ["#FF3B4E", "#B3122A", "#5A0612"].forEach(function (c, i) {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(x + 14 + i * 14, y + 12, 4, 0, Math.PI * 2); ctx.fill();
    });
    ctx.font = "11px " + MONO;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,200,205,0.6)";
    ctx.fillText("guest@gregguu: ~", x + w / 2, y + 12);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    var r = rows(rt, L.cols, live), list = r.rows;
    var tx = x + 12, ty = y + 24 + 12, cw = L.cw, lh = L.lh;
    list.forEach(function (row, i) {
      var ry = ty + i * lh;
      if (row.tone === "err" && rt < 2.95 && Math.floor(rt * 4) % 2 === 0) { // the error line blinks
        ctx.fillStyle = "rgba(255,40,60,0.22)";
        ctx.fillRect(tx - 4, ry - 2, w - 16, lh);
      }
      ctx.font = (row.tone === "ok" || row.tone === "err" ? "700 " : "") + L.f + "px " + MONO;
      row.chars.forEach(function (ch, j) {
        var cx = tx + j * cw;
        if (ch[0] === "█") { ctx.fillStyle = ch[1]; ctx.fillRect(cx + 1, ry + 2, cw - 2, lh - 7); return; }
        if (ch[0] === "░") { ctx.fillStyle = "rgba(255,138,149,0.22)"; ctx.fillRect(cx + 1, ry + 2, cw - 2, lh - 7); return; }
        ctx.fillStyle = ch[1];
        ctx.fillText(ch[0], cx, ry);
      });
    });
    // blinking cursor at the end
    var last = list[list.length - 1];
    if (last && (r.typing || Math.floor(rt * 2.5) % 2 === 0)) {
      ctx.fillStyle = "#FF5A6A";
      ctx.fillRect(tx + last.chars.length * cw + 1, ty + (list.length - 1) * lh + 1, cw * 0.62, L.f + 1);
    }
    ctx.restore();
  }

  // Where everything sits in the red world: skull on top, terminal under it,
  // room for the ship's loop, and the portal near the bottom
  function layout(ctx, W, H) {
    var L = {};
    L.f = W < 480 ? 12 : W < 900 ? 13 : 15;
    ctx.font = L.f + "px " + MONO;
    L.cw = ctx.measureText("M").width;
    L.lh = Math.round(L.f * 1.55);
    L.bw = Math.min(W - 32, 620);
    L.cols = Math.max(20, Math.floor((L.bw - 24) / L.cw));
    L.bh = 24 + 12 + rows(99, L.cols, false).rows.length * L.lh + 12;
    L.bx = (W - L.bw) / 2;
    L.pr = clamp(Math.min(W, H) * 0.075, 40, 60);
    L.py = H - clamp(H * 0.1, 48, 80);
    L.turn = clamp(W * 0.05, 38, 60);
    var top = clamp(H * 0.04, 12, 40);
    L.S = clamp(Math.min(H * 0.32, W * 0.5), 110, 260);
    for (var pass = 0; pass < 2; pass++) {
      L.sy = top + L.S / 2 + 6;
      L.by = L.sy + L.S / 2 + 14;
      L.hy = L.by + L.bh + L.turn + 30;
      var over = L.hy - (L.py - 70);
      if (over <= 0) break;
      L.S = Math.max(84, L.S - over);
    }
    L.hy = Math.min(L.hy, L.py - 70);
    L.sx = W / 2;
    return L;
  }

  // ---------- The red alert over the page ----------
  function hazard(ctx, y, W, h, t, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip();
    ctx.fillStyle = "#14000A";
    ctx.fillRect(0, y, W, h);
    ctx.fillStyle = "#FF2B40";
    var off = (t * 60) % 24;
    for (var x = -24 + off; x < W + 24; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, y + h); ctx.lineTo(x + 12, y); ctx.lineTo(x + 24, y); ctx.lineTo(x + 12, y + h);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function warning(ctx, W, H) {
    var f = Math.round(clamp(W * 0.03, 15, 28));
    var text = "INTRUSION DETECTED";
    ctx.save();
    ctx.font = "700 " + f + "px " + MONO;
    var tw = ctx.measureText(text).width, icon = f * 1.3, pad = f * 0.8;
    var bw = tw + icon + pad * 2.4, bh = f * 2.2;
    var jx = Math.random() < 0.3 ? (Math.random() - 0.5) * 8 : 0;
    var x = W / 2 - bw / 2 + jx, y = H * 0.2 - bh / 2;
    ctx.shadowColor = "rgba(255,30,50,0.9)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#E0142E";
    ctx.fillRect(x, y, bw, bh);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#FFD0D5";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, bw - 6, bh - 6);
    // warning triangle
    var ix = x + pad + icon / 2, iy = y + bh / 2;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); ctx.moveTo(ix, iy - icon / 2); ctx.lineTo(ix + icon / 2, iy + icon / 2.3); ctx.lineTo(ix - icon / 2, iy + icon / 2.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#E0142E";
    ctx.fillRect(ix - 1.5, iy - icon * 0.18, 3, icon * 0.32);
    ctx.fillRect(ix - 1.5, iy + icon * 0.22, 3, 3);
    ctx.textBaseline = "middle";
    var tx = x + pad * 1.6 + icon;
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgba(34,230,255,0.6)";
    ctx.fillText(text, tx + 2, y + bh / 2 + 1);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(text, tx, y + bh / 2);
    ctx.restore();
  }

  // screen tearing: strips of the frame slide sideways
  function tear(ctx, el, W, H, n, amp) {
    for (var i = 0; i < n; i++) {
      var y = Math.random() * H, h = 3 + Math.random() * 22;
      if ((y + h) * dpr > el.height) continue;
      ctx.drawImage(el, 0, y * dpr, W * dpr, h * dpr, (Math.random() - 0.5) * amp, y, W, h);
    }
  }

  function bang(ctx, x, y, s) { // the "!" over the ship when it's spotted
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.font = "900 26px " + MONO;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#FFFFFF";
    ctx.strokeText("!", 0, 0);
    ctx.fillStyle = "#FF2B40";
    ctx.fillText("!", 0, 0);
    ctx.restore();
  }

  // ---------- The whole thing ----------
  var T_FLY0 = 0.8, T_FLY1 = 2.2, T_SWALLOW = 2.3, T_REALM = 2.6;
  var R_OUT = 1.0, R_TURN0 = 2.55, R_TURN1 = 3.25, R_DIVE = 3.85, R_END = 4.15;

  function start() {
    if (running || K.isBusy()) return;
    running = true;
    if (status) status.textContent = READ;
    LINES.forEach(function (ln) { ln.shown = 0; ln.cued = false; });
    if (K.calm) { still(); return; }
    K.setBusy(true);
    window.ggWarping = true; // the home page ship is ours for now
    root.classList.add("is-breach");

    var C = K.colours();
    C.flame = "#FF3346";
    var cv = K.makeCanvas(), ctx = cv.ctx, el = cv.el;
    var W = innerWidth, H = innerHeight;
    var from = typeof window.ggShipPosition === "function" ? window.ggShipPosition() : null;
    var sx = from ? from.x : W / 2, sy = from ? from.y : H + 40;
    var px = W / 2, py = H * 0.5, R = clamp(Math.min(W, H) * 0.13, 56, 96);
    var path = K.spiralPath(px, py, sx, sy, W, H), r0 = Math.hypot(sx - px, sy - py) || 1;
    var L = layout(ctx, W, H);
    var trail = [], lastS = 0, flash = 0;
    var cues = [[0, "alarm"], [0.05, "glitch"], [0.45, "redPortal"], [T_FLY0, "fly"], [T_FLY1, "enter"], [T_REALM, "glitch"],
      [T_REALM + 2.42, "laugh"], [T_REALM + R_TURN0, "uturn"], [T_REALM + R_DIVE, "enter"]];
    var t0 = performance.now(), prev = t0, finished = false;

    function frame(now) {
      if (finished) return;
      var t = (now - t0) / 1000, dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      while (cues.length && t >= cues[0][0]) sfx(cues.shift()[1]);
      if (t > 1.2) root.classList.remove("is-breach");
      ctx.clearRect(0, 0, W, H);

      if (t < T_REALM) {
        // 1. red alert over the page
        var inA = clamp(t / 0.15, 0, 1), outA = 1 - clamp((t - 1.15) / 0.3, 0, 1);
        var pulse = 0.5 - 0.5 * Math.cos((Math.min(t, 1.2) / 0.6) * Math.PI * 2); // two slow pulses
        ctx.fillStyle = "rgba(255,0,35," + 0.24 * pulse * outA + ")";
        ctx.fillRect(0, 0, W, H);
        var vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
        vig.addColorStop(0, "rgba(160,0,20,0)");
        vig.addColorStop(1, "rgba(160,0,20," + (0.6 * inA * outA + 0.3 * (1 - outA)) + ")");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);
        hazard(ctx, 0, W, 12, t, inA * outA);
        hazard(ctx, H - 12, W, 12, t, inA * outA);
        if (t > 0.08 && t < 1.3 && !(t > 1.0 && Math.random() < 0.35)) warning(ctx, W, H);

        // 2. a red portal opens in the middle and the ship dives in
        var entered = clamp((t - T_FLY1) / 0.15, 0, 1);
        if (t >= 0.45) {
          var open = easeOutBack(clamp((t - 0.45) / 0.5, 0, 1));
          K.drawPortal(ctx, px, py, R * open * (1 + Math.sin(t * 6) * 0.05) * (1 + entered * 0.25), t * 6, true, true);
        }
        if (t < T_FLY0) {
          if (from) K.drawShip(ctx, C, sx + (Math.random() - 0.5) * 2, sy + (Math.random() - 0.5) * 2, -Math.PI / 2, 1, 0.8);
        } else {
          var lin = clamp((t - T_FLY0) / (T_FLY1 - T_FLY0), 0, 1);
          var s = 1 - Math.pow(1 - lin, 2.2), speed = (s - lastS) * 60;
          lastS = s;
          if (s < 1) {
            var here = path(s), ahead = path(Math.min(1, s + 0.005));
            var depth = Math.max(0.07, Math.pow(Math.min(1, Math.hypot(here.x - px, here.y - py) / r0), 0.7));
            trail.push({ x: here.x, y: here.y, w: depth });
            if (trail.length > 30) trail.shift();
            K.drawTrail(ctx, C, trail);
            ctx.save();
            ctx.globalAlpha = 1 - clamp((s - 0.97) / 0.03, 0, 1);
            K.drawShip(ctx, C, here.x, here.y, Math.atan2(ahead.y - here.y, ahead.x - here.x), depth, clamp(0.6 + speed * 6, 0.6, 2));
            ctx.restore();
          }
        }
        if (entered > 0) K.glowAt(ctx, px, py, R * (1.2 + entered), 0.9 * entered, true);

        // 3. the portal swallows the screen
        if (t > T_SWALLOW) {
          var f = clamp((t - T_SWALLOW) / (T_REALM - T_SWALLOW), 0, 1);
          var far = Math.hypot(W / 2, H / 2) + 20;
          var rr = R * 1.25 + (far - R * 1.25) * f * f * f;
          ctx.save();
          ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.clip();
          K.drawRealm(ctx, W, H, t);
          ctx.restore();
          ctx.save();
          ctx.lineWidth = 6;
          ctx.shadowColor = "rgba(255,30,50,0.95)";
          ctx.shadowBlur = 18;
          ctx.strokeStyle = "rgba(255,59,78," + (1 - f * 0.6) + ")";
          ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        requestAnimationFrame(frame);
        return;
      }

      // 4. the red world
      var rt = t - T_REALM;
      if (rt < 0.05 && onHome()) { root.style.scrollBehavior = "auto"; window.scrollTo(0, 0); root.style.scrollBehavior = ""; }
      K.drawRealm(ctx, W, H, t);
      var g = 0.12;
      if (rt < 0.35) g = 1 - (rt / 0.35) * 0.8;
      else if (rt > 1.45 && rt < 1.6) g = 0.6;
      else if (rt > 2.4 && rt < 2.9) g = 0.9;
      else if (Math.random() < 0.02) g = 0.7;
      var eyes = rt < 1.45 ? 0.25 : rt < 2.4 ? 0.6 : 1;
      var jaw = rt > 2.42 && rt < 3.2 ? 9 * (0.5 + 0.5 * Math.sin(rt * 30)) // laughing
        : rt > 1.45 && rt < 1.75 ? 4 * (0.5 + 0.5 * Math.sin(rt * 34))
          : 1.5 + Math.sin(rt * 2);
      drawSkull(ctx, L.sx, L.sy, L.S, jaw, g, eyes, rt, false);
      if (rt > 0.15) drawTerminal(ctx, L, rt, true, clamp((rt - 0.15) / 0.15, 0, 1));

      // the portal home, near the bottom
      var exit = clamp((rt - R_DIVE) / 0.15, 0, 1);
      K.drawPortal(ctx, W / 2, L.py, L.pr * easeOutBack(clamp(rt / 0.4, 0, 1)) * (1 + Math.sin(t * 6) * 0.05) * (1 + exit * 0.3), t * 6, true, true);

      // the ship: out of the portal, up to look, spotted, U-turn, back in
      var shx, shy, head, size = 1.25, flame = 0.9;
      var hx = W / 2 - L.turn, hy = L.hy;
      if (rt < R_OUT) {
        var e = easeOut(clamp(rt / R_OUT, 0, 1));
        shx = W / 2 + (hx - W / 2) * e;
        shy = L.py + (hy - L.py) * e;
        head = -Math.PI / 2 - 0.4 * (1 - e);
        size = 0.15 + 1.1 * e;
        flame = 1.4 - e * 0.5;
      } else if (rt < R_TURN0) {
        shx = hx + (rt > 2.4 ? (Math.random() - 0.5) * 2 : 0);
        shy = hy + Math.sin(rt * 3) * 4;
        head = -Math.PI / 2;
      } else if (rt < R_TURN1) {
        var phi = Math.PI + Math.PI * easeInOut((rt - R_TURN0) / (R_TURN1 - R_TURN0));
        shx = W / 2 + Math.cos(phi) * L.turn;
        shy = hy + Math.sin(phi) * L.turn;
        head = phi + Math.PI / 2;
        flame = 1.6;
      } else if (rt < R_DIVE) {
        var u = easeInOut((rt - R_TURN1) / (R_DIVE - R_TURN1)), v = 1 - u;
        var ax = W / 2 + L.turn, ay = hy, cx2 = W / 2 + L.turn, cy2 = (hy + L.py) / 2 + 10, bx = W / 2, by = L.py;
        shx = v * v * ax + 2 * v * u * cx2 + u * u * bx;
        shy = v * v * ay + 2 * v * u * cy2 + u * u * by;
        var tx = 2 * v * (cx2 - ax) + 2 * u * (bx - cx2), ty = 2 * v * (cy2 - ay) + 2 * u * (by - cy2);
        head = Math.atan2(ty, tx);
        size = Math.max(0.07, 1.25 * Math.pow(v, 0.7));
        flame = 1.8;
      }
      if (rt < R_DIVE) {
        trail.push({ x: shx, y: shy, w: size * 0.8 });
        if (trail.length > 26) trail.shift();
        K.drawTrail(ctx, C, trail);
        ctx.save();
        ctx.shadowColor = "rgba(255,60,80,0.9)";
        ctx.shadowBlur = 18;
        K.drawShip(ctx, C, shx, shy, head, size, flame);
        ctx.restore();
        if (rt > 2.4 && rt < 2.95) bang(ctx, shx, shy - 40 * size, easeOutBack(clamp((rt - 2.4) / 0.2, 0, 1)));
      } else if (trail.length) {
        trail.splice(0, 3);
        K.drawTrail(ctx, C, trail);
      }

      // one red flash when the ship is spotted, a bright one as it goes home
      if (rt > 2.4 && !flash) flash = 1;
      if (flash > 0) {
        ctx.fillStyle = "rgba(255,20,45," + 0.25 * flash + ")";
        ctx.fillRect(0, 0, W, H);
        flash = Math.max(0.0001, flash - dt * 3.5);
        if (flash <= 0.0001) flash = -1;
      }
      if (exit > 0) K.glowAt(ctx, W / 2, L.py, L.pr * (1.5 + exit * 3), 0.9 * exit, true);
      var n = g > 0.5 ? 3 : Math.random() < 0.05 ? 1 : 0;
      if (n) tear(ctx, el, W, H, n, 10 + 30 * g);

      if (rt >= R_END) { finish(); return; }
      requestAnimationFrame(frame);
    }

    // 5. back to the home page: the ship comes out of a red portal and lands
    function finish() {
      if (finished) return;
      finished = true;
      document.removeEventListener("click", skip, true);
      document.removeEventListener("keydown", skipKey, true);
      root.classList.remove("is-breach");
      if (onHome()) {
        root.style.scrollBehavior = "auto";
        window.scrollTo(0, 0);
        root.style.scrollBehavior = "";
        if (window.ggShipPark) window.ggShipPark();
        K.comeOut({ red: true, done: function () { K.setBusy(false); running = false; } });
        requestAnimationFrame(function () { el.remove(); }); // after the arrival has drawn its first frame
      } else {
        try { sessionStorage.setItem("gg-warp", JSON.stringify({ t: Date.now(), red: true })); } catch (e) { /* storage unavailable */ }
        location.href = HOME;
      }
    }
    function skip(e) { e.preventDefault(); e.stopPropagation(); finish(); }
    function skipKey(e) { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") skip(e); }
    setTimeout(function () {
      document.addEventListener("click", skip, true);
      document.addEventListener("keydown", skipKey, true);
    }, 0);
    requestAnimationFrame(frame);
  }

  // Reduced motion: one still frame of the red world, then back home
  function still() {
    var cv = K.makeCanvas(), ctx = cv.ctx, W = innerWidth, H = innerHeight;
    K.drawRealm(ctx, W, H, 0);
    var L = layout(ctx, W, H);
    drawSkull(ctx, L.sx, L.sy, L.S, 2, 0, 0.8, 0, true);
    drawTerminal(ctx, L, 99, false, 1);
    ctx.font = "13px " + MONO;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,200,205,0.8)";
    ctx.fillText("Click or press any key to go back", W / 2, Math.min(H - 24, L.by + L.bh + 40));
    function close(e) {
      e.preventDefault();
      document.removeEventListener("click", close, true);
      document.removeEventListener("keydown", close, true);
      cv.el.remove();
      running = false;
      if (!onHome()) location.href = HOME;
    }
    setTimeout(function () {
      document.addEventListener("click", close, true);
      document.addEventListener("keydown", close, true);
    }, 0);
  }

  btn.addEventListener("click", function (e) {
    e.preventDefault();
    start();
  });
})();
