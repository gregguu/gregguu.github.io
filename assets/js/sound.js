/*
 * Sound effects, made on the fly with the Web Audio API, so there are no
 * audio files to download. Other scripts call ggSound.play("name").
 *
 * Browsers only allow sound after the visitor clicks, taps or types on the
 * page, so nothing plays before that. pages.js changes pages without
 * reloading, so after the first click the sound keeps working from page to
 * page. The Sound switch in the menu turns it all off, and the choice is saved.
 */
(function () {
  "use strict";

  var KEY = "gg-sound";
  var VOLUME = 0.7;
  var ctx = null, master = null, noiseBuf = null;
  var trim = 1; // the volume correction for the sound being played (see LEVEL below)
  var last = {};

  function enabled() {
    if (window.ggBusiness && window.ggBusiness()) return false; // business mode is silent
    try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; }
  }

  // Make (or wake) the audio engine. Returns null when sound can't play yet.
  var early = false; // allowed to start before a click (see the end of this file)
  function audio() {
    if (!enabled()) return null;
    var act = navigator.userActivation;
    var clicked = !act || act.hasBeenActive;
    if (!ctx && !clicked && !early) return null; // no click yet: asking now only gets a warning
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
    if (ctx.state === "suspended" && clicked) ctx.resume();
    if (ctx.state === "running") return ctx;
    // still waking up: only queue sounds that come straight from a click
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
    envelope(g, t, a, Math.min(0.9, (o.vol || 0.2) * trim), hold, r);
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
    envelope(g, t, a, Math.min(0.9, (o.vol || 0.2) * trim), hold, r);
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

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var STEPS = [0, 2, 4, 7, 9, 12, 14, 16]; // a major pentatonic run, so stacked menu pops sound musical

  var SOUNDS = {
    // interface
    tap: function () { tone({ f: 1100, to: 700, a: 0.002, r: 0.06, vol: 0.08 }); },
    on: function () { arp([660, 990], 0.07, { a: 0.003, r: 0.12, vol: 0.1, type: "triangle" }); },
    off: function () { arp([880, 520], 0.07, { a: 0.003, r: 0.12, vol: 0.09, type: "triangle" }); },
    tuck: function (o) { tone({ f: 1500, to: 1100, a: 0.002, r: 0.05, vol: 0.06, type: "triangle" }); },
    swish: function (o) {
      var k = STEPS[(o.i || 0) % STEPS.length];
      noise({ type: "bandpass", f: 900 * Math.pow(2, k / 24), to: 3200, q: 2.2, a: 0.08, r: 0.18, vol: 0.05 });
    },
    pop: function (o) {
      var f = 660 * Math.pow(2, STEPS[(o.i || 0) % STEPS.length] / 12);
      tone({ f: f * 1.5, to: f, slide: 0.05, a: 0.002, r: 0.09, vol: 0.07, type: "sine" });
      tone({ f: f * 3, a: 0.002, r: 0.04, vol: 0.015, type: "triangle" });
    },
    unpop: function (o) {
      var f = 990 * Math.pow(2, -STEPS[(o.i || 0) % STEPS.length] / 12);
      tone({ f: f * 0.75, to: f, slide: 0.06, a: 0.002, r: 0.1, vol: 0.06, type: "sine" });
      noise({ type: "bandpass", f: 2600, to: 900, q: 2, a: 0.01, r: 0.12, vol: 0.03 });
    },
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
    // a swell that builds for 0.3s and peaks the moment the ship goes through
    suck: function () {
      noise({ type: "highpass", f: 600, to: 4000, slide: 0.3, a: 0.29, r: 0.03, vol: 0.12 });
      tone({ f: 200, to: 900, slide: 0.3, a: 0.29, r: 0.03, vol: 0.05, type: "sawtooth", lp: 2000 });
    },
    enter: function () {
      tone({ f: 1600, to: 70, slide: 0.4, a: 0.005, r: 0.45, vol: 0.14 });
      noise({ f: 1500, to: 200, q: 2, a: 0.005, r: 0.4, vol: 0.12 });
      tone({ f: 90, to: 38, slide: 0.5, a: 0.004, r: 0.6, vol: 0.22 }); // the boom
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
    // a wizard's wooden staff on the ship's hull: a knock with a little ring
    bonk: function () {
      tone({ f: 540, to: 250, slide: 0.07, a: 0.001, r: 0.09, vol: 0.09, type: "triangle" });
      noise({ f: 1800, q: 3, a: 0.001, r: 0.03, vol: 0.05 });
      tone({ f: 1480, at: 0.01, a: 0.001, r: 0.22, vol: 0.018, type: "sine" });
    },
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
    // a heart caught: hull mended, a warm little climb that settles
    heal: function () {
      arp([523, 659, 784, 1047], 0.07, { a: 0.004, r: 0.26, vol: 0.06, type: "triangle" });
      tone({ f: 2093, at: 0.3, a: 0.003, r: 0.4, vol: 0.025 });
    },
    // a power-up appears: a soft rising shimmer, a little higher for triple shot
    drop: function (o) {
      var up = o.type === "triple" ? 1.26 : o.type === "life" ? 0.84 : 1; // the heart is a little warmer
      tone({ f: 520 * up, to: 1040 * up, slide: 0.16, a: 0.01, hold: 0.04, r: 0.18, vol: 0.05, vib: [7, 9] });
      tone({ f: 1568 * up, at: 0.12, a: 0.003, r: 0.35, vol: 0.035 });
      tone({ f: 2349 * up, at: 0.17, a: 0.003, r: 0.3, vol: 0.02 });
    },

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
    // a new ticket: a bright two-note notification
    ping: function () {
      tone({ f: 1568, a: 0.002, r: 0.18, vol: 0.06, type: "triangle" });
      tone({ f: 2093, at: 0.07, a: 0.002, r: 0.26, vol: 0.05, type: "triangle" });
    },
    laugh: function () {
      for (var i = 0; i < 4; i++) tone({ f: 260 - i * 18, to: 190 - i * 15, at: i * 0.16, a: 0.01, hold: 0.06, r: 0.06, vol: 0.12, type: "sawtooth", lp: 1400, vib: [28, 25] });
    },
    whoosh: function () {
      noise({ type: "bandpass", f: 300, to: 2600, slide: 0.35, q: 1.3, a: 0.2, r: 0.35, vol: 0.12 });
      tone({ f: 220, to: 660, slide: 0.4, a: 0.1, r: 0.3, vol: 0.04, vib: [6, 10] });
    },
    panic: function () { arp([1320, 990, 1320, 990], 0.08, { a: 0.002, hold: 0.04, r: 0.03, vol: 0.06, type: "square", lp: 2600 }); },
    worried: function () {
      tone({ f: 620, to: 470, slide: 0.25, a: 0.01, hold: 0.08, r: 0.15, vol: 0.08, vib: [9, 14] });
      tone({ f: 520, to: 360, slide: 0.3, at: 0.32, a: 0.01, hold: 0.1, r: 0.2, vol: 0.08, vib: [9, 14] });
    },
    blip: function () { arp([1760, 2349], 0.05, { a: 0.002, r: 0.05, vol: 0.04, type: "sine" }); },
    aha: function () {
      arp([880, 1109, 1319, 1760], 0.06, { a: 0.003, r: 0.25, vol: 0.06, type: "triangle" });
      tone({ f: 3520, at: 0.22, a: 0.005, r: 0.5, vol: 0.02 });
    },
    // a special move charging up: a rising whine with a rush of air under it
    charge: function () {
      tone({ f: 160, to: 1100, slide: 0.55, a: 0.05, hold: 0.45, r: 0.12, vol: 0.06, type: "sawtooth", lp: 2400, vib: [14, 10] });
      noise({ type: "bandpass", f: 500, to: 3500, slide: 0.55, q: 1.2, a: 0.1, hold: 0.4, r: 0.15, vol: 0.09 });
    },
    // and letting go: a deep boom with a roar of wind
    blast: function () {
      tone({ f: 120, to: 40, slide: 0.5, a: 0.004, r: 0.6, vol: 0.16 });
      noise({ type: "lowpass", f: 3000, to: 300, slide: 0.6, a: 0.004, r: 0.7, vol: 0.16 });
      noise({ type: "highpass", f: 2000, a: 0.002, r: 0.3, vol: 0.06 });
    },
    // the shuriken: blades chopping the air faster and faster, with a ringing
    // whine on top, then dropping away as it flies off
    whirl: function () {
      var t = ctx.currentTime, dur = 1.15;
      var src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      var bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.Q.value = 2.2;
      bp.frequency.setValueAtTime(700, t);
      bp.frequency.exponentialRampToValueAtTime(2600, t + 0.4);
      bp.frequency.exponentialRampToValueAtTime(1100, t + dur);
      var g = ctx.createGain();
      envelope(g, t, 0.22, Math.min(0.9, 0.22 * trim), 0.5, 0.4);
      var chop = ctx.createGain(); // the blades: the level pulses
      chop.gain.value = 0.55;
      var lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.type = "triangle";
      lfo.frequency.setValueAtTime(9, t);
      lfo.frequency.exponentialRampToValueAtTime(46, t + 0.35);
      lfo.frequency.exponentialRampToValueAtTime(30, t + dur);
      depth.gain.value = 0.45;
      lfo.connect(depth); depth.connect(chop.gain);
      src.connect(bp); bp.connect(g); g.connect(chop); chop.connect(master);
      src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
      lfo.start(t); lfo.stop(t + dur + 0.05);
      tone({ f: 700, to: 1500, slide: 0.36, a: 0.2, hold: 0.45, r: 0.45, vol: 0.025, type: "triangle", vib: [38, 30] });
    },
    // thrown: a sharp swish and a bright ring
    slash: function () {
      noise({ type: "highpass", f: 5200, to: 1400, slide: 0.18, a: 0.003, r: 0.2, vol: 0.14 });
      tone({ f: 2637, a: 0.002, r: 0.35, vol: 0.03, type: "triangle", vib: [11, 18] });
      tone({ f: 3951, at: 0.02, a: 0.002, r: 0.25, vol: 0.018, type: "sine" });
      tone({ f: 140, to: 60, slide: 0.18, a: 0.003, r: 0.2, vol: 0.08 });
    },
    // mining: a dull scrape for each new crack, a crumble when the block
    // breaks, and a bright pop when its cube reaches you
    dig: function () {
      var f = 750 + Math.random() * 400;
      noise({ type: "bandpass", f: f, to: f * 0.7, q: 1.6, a: 0.002, r: 0.08, vol: 0.12 });
      tone({ f: 180 + Math.random() * 40, to: 120, a: 0.002, r: 0.05, vol: 0.05, type: "square", lp: 600 });
    },
    // the 404's screen splitting: a sharp tick and a bit of grit
    split: function () {
      noise({ type: "highpass", f: 3200 + Math.random() * 800, a: 0.001, r: 0.05, vol: 0.12 });
      tone({ f: 1100 + Math.random() * 300, to: 320, slide: 0.05, a: 0.001, r: 0.05, vol: 0.05, type: "square", lp: 3000 });
      noise({ type: "bandpass", f: 900, q: 1.4, at: 0.01, a: 0.002, r: 0.09, vol: 0.06 });
    },
    crumble: function () {
      noise({ type: "lowpass", f: 2400, to: 260, slide: 0.2, a: 0.003, r: 0.22, vol: 0.14 });
      tone({ f: 120, to: 55, slide: 0.15, a: 0.003, r: 0.16, vol: 0.08 });
      for (var i = 0; i < 4; i++) noise({ type: "highpass", f: 2500 + Math.random() * 2000, at: 0.02 + Math.random() * 0.12, a: 0.001, r: 0.025, vol: 0.05 });
    },
    collect: function () {
      tone({ f: 1150 + Math.random() * 150, to: 1800, slide: 0.05, a: 0.002, r: 0.08, vol: 0.06, type: "triangle" });
      tone({ f: 2400, at: 0.04, a: 0.002, r: 0.07, vol: 0.025 });
    },
    zap: function () {
      tone({ f: 2200, to: 180, slide: 0.35, a: 0.003, r: 0.4, vol: 0.1, type: "sawtooth", lp: 5000 });
      tone({ f: 90, a: 0.005, hold: 0.25, r: 0.15, vol: 0.06, type: "square", lp: 700 });
      noise({ type: "highpass", f: 3000, a: 0.005, hold: 0.2, r: 0.2, vol: 0.05 });
    },
    shatter: function () {
      noise({ type: "highpass", f: 2500, a: 0.002, r: 0.6, vol: 0.12 });
      tone({ f: 110, to: 40, slide: 0.4, a: 0.003, r: 0.5, vol: 0.2 });
      for (var i = 0; i < 9; i++) tone({ f: 2000 + Math.random() * 3000, at: Math.random() * 0.35, a: 0.001, r: 0.08, vol: 0.025, type: "triangle" });
    },
    success: function () {
      arp([1047, 1319, 1568, 2093], 0.08, { a: 0.004, r: 0.45, vol: 0.06, type: "triangle" });
      noise({ type: "highpass", f: 6000, at: 0.3, a: 0.2, r: 0.6, vol: 0.02 });
    },
    sparkle: function () {
      tone({ f: 2093, a: 0.002, r: 0.6, vol: 0.05 });
      tone({ f: 3136, at: 0.05, a: 0.002, r: 0.5, vol: 0.03 });
      tone({ f: 4186, at: 0.1, a: 0.002, r: 0.4, vol: 0.02 });
    },
    uturn: function () {
      tone({ f: 300, to: 700, slide: 0.4, a: 0.05, hold: 0.2, r: 0.3, vol: 0.08, type: "sawtooth", lp: 1000 });
      noise({ f: 500, to: 2000, a: 0.1, hold: 0.2, r: 0.3, vol: 0.08 });
    }
  };
  // fast repeaters are spaced out so they never turn into a buzz
  // Loudness correction per sound, measured from offline renders so that clicks and
  // menu sounds sit a little under the warp, and big moments (explosion, shatter) on top
  var LEVEL = {"tap": 9.74, "on": 1.56, "off": 1.53, "swish": 8.54, "pop": 2.54, "unpop": 2.48, "menuOpen": 1.56, "menuClose": 3.61, "portalOpen": 0.81, "enter": 1.21, "hyper": 0.92, "arrive": 1.38, "land": 0.86, "shoot": 2.24, "hit": 6.85, "smash": 2.78, "crack": 1.66, "damage": 0.95, "explode": 0.71, "respawn": 1.84, "power": 1.94, "alarm": 0.85, "redPortal": 0.88, "glitch": 2.54, "key": 3.53, "granted": 0.79, "laugh": 1.1, "whoosh": 2.61, "panic": 1.01, "worried": 0.94, "blip": 2.27, "aha": 1.97, "zap": 1.04, "shatter": 0.94, "success": 1.89, "sparkle": 1.64, "uturn": 1.02};
  LEVEL.suck = 1;
  LEVEL.drop = 1.05; // a little under the pickup sound
  LEVEL.heal = 1.9; // about as loud as the other pickups
  LEVEL.bonk = 1.3;
  LEVEL.error = 0.34; // the buzz in the secret's stories, about as loud as the skull's laugh
  LEVEL.ping = 2.25;
  LEVEL.charge = 1.05;
  LEVEL.blast = 1.4; // as big as the ship exploding
  LEVEL.whirl = 1.15; // the shuriken: louder than the switch's click, under the beam
  LEVEL.slash = 2.8;
  LEVEL.split = 5.8;
  LEVEL.dig = 6.4; // mining: quiet scrapes, a louder crumble, the pop a bit under a click
  LEVEL.crumble = 3.7;
  LEVEL.collect = 6.7;
  var GAP = { split: 0.05, dig: 0.05, crumble: 0.05, collect: 0.06, ping: 0.09, drop: 0.25, shoot: 0.07, key: 0.025, hit: 0.04, smash: 0.08, tuck: 0.04, swish: 0.03, pop: 0.03, unpop: 0.03, blip: 0.05 };

  function play(name, opt) {
    var fn = SOUNDS[name];
    if (!fn || !audio()) return;
    var now = ctx.currentTime;
    if (last[name] !== undefined && now - last[name] < (GAP[name] || 0.03)) return;
    last[name] = now;
    trim = (LEVEL[name] || 1) * (opt && opt.gain != null ? opt.gain : 1); // gain: quieter copies (the ship flying itself)
    try { fn(opt || {}); } catch (e) { /* a missing audio feature shouldn't break the page */ }
    trim = 1;
  }

  // Continuous sounds that follow what's on screen, updated every frame:
  // "engine" follows the ship's speed, distance and side of the screen;
  // "hum" / "humRed" is a portal humming while it's open.
  var SILENT = { set: function () {}, stop: function () {} };
  function loop(kind) {
    if (audio()) return make(kind);
    if (!ctx || ctx.state !== "suspended" || !enabled()) return SILENT;
    // a page that just loaded: the engine is still starting, so join in once it runs
    var real = null, stopped = false;
    return {
      set: function (o) {
        if (stopped) return;
        if (!real && ctx.state === "running") real = make(kind);
        if (real) real.set(o);
      },
      stop: function (fade) { stopped = true; if (real) real.stop(fade); }
    };
  }
  function make(kind) {
    try {
      var t = ctx.currentTime, out = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      out.gain.value = 0.0001;
      if (pan) { out.connect(pan); pan.connect(master); } else out.connect(master);
      var nodes = [];
      if (kind === "engine") {
        var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.2; bp.frequency.value = 400;
        var osc = ctx.createOscillator(); osc.type = "sawtooth"; osc.frequency.value = 70;
        var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 400;
        var og = ctx.createGain(); og.gain.value = 0.3;
        src.connect(bp); bp.connect(out); osc.connect(lp); lp.connect(og); og.connect(out);
        src.start(t, Math.random()); osc.start(t);
        nodes = [src, osc];
        return {
          set: function (o) {
            var now = ctx.currentTime, sp = clamp(o.speed || 0, 0, 1), d = clamp(o.depth == null ? 1 : o.depth, 0, 1);
            bp.frequency.setTargetAtTime(300 + 2400 * sp, now, 0.05);
            osc.frequency.setTargetAtTime(55 + 170 * sp, now, 0.05);
            lp.frequency.setTargetAtTime(250 + 1000 * sp, now, 0.05);
            out.gain.setTargetAtTime((0.015 + 0.13 * sp) * (0.2 + 0.8 * d), now, 0.04);
            if (pan) pan.pan.setTargetAtTime(clamp(o.pan || 0, -1, 1) * 0.8, now, 0.05);
          },
          stop: stopper(out, nodes)
        };
      }
      // portal hum: two soft tones with a slow shimmer
      var red = kind === "humRed";
      var a1 = ctx.createOscillator(), a2 = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain(), mix = ctx.createGain();
      a1.type = red ? "sawtooth" : "sine"; a2.type = red ? "sawtooth" : "triangle";
      a1.frequency.value = red ? 73.4 : 146.8; a2.frequency.value = red ? 77.8 : 220;
      var f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = red ? 500 : 1400;
      lfo.frequency.value = red ? 2.2 : 2.8; depth.gain.value = 0.14; mix.gain.value = 1; // a slow, subtle shimmer
      lfo.connect(depth); depth.connect(mix.gain);
      a1.connect(f); a2.connect(f); f.connect(mix); mix.connect(out);
      a1.start(t); a2.start(t); lfo.start(t);
      nodes = [a1, a2, lfo];
      return {
        set: function (o) {
          out.gain.setTargetAtTime(clamp(o.level || 0, 0, 1) * (red ? 0.07 : 0.05), ctx.currentTime, 0.06);
          if (pan && o.pan != null) pan.pan.setTargetAtTime(clamp(o.pan, -1, 1) * 0.6, ctx.currentTime, 0.05);
        },
        stop: stopper(out, nodes)
      };
    } catch (e) { return SILENT; }
  }
  function stopper(out, nodes) {
    var done = false;
    return function (fade) {
      if (done) return;
      done = true;
      var now = ctx.currentTime, f = fade || 0.1;
      out.gain.cancelScheduledValues(now);
      out.gain.setTargetAtTime(0.0001, now, f / 3);
      nodes.forEach(function (n) { try { n.stop(now + f + 0.3); } catch (e) { /* already stopped */ } });
    };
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
    if (b && !(window.ggBusiness && window.ggBusiness())) set(!enabled()); // (waits while business mode is on)
  });

  // wake the engine on the first click or key, so the first sound isn't lost
  var HEARD = "gg-heard";
  function wake() {
    if (enabled()) audio();
    try { sessionStorage.setItem(HEARD, "1"); } catch (e) { /* storage unavailable */ }
  }
  document.addEventListener("pointerdown", wake, { capture: true });
  document.addEventListener("keydown", wake, { capture: true });

  // After a reload, start right away if this browser will allow it (Chrome
  // does when you clicked on the page before; Firefox and Safari wait for a click)
  (function startEarly() {
    if (!enabled()) return;
    var policy = navigator.getAutoplayPolicy ? navigator.getAutoplayPolicy("audiocontext") : null;
    var heard = false;
    try { heard = sessionStorage.getItem(HEARD) === "1"; } catch (e) { heard = false; }
    early = policy ? policy === "allowed" : heard;
    if (early) audio();
  })();

  sync();
  window.ggSound = { play: play, loop: loop, enabled: enabled, set: set };
})();
