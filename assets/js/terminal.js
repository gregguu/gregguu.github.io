/*
 * The SystemBuddy terminal: press the backtick key (`) on any page and a
 * made-up terminal drops down from the top. It's just for fun: a handful of
 * commands that answer with jokes and bits about Gregory, a ticket desk that
 * sorts your complaint on the spot, and a way to the contact page for anyone
 * who types sudo hire-gregory.
 *
 * ` or Esc closes it. Up and down go through what you've typed, Tab finishes
 * a command. Other scripts can open it with ggTerminal.open() (the laptop in
 * the cozy room does). On a phone, hold the >_ button in the footer.
 *
 * It answers in French in bonjour mode (lang.js), and "bonjour" / "hello"
 * here switch the whole site, which is the way to do it on a phone.
 *
 * SystemBuddy guards it, and anyone who plays hacker sets off a trap:
 *   cat flag.txt        a honeypot: an alert pops up and access is cut for a moment
 *   cat .env            a canary token: the "admin token" is revoked on the spot
 *   su, ssh, sudo su    brute-force protection: three tries, then a lockout
 *   nmap                intrusion prevention: the scan slows to a crawl, then it's blocked
 *   wget, curl, ./x     malware scanning: the file goes straight to quarantine
 * The second challenge: secrets/ belongs to root. ping runs as root and hands
 * its host straight to the shell (man ping admits it), so a command injection
 * like  ping x; ls secrets  reads it. The first time, SystemBuddy gives up and
 * opens secrets/ for good: one file per secret on the site, and a second flag.
 *
 * Each one logs an incident and ends by letting slip a hint about one of the
 * site's secrets. The second time, SystemBuddy just warns and repeats the hint.
 * SystemBuddy himself (buddy.js) pops up at the terminal's corner for each
 * one, with a face and a word for every step: alarmed, busy, pleased, then
 * caught out when the hint slips.
 */
