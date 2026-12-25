/**
 * Clinic Network — Arabic / English language switch (prototype)
 * Arabic pages live at the site root; English pages live under /en/.
 * The switch preserves the current page, query string and hash.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "clinic_ui_lang";

  function currentLang() {
    return (document.documentElement.lang || "ar").toLowerCase().indexOf("ar") === 0 ? "ar" : "en";
  }

  function toggleTarget(fromLang) {
    var p = window.location.pathname;
    var search = window.location.search || "";
    var hash = window.location.hash || "";
    var isEn = /\/en\/[^/]*$/.test(p);
    if (fromLang === "ar") {
      if (isEn) return p + search + hash;
      var lastSlash = p.lastIndexOf("/");
      var dir = p.slice(0, lastSlash + 1);
      var file = p.slice(lastSlash + 1) || "index.html";
      return dir + "en/" + file + search + hash;
    }
    if (isEn) return p.replace(/\/en\/([^/]*)$/, "/$1") + search + hash;
    return p + search + hash;
  }

  function mount() {
    if (document.querySelector("[data-lang-switch]")) return;
    var lang = currentLang();
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lang-switch-btn";
    btn.setAttribute("data-lang-switch", "");
    btn.setAttribute("aria-label", lang === "ar" ? "Switch language to English" : "التبديل إلى اللغة العربية");
    btn.title = lang === "ar" ? "Switch to English" : "التبديل إلى العربية";
    btn.innerHTML =
      '<i class="bi bi-translate" aria-hidden="true"></i><span>' +
      (lang === "ar" ? "English" : "العربية") +
      "</span>";
    btn.addEventListener("click", function () {
      var targetLang = lang === "ar" ? "en" : "ar";
      try { localStorage.setItem(STORAGE_KEY, targetLang); } catch (err) { /* ignore */ }
      window.location.href = toggleTarget(lang);
    });
    document.body.appendChild(btn);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
