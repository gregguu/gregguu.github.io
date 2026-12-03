/*
 * The cozy room. dog.js loads this when someone catches the dog.
 *
 * It opens over the page at /cozy-room/. That address only works from here:
 * there's no such page, so typing it in or reloading gets the real 404.
 * Back (or the Leave button, or Esc) closes the room.
 *
 * Two versions of the same room, picked by the Graphics switch:
 *   Detailed: a 3D room (cozy3d.js, three.js, models made in Meshy).
 *   Simple:   a pixel-art room (made in PixelLab), lit by hand on a canvas.
 * The light follows the visitor's clock: sun by day, gold at dawn and dusk,
 * and at night a dark room with candles, the moon, and a sleeping dog.
 *
 * Nine things in the room do something. Finding them all is remembered.
 */
(function () {
  "use strict";

  var me = document.currentScript && document.currentScript.src;
  var BASE = me ? me.replace(/js\/cozy\.js.*$/, "") : "/assets/";
  var VER = me && /\?v=([^&]+)/.test(me) ? "?v=" + RegExp.$1 : "";
  var PATH = "/cozy-room/";
  var KEY = "gg-cozy";
  var SECRETS = ["dog", "tv", "lamp", "candles", "bookshelf", "laptop", "window", "plant", "mug"];
  var LABEL = {
    dog: "Pet the dog", tv: "Change the channel", lamp: "Switch the lamp", candles: "Blow on the candles",
    bookshelf: "Look at the books", laptop: "Open the laptop", window: "Look out the window", plant: "Check the plant",
    mug: "Pick up the mug", sofa: "The couch", picture: "The painting", rug: "The rug", table: "The coffee table"
  };

  // the room speaks French in bonjour mode (lang.js)
  function L(en, fr) { return window.ggLang ? window.ggLang.t(en, fr) : en; }
  function isFr() { return !!(window.ggLang && window.ggLang.fr()); }
  var NB = "\u00a0", QO = "\u00ab\u00a0", QC = "\u00a0\u00bb"; // French spacing and quotes
  var LABEL_FR = {
    dog: "Flatter le chien", tv: "Changer de chaîne", lamp: "Allumer ou éteindre la lampe", candles: "Souffler les chandelles",
    bookshelf: "Regarder les livres", laptop: "Ouvrir le portable", window: "Regarder par la fenêtre", plant: "Examiner la plante",
    mug: "Prendre la tasse", sofa: "Le divan", picture: "Le tableau", rug: "Le tapis", table: "La table de salon"
  };
  function label(id) { return isFr() ? LABEL_FR[id] : LABEL[id]; }

  var root = document.documentElement;
  var box = null, stage = null, room = null, st = null, saying = null, lastFocus = null, pushed = false;
  var found = loadFound(), hourTimer = 0, petN = 0, awakeTimer = 0, laptopTimer = 0, oldTitle = "";

  function sfx(n, o) { if (window.ggSound) window.ggSound.play(n, o); }
  function mq(q) { return window.matchMedia && matchMedia(q).matches; }
  function reduced() {
    var off = false;
    try { off = localStorage.getItem("gg-anim") === "off"; } catch (e) { /* storage blocked */ }
    return off || mq("(prefers-reduced-motion: reduce)");
  }
  function detailed() {
    try { return localStorage.getItem("gg-gfx") !== "simple"; } catch (e) { return true; }
  }
  function loadFound() {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]").filter(function (s) { return SECRETS.indexOf(s) >= 0; }); } catch (e) { return []; }
  }
  function saveFound() { try { localStorage.setItem(KEY, JSON.stringify(found)); } catch (e) { /* storage blocked */ } }

  // ------------------------------------------------------------ the clock
  function hour() {
    if (typeof window.ggCozyHour === "number") return window.ggCozyHour; // for testing other times of day
    var d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  }
  function phase(h) {
    if (h < 5.5 || h >= 20.5) return "night";
    if (h < 8) return "dawn";
    if (h < 17) return "day";
    return "dusk";
  }
  var WORD = { night: "candlelight", dawn: "sunrise", day: "daylight", dusk: "golden hour" };
  var WORD_FR = { night: "chandelles", dawn: "lever du soleil", day: "plein jour", dusk: "heure dorée" };
  var HELLO = {
    night: "Shh. He's asleep. It's late where you are, so the candles are lit.",
    dawn: "You're up early. The sun's just coming in and he's still stretching.",
    day: "The sun's out. He's awake and very happy you came.",
    dusk: "Golden hour. He's watching the light slide across the floor."
  };
  var HELLO_FR = {
    night: "Chut. Il dort. Il est tard chez vous, alors les chandelles sont allumées.",
    dawn: "Vous êtes matinal. Le soleil commence à entrer et il s’étire encore.",
    day: "Le soleil brille. Il est réveillé et très content que vous soyez là.",
    dusk: "L’heure dorée. Il regarde la lumière glisser sur le plancher."
  };

  // ------------------------------------------------------------ open and close
  function open(o) {
    if (box) return;
    o = o || {};
    lastFocus = document.activeElement;
    var h = hour(), ph = phase(h);
    st = {
      candle: ph !== "day", lamp: false, tv: 0, laptop: false,
      dogAwake: ph !== "night"
    };
    petN = 0;

    box = document.createElement("div");
    box.className = "cozy is-" + ph;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", L("The cozy room", "Le coin douillet"));
    box.innerHTML =
      '<div class="cozy__stage"></div>' +
      '<div class="cozy__ring" aria-hidden="true"></div>' +
      '<div class="cozy__tip" aria-hidden="true"></div>' +
      '<header class="cozy__top">' +
        '<div class="cozy__title"><span class="cozy__name"></span><span class="cozy__time"></span></div>' +
        '<div class="cozy__tools">' +
          '<span class="cozy__count" aria-live="polite"></span>' +
          '<button type="button" class="cozy__view"></button>' +
          '<button type="button" class="cozy__leave"><span></span> <kbd>Esc</kbd></button>' +
        '</div>' +
      '</header>' +
      '<p class="cozy__say" aria-live="polite"><span class="cozy__words"></span></p>' +
      '<div class="cozy__keys" role="group"></div>';
    document.body.appendChild(box);
    root.classList.add("cozy-open");
    stage = box.querySelector(".cozy__stage");
    saying = box.querySelector(".cozy__words");

    // keyboard and screen reader users get a button for each thing in the room
    var keys = box.querySelector(".cozy__keys");
    SECRETS.concat(["sofa", "picture"]).forEach(function (id) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "cozy__key";
      b.textContent = label(id);
      b.dataset.id = id;
      keys.appendChild(b);
    });
    keys.addEventListener("click", function (e) { var b = e.target.closest(".cozy__key"); if (b) act(b.dataset.id); });
    keys.addEventListener("focusin", function (e) { var b = e.target.closest(".cozy__key"); if (b) ring(b.dataset.id); });
    keys.addEventListener("focusout", function () { ring(null); });

    box.querySelector(".cozy__leave").addEventListener("click", close);
    box.querySelector(".cozy__view").addEventListener("click", function () { build(room && room.kind === "3d" ? "pixel" : "3d"); });
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    stage.addEventListener("pointerleave", function () { if (room) room.hover(null); tip(null); stage.style.cursor = ""; });
    stage.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);

    // the room opens out of the dog
    if (!reduced() && o.x != null) {
      box.style.setProperty("--ox", Math.round(o.x) + "px");
      box.style.setProperty("--oy", Math.round(o.y) + "px");
      box.classList.add("is-opening");
      setTimeout(function () { if (box) box.classList.remove("is-opening"); }, 900);
    }

    try {
      history.pushState({ gg: 1, cozy: 1, y: window.scrollY }, "", PATH);
      pushed = true;
    } catch (e) { pushed = false; }
    oldTitle = document.title;
    document.title = L("The cozy room", "Le coin douillet");

    relabel();
    hourTimer = setInterval(function () {
      clock();
      // the light keeps following the clock while the room is open
      if (room) room.look();
    }, 30000);

    say(isFr()
      ? HELLO_FR[ph] + " Il y a " + SECRETS.length + " choses à trouver." + (mq("(pointer: coarse)") ? " Glissez pour regarder autour." : "")
      : HELLO[ph] + " There are " + SECRETS.length + " things to find." + (mq("(pointer: coarse)") ? " Swipe to look around." : ""));
    build(detailed() ? "3d" : "pixel");
    setTimeout(function () { var l = box && box.querySelector(".cozy__leave"); if (l) l.focus({ preventScroll: true }); }, 50);
    sfx("sparkle");
  }

  function close() {
    if (!box) return;
    if (pushed && location.pathname === PATH) { history.back(); return; } // popstate finishes the job
    teardown();
  }

  function teardown() {
    if (!box) return;
    clearInterval(hourTimer);
    clearTimeout(awakeTimer);
    clearTimeout(laptopTimer);
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", onResize);
    if (room) { try { room.destroy(); } catch (e) { /* already gone */ } room = null; }
    box.remove();
    box = stage = saying = null;
    root.classList.remove("cozy-open");
    pushed = false;
    if (oldTitle) document.title = oldTitle;
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
    sfx("menuClose");
  }

  window.addEventListener("popstate", function () {
    if (box && location.pathname !== PATH) { pushed = false; teardown(); }
  });

  // ------------------------------------------------------------ building a room
  var building = 0;
  function build(kind) {
    var my = ++building;
    if (room) { room.destroy(); room = null; }
    stage.innerHTML = "";
    stage.classList.add("is-loading");
    box.dataset.kind = kind;
    viewLabel();
    stage.setAttribute("data-loading", L("Fluffing his bed\u2026", "On gonfle son coussin\u2026"));
    var opt = {
      state: st, hour: hour, reduced: reduced(), base: BASE + "cozy/",
      onProgress: function (p) { if (my === building) stage.setAttribute("data-progress", Math.round(p * 100) + "%"); }
    };
    var make = kind === "3d" && webgl()
      ? import(BASE + "js/cozy3d.js" + VER).then(function (m) { return m.create(stage, opt); })
      : pixelRoom(stage, opt);
    make.then(function (r) {
      if (my !== building || !box) { r.destroy(); return; }
      room = r;
      stage.classList.remove("is-loading");
      stage.removeAttribute("data-progress");
    }, function (err) {
      if (window.console) console.warn("cozy room:", err);
      if (my === building && box && kind === "3d") build("pixel");
    });
  }
  function webgl() {
    try { var c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
  }

  // ------------------------------------------------------------ pointer and keys
  // Dragging turns the 3D room a little (on a phone it's the only way to see
  // all of it). A drag isn't a click, so nothing gets switched on by accident.
  var drag = null, dragged = false;
  function onDown(e) {
    drag = { x: e.clientX, y: e.clientY, last: e.clientX };
    dragged = false;
  }
  function onUp() { drag = null; }
  function onMove(e) {
    if (!room) return;
    if (drag) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 8) dragged = true;
      if (dragged && room.turn) room.turn(e.clientX - drag.last);
      drag.last = e.clientX;
      if (dragged) { tip(null); return; }
    }
    var id = room.pick(e.clientX, e.clientY);
    room.hover(id);
    stage.style.cursor = id ? "pointer" : "";
    tip(id ? label(id) : null, e.clientX, e.clientY);
  }
  function onClick(e) {
    if (!room || dragged) { dragged = false; return; }
    var id = room.pick(e.clientX, e.clientY);
    if (id) act(id);
  }
  function onKey(e) {
    if (!box) return;
    if (window.ggTerminal && window.ggTerminal.isOpen()) return; // the terminal has its own keys
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === "Tab") {
      // keep focus inside the room
      var f = box.querySelectorAll("button");
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  function onResize() { if (room) room.resize(); }

  function tip(text, x, y) {
    var t = box && box.querySelector(".cozy__tip");
    if (!t) return;
    if (!text || !mq("(pointer: fine)")) { t.classList.remove("is-on"); return; }
    t.textContent = text;
    t.style.transform = "translate(" + Math.round(x + 16) + "px," + Math.round(y + 18) + "px)";
    t.classList.add("is-on");
  }
  function ring(id) {
    var r = box && box.querySelector(".cozy__ring");
    if (!r) return;
    var rc = id && room ? room.rect(id) : null;
    if (!rc) { r.classList.remove("is-on"); return; }
    r.style.left = Math.round(rc.left - 6) + "px";
    r.style.top = Math.round(rc.top - 6) + "px";
    r.style.width = Math.round(rc.width + 12) + "px";
    r.style.height = Math.round(rc.height + 12) + "px";
    r.classList.add("is-on");
    if (room) room.hover(id);
  }

  // ------------------------------------------------------------ words
  var typing = 0;
  function say(text) {
    if (!saying) return;
    clearInterval(typing);
    if (reduced()) { saying.textContent = text; return; }
    var i = 0;
    saying.textContent = "";
    typing = setInterval(function () {
      i += 2;
      if (!saying) { clearInterval(typing); return; }
      saying.textContent = text.slice(0, i);
      if (i >= text.length) clearInterval(typing);
    }, 18);
  }
  function clock() {
    var t = box && box.querySelector(".cozy__time");
    if (!t) return;
    var d = new Date(), ph = phase(hour());
    var time = d.toLocaleTimeString(isFr() ? "fr-CA" : [], { hour: "numeric", minute: "2-digit" });
    t.textContent = isFr() ? time + " chez vous · " + WORD_FR[ph] : time + " where you are · " + WORD[ph];
    box.className = box.className.replace(/\bis-(night|dawn|day|dusk)\b/, "is-" + ph);
  }
  function viewLabel() {
    var view = box && box.querySelector(".cozy__view");
    if (!view) return;
    var three = box.dataset.kind === "3d";
    view.textContent = three ? L("Pixel view", "Vue pixel") : L("3D view", "Vue 3D");
    view.setAttribute("aria-label", three ? L("Switch to the pixel art room", "Passer à la pièce en pixel art") : L("Switch to the 3D room", "Passer à la pièce en 3D"));
  }
  // everything with words in it; again if the language flips while the room is open
  function relabel() {
    if (!box) return;
    box.setAttribute("aria-label", L("The cozy room", "Le coin douillet"));
    box.querySelector(".cozy__name").textContent = L("The cozy room", "Le coin douillet");
    box.querySelector(".cozy__leave span").textContent = L("Leave", "Partir");
    box.querySelector(".cozy__keys").setAttribute("aria-label", L("Things in the room", "Les choses dans la pièce"));
    Array.prototype.forEach.call(box.querySelectorAll(".cozy__key"), function (b) { b.textContent = label(b.dataset.id); });
    if (stage) stage.setAttribute("data-loading", L("Fluffing his bed\u2026", "On gonfle son coussin\u2026"));
    document.title = L("The cozy room", "Le coin douillet");
    viewLabel();
    clock();
    count();
  }
  document.addEventListener("langchange", relabel);

  function count() {
    var c = box && box.querySelector(".cozy__count");
    if (c) c.textContent = found.length + " / " + SECRETS.length + L(" found", " trouvées");
    if (box) Array.prototype.forEach.call(box.querySelectorAll(".cozy__key"), function (b) {
      b.classList.toggle("is-found", found.indexOf(b.dataset.id) >= 0);
    });
  }
  function find(id) {
    if (SECRETS.indexOf(id) < 0 || found.indexOf(id) >= 0) return false;
    found.push(id);
    saveFound();
    count();
    if (found.length === SECRETS.length) {
      setTimeout(function () {
        if (!room) return;
        st.dogAwake = true;
        room.fx("party");
        say(L("That's all nine. He's very proud of you. (So am I.)", "Les neuf! Il est très fier de vous. (Moi aussi.)"));
        sfx("success");
        try { localStorage.setItem("gg-cozy-done", "1"); } catch (e) { /* storage blocked */ }
      }, 1600);
    }
    return true;
  }

  // ------------------------------------------------------------ what each thing does
  var PETS = ["He leans into it. Best boy.", "Tail thump, thump, thump.", "He rolls over. That's a belly rub request.", "He'd let you do this for hours.", "Good boy. The best boy."];
  var SLEEPY = ["One eye opens. Tail thump. Back to sleep.", "He sighs, stretches, and keeps dreaming.", "A tiny woof in his sleep. He's chasing something."];
  var TV = ["Off. Quiet again.", "Channel 1: a space shooter on loop. Looks familiar.", "Channel 2: SystemBuddy News, live.", "Channel 3: colour bars. Someone's still setting this up."];
  var PETS_FR = ["Il s’appuie contre votre main. Le meilleur des chiens.", "Sa queue fait boum, boum, boum.", "Il se roule sur le dos. C’est une demande de grattage de bedaine.", "Il vous laisserait faire ça pendant des heures.", "Bon chien. Le meilleur des chiens."];
  var SLEEPY_FR = ["Un œil s’ouvre. Un coup de queue. Il se rendort.", "Il soupire, s’étire et continue de rêver.", "Un petit wouf dans son sommeil. Il court après quelque chose."];
  var TV_FR = ["Éteinte. Le calme revient.", "Chaîne 1" + NB + ": un jeu de tir spatial en boucle. Ça vous dit quelque chose?", "Chaîne 2" + NB + ": SystemBuddy Nouvelles, en direct.", "Chaîne 3" + NB + ": des barres de couleur. Quelqu’un n’a pas fini de l’installer."];
  function pick(en, fr, n) { var l = isFr() ? fr : en; return l[n % l.length]; }

  function act(id) {
    if (!room) return;
    var ph = phase(hour()), first = find(id);
    switch (id) {
      case "dog":
        room.fx("dog");
        sfx("sparkle");
        if (!st.dogAwake && ph === "night") {
          // he wakes up for a moment, then goes back to sleep
          st.dogAwake = true;
          clearTimeout(awakeTimer);
          awakeTimer = setTimeout(function () { if (st && found.length < SECRETS.length) st.dogAwake = false; }, 3500);
          say(pick(SLEEPY, SLEEPY_FR, petN++));
        } else say(pick(PETS, PETS_FR, petN++));
        break;
      case "tv":
        st.tv = (st.tv + 1) % 4;
        sfx(st.tv ? "blip" : "off");
        say(isFr() ? TV_FR[st.tv] : TV[st.tv]);
        break;
      case "lamp":
        st.lamp = !st.lamp;
        sfx(st.lamp ? "on" : "off");
        say(st.lamp ? L("Click. Warm light.", "Clic. Une lumière chaude.")
          : L("Lamp off. ", "Lampe éteinte. ") + (ph === "day" ? L("The sun's doing the work anyway.", "Le soleil fait le travail de toute façon.") : L("Cozier.", "Plus douillet.")));
        break;
      case "candles":
        st.candle = !st.candle;
        if (!st.candle) { room.fx("candles", "out"); sfx("whoosh"); say(L("Fff. Out. A thin curl of smoke.", "Fff. Éteintes. Un mince filet de fumée.")); }
        else { sfx("on"); say(L("You light them again. Much better.", "Vous les rallumez. Beaucoup mieux.")); }
        break;
      case "bookshelf":
        room.fx("bookshelf");
        sfx("pop");
        say(L("Clean Code, a Minecraft modding guide, and a sticky note: “Press ` (backtick) anywhere.”",
          "Clean Code, un guide de modding Minecraft et un post-it" + NB + ": " + QO + "Appuyez sur ` (accent grave) n’importe où." + QC));
        break;
      case "laptop":
        st.laptop = true;
        sfx("blip");
        say(L("The laptop wakes up. Someone left a terminal open.", "Le portable se réveille. Quelqu’un a laissé un terminal ouvert."));
        clearTimeout(laptopTimer);
        laptopTimer = setTimeout(function () {
          if (window.ggTerminal) window.ggTerminal.open();
          laptopTimer = setTimeout(function () { if (st) st.laptop = false; }, 6000);
        }, 700);
        break;
      case "window":
        if (ph === "night" || ph === "dusk") {
          room.fx("window", "star");
          say(ph === "night" ? L("A shooting star. Make a wish.", "Une étoile filante. Faites un vœu.") : L("The first star's out. Then it falls. Make a wish.", "La première étoile apparaît. Puis elle tombe. Faites un vœu."));
        } else { room.fx("window", "bird"); say(L("A bird lands on the sill, looks right at you, and leaves.", "Un oiseau se pose sur le rebord, vous regarde droit dans les yeux, puis repart.")); }
        sfx("sparkle");
        break;
      case "plant":
        room.fx("plant");
        sfx("swish");
        say(L("There's a little tag in the pot: “robots.txt knows a secret.”", "Une petite étiquette dans le pot" + NB + ": " + QO + "robots.txt connaît un secret." + QC));
        break;
      case "mug":
        room.fx("mug");
        sfx("pop");
        say(L("Still warm. Someone was just here.", "Encore chaud. Quelqu’un vient de partir."));
        break;
      case "sofa": say(L("The perfect nap couch. He's not allowed on it. He's on it every day.", "Le divan parfait pour une sieste. Il n’a pas le droit d’y monter. Il y monte tous les jours.")); break;
      case "picture": room.fx("picture"); say(L("Mountains. On the back, in pencil: “GG, 2026.”", "Des montagnes. Au dos, au crayon" + NB + ": " + QO + "GG, 2026" + QC + ".")); break;
      case "rug": say(L("Soft. He still prefers his bed.", "Doux. Il préfère quand même son lit.")); break;
      case "table": say(L("Officially a coffee table. Really a candle table.", "Officiellement une table de salon. En vrai, une table à chandelles.")); break;
    }
    if (first && found.length < SECRETS.length) sfx("aha", { gain: 0.6 });
  }

  // ------------------------------------------------------------ the pixel room
  // The art is 384 x 216 pixels. Lighting is worked out per pixel: a light map
  // (ambient colour plus each lamp, candle and sunbeam) is dithered into a few
  // steps, like old games did, then multiplied over the art.
  var W = 384, H = 216;
  var HOT = [ // smallest first, so the mug wins over the table it sits on
    ["mug", 268, 143, 10, 11], ["candles", 223, 138, 20, 20], ["laptop", 241, 137, 31, 19],
    ["dog", 133, 134, 50, 43], ["tv", 299, 81, 54, 60], ["tv", 293, 130, 70, 62], ["lamp", 153, 71, 27, 80],
    ["window", 45, 37, 36, 90], ["picture", 204, 55, 53, 39], ["plant", 37, 107, 60, 86],
    ["bookshelf", 86, 39, 68, 117], ["table", 213, 149, 68, 36], ["sofa", 174, 105, 117, 54], ["rug", 159, 159, 144, 37]
  ];
  var DOG = { sleep: { x: 136, y: 145 }, awake: { x: 134, y: 137 } };
  var WICK = [[229, 145], [237, 141]];
  var LAMP_AT = [166, 84], TV_SCREEN = [309, 87, 37, 47], LAPTOP_SCREEN = [248, 141, 20, 10], MUG_TOP = [272, 143];
  var LOOK_PX = {
    night: { amb: [0.2, 0.22, 0.38], sky: ["#060a1c", "#1d2850"], beam: [0.22, 0.27, 0.5], stars: 1 },
    dawn: { amb: [0.78, 0.66, 0.66], sky: ["#7084c4", "#ffb48c"], beam: [0.9, 0.6, 0.38], stars: 0.15 },
    day: { amb: [1, 1, 1], sky: ["#5a9fe5", "#cfe8fb"], beam: [0.3, 0.27, 0.2], stars: 0 },
    dusk: { amb: [0.72, 0.56, 0.56], sky: ["#4a4e98", "#ff9c6c"], beam: [0.95, 0.5, 0.3], stars: 0.2 }
  };
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (n) { return (n + 0.5) / 16; });

  function img(src) {
    return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; });
  }

  function pixelRoom(stage, opt) {
    return Promise.all(["room.png", "dog-sleep.png", "dog-awake.png"].map(function (n) { return img(opt.base + n + VER); })).then(function (im) {
      var art = im[0], sleepI = im[1], awakeI = im[2];
      var st = opt.state, quiet = opt.reduced;
      var view = document.createElement("canvas");
      view.width = W; view.height = H;
      view.className = "cozy__px";
      stage.appendChild(view);
      var out = view.getContext("2d");

      // the bare art, to read from
      var baseC = document.createElement("canvas"); baseC.width = W; baseC.height = H;
      var bg = baseC.getContext("2d"); bg.drawImage(art, 0, 0);
      var basePx = bg.getImageData(0, 0, W, H).data;
      // the sky pixels in the window glass
      var skyMask = [];
      for (var y = 37; y < 128; y++) for (var x = 45; x < 82; x++) {
        var k = (y * W + x) * 4, r = basePx[k], g = basePx[k + 1], b = basePx[k + 2];
        if (b > 150 && b > r + 25 && b > g + 5) skyMask.push(x, y);
      }
      // the lamp shade pixels (pale), so the shade can glow when it's on
      var shade = [];
      for (y = 72; y < 92; y++) for (x = 154; x < 180; x++) {
        k = (y * W + x) * 4;
        if (basePx[k] > 200 && basePx[k + 1] > 185 && basePx[k + 3] > 0) shade.push(x, y);
      }

      var scene = document.createElement("canvas"); scene.width = W; scene.height = H;
      var sg = scene.getContext("2d", { willReadFrequently: true });
      var lightC = document.createElement("canvas"); lightC.width = W; lightC.height = H;
      var lg = lightC.getContext("2d", { willReadFrequently: true });
      var frame = out.createImageData(W, H);

      var fx = [], shake = null, hop = 0, starA = null, zClock = 0, t0 = performance.now(), raf = 0, hovered = null;
      var look = LOOK_PX[phase(opt.hour())];

      function fit() {
        var sw = stage.clientWidth, sh = stage.clientHeight;
        var s = Math.min((sw * 0.96) / W, (sh * 0.78) / H);
        var tall = sh > sw * 1.2;
        // on a tall phone screen the room gets bigger than the screen; swipe across it
        if (tall) s = Math.min((sh * 0.5) / H, (sw * 2.2) / W);
        if (s >= 2) s = Math.floor(s); // whole steps keep every pixel the same size
        view.style.width = Math.round(W * s) + "px";
        view.style.height = Math.round(H * s) + "px";
        stage.classList.toggle("is-wide", tall && W * s > sw);
        if (tall) stage.scrollLeft = (W * s - sw) * 0.45;
      }
      fit();

      function px(g, x, y, c, a) { g.globalAlpha = a == null ? 1 : a; g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
      function glyph(g, rows, x, y, c, a) {
        for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) if (rows[j][i] === "#") px(g, x + i, y + j, c, a);
      }
      var HEART = ["#.#", "###", ".#."], Z = ["###", "..#", ".#.", "###"];

      function drawTV(g, ch, t) {
        var x = TV_SCREEN[0], y = TV_SCREEN[1], w = TV_SCREEN[2], h = TV_SCREEN[3];
        g.globalAlpha = 1;
        if (ch === 1) {
          g.fillStyle = "#05060f"; g.fillRect(x, y, w, h);
          for (var i = 0; i < 18; i++) { var sx = x + ((i * 37 - t * (8 + i % 3 * 6)) % w + w) % w; px(g, sx, y + (i * 13) % h, i % 4 ? "#ffffff" : "#9fc6ff"); }
          var sy = Math.round(y + h / 2 + Math.sin(t * 1.7) * h * 0.25);
          g.fillStyle = "#dfe8ff"; g.fillRect(x + 6, sy - 1, 5, 2); g.fillRect(x + 8, sy - 3, 2, 6);
          g.fillStyle = "#ff9d2e"; g.fillRect(x + 4, sy - 1, 2, 2);
          if ((t * 2) % 1 < 0.3) { g.fillStyle = "#ffe14f"; g.fillRect(x + 12, sy, w - 12, 1); }
          var ax = x + w - ((t * 10) % (w + 6)); g.fillStyle = "#8a7b6b"; g.fillRect(ax, y + 9, 4, 4); g.fillRect(ax + 9, y + 30, 3, 3);
        } else if (ch === 2) {
          g.fillStyle = "#14223f"; g.fillRect(x, y, w, h);
          g.fillStyle = "#e23d3d"; g.fillRect(x, y, w, 6);
          g.fillStyle = "#ffffff"; g.fillRect(x + 2, y + 2, 9, 2);
          g.fillStyle = "#111"; g.fillRect(x + 14, y + 16, 9, 9); g.fillRect(x + 12, y + 15, 3, 6); g.fillRect(x + 22, y + 15, 3, 6);
          g.fillStyle = "#fff"; g.fillRect(x + 17, y + 23, 3, 2);
          g.fillStyle = "#2a2f45"; g.fillRect(x + 8, y + 26, w - 16, 8);
          g.fillStyle = "#e9e9e9"; g.fillRect(x, y + h - 7, w, 7);
          g.fillStyle = "#14223f";
          for (i = 0; i < 12; i++) { var tx = x + ((i * 6 - t * 14) % (w + 6) + w + 6) % (w + 6) - 3; if (tx > x && tx < x + w - 3) g.fillRect(tx, y + h - 5, 3 + (i % 3), 2); }
        } else if (ch === 3) {
          var bars = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];
          for (i = 0; i < 7; i++) { g.fillStyle = bars[i]; g.fillRect(x + Math.floor(i * w / 7), y, Math.ceil(w / 7), Math.round(h * 0.72)); }
          g.fillStyle = "#101010"; g.fillRect(x, y + Math.round(h * 0.72), w, h - Math.round(h * 0.72));
          g.fillStyle = "#fff"; g.fillRect(x + 8, y + h - 7, w - 16, 2);
        }
        g.globalAlpha = 0.25; g.fillStyle = "#000";
        for (var ly = y; ly < y + h; ly += 2) g.fillRect(x, ly, w, 1);
        g.globalAlpha = 1;
      }

      function drawSky(g, t) {
        // the sky in the window follows the clock: a gradient, then stars or clouds
        var top = look.sky[0], bot = look.sky[1];
        var gr = g.createLinearGradient(0, 37, 0, 127);
        gr.addColorStop(0, top); gr.addColorStop(1, bot);
        g.globalAlpha = 1; g.fillStyle = gr;
        for (var i = 0; i < skyMask.length; i += 2) g.fillRect(skyMask[i], skyMask[i + 1], 1, 1);
        if (look.stars > 0) {
          for (i = 0; i < 26; i++) {
            var sx = 47 + (i * 53) % 32, sy = 40 + (i * 29) % 70;
            if (!onSky(sx, sy)) continue;
            px(g, sx, sy, "#ffffff", look.stars * (0.5 + 0.5 * Math.sin(t * (1 + i % 3) + i)));
          }
          if (onSky(66, 52)) { g.globalAlpha = look.stars; g.fillStyle = "#f4f1e0"; g.fillRect(64, 50, 4, 4); g.fillStyle = top; g.fillRect(66, 49, 3, 3); }
        }
        if (starA) {
          var p = starA.p;
          if (starA.kind === "star") {
            var x0 = 78 - p * 34, y0 = 44 + p * 30;
            for (var k = 0; k < 6; k++) if (onSky(x0 + k, y0 - k * 0.5)) px(g, x0 + k, y0 - k * 0.5, "#ffffff", 1 - k / 6);
          } else {
            var bx = 44 + p * 40, by = 70 - Math.sin(p * Math.PI) * 14, f = Math.sin(t * 16) > 0 ? 1 : 0;
            glyph(g, f ? ["#.#", ".#."] : ["...", "###"], bx, by, "#2b2b38", 1);
          }
        }
        g.globalAlpha = 1;
      }
      var skySet = {};
      for (var q = 0; q < skyMask.length; q += 2) skySet[skyMask[q] + "," + skyMask[q + 1]] = 1;
      function onSky(x, y) { return !!skySet[Math.round(x) + "," + Math.round(y)]; }

      function puff(kind, x, y, o) { fx.push({ kind: kind, x: x, y: y, t: 0, life: o.life, vx: o.vx || 0, vy: o.vy || -8, seed: Math.random() * 6 }); }

      function lightMap(t, fl) {
        // 128 means "as drawn"; above brightens, below darkens
        var a = look.amb;
        lg.globalCompositeOperation = "source-over";
        lg.globalAlpha = 1;
        lg.fillStyle = "rgb(" + Math.round(a[0] * 128) + "," + Math.round(a[1] * 128) + "," + Math.round(a[2] * 128) + ")";
        lg.fillRect(0, 0, W, H);
        lg.globalCompositeOperation = "lighter";
        function glow(x, y, r, c, k) {
          var g = lg.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, "rgba(" + c + "," + k + ")");
          g.addColorStop(0.45, "rgba(" + c + "," + k * 0.45 + ")");
          g.addColorStop(1, "rgba(" + c + ",0)");
          lg.fillStyle = g; lg.fillRect(x - r, y - r, r * 2, r * 2);
        }
        // the beam from the window onto the floor (sun, gold, or moonlight)
        var b = look.beam;
        lg.save();
        lg.beginPath(); lg.moveTo(80, 48); lg.lineTo(80, 124); lg.lineTo(205, 200); lg.lineTo(150, 205); lg.lineTo(84, 160); lg.closePath();
        var gb = lg.createLinearGradient(80, 80, 190, 200);
        gb.addColorStop(0, "rgba(" + Math.round(b[0] * 128) + "," + Math.round(b[1] * 128) + "," + Math.round(b[2] * 128) + ",0.9)");
        gb.addColorStop(1, "rgba(" + Math.round(b[0] * 128) + "," + Math.round(b[1] * 128) + "," + Math.round(b[2] * 128) + ",0)");
        lg.fillStyle = gb; lg.fill();
        lg.restore();
        glow(64, 86, 60, Math.round(b[0] * 128) + "," + Math.round(b[1] * 128) + "," + Math.round(b[2] * 128), 0.5);
        if (st.candle) glow(233, 142, 74 + fl * 10, "150,92,48", 0.95 * fl);
        var lk = lampK;
        if (lk > 0.01) { var dim = look.amb[0] > 0.9 ? 0.45 : 1; glow(LAMP_AT[0], LAMP_AT[1] + 4, 110, "120,100,72", lk * dim); glow(LAMP_AT[0], LAMP_AT[1] - 10, 36, "110,100,84", lk * 0.6 * dim); }
        if (st.tv) {
          var c = st.tv === 3 ? "110,110,130" : "70,90,140";
          glow(327, 112, 70, c, 0.75 * (0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 3.1)));
        }
        if (laptopK > 0.01) glow(257, 146, 26, "70,100,140", laptopK);
        lg.globalCompositeOperation = "source-over";
      }

      var lampK = st.lamp ? 1 : 0, laptopK = 0;

      function render(now) {
        raf = requestAnimationFrame(render);
        var t = (now - t0) / 1000, dt = Math.min(0.05, (now - (render.last || now)) / 1000);
        render.last = now;

        lampK += ((st.lamp ? 1 : 0) - lampK) * Math.min(1, dt * 6);
        laptopK += ((st.laptop ? 0.9 : 0) - laptopK) * Math.min(1, dt * 5);
        var fl = quiet ? 0.9 : 0.82 + 0.08 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 13.7 + 1.3) + 0.04 * Math.sin(t * 23.1 + 0.4) - (Math.sin(t * 0.7) > 0.96 ? 0.18 : 0);

        // 1. the room as drawn, with the dog and anything that moves
        sg.globalAlpha = 1;
        sg.clearRect(0, 0, W, H);
        sg.drawImage(baseC, 0, 0);
        if (shake) {
          shake.t += dt;
          var k = shake.t / shake.dur, dx = k < 1 ? (Math.floor(shake.t * 20) % 2 ? 1 : -1) : 0;
          if (k >= 1) shake = null;
          else { sg.clearRect(shake.r[0], shake.r[1], shake.r[2], shake.r[3]); sg.drawImage(baseC, shake.r[0], shake.r[1], shake.r[2], shake.r[3], shake.r[0] + dx, shake.r[1], shake.r[2], shake.r[3]); }
        }
        var awake = st.dogAwake || hop > 0, sp = awake ? awakeI : sleepI, at = awake ? DOG.awake : DOG.sleep;
        var lift = 0;
        if (hop > 0) { hop = Math.max(0, hop - dt); lift = Math.round(Math.abs(Math.sin((1 - hop / 2.4) * Math.PI * 4)) * 6); }
        sg.drawImage(sp, at.x, at.y - lift);
        if (!quiet && !lift) {
          // breathing: the top of him rises a pixel and settles
          var breathe = awake ? Math.sin(t * 9) > 0.3 : Math.sin(t * 1.6) > 0;
          if (breathe) { var top = Math.round(sp.height * (awake ? 0.42 : 0.55)); sg.drawImage(sp, 0, 0, sp.width, top, at.x, at.y - 1, sp.width, top); }
        }
        // Zs while he sleeps
        if (!awake && !quiet) {
          zClock -= dt;
          if (zClock <= 0) { zClock = 2.2; puff("z", DOG.sleep.x + 30, DOG.sleep.y - 4, { life: 2.6, vx: 3, vy: -6 }); }
        }

        // 2. light it: multiply by the dithered light map
        lightMap(t, fl);
        var L = lg.getImageData(0, 0, W, H).data, S = sg.getImageData(0, 0, W, H).data, O = frame.data;
        var STEPS = 8;
        for (var y = 0, i = 0; y < H; y++) {
          for (var x = 0; x < W; x++, i += 4) {
            var bay = BAYER[((y & 3) << 2) | (x & 3)];
            O[i] = Math.min(255, S[i] * (Math.floor(L[i] / 128 * STEPS + bay) / STEPS));
            O[i + 1] = Math.min(255, S[i + 1] * (Math.floor(L[i + 1] / 128 * STEPS + bay) / STEPS));
            O[i + 2] = Math.min(255, S[i + 2] * (Math.floor(L[i + 2] / 128 * STEPS + bay) / STEPS));
            O[i + 3] = S[i + 3];
          }
        }
        out.putImageData(frame, 0, 0);

        // 3. things that give off their own light go on top, unlit
        if (starA) { starA.p += dt / starA.dur; if (starA.p >= 1) starA = null; }
        drawSky(out, t);
        if (st.tv) drawTV(out, st.tv, t);
        if (st.candle) {
          WICK.forEach(function (w, n) {
            var f = quiet ? 1 : Math.sin(t * (11 + n * 2.3) + n) > -0.2 ? 1 : 0;
            px(out, w[0], w[1] - 1, "#fff6c8");
            px(out, w[0], w[1] - 2, "#ffcf5a");
            if (f) px(out, w[0], w[1] - 3, "#ff9a30", 0.9);
            px(out, w[0] + (Math.sin(t * 9 + n) > 0.6 ? 1 : -1), w[1] - 2, "#ff9a30", 0.5);
          });
        }
        if (lampK > 0.02) {
          out.globalAlpha = 0.5 * lampK; out.fillStyle = "#fff1cc";
          for (var s = 0; s < shade.length; s += 2) out.fillRect(shade[s], shade[s + 1], 1, 1);
        }
        if (laptopK > 0.02) { out.globalAlpha = laptopK; out.fillStyle = "#8fc4ff"; out.fillRect(LAPTOP_SCREEN[0], LAPTOP_SCREEN[1], LAPTOP_SCREEN[2], LAPTOP_SCREEN[3]); out.fillStyle = "#e9f4ff"; out.fillRect(LAPTOP_SCREEN[0] + 2, LAPTOP_SCREEN[1] + 2, 8, 1); out.fillRect(LAPTOP_SCREEN[0] + 2, LAPTOP_SCREEN[1] + 4, 12, 1); }
        out.globalAlpha = 1;

        // little rising things
        for (var n = fx.length - 1; n >= 0; n--) {
          var e = fx[n];
          e.t += dt;
          var kk = e.t / e.life;
          if (kk >= 1) { fx.splice(n, 1); continue; }
          var ex = e.x + e.vx * e.t + Math.sin(e.t * 4 + e.seed) * 1.2, ey = e.y + e.vy * e.t, a = Math.min(1, kk * 5) * (1 - kk * kk);
          if (e.kind === "heart") glyph(out, HEART, ex, ey, "#ff5d7a", a);
          else if (e.kind === "z") glyph(out, Z, ex, ey, "#cfd8ff", a * 0.9);
          else px(out, ex, ey, e.kind === "smoke" ? "#a7a7b0" : "#ffffff", a * 0.7);
        }
        out.globalAlpha = 1;

        // the thing under the pointer gets a thin outline
        if (hovered) {
          var hr = HOT.filter(function (h) { return h[0] === hovered; })[0];
          if (hr) { out.globalAlpha = 0.55; out.strokeStyle = "#fff4d6"; out.lineWidth = 1; out.strokeRect(hr[1] + 0.5, hr[2] + 0.5, hr[3] - 1, hr[4] - 1); out.globalAlpha = 1; }
        }
      }
      raf = requestAnimationFrame(render);
      var onVis = function () {
        if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
        else if (!raf) { render.last = 0; raf = requestAnimationFrame(render); }
      };
      document.addEventListener("visibilitychange", onVis);

      function toArt(cx, cy) {
        var r = view.getBoundingClientRect();
        return [(cx - r.left) / r.width * W, (cy - r.top) / r.height * H];
      }

      return {
        kind: "pixel",
        pick: function (cx, cy) {
          var p = toArt(cx, cy);
          for (var i = 0; i < HOT.length; i++) {
            var h = HOT[i];
            if (p[0] >= h[1] && p[0] < h[1] + h[3] && p[1] >= h[2] && p[1] < h[2] + h[4]) return h[0];
          }
          return null;
        },
        hover: function (id) { hovered = id; },
        rect: function (id) {
          var h = HOT.filter(function (x) { return x[0] === id; })[0];
          if (!h) return null;
          var r = view.getBoundingClientRect(), sx = r.width / W, sy = r.height / H;
          return { left: r.left + h[1] * sx, top: r.top + h[2] * sy, width: h[3] * sx, height: h[4] * sy };
        },
        resize: fit,
        look: function () { look = LOOK_PX[phase(opt.hour())]; },
        fx: function (id, what) {
          if (id === "dog") { var at = st.dogAwake ? DOG.awake : DOG.sleep; for (var i = 0; i < 4; i++) puff("heart", at.x + 16 + i * 5, at.y + 2, { life: 1.4 + i * 0.15, vx: (i - 1.5) * 2, vy: -12 }); }
          else if (id === "candles" && what === "out") WICK.forEach(function (w) { for (var j = 0; j < 6; j++) puff("smoke", w[0], w[1] - 2 - j, { life: 2 + j * 0.3, vx: 1, vy: -5 - j }); });
          else if (id === "mug") for (var j = 0; j < 7; j++) puff("steam", MUG_TOP[0] + (j % 3) - 1, MUG_TOP[1] - j, { life: 1.8 + j * 0.2, vy: -5 - j * 0.6 });
          else if (id === "window") starA = { kind: what === "bird" ? "bird" : "star", p: 0, dur: what === "bird" ? 2.2 : 0.9 };
          else if (id === "plant") shake = { r: [37, 107, 60, 86], t: 0, dur: 0.8 };
          else if (id === "bookshelf") shake = { r: [86, 39, 68, 117], t: 0, dur: 0.3 };
          else if (id === "picture") shake = { r: [204, 55, 53, 39], t: 0, dur: 0.6 };
          else if (id === "party") hop = 2.4;
        },
        destroy: function () {
          cancelAnimationFrame(raf);
          document.removeEventListener("visibilitychange", onVis);
          view.remove();
        }
      };
    });
  }

  window.ggCozy = { open: open, close: close, isOpen: function () { return !!box; } };
})();
