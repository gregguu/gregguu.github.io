/*
 * Changing pages without reloading. A link to another page on this site loads
 * that page in the background and swaps it in, so the visitor stays on one
 * page the whole time. That matters for sound: browsers only allow it after a
 * click on the page, and a reload would lock it again. It also lets the warp
 * fly straight into the next page.
 *
 * Back, forward, refresh, bookmarks and new tabs all work as usual. If
 * anything goes wrong, the link just opens the normal way.
 *
 * Page scripts (the game, project pages) start with ggPages.page(start),
 * where start() sets the page up and returns a function that cleans it up.
 */
(function () {
  "use strict";

  var ok = !!(window.fetch && window.DOMParser && window.Promise && history.pushState);
  var starts = [], stops = [];
  var cache = {};
  var loaded = {};
  var here = key(location.href);

  function key(href) {
    var u = new URL(href, location.href);
    return u.pathname + u.search;
  }

  Array.prototype.forEach.call(document.scripts, function (s) {
    if (s.src) loaded[new URL(s.src, location.href).pathname] = true;
  });

  // a page script: run it now, and again on every page it belongs to
  function page(start) {
    starts.push(start);
    run(start);
  }
  function run(start) {
    try {
      var stop = start();
      if (typeof stop === "function") stops.push(stop);
    } catch (e) {
      if (window.console) console.error(e);
    }
  }

  // Can this link be swapped in? Only pages of this site, not files or the game.
  function swappable(href) {
    if (!ok) return false;
    var u;
    try { u = new URL(href, location.href); } catch (e) { return false; }
    if (u.origin !== location.origin) return false;
    if (/^\/(space-raider-xd|assets)\//.test(u.pathname)) return false;
    if (/\.[a-z0-9]+$/i.test(u.pathname) && !/\.html$/i.test(u.pathname)) return false;
    return true;
  }

  function load(href) {
    var k = key(href);
    if (!cache[k]) {
      cache[k] = fetch(k, { credentials: "same-origin" }).then(function (r) {
        if (!r.ok || !/text\/html/.test(r.headers.get("content-type") || "")) throw new Error("not a page");
        return r.text();
      }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        if (!doc.getElementById("main")) throw new Error("not one of these pages");
        warm(doc);
        return doc;
      });
      cache[k].catch(function () { delete cache[k]; });
    }
    return cache[k];
  }

  function scrollTop(y) {
    window.scrollTo({ top: y, left: 0, behavior: "instant" });
  }

  function scrollToHash(hash) {
    if (!hash || hash === "#") return false;
    var el = null;
    try { el = document.getElementById(decodeURIComponent(hash.slice(1))); } catch (e) { el = null; }
    if (!el) return false;
    el.scrollIntoView({ behavior: "instant", block: "start" });
    return true;
  }

  // the title, description and link for sharing follow the page
  function syncHead(doc) {
    document.title = doc.title;
    ['meta[name="description"]', 'link[rel="canonical"]', 'meta[property="og:url"]', 'meta[property="og:title"]',
      'meta[property="og:description"]', 'meta[name="twitter:title"]', 'meta[name="twitter:description"]'].forEach(function (sel) {
      var a = document.head.querySelector(sel), b = doc.head.querySelector(sel);
      if (a && b) a.replaceWith(b.cloneNode(true));
    });
  }

  // the header and menu mark the page you're on
  var CHROME = ".site-header, #site-menu";
  function syncCurrent(doc) {
    var mine = document.querySelectorAll(CHROME), theirs = doc.querySelectorAll(CHROME);
    Array.prototype.forEach.call(mine, function (box, i) {
      var links = box.querySelectorAll("a[href]"), next = theirs[i] ? theirs[i].querySelectorAll("a[href]") : [];
      Array.prototype.forEach.call(links, function (a, j) {
        var b = next[j], cur = b && b.getAttribute("href") === a.getAttribute("href") ? b.getAttribute("aria-current") : null;
        if (cur) a.setAttribute("aria-current", cur); else a.removeAttribute("aria-current");
      });
    });
  }

  // Page scripts (the game on the home page) load as soon as their page does,
  // so they're ready the moment it's swapped in. Each one waits for its page.
  function warm(doc) {
    Array.prototype.forEach.call(doc.querySelectorAll("body script[src]"), function (s) {
      var src = new URL(s.getAttribute("src"), location.href);
      if (loaded[src.pathname] || src.origin !== location.origin) return;
      loaded[src.pathname] = true;
      var el = document.createElement("script");
      el.src = src.pathname + src.search;
      document.body.appendChild(el);
    });
  }

  function swap(doc, href, how) {
    stops.splice(0).forEach(function (stop) {
      try { stop(); } catch (e) { if (window.console) console.error(e); }
    });
    var main = document.getElementById("main");
    var next = document.importNode(doc.getElementById("main"), true);
    next.setAttribute("tabindex", "-1");
    main.replaceWith(next);
    document.body.className = doc.body.className;
    syncHead(doc);
    syncCurrent(doc);

    var u = new URL(href, location.href);
    if (how.push) {
      try { history.replaceState(state(), ""); } catch (e) { /* history unavailable */ }
      history.pushState({ gg: 1, y: 0 }, "", u.href);
    }
    here = key(u.href);
    if (how.y != null) scrollTop(how.y);
    else if (!scrollToHash(u.hash)) scrollTop(0);
    lastY = window.scrollY;

    // clips that loop like GIFs
    Array.prototype.forEach.call(next.querySelectorAll("video[autoplay]"), function (v) {
      v.muted = true;
      var p = v.play && v.play();
      if (p && p.catch) p.catch(function () { /* the visitor asked for less motion */ });
    });

    // scripts this page needs: start the ones already here (the rest start when they load)
    starts.forEach(run);
    warm(doc);

    // keyboard and screen reader users land at the top of the new page
    if (!how.quiet) {
      try { next.focus({ preventScroll: true }); } catch (e) { next.focus(); }
    }
    document.dispatchEvent(new CustomEvent("pagechange", { detail: { url: u.href } }));
  }

  // Where you are on the page. Not updated while the menu is open: closing it
  // puts focus back on the menu button at the top, which scrolls the page there.
  var lastY = window.scrollY;
  function state() {
    return { gg: 1, y: lastY };
  }

  // Swap to a page. Resolves once it's on screen; anything that fails opens it normally.
  function go(href, how) {
    how = how || {};
    if (!swappable(href)) { location.href = href; return new Promise(function () {}); }
    return load(href).then(function (doc) {
      swap(doc, href, { push: how.push !== false, quiet: how.quiet });
    }, function () {
      if (how.fallback) how.fallback();
      location.href = href;
      return new Promise(function () {});
    });
  }

  if (ok) {
    history.scrollRestoration = "manual";
    try { history.replaceState(state(), ""); } catch (e) { /* history unavailable */ }

    // plain clicks on links to other pages (the warp handles its own first)
    window.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest("a[href]") : null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      if (!swappable(a.href)) return;
      if (key(a.href) === here) {
        // a link to this same page: scroll up instead of reloading (#links work as usual)
        if (!new URL(a.href, location.href).hash) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }
        return;
      }
      e.preventDefault();
      go(a.href);
    });

    // remember where you were, so Back puts you there again
    var saving = 0;
    window.addEventListener("scroll", function () {
      if (document.documentElement.classList.contains("menu-open")) return;
      lastY = window.scrollY;
      clearTimeout(saving);
      saving = setTimeout(function () {
        try { history.replaceState(Object.assign({}, history.state || {}, state()), ""); } catch (e) { /* history unavailable */ }
      }, 150);
    }, { passive: true });

    window.addEventListener("popstate", function (e) {
      if (key(location.href) === here) { scrollToHash(location.hash); return; } // only the #part changed
      var y = e.state && e.state.gg ? e.state.y : 0;
      if (window.ggWarpKit && window.ggWarpKit.isBusy()) { location.reload(); return; }
      load(location.href).then(function (doc) {
        swap(doc, location.href, { push: false, y: y });
      }, function () { location.reload(); });
    });

    // get the next page ready while the pointer is on its link
    document.addEventListener("pointerover", function (e) {
      var a = e.target.closest ? e.target.closest("a[href]") : null;
      if (a && swappable(a.href) && key(a.href) !== here) load(a.href).catch(function () {});
    }, { passive: true });
  }

  window.ggPages = {
    on: ok,
    page: page,
    go: go,
    load: function (href) { return swappable(href) ? load(href) : Promise.reject(new Error("not swappable")); },
    swappable: swappable,
    here: function () { return here; }
  };
})();
