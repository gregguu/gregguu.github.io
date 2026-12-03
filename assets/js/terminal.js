/*
 * The SystemBuddy terminal: press the backtick key (`) on any page and a
 * made-up terminal drops down from the top. It's just for fun: a handful of
 * commands that answer with jokes and bits about Gregory, a ticket desk that
 * sorts your complaint on the spot, and a way to the contact page for anyone
 * who types sudo hire-gregory.
 *
 * ` or Esc closes it. Up and down go through what you've typed, Tab finishes
 * a command. Other scripts can open it with ggTerminal.open() (the laptop in
 * the cozy room does).
 */
(function () {
  "use strict";

  var data = { skills: [], projects: [], links: {} };
  try { data = JSON.parse(document.getElementById("gg-term-data").textContent); } catch (e) { /* defaults */ }
  (data.projects || []).forEach(function (p) { p.slug = (p.url.match(/([^/]+)\/?$/) || ["", p.title])[1]; }); // guilds, falpybird...

  var el = null, out = null, input = null, open = false, hist = [], hi = 0, lastFocus = null;
  var busy = false, queue = []; // while one command is still printing, the next ones wait
  var PROMPT = "guest@systembuddy:~$";

  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }
  function flagged() { try { return !!localStorage.getItem("gg-flag"); } catch (e) { return false; } }
  function go(href) { close(); if (window.ggPages) window.ggPages.go(href); else location.href = href; }

  // ---------- output ----------
  function line(text, cls) {
    var p = document.createElement("p");
    p.className = "term__line" + (cls ? " term__line--" + cls : "");
    p.textContent = text;
    out.appendChild(p);
    out.scrollTop = out.scrollHeight;
    return p;
  }
  function lines(list, cls) { list.forEach(function (t) { line(t, cls); }); }
  // print a few lines one after another, like something is happening
  function slowly(list, gap, then) {
    var i = 0;
    busy = true;
    (function next() {
      if (!open) { busy = false; queue = []; return; }
      if (i >= list.length) { busy = false; if (then) then(); if (queue.length) run(queue.shift()); return; }
      var item = list[i++];
      line(item[0], item[1]);
      setTimeout(next, gap);
    })();
  }

  // ---------- commands ----------
  var CMDS = {
    help: function () {
      lines([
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
        "  history, date, echo, clear, exit",
        "  sudo hire-gregory"
      ]);
    },
    whoami: function () { line(flagged() ? "root (you captured the flag. respect.)" : "guest"); },
    about: function () { CMDS.cat(["about.txt"]); },
    ls: function (args) {
      if (args[0] === "projects" || args[0] === "projects/") return CMDS.projects();
      if (args[0] === "secrets" || args[0] === "secrets/") return line("ls: cannot open directory 'secrets/': Permission denied. Ask the wizard.", "err");
      line("about.txt  flag.txt  projects/  secrets/  skills.txt");
    },
    cat: function (args) {
      var f = (args[0] || "").replace(/^\.\//, "");
      if (!f) return line("cat: missing file name", "err");
      if (f === "about.txt") return lines([
        "Gregory Guzman. Computer Science student at John Abbott College.",
        "Started coding over ten years ago, making plugins for his own Minecraft servers.",
        "Makes games, writes server plugins, and runs SystemBuddy: help desk, IT,",
        "operations and HR in one platform, in English or French."
      ]);
      if (f === "skills.txt") {
        if (!data.skills.length) return line("(empty)");
        return data.skills.forEach(function (g) { line(g.group + ": " + g.items.join(", ")); });
      }
      if (f === "flag.txt") return lines(["cat: flag.txt: Permission denied", "Real hackers find their own way in. Robots know where."], "err");
      if (/^secrets\//.test(f)) return line("cat: " + f + ": Permission denied", "err");
      line("cat: " + f + ": No such file or directory", "err");
    },
    projects: function () {
      if (!data.projects.length) return line("(no projects found)");
      data.projects.forEach(function (p) { line("  " + p.slug.padEnd(24) + p.title); });
      line("Type open <name> to go to one.", "dim");
    },
    open: function (args) {
      var q = (args.join(" ") || "").toLowerCase();
      if (!q) return line("open: which one? Try projects.", "err");
      var hit = data.projects.filter(function (p) { return p.slug.toLowerCase().indexOf(q) === 0 || p.title.toLowerCase().indexOf(q) >= 0; })[0];
      if (!hit) return line("open: no project called '" + q + "'", "err");
      line("Opening " + hit.title + "...");
      setTimeout(function () { go(hit.url); }, 450);
    },
    cd: function (args) {
      if (!args[0] || args[0] === "~" || args[0] === "/") return;
      if (/^projects\/?$/.test(args[0])) return CMDS.projects();
      CMDS.open([args[0].replace(/^projects\//, "")]);
    },
    neofetch: function () {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      var gfx = window.ggArt && window.ggArt.detailed && window.ggArt.detailed() ? "detailed" : "simple";
      var logo = ["  ######   ###### ", " ##       ##      ", " ##  ###  ##  ### ", " ##   ##  ##   ## ", "  ######   ###### "];
      var info = ["guest@systembuddy", "-----------------", "OS: SystemBuddy OS 26.12", "Host: gregguu.github.io", "Uptime: 10+ years of coding",
        "Shell: sb-sh 1.0", "Languages: Java, C#, JavaScript, Python, SQL", "Theme: " + (dark ? "night" : "day") + "   Graphics: " + gfx];
      for (var i = 0; i < Math.max(logo.length, info.length); i++) line((logo[i] || "                  ") + "  " + (info[i] || ""), i < logo.length ? "logo" : null);
    },
    ticket: function (args) {
      var msg = args.join(" ").trim();
      if (!msg) return line("ticket: describe the problem, e.g. ticket my printer is on fire", "err");
      var low = msg.toLowerCase(), id = "SB-" + (4000 + Math.floor(Math.random() * 6000));
      var pri = /down|outage|fire|hack|breach|virus|urgent|asap|broken|crash/.test(low) ? "P1 (urgent)" : /slow|error|bug|fail|can't|cannot/.test(low) ? "P2 (high)" : "P3 (normal)";
      var team = /printer|laptop|wifi|password|login|vpn|computer|mouse|keyboard/.test(low) ? "IT" : /pay|vacation|hire|onboard|leave|benefit/.test(low) ? "HR" : /backup|server|deploy|disk|database/.test(low) ? "Operations" : /hack|virus|phish|breach|password/.test(low) ? "Security" : "Service desk";
      if (/printer/.test(low)) pri = "P4 (it's always the printer)";
      slowly([
        ["Creating ticket " + id + "...", "dim"],
        ["Checking for duplicates... none found.", "dim"],
        ["Priority: " + pri],
        ["Routed to: " + team],
        ["Ticket " + id + " is open. SystemBuddy is on it.", "ok"]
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
      if (!b) return line("theme: no switch here", "err");
      line("Switching the lights...");
      close();
      setTimeout(function () { b.click(); }, 120);
    },
    date: function () { line(new Date().toString()); },
    echo: function (args) { line(args.join(" ")); },
    history: function () { hist.forEach(function (h, i) { line("  " + (i + 1) + "  " + h); }); },
    clear: function () { out.textContent = ""; },
    exit: function () { close(); },
    sudo: function (args) {
      var what = args.join(" ").toLowerCase().replace(/\s+/g, "-");
      if (what === "hire-gregory" || what === "hire-greg" || what === "hire") {
        slowly([
          ["[sudo] password for guest: ********", "dim"],
          ["Checking credentials... granted.", "dim"],
          ["Excellent choice. Opening the contact page...", "ok"]
        ], 420, function () { setTimeout(function () { go(data.contact || "/contact/"); }, 500); });
        return;
      }
      if (/^rm-+rf/.test(what)) return lines(["Nice try.", "SystemBuddy already put everything back."], "err");
      lines(["guest is not in the sudoers file. This incident will be reported.", "(Except: sudo hire-gregory. That one always works.)"], "err");
    },
    rm: function (args) {
      if (args.join(" ").indexOf("-rf") >= 0) return lines(["rm: permission denied", "Nice try. SystemBuddy is watching."], "err");
      line("rm: permission denied", "err");
    },
    hello: function () { line("Hi! Type help to see what I can do."); },
    coffee: function () { slowly([["Brewing...", "dim"], ["Brewing...", "dim"], ["Coffee ready. Back to coding.", "ok"]], 500); },
    wizard: function () { line("He's on the home page. Fly into him, if you can catch him."); },
    dog: function () {
      line("Woof. He shows up when he wants to. Be quick.");
      if (window.ggDog) setTimeout(function () { close(); window.ggDog.come(); }, 900);
    },
    man: function (args) { line(args[0] ? "No manual entry for " + args[0] + ". Try help." : "What manual page do you want?"); },
    uptime: function () { line("up 10+ years, 1 user, load average: coffee, coffee, coffee"); }
  };
  CMDS.hi = CMDS.hello; CMDS.quit = CMDS.exit; CMDS.cls = CMDS.clear; CMDS.dir = CMDS.ls; CMDS.type = CMDS.cat;

  function run(raw) {
    if (busy) { queue.push(raw); return; }
    var text = raw.trim();
    line(PROMPT + " " + raw, "cmd");
    if (!text) return;
    hist.push(text); hi = hist.length;
    var parts = text.split(/\s+/), name = parts.shift().toLowerCase();
    if (name === "rm" && /-rf/.test(text) && /\//.test(text)) return CMDS.sudo(["rm", "-rf"]);
    var fn = CMDS[name];
    if (fn) fn(parts); else line("sb: command not found: " + name + ". Try help.", "err");
  }

  // ---------- the panel ----------
  function build() {
    el = document.createElement("div");
    el.className = "term";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "SystemBuddy terminal");
    el.hidden = true;
    el.innerHTML = '<div class="term__bar"><span class="term__dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="term__title">systembuddy: ~ (sb-sh)</span>' +
      '<button class="term__close" type="button" aria-label="Close the terminal">Esc</button></div>' +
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
    lines(["SystemBuddy OS 26.12 (sb-sh). Made up, just for fun.", "Type help to see the commands."], "dim");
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
    setTimeout(function () { input.focus(); }, 30);
  }
  function close() {
    if (!open) return;
    open = false;
    el.classList.remove("is-open");
    sfx("menuClose", { gain: 0.6 });
    setTimeout(function () { if (!open) el.hidden = true; }, 220);
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
  }

  function typing(t) { return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable); }
  document.addEventListener("keydown", function (e) {
    if (e.key === "`" || (e.key === "Escape" && open)) {
      if (e.key === "`" && typing(e.target) && e.target !== input) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (open) close(); else openTerm();
    }
  });

  window.ggTerminal = { open: openTerm, close: close, isOpen: function () { return open; } };
})();
