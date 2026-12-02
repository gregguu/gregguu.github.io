/*
 * Surface: a faint dot grid behind the page that dents under the pointer,
 * as if the cursor had weight. The dent trails the pointer slightly and
 * presses deeper while the mouse button is held.
 *
 * Touch screens and reduced-motion settings get a still grid.
 */
(function () {
  "use strict";

  var canvas = document.createElement("canvas");
  canvas.className = "surface";
  canvas.setAttribute("aria-hidden", "true");
  document.body.insertBefore(canvas, document.body.firstChild);
  var ctx = canvas.getContext("2d");

  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
  var interactive = !mq("(prefers-reduced-motion: reduce)") && mq("(hover: hover) and (pointer: fine)");

  var GAP = 26;          // grid spacing, px
  var RADIUS = 150;      // reach of the dent, px
  var PUSH = 9;          // how far dots are pushed aside at full depth, px
  var DOT = 1.25;        // dot radius, px

  // Colours come from CSS so the grid follows the light/dark theme
  var INK, ALPHA, SHADE, SHADE_ALPHA, LIGHT_ALPHA;
  function readColours() {
    var css = getComputedStyle(document.documentElement);
    var get = function (name, fallback) { return css.getPropertyValue(name).trim() || fallback; };
    INK = get("--surface-dot", "26, 34, 53");
    ALPHA = parseFloat(get("--surface-dot-alpha", "0.16"));
    SHADE = get("--surface-shade", INK);
    SHADE_ALPHA = parseFloat(get("--surface-shade-alpha", "0.045"));
    LIGHT_ALPHA = parseFloat(get("--surface-light-alpha", "0.22"));
  }
  readColours();

  var w = 0, h = 0, dpr = 1;
  var target = { x: -9999, y: -9999 };
  var pos = { x: -9999, y: -9999 };
  var depth = 0, depthTarget = 0;
  var inside = false, pressed = false;
  var raf = 0, last = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    request();
  }

  function request() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    var dt = Math.min((now - last) / 16.67 || 1, 3); // in 60fps frames
    last = now;

    // The dent follows with a little lag and sinks in or springs back
    depthTarget = inside ? (pressed ? 1.7 : 1) : 0;
    var follow = 1 - Math.pow(1 - 0.2, dt);
    var sink = 1 - Math.pow(1 - (depthTarget > depth ? 0.14 : 0.08), dt);
    pos.x += (target.x - pos.x) * follow;
    pos.y += (target.y - pos.y) * follow;
    depth += (depthTarget - depth) * sink;

    draw();

    var moving = Math.abs(target.x - pos.x) > 0.3 || Math.abs(target.y - pos.y) > 0.3;
    var settling = Math.abs(depthTarget - depth) > 0.005;
    if (interactive && (moving || settling)) request();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var d = interactive ? depth : 0;
    var cx = pos.x, cy = pos.y;

    // Soft shading inside the dent: shadow toward the top-left wall,
    // light catching the bottom-right, as if lit from the top-left
    if (d > 0.01) {
      var off = RADIUS * 0.14;
      var shade = ctx.createRadialGradient(cx - off, cy - off, 0, cx - off, cy - off, RADIUS);
      shade.addColorStop(0, "rgba(" + SHADE + "," + (SHADE_ALPHA * d) + ")");
      shade.addColorStop(1, "rgba(" + SHADE + ",0)");
      ctx.fillStyle = shade;
      ctx.fillRect(cx - RADIUS * 1.2, cy - RADIUS * 1.2, RADIUS * 2.4, RADIUS * 2.4);

      var lite = ctx.createRadialGradient(cx + off, cy + off, RADIUS * 0.55, cx + off, cy + off, RADIUS * 1.05);
      lite.addColorStop(0, "rgba(255,255,255,0)");
      lite.addColorStop(0.5, "rgba(255,255,255," + (LIGHT_ALPHA * d) + ")");
      lite.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = lite;
      ctx.fillRect(cx - RADIUS * 1.3, cy - RADIUS * 1.3, RADIUS * 2.6, RADIUS * 2.6);
    }

    // The grid scrolls with the page, so it reads as part of the paper
    var oy = -(window.scrollY % GAP);
    var r2 = RADIUS * RADIUS;

    // Untouched dots go in one batch
    ctx.fillStyle = "rgba(" + INK + "," + ALPHA + ")";
    ctx.beginPath();
    var near = [];
    for (var y = oy + GAP / 2; y < h + GAP; y += GAP) {
      for (var x = GAP / 2; x < w + GAP; x += GAP) {
        var dx = x - cx, dy = y - cy;
        var dist2 = dx * dx + dy * dy;
        if (d > 0.01 && dist2 < r2) {
          near.push(x, y, dx, dy, dist2);
        } else {
          ctx.moveTo(x + DOT, y);
          ctx.arc(x, y, DOT, 0, Math.PI * 2);
        }
      }
    }
    ctx.fill();

    // Dots in the dent: pushed outward, smaller toward the centre,
    // darker on the shadowed wall
    for (var i = 0; i < near.length; i += 5) {
      var px = near[i], py = near[i + 1], ddx = near[i + 2], ddy = near[i + 3];
      var dist = Math.sqrt(near[i + 4]) || 0.001;
      var t = 1 - dist / RADIUS;
      var f = t * t * (3 - 2 * t);                  // smoothstep falloff
      var k = f * d;
      var nx = ddx / dist, ny = ddy / dist;
      var x2 = px + nx * PUSH * k;
      var y2 = py + ny * PUSH * k;
      var size = DOT * (1 - 0.32 * Math.min(k, 1.4));
      var wall = Math.max(0, -(nx + ny) * 0.7071);  // facing the light source
      var alpha = ALPHA * (1 + 1.375 * k * (0.4 + wall));
      ctx.fillStyle = "rgba(" + INK + "," + Math.min(alpha, ALPHA * 3.75).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(x2, y2, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (interactive) {
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      if (!inside) {
        // Start the dent where the pointer is, not where it last left
        pos.x = e.clientX;
        pos.y = e.clientY;
      }
      inside = true;
      target.x = e.clientX;
      target.y = e.clientY;
      request();
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", function () {
      inside = false;
      pressed = false;
      request();
    });
    window.addEventListener("blur", function () { inside = false; pressed = false; request(); });
    window.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button === 0) { pressed = true; request(); }
    }, { passive: true });
    window.addEventListener("pointerup", function () { pressed = false; request(); }, { passive: true });
  }

  document.addEventListener("themechange", function () { readColours(); request(); });
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", resize);
  resize();
})();
