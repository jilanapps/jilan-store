/* ja-v2318.js — 2026-12-27 (web 2.3.18, loaded LAST)
   Dr Asif: "Jilan Assistant to theek se sunta hi nahi hai" +
   "Chat auto scroll neeche rakho, scroll na karna pare."
   Mic fix (web layer, app loads this live):
   - Auto voice language now starts in Urdu (ur-PK) when the user has
     never successfully spoken English — before, an English app listened
     in en-IN first, so Urdu speech was garbled / no-match.
   - Clear feedback while listening: red mic + "Sun raha hun… bolen"
     (Urdu + English) on the Voice screen and in the AI-chat box.
   - Auto-retry: no-speech / no-match / mic-busy / server errors restart
     listening by themselves (same language first, then the other
     language in Auto mode) with a visible "dobara sun raha hun" note,
     instead of stopping after one failure. Busy-mic retry also works
     every time now (the old counter was never reset for the orb mic).
   - TTS is stopped before listening so Jilan's own voice does not
     block / confuse the mic.
   - window.onVoicePartial / onVoiceLevel hooks ready for a future
     native build that sends live words / mic level.
   Chat fix:
   - AI chat stays pinned to the bottom: new message, streaming text,
     image load, keyboard resize and entering the chat all scroll to
     the end automatically. */
