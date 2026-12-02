/*
 * Moves the underline in the header to the part of the site you're
 * looking at: Projects while the project list is on screen, Contact once
 * the footer comes up, and otherwise the page you're on (About, or
 * Projects on a project page).
 */
(function () {
  "use strict";

  var nav = document.querySelector(".site-nav");
  if (!nav) return;

  var links = nav.querySelectorAll("a");
  var byName = {};
  for (var i = 0; i < links.length; i++) {
    var href = links[i].getAttribute("href") || "";
    if (/#projects$/.test(href)) byName.projects = links[i];
    else if (/#contact$/.test(href)) byName.contact = links[i];
    else if (/\/about\/$/.test(href)) byName.about = links[i];
  }

  // The page itself, set by Jekyll with aria-current
  var base = nav.querySelector("a[aria-current]");
  var projects = document.getElementById("projects");
  var footer = document.getElementById("contact");
  var current = null;
  var ticking = false;
  var held = null;     // link that was just clicked
  var holdTimer = 0;

  function set(link) {
    if (link === current) return;
    if (current) current.classList.remove("is-active");
    if (link) link.classList.add("is-active");
    current = link;
  }

  function update() {
    ticking = false;
    var h = window.innerHeight;
    var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (footer && (atBottom || footer.getBoundingClientRect().top < h * 0.6)) {
      set(byName.contact);
      return;
    }
    if (projects) {
      var r = projects.getBoundingClientRect();
      if (r.top < h * 0.4 && r.bottom > h * 0.4) {
        set(byName.projects);
        return;
      }
    }
    set(base);
  }

  // After a click, keep that link underlined until the smooth scroll
  // stops, so the underline doesn't flicker on the way there
  function release() {
    clearTimeout(holdTimer);
    holdTimer = setTimeout(function () { held = null; update(); }, 180);
  }

  function request() {
    if (held) { release(); return; }
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }

  nav.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (!a) return;
    held = a;
    set(a);
    clearTimeout(holdTimer);
    holdTimer = setTimeout(function () { held = null; update(); }, 900);
  });

  nav.classList.add("is-spying");
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  window.addEventListener("hashchange", request);
  update();
})();