(function () {
  "use strict";

  var data = { skills: [], projects: [], links: {} };
  try { data = JSON.parse(document.getElementById("gg-term-data").textContent); } catch (e) { /* defaults */ }
  (data.projects || []).forEach(function (p) { p.slug = (p.url.match(/([^/]+)\/?$/) || ["", p.title])[1]; }); // guilds, falpybird...

  var el = null, out = null, input = null, open = false, hist = [], hi = 0, lastFocus = null;
  var busy = false, queue = []; // while one command is still printing, the next ones wait
  var gen = 0; // goes up each time the terminal closes, so anything still printing stops for good
  var PROMPT = "guest@systembuddy:~$";

  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }
  function flagged() { try { return !!localStorage.getItem("gg-flag"); } catch (e) { return false; } }
  function opened() { try { return !!localStorage.getItem("gg-secrets"); } catch (e) { return false; } } // secrets/ unlocked
  function go(href) { close(); if (window.ggPages) window.ggPages.go(href); else location.href = href; }

  // ---------- output ----------
  function line(text, cls) {
    var p = document.createElement("p");
    p.className = "term__line" + (cls ? " term__line--" + cls : "");
    if (cls === "sb" || cls === "alert") { // SystemBuddy speaking: its name as a badge, then the words
      var tag = document.createElement("span");
      tag.className = "term__sb";
      tag.textContent = "SystemBuddy";
      p.appendChild(tag);
      p.appendChild(document.createTextNode(" " + text));
    } else p.textContent = text;
    out.appendChild(p);
    out.scrollTop = out.scrollHeight;
    return p;
  }
  function lines(list, cls) { list.forEach(function (t) { line(t, cls); }); }
  // print a few lines one after another, like something is happening.
  // Each item is [text, style, do-this-too, wait-after]; text can be null.
  function slowly(list, gap, then) {
    var i = 0, my = gen;
    busy = true;
    (function next() {
      if (my !== gen) return; // closed halfway: this one's over
      if (i >= list.length) { busy = false; if (then) then(); while (!busy && queue.length) run(queue.shift()); return; }
      var item = list[i++];
      if (item[0] != null) line(item[0], item[1]);
      if (item[2]) item[2]();
      setTimeout(next, item[3] != null ? item[3] : gap);
    })();
  }

  // ---------- commands ----------
  // L("English", "Français"): the words follow bonjour mode (lang.js)
  function L(en, fr) { return window.ggLang ? window.ggLang.t(en, fr) : en; }
  function isFr() { return !!(window.ggLang && window.ggLang.fr()); }
  var NB = " "; // French puts a non-breaking space before a colon

  var CMDS = {
    help: function () {
      lines(!isFr() ? [
        "Commands:",
        "  whoami        who you are",
        "  about         who Gregory is",
        "  ls            what's here",
        "  cat <file>    read a file (try about.txt, skills.txt, flag.txt)",
        "  projects      list the projects (open <name> to go to one)",
        "  neofetch      system info",
        "  ticket <msg>  file a ticket with SystemBuddy",
        "  ping <host>   is it up?",
        "  theme         switch day and night",
        "  bonjour       en français, s'il vous plaît",
        "  man <cmd>     read a command's manual",
        "  history, date, echo, clear, exit",
        "  sudo hire-gregory"
      ] : [
        "Commandes" + NB + ":",
        "  whoami        qui vous êtes",
        "  about         qui est Gregory",
        "  ls            ce qu’il y a ici",
        "  cat <fichier> lire un fichier (essayez about.txt, skills.txt, flag.txt)",
        "  projets       la liste des projets (ouvrir <nom> pour en voir un)",
        "  neofetch      infos système",
        "  billet <msg>  ouvrir un billet chez SystemBuddy",
        "  ping <hôte>   est-ce que ça répond?",
        "  theme         passer du jour à la nuit",
        "  hello         back to English",
        "  man <cmd>     lire le manuel d’une commande",
        "  history, date, echo, effacer, quitter",
        "  sudo hire-gregory"
      ]);
    },
    whoami: function () {
      if (flagged() && opened()) return line(L("root (both flags captured. SystemBuddy is impressed.)", "root (les deux drapeaux capturés. SystemBuddy est impressionné.)"));
      if (opened()) return line(L("guest (but ping does whatever you tell it)", "invité (mais ping fait tout ce que vous lui dites)"));
      line(flagged() ? L("root (you captured the flag. respect.)", "root (vous avez capturé le drapeau. respect.)")
        : incident() || caught() ? L("guest (on SystemBuddy's watch list)", "invité (sur la liste de surveillance de SystemBuddy)") : L("guest", "invité"));
    },
    about: function () { CMDS.cat(["about.txt"]); },
    ls: function (args) {
      if (args[0] === "projects" || args[0] === "projects/") return CMDS.projects();
      if (args[0] === "quarantine" || args[0] === "quarantine/") return line(caught("malware") ? L("ls: cannot open directory 'quarantine/': Permission denied (quarantined by SystemBuddy)", "ls" + NB + ": impossible d’ouvrir le dossier 'quarantine/'" + NB + ": permission refusée (mis en quarantaine par SystemBuddy)") : L("ls: cannot access 'quarantine/': No such file or directory", "ls" + NB + ": impossible d’accéder à 'quarantine/'" + NB + ": aucun fichier ou dossier de ce nom"), "err");
      if (/^secrets\/?$/.test(args[0] || "")) return opened() ? lsSecrets() : denySecrets("ls");
      var all = args.some(function (a) { return /^-\w*a/.test(a); }); // ls -a, -la, -al...
      line((all ? ".  ..  .env  " : "") + "about.txt  flag.txt  projects/  " + (caught("malware") ? "quarantine/  " : "") + "secrets/  skills.txt");
    },
    cat: function (args) {
      var f = (args[0] || "").replace(/^(\.|~)\//, "");
      if (!f) return line(L("cat: missing file name", "cat" + NB + ": il manque le nom du fichier"), "err");
      if (f === "about.txt") return lines(!isFr() ? [
        "Gregory Guzman. Computer Science student at John Abbott College.",
        "Started coding over ten years ago, making plugins for his own Minecraft servers.",
        "Makes games, writes server plugins, and runs SystemBuddy: help desk, IT,",
        "operations and HR in one platform, in English or French."
      ] : [
        "Gregory Guzman. Étudiant en informatique au Collège John-Abbott.",
        "A commencé à coder il y a plus de dix ans, en créant des plugins pour ses propres serveurs Minecraft.",
        "Crée des jeux, écrit des plugins de serveur et dirige SystemBuddy" + NB + ": centre d’assistance, TI,",
        "opérations et RH sur une seule plateforme, en anglais ou en français."
      ]);
      if (f === "skills.txt") {
        if (!data.skills.length) return line(L("(empty)", "(vide)"));
        var fr = isFr();
        return data.skills.forEach(function (g) {
          line((fr && g.group_fr ? g.group_fr + NB : g.group) + ": " + (fr && g.items_fr ? g.items_fr : g.items).join(", "));
        });
      }
      if (f === "flag.txt") return honeypot();
      if (f === ".env") return canary();
      if (/^quarantine\//.test(f)) return line(L("cat: " + f + ": Permission denied (quarantined by SystemBuddy)", "cat" + NB + ": " + f + NB + ": permission refusée (mis en quarantaine par SystemBuddy)"), "err");
      if (/^secrets\//.test(f)) return opened() ? catSecret(f) : denySecrets("cat", f);
      line(L("cat: " + f + ": No such file or directory", "cat" + NB + ": " + f + NB + ": aucun fichier ou dossier de ce nom"), "err");
    },
    projects: function () {
      if (!data.projects.length) return line(L("(no projects found)", "(aucun projet trouvé)"));
      var fr = isFr();
      data.projects.forEach(function (p) { line("  " + p.slug.padEnd(24) + (fr && p.title_fr ? p.title_fr : p.title)); });
      line(L("Type open <name> to go to one.", "Tapez ouvrir <nom> pour en voir un."), "dim");
    },
    open: function (args) {
      var q = (args.join(" ") || "").toLowerCase();
      if (!q) return line(L("open: which one? Try projects.", "ouvrir" + NB + ": lequel? Essayez projets."), "err");
      var hit = data.projects.filter(function (p) {
        return p.slug.toLowerCase().indexOf(q) === 0 || p.title.toLowerCase().indexOf(q) >= 0 || (p.title_fr || "").toLowerCase().indexOf(q) >= 0;
      })[0];
      if (!hit) return line(L("open: no project called '" + q + "'", "ouvrir" + NB + ": aucun projet nommé '" + q + "'"), "err");
      line(L("Opening " + hit.title + "...", "Ouverture de " + (hit.title_fr || hit.title) + "..."));
      setTimeout(function () { go(hit.url); }, 450);
    },
    cd: function (args) {
      if (!args[0] || args[0] === "~" || args[0] === "/") return;
      if (/^projects\/?$/.test(args[0])) return CMDS.projects();
      CMDS.open([args[0].replace(/^projects\//, "")]);
    },
    neofetch: function () {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      var gfx = window.ggArt && window.ggArt.detailed && window.ggArt.detailed() ? L("detailed", "détaillés") : L("simple", "simples");
      var logo = ["  ######   ###### ", " ##       ##      ", " ##  ###  ##  ### ", " ##   ##  ##   ## ", "  ######   ###### "];
      var info = ["guest@systembuddy", "-----------------", "OS: SystemBuddy OS 26.12", L("Host", "Hôte") + ": gregguu.github.io", L("Uptime: 10+ years of coding", "Disponibilité: plus de 10 ans de code"),
        "Shell: sb-sh 1.0", L("Languages", "Langages") + ": Java, C#, JavaScript, Python, SQL", L("Theme: ", "Thème: ") + (dark ? L("night", "nuit") : L("day", "jour")) + L("   Graphics: ", "   Graphismes: ") + gfx,
        L("Language: English", "Langue: français")];
      for (var i = 0; i < Math.max(logo.length, info.length); i++) line((logo[i] || "                  ") + "  " + (info[i] || ""), i < logo.length ? "logo" : null);
    },
    ticket: function (args) {
      var msg = args.join(" ").trim();
      if (!msg) return line(L("ticket: describe the problem, e.g. ticket my printer is on fire", "billet" + NB + ": décrivez le problème, par exemple billet mon imprimante est en feu"), "err");
      var low = msg.toLowerCase(), id = "SB-" + (4000 + Math.floor(Math.random() * 6000));
      // the keywords understand both languages
      var urgent = /down|outage|fire|hack|breach|virus|urgent|asap|broken|crash|panne|feu|piratage|brisé|plant/.test(low);
      var high = /slow|error|bug|fail|can't|cannot|lent|erreur|échec|impossible|marche pas/.test(low);
      var pri = urgent ? L("P1 (urgent)", "P1 (urgent)") : high ? L("P2 (high)", "P2 (élevée)") : L("P3 (normal)", "P3 (normale)");
      var team = /printer|laptop|wifi|password|login|vpn|computer|mouse|keyboard|imprimante|portable|mot de passe|connexion|ordinateur|souris|clavier/.test(low) ? L("IT", "TI")
        : /pay|vacation|hire|onboard|leave|benefit|paie|vacances|embauche|congé|avantage/.test(low) ? L("HR", "RH")
        : /backup|server|deploy|disk|database|sauvegarde|serveur|déploie|disque|base de données/.test(low) ? L("Operations", "Opérations")
        : /hack|virus|phish|breach|password|piratage|hameçon|mot de passe/.test(low) ? L("Security", "Sécurité") : L("Service desk", "Centre de services");
      if (/printer|imprimante/.test(low)) pri = L("P4 (it's always the printer)", "P4 (c’est toujours l’imprimante)");
      slowly([
        [L("Creating ticket " + id + "...", "Création du billet " + id + "..."), "dim"],
        [L("Checking for duplicates... none found.", "Recherche de doublons... aucun trouvé."), "dim"],
        [L("Priority: ", "Priorité" + NB + ": ") + pri],
        [L("Routed to: ", "Envoyé à" + NB + ": ") + team],
        [L("Ticket " + id + " is open. SystemBuddy is on it.", "Le billet " + id + " est ouvert. SystemBuddy s’en occupe."), "ok"]
      ], 260);
    },
    ping: function (args) {
      var host = args[0] || "systembuddy.net";
      var list = [["PING " + host + ": 56 data bytes", "dim"]];
      for (var i = 0; i < 4; i++) list.push(["64 bytes from " + host + ": icmp_seq=" + i + " time=" + (8 + Math.random() * 14).toFixed(1) + " ms"]);
      list.push(["--- " + host + " ping statistics: 4 sent, 4 received, 0% loss ---", "ok"]);
      slowly(list, 300);
    },
    theme: function () {
      var b = document.querySelector("button.theme-toggle");
      if (!b) return line(L("theme: no switch here", "theme" + NB + ": pas d’interrupteur ici"), "err");
      line(L("Switching the lights...", "On change l’éclairage..."));
      close();
      setTimeout(function () { b.click(); }, 120);
    },
    date: function () { line(isFr() ? new Date().toLocaleString("fr-CA", { dateStyle: "full", timeStyle: "medium" }) : new Date().toString()); },
    echo: function (args) { line(args.join(" ")); },
    history: function () { hist.forEach(function (h, i) { line("  " + (i + 1) + "  " + h); }); },
    clear: function () { out.textContent = ""; },
    exit: function () { close(); },
    sudo: function (args) {
      var what = args.join(" ").toLowerCase().replace(/\s+/g, "-");
      if (what === "hire-gregory" || what === "hire-greg" || what === "hire" || what === "embaucher-gregory") {
        slowly([
          [L("[sudo] password for guest: ********", "[sudo] mot de passe de invité" + NB + ": ********"), "dim"],
          [L("Checking credentials... granted.", "Vérification des accès... autorisé."), "dim"],
          [L("Excellent choice. Opening the contact page...", "Excellent choix. Ouverture de la page de contact..."), "ok"]
        ], 420, function () { setTimeout(function () { go(data.contact || "/contact/"); }, 500); });
        return;
      }
      if (/^(su|-i|-s|bash|sh|su-root|-u-root.*)$/.test(what)) return bruteForce("root");
      if (/^rm-+rf/.test(what)) { line(L("Nice try.", "Bel essai."), "err"); return line(L("Everything's already back where it was.", "Tout est déjà remis en place."), "sb"); }
      var rid = newId();
      slowly([
        [L("guest is not in the sudoers file. This incident will be reported.", "invité ne figure pas dans le fichier sudoers. Cet incident sera signalé."), "err", null, 500],
        [L("Reported. Incident " + rid + " opened (P3, Security).", "Signalé. Incident " + rid + " ouvert (P3, Sécurité)."), "sb", function () { sfx("ping"); }, 300],
        [L("(Except: sudo hire-gregory. That one always works.)", "(Sauf" + NB + ": sudo hire-gregory. Celle-là marche toujours.)"), "dim"]
      ], 300);
    },
    rm: function (args) {
      if (args.join(" ").indexOf("-rf") >= 0) { line(L("rm: permission denied", "rm" + NB + ": permission refusée"), "err"); return line(L("Nice try. I'm watching.", "Bel essai. Je vous surveille."), "sb"); }
      line(L("rm: permission denied", "rm" + NB + ": permission refusée"), "err");
    },
    // bonjour and hello switch the whole site's language (lang.js); on a phone this is the way in
    bonjour: function () {
      if (!window.ggLang) return line("Bonjour!");
      if (window.ggLang.fr()) return line("Bonjour! On parle déjà français. (Tapez hello pour l’anglais.)");
      window.ggLang.set("fr");
      lines(["Bonjour! Le site est maintenant en français.", "Tapez aide pour voir les commandes, ou hello pour revenir à l’anglais."], "ok");
    },
    hello: function () {
      if (window.ggLang && window.ggLang.fr()) {
        window.ggLang.set("en");
        return lines(["Hello! The site's back in English.", "Type help to see what I can do."], "ok");
      }
      line("Hi! Type help to see what I can do.");
    },
    coffee: function () { slowly([[L("Brewing...", "Infusion..."), "dim"], [L("Brewing...", "Infusion..."), "dim"], [L("Coffee ready. Back to coding.", "Café prêt. On retourne coder."), "ok"]], 500); },
    wizard: function () { line(L("He's on the home page. Fly into him, if you can catch him.", "Il est sur la page d’accueil. Foncez sur lui, si vous arrivez à l’attraper.")); },
    dog: function () {
      line(L("Woof. He shows up when he wants to. Be quick.", "Wouf. Il arrive quand ça lui chante. Soyez rapide."));
      if (window.ggDog) setTimeout(function () { close(); window.ggDog.come(); }, 900);
    },
    su: function (args) { bruteForce(args[0] && args[0] !== "-" ? args[0] : "root"); },
    ssh: function (args) {
      var to = (args.filter(function (a) { return a.charAt(0) !== "-"; })[0] || "root@systembuddy.net");
      bruteForce(to.indexOf("@") > 0 ? to.split("@")[0] : "root", to.indexOf("@") > 0 ? to.split("@")[1] : to);
    },
    nmap: function (args) { portScan(args.filter(function (a) { return a.charAt(0) !== "-"; })[0] || "systembuddy.net"); },
    wget: function (args) {
      var url = args.filter(function (a) { return a.charAt(0) !== "-"; })[0] || "";
      malware(((url.split("?")[0].match(/[^/]+$/) || [""])[0]) || "exploit.sh", true);
    },
    man: function (args) {
      var page = MAN[(args[0] || "").toLowerCase()];
      if (!args[0]) return line(L("What manual page do you want? Try man ping.", "Quelle page de manuel voulez-vous? Essayez man ping."));
      if (!page) return line(L("No manual entry for " + args[0] + ". Try help.", "Aucune page de manuel pour " + args[0] + ". Essayez aide."));
      lines(isFr() ? page[1] : page[0]);
    },
    uptime: function () { line(L("up 10+ years, 1 user, load average: coffee, coffee, coffee", "en marche depuis plus de 10 ans, 1 utilisateur, charge moyenne" + NB + ": café, café, café")); }
  };
  CMDS.hi = CMDS.hello; CMDS.quit = CMDS.exit; CMDS.cls = CMDS.clear; CMDS.dir = CMDS.ls; CMDS.type = CMDS.cat;
  CMDS.login = CMDS.su; CMDS.masscan = CMDS.nmap; CMDS.portscan = CMDS.nmap; CMDS.curl = CMDS.wget;
  // every way of looking inside a file falls for the bait too
  ["less", "more", "head", "tail", "nano", "vim", "vi"].forEach(function (k) { CMDS[k] = CMDS.cat; });
  // French names for the same commands
  CMDS.aide = CMDS.help; CMDS.projets = CMDS.projects; CMDS.ouvrir = CMDS.open; CMDS.effacer = CMDS.clear; CMDS.quitter = CMDS.exit;
  CMDS.billet = CMDS.ticket; CMDS.cafe = CMDS.coffee; CMDS["café"] = CMDS.coffee; CMDS.chien = CMDS.dog; CMDS.sorcier = CMDS.wizard;
  CMDS.salut = CMDS.bonjour; CMDS.historique = CMDS.history; CMDS.propos = CMDS.about;

  // ---------- SystemBuddy, in person ----------
  // He spins in at the terminal's bottom right corner, changes face as a trap
  // plays out (with a word in a bubble), then spins away. Drawn by buddy.js.
  var bud = null;
  function budSize() { return innerWidth < 640 ? 150 : 200; }
  function budPlace() {
    if (!bud) return;
    var r = el.getBoundingClientRect(), S = budSize();
    var x = Math.min(r.right - S * 0.6, innerWidth - S), y = r.bottom - S * 0.42;
    bud.cv.style.left = Math.round(x) + "px";
    bud.cv.style.top = Math.round(y) + "px";
    bud.say.style.right = Math.round(innerWidth - x - S * 0.2) + "px";
    bud.say.style.top = Math.round(r.bottom + 10) + "px";
  }
  function budMake() {
    var G = window.ggBuddy;
    if (!G) return null;
    var S = budSize(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cv = document.createElement("canvas"), say = document.createElement("p");
    cv.className = "term-buddy"; cv.setAttribute("aria-hidden", "true");
    cv.width = Math.round(S * dpr); cv.height = Math.round(S * dpr);
    cv.style.width = cv.style.height = S + "px";
    say.className = "term-buddy__say"; say.setAttribute("aria-hidden", "true"); say.hidden = true;
    document.body.appendChild(cv); document.body.appendChild(say);
    var b = { cv: cv, say: say, ctx: cv.getContext("2d"), S: S, dpr: dpr, t: 0, k: 0, mode: "smile", born: 0, bye: 0, gone: 0, raf: 0, last: 0, bang: 0 };
    bud = b;
    budPlace();
    function frame(now) {
      if (bud !== b) return;
      var dt = Math.min(0.05, (now - b.last) / 1000 || 0.016);
      b.last = now; b.t += dt; b.k += dt; b.bang = Math.max(0, b.bang - dt);
      var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      var c = b.ctx, S = b.S, inK = Math.min(1, b.t / 0.5), outK = b.gone ? Math.min(1, (b.t - b.gone) / 0.4) : 0;
      c.setTransform(b.dpr, 0, 0, b.dpr, 0, 0);
      c.clearRect(0, 0, S, S);
      var grow = still ? 1 : (1 - Math.pow(1 - inK, 3)) * (1 - outK * 0.6), hop = still ? 0 : Math.max(0, 0.25 - b.k) * 40 * Math.sin(b.k * 12.6);
      var st = { x: S / 2, y: S - 4 - (still ? 0 : Math.sin(b.t * 2.4) * 2) - Math.max(0, hop), F: S * (0.55 + 0.45 * grow), mode: b.mode,
        spin: still ? 0 : (1 - inK) * Math.PI * 3 + outK * Math.PI * 2, tilt: 0, alpha: still ? 1 - outK : Math.min(1, inK * 3) * (1 - outK), t: b.t, k: b.k };
      if (st.spin) st.spin += 0.0001;
      var g = window.ggBuddy.draw(c, st);
      if (g && b.bang > 0 && !st.spin) { // a "!" over his head when something's wrong
        c.save();
        c.globalAlpha = Math.min(1, b.bang * 4);
        c.font = "900 " + Math.round(S * 0.16) + "px ui-monospace, Menlo, Consolas, monospace";
        c.textAlign = "center"; c.textBaseline = "middle";
        c.lineWidth = 4; c.strokeStyle = "#FFFFFF"; c.fillStyle = b.mode === "panic" ? "#FF4D5E" : "#1FA8FF";
        var bx = st.x + S * 0.3, by = st.y + g.head + S * 0.09; // beside his head, inside the frame
        c.strokeText("!", bx, by); c.fillText("!", bx, by);
        c.restore();
      }
      if (b.gone && outK >= 1) { budKill(); return; }
      b.raf = requestAnimationFrame(frame);
    }
    b.raf = requestAnimationFrame(function (now) { b.last = now; frame(now); });
    return b;
  }
  // show him with this face (and a word, or none); he stays until budBye
  function buddy(mode, word) {
    if (!open) return;
    var b = bud && !bud.gone ? bud : budMake();
    if (!b) return;
    if (window.ggBuddy) window.ggBuddy.load();
    clearTimeout(b.bye);
    if (b.mode !== mode) { b.mode = mode; b.k = 0; if (mode === "panic" || mode === "aha") b.bang = 0.9; }
    if (word) {
      b.say.textContent = word;
      b.say.hidden = false;
      b.say.classList.remove("is-in"); void b.say.offsetWidth; b.say.classList.add("is-in");
    } else b.say.hidden = true;
    budPlace();
  }
  function budBye(after) {
    if (!bud) return;
    var b = bud;
    clearTimeout(b.bye);
    b.bye = setTimeout(function () { if (bud === b && !b.gone) { b.gone = b.t; b.say.hidden = true; } }, after || 0);
  }
  function budKill() {
    if (!bud) return;
    cancelAnimationFrame(bud.raf);
    clearTimeout(bud.bye);
    bud.cv.remove(); bud.say.remove();
    bud = null;
  }
  // a step in a trap's script that also changes his face
  function as(mode, word, then) { return function () { buddy(mode, word); if (then) then(); }; }
  function bye(after) { return function () { budBye(after || 2400); }; }

  // ---------- the honeypot ----------
  // flag.txt is a decoy. The first time someone reads it, SystemBuddy pops up
  // an alert, removes their access for a moment, logs an incident, and lets
  // them back in, leaking an analyst's note that points to the robots file
  // (and from there to the vault, where the real flag is).
  var HONEY = "gg-honeypot", pop = null, revoked = false;
  function incident() { try { return sessionStorage.getItem(HONEY); } catch (e) { return null; } }
  var SHIELD = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 1.2 2.5 3.3v4.2c0 3.4 2.3 6 5.5 7.3 3.2-1.3 5.5-3.9 5.5-7.3V3.3L8 1.2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M5.6 8.1 7.3 9.8l3.2-3.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function flash() { el.classList.remove("is-alarm"); void el.offsetWidth; el.classList.add("is-alarm"); }
  function showPop() {
    pop = document.createElement("div");
    pop.className = "term__pop";
    pop.setAttribute("role", "alert");
    pop.innerHTML = '<p class="term__pop-head">' + SHIELD + L("<b>SystemBuddy</b> Security", "Sécurité <b>SystemBuddy</b>") + '</p>' +
      '<p class="term__pop-title">' + L("Honeypot detected", "Pot de miel détecté") + '</p>' +
      '<p class="term__pop-text">' + L("flag.txt is a decoy, and guest just tried to read it.", "flag.txt est un leurre, et le compte invité vient d’essayer de le lire.") + '</p>' +
      '<div class="term__pop-bar" aria-hidden="true"><i></i></div>' +
      '<p class="term__pop-status">' + L("Removing guest's access...", "Retrait de l’accès du compte invité...") + '</p>';
    el.appendChild(pop);
    void pop.offsetWidth;
    pop.classList.add("is-in");
  }
  function popDone() {
    if (!pop) return;
    pop.classList.add("is-done");
    pop.querySelector(".term__pop-status").textContent = L("Access removed.", "Accès retiré.");
  }
  function hidePop() {
    if (!pop) return;
    var p = pop;
    pop = null;
    p.classList.add("is-out");
    setTimeout(function () { p.remove(); }, 220);
  }
  // while access is "removed", the prompt says so and nothing can be typed
  function revoke(on, label) {
    revoked = on;
    el.classList.toggle("is-revoked", on);
    el.querySelector(".term__prompt").textContent = on ? label || L("[access revoked]", "[accès révoqué]") : PROMPT;
    input.disabled = on;
    if (!on && open) setTimeout(function () { input.focus(); }, 30);
  }
  function watched() { el.querySelector(".term__title").textContent = "systembuddy: ~ (sb-sh) " + L("[monitored]", "[surveillé]"); }
  // closing the terminal halfway through puts everything back
  function stopHoney() {
    budKill();
    if (pop) { pop.remove(); pop = null; }
    if (revoked) revoke(false);
    el.classList.remove("is-alarm");
  }

  function honeypot() {
    var robots = L("The real vault is wherever we told the robots not to look.", "Le vrai coffre-fort est là où on a dit aux robots de ne pas regarder.");
    if (flagged()) { // they've already been through the vault: no trap for root
      var flag = "";
      try { flag = localStorage.getItem("gg-flag") || ""; } catch (e) { /* private mode */ }
      sfx("granted");
      return slowly([[L("Welcome back, root. The honeypot stands down for you. Your flag:", "Bon retour, root. Le pot de miel vous laisse passer. Votre drapeau" + NB + ":"), "sb", as("smile", L("Respect.", "Respect."))], ["  " + flag, "ok", bye(2600)]], 300);
    }
    var id = incident();
    if (id) { // caught again: a warning and the hint, no lockout this time
      return slowly([
        [L("Reading flag.txt...", "Lecture de flag.txt..."), "dim", null, 500],
        [L("Same decoy, same guest. Incident " + id + " updated.", "Même leurre, même invité. Incident " + id + " mis à jour."), "alert", as("focus", L("Again?", "Encore?"), function () { sfx("error"); flash(); }), 900],
        [L("Still curious? ", "Toujours curieux? ") + robots, "sb", function () { buddy("smile", null); budBye(2200); }]
      ], 400);
    }
    id = "SB-" + (4000 + Math.floor(Math.random() * 6000));
    slowly([
      [L("Reading flag.txt...", "Lecture de flag.txt..."), "dim", null, 650],
      [null, null, as("panic", L("Intruder!", "Intrus!"), function () { sfx("alarm"); flash(); showPop(); }), 1500],
      [L("Connection to systembuddy.net closed by remote host.", "Connexion à systembuddy.net fermée par l’hôte distant."), "err", as("focus", L("Gotcha.", "Je t’ai eu."), function () { popDone(); revoke(true); sfx("glitch"); }), 1800],
      [null, null, hidePop, 450],
      [L("Incident " + id + " logged (P1, Security). Guest access restored, monitored.", "Incident " + id + " consigné (P1, Sécurité). Accès invité rétabli, sous surveillance."), "sb", function () {
        revoke(false); watched(); sfx("blip");
        buddy("smile", L("I'm watching you.", "Je vous surveille."));
        try { sessionStorage.setItem(HONEY, id); } catch (e) { /* private mode */ }
      }, 900],
      ["  " + L("analyst-note.txt: decoy worked again. ", "note-analyste.txt" + NB + ": le leurre a encore fonctionné. ") + robots, "dim", as("worried", L("Wait, no!", "Attends, non!")), 1000],
      [L("...You didn't see that.", "...Vous n’avez rien vu."), "sb", bye(2600)]
    ], 400);
  }

  // ---------- secrets/ and the ping bug ----------
  var MAN = {
    ping: [[
      "PING(1)                    SystemBuddy manual",
      "NAME",
      "    ping - check whether a host is up",
      "SYNOPSIS",
      "    ping <host>",
      "DESCRIPTION",
      "    Sends four echo requests to <host>. Runs as root, so it can send raw packets.",
      "BUGS",
      "    <host> is handed straight to the shell without being checked.",
      "    Ticket SB-1042: won't fix, nobody reads man pages."
    ], [
      "PING(1)                    Manuel SystemBuddy",
      "NOM",
      "    ping - vérifier si un hôte répond",
      "SYNOPSIS",
      "    ping <hôte>",
      "DESCRIPTION",
      "    Envoie quatre requêtes d’écho à <hôte>. S’exécute en root pour pouvoir envoyer des paquets bruts.",
      "BOGUES",
      "    <hôte> est passé directement au shell, sans aucune vérification.",
      "    Billet SB-1042" + NB + ": ne sera pas corrigé, personne ne lit les pages de manuel."
    ]],
    ls: [["LS(1): list what's in a folder. ls -a shows hidden files too. Some folders belong to root."],
      ["LS(1)" + NB + ": affiche le contenu d’un dossier. ls -a montre aussi les fichiers cachés. Certains dossiers appartiennent à root."]],
    cat: [["CAT(1): print a file. Some files belong to root, and some are bait."],
      ["CAT(1)" + NB + ": affiche un fichier. Certains fichiers appartiennent à root, et certains sont des appâts."]],
    sudo: [["SUDO(8): run a command as root, if you're in the sudoers file. You aren't."],
      ["SUDO(8)" + NB + ": exécute une commande en root, si vous êtes dans le fichier sudoers. Vous n’y êtes pas."]],
    ticket: [["TICKET(1): file a ticket with SystemBuddy. It sorts the priority and the team for you."],
      ["BILLET(1)" + NB + ": ouvre un billet chez SystemBuddy. Il choisit la priorité et l’équipe pour vous."]],
    man: [["MAN(1): read the manual. More people should."], ["MAN(1)" + NB + ": lire le manuel. Plus de gens devraient le faire."]]
  };
  MAN.billet = MAN.ticket;

  var FLAG2 = "3425565f034201013d59434501462c175e02426b031d1258454d"; // the second flag, scrambled with the ticket number
  function flag2() {
    var k = "sb-1042", out = "";
    for (var i = 0; i < FLAG2.length; i += 2) out += String.fromCharCode(parseInt(FLAG2.substr(i, 2), 16) ^ k.charCodeAt((i / 2) % k.length));
    return out;
  }
  function secretFiles() {
    return (data.secrets || []).filter(function (e) { return e && e.id && e.tips && e.tips.length; });
  }
  function denySecrets(cmd, f) {
    line(cmd === "ls" ? L("ls: cannot open directory 'secrets/': Permission denied (owned by root)", "ls" + NB + ": impossible d’ouvrir le dossier 'secrets/'" + NB + ": permission refusée (appartient à root)")
      : L("cat: " + f + ": Permission denied (owned by root)", "cat" + NB + ": " + f + NB + ": permission refusée (appartient à root)"), "err");
    line(L("Only root can read it. Something on this box runs as root, though.", "Seul root peut le lire. Mais quelque chose sur cette machine s’exécute en root."), "dim");
  }
  function lsSecrets() {
    line(["flag.txt"].concat(secretFiles().map(function (e) { return e.id + ".txt"; })).join("  "));
  }
  function catSecret(f) {
    var name = f.replace(/^secrets\//, "").replace(/\.txt$/, "");
    if (name === "flag") {
      try { localStorage.setItem("gg-flag2", flag2()); } catch (e) { /* private mode */ }
      sfx("granted");
      line(flag2(), "ok");
      return line(L("Command injection: never hand what someone typed straight to a shell.", "Injection de commande" + NB + ": ne jamais passer ce que quelqu’un a tapé directement à un shell."), "dim");
    }
    var hit = secretFiles().filter(function (e) { return e.id === name; })[0];
    if (!hit) return line(L("cat: " + f + ": No such file or directory", "cat" + NB + ": " + f + NB + ": aucun fichier ou dossier de ce nom"), "err");
    var list = isFr() && hit.fr && hit.fr.length ? hit.fr : hit.tips;
    lines(list.map(String));
  }
  // what the injected part of a ping runs, as root
  function asRoot(cmd) {
    var parts = cmd.trim().split(/\s+/), name = (parts.shift() || "").toLowerCase(), path = (parts[0] || "").replace(/^(\.|~)\//, "");
    if (!name) return;
    if (name === "whoami") return line("root");
    if (name === "id") return line("uid=0(root) gid=0(root) groups=0(root)");
    if ((name === "ls" || name === "dir") && /^secrets\/?$/.test(path)) return lsSecrets();
    if ((name === "cat" || name === "type" || name === "less" || name === "more") && /^secrets\//.test(path)) return catSecret(path);
    if (name === "cat" && /^\/?etc\/shadow$/.test(path)) return line(L("cat: /etc/shadow: nice try. Even root's passwords are hashed.", "cat" + NB + ": /etc/shadow" + NB + ": bel essai. Même les mots de passe de root sont hachés."), "err");
    var fn = CMDS[name];
    if (fn) fn(parts); else line(L("sh: " + name + ": not found", "sh" + NB + ": " + name + NB + ": introuvable"), "err");
  }
  // ping with a ; && || | $( ) or backticks in it: the injection
  function injected(text) {
    var m = text.match(/^ping\s*([^;&|`$]*)(?:;|&&|\|\||\||\$\(|`)\s*([^`)]*)/i);
    if (!m) return false;
    var host = m[1].trim() || "localhost", cmd = m[2].trim();
    // does the injected command reach into secrets/? (the first time, SystemBuddy notices)
    var reads = /^(ls|dir|cat|type|less|more)\s+(\.\/|~\/)?secrets(\/|$)/i.test(cmd);
    var steps = [
      ["PING " + host + ": 56 data bytes", "dim", null, 300],
      ["64 bytes from " + host + ": icmp_seq=0 time=" + (8 + Math.random() * 14).toFixed(1) + " ms", null, null, 300],
      [null, null, function () { asRoot(cmd); }, 600]
    ];
    if (reads && !opened()) steps = steps.concat([ // it worked: he notices, then gives in
      [null, null, as("aha", L("Wait. ping did WHAT?", "Attends. ping a fait QUOI?"), function () {
        sfx("aha");
        try { localStorage.setItem("gg-secrets", "1"); } catch (e) { /* private mode */ }
      }), 1200],
      [L("Command injection through ping. Ticket SB-1042 said nobody reads man pages.", "Injection de commande par ping. Le billet SB-1042 disait que personne ne lit les pages de manuel."), "sb", as("worried", L("Somebody read it.", "Quelqu’un l’a lu.")), 1300],
      [L("Fine. secrets/ is yours now, no ping needed. There's a flag in there too.", "Très bien. secrets/ est à vous maintenant, sans ping. Il y a un drapeau là-dedans aussi."), "sb", as("smile", L("You earned it.", "Vous l’avez mérité."), function () { sfx("success"); budBye(2800); })]
    ]);
    slowly(steps, 300);
    return true;
  }

  // ---------- the other traps ----------
  // which ones have gone off this visit, and the incident each one opened
  var TRAPS = "gg-sb-traps";
  function trapLog() { try { return JSON.parse(sessionStorage.getItem(TRAPS) || "{}"); } catch (e) { return {}; } }
  function caught(name) { var log = trapLog(); return name ? log[name] : Object.keys(log).length > 0; }
  function newId() { return "SB-" + (4000 + Math.floor(Math.random() * 6000)); }
  function logTrap(name, id) {
    var log = trapLog();
    log[name] = id;
    try { sessionStorage.setItem(TRAPS, JSON.stringify(log)); } catch (e) { /* private mode */ }
    watched();
  }
  // a lockout with a countdown in the prompt
  function lockFor(sec) {
    var left = sec;
    function label() { return L("[locked: " + left + "s]", "[verrouillé" + NB + ": " + left + NB + "s]"); }
    revoke(true, label());
    var tick = setInterval(function () {
      left--;
      if (!revoked || left <= 0) { clearInterval(tick); return; }
      el.querySelector(".term__prompt").textContent = label();
    }, 1000);
  }
  function alarm(sound) { sfx(sound || "error"); flash(); }

  // cat .env: a canary token. The "admin token" in it is bait, and reading it trips an alert.
  function canary() {
    var hint = L("New keys are kept behind the GG logo up top. Knock five times.", "Les nouvelles clés sont rangées derrière le logo GG, en haut. Cognez cinq fois.");
    var bait = [["SB_ADMIN_USER=admin", null, null, 200], ["SB_ADMIN_TOKEN=canary-7f3a-91c2-not-a-real-token", null, null, 700]];
    var id = caught("canary");
    if (id) return slowly(bait.concat([
      [L("Canary token tripped again. It was revoked last time, by the way. (" + id + ")", "Jeton canari déclenché encore une fois. Il a déjà été révoqué, en passant. (" + id + ")"), "alert", as("focus", L("Again?", "Encore?"), alarm), 900],
      [L("Still want the new key? ", "Vous voulez toujours la nouvelle clé? ") + hint, "sb", function () { buddy("smile", null); budBye(2200); }]
    ]), 300);
    id = newId();
    slowly(bait.concat([
      [L("Canary token tripped: someone just read SB_ADMIN_TOKEN.", "Jeton canari déclenché" + NB + ": quelqu’un vient de lire SB_ADMIN_TOKEN."), "alert", as("panic", L("My token!", "Mon jeton!"), function () { alarm("alarm"); }), 1300],
      [L("Token revoked and rotated. Incident " + id + " opened. The admin's phone just buzzed.", "Jeton révoqué et remplacé. Incident " + id + " ouvert. Le téléphone de l’admin vient de vibrer."), "sb", as("smile", L("New keys. Done.", "Nouvelles clés. Réglé."), function () { sfx("ping"); logTrap("canary", id); }), 1000],
      ["  " + L("rotation-note.txt: ", "note-rotation.txt" + NB + ": ") + hint, "dim", as("worried", L("Not that file!", "Pas ce fichier-là!")), 1000],
      [L("...That note wasn't for you.", "...Cette note ne vous était pas destinée."), "sb", bye(2600)]
    ]), 400);
  }

  // su, ssh, login, sudo su: a little password-guessing script runs, and gets locked out
  function bruteForce(user, host) {
    var where = user + "@" + (host || "systembuddy.net");
    var hint = L("Last intruder skipped the door and dug through the walls: hold a click on an empty spot of any page but home.", "Le dernier intrus a évité la porte et a creusé les murs" + NB + ": maintenez un clic sur un espace vide de n’importe quelle page sauf l’accueil.");
    var tries = [[L("Connecting to ", "Connexion à ") + where + "...", "dim", null, 500]];
    ["admin", "password", "hunter2"].forEach(function (pw, i) { tries.push([L("Trying " + user + " / " + pw + "... denied.", "Essai " + user + " / " + pw + "... refusé."), "err", function () { sfx("key", { gain: 0.5 }); if (i === 1) buddy("worried", L("Hey!", "Hé!")); }, 450]); });
    var id = caught("brute");
    if (id) return slowly(tries.concat([
      [L("Locked out again. Three tries, same result. (" + id + ")", "Encore verrouillé. Trois essais, même résultat. (" + id + ")"), "alert", as("focus", L("Again?", "Encore?"), alarm), 900],
      [L("Forcing the door won't work. ", "Forcer la porte ne marchera pas. ") + hint, "sb", function () { buddy("smile", null); budBye(2200); }]
    ]), 400);
    id = newId();
    slowly(tries.concat([
      [L("Brute-force protection: 3 failed logins for " + user + ". guest is locked out.", "Protection contre la force brute" + NB + ": 3 connexions ratées pour " + user + ". invité est verrouillé."), "alert", as("focus", L("Three strikes.", "Trois prises."), function () { alarm(); lockFor(5); }), 5200],
      [L("Lockout lifted. Incident " + id + " logged, and logins are rate limited now.", "Verrouillage levé. Incident " + id + " consigné, et les connexions sont maintenant limitées."), "sb", as("smile", L("Try again later.", "Réessayez plus tard."), function () { revoke(false); sfx("blip"); logTrap("brute", id); }), 1000],
      ["  audit.log" + L("", NB) + ": " + hint, "dim", as("worried", L("Who printed that?", "Qui a affiché ça?")), 1000],
      [L("...I should stop printing the audit log.", "...Je devrais arrêter d’afficher le journal d’audit."), "sb", bye(2600)]
    ]), 400);
  }

  // nmap: a port scan. SystemBuddy slows every answer down (a tarpit), then blocks it.
  function portScan(host) {
    var open = L("open", "ouvert"), filt = L("filtered", "filtré");
    var power = ["9000/tcp  " + open + "  " + L("power?   (what happens past nine thousand?)", "puissance?   (que se passe-t-il après neuf mille?)"), null];
    var id = caught("scan");
    if (id) return slowly([
      [L("Starting scan of " + host + "...", "Début du balayage de " + host + "..."), "dim", null, 500],
      [L("Port scan detected again. The tarpit never turned off. (" + id + ")", "Balayage de ports détecté encore une fois. Le ralentisseur n’a jamais été désactivé. (" + id + ")"), "alert", as("focus", L("Again?", "Encore?"), alarm), 2600],
      power.concat([as("worried", L("That port again...", "Encore ce port..."))]).concat([700]),
      [L("Blocked. And still not sure why that port answers.", "Bloqué. Et toujours pas sûr de savoir pourquoi ce port répond."), "sb", function () { buddy("smile", null); budBye(2200); }]
    ], 400);
    id = newId();
    slowly([
      [L("Starting scan of " + host + " (1000 ports)...", "Début du balayage de " + host + " (1000 ports)..."), "dim", null, 600],
      ["22/tcp    " + open + "  ssh", null, null, 300],
      ["80/tcp    " + open + "  http", null, null, 300],
      ["443/tcp   " + open + "  https", null, null, 500],
      [L("Port scan detected. Tarpit on: every answer from here gets slower.", "Balayage de ports détecté. Ralentisseur activé" + NB + ": chaque réponse sera plus lente."), "alert", as("panic", L("A port scan!", "Un balayage!"), alarm), 1000],
      ["3306/tcp  " + filt, null, as("focus", L("Slooow dooown...", "Tout... dou... cement...")), 1500],
      ["8080/tcp  " + filt, null, null, 2400],
      power.concat([as("worried", L("Not that port!", "Pas ce port-là!"))]).concat([1000]),
      [L("Scan blocked. Incident " + id + " opened. That last port shouldn't have answered.", "Balayage bloqué. Incident " + id + " ouvert. Ce dernier port n’aurait pas dû répondre."), "sb", as("smile", L("Blocked.", "Bloqué."), function () { sfx("blip"); logTrap("scan", id); budBye(2400); })]
    ], 400);
  }

  // wget, curl, ./script: the download is scanned, caught, and quarantined
  function malware(file, download) {
    file = String(file).replace(/^\.\//, "").slice(0, 40) || "exploit.sh";
    var hint = L("# step 1: flip the site to night and watch the sky split", "# étape 1" + NB + ": passer le site en mode nuit et regarder le ciel se fendre");
    var start = download ? [L("Downloading " + file + "... 100%", "Téléchargement de " + file + "... 100" + NB + "%"), "dim", null, 600] : [L("Running " + file + "...", "Exécution de " + file + "..."), "dim", null, 500];
    var id = caught("malware");
    if (id) return slowly([
      start,
      [L("Quarantined again: " + file + ". That's quite a collection you're building. (" + id + ")", "Encore en quarantaine" + NB + ": " + file + ". Toute une collection que vous bâtissez là. (" + id + ")"), "alert", as("focus", L("Again?", "Encore?"), alarm), 900],
      [L("Same note as last time: ", "Même note que la dernière fois" + NB + ": ") + hint, "sb", function () { buddy("smile", null); budBye(2200); }]
    ], 400);
    id = newId();
    slowly([
      start,
      [L("Malware scan: " + file + " matches Script.Kiddie.A. Blocked.", "Analyse antimaliciel" + NB + ": " + file + " correspond à Script.Kiddie.A. Bloqué."), "alert", as("panic", L("Malware!", "Maliciel!"), function () { alarm("alarm"); }), 1300],
      [L("File moved to quarantine/. Incident " + id + " opened. It can't hurt anyone there.", "Fichier déplacé dans quarantine/. Incident " + id + " ouvert. Il ne peut plus faire de mal."), "sb", as("smile", L("Quarantined.", "En quarantaine."), function () { sfx("blip"); logTrap("malware", id); }), 1000],
      ["  " + L("quarantine report, line 1: ", "rapport de quarantaine, ligne 1" + NB + ": ") + hint, "dim", as("worried", L("That's private!", "C’est privé!")), 1000],
      [L("...Reports are supposed to be private.", "...Les rapports sont censés être privés."), "sb", bye(2600)]
    ], 400);
  }

  function run(raw) {
    if (busy) { queue.push(raw); return; }
    var text = raw.trim();
    line(PROMPT + " " + raw, "cmd");
    if (!text) return;
    hist.push(text); hi = hist.length;
    var parts = text.split(/\s+/), name = parts.shift().toLowerCase();
    if (name === "rm" && /-rf/.test(text) && /\//.test(text)) return CMDS.sudo(["rm", "-rf"]);
    if (name === "ping" && injected(text)) return;
    if (/^\.\/./.test(name)) return malware(name, false); // ./exploit.sh
    if (/^(bash|sh|zsh|python3?|node|perl|ruby)$/.test(name) && parts[0]) return malware(parts[0], false);
    var fn = CMDS[name];
    if (fn) fn(parts); else line(L("sb: command not found: " + name + ". Try help.", "sb" + NB + ": commande introuvable" + NB + ": " + name + ". Essayez aide."), "err");
  }

  // ---------- the panel ----------
  function build() {
    el = document.createElement("div");
    el.className = "term";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", L("SystemBuddy terminal", "Terminal SystemBuddy"));
    el.hidden = true;
    el.innerHTML = '<div class="term__bar"><span class="term__dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="term__title">systembuddy: ~ (sb-sh)</span>' +
      '<button class="term__close" type="button" aria-label="' + L("Close the terminal", "Fermer le terminal") + '">Esc</button></div>' +
      '<div class="term__out" aria-live="polite"></div>' +
      '<form class="term__form"><label class="term__prompt" for="term-in">' + PROMPT + '</label>' +
      '<input id="term-in" class="term__in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></form>';
    document.body.appendChild(el);
    out = el.querySelector(".term__out");
    input = el.querySelector(".term__in");
    el.querySelector(".term__close").addEventListener("click", close);
    el.querySelector(".term__form").addEventListener("submit", function (e) { e.preventDefault(); var v = input.value; input.value = ""; run(v); });
    el.addEventListener("pointerdown", function (e) { if (e.target === el || e.target === out) setTimeout(function () { input.focus(); }, 0); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp") { e.preventDefault(); if (hi > 0) { hi--; input.value = hist[hi]; } }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (hi < hist.length - 1) { hi++; input.value = hist[hi]; } else { hi = hist.length; input.value = ""; } }
      else if (e.key === "Tab") {
        e.preventDefault();
        var v = input.value.trim().toLowerCase(), m = Object.keys(CMDS).filter(function (k) { return k.indexOf(v) === 0; });
        if (v && m.length === 1) input.value = m[0] + " ";
        else if (v && m.length > 1) line(m.join("  "), "dim");
      }
      else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); out.textContent = ""; }
      else if (e.key.length === 1) sfx("key", { gain: 0.25 });
    });
    lines([L("SystemBuddy OS 26.12 (sb-sh). Made up, just for fun.", "SystemBuddy OS 26.12 (sb-sh). Inventé, juste pour le plaisir."), L("Type help to see the commands.", "Tapez aide pour voir les commandes.")], "dim");
    if (incident() || caught()) watched(); // SystemBuddy remembers for the rest of the visit
  }
  function openTerm() {
    if (open) return;
    if (!el) build();
    lastFocus = document.activeElement;
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add("is-open");
    open = true;
    sfx("menuOpen", { gain: 0.6 });
    if (window.ggBuddy) window.ggBuddy.load(); // so he's ready if a trap goes off
    setTimeout(function () { input.focus(); }, 30);
  }
  function close() {
    if (!open) return;
    open = false;
    gen++; busy = false; queue = [];
    stopHoney();
    el.classList.remove("is-open");
    sfx("menuClose", { gain: 0.6 });
    setTimeout(function () { if (!open) el.hidden = true; }, 220);
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
  }

  function typing(t) { return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable); }
  // The key left of 1 opens it on any keyboard: that's ` on an English one,
  // but # or a dead accent on a Canadian French one, so the physical key counts too.
  document.addEventListener("keydown", function (e) {
    var tick = e.key === "`" || e.code === "Backquote";
    if (tick || (e.key === "Escape" && open)) {
      if (tick && typing(e.target) && e.target !== input) return;
      if (tick && e.target === input && e.key !== "`") return; // let # be typed in the terminal
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (open) close(); else openTerm();
    }
  });

  // On a phone there's no backtick key: holding the >_ button in the footer
  // opens the terminal instead (a quick tap still plays its own secret).
  var hold = 0, held = false;
  document.addEventListener("pointerdown", function (e) {
    var b = e.target.closest && e.target.closest("[data-breach]");
    if (!b) return;
    held = false;
    clearTimeout(hold);
    hold = setTimeout(function () { held = true; if (navigator.vibrate) navigator.vibrate(12); openTerm(); }, 650);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) { document.addEventListener(t, function () { clearTimeout(hold); }, true); });
  document.addEventListener("click", function (e) {
    if (held && e.target.closest && e.target.closest("[data-breach]")) { e.preventDefault(); e.stopImmediatePropagation(); held = false; }
  }, true);
  document.addEventListener("contextmenu", function (e) { if (e.target.closest && e.target.closest("[data-breach]")) e.preventDefault(); });

  window.addEventListener("resize", budPlace);

  window.ggTerminal = { open: openTerm, close: close, isOpen: function () { return open; } };
})();