(function () {
  "use strict";
  var WEBV = "2.3.18";
  var hasWin = typeof window !== "undefined";
  var hasDoc = typeof document !== "undefined";
  if (hasWin) {
    window.JA_WEBV = WEBV;
    var verLine = function () { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} };
    if (hasDoc) [500, 2000, 5000, 9000].forEach(function (t) { setTimeout(verLine, t); });
  }
  function $(id) { try { return hasDoc ? document.getElementById(id) : null; } catch (e) { return null; } }
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function uiUrdu() { try { return (typeof uiLang === "function" && uiLang() === "ur"); } catch (e) { return false; } }
  function T(en, ur) { return uiUrdu() ? ur : en; }

  /* ================= mic: Urdu first + feedback + auto-retry ================= */
  var attempts = 0, restarting = false, cancelled = false, finalizing = false, token = 0, heardPartial = false;

  function explicitVin() { try { return (typeof vinMode === "function") ? vinMode() : (ls("ja_vinlang") || "auto"); } catch (e) { return "auto"; } }
  function ensureUrduFirst() {
    try {
      if (explicitVin() !== "auto") return;
      if (uiUrdu()) { vLang = "ur-PK"; return; }
      /* never spoken successfully yet -> Urdu first (Dr Asif / PK users).
         Once English works, ja_vlast=en-IN is saved and respected. */
      if (!ls("ja_vlast")) vLang = "ur-PK";
    } catch (e) {}
  }
  function langName(l) { return l === "ur-PK" ? T("Urdu", "اردو") : l === "hi-IN" ? "Hindi" : T("English", "انگریزی"); }
  function showListening() {
    var l = "en-IN"; try { l = vLang || l; } catch (e) {}
    var msg = "🔴 " + T("Listening… speak (" + langName(l) + ")", "سن رہا ہوں… بولیں (" + langName(l) + ")");
    var ms = $("micState"); if (ms) ms.textContent = msg;
    var mic = $("aiMic"); if (mic) mic.classList.add("jaRec");
    var inp = $("aiInp");
    try { if (inp && typeof voiceMode !== "undefined" && voiceMode === "aichat") inp.setAttribute("placeholder", msg); } catch (e) {}
    var big = $("micBig"); if (big) big.classList.add("lis");
  }
  function clearListeningLook() {
    var mic = $("aiMic"); if (mic) mic.classList.remove("jaRec");
  }
  function note(msg) {
    var ms = $("micState"); if (ms) ms.textContent = msg;
    try {
      if (typeof voiceMode !== "undefined" && voiceMode === "aichat" && hasWin && window.jaChatNote) { window.jaChatNote(msg); return; }
    } catch (e) {}
    try { if (typeof vout === "function") vout('<div class="note">🎙️ ' + msg + "</div>"); } catch (e) {}
    try { if (typeof toast === "function") toast(msg, "warn"); } catch (e) {}
  }

  /* pure retry plan (unit-testable): attempt = failures so far in this tap */
  function plan(code, attempt, lang, vin) {
    code = String(code);
    var busy = code === "5" || code === "8" || code === "11" || code === "3";
    var noHear = code === "6" || code === "7" || code === "empty";
    var langBad = code === "12" || code === "13";
    var server = code === "4" || code === "1" || code === "2";
    if (!busy && !noHear && !langBad && !server) return { retry: false };
    if (attempt >= 2) return { retry: false };
    var to = lang;
    if (langBad) to = lang === "ur-PK" ? "hi-IN" : "ur-PK";
    else if (attempt === 1 && !busy && vin === "auto") to = lang === "ur-PK" ? "en-IN" : "ur-PK";
    return { retry: true, lang: to, delay: busy ? 900 : 550, busy: busy };
  }
  if (hasWin) window.jaMic2318 = { plan: plan, version: WEBV };

  function inConvo() { try { return typeof convo !== "undefined" && convo && convo.on; } catch (e) { return false; } }

  function doRetry(code) {
    if (cancelled || finalizing || inConvo()) return false;
    var lang = "ur-PK"; try { lang = vLang || lang; } catch (e) {}
    var p = plan(code, attempts, lang, explicitVin());
    if (!p.retry) return false;
    attempts++;
    var my = ++token, mode = "cmd";
    try { mode = voiceMode; } catch (e) {}
    try { if (typeof resetVoiceUI === "function") resetVoiceUI(); } catch (e) {}
    try { listening = false; } catch (e) {}
    try { vLang = p.lang; } catch (e) {}
    note(p.busy
      ? T("Mic was busy — listening again, please speak…", "مائیک مصروف تھا — دوبارہ سن رہا ہوں، بولیں…")
      : T("Didn't catch that — listening again in " + langName(p.lang) + ", please say it again…",
          "سمجھ نہیں آیا — " + langName(p.lang) + " میں دوبارہ سن رہا ہوں، پھر بولیں…"));
    setTimeout(function () {
      if (cancelled || my !== token) return;
      try { voiceMode = mode; } catch (e) {}
      restarting = true;
      try { startVoice(); } catch (e) {}
      restarting = false;
    }, p.delay);
    return true;
  }
  function finalFail(code) {
    finalizing = true; attempts = 0; clearListeningLook();
    var msg = (code === "5" || code === "8" || code === "3")
      ? T("Mic is busy — close any recorder or call, then tap the mic again.", "مائیک مصروف ہے — ریکارڈر یا کال بند کر کے دوبارہ مائیک دبائیں۔")
      : (code === "12" || code === "13")
        ? T("This phone can't recognise Urdu speech — add Urdu in Google voice typing, then try again.", "یہ فون اردو آواز نہیں پہچانتا — گوگل وائس ٹائپنگ میں اردو شامل کر کے دوبارہ کوشش کریں۔")
        : T("Couldn't hear — tap the mic and speak close to the phone.", "سنائی نہیں دیا — مائیک دبا کر فون کے قریب بولیں۔");
    try { if (_vf) { _vf(msg); finalizing = false; return; } } catch (e) {}
    note(msg); finalizing = false;
  }

  var _sv = null;
  try { _sv = (typeof startVoice === "function") ? startVoice : null; } catch (e) {}
  if (_sv) {
    var wrappedStart = function () {
      if (!restarting) { attempts = 0; cancelled = false; token++; heardPartial = false; ensureUrduFirst(); }
      try { if (typeof stopSpeak === "function") stopSpeak(); } catch (e) {}
      showListening();
      var r = _sv.apply(this, arguments);
      /* inner code overwrites micState with plain "Listening… speak" */
      setTimeout(showListening, 60);
      setTimeout(showListening, 800);
      return r;
    };
    try { startVoice = wrappedStart; } catch (e) {}
    if (hasWin) window.startVoice = wrappedStart;
  }

  var _ve = null;
  try { _ve = (typeof onVoiceError === "function") ? onVoiceError : null; } catch (e) {}
  if (_ve) {
    var wrappedErr = function (c) {
      c = String(c);
      if (cancelled) { cancelled = false; attempts = 0; clearListeningLook(); return; }
      if (!inConvo() && doRetry(c)) return;
      if (!inConvo() && (c === "5" || c === "8" || c === "6" || c === "7" || c === "empty" || c === "12" || c === "13" || c === "3")) { finalFail(c); return; }
      attempts = 0; clearListeningLook();
      return _ve.apply(this, arguments);
    };
    try { onVoiceError = wrappedErr; } catch (e) {}
    if (hasWin) window.onVoiceError = wrappedErr;
  }

  /* browser recogniser + listen-timeout report through voiceFail */
  var _vf = null;
  try { _vf = (typeof voiceFail === "function") ? voiceFail : null; } catch (e) {}
  var wrappedVoiceFail = function (msg) {
    if (!finalizing && !cancelled && !inConvo() &&
        /didn'?t hear|no speech|kuch sunai|awaz nahi|stopped|ruk gaya|could not understand|samajh nahi/i.test(String(msg || ""))) {
      if (doRetry("6")) return;
      finalFail("6"); return;
    }
    attempts = 0; clearListeningLook();
    if (_vf) return _vf.apply(this, arguments);
    note(String(msg || ""));
  };
  if (_vf) {
    try { voiceFail = wrappedVoiceFail; } catch (e) {}
    if (hasWin) window.voiceFail = wrappedVoiceFail;
  }

  /* success resets the retry counter */
  ["onVoiceAlts", "onVoiceResult"].forEach(function (name) {
    try {
      var orig = (typeof window !== "undefined" && window[name]) || null;
      if (!orig) return;
      var w = function () { attempts = 0; cancelled = false; token++; clearListeningLook(); return orig.apply(this, arguments); };
      window[name] = w;
      if (name === "onVoiceAlts") { try { onVoiceAlts = w; } catch (e) {} }
      else { try { onVoiceResult = w; } catch (e) {} }
    } catch (e) {}
  });

  /* tap AI-chat mic again = cancel: never auto-retry after that */
  try {
    var aiMic = $("aiMic");
    if (aiMic) aiMic.addEventListener("click", function () {
      try { if (typeof listening !== "undefined" && listening) { cancelled = true; token++; attempts = 0; } } catch (e) {}
    }, true);
  } catch (e) {}

  /* live words / mic level (future native build sends these) */
  if (hasWin) {
    window.onVoicePartial = function (t) {
      t = String(t || "").trim(); if (!t) return;
      heardPartial = true;
      var ms = $("micState"); if (ms) ms.textContent = "🗣️ " + t;
      try {
        var inp = $("aiInp");
        if (inp && typeof voiceMode !== "undefined" && voiceMode === "aichat") { inp.value = t; inp.dispatchEvent(new Event("input")); }
      } catch (e) {}
    };
    var lastLvl = 0;
    window.onVoiceLevel = function (rms) {
      if (heardPartial || Date.now() - lastLvl < 900) return;
      if (+rms > 1.5) { lastLvl = Date.now(); var ms = $("micState"); if (ms) ms.textContent = "🔴 " + T("I can hear you… keep speaking", "آواز آ رہی ہے… بولتے رہیں"); }
    };
  }

  /* ================= chat: always pinned to the bottom ================= */
  function chatVisible() {
    try { if (typeof curTab !== "undefined" && curTab !== "s-ai") return false; } catch (e) {}
    var s = $("s-ai");
    return !s || s.classList.contains("on") || s.offsetParent !== null;
  }
  var scrollQueued = false;
  function scrollChatBottom() {
    if (!hasDoc || scrollQueued) return;
    scrollQueued = true;
    var run = function () {
      scrollQueued = false;
      if (!chatVisible()) return;
      try {
        var c = $("chat"); if (c) c.scrollTop = c.scrollHeight;
        var de = document.documentElement, b = document.body;
        var h = Math.max(de ? de.scrollHeight : 0, b ? b.scrollHeight : 0);
        window.scrollTo(0, h);
        var sc = document.scrollingElement; if (sc) sc.scrollTop = sc.scrollHeight;
      } catch (e) {}
    };
    if (hasWin && window.requestAnimationFrame) requestAnimationFrame(function () { requestAnimationFrame(run); });
    else setTimeout(run, 30);
  }
  if (hasWin) window.jaScrollChatBottom = scrollChatBottom;

  function hookScroll() {
    var c = $("chat"); if (!c || c.__v2318) return;
    c.__v2318 = 1;
    try { new MutationObserver(scrollChatBottom).observe(c, { childList: true, subtree: true, characterData: true }); } catch (e) {}
    /* images finish loading after render -> height grows -> pin again */
    c.addEventListener("load", scrollChatBottom, true);
    scrollChatBottom();
  }
  if (hasDoc) {
    hookScroll();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hookScroll);
    [400, 1200, 3000].forEach(function (t) { setTimeout(hookScroll, t); });
    window.addEventListener("resize", scrollChatBottom);
    try { if (window.visualViewport) window.visualViewport.addEventListener("resize", scrollChatBottom); } catch (e) {}
    var inp2 = $("aiInp");
    if (inp2) { inp2.addEventListener("focus", function () { setTimeout(scrollChatBottom, 250); setTimeout(scrollChatBottom, 600); }); }
    /* entering AI chat lands at the newest message */
    try {
      if (typeof go === "function" && !go.__v2318) {
        var _go = go;
        var wrappedGo = function () {
          var r = _go.apply(this, arguments);
          try { if (arguments[0] === "s-ai" || (typeof curTab !== "undefined" && curTab === "s-ai")) { hookScroll(); scrollChatBottom(); setTimeout(scrollChatBottom, 300); } } catch (e) {}
          return r;
        };
        wrappedGo.__v2318 = 1;
        go = wrappedGo; window.go = wrappedGo;
      }
    } catch (e) {}
  }
})();
