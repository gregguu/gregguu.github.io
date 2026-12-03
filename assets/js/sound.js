/*
 * Sound effects, made on the fly with the Web Audio API, so there are no
 * audio files to download. Other scripts call ggSound.play("name").
 *
 * Browsers only allow sound after the visitor clicks, taps or types, so
 * nothing plays before that. The Sound switch in the menu turns it all off,
 * and the choice is saved.
 */
(function () {
  "use strict";

  var KEY = "gg-sound";
  var VOLUME = 0.5;
  var ctx = null, master = null, noiseBuf = null;
  var last = {};

  function enabled() {
    try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; }
  }

  // Make (or wake) the audio engine. Returns null when sound can't play yet.
  function audio() {
    if (!enabled()) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      var comp = ctx.createDynamicsCompressor(); // keeps stacked sounds from getting loud
      comp.threshold.value = -18;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      master = ctx.createGain();
      master.gain.value = VOLUME;
      master.connect(comp);
      comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    if (ctx.state === "running") return ctx;
    // still waking up: only queue sounds that come straight from a click
    var act = navigator.userActivation;
    return !act || act.isActive ? ctx : null;
  }

  function envelope(g, t, a, peak, hold, r) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r);
  }

  // One note: f -> to (Hz), with attack a, hold, release r (seconds)
  function tone(o) {
    var t = ctx.currentTime + (o.at || 0);
    var a = o.a || 0.005, hold = o.hold || 0, r = o.r || 0.1, dur = a + hold + r;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || dur));
    envelope(g, t, a, o.vol || 0.2, hold, r);
    osc.connect(g);
    var out = g;
    if (o.lp) {
      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = o.lp;
      g.connect(lp);
      out = lp;
    }
    out.connect(master);
    if (o.vib) { // wobble: [speed Hz, depth Hz]
      var lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = o.vib[0];
      depth.gain.value = o.vib[1];
      lfo.connect(depth);
      depth.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // A burst of filtered noise: whooshes, crunches, static
  function noise(o) {
    var t = ctx.currentTime + (o.at || 0);
    var a = o.a || 0.005, hold = o.hold || 0, r = o.r || 0.1, dur = a + hold + r;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    var filt = ctx.createBiquadFilter();
    filt.type = o.type || "bandpass";
    filt.Q.value = o.q || 1;
    filt.frequency.setValueAtTime(o.f || 1000, t);
    if (o.to) filt.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || dur));
    var g = ctx.createGain();
    envelope(g, t, a, o.vol || 0.2, hold, r);
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  function arp(notes, gap, o) {
    notes.forEach(function (f, i) {
      var n = {}; for (var k in o) n[k] = o[k];
      n.f = f;
      n.at = (o.at || 0) + i * gap;
      tone(n);
    });
  }

  var SOUNDS = {
    // interface
    tap: function () { tone({ f: 1100, to: 700, a: 0.002, r: 0.06, vol: 0.08 }); },
    on: function () { arp([660, 990], 0.07, { a: 0.003, r: 0.12, vol: 0.1, type: "triangle" }); },
    off: function () { arp([880, 520], 0.07, { a: 0.003, r: 0.12, vol: 0.09, type: "triangle" }); },
    tuck: function () { tone({ f: 1500, to: 1100, a: 0.002, r: 0.05, vol: 0.06, type: "triangle" }); },
    menuOpen: function () {
      noise({ type: "bandpass", f: 300, to: 2600, q: 1.2, a: 0.25, r: 0.5, vol: 0.12 });
      arp([784, 1175, 1568], 0.09, { at: 0.25, a: 0.01, r: 0.6, vol: 0.05 });
    },
    menuClose: function () { noise({ type: "bandpass", f: 2200, to: 300, q: 1.2, a: 0.02, r: 0.3, vol: 0.1 }); },

    // warp
    portalOpen: function () {
      tone({ f: 180, to: 520, slide: 0.5, a: 0.15, hold: 0.2, r: 0.5, vol: 0.12, type: "sawtooth", lp: 1200 });
      tone({ f: 360, to: 1040, slide: 0.5, a: 0.15, hold: 0.2, r: 0.5, vol: 0.06, vib: [7, 12] });
      noise({ f: 800, to: 3000, q: 0.8, a: 0.3, r: 0.4, vol: 0.06 });
    },
    fly: function () {
      noise({ type: "lowpass", f: 300, to: 1800, a: 0.4, hold: 0.4, r: 0.6, vol: 0.12 });
      tone({ f: 90, to: 200, a: 0.3, hold: 0.5, r: 0.5, vol: 0.08, type: "sawtooth", lp: 600 });
    },
    enter: function () {
      tone({ f: 1600, to: 70, slide: 0.4, a: 0.005, r: 0.45, vol: 0.14 });
      noise({ f: 1500, to: 200, q: 2, a: 0.005, r: 0.4, vol: 0.12 });
    },
    hyper: function () {
      noise({ type: "lowpass", f: 250, to: 900, q: 2, a: 0.3, hold: 1.0, r: 0.6, vol: 0.14 });
      tone({ f: 55, to: 110, a: 0.2, hold: 1.0, r: 0.6, vol: 0.12, type: "sawtooth", lp: 300, vib: [9, 4] });
    },
    arrive: function () {
      noise({ f: 2600, to: 400, a: 0.05, r: 0.6, vol: 0.1 });
      tone({ f: 900, to: 330, slide: 0.5, a: 0.02, r: 0.6, vol: 0.08 });
    },
    land: function () {
      tone({ f: 140, to: 45, slide: 0.25, a: 0.004, r: 0.3, vol: 0.28 });
      noise({ type: "lowpass", f: 600, to: 150, a: 0.005, r: 0.35, vol: 0.12 });
      arp([2093, 2637, 3136], 0.06, { at: 0.08, a: 0.003, r: 0.25, vol: 0.035 });
    },

    // the game on the home page (only what you do makes noise, not the autopilot)
    shoot: function () { tone({ f: 900, to: 260, a: 0.002, r: 0.07, vol: 0.035, type: "square", lp: 2500 }); },
    hit: function () { noise({ f: 2500, a: 0.001, r: 0.04, vol: 0.05 }); },
    smash: function () { noise({ type: "lowpass", f: 1400, to: 200, a: 0.003, r: 0.25, vol: 0.12 }); },
    crack: function () {
      noise({ type: "lowpass", f: 2000, to: 250, a: 0.003, r: 0.35, vol: 0.18 });
      tone({ f: 300, to: 900, slide: 0.12, a: 0.01, r: 0.15, vol: 0.08 });
      arp([660, 831, 988, 1319], 0.07, { at: 0.12, a: 0.005, r: 0.35, vol: 0.06, type: "triangle" });
    },
    damage: function () {
      tone({ f: 200, to: 60, a: 0.003, r: 0.25, vol: 0.18, type: "square", lp: 900 });
      noise({ type: "lowpass", f: 900, a: 0.003, r: 0.2, vol: 0.12 });
    },
    explode: function () {
      noise({ type: "lowpass", f: 1200, to: 80, q: 0.7, a: 0.005, r: 1.2, vol: 0.3 });
      tone({ f: 90, to: 28, slide: 0.9, a: 0.005, r: 1.0, vol: 0.25 });
    },
    respawn: function () { arp([392, 523, 659, 784], 0.08, { a: 0.005, r: 0.2, vol: 0.06, type: "triangle" }); },
    power: function () { arp([880, 1320], 0.06, { a: 0.003, r: 0.15, vol: 0.07, type: "triangle" }); },

    // the secret
    alarm: function () {
      for (var i = 0; i < 4; i++) tone({ f: i % 2 ? 620 : 860, at: i * 0.3, a: 0.01, hold: 0.24, r: 0.05, vol: 0.08, type: "square", lp: 1800 });
    },
    redPortal: function () {
      tone({ f: 140, to: 70, a: 0.2, hold: 0.4, r: 0.6, vol: 0.14, type: "sawtooth", lp: 900, vib: [5, 6] });
      tone({ f: 147, to: 73, a: 0.2, hold: 0.4, r: 0.6, vol: 0.1, type: "sawtooth", lp: 900 });
      noise({ f: 600, to: 2000, a: 0.4, r: 0.5, vol: 0.06 });
    },
    glitch: function () {
      for (var i = 0; i < 5; i++) {
        noise({ f: 400 + Math.random() * 4000, q: 4, at: i * 0.045 + Math.random() * 0.02, a: 0.001, hold: 0.02 + Math.random() * 0.03, r: 0.01, vol: 0.12 });
      }
    },
    key: function () { tone({ f: 1800 + Math.random() * 600, a: 0.001, r: 0.02, vol: 0.03, type: "square", lp: 3000 }); },
    granted: function () { arp([988, 1319], 0.12, { a: 0.003, hold: 0.07, r: 0.05, vol: 0.08, type: "square", lp: 3000 }); },
    error: function () {
      tone({ f: 110, a: 0.005, hold: 0.35, r: 0.1, vol: 0.14, type: "sawtooth", lp: 1500 });
      tone({ f: 117, a: 0.005, hold: 0.35, r: 0.1, vol: 0.12, type: "square", lp: 1500 });
    },
    laugh: function () {
      for (var i = 0; i < 4; i++) tone({ f: 260 - i * 18, to: 190 - i * 15, at: i * 0.16, a: 0.01, hold: 0.06, r: 0.06, vol: 0.12, type: "sawtooth", lp: 1400, vib: [28, 25] });
    },
    uturn: function () {
      tone({ f: 300, to: 700, slide: 0.4, a: 0.05, hold: 0.2, r: 0.3, vol: 0.08, type: "sawtooth", lp: 1000 });
      noise({ f: 500, to: 2000, a: 0.1, hold: 0.2, r: 0.3, vol: 0.08 });
    }
  };
  // fast repeaters are spaced out so they never turn into a buzz
  var GAP = { shoot: 0.07, key: 0.025, hit: 0.04, smash: 0.08, tuck: 0.04 };

  function play(name) {
    var fn = SOUNDS[name];
    if (!fn || !audio()) return;
    var now = ctx.currentTime;
    if (last[name] !== undefined && now - last[name] < (GAP[name] || 0.03)) return;
    last[name] = now;
    try { fn(); } catch (e) { /* a missing audio feature shouldn't break the page */ }
  }

  function set(on) {
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) { /* storage unavailable */ }
    if (master) master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, 0.02);
    sync();
    if (on) play("on");
  }

  // the Sound switch in the menu
  function sync() {
    var on = enabled();
    Array.prototype.forEach.call(document.querySelectorAll("[data-setting-sound]"), function (b) {
      b.setAttribute("aria-checked", on ? "true" : "false");
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-setting-sound]") : null;
    if (b) set(!enabled());
  });

  // wake the engine on the first click or key, so the first sound isn't lost
  function wake() { if (enabled()) audio(); }
  document.addEventListener("pointerdown", wake, { capture: true });
  document.addEventListener("keydown", wake, { capture: true });

  sync();
  window.ggSound = { play: play, enabled: enabled, set: set };
})();
