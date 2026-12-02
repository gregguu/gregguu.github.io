/*
 * Warp jump between pages. Click a link to another page on this site and the
 * ship flies to it, goes to warp with the stars streaking past, and dives
 * through a blue portal that opens on the link. The next page opens out of
 * the same portal.
 *
 * Skipped with reduced motion, for links that leave the site, new tabs,
 * and links on the same page (like #contact).
 */
(function () {
  "use strict";

  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;
  var KEY = "gg-warp";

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

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var easeOutBack = function (x) { var c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  var easeIn = function (x) { return x * x * x; };

  // The blue portal: a glowing ring with a bright core and spinning arcs
  function drawPortal(ctx, x, y, r, spin, dark) {
    if (r <= 0.5) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(235,250,255,0.95)");
    g.addColorStop(0.35, "rgba(110,220,255,0.85)");
    g.addColorStop(0.75, "rgba(39,90,230,0.75)");
    g.addColorStop(1, "rgba(39,71,201,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = "rgba(90,200,255,0.9)";
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3;
    ctx.strokeStyle = dark ? "#8FE3FF" : "#2E7FE0";
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(200,245,255,0.9)";
    for (var i = 0; i < 3; i++) {
      var a = spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.72, r * 0.66, 0, a, a + 1.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawShip(ctx, C, x, y, angle, scale, flame) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.scale(scale, scale);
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

  // ---------- Leaving: fly to the link and jump ----------
  var busy = false;

  function jump(link, href) {
    busy = true;
    window.ggWarping = true;
    var C = colours();
    var cv = makeCanvas(), ctx = cv.ctx;
    var W = innerWidth, H = innerHeight;
    var box = link.getBoundingClientRect();
    var px = box.left + box.width / 2, py = box.top + box.height / 2;
    var R = clamp(Math.max(box.width, box.height) * 0.6, 34, 80);

    // Start from the home page ship if there is one, else fly in from below
    var start = typeof window.ggShipPosition === "function" ? window.ggShipPosition() : null;
    var sx = start ? start.x : W / 2, sy = start ? start.y : H + 40;
    var mx = (sx + px) / 2, my = (sy + py) / 2;
    var nx = -(py - sy), ny = px - sx, nl = Math.hypot(nx, ny) || 1;
    var bend = Math.min(160, nl * 0.25);
    var cx = mx + (nx / nl) * bend, cy = my + (ny / nl) * bend;

    var stars = [];
    for (var i = 0; i < 110; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, z: 0.4 + Math.random() * 0.6 });
    }

    var t0 = performance.now(), lastS = 0, done = false;
    var END = 1050;

    function go() {
      if (done) return;
      done = true;
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now() })); } catch (e) { /* storage unavailable */ }
      location.href = href;
    }

    function frame(now) {
      var ms = now - t0, t = ms / 1000;
      ctx.clearRect(0, 0, W, H);

      var open = easeOutBack(clamp(t / 0.3, 0, 1));
      var s = easeIn(clamp((t - 0.12) / 0.68, 0, 1));
      var speed = (s - lastS) * 60;
      lastS = s;

      // warp streaks pour into the portal, longer as the ship speeds up
      var warp = clamp(t / 0.8, 0, 1);
      ctx.lineCap = "round";
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var dx = px - st.x, dy = py - st.y, d = Math.hypot(dx, dy) || 1;
        var pull = (40 + 1400 * warp * warp) * st.z / 60;
        st.x += (dx / d) * pull;
        st.y += (dy / d) * pull;
        if (d < R * 0.6) { st.x = Math.random() * W; st.y = Math.random() < 0.5 ? -10 : H + 10; continue; }
        var len = 2 + warp * warp * 90 * st.z;
        ctx.strokeStyle = C.dark ? "rgba(200,235,255," + (0.25 + 0.6 * st.z) + ")" : "rgba(39,90,200," + (0.15 + 0.45 * st.z) + ")";
        ctx.lineWidth = 1 + st.z * 1.4;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - (dx / d) * len, st.y - (dy / d) * len);
        ctx.stroke();
      }

      drawPortal(ctx, px, py, R * open * (1 + Math.max(0, s - 0.9) * 2), t * 7, C.dark);

      if (s < 1) {
        var u = s, iu = 1 - u;
        var x = iu * iu * sx + 2 * iu * u * cx + u * u * px;
        var y = iu * iu * sy + 2 * iu * u * cy + u * u * py;
        var tx = 2 * iu * (cx - sx) + 2 * u * (px - cx);
        var ty = 2 * iu * (cy - sy) + 2 * u * (py - cy);
        var scale = 1.4 - 1.3 * u * u;
        drawShip(ctx, C, x, y, Math.atan2(ty, tx), scale, clamp(0.4 + speed * 8, 0.4, 2.2));
      }

      // flash out of the portal and fill the screen
      if (t > 0.8) {
        var f = clamp((t - 0.8) / 0.25, 0, 1);
        var far = Math.hypot(Math.max(px, W - px), Math.max(py, H - py));
        ctx.fillStyle = C.paper;
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(px, py, R + (far - R) * easeIn(f), 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.lineWidth = 6;
        ctx.strokeStyle = "rgba(90,200,255," + (1 - f) + ")";
        ctx.beginPath();
        ctx.arc(px, py, R + (far - R) * easeIn(f), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (ms >= END) { go(); return; }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    // a second click skips the show
    document.addEventListener("click", function skip(e) { e.preventDefault(); go(); }, { capture: true, once: true });
  }

  function shouldWarp(e, a) {
    if (calm || busy) return false;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
    if (!a || a.target === "_blank" || a.hasAttribute("download") || a.hasAttribute("data-no-warp")) return false;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return false; }
    if (url.origin !== location.origin) return false;
    if (url.pathname === location.pathname && url.search === location.search) return false; // same page, e.g. #contact
    // the game is its own app; just open it
    if (/^\/space-raider-xd\//.test(url.pathname)) return false;
    return true;
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a[href]") : null;
    if (!shouldWarp(e, a)) return;
    e.preventDefault();
    jump(a, a.href);
  });

  // ---------- Arriving: open out of the portal ----------
  function arrive() {
    var info = null;
    try { info = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) { info = null; }
    root.classList.remove("warp-arriving");
    if (!info || Date.now() - info.t > 4000 || calm) return;
    var C = colours();
    var cv = makeCanvas(), ctx = cv.ctx;
    var W = innerWidth, H = innerHeight, px = W / 2, py = H * 0.42;
    var far = Math.hypot(W, H);
    var t0 = performance.now();
    function frame(now) {
      var t = (now - t0) / 1000;
      var f = clamp(t / 0.55, 0, 1);
      var r = 40 + (far - 40) * (1 - Math.pow(1 - f, 3));
      ctx.clearRect(0, 0, W, H);
      // the page shows through a growing hole in a paper sheet
      ctx.fillStyle = C.paper;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      ctx.save();
      ctx.shadowColor = "rgba(90,200,255,0.9)";
      ctx.shadowBlur = 16;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(80,190,255," + (1 - f) + ")";
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      if (f < 1) requestAnimationFrame(frame);
      else cv.el.remove();
    }
    requestAnimationFrame(frame);
  }
  arrive();

  // Back button: the page comes back from cache mid-jump, so clean up
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    busy = false;
    window.ggWarping = false;
    root.classList.remove("warp-arriving");
    Array.prototype.forEach.call(document.querySelectorAll("canvas.warp"), function (c) { c.remove(); });
  });
})();
