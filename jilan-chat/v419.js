/* =====================================================================
   Jilan Chat v4.19 (2026-11-29)
   1) Colour themes: Settings > Chats > Colour theme
        Ocean Sunset (default) · Fresh Mint · Royal Candy · Classic
      Saved on this phone only (localStorage "jc_colorTheme").
      Works with Light / Dark / System and with the chat wallpapers
      (theme wallpaper shows only while wallpaper = Default).
   2) WhatsApp-style call screen (call-theme.css) follows the chosen theme.
   ===================================================================== */
(function () {
  "use strict";
  var JC = window.JC = window.JC || {};
  function $(id) { return document.getElementById(id); }
  var KEY = "jc_colorTheme";
  JC.COLOR_THEMES = {
    a: { name: "Ocean Sunset", bar: "#1f7ae0", barDark: "#0f3f82" },
    b: { name: "Fresh Mint", bar: "#0e9fa8", barDark: "#0a5a63" },
    c: { name: "Royal Candy", bar: "#4338ca", barDark: "#26206e" },
    classic: { name: "Classic", bar: "#ffffff", barDark: "#111b21" }
  };
  JC.DEFAULT_COLOR_THEME = "a";
  JC.getColorTheme = function () {
    var v = null;
    try { v = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { v = null; }
    return JC.COLOR_THEMES[v] ? v : JC.DEFAULT_COLOR_THEME;
  };
  JC.applyColorTheme = function () {
    var t = JC.getColorTheme(), root = document.documentElement;
    ["a", "b", "c"].forEach(function (k) { root.classList.toggle("th-" + k, k === t); });
    root.setAttribute("data-color-theme", t);
    try {
      var m = document.querySelector('meta[name="theme-color"]');
      if (!m) { m = document.createElement("meta"); m.name = "theme-color"; document.head.appendChild(m); }
      var d = root.classList.contains("dark");
      m.content = d ? JC.COLOR_THEMES[t].barDark : JC.COLOR_THEMES[t].bar;
    } catch (e) {}
    syncUi();
    return t;
  };
  JC.setColorTheme = function (t) {
    if (!JC.COLOR_THEMES[t]) return false;
    try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) {}
    JC.applyColorTheme();
    return true;
  };
  function syncUi() {
    var t = JC.getColorTheme();
    Array.prototype.forEach.call(document.querySelectorAll("[data-color-opt]"), function (b) {
      b.classList.toggle("on", b.getAttribute("data-color-opt") === t);
    });
  }
  // Light/Dark changes must keep the colour theme (and its status-bar colour)
  function wrapApplyTheme() {
    if (!JC.applyTheme || JC.applyTheme._v419) return;
    var orig = JC.applyTheme;
    JC.applyTheme = function () { var r = orig.apply(this, arguments); try { JC.applyColorTheme(); } catch (e) {} return r; };
    JC.applyTheme._v419 = true;
  }
  // status-bar colour: older code resets it to white/black; keep it on the theme colour
  function wantedBar() { var t = JC.getColorTheme(); return document.documentElement.classList.contains("dark") ? JC.COLOR_THEMES[t].barDark : JC.COLOR_THEMES[t].bar; }
  function fixBar() {
    var m = document.querySelector('meta[name="theme-color"]'); if (!m) return;
    var w = wantedBar(); if (m.content !== w) m.content = w;
  }
  try {
    if (window.MutationObserver) {
      new MutationObserver(fixBar).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      new MutationObserver(fixBar).observe(document.head, { attributes: true, subtree: true, childList: true, attributeFilter: ["content"] });
    }
  } catch (e) {}
  wrapApplyTheme();
  JC.applyColorTheme();
  document.addEventListener("DOMContentLoaded", function () {
    wrapApplyTheme();
    JC.applyColorTheme();
    var box = $("colorThemeRow");
    if (box) box.addEventListener("click", function (e) {
      var t = e.target;
      while (t && t !== box && !(t.getAttribute && t.getAttribute("data-color-opt"))) t = t.parentNode;
      if (!t || t === box) return;
      e.stopPropagation();
      if (JC.setColorTheme(t.getAttribute("data-color-opt")) && JC.toast) JC.toast(JC.COLOR_THEMES[t.getAttribute("data-color-opt")].name + " theme");
    });
    // the dark-mode toggle elsewhere may run after us; re-sync shortly after
    setTimeout(JC.applyColorTheme, 400);
  });
})();
