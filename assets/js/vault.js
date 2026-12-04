/*
 * The vault, the end of the security challenge. The passphrase is checked by
 * its SHA-256 hash, and the flag is only stored encrypted with it, so reading
 * this file doesn't give the answer away. (The clues are the robots file and
 * a comment in the page's source.)
 */
(function () {
  "use strict";

  var CHECK = "926b4d806e7188674b7bf9a05cad7efe03a6131650f4666121e0a29f67a9f951";
  var LOCKED = "0eed9adb5f95a785c3df77dc7d50b5b38255758588ef6962597e9ba7c520b77f3dd7";

  function sha256(text) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) { return new Uint8Array(buf); });
  }
  function hex(bytes) { return Array.prototype.map.call(bytes, function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function sfx(name, opt) { if (window.ggSound) window.ggSound.play(name, opt); }

  function start() {
    var form = document.querySelector("[data-vault-form]");
    if (!form || !window.crypto || !crypto.subtle) return null;
    var input = form.querySelector("input"), msg = document.querySelector("[data-vault-msg]");
    var won = document.querySelector("[data-vault-won]"), flagEl = document.querySelector("[data-vault-flag]"), box = document.querySelector("[data-vault]");
    var tries = 0;

    function unlock(pass) {
      sha256("vault-key:" + pass).then(function (key) {
        var bytes = LOCKED.match(/../g).map(function (h, i) { return parseInt(h, 16) ^ key[i % 32]; });
        var flag = new TextDecoder().decode(new Uint8Array(bytes));
        flagEl.textContent = flag;
        won.hidden = false;
        form.hidden = true;
        msg.textContent = "";
        box.classList.add("is-open");
        try { localStorage.setItem("gg-flag", flag); } catch (e) { /* private mode */ }
        sfx("granted"); setTimeout(function () { sfx("success"); }, 300);
      });
    }

    function onSubmit(e) {
      e.preventDefault();
      var pass = input.value.trim().toLowerCase();
      if (!pass) return;
      sha256("vault-check:" + pass).then(function (h) {
        if (hex(h) === CHECK) { unlock(pass); return; }
        tries++;
        sfx("error");
        box.classList.remove("is-denied"); void box.offsetWidth; box.classList.add("is-denied");
        var t = window.ggLang ? window.ggLang.t : function (en) { return en; };
        msg.textContent = t("ACCESS DENIED.", "ACCÈS REFUSÉ.") + (tries >= 3 ? t(" Hint: the answer is hidden in this page's source, and it's been scrambled twice.", " Indice\u00a0: la réponse est cachée dans le code source de cette page, et elle a été brouillée deux fois.") : "");
        input.select();
      });
    }
    form.addEventListener("submit", onSubmit);
    return function stop() { form.removeEventListener("submit", onSubmit); };
  }

  if (window.ggPages) window.ggPages.page(start);
  else start();
})();
