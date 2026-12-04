/* ===== Jilan Assistant v2.1 — calm UI layer =====
   Replaces emoji in the app chrome (nav, quick actions, tool tiles, buttons, titles, list icons)
   with one consistent set of line icons (currentColor). Pure presentation: no ids, handlers or
   features change. Works together with ja-i18n.js (keeps its source-text bookkeeping in sync). */
(function () {
  "use strict";
  var P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    check: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="m8 12.2 2.8 2.8L16.2 9"/>',
    checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.8 2.8L16.2 9"/>',
    alarm: '<path d="M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15.5 6 9"/><path d="M10.3 20.5a2 2 0 0 0 3.4 0"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2 2M9.5 2.5h5M18.5 6.5l1.5-1.5"/>',
    ai: '<path d="M12 3.5l1.8 4.9 4.9 1.8-4.9 1.8L12 16.9l-1.8-4.9-4.9-1.8 4.9-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    note: '<path d="M14 3.5H6.5a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V8z"/><path d="M14 3.5V8h4.5M8.5 12.5h7M8.5 16h4.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m20.5 15.5-4.5-4.5-8.5 8.5"/>',
    message: '<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.5L3.5 20.5l1-4.4A8.5 8.5 0 1 1 20.5 12z"/>',
    brain: '<path d="M9.5 4A3 3 0 0 0 6.5 7a3 3 0 0 0-2 5.2A3 3 0 0 0 6.5 17a3 3 0 0 0 3 3 2.5 2.5 0 0 0 2.5-2.5v-11A2.5 2.5 0 0 0 9.5 4zM14.5 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2 3 3 0 0 1-2 4.8 3 3 0 0 1-3 3 2.5 2.5 0 0 1-2.5-2.5"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M12 8v12.5M5.5 12v7.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V12M12 8S10.5 3.5 8 4.5 9 8 12 8zm0 0s1.5-4.5 4-3.5S15 8 12 8z"/>',
    pill: '<path d="M10.6 3.9a5 5 0 0 1 7.1 7.1l-6.7 6.7a5 5 0 0 1-7.1-7.1z"/><path d="m7.3 7.3 7.1 7.1"/>',
    save: '<path d="M5.5 3.5h10l3 3v12a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z"/><path d="M8 3.5V8h7V3.5M8 20.5v-6h8v6"/>',
    book: '<path d="M4.5 19V5.5a2 2 0 0 1 2-2h13v14h-13a2 2 0 0 0-2 2 2 2 0 0 0 2 2h13"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    volume: '<path d="M11 5 6.5 9H3.5v6h3L11 19z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    volx: '<path d="M11 5 6.5 9H3.5v6h3L11 19z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
    repeat: '<path d="m17 2.5 3.5 3.5L17 9.5"/><path d="M3.5 11V9.5a3.5 3.5 0 0 1 3.5-3.5h13.5M7 21.5 3.5 18 7 14.5"/><path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5"/>',
    camera: '<path d="M4.5 7.5h3l1.8-2.5h5.4l1.8 2.5h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
    send: '<path d="M12 19V5.5M5.5 12 12 5.5l6.5 6.5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    headphones: '<path d="M3.5 15v-3a8.5 8.5 0 0 1 17 0v3"/><path d="M3.5 15h3v5.5h-2a1 1 0 0 1-1-1zM20.5 15h-3v5.5h2a1 1 0 0 0 1-1z"/>',
    wifioff: '<path d="m3 3 18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.2-1.6M2 9.3a15 15 0 0 1 4.2-2.5M22 9.3A15 15 0 0 0 11 5.2M12 20h.01"/>',
    list: '<path d="M9 6.5h11.5M9 12h11.5M9 17.5h11.5M4 6.5h.01M4 12h.01M4 17.5h.01"/>',
    zap: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/>',
    shield: '<path d="M12 3 19.5 6v5.5c0 4.8-3.2 8-7.5 9.5-4.3-1.5-7.5-4.7-7.5-9.5V6z"/>',
    phone: '<path d="M5.5 3.5h3.5l2 5-2.5 1.5a11 11 0 0 0 5.5 5.5l1.5-2.5 5 2v3.5a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3.5 5.5a2 2 0 0 1 2-2z"/>',
    key: '<circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8 20.5 2.5M16.5 6.5l3 3M14 9l2 2"/>',
    folder: '<path d="M3.5 6.5a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/>',
    history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5"/><path d="M3.5 3.5v5h5M12 7.5V12l3 2"/>',
    refresh: '<path d="M20.5 12a8.5 8.5 0 0 1-14.5 6l-2.5-2.5M3.5 12A8.5 8.5 0 0 1 18 6l2.5 2.5M20.5 3.5v5h-5M3.5 20.5v-5h5"/>',
    play: '<path d="M7.5 4.5v15l12-7.5z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13.5h10L18 7M10 11v6M14 11v6"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    edit: '<path d="M4 20h4L19.5 8.5l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>',
    pin: '<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
    share: '<path d="M4.5 12.5v6a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-6M12 3.5v11.5M7.5 8 12 3.5 16.5 8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    flash: '<path d="M8 2.5h8l-1 6.5h-6zM9 9l1 12.5h4L15 9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
    bolt: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15.5 6 9"/><path d="M10.3 20.5a2 2 0 0 0 3.4 0"/>',
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.8l2.4 11.5h11l2-8H6.3"/>',
    fx: '<circle cx="12" cy="12" r="9"/><path d="M15 8.5c-.6-.9-1.7-1.5-3-1.5-1.9 0-3 1-3 2.3 0 3.2 6 1.8 6 5 0 1.3-1.2 2.4-3 2.4-1.4 0-2.6-.6-3.2-1.6M12 5.5V7M12 17v1.5"/>',
    doc: '<path d="M14 3.5H6.5a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V8z"/><path d="M14 3.5V8h4.5M8.5 13h7M8.5 16.5h7M8.5 9.5h2.5"/>',
    swap: '<path d="M7 4v16M3.5 7.5 7 4l3.5 3.5M17 20V4M13.5 16.5 17 20l3.5-3.5"/>',
    rotate: '<path d="M20.5 12a8.5 8.5 0 1 1-2.5-6l2.5 2.5"/><path d="M20.5 3.5v5h-5"/>',
    chevl: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    arrowr: '<path d="M4.5 12h15M13.5 6l6 6-6 6"/>',
    party: '<path d="M4 20.5 9 6l9 9z"/><path d="M14 4.5l.5-2M18.5 9.5l2-.5M16.5 6.5l2.5-2.5"/>'
  };
  var MAP = {
    "🏠": "home", "✅": "checkc", "☑": "check", "⏰": "alarm", "🔔": "bell", "🤖": "ai", "✨": "ai", "📝": "note", "🎙": "mic", "🎤": "mic",
    "🧰": "grid", "⏱": "timer", "⏲": "timer", "🎨": "image", "🖼": "image", "🧠": "brain", "🎂": "gift", "💍": "gift", "💊": "pill",
    "💬": "message", "💾": "save", "📖": "book", "⚙": "settings", "🔊": "volume", "🔉": "volume", "🔈": "volume", "🔇": "volx", "🔁": "repeat",
    "📷": "camera", "📸": "camera", "➤": "send", "🎯": "target", "🎧": "headphones", "📴": "wifioff", "📋": "list", "⚡": "zap", "🔐": "shield",
    "🔒": "shield", "📞": "phone", "🔑": "key", "📂": "folder", "📁": "folder", "🗂": "history", "🔄": "refresh", "▶": "play", "⏹": "stop",
    "📅": "calendar", "📆": "calendar", "🗑": "trash", "✕": "x", "❌": "x", "✖": "x", "✎": "edit", "✏": "edit", "⧉": "copy", "📌": "pin",
    "🔎": "search", "🔍": "search", "📤": "share", "🌐": "globe", "🌤": "sun", "☀": "sun", "🔦": "flash", "👤": "user", "ℹ": "info",
    "🎉": "party", "🛒": "cart", "💱": "fx", "📄": "doc", "⇅": "swap", "↻": "rotate", "◀": "chevl", "←": "chevl", "→": "arrowr", "▶️": "play", "🗺": "pin", "🧮": "grid", "💡": "info", "🌅": "sun", "🌇": "sun", "🌙": "sun", "📶": "wifioff", "🔵": "info", "😴": "info", "🎛": "settings", "📱": "phone", "📍": "pin", "🗣": "mic", "🧹": "trash", "📲": "share", "🛡": "shield"
  };
  var EMO = /^(\s*)((?:[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{25A0}-\u{25FF}\u{29C9}\u{2139}])(?:\u{FE0F}|\u{200D}[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}])*)\s*/u;
  var EMO_END = /\s*((?:[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}])(?:\u{FE0F})?)\s*$/u;
  function key(e) { return String(e).replace(/[\u{FE0F}\u{200D}]/gu, "").replace(/[\u{1F3FB}-\u{1F3FF}]/gu, "").slice(0, 2); }
  function nameFor(e) { var k = key(e); return MAP[k] || MAP[k.slice(0, 1)] || MAP[Array.from(k)[0]] || null; }
  function svg(n) { return '<svg class="svi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (P[n] || P.info) + "</svg>"; }
  function mkI(n) { var i = document.createElement("i"); i.className = "ic"; i.setAttribute("data-ic", n); i.innerHTML = svg(n); return i; }
  function setNode(n, v) { n.nodeValue = v; if (n.__src != null) { n.__src = n.__src.replace(EMO, "$1").replace(EMO_END, ""); } n.__tr = v; }

  // element whose whole text is one emoji/symbol → icon only
  function iconOnly(el) {
    var t = (el.textContent || "").trim(); if (!t || t.length > 4 || /[A-Za-z0-9\u0600-\u06FF]/.test(t)) return false;
    var n = nameFor(t); if (!n) return false;
    el.innerHTML = svg(n); el.classList.add("has-svi"); return true;
  }
  function firstText(el) { for (var c = el.firstChild; c; c = c.nextSibling) { if (c.nodeType === 3) { if (c.nodeValue.trim()) return c; } else if (!(c.nodeType === 1 && (c.tagName === "I" && c.classList.contains("ic")))) return null; } return null; }
  function lastText(el) { for (var c = el.lastChild; c; c = c.previousSibling) { if (c.nodeType === 3) { if (c.nodeValue.trim()) return c; } else return null; } return null; }
  function lead(el) {
    if (iconOnly(el)) return;
    var n = firstText(el); if (n) {
      var m = n.nodeValue.match(EMO);
      if (m) { var nm = nameFor(m[2]); setNode(n, m[1] + n.nodeValue.slice(m[0].length)); if (nm && !(n.previousSibling && n.previousSibling.nodeType === 1 && n.previousSibling.classList && n.previousSibling.classList.contains("ic"))) el.insertBefore(mkI(nm), n); }
    }
    var l = lastText(el); if (l) {
      var m2 = l.nodeValue.match(EMO_END);
      if (m2 && l.nodeValue.trim().length > m2[0].trim().length) { var nm2 = nameFor(m2[1]); setNode(l, l.nodeValue.slice(0, l.nodeValue.length - m2[0].length)); if (nm2) { var i2 = mkI(nm2); i2.classList.add("end"); el.appendChild(i2); } }
    }
  }
  var SEL_LEAD = "h3, h4, .btn, .seg button, .chip, .greet, #toolTitle, label.btn, .cmd > b, .alert > b, .stat span, .tile .k";
  var SEL_ONLY = "span.e, span.ic, .iconbtn, #micBig";
  var busy = false;
  function decorate() {
    if (busy) return; busy = true;
    try {
      document.querySelectorAll(SEL_ONLY).forEach(function (el) { if (!el.querySelector("svg")) iconOnly(el); });
      document.querySelectorAll(SEL_LEAD).forEach(function (el) { if (el.closest(".msg")) return; lead(el); });
      document.querySelectorAll("i.ic[data-ic]").forEach(function (el) { if (!el.firstChild) el.innerHTML = svg(el.getAttribute("data-ic")); });
    } catch (e) { console.warn("ui21", e); }
    busy = false;
  }
  var pend = 0;
  function sched() { if (pend) return; pend = (window.requestAnimationFrame || setTimeout)(function () { pend = 0; decorate(); }); }
  window.JAUI = { decorate: decorate, svg: svg, icon: nameFor };
  decorate();
  try { new MutationObserver(function () { if (!busy) sched(); }).observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
})();

/* v2.1.2: Play Protect-safe build — no SMS (Find my phone) and no accessibility (voice end-call) */
(function () {
  let ni = {}; try { ni = JSON.parse((typeof N !== "undefined" && N.call("nativeInfo")) || "{}") || {}; } catch (e) {}
  const noA11y = !!ni.noA11y; window.JA212 = { noA11y: noA11y };
  if (noA11y) {
    try { const i = PERMS.findIndex(p => p.k === "a11y"); if (i >= 0) PERMS.splice(i, 1); } catch (e) {}
    const b = document.getElementById("a11yBtn"); const c = b && b.closest(".card"); if (c) c.classList.add("hidden");
  }
})();

/* v2.1.2: Appearance — Light (default) / Dark / Follow phone */
(function () {
  const s = document.getElementById("themeSel"); if (!s || !window.JATheme) return;
  s.value = JATheme.get();
  s.onchange = function () { JATheme.set(s.value); try { if (typeof toast === "function") toast("Appearance: " + s.options[s.selectedIndex].text, "ok"); } catch (e) {} };
  JATheme.apply();
})();
