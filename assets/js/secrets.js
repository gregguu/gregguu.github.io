/*
 * Small secrets that live on every page.
 *
 * - The browser console says hi, for anyone who opens the developer tools.
 * - Click the GG logo five times quickly and it falls apart into its own
 *   pixels, then they fly back and it builds itself again. (Off with the
 *   Animations switch or reduced motion.)
 */
(function () {
  "use strict";

  // ---------- hello, developer ----------
  try {
    var src = document.querySelector(".colophon a");
    var url = src ? src.href : "https://github.com/gregguu/gregguu.github.io";
    var hi = [
      "█   █  ███",
      "█   █   █ ",
      "█████   █ ",
      "█   █   █ ",
      "█   █  ███"
    ].join("\n");
    console.log("%c" + hi, "color:#4263EB;font-family:monospace;font-size:14px;line-height:1.1;font-weight:700");
    var fr = window.ggLang && window.ggLang.fr();
    console.log(fr
      ? "%cMerci de regarder sous le capot.%c\nTout le site est sur GitHub\u00a0: " + url +
        "\nIl y a quelques secrets ici et là. Le sorcier de la page d’accueil les connaît." +
        "\nPour les gens de la sécurité\u00a0: chaque site a un robots.txt. Le mien cache quelque chose.\n- Gregory"
      : "%cThanks for looking under the hood.%c\nThe whole site is on GitHub: " + url +
        "\nThere are a few secrets around here. The wizard on the home page knows them." +
        "\nSecurity folks: every site has a robots.txt. Mine is hiding something.\n- Gregory",
      "font-weight:700;font-size:13px", "font-size:12px");
  } catch (e) { /* no console, no problem */ }

  // ---------- the logo that falls apart ----------
  function motionOK() {
    var off = false;
    try { off = localStorage.getItem("gg-anim") === "off"; } catch (e) { off = false; }
    return !off && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }

  var clicks = [], busy = false;
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest(".wordmark") : null;
    if (!a) return;
    var now = performance.now();
    clicks = clicks.filter(function (t) { return now - t < 1600; });
    clicks.push(now);
    if (clicks.length >= 5 && !busy) { clicks = []; fallApart(a.querySelector(".wordmark__logo")); }
  }, true);

  function fallApart(img) {
    if (!img || !img.complete || !motionOK()) return;
    var r = img.getBoundingClientRect();
    if (!r.width) return;
    // read the logo at 12 x 12: each pixel becomes a piece
    var N = 12, pieces = [], d;
    try {
      var small = document.createElement("canvas");
      small.width = small.height = N;
      var sg = small.getContext("2d");
      sg.drawImage(img, 0, 0, N, N);
      d = sg.getImageData(0, 0, N, N).data;
    } catch (e) { return; }
    var bs = r.width / N, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var i = (y * N + x) * 4;
      if (d[i + 3] < 60) continue;
      var hx = r.left + x * bs, hy = r.top + y * bs, a = Math.atan2(hy - cy, hx - cx) + (Math.random() - 0.5) * 0.8, sp = 90 + Math.random() * 220;
      pieces.push({ hx: hx, hy: hy, x: hx, y: hy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160 - Math.random() * 120,
        rot: 0, spin: (Math.random() - 0.5) * 14, col: "rgb(" + d[i] + "," + d[i + 1] + "," + d[i + 2] + ")", back: 1.35 + Math.random() * 0.35 });
    }
    if (!pieces.length) return;
    busy = true;

    var cv = document.createElement("canvas"), ctx = cv.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    cv.className = "logo-fx";
    cv.setAttribute("aria-hidden", "true");
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    document.body.appendChild(cv);
    img.style.visibility = "hidden";
    sfx("crumble");

    var t0 = performance.now(), last = t0, DONE = 2.3, sparkled = false;
    function ease(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
    function step(now) {
      var T = (now - t0) / 1000, dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, W, H);
      pieces.forEach(function (p) {
        if (T < p.back) { // flung out and falling
          p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.rot += p.spin * dt;
          p.fx = p.x; p.fy = p.y; p.frot = p.rot;
        } else { // and back to its place
          var k = ease(Math.min(1, (T - p.back) / 0.65));
          p.x = p.fx + (p.hx - p.fx) * k; p.y = p.fy + (p.hy - p.fy) * k; p.rot = p.frot * (1 - k);
        }
        ctx.save();
        ctx.translate(p.x + bs / 2, p.y + bs / 2);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.col;
        ctx.fillRect(-bs / 2 - 0.3, -bs / 2 - 0.3, bs + 0.6, bs + 0.6);
        ctx.restore();
      });
      if (!sparkled && T > 1.75) { sparkled = true; sfx("sparkle"); }
      if (T < DONE) { requestAnimationFrame(step); return; }
      img.style.visibility = "";
      img.classList.remove("is-rebuilt");
      void img.offsetWidth;
      img.classList.add("is-rebuilt");
      cv.remove();
      busy = false;
    }
    requestAnimationFrame(step);
  }
})();
