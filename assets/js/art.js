/*
 * Art for "Detailed graphics": pixel asteroids, the ship, its laser bolts, the
 * power-ups and the portal (made with PixelLab), used by the game, the warp
 * and the secret.
 * The Graphics switch in the menu turns it off, and everything goes back to
 * the plain drawn shapes. The choice is saved.
 */
(function () {
  "use strict";

  var KEY = "gg-gfx";
  var root = document.documentElement;
  var me = document.currentScript && document.currentScript.src;
  var IMG = me ? me.replace(/js\/art\.js.*$/, "img/") : "/assets/img/";
  var UP = 4; // pixel art is enlarged 4x with hard edges, so it stays crisp when drawn smooth and rotated
  var loaded = false, waiting = [];

  function detailedChoice() {
    try { return localStorage.getItem(KEY) !== "simple"; } catch (e) { return true; }
  }

  // cut one tile out of a sheet, trim the empty edges, enlarge it with hard pixels
  function tile(img, x, y, w, h) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var g = c.getContext("2d");
    g.drawImage(img, x, y, w, h, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data;
    var x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      if (d[(j * w + i) * 4 + 3] > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    }
    if (x1 < 0) return null;
    var tw = x1 - x0 + 1, th = y1 - y0 + 1;
    var out = document.createElement("canvas");
    out.width = tw * UP; out.height = th * UP;
    var o = out.getContext("2d");
    o.imageSmoothingEnabled = false;
    o.drawImage(c, x0, y0, tw, th, 0, 0, tw * UP, th * UP);
    return { c: out, w: tw, h: th };
  }

  function load(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = rej;
      im.src = IMG + src;
    });
  }

  var art = {
    rocksBig: [], rocksSmall: [], shipLight: null, shipDark: null, bolt: null, boltAuto: null, burst: null,
    triple: null, shield: null, portal: null, portalEdge: null, boom: {},
    detailed: function () { return loaded && detailedChoice(); },
    // the ship follows the theme, like the drawn one: white at night, dark navy by day
    ship: function () { return root.getAttribute("data-theme") === "dark" ? art.shipLight : art.shipDark; },
    onReady: function (fn) { if (loaded) fn(); else waiting.push(fn); },
    // draw a sprite centred on x, y, `w` pixels wide, turned by `angle`
    draw: function (ctx, s, x, y, w, angle) {
      if (!s) return;
      var h = w * s.h / s.w;
      ctx.save();
      ctx.translate(x, y);
      if (angle) ctx.rotate(angle);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(s.c, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  };
  window.ggArt = art;

  // The portal art is blue. The secret's portals take other colours: the same
  // art recoloured by brightness (dark, mid, bright), worked out once per colour.
  function rgb(str) { return str.split(",").map(Number); }
  art.tinted = function (s, P) {
    if (!s || !P) return s;
    var key = P.core + "|" + P.mid + "|" + P.edge;
    s.tints = s.tints || {};
    if (s.tints[key]) return s.tints[key];
    var c = document.createElement("canvas");
    c.width = s.c.width; c.height = s.c.height;
    var g = c.getContext("2d");
    g.drawImage(s.c, 0, 0);
    var img = g.getImageData(0, 0, c.width, c.height), d = img.data;
    var stops = [[0, rgb(P.fade)], [0.35, rgb(P.edge)], [0.7, rgb(P.mid)], [1, rgb(P.core)]];
    for (var i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      var L = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255, j = 1;
      while (j < stops.length - 1 && L > stops[j][0]) j++;
      var a = stops[j - 1], b = stops[j], k = Math.max(0, Math.min(1, (L - a[0]) / (b[0] - a[0])));
      d[i] = a[1][0] + (b[1][0] - a[1][0]) * k;
      d[i + 1] = a[1][1] + (b[1][1] - a[1][1]) * k;
      d[i + 2] = a[1][2] + (b[1][2] - a[1][2]) * k;
    }
    g.putImageData(img, 0, 0);
    s.tints[key] = { c: c, w: s.w, h: s.h };
    return s.tints[key];
  };

  Promise.all([load("art/asteroids.png"), load("art/ships.png"), load("art/powerups.png"), load("art/portal.png"), load("art/boom.png")]).then(function (im) {
    var rocks = im[0], ships = im[1], ups = im[2], gate = im[3], boom = im[4], i;
    for (i = 0; i < 4; i++) art.rocksBig.push(tile(rocks, i * 128, 0, 128, 128));
    var skip = { 2: 1, 9: 1, 13: 1 }; // three odd shapes left out
    for (i = 0; i < 16; i++) if (!skip[i]) art.rocksSmall.push(tile(rocks, (i % 8) * 64, 128 + Math.floor(i / 8) * 64, 64, 64));
    // ships.png: the white ship (dark mode), the same ship in dark navy (light mode), two bolts, a hit burst
    art.shipLight = tile(ships, 0, 0, 64, 64);
    art.shipDark = tile(ships, 64, 0, 64, 64);
    art.bolt = tile(ships, 128, 16, 32, 32);
    art.boltAuto = tile(ships, 160, 16, 32, 32);
    art.burst = tile(ships, 192, 16, 32, 32);
    // powerups.png: the triple-shot orb, the shield orb
    art.triple = tile(ups, 0, 0, 32, 32);
    art.shield = tile(ups, 32, 0, 32, 32);
    // portal.png: the swirl, and a wispy edge that turns the other way over it
    art.portal = tile(gate, 0, 0, 64, 64);
    art.portalEdge = tile(gate, 64, 0, 64, 64);
    // boom.png: the ship's explosion, in the order it plays, then the extras
    ["flash", "core", "ball", "billow", "smoke", "ring", "embers", "scatter"].forEach(function (k, j) {
      art.boom[k] = tile(boom, (j % 4) * 64, Math.floor(j / 4) * 64, 64, 64);
    });
    // the smoke is the last fireball, dimmed to grey
    var sm = art.boom.smoke;
    if (sm) {
      var c = document.createElement("canvas"); c.width = sm.c.width; c.height = sm.c.height;
      var g = c.getContext("2d"); g.drawImage(sm.c, 0, 0);
      var d = g.getImageData(0, 0, c.width, c.height), px = d.data;
      for (var q = 0; q < px.length; q += 4) {
        var L = (px[q] + px[q + 1] + px[q + 2]) / 3 * 0.5 + 58; // mid grey: shows on dark and light pages
        px[q] = L; px[q + 1] = L; px[q + 2] = L + 8;
      }
      g.putImageData(d, 0, 0);
      art.boom.ash = { c: c, w: sm.w, h: sm.h };
    }
    art.rocksBig = art.rocksBig.filter(Boolean);
    art.rocksSmall = art.rocksSmall.filter(Boolean);
    loaded = true;
    waiting.forEach(function (fn) { fn(); });
    waiting = [];
    document.dispatchEvent(new CustomEvent("gfxchange"));
  }, function () { /* art failed to load: simple shapes it is */ });

  // ---------- the Graphics switch in the menu ----------
  function sync() {
    var on = detailedChoice();
    root.setAttribute("data-gfx", on ? "detailed" : "simple");
    Array.prototype.forEach.call(document.querySelectorAll("[data-setting-gfx]"), function (b) {
      b.setAttribute("aria-checked", on ? "true" : "false");
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-setting-gfx]") : null;
    if (!b) return;
    var on = !detailedChoice();
    try { localStorage.setItem(KEY, on ? "detailed" : "simple"); } catch (err) { /* storage unavailable */ }
    sync();
    if (window.ggSound) window.ggSound.play(on ? "on" : "off");
    document.dispatchEvent(new CustomEvent("gfxchange"));
  });
  sync();
})();
