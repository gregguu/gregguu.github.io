/*
 * SystemBuddy himself, for anything that wants him on screen: the breach
 * secret (breach.js) and the terminal's traps (terminal.js).
 *
 * ggBuddy.load() fetches his art (call it early), ggBuddy.ready() says when
 * it's in, and ggBuddy.draw(ctx, st) draws him with his feet at st.x, st.y:
 *   st = { x, y, F (frame size), mode, spin, tilt, alpha, t, k }
 * mode is his face: smile (the thumbs up), panic, worried, focus, zap or aha.
 * His eyes are drawn live on the visor; spin turns him (3D frames in detailed
 * graphics, a flip of the flat logo art in simple). It returns where his
 * eyes, tablet and head ended up, or null if the art isn't loaded yet.
 */
(function () {
  "use strict";

  var me = document.currentScript && document.currentScript.src;
  var IMG = me ? me.replace(/js\/buddy\.js.*$/, "img/systembuddy/") : "/assets/img/systembuddy/";
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOutBack(x) { var c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
  function fancy() { return !!(window.ggArt && window.ggArt.detailed()); }

  // ---------- SystemBuddy's art ----------
  // poses.webp: smile, front (blank visor), worried (blank), focus (blank), 640px each
  // spin.webp: 16 turns of the 3D model, 360px each; flat.webp: the logo art, smile + blank
  var robo = { poses: null, spin: null, flat: null, asked: false };
  function loadRobot() {
    if (robo.asked) return;
    robo.asked = true;
    ["poses", "spin", "flat"].forEach(function (k) {
      var im = new Image();
      im.onload = function () { robo[k] = im; };
      im.src = IMG + k + ".webp";
    });
  }
  // measured from the renders: where the eyes, tablet, head and feet sit in each frame
  var POSE = {
    front:   { col: 1, eye: [334.7, 136, 162.7, 76.4], tab: [0.648, 0.523], top: 0.065, foot: 0.956 },
    worried: { col: 2, eye: [334.7, 132.9, 144.9, 73.8], tab: [0.676, 0.512], top: 0.079, foot: 0.971 },
    focus:   { col: 3, eye: [326.2, 144, 181.3, 78.2], tab: [0.596, 0.519], top: 0.05, foot: 0.969 }
  };
  var FLAT = { w: 397, h: 640, eye: [222.2, 159.2, 161.3, 51.9], tab: [0.798, 0.507] };
  var MODE_POSE = { smile: "front", panic: "front", aha: "front", worried: "worried", focus: "focus", zap: "focus" };


  // ---------- Drawing SystemBuddy ----------
  // origin at his feet; `F` is the frame size; returns his eye box, tablet and head top
  function robotGeom(F, pose) {
    if (fancy() && robo.poses && robo.spin) {
      var P = POSE[pose], top = -P.foot * F, left = -F / 2;
      return { kind: "3d", F: F, top: top, left: left,
        eye: { cx: left + P.eye[0] / 640 * F, cy: top + P.eye[1] / 640 * F, w: P.eye[2] / 640 * F, h: P.eye[3] / 640 * F },
        tab: { x: left + P.tab[0] * F, y: top + P.tab[1] * F }, head: top + P.top * F };
    }
    var h2 = F * 0.89, w2 = h2 * FLAT.w / FLAT.h, t2 = -h2, l2 = -w2 / 2;
    return { kind: "flat", F: F, top: t2, left: l2, w2: w2, h2: h2,
      eye: { cx: l2 + FLAT.eye[0] / FLAT.w * w2, cy: t2 + FLAT.eye[1] / FLAT.h * h2, w: FLAT.eye[2] / FLAT.w * w2, h: FLAT.eye[3] / FLAT.h * h2 },
      tab: { x: l2 + FLAT.tab[0] * w2, y: t2 + FLAT.tab[1] * h2 }, head: t2 };
  }

  // st: { x, y (feet), F, mode, spin (radians, 0 = facing you), tilt, alpha, t }
  function drawRobot(ctx, st) {
    if (!(robo.poses && robo.spin) && !robo.flat) return null;
    var pose = MODE_POSE[st.mode] || "front";
    var G = robotGeom(st.F, pose);
    if (G.kind === "flat" && !robo.flat) return null;
    ctx.save();
    ctx.globalAlpha = st.alpha == null ? 1 : st.alpha;
    ctx.translate(st.x, st.y);
    if (G.kind === "flat") {
      // the flat art can't turn, so it tilts and flips instead
      var tilt = st.tilt || 0;
      if (st.mode === "worried") tilt -= 0.05;
      if (st.mode === "focus" || st.mode === "zap") tilt += 0.06;
      ctx.rotate(tilt);
      var sx = st.spin ? Math.cos(st.spin) : 1;
      ctx.scale(Math.abs(sx) < 0.08 ? 0.08 : sx, 1);
      var col = st.mode === "smile" || st.spin ? 0 : 1;
      ctx.drawImage(robo.flat, col * FLAT.w, 0, FLAT.w, FLAT.h, G.left, G.top, G.w2, G.h2);
    } else if (st.spin) {
      var turns = ((st.spin % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      var k = Math.round(turns / (Math.PI * 2) * 16) % 16;
      ctx.drawImage(robo.spin, (k % 4) * 360, Math.floor(k / 4) * 360, 360, 360, -st.F / 2, -0.956 * st.F, st.F, st.F);
    } else {
      ctx.rotate(st.tilt || 0);
      var c3 = st.mode === "smile" ? 0 : POSE[pose].col;
      ctx.drawImage(robo.poses, c3 * 640, 0, 640, 640, G.left, G.top, st.F, st.F);
    }
    if (!st.spin && st.mode !== "smile") drawEyes(ctx, G.eye, st.mode, st.t, st.k || 0);
    ctx.restore();
    return G;
  }

  // His face is a screen: worried, focused or "aha" eyes drawn on the visor
  function drawEyes(ctx, E, mode, t, k) {
    var s = E.w * 0.15, dx = E.w * 0.27, y = E.cy, lx = E.cx - dx, rx = E.cx + dx;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(56,215,255,0.95)";
    ctx.shadowBlur = s * 1.3;
    ctx.strokeStyle = "#E8FDFF";
    ctx.fillStyle = "#E8FDFF";
    ctx.lineWidth = s * 0.42;
    if (mode === "panic") { // > <
      ctx.beginPath();
      ctx.moveTo(lx - s * 0.7, y - s * 0.75); ctx.lineTo(lx + s * 0.5, y); ctx.lineTo(lx - s * 0.7, y + s * 0.75);
      ctx.moveTo(rx + s * 0.7, y - s * 0.75); ctx.lineTo(rx - s * 0.5, y); ctx.lineTo(rx + s * 0.7, y + s * 0.75);
      ctx.stroke();
    } else if (mode === "worried") { // open eyes, brows up in the middle, a little wobble
      var wob = Math.sin(t * 28) * s * 0.07;
      [lx, rx].forEach(function (x) { ctx.beginPath(); ctx.ellipse(x, y + s * 0.25 + wob, s * 0.55, s * 0.8, 0, 0, Math.PI * 2); ctx.fill(); });
      ctx.lineWidth = s * 0.32;
      ctx.beginPath();
      ctx.moveTo(lx - s * 0.85, y - s * 0.75); ctx.lineTo(lx + s * 0.6, y - s * 1.3);
      ctx.moveTo(rx + s * 0.85, y - s * 0.75); ctx.lineTo(rx - s * 0.6, y - s * 1.3);
      ctx.stroke();
      // a sweat drop slides down the side of the visor
      var d = (t * 0.7) % 1, dxp = E.cx + E.w * 0.6, dyp = E.cy - E.h * 0.35 + d * E.h * 0.7;
      ctx.shadowBlur = 0;
      ctx.globalAlpha *= 1 - d * 0.6;
      ctx.fillStyle = "#9FE8FF";
      ctx.beginPath();
      ctx.moveTo(dxp, dyp - s * 0.75);
      ctx.bezierCurveTo(dxp + s * 0.5, dyp - s * 0.1, dxp + s * 0.45, dyp + s * 0.45, dxp, dyp + s * 0.45);
      ctx.bezierCurveTo(dxp - s * 0.45, dyp + s * 0.45, dxp - s * 0.5, dyp - s * 0.1, dxp, dyp - s * 0.75);
      ctx.fill();
    } else if (mode === "focus" || mode === "zap") { // narrowed, looking down at the tablet; a scan line sweeps
      var blink = mode === "focus" && (t % 1.3) < 0.09 ? 0.15 : 1;
      var ox = s * 0.5, oy = s * 0.3;
      ctx.beginPath();
      [lx, rx].forEach(function (x) {
        ctx.moveTo(x - s * 0.65 + ox, y + oy - s * 0.12 * blink);
        ctx.quadraticCurveTo(x + ox, y + oy + s * 0.25 * blink, x + s * 0.65 + ox, y + oy - s * 0.12 * blink);
      });
      ctx.stroke();
      if (mode === "focus") {
        var sx = E.cx - E.w * 0.5 + ((t * 1.4) % 1) * E.w;
        ctx.globalAlpha *= 0.35;
        ctx.lineWidth = Math.max(1, s * 0.12);
        ctx.beginPath(); ctx.moveTo(sx, E.cy - E.h * 0.45); ctx.lineTo(sx, E.cy + E.h * 0.45); ctx.stroke();
      }
    } else if (mode === "aha") { // wide open
      var grow = 0.7 + 0.3 * easeOutBack(clamp(k, 0, 1));
      ctx.lineWidth = s * 0.34;
      [lx, rx].forEach(function (x) { ctx.beginPath(); ctx.arc(x, y, s * 0.62 * grow, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, s * 0.18, 0, Math.PI * 2); ctx.fill(); });
    }
    ctx.restore();
  }


  window.ggBuddy = {
    load: loadRobot,
    ready: function () { return !!((robo.poses && robo.spin) || robo.flat); },
    draw: drawRobot,
    geom: robotGeom
  };
})();
