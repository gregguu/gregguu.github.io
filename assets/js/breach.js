/*
 * The secret: a dim >_ at the end of the footer. Click it and one of five
 * incidents hits the site, picked by chance: a hack (a glitching skull runs
 * `sudo rm -rf /`), a server down, a flood of tickets, failing backups, or a
 * new hire who can't log in. An alert, a portal in the incident's colour, and
 * the ship dives in. On the other side SystemBuddy spins out of a blue portal.
 * He panics, worries, works it out on his tablet, fixes it, and ends on his
 * thumbs up. Then the ship flies home.
 *
 * Detailed graphics use frames rendered from the 3D SystemBuddy (Meshy);
 * Simple graphics use the flat logo art. His eyes are drawn live on the visor.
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
  var me = document.currentScript && document.currentScript.src;
  var IMG = me ? me.replace(/js\/breach\.js.*$/, "img/systembuddy/") : "/assets/img/systembuddy/";
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
  var HEAD = '"Chakra Petch", ui-sans-serif, system-ui, sans-serif';
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var running = false;

  function sfx(n, o) { if (window.ggSound) window.ggSound.play(n, o); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
  function easeInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function easeOutBack(x) { var c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
  function onHome() { var p = location.pathname; return p === HOME || p === HOME + "index.html"; }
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

  // ---------- The five stories ----------
  // One is picked by chance each time (never the same one twice in a row).
  // Each has its own colour, alert, problem and terminal script, on the same
  // timeline: the problem 0-2.4s, SystemBuddy arrives at 2.45s, works it out
  // and fixes it at 5.95s. The terminal types `typed` at `cps` letters a second.

  // colours: the alert, the portal and the world behind it, the terminal
  function pal(o) {
    var m = o.main;
    return {
      portal: { core: o.core, mid: o.mid, edge: o.edge, fade: o.fade, ring: o.ring, glow: o.glow, arc: o.arc, hot: o.hot,
        bg: o.bg, speck: o.speck || m, speck2: o.speck2 || o.core },
      main: "rgb(" + m + ")", rgb: m, box: o.box, deep: o.deep, pale: o.pale, text: o.text, dim: o.dim, bar: o.bar,
      term: o.term, flame: o.ring, ghost: "#22E6FF"
    };
  }
  var PAL = {
    red: pal({ main: "255,43,64", core: "255,235,235", mid: "255,80,90", edge: "170,0,25", fade: "120,0,15", ring: "#FF3B4E",
      glow: "255,30,50", arc: "255,210,210", hot: "255,90,100", bg: ["#3A0008", "#120003", "#050001"], speck: "255,40,60",
      speck2: "255,230,230", box: "#E0142E", deep: "160,0,20", pale: "#FFB3BB", text: "#FF7A86", dim: "#C98A92",
      bar: "#FF8A95", term: "16,0,4" }),
    orange: pal({ main: "255,138,26", core: "255,240,225", mid: "255,150,60", edge: "180,70,0", fade: "120,40,0", ring: "#FF9A2E",
      glow: "255,120,20", arc: "255,225,190", hot: "255,160,80", bg: ["#3A1A00", "#140800", "#060200"],
      box: "#D9620A", deep: "150,60,0", pale: "#FFD2A8", text: "#FFAA5E", dim: "#C9A07A", bar: "#FFB070", term: "18,8,0" }),
    pink: pal({ main: "255,61,184", core: "255,235,248", mid: "255,90,200", edge: "170,0,110", fade: "110,0,70", ring: "#FF4DC0",
      glow: "255,40,180", arc: "255,210,240", hot: "255,100,210", bg: ["#3A0028", "#14000E", "#060004"],
      box: "#C8148A", deep: "140,0,90", pale: "#FFB8E6", text: "#FF7ACF", dim: "#C98AB4", bar: "#FF8AD4", term: "18,0,12" }),
    yellow: pal({ main: "255,210,26", core: "255,252,230", mid: "255,220,70", edge: "170,130,0", fade: "110,80,0", ring: "#FFD83A",
      glow: "255,200,20", arc: "255,245,200", hot: "255,225,90", bg: ["#332800", "#120E00", "#050400"],
      box: "#A87E00", deep: "120,90,0", pale: "#FFF0A8", text: "#FFE066", dim: "#C9B87A", bar: "#FFE070", term: "16,13,0" }),
    violet: pal({ main: "160,107,255", core: "245,235,255", mid: "170,120,255", edge: "90,30,190", fade: "55,15,120", ring: "#B07BFF",
      glow: "150,90,255", arc: "230,215,255", hot: "185,140,255", bg: ["#22103F", "#0C0518", "#040208"],
      box: "#7438DB", deep: "70,20,150", pale: "#DCC8FF", text: "#BE9BFF", dim: "#A896C9", bar: "#C3A3FF", term: "10,4,20" })
  };

  var NB = "\u00a0"; // French puts a non-breaking space before a colon
  var SB = "systembuddy@gregguu:~$ ";
  var SCENES = {
    security: {
      weight: 35, pal: PAL.red, alert: "INTRUSION DETECTED", alert_fr: "INTRUSION DÉTECTÉE", who: "guest@gregguu: ~", glitch: true, taunt: "laugh",
      lines: [
        { at: 0.3, prompt: "guest@gregguu:~$ ", typed: "sudo rm -rf / --no-preserve-root", cps: 64 },
        { at: 1.0, text: "[sudo] password for guest: ", typed: "********", cps: 30 },
        { at: 1.45, text: "ACCESS GRANTED", fr: "ACCÈS AUTORISÉ", tone: "ok", cue: "granted" },
        { at: 1.7, text: "rm: removing /home/greg/portfolio ", bar: [1.7, 2.3, 0.7] },
        { at: 4.3, prompt: SB, ptone: "sb", typed: "ps aux | grep rm", cps: 40, ttone: "sbt" },
        { at: 4.85, text: "root  1337  rm -rf / --no-preserve-root", tone: "dim", cue: "blip" },
        { at: 5.05, prompt: SB, ptone: "sb", typed: "kill -9 1337", cps: 36, ttone: "sbt" },
        { at: 5.95, text: "threat removed. restoring /home/greg/portfolio ", fr: "menace supprimée. restauration de /home/greg/portfolio ", tone: "good", bar: [5.95, 6.5, 1], btone: "good" }
      ],
      read: "Secret found: Security. Someone ran sudo rm -rf / and a virus started deleting the portfolio, until SystemBuddy showed up, killed it, and restored everything.",
      done: "stopped sudo rm -rf / and restored the portfolio",
      read_fr: "Secret trouvé\u00a0: Sécurité. Quelqu’un a lancé sudo rm -rf / et un virus a commencé à effacer le portfolio, jusqu’à ce que SystemBuddy arrive, l’arrête et restaure tout.",
      done_fr: "a stoppé sudo rm -rf / et restauré le portfolio"
    },
    it: {
      weight: 20, pal: PAL.orange, alert: "SERVER DOWN", alert_fr: "SERVEUR EN PANNE", who: "www@gregguu: ~", taunt: "error",
      lines: [
        { at: 0.3, prompt: "www@gregguu:~$ ", typed: "curl -I gregguu.github.io", cps: 52 },
        { at: 0.95, text: "HTTP/1.1 500 Internal Server Error", cue: "error" },
        { at: 1.3, text: "write /var/log/debug.log: no space left on device", cue: "error" },
        { at: 1.7, text: "disk /dev/sda1 ", bar: [1.7, 2.3, 1] },
        { at: 4.3, prompt: SB, ptone: "sb", typed: "du -sh /var/log/* | sort -h | tail -1", cps: 66, ttone: "sbt" },
        { at: 4.85, text: "48G   /var/log/debug.log", tone: "dim", cue: "blip" },
        { at: 5.05, prompt: SB, ptone: "sb", typed: "truncate -s 0 /var/log/debug.log", cps: 38, ttone: "sbt" },
        { at: 5.95, text: "disk 12%. nginx restarted, site back online ", fr: "disque à 12" + NB + "%. nginx redémarré, site de retour en ligne ", tone: "good", bar: [5.95, 6.5, 1], btone: "good" }
      ],
      read: "Secret found: IT. The site went down because a runaway log file filled the disk, until SystemBuddy found it, cleared it and brought the site back online.",
      done: "cleared a 48 GB log and brought the site back online",
      read_fr: "Secret trouvé\u00a0: TI. Le site est tombé parce qu’un fichier journal emballé a rempli le disque, jusqu’à ce que SystemBuddy le trouve, le vide et remette le site en ligne.",
      done_fr: "a vidé un journal de 48\u00a0Go et remis le site en ligne"
    },
    tickets: {
      weight: 20, pal: PAL.pink, alert: "TICKET OVERLOAD", alert_fr: "SURCHARGE DE BILLETS", who: "helpdesk@gregguu: ~", taunt: "ping",
      lines: [
        { at: 0.3, text: "new ticket #4812: printer on fire?? URGENT!!!", fr: "nouveau billet #4812" + NB + ": imprimante en feu?? URGENT!!!", cue: "ping" },
        { at: 0.65, text: "new ticket #4813: printer on fire (again)", fr: "nouveau billet #4813" + NB + ": imprimante en feu (encore)", cue: "ping" },
        { at: 1.0, text: "new ticket #4814: can't log in", fr: "nouveau billet #4814" + NB + ": impossible de me connecter", cue: "ping" },
        { at: 1.35, text: "new ticket #4815: RE: RE: RE: printer", fr: "nouveau billet #4815" + NB + ": RE: RE: RE: imprimante", cue: "ping" },
        { at: 1.7, text: "unassigned ", fr: "non assignés ", bar: [1.7, 2.3, 1], fmt: function (p) { return Math.round(347 * p) + " open"; }, fmt_fr: function (p) { return Math.round(347 * p) + " ouverts"; } },
        { at: 4.3, prompt: SB, ptone: "sb", typed: "systembuddy triage --all", cps: 40, ttone: "sbt" },
        { at: 4.85, text: "merged 112 duplicates, set priority on 235", fr: "112 doublons fusionnés, priorité fixée pour 235", tone: "dim", cue: "blip" },
        { at: 5.3, text: "routed  IT 141  HR 38  Ops 56", fr: "envoyés  TI 141  RH 38  Ops 56", tone: "dim", cue: "blip" },
        { at: 5.95, text: "queue ", fr: "file ", tone: "good", bar: [5.95, 6.5, 1], btone: "good", fmt: function (p) { return Math.round(347 * (1 - p)) + " open"; }, fmt_fr: function (p) { return Math.round(347 * (1 - p)) + " ouverts"; } }
      ],
      read: "Secret found: Ticketing. A flood of duplicate and urgent tickets buried the help desk, until SystemBuddy merged the duplicates, set priorities, sent each one to the right team and emptied the queue.",
      done: "merged, prioritised and routed 347 tickets",
      read_fr: "Secret trouvé\u00a0: Billets. Une avalanche de billets en double et urgents a enseveli le centre d’assistance, jusqu’à ce que SystemBuddy fusionne les doublons, fixe les priorités, envoie chacun à la bonne équipe et vide la file.",
      done_fr: "a fusionné, priorisé et réparti 347 billets"
    },
    ops: {
      weight: 15, pal: PAL.yellow, alert: "BACKUPS FAILING", alert_fr: "SAUVEGARDES EN ÉCHEC", who: "ops@gregguu: ~", taunt: "error",
      lines: [
        { at: 0.3, prompt: "ops@gregguu:~$ ", typed: "ls -t /backups | head -1", cps: 52 },
        { at: 0.95, text: "portfolio-2026-10-17.tar.gz", tone: "dim" },
        { at: 1.3, text: "last backup: 47 days ago", fr: "dernière sauvegarde" + NB + ": il y a 47 jours", cue: "error" },
        { at: 1.7, text: "drive /dev/sdb failing ", fr: "disque /dev/sdb défaillant ", bar: [1.7, 2.3, 0.94] },
        { at: 4.3, prompt: SB, ptone: "sb", typed: "systemctl status backup.timer", cps: 46, ttone: "sbt" },
        { at: 4.85, text: "backup.timer: inactive (disabled 47 days ago)", tone: "dim", cue: "blip" },
        { at: 5.05, prompt: SB, ptone: "sb", typed: "systemctl enable --now backup.timer", cps: 44, ttone: "sbt" },
        { at: 5.95, text: "backup complete. next run tonight at 03:00 ", fr: "sauvegarde terminée. prochaine exécution cette nuit à 3" + NB + "h ", tone: "good", bar: [5.95, 6.5, 1], btone: "good" }
      ],
      read: "Secret found: Operations. Backups had been switched off for 47 days and a drive was failing, until SystemBuddy turned the backup timer back on and ran a fresh backup.",
      done: "turned backups back on and saved a fresh copy",
      read_fr: "Secret trouvé\u00a0: Opérations. Les sauvegardes étaient désactivées depuis 47 jours et un disque flanchait, jusqu’à ce que SystemBuddy réactive la minuterie de sauvegarde et lance une sauvegarde fraîche.",
      done_fr: "a réactivé les sauvegardes et enregistré une copie fraîche"
    },
    hr: {
      weight: 10, pal: PAL.violet, alert: "ONBOARDING BLOCKED", alert_fr: "INTÉGRATION BLOQUÉE", who: "onboarding@gregguu: ~", taunt: "error",
      lines: [
        { at: 0.3, text: "login: ", typed: "alex", cps: 22 },
        { at: 0.75, text: "Password: ", typed: "********", cps: 30 },
        { at: 1.2, text: "Login incorrect: no account for alex", cue: "error" },
        { at: 1.55, text: "day one: no account, no laptop, no training", fr: "premier jour" + NB + ": pas de compte, pas de portable, pas de formation", cue: "error" },
        { at: 4.3, prompt: SB, ptone: "sb", typed: "onboard alex --role developer", cps: 44, ttone: "sbt" },
        { at: 4.85, text: "account created, laptop LT-042 assigned", fr: "compte créé, portable LT-042 attribué", tone: "dim", cue: "blip" },
        { at: 5.25, text: "training booked for 9:00", fr: "formation réservée pour 9" + NB + "h", tone: "dim", cue: "blip" },
        { at: 5.95, text: "welcome email sent. alex is ready ", fr: "courriel de bienvenue envoyé. alex est prêt ", tone: "good", bar: [5.95, 6.5, 1], btone: "good" }
      ],
      read: "Secret found: HR. A new hire showed up on day one with no account, no laptop and no training, until SystemBuddy set up the account, assigned a laptop, booked training and sent a welcome email.",
      done: "onboarded a new hire in seconds",
      read_fr: "Secret trouvé\u00a0: RH. Une nouvelle recrue est arrivée le premier jour sans compte, sans portable et sans formation, jusqu’à ce que SystemBuddy crée le compte, attribue un portable, réserve la formation et envoie un courriel de bienvenue.",
      done_fr: "a intégré une nouvelle recrue en quelques secondes"
    }
  };
  var S = SCENES.security;
  var INK0 = { ok: "#7CFFB2", sb: "#5FD7FF", sbt: "#EAFBFF", good: "#7CFFB2", typed: "#FFFFFF" };
  var INK = {};
  // In bonjour mode (lang.js) the story is told in French: the alerts, what
  // people type and what SystemBuddy says. Real tool output stays in English.
  function local(sc) {
    if (!(window.ggLang && window.ggLang.fr())) return sc;
    var c = {};
    for (var k in sc) c[k] = sc[k];
    c.alert = sc.alert_fr || sc.alert; c.read = sc.read_fr || sc.read; c.done = sc.done_fr || sc.done;
    c.lines = sc.lines.map(function (ln) {
      if (!ln.fr && !ln.fmt_fr) return ln;
      var l = {};
      for (var k in ln) l[k] = ln[k];
      if (ln.fr) l.text = ln.fr;
      if (ln.fmt_fr) l.fmt = ln.fmt_fr;
      return l;
    });
    return c;
  }
  function useScene(sc) {
    sc = local(sc);
    S = sc;
    INK = { prompt: sc.pal.pale, text: sc.pal.text, dim: sc.pal.dim, bar: sc.pal.bar };
    for (var k in INK0) INK[k] = INK0[k];
  }
  useScene(S);

  // Pick by chance, never the same story twice in a row. ?secret=hr (or it,
  // tickets, ops, security) on the address always shows that one.
  function pickScene() {
    var want = (location.search.match(/[?&]secret=(\w+)/) || [])[1];
    if (want && SCENES[want]) return SCENES[want];
    var last = null;
    try { last = localStorage.getItem("gg-secret"); } catch (e) { last = null; }
    var keys = Object.keys(SCENES).filter(function (k) { return k !== last; });
    var total = keys.reduce(function (n, k) { return n + SCENES[k].weight; }, 0), r = Math.random() * total, pick = keys[0];
    for (var i = 0; i < keys.length; i++) { r -= SCENES[keys[i]].weight; if (r < 0) { pick = keys[i]; break; } }
    try { localStorage.setItem("gg-secret", pick); } catch (e) { /* storage unavailable */ }
    return SCENES[pick];
  }

  function rows(rt, cols, live) {
    var out = [], typing = false;
    S.lines.forEach(function (ln) {
      if (rt < ln.at) return;
      var chars = [];
      function add(str, ink) { for (var i = 0; i < str.length; i++) chars.push([str[i], ink]); }
      if (ln.prompt) add(ln.prompt, INK[ln.ptone || "prompt"]);
      if (ln.text) add(ln.text, INK[ln.tone || "text"]);
      if (ln.typed) {
        var n = Math.min(ln.typed.length, Math.floor((rt - ln.at) * ln.cps));
        if (n < ln.typed.length) typing = true;
        if (live && n > (ln.shown || 0)) { ln.shown = n; sfx("key"); }
        add(ln.typed.slice(0, n), INK[ln.ttone || "typed"]);
      }
      if (ln.bar) {
        var p = clamp((rt - ln.bar[0]) / (ln.bar[1] - ln.bar[0]), 0, 1) * ln.bar[2];
        var c = Math.round(p * 10), cells = "";
        for (var k = 0; k < 10; k++) cells += k < c ? "█" : "░";
        var raw = clamp((rt - ln.bar[0]) / (ln.bar[1] - ln.bar[0]), 0, 1);
        add("[" + cells + "] " + (ln.fmt ? ln.fmt(raw) : Math.round(p * 100) + "%"), INK[ln.btone || "bar"]);
      }
      if (live && ln.cue && !ln.cued) { ln.cued = true; sfx(ln.cue); }
      for (var i = 0; i < Math.max(1, chars.length); i += cols) out.push({ chars: chars.slice(i, i + cols), tone: ln.tone });
    });
    return { rows: out, typing: typing };
  }

  // ---------- The skull ----------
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

  function drawSkull(ctx, cx, cy, S, jaw, g, eyes, t, steady) {
    var k = S / 140;
    var d = renderSkull(skRed, "#FF2B40", k, jaw);
    renderSkull(skCyan, "#22E6FF", k, jaw);
    var w = d.w, h = d.h, x = cx - w / 2, y = cy - h / 2;
    if (!steady && Math.random() < 0.02 + g * 0.08) return;
    var ab = steady ? 2 : 1.5 + g * 7 + Math.sin(t * 9);
    ctx.save();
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
      ctx.drawImage(skRed, 0, sy * dpr, w * dpr, sh * dpr, x + (Math.random() - 0.5) * 50 * Math.max(0.3, g), y + sy, w, sh);
    }
    if (eyes > 0) {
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

  // ---------- The other problems ----------
  // Drawn like the skull: flat shapes in one colour on a small canvas, then
  // glowing on screen. Same box as the skull (unit 0,0 is 64 units from its top).
  function renderShape(cv, ink, k, shape, arg) {
    var w = Math.ceil(116 * k), h = Math.ceil(150 * k);
    if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    var c = cv.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(dpr * k, 0, 0, dpr * k, (w * dpr) / 2, 64 * k * dpr);
    c.fillStyle = ink;
    c.strokeStyle = ink;
    shape(c, arg);
    c.globalCompositeOperation = "source-over";
    return { w: w, h: h };
  }

  // IT: a server rack with three drives and their lights
  function serverShape(c) {
    roundRect(c, -40, -56, 80, 116, 9); c.fill();
    c.fillRect(-34, 60, 12, 9); c.fillRect(22, 60, 12, 9);
    c.globalCompositeOperation = "destination-out";
    for (var i = 0; i < 3; i++) { roundRect(c, -31, -46 + i * 35, 62, 26, 4); c.fill(); }
    c.globalCompositeOperation = "source-over";
    for (i = 0; i < 3; i++) {
      var y = -46 + i * 35;
      c.fillRect(-25, y + 7, 30, 3.5); c.fillRect(-25, y + 15, 30, 3.5);
      c.beginPath(); c.arc(20, y + 13, 4.5, 0, Math.PI * 2); c.fill();
    }
  }
  var LEDS = [[20, -33], [20, 2], [20, 37]];

  // Ticketing: an inbox tray with tickets spilling out of it
  function inboxShape(c) {
    [[-22, -34, -0.28], [1, -44, 0.04], [22, -32, 0.3]].forEach(function (q) {
      c.save(); c.translate(q[0], q[1]); c.rotate(q[2]);
      roundRect(c, -15, -21, 30, 42, 3); c.fill();
      c.globalCompositeOperation = "destination-out";
      c.fillRect(-9, -12, 18, 3); c.fillRect(-9, -5, 18, 3); c.fillRect(-9, 2, 11, 3);
      c.globalCompositeOperation = "source-over";
      c.restore();
    });
    c.globalCompositeOperation = "destination-out";
    c.beginPath(); c.moveTo(-55, -7); c.lineTo(55, -7); c.lineTo(47, 63); c.lineTo(-47, 63); c.closePath(); c.fill();
    c.globalCompositeOperation = "source-over";
    c.beginPath(); c.moveTo(-50, -2); c.lineTo(50, -2); c.lineTo(43, 58); c.lineTo(-43, 58); c.closePath(); c.fill();
    c.globalCompositeOperation = "destination-out";
    c.beginPath(); c.moveTo(-34, 12); c.lineTo(34, 12); c.lineTo(29, 24); c.lineTo(-29, 24); c.closePath(); c.fill();
  }

  // Operations: the backup database, cracked until it's fixed
  function dbShape(c, fixed) {
    c.beginPath(); c.ellipse(0, -42, 42, 14, 0, 0, Math.PI * 2); c.fill();
    c.fillRect(-42, -42, 84, 96);
    c.beginPath(); c.ellipse(0, 54, 42, 14, 0, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = "destination-out";
    c.lineWidth = 4;
    c.beginPath(); c.ellipse(0, -42, 31, 8.5, 0, 0, Math.PI * 2); c.stroke();
    [-10, 22].forEach(function (y) { c.beginPath(); c.ellipse(0, y, 42, 14, 0, 0, Math.PI); c.stroke(); });
    if (!fixed) {
      c.lineWidth = 3.2;
      c.beginPath(); c.moveTo(16, -30); c.lineTo(6, -14); c.lineTo(18, 0); c.lineTo(4, 16); c.lineTo(12, 34); c.lineTo(2, 50); c.stroke();
    }
  }

  // HR: the new hire's ID badge
  function badgeShape(c) {
    roundRect(c, -11, -64, 22, 13, 3); c.fill();
    roundRect(c, -40, -52, 80, 110, 9); c.fill();
    c.globalCompositeOperation = "destination-out";
    roundRect(c, -7, -47, 14, 4, 2); c.fill();
    roundRect(c, -27, -38, 54, 46, 5); c.fill();
    c.fillRect(-27, 18, 54, 5); c.fillRect(-27, 30, 36, 5); c.fillRect(-27, 42, 44, 5);
    c.globalCompositeOperation = "source-over";
    c.beginPath(); c.arc(0, -22, 9.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(0, 8, 19, 13, 0, Math.PI, Math.PI * 2); c.fill();
  }

  var iconCv = document.createElement("canvas");
  // draws a shape centred on cx, cy; returns where its unit 0,0 landed and its scale
  function drawIcon(ctx, shape, arg, cx, cy, size, ink, glow, a) {
    var k = size / 140, d = renderShape(iconCv, ink, k, shape, arg);
    ctx.save();
    ctx.globalAlpha *= a == null ? 1 : a;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 26;
    ctx.drawImage(iconCv, cx - d.w / 2, cy - d.h / 2, d.w, d.h);
    ctx.restore();
    return { ox: cx, oy: cy - d.h / 2 + 64 * k, k: k };
  }

  function glowDot(ctx, x, y, r, rgb, a) {
    if (a <= 0) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
    g.addColorStop(0, "rgba(255,255,255," + a + ")");
    g.addColorStop(0.3, "rgba(" + rgb + "," + a * 0.9 + ")");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, Math.PI * 2); ctx.fill();
  }

  // the green tick that pops up once SystemBuddy has fixed it
  function tick(ctx, x, y, r, a) {
    if (a <= 0 || r <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.shadowColor = "rgba(124,255,178,0.8)";
    ctx.shadowBlur = r;
    ctx.fillStyle = "#1FBF6A";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = r * 0.28;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(x - r * 0.45, y + r * 0.02); ctx.lineTo(x - r * 0.1, y + r * 0.38); ctx.lineTo(x + r * 0.48, y - r * 0.34); ctx.stroke();
    ctx.restore();
  }

  function label(ctx, text, x, y, size, ink, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.font = "700 " + Math.round(size) + "px " + MONO;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // a ticket card: x, y, size, turn, colour, urgent
  function ticket(ctx, x, y, s, rot, ink, urgent, a) {
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    roundRect(ctx, -s * 0.5, -s * 0.65, s, s * 1.3, s * 0.12); ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillRect(-s * 0.5, -s * 0.65, s, s * 0.22);
    ctx.globalAlpha *= 0.55;
    ctx.fillRect(-s * 0.32, -s * 0.2, s * 0.64, s * 0.1);
    ctx.fillRect(-s * 0.32, s * 0.05, s * 0.44, s * 0.1);
    if (urgent) { ctx.globalAlpha /= 0.55; ctx.font = "900 " + Math.round(s * 0.55) + "px " + MONO; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("!", s * 0.22, s * 0.36); }
    ctx.restore();
  }

  // How worked up the problem is: popping in, gloating, and panicking at the end
  function agitation(rt) {
    if (rt < 0.35) return 1 - (rt / 0.35) * 0.8;
    if ((rt > 2.42 && rt < 3.0) || (rt > 3.15 && rt < 3.9)) return 0.55;
    if (rt > AHA1 && rt < ZAP1) return 1;
    return 0.1;
  }

  var TAGS = ["#5FD7FF", "#C3A3FF", "#FFE070"]; // IT, HR, Ops: where each ticket gets sent

  // Everything but the skull. R keeps this run's particles; `to` is SystemBuddy's tablet.
  function drawProblem(ctx, L, rt, dt, R, to) {
    var P = S.pal, fixed = rt >= ZAP1, fixK = clamp((rt - ZAP1) / 0.3, 0, 1);
    var gone = clamp((rt - CENTER0) / 0.45, 0, 1); // fades away as SystemBuddy steps forward
    if (gone >= 1) return;
    var ag = fixed ? 0 : agitation(rt), pop = easeOutBack(clamp(rt / 0.35, 0, 1));
    var jx = (Math.random() - 0.5) * ag * 10, jy = (Math.random() - 0.5) * ag * 5;
    var size = L.S * 0.95 * pop * (fixed ? 1 + Math.sin(fixK * Math.PI) * 0.08 : 1);
    var cx = L.sx + jx, cy = L.sy + jy, ink = fixed ? "#5FD7FF" : P.main;
    var glow = fixed ? "rgba(95,215,255,0.75)" : "rgba(" + P.portal.glow + "," + (0.6 + ag * 0.4) + ")";
    var a = 1 - gone, now = rt;
    var k = L.S * 0.95 / 140;

    if (S === SCENES.it) {
      // smoke pours out of the top until it's fixed
      if (!fixed && Math.random() < dt * (10 + ag * 30)) R.smoke.push({ x: cx + (Math.random() - 0.5) * 50 * k, y: cy - 60 * k, r: 6 * k, life: 1 });
      R.smoke.forEach(function (p) {
        p.y -= dt * 40 * k * 2; p.x += Math.sin(now * 3 + p.y * 0.05) * dt * 10; p.r += dt * 26 * k; p.life -= dt * 0.7;
        if (p.life <= 0) return;
        ctx.fillStyle = "rgba(" + P.rgb + "," + 0.18 * p.life * a + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      R.smoke = R.smoke.filter(function (p) { return p.life > 0; });
      var o = drawIcon(ctx, serverShape, null, cx, cy, size, ink, glow, a);
      LEDS.forEach(function (d, i) {
        var on = fixed ? 1 : (Math.floor(now * 6 + i * 1.7) % 2 ? 1 : 0.25);
        glowDot(ctx, o.ox + d[0] * o.k, o.oy + d[1] * o.k, 5 * o.k, fixed ? "124,255,178" : P.rgb, on * a * pop);
      });
      label(ctx, fixed ? "ONLINE" : "DISK 100%", cx, o.oy + 82 * o.k, 13 * o.k + 4, fixed ? "#7CFFB2" : P.text, a * pop * (fixed ? fixK : 1));
      tick(ctx, o.ox + 40 * o.k, o.oy - 52 * o.k, 14 * o.k * easeOutBack(fixK), a);
    } else if (S === SCENES.tickets) {
      // tickets pour in from the edges and pile into the inbox; the counter climbs
      var W = ctx.canvas.width / dpr, H = ctx.canvas.height / dpr;
      if (!fixed && rt > 0.25 && R.tickets.length < 90 && Math.random() < dt * (8 + 26 * clamp(rt / 2.4, 0, 1) + ag * 20)) {
        var side = Math.floor(Math.random() * 3), sx = side === 0 ? -20 : side === 1 ? W + 20 : Math.random() * W, sy = side === 2 ? -20 : Math.random() * H * 0.8;
        R.tickets.push({ x: sx, y: sy, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 6, s: 14 + Math.random() * 8, urgent: Math.random() < 0.35, mode: "in", spd: 260 + Math.random() * 200 });
      }
      if (fixed && !R.burst) { // the whole pile streams out to SystemBuddy, sorted by colour
        R.burst = true;
        for (var b = 0; b < 46; b++) R.tickets.push({ x: cx + (Math.random() - 0.5) * 60 * k, y: cy + (Math.random() - 0.3) * 50 * k, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, s: 13 + Math.random() * 7, urgent: false, mode: "out", delay: b * 0.012, spd: 500 + Math.random() * 300 });
      }
      R.tickets.forEach(function (q) {
        if (q.delay > 0) { q.delay -= dt; return; }
        if (fixed && q.mode === "in") q.mode = "out";
        var tx = q.mode === "in" ? cx + Math.sin(q.rot * 3) * 30 * k : to ? to.x : cx, ty = q.mode === "in" ? cy - 10 * k : to ? to.y : cy;
        var dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy) || 1;
        if (q.mode === "out" && !q.tag) q.tag = TAGS[Math.floor(Math.random() * 3)];
        var sp = q.spd * (q.mode === "out" ? 1.4 : 1) * dt;
        // swirl a little on the way in, like a storm
        var sw = q.mode === "in" ? 0.55 : 0.15;
        q.x += (dx / d) * sp + (-dy / d) * sp * sw; q.y += (dy / d) * sp + (dx / d) * sp * sw;
        q.rot += q.vr * dt;
        if (d < (q.mode === "in" ? 26 * k : 14)) { q.dead = true; if (q.mode === "in") { R.count += 7; if (Math.random() < 0.25) sfx("ping"); } }
        ticket(ctx, q.x, q.y, q.s, q.rot, q.tag || P.main, q.urgent, a * (q.mode === "out" ? clamp(d / 60, 0.2, 1) : 1));
      });
      R.tickets = R.tickets.filter(function (q) { return !q.dead; });
      var o2 = drawIcon(ctx, inboxShape, null, cx, cy, size, ink, glow, a);
      // the counter on the corner of the inbox
      var shown = fixed ? Math.round(R.count * (1 - clamp((rt - ZAP1) / 0.55, 0, 1))) : Math.min(347, Math.round(R.count));
      if (!fixed) R.count = Math.min(347, Math.max(R.count, 12 + 335 * clamp((rt - 0.3) / 2.0, 0, 1))); // full by the time the terminal says 347
      var bx = o2.ox + 42 * o2.k, by = o2.oy - 50 * o2.k, br = 15 * o2.k + 4;
      if (shown > 0 || !fixed) {
        ctx.save();
        ctx.globalAlpha *= a * pop;
        ctx.fillStyle = fixed ? "#2A7FD0" : P.box;
        ctx.shadowColor = glow; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        label(ctx, String(shown), bx, by + 1, br * (shown > 99 ? 0.78 : 1), "#FFFFFF", a * pop);
      } else tick(ctx, bx, by, br * easeOutBack(clamp((rt - ZAP1 - 0.55) / 0.3, 0, 1)), a);
    } else if (S === SCENES.ops) {
      var o3 = drawIcon(ctx, dbShape, fixed, cx, cy, size, ink, glow, a);
      if (!fixed) { // a clock spinning fast: time is running out
        var ckx = o3.ox + 38 * o3.k, cky = o3.oy + 42 * o3.k, cr = 18 * o3.k;
        ctx.save();
        ctx.globalAlpha *= a * pop;
        ctx.fillStyle = P.portal.bg[1];
        ctx.strokeStyle = P.main;
        ctx.lineWidth = 3.5 * o3.k;
        ctx.shadowColor = glow; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(ckx, cky, cr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.lineCap = "round";
        [[now * (2 + ag * 8), 0.55], [now * (14 + ag * 40), 0.8]].forEach(function (hnd) {
          ctx.beginPath(); ctx.moveTo(ckx, cky); ctx.lineTo(ckx + Math.sin(hnd[0]) * cr * hnd[1], cky - Math.cos(hnd[0]) * cr * hnd[1]); ctx.stroke();
        });
        ctx.restore();
      }
      label(ctx, fixed ? "BACKED UP" : "47 DAYS", cx, o3.oy + 84 * o3.k, 13 * o3.k + 4, fixed ? "#7CFFB2" : P.text, a * pop * (fixed ? fixK : 1));
      tick(ctx, o3.ox + 40 * o3.k, o3.oy - 52 * o3.k, 14 * o3.k * easeOutBack(fixK), a);
    } else if (S === SCENES.hr) {
      var o4 = drawIcon(ctx, badgeShape, null, cx, cy, size, ink, glow, a);
      // the padlock: shut and rattling, then it pops open
      var lx = o4.ox + 32 * o4.k, ly = o4.oy + 44 * o4.k, lk = o4.k, open = easeOutBack(fixK);
      ctx.save();
      ctx.globalAlpha *= a * pop;
      ctx.translate(lx + (fixed ? 0 : (Math.random() - 0.5) * ag * 6), ly);
      ctx.strokeStyle = fixed ? "#7CFFB2" : P.pale;
      ctx.lineWidth = 5 * lk;
      ctx.lineCap = "round";
      ctx.shadowColor = fixed ? "rgba(124,255,178,0.8)" : glow; ctx.shadowBlur = 14;
      ctx.save();
      ctx.translate(-8 * lk, -2 * lk);
      ctx.rotate(-open * 0.7);
      ctx.translate(8 * lk, -open * 6 * lk);
      ctx.beginPath(); ctx.arc(0, -2 * lk, 8.5 * lk, Math.PI, Math.PI * 2); ctx.lineTo(8.5 * lk, 4 * lk); ctx.moveTo(-8.5 * lk, -2 * lk); ctx.lineTo(-8.5 * lk, 4 * lk); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = fixed ? "#1FBF6A" : P.box;
      roundRect(ctx, -14 * lk, 0, 28 * lk, 22 * lk, 4 * lk); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath(); ctx.arc(0, 9 * lk, 3.2 * lk, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-1.4 * lk, 9 * lk, 2.8 * lk, 7 * lk);
      ctx.restore();
      label(ctx, fixed ? "WELCOME, ALEX" : "NO ACCESS", cx, o4.oy + 84 * o4.k, 13 * o4.k + 4, fixed ? "#7CFFB2" : P.text, a * pop * (fixed ? fixK : 1));
      tick(ctx, o4.ox + 40 * o4.k, o4.oy - 56 * o4.k, 14 * o4.k * easeOutBack(fixK), a);
    }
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

  function drawTerminal(ctx, L, rt, live, alpha, blue) {
    if (alpha <= 0) return;
    var x = L.bx, y = L.by, w = L.bw, h = L.bh;
    ctx.save();
    ctx.globalAlpha = alpha;
    var Pc = S.pal;
    ctx.shadowColor = blue ? "rgba(56,180,255,0.5)" : "rgba(" + Pc.portal.glow + ",0.5)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = blue ? "rgba(4,12,32,0.92)" : "rgba(" + Pc.term + ",0.92)";
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = blue ? "rgba(95,215,255,0.6)" : "rgba(" + Pc.rgb + ",0.6)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = blue ? "rgba(95,215,255,0.1)" : "rgba(" + Pc.rgb + ",0.1)";
    ctx.fillRect(x + 1, y + 1, w - 2, 23);
    (blue ? ["#5FD7FF", "#2A7FD0", "#13406E"] : [Pc.main, "rgba(" + Pc.rgb + ",0.55)", "rgba(" + Pc.rgb + ",0.28)"]).forEach(function (c, i) {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(x + 14 + i * 14, y + 12, 4, 0, Math.PI * 2); ctx.fill();
    });
    ctx.font = "11px " + MONO;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = blue ? "rgba(200,240,255,0.65)" : "rgba(" + Pc.portal.core + ",0.6)";
    ctx.fillText(rt > 4.3 ? "systembuddy@gregguu: ~" : S.who, x + w / 2, y + 12);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    var r = rows(rt, L.cols, live), list = r.rows;
    var tx = x + 12, ty = y + 24 + 12, cw = L.cw, lh = L.lh;
    list.forEach(function (row, i) {
      var ry = ty + i * lh;
      ctx.font = (row.tone === "ok" || row.tone === "good" ? "700 " : "") + L.f + "px " + MONO;
      row.chars.forEach(function (ch, j) {
        var cx = tx + j * cw;
        if (ch[0] === "█") { ctx.fillStyle = ch[1]; ctx.fillRect(cx + 1, ry + 2, cw - 2, lh - 7); return; }
        if (ch[0] === "░") { ctx.globalAlpha = alpha * 0.22; ctx.fillStyle = ch[1]; ctx.fillRect(cx + 1, ry + 2, cw - 2, lh - 7); ctx.globalAlpha = alpha; return; }
        ctx.fillStyle = ch[1];
        ctx.fillText(ch[0], cx, ry);
      });
    });
    var last = list[list.length - 1];
    if (last && (r.typing || Math.floor(rt * 2.5) % 2 === 0)) {
      ctx.fillStyle = rt > 4.3 ? "#5FD7FF" : Pc.main;
      ctx.fillRect(tx + last.chars.length * cw + 1, ty + (list.length - 1) * lh + 1, cw * 0.62, L.f + 1);
    }
    ctx.restore();
  }

  // Where everything sits: skull on top, terminal under it, SystemBuddy beside it
  // (or bottom right on phones), the ship's loop and its portal at the bottom
  function layout(ctx, W, H) {
    var L = {};
    L.f = W < 420 ? 11 : W < 900 ? 13 : 15;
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
    L.S = clamp(Math.min(H * 0.3, W * 0.5), 100, 250);
    for (var pass = 0; pass < 2; pass++) {
      L.sy = top + L.S / 2 + 6;
      L.by = L.sy + L.S / 2 + 14;
      L.hy = L.by + L.bh + L.turn + 30;
      var over = L.hy - (L.py - 70);
      if (over <= 0) break;
      L.S = Math.max(80, L.S - over);
    }
    L.hy = Math.min(L.hy, L.py - 70);
    L.sx = W / 2;
    // SystemBuddy: in the gutter left of the terminal on wide screens, bottom right on phones
    L.wide = W >= 860 && L.bx >= 190;
    if (L.wide) {
      L.rF = Math.min(L.bx * 1.3, L.by + L.bh - 10, 430);
      L.rx = L.bx / 2;
      L.ry = L.by + L.bh + 14;
    } else {
      L.rF = clamp(H * 0.34, 150, 270);
      L.rx = W - L.rF * 0.31;
      L.ry = H - 6;
    }
    // ... and centre stage for the thumbs up, with the wordmark beside him (under him on phones)
    L.cF = L.wide ? Math.min(H * 0.62, 470) : Math.min(H * 0.46, W * 0.95, 320);
    L.cy = L.wide ? H * 0.7 : H * 0.58;
    L.cx = L.wide ? W / 2 - L.cF * 0.36 : W / 2;
    L.wmx = L.wide ? W / 2 + L.cF * 0.5 : W / 2;
    L.wmy = L.wide ? L.cy - L.cF * 0.42 : L.cy + 40;
    L.wms = L.wide ? Math.min(64, W * 0.045) : Math.min(42, W * 0.11);
    return L;
  }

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

  function bang(ctx, x, y, s, blue) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.font = "900 28px " + MONO;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#FFFFFF";
    ctx.strokeText("!", 0, 0);
    ctx.fillStyle = blue ? "#1FA8FF" : S.pal.main;
    ctx.fillText("!", 0, 0);
    ctx.restore();
  }

  function sparkle(ctx, x, y, r, a) {
    if (a <= 0 || r <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = "rgba(95,215,255,0.9)";
    ctx.shadowBlur = r;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
    ctx.restore();
  }

  function beam(ctx, x0, y0, x1, y1, a) {
    var n = 12, pts = [];
    for (var i = 0; i <= n; i++) {
      var k = i / n, j = i === 0 || i === n ? 0 : (Math.random() - 0.5) * 18;
      var nx = -(y1 - y0), ny = x1 - x0, len = Math.hypot(nx, ny) || 1;
      pts.push([lerp(x0, x1, k) + nx / len * j, lerp(y0, y1, k) + ny / len * j]);
    }
    ctx.save();
    ctx.globalAlpha = a;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    [[14, "rgba(56,180,255,0.35)"], [6, "rgba(95,215,255,0.9)"], [2, "#FFFFFF"]].forEach(function (p) {
      ctx.lineWidth = p[0];
      ctx.strokeStyle = p[1];
      ctx.beginPath();
      pts.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.stroke();
    });
    ctx.restore();
  }

  // the clean, blue world once the virus is gone
  var scanB = null;
  function drawBlueRealm(ctx, W, H) {
    var bg = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.hypot(W, H) * 0.6);
    bg.addColorStop(0, "#123E8C");
    bg.addColorStop(0.5, "#071A44");
    bg.addColorStop(1, "#020817");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (!scanB) {
      var c = document.createElement("canvas");
      c.width = 4; c.height = 4;
      var g = c.getContext("2d");
      g.fillStyle = "rgba(0,0,0,0.3)";
      g.fillRect(0, 0, 4, 2);
      scanB = ctx.createPattern(c, "repeat");
    }
    ctx.fillStyle = scanB;
    ctx.fillRect(0, 0, W, H);
  }

  function wordmark(ctx, x, y, size, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = "700 " + size + "px " + HEAD;
    ctx.textBaseline = "alphabetic";
    var w1 = ctx.measureText("system").width, w2 = ctx.measureText("buddy").width, gap = size * 0.02;
    var x0 = x - (w1 + gap + w2) / 2;
    ctx.shadowColor = "rgba(56,215,255,0.7)";
    ctx.shadowBlur = size * 0.35;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("system", x0, y);
    ctx.fillStyle = "#38D7FF";
    ctx.fillText("buddy", x0 + w1 + gap, y);
    ctx.shadowBlur = 0;
    ctx.font = "600 " + Math.round(size * 0.24) + "px " + HEAD;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(220,240,255,0.85)";
    ctx.fillText(window.ggLang && window.ggLang.fr() ? "TI • SÉCURITÉ • RH • OPÉRATIONS" : "IT • SECURITY • HR • OPERATIONS", x, y + size * 0.48);
    ctx.restore();
  }

  // ---------- The red alert over the page ----------
  function hazard(ctx, y, W, h, t, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip();
    ctx.fillStyle = S.pal.portal.bg[2];
    ctx.fillRect(0, y, W, h);
    ctx.fillStyle = S.pal.main;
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
    var text = S.alert;
    ctx.save();
    ctx.font = "700 " + f + "px " + MONO;
    var tw = ctx.measureText(text).width, icon = f * 1.3, pad = f * 0.8;
    var bw = tw + icon + pad * 2.4, bh = f * 2.2;
    var jx = S.glitch && Math.random() < 0.3 ? (Math.random() - 0.5) * 8 : 0;
    var x = W / 2 - bw / 2 + jx, y = H * 0.2 - bh / 2;
    ctx.shadowColor = "rgba(" + S.pal.portal.glow + ",0.9)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = S.pal.box;
    ctx.fillRect(x, y, bw, bh);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(" + S.pal.portal.core + ",0.9)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, bw - 6, bh - 6);
    var ix = x + pad + icon / 2, iy = y + bh / 2;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); ctx.moveTo(ix, iy - icon / 2); ctx.lineTo(ix + icon / 2, iy + icon / 2.3); ctx.lineTo(ix - icon / 2, iy + icon / 2.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = S.pal.box;
    ctx.fillRect(ix - 1.5, iy - icon * 0.18, 3, icon * 0.32);
    ctx.fillRect(ix - 1.5, iy + icon * 0.22, 3, 3);
    ctx.textBaseline = "middle";
    var tx = x + pad * 1.6 + icon;
    if (S.glitch) { // the hack's text has a cyan ghost; the other alerts are steady
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(34,230,255,0.6)";
      ctx.fillText(text, tx + 2, y + bh / 2 + 1);
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(text, tx, y + bh / 2);
    ctx.restore();
  }

  function tear(ctx, el, W, H, n, amp) {
    for (var i = 0; i < n; i++) {
      var y = Math.random() * H, h = 3 + Math.random() * 22;
      if ((y + h) * dpr > el.height) continue;
      ctx.drawImage(el, 0, y * dpr, W * dpr, h * dpr, (Math.random() - 0.5) * amp, y, W, h);
    }
  }

  // ---------- The whole thing ----------
  var T_FLY0 = 0.8, T_FLY1 = 2.2, T_SWALLOW = 2.3, T_REALM = 2.6;
  // inside the red world (seconds after arriving)
  var R_OUT = 1.0, SB_PORTAL = 2.3, SB_IN0 = 2.45, SB_IN1 = 3.05, PANIC1 = 3.25, WORRY1 = 4.15,
    FOCUS1 = 5.4, AHA1 = 5.55, ZAP1 = 5.95, CLEAN1 = 6.6, CENTER0 = 6.5, CENTER1 = 7.1,
    TURN0 = 8.3, TURN1 = 8.9, DIVE = 9.45, END = 9.7;

  function start() {
    if (running || K.isBusy()) return;
    running = true;
    loadRobot();
    useScene(pickScene());
    if (status) status.textContent = S.read;
    S.lines.forEach(function (ln) { ln.shown = 0; ln.cued = false; });
    if (K.calm) { still(); return; }
    K.setBusy(true);
    window.ggWarping = true;
    root.classList.add("is-breach");
    // the show ends on the home page: get it (and its game) ready now
    if (!onHome() && window.ggPages && window.ggPages.on) window.ggPages.load(HOME).catch(function () {});

    var C = K.colours(), PP = S.pal.portal;
    C.flame = S.pal.flame;
    var Cb = K.colours(); // after the rescue the trail goes back to the ship's own colour
    var cv = K.makeCanvas(), ctx = cv.ctx, el = cv.el;
    var W = innerWidth, H = innerHeight;
    // the ship comes from the game, or is the one following the pointer (cursor.js
    // hands it over and hides its own, so there's only ever one ship)
    var from = typeof window.ggShipPosition === "function" ? window.ggShipPosition()
      : window.ggCursorShip ? window.ggCursorShip.take() : null;
    var sx = from ? from.x : W / 2, sy = from ? from.y : H + 40;
    var px = W / 2, py = H * 0.5, R = clamp(Math.min(W, H) * 0.13, 56, 96);
    var path = K.spiralPath(px, py, sx, sy, W, H), r0 = Math.hypot(sx - px, sy - py) || 1;
    var L = layout(ctx, W, H);
    var trail = [], lastS = 0, flash = 0, shards = [], tablet = null;
    var prob = { smoke: [], tickets: [], count: 0, burst: false }; // the problem's particles
    var snd = window.ggSound, hum = snd ? snd.loop("humRed") : null, eng = null;
    var hack = !!S.glitch, taunt = S.taunt;
    var cues = [[0, "alarm"], [0.45, "redPortal"], [T_FLY1 - 0.3, "suck"], [T_FLY1, "enter"],
      [T_REALM + 2.42, taunt], [T_REALM + SB_PORTAL, "portalOpen"], [T_REALM + SB_IN0, "whoosh"], [T_REALM + SB_IN1, "land"],
      [T_REALM + SB_IN1 + 0.02, "panic"], [T_REALM + 3.15, taunt], [T_REALM + PANIC1 + 0.05, "worried"],
      [T_REALM + FOCUS1, "aha"], [T_REALM + AHA1, "zap"], [T_REALM + ZAP1, hack ? "shatter" : S === SCENES.tickets ? "whoosh" : "sparkle"],
      [T_REALM + ZAP1 + 0.15, "success"], [T_REALM + CENTER1 - 0.05, "sparkle"], [T_REALM + TURN0, "uturn"],
      [T_REALM + DIVE - 0.3, "suck"], [T_REALM + DIVE, "enter"]];
    if (hack) cues.push([0.05, "glitch"], [T_REALM, "glitch"]);
    else cues.push([T_REALM, taunt]);
    cues.sort(function (a, b) { return a[0] - b[0]; });
    var t0 = performance.now(), prev = t0, finished = false;

    function quiet() { if (hum) hum.stop(0.2); if (eng) eng.stop(0.1); }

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
        var pulse = 0.5 - 0.5 * Math.cos((Math.min(t, 1.2) / 0.6) * Math.PI * 2);
        ctx.fillStyle = "rgba(" + S.pal.rgb + "," + 0.24 * pulse * outA + ")";
        ctx.fillRect(0, 0, W, H);
        var vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
        vig.addColorStop(0, "rgba(" + S.pal.deep + ",0)");
        vig.addColorStop(1, "rgba(" + S.pal.deep + "," + (0.6 * inA * outA + 0.3 * (1 - outA)) + ")");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);
        hazard(ctx, 0, W, 12, t, inA * outA);
        hazard(ctx, H - 12, W, 12, t, inA * outA);
        if (t > 0.08 && t < 1.3 && !(t > 1.0 && Math.random() < 0.35)) warning(ctx, W, H);

        // 2. a red portal opens in the middle and the ship dives in
        var entered = clamp((t - T_FLY1) / 0.15, 0, 1), open = 0;
        if (t >= 0.45) {
          open = easeOutBack(clamp((t - 0.45) / 0.5, 0, 1));
          K.drawPortal(ctx, px, py, R * open * (1 + Math.sin(t * 6) * 0.05) * (1 + entered * 0.25), t * 6, true, PP);
        }
        if (hum) hum.set({ level: clamp(open, 0, 1) * (1 - clamp((t - T_SWALLOW) / 0.3, 0, 1)) });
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
            if (snd && !eng) eng = snd.loop("engine");
            if (eng) eng.set({ speed: clamp(speed / 1.5, 0.15, 1), pan: (here.x / W) * 2 - 1, depth: depth });
          }
        }
        if (entered > 0) {
          if (eng) { eng.stop(0.06); eng = null; }
          K.glowAt(ctx, px, py, R * (1.2 + entered), 0.9 * entered, PP);
        }

        // 3. the portal swallows the screen
        if (t > T_SWALLOW) {
          var f = clamp((t - T_SWALLOW) / (T_REALM - T_SWALLOW), 0, 1);
          var far = Math.hypot(W / 2, H / 2) + 20;
          var rr = R * 1.25 + (far - R * 1.25) * f * f * f;
          ctx.save();
          ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.clip();
          K.drawRealm(ctx, W, H, t, PP);
          ctx.restore();
          ctx.save();
          ctx.lineWidth = 6;
          ctx.shadowColor = "rgba(" + PP.glow + ",0.95)";
          ctx.shadowBlur = 18;
          ctx.strokeStyle = "rgba(" + S.pal.rgb + "," + (1 - f * 0.6) + ")";
          ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        requestAnimationFrame(frame);
        return;
      }

      // 4. the red world
      var rt = t - T_REALM;
      if (rt < 0.05) {
        if (hum) { hum.stop(0.3); hum = null; }
        if (onHome()) { root.style.scrollBehavior = "auto"; window.scrollTo(0, 0); root.style.scrollBehavior = ""; }
      }
      var clean = clamp((rt - ZAP1) / (CLEAN1 - ZAP1), 0, 1), blue = rt > ZAP1 + 0.25;
      K.drawRealm(ctx, W, H, t, PP);
      if (clean > 0) { // the cleansing wave spreads out from where the skull was
        var cr = easeOut(clean) * (Math.hypot(W, H) + 40);
        ctx.save();
        ctx.beginPath(); ctx.arc(L.sx, L.sy, cr, 0, Math.PI * 2); ctx.clip();
        drawBlueRealm(ctx, W, H);
        ctx.restore();
        if (clean < 1) {
          ctx.save();
          ctx.lineWidth = 8;
          ctx.shadowColor = "rgba(95,215,255,0.95)";
          ctx.shadowBlur = 24;
          ctx.strokeStyle = "rgba(170,240,255," + (1 - clean) + ")";
          ctx.beginPath(); ctx.arc(L.sx, L.sy, cr, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }

      // the other stories: their problem, then fixed
      if (!hack) drawProblem(ctx, L, rt, dt, prob, tablet);
      // the skull: laughs while it deletes, panics when the beam hits, then shatters
      else if (rt < ZAP1) {
        var g = 0.12;
        if (rt < 0.35) g = 1 - (rt / 0.35) * 0.8;
        else if (rt > 1.45 && rt < 1.6) g = 0.6;
        else if (rt > 2.4 && rt < 2.9) g = 0.8;
        else if (rt > SB_IN1 && rt < SB_IN1 + 0.3) g = 0.9;
        else if (rt > AHA1) g = 1;
        else if (Math.random() < 0.02) g = 0.7;
        var eyes = rt < 1.45 ? 0.25 : rt < 2.4 ? 0.6 : 1;
        var laughing = (rt > 2.42 && rt < 3.0) || (rt > 3.15 && rt < 3.9);
        var jaw = laughing ? 9 * (0.5 + 0.5 * Math.sin(rt * 30)) : rt > AHA1 ? 10 : 1.5 + Math.sin(rt * 2);
        var shake = rt > AHA1 ? (Math.random() - 0.5) * 10 : 0;
        drawSkull(ctx, L.sx + shake, L.sy + shake * 0.5, L.S, jaw, g, eyes, rt, false);
      } else if (hack && !shards.length && rt < ZAP1 + 0.1) {
        for (var q = 0; q < 70; q++) {
          var a = Math.random() * Math.PI * 2, sp = 80 + Math.random() * 420;
          shards.push({ x: L.sx + (Math.random() - 0.5) * L.S * 0.6, y: L.sy + (Math.random() - 0.5) * L.S * 0.7,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: 3 + Math.random() * 7, life: 0.8 + Math.random() * 0.6, red: Math.random() < 0.8 });
        }
        flash = 1;
      }
      shards.forEach(function (p) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; p.life -= dt;
        if (p.life <= 0) return;
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.red ? "#FF2B40" : "#22E6FF";
        ctx.fillRect(p.x, p.y, p.s, p.s);
      });
      ctx.globalAlpha = 1;

      // the terminal fades once SystemBuddy steps forward
      var termA = clamp((rt - 0.15) / 0.15, 0, 1) * (1 - clamp((rt - CENTER0) / 0.4, 0, 1));
      drawTerminal(ctx, L, rt, true, termA, blue);

      // the portal home, near the bottom: red, then blue once it's clean
      var exitK = clamp((rt - DIVE) / 0.15, 0, 1);
      K.drawPortal(ctx, W / 2, L.py, L.pr * easeOutBack(clamp(rt / 0.4, 0, 1)) * (1 + Math.sin(t * 6) * 0.05) * (1 + exitK * 0.3), t * 6, true, blue ? false : PP);

      // ---- SystemBuddy ----
      if (rt >= SB_PORTAL) {
        var sbOpen = easeOutBack(clamp((rt - SB_PORTAL) / 0.25, 0, 1)) * (1 - clamp((rt - SB_IN1 - 0.1) / 0.35, 0, 1));
        var gate = { x: L.rx, y: L.ry - L.rF * 0.45 };
        if (sbOpen > 0.01) K.drawPortal(ctx, gate.x, gate.y, L.rF * 0.36 * sbOpen, t * 7, true, false);
        if (rt >= SB_IN0) {
          var st = { x: L.rx, y: L.ry, F: L.rF, mode: "smile", spin: 0, tilt: 0, alpha: 1, t: rt, k: 0 };
          if (rt < SB_IN1) { // spins out of the portal toward you
            var e = easeOut((rt - SB_IN0) / (SB_IN1 - SB_IN0));
            st.F = L.rF * (0.2 + 0.8 * e);
            st.y = lerp(gate.y + st.F * 0.45, L.ry, e);
            st.spin = (1 - e) * Math.PI * 3 + 0.0001;
            st.alpha = clamp((rt - SB_IN0) / 0.12, 0, 1);
          } else if (rt < PANIC1) { // sees the skull: > <
            st.mode = "panic";
            st.y -= Math.sin(clamp((rt - SB_IN1) / 0.2, 0, 1) * Math.PI) * 12;
          } else if (rt < WORRY1) { // worried, trembling
            st.mode = "worried";
            st.x += (Math.random() - 0.5) * 2.4;
          } else if (rt < FOCUS1) { // works it out on the tablet
            st.mode = "focus";
          } else if (rt < AHA1) { // got it!
            st.mode = "aha";
            st.k = (rt - FOCUS1) / (AHA1 - FOCUS1);
            st.y -= Math.sin(st.k * Math.PI) * 8;
          } else if (rt < ZAP1 + 0.15) { // zap
            st.mode = "zap";
          } else { // all clear: the signature smile, and he steps to centre stage
            st.mode = "smile";
            var m = easeInOut(clamp((rt - CENTER0) / (CENTER1 - CENTER0), 0, 1));
            st.x = lerp(L.rx, L.cx, m);
            st.y = lerp(L.ry, L.cy, m);
            st.F = lerp(L.rF, L.cF, m);
            if (rt > CENTER1) { // thumbs-up bounce
              var b = clamp((rt - CENTER1) / 0.35, 0, 1);
              st.F *= 1 + Math.sin(b * Math.PI) * 0.05;
              st.y += Math.sin(rt * 2.2) * 3;
            }
          }
          var G = drawRobot(ctx, st);
          if (G) {
            tablet = { x: st.x + G.tab.x, y: st.y + G.tab.y };
            if (st.mode === "focus") { // the tablet lights up while he works
              var tg = ctx.createRadialGradient(tablet.x, tablet.y, 0, tablet.x, tablet.y, st.F * 0.16);
              tg.addColorStop(0, "rgba(140,230,255," + (0.35 + 0.25 * Math.sin(rt * 14)) + ")");
              tg.addColorStop(1, "rgba(56,180,255,0)");
              ctx.fillStyle = tg;
              ctx.beginPath(); ctx.arc(tablet.x, tablet.y, st.F * 0.16, 0, Math.PI * 2); ctx.fill();
              if (Math.floor(rt / 0.22) !== Math.floor((rt - dt) / 0.22)) sfx("blip"); // a steady tap rhythm
            }
            if (st.mode === "panic") bang(ctx, st.x, st.y + G.head - 22, easeOutBack(clamp((rt - SB_IN1) / 0.15, 0, 1)), false);
            if (st.mode === "aha") bang(ctx, st.x, st.y + G.head - 22, easeOutBack(clamp(st.k * 2, 0, 1)), true);
            if (rt > CENTER1 - 0.1) { // sparkles round the thumbs up
              for (var sp2 = 0; sp2 < 5; sp2++) {
                var ph = (rt * 1.3 + sp2 * 0.21) % 1;
                var ang = sp2 * 1.26 + rt * 0.6, dist = st.F * (0.18 + 0.12 * ph);
                sparkle(ctx, st.x - st.F * 0.22 + Math.cos(ang) * dist, st.y - st.F * 0.55 + Math.sin(ang) * dist * 0.7, st.F * 0.03 * Math.sin(ph * Math.PI), 1);
              }
            }
          }
          if (st.mode === "zap" && tablet) beam(ctx, tablet.x, tablet.y, L.sx, L.sy, 1 - clamp((rt - ZAP1) / 0.15, 0, 1));
          wordmark(ctx, L.wmx, L.wmy, L.wms, clamp((rt - (CENTER1 - 0.1)) / 0.5, 0, 1));
        }
      }

      // the ship: comes out of the portal, watches, and flies home at the end
      var shx, shy, head, size = 1.1, flame = 0.9;
      var hx = W / 2 - L.turn, hy = L.hy;
      if (rt < R_OUT) {
        var e2 = easeOut(clamp(rt / R_OUT, 0, 1));
        shx = W / 2 + (hx - W / 2) * e2;
        shy = L.py + (hy - L.py) * e2;
        head = -Math.PI / 2 - 0.4 * (1 - e2);
        size = 0.15 + 0.95 * e2;
        flame = 1.4 - e2 * 0.5;
      } else if (rt < TURN0) {
        shx = hx + (rt > 2.4 && rt < ZAP1 ? (Math.random() - 0.5) * 1.5 : 0);
        shy = hy + Math.sin(rt * 3) * 4;
        head = -Math.PI / 2;
      } else if (rt < TURN1) {
        var phi = Math.PI + Math.PI * easeInOut((rt - TURN0) / (TURN1 - TURN0));
        shx = W / 2 + Math.cos(phi) * L.turn;
        shy = hy + Math.sin(phi) * L.turn;
        head = phi + Math.PI / 2;
        flame = 1.6;
      } else if (rt < DIVE) {
        var u = easeInOut((rt - TURN1) / (DIVE - TURN1)), v = 1 - u;
        var ax = W / 2 + L.turn, ay = hy, cx2 = W / 2 + L.turn, cy2 = (hy + L.py) / 2 + 10, bx = W / 2, by = L.py;
        shx = v * v * ax + 2 * v * u * cx2 + u * u * bx;
        shy = v * v * ay + 2 * v * u * cy2 + u * u * by;
        head = Math.atan2(2 * v * (cy2 - ay) + 2 * u * (by - cy2), 2 * v * (cx2 - ax) + 2 * u * (bx - cx2));
        size = Math.max(0.07, 1.1 * Math.pow(v, 0.7));
        flame = 1.8;
      }
      if (rt < DIVE) {
        trail.push({ x: shx, y: shy, w: size * 0.8 });
        if (trail.length > 26) trail.shift();
        K.drawTrail(ctx, blue ? Cb : C, trail);
        ctx.save();
        ctx.shadowColor = blue ? "rgba(95,215,255,0.8)" : "rgba(" + PP.glow + ",0.9)";
        ctx.shadowBlur = 18;
        K.drawShip(ctx, blue ? Cb : C, shx, shy, head, size, flame);
        ctx.restore();
      } else if (trail.length) {
        trail.splice(0, 3);
        K.drawTrail(ctx, Cb, trail);
      }

      // one flash when the skull shatters, a bright one as the ship goes home
      if (flash > 0) {
        ctx.fillStyle = "rgba(200,240,255," + 0.35 * flash + ")";
        ctx.fillRect(0, 0, W, H);
        flash = Math.max(0, flash - dt * 3.2);
      }
      if (exitK > 0) K.glowAt(ctx, W / 2, L.py, L.pr * (1.5 + exitK * 3), 0.9 * exitK, false);
      if (hack && fancy() && rt < ZAP1) {
        var gl = rt < 0.35 || (rt > AHA1) ? 3 : Math.random() < 0.05 ? 1 : 0;
        if (gl) tear(ctx, el, W, H, gl, 30);
      }

      if (rt >= END) { finish(); return; }
      requestAnimationFrame(frame);
    }

    // 5. back to the home page: all clear, so the normal blue portal brings the ship in
    function finish() {
      if (finished) return;
      finished = true;
      quiet();
      document.removeEventListener("click", skip, true);
      document.removeEventListener("keydown", skipKey, true);
      root.classList.remove("is-breach");
      if (onHome()) {
        root.style.scrollBehavior = "auto";
        window.scrollTo(0, 0);
        root.style.scrollBehavior = "";
        if (window.ggShipPark) window.ggShipPark();
        K.comeOut({ red: false, done: function () { K.setBusy(false); running = false; } });
        requestAnimationFrame(function () { el.remove(); });
      } else if (window.ggPages && window.ggPages.on) {
        // swap the home page in behind the show, then come out over it
        window.ggPages.go(HOME, { fallback: mark }).then(function () {
          if (window.ggShipPark) window.ggShipPark();
          K.comeOut({ red: false, handoff: el, done: function () { K.setBusy(false); running = false; } });
        });
      } else {
        mark();
        location.href = HOME;
      }
    }
    function mark() {
      try { sessionStorage.setItem("gg-warp", JSON.stringify({ t: Date.now() })); } catch (e) { /* storage unavailable */ }
    }
    function skip(e) { e.preventDefault(); e.stopPropagation(); finish(); }
    function skipKey(e) { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") skip(e); }
    setTimeout(function () {
      document.addEventListener("click", skip, true);
      document.addEventListener("keydown", skipKey, true);
    }, 0);
    requestAnimationFrame(frame);
  }

  // Reduced motion: one still frame of the happy ending, then back home
  function still() {
    var cv = K.makeCanvas(), ctx = cv.ctx, W = innerWidth, H = innerHeight;
    var L = layout(ctx, W, H);
    function paint() {
      ctx.clearRect(0, 0, W, H);
      drawBlueRealm(ctx, W, H);
      drawRobot(ctx, { x: L.cx, y: L.cy, F: L.cF, mode: "smile", spin: 0, t: 0 });
      wordmark(ctx, L.wmx, L.wmy, L.wms, 1);
      ctx.font = "13px " + MONO;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(220,240,255,0.85)";
      ctx.fillText("SystemBuddy " + S.done, W / 2, H - 52);
      ctx.fillText(window.ggLang && window.ggLang.fr() ? "Cliquez ou appuyez sur une touche pour revenir" : "Click or press any key to go back", W / 2, H - 30);
    }
    paint();
    var tries = 0, wait = setInterval(function () { paint(); if (++tries > 20 || (robo.flat && robo.poses)) clearInterval(wait); }, 150);
    function close(e) {
      e.preventDefault();
      clearInterval(wait);
      document.removeEventListener("click", close, true);
      document.removeEventListener("keydown", close, true);
      cv.el.remove();
      running = false;
      if (!onHome()) {
        if (window.ggPages) window.ggPages.go(HOME); else location.href = HOME;
      }
    }
    setTimeout(function () {
      document.addEventListener("click", close, true);
      document.addEventListener("keydown", close, true);
    }, 0);
  }

  // fetch his art early if someone seems curious
  btn.addEventListener("pointerenter", loadRobot);
  btn.addEventListener("focus", loadRobot);
  btn.addEventListener("click", function (e) {
    e.preventDefault();
    start();
  });
})();
