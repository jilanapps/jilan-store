/* Jilan Assistant web 2.2.6
   - AI chat mic: visible listening state, live text, auto-send, tap again = stop, short reasons in the chat, one auto-retry when the mic is busy
   - generated images kept after reopening (last 20, compressed, IndexedDB)
   - full-screen AI chat (no bottom nav), back arrow + Home in the chats drawer, Android Back returns Home
   - Memory item in the ⋮ menu; offline line in the chat */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function ul() { try { return uiLang(); } catch (e) { return "en"; } }
  function T(en, ur) { return ul() === "ur" ? ur : en; }
  function br() { try { return hasBridge(); } catch (e) { return false; } }
  function nfn(n) { try { return br() && N.fn(n); } catch (e) { return false; } }

  /* ================= 1) AI chat mic ================= */
  var av = { on: false, cancel: false, tries: 0, ltries: 0 };
  var mic = $("aiMic"), inp = $("aiInp"), PH0 = null;
  function setRec(on) {
    av.on = !!on;
    mic = $("aiMic"); inp = $("aiInp");
    if (mic) { mic.classList.toggle("jaRec", av.on); mic.setAttribute("aria-label", av.on ? T("Stop listening", "سننا بند کریں") : T("Speak", "بولیں")); }
    if (inp) {
      if (PH0 === null || (!av.on && !/listening|سن رہا/i.test(inp.getAttribute("placeholder") || ""))) PH0 = inp.getAttribute("placeholder") || T("Ask anything", "کچھ بھی پوچھیں");
      inp.setAttribute("placeholder", av.on ? T("Listening… speak", "سن رہا ہوں… بولیں") : PH0);
      if (!av.on && /listening|سن رہا/i.test(PH0)) { PH0 = T("Ask anything", "کچھ بھی پوچھیں"); inp.setAttribute("placeholder", PH0); }
    }
    document.body.classList.toggle("jaAiRec", av.on);
  }
  function chatNote(msg) {
    var c = $("chat"); if (!c) return;
    var old = c.querySelector(".jaVNote"); if (old) old.remove();
    var d = document.createElement("div"); d.className = "jaVNote"; d.setAttribute("dir", "auto"); d.setAttribute("role", "status"); d.textContent = msg;
    c.appendChild(d); c.scrollTop = c.scrollHeight;
    setTimeout(function () { try { d.remove(); } catch (e) {} }, 9000);
  }
  window.jaChatNote = chatNote;
  function reason(c) {
    switch (String(c)) {
      case "1": case "2": return T("Voice needs internet here — check your connection.", "آواز کے لیے انٹرنیٹ چاہیے — کنکشن چیک کریں۔");
      case "3": return T("The mic is busy — close any recorder or call and try again.", "مائیک مصروف ہے — ریکارڈر یا کال بند کر کے دوبارہ کوشش کریں۔");
      case "4": case "11": return T("Google speech service is busy — try again.", "گوگل اسپیچ سروس مصروف ہے — دوبارہ کوشش کریں۔");
      case "5": case "8": return T("The mic was busy — tap the mic again.", "مائیک مصروف تھا — دوبارہ مائیک دبائیں۔");
      case "6": return T("Didn't hear anything — tap the mic and speak.", "کچھ سنائی نہیں دیا — مائیک دبا کر بولیں۔");
      case "12": case "13": return T("This phone can't recognise that language — add Urdu in Google voice typing.", "یہ فون یہ زبان نہیں پہچانتا — گوگل وائس ٹائپنگ میں اردو شامل کریں۔");
      case "unavailable": return T("Speech service missing — install or enable the Google app.", "اسپیچ سروس موجود نہیں — گوگل ایپ انسٹال یا آن کریں۔");
      default: return T("Couldn't understand — please speak again.", "سمجھ نہیں آیا — دوبارہ بولیں۔");
    }
  }
  function freeMic() { try { stopSpeak(); } catch (e) {} try { if (nfn("voskPause")) N.call("voskPause"); } catch (e) {} }
  function aiListen() { voiceMode = "aichat"; setRec(true); try { startVoice(); } catch (e) { setRec(false); chatNote(reason("x")); } }
  if (mic) mic.onclick = function () {
    if (av.on) {
      av.cancel = true;
      try { if (recog && recog.abort) recog.abort(); } catch (e) {}
      try { if (nfn("stopVoice")) N.call("stopVoice"); } catch (e) {}
      try { resetVoiceUI(); } catch (e) {}
      voiceMode = "cmd"; setRec(false); return;
    }
    freeMic(); av.cancel = false; av.tries = 0; av.ltries = 0;
    try { listening = false; } catch (e) {}
    aiListen();
  };
  // live words (browser recogniser shows them in #micState)
  try {
    var ms = $("micState");
    if (ms && window.MutationObserver) new MutationObserver(function () {
      if (!av.on) return; var t = ms.textContent || "";
      if (/^🗣/.test(t)) { var i = $("aiInp"); if (i) { i.value = t.replace(/^🗣\uFE0F?\s*/, ""); try { i.dispatchEvent(new Event("input")); } catch (e) {} } }
    }).observe(ms, { childList: true, characterData: true, subtree: true });
  } catch (e) {}
  // results: ignore after Stop; clear the listening look
  var _va = window.onVoiceAlts, _vr = window.onVoiceResult;
  window.onVoiceAlts = onVoiceAlts = function () { if (av.cancel) return; if (av.on) setRec(false); return _va.apply(this, arguments); };
  window.onVoiceResult = onVoiceResult = function () { if (av.cancel) return; if (av.on) setRec(false); return _vr.apply(this, arguments); };
  var _rv = window.resetVoiceUI || resetVoiceUI;
  window.resetVoiceUI = resetVoiceUI = function () { var r = _rv.apply(this, arguments); if (av.on) setRec(false); return r; };
  // listen timeout etc. for the AI chat → short line in the chat, not on the Voice screen
  var _vf = window.voiceFail || voiceFail;
  window.voiceFail = voiceFail = function (msg) {
    if (voiceMode === "aichat" || av.on) { try { _rv(); } catch (e) {} setRec(false); voiceMode = "cmd"; if (!av.cancel) chatNote(String(msg || reason("6"))); av.cancel = false; return; }
    return _vf.apply(this, arguments);
  };
  var _ve = window.onVoiceError || onVoiceError;
  window.onVoiceError = onVoiceError = function (c) {
    c = String(c);
    if (av.cancel) { av.cancel = false; try { _rv(); } catch (e) {} setRec(false); return; }
    var aic = voiceMode === "aichat" || av.on;
    // mic still held by the phone voice / wake word → free it and try once more
    if ((c === "5" || c === "8" || c === "11") && av.tries < 1) {
      av.tries++; freeMic(); var vm = voiceMode;
      try { _rv(); } catch (e) {} try { listening = false; } catch (e) {}
      setTimeout(function () {
        try { if (typeof convo !== "undefined" && convo.on) { convoListen(); return; } } catch (e) {}
        voiceMode = vm; if (aic) aiListen(); else startVoice();
      }, 400);
      return;
    }
    if (!aic) return _ve.apply(this, arguments);
    if (c === "perm" || c === "9") { try { _rv(); } catch (e) {} setRec(false); voiceMode = "cmd"; chatNote(T("Allow the microphone so Jilan can hear you.", "مائیک کی اجازت دیں تاکہ جیلان آپ کو سن سکے۔")); try { askMic(); } catch (e) {} return; }
    // no match / timeout / language not supported → once more in the other language
    if ((c === "7" || c === "6" || c === "empty" || c === "12" || c === "13") && av.ltries < 1) {
      av.ltries++; try { _rv(); } catch (e) {}
      var to = (c === "12" || c === "13") ? (vLang === "ur-PK" ? "hi-IN" : "ur-PK") : (vLang === "ur-PK" ? "en-IN" : "ur-PK");
      vLang = to;
      chatNote(c === "6" ? T("Didn't hear anything — speak now…", "کچھ سنائی نہیں دیا — اب بولیں…") : (to === "ur-PK" ? T("Didn't catch that — listening in Urdu, please say it again…", "سمجھ نہیں آیا — اردو میں سن رہا ہوں، دوبارہ بولیں…") : T("Didn't catch that — please say it again…", "سمجھ نہیں آیا — دوبارہ بولیں…")));
      setTimeout(function () { if (!av.cancel) { freeMic(); try { listening = false; } catch (e) {} aiListen(); } }, 450);
      return;
    }
    try { _rv(); } catch (e) {} setRec(false); voiceMode = "cmd";
    if (c === "unavailable") { chatNote(reason(c)); return; }
    chatNote(reason(c));
  };
  // wrappers above chain on the earlier ones (v201 language retry, v214 diagnostics) only for non-AI voice

  /* ================= 2) keep generated images ================= */
  var DBP = null, saved = {};
  function db() {
    if (DBP) return DBP;
    DBP = new Promise(function (res, rej) {
      try { var r = indexedDB.open("ja_imgs", 1); r.onupgradeneeded = function () { r.result.createObjectStore("imgs", { keyPath: "id" }); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; } catch (e) { rej(e); }
    });
    return DBP;
  }
  function tx(d, mode) { return d.transaction("imgs", mode).objectStore("imgs"); }
  function req(r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
  function compress(g) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () {
        var max = 1024, q = 0.8, u = "";
        for (var k = 0; k < 8; k++) {
          var sc = Math.min(1, max / Math.max(im.width, im.height)), cv = document.createElement("canvas");
          cv.width = Math.max(1, Math.round(im.width * sc)); cv.height = Math.max(1, Math.round(im.height * sc));
          var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
          u = cv.toDataURL("image/jpeg", q);
          if (u.length * 0.75 <= 155000) break;
          if (q > 0.55) q -= 0.1; else { max = Math.round(max * 0.8); q = 0.72; }
        }
        res(u ? { mime: "image/jpeg", data: u.split(",")[1] } : null);
      };
      im.onerror = function () { res(null); };
      im.src = "data:" + (g.mime || "image/png") + ";base64," + g.data;
    });
  }
  var busy = false;
  async function persist() {
    if (busy || typeof genImgs === "undefined") return; busy = true;
    try {
      var ids = Object.keys(genImgs).filter(function (id) { return !saved[id] && genImgs[id] && genImgs[id].data; });
      if (ids.length) {
        var d = await db();
        for (var i = 0; i < ids.length; i++) {
          var id = ids[i]; saved[id] = 1;
          var c = await compress(genImgs[id]); if (!c) continue;
          await req(tx(d, "readwrite").put({ id: id, mime: c.mime, data: c.data, ts: Date.now() }));
        }
        var all = await req(tx(d, "readonly").getAll());
        all.sort(function (a, b) { return b.ts - a.ts; });
        for (var j = 20; j < all.length; j++) await req(tx(d, "readwrite").delete(all[j].id));
      }
    } catch (e) {}
    busy = false;
  }
  window.jaPersistImgs = persist;
  async function loadImgs() {
    try {
      if (typeof genImgs === "undefined" || !window.indexedDB) return;
      var d = await db(), all = await req(tx(d, "readonly").getAll()), n = 0;
      all.forEach(function (r) { saved[r.id] = 1; if (!genImgs[r.id]) { genImgs[r.id] = { mime: r.mime, data: r.data }; n++; } });
      if (n) { try { renderChat(); } catch (e) {} }
    } catch (e) {}
  }
  var _sc = window.saveChat || saveChat;
  window.saveChat = saveChat = function (c) { var r = _sc.apply(this, arguments); if (c && c.some && c.some(function (m) { return m && m.gimg && !saved[m.gimg]; })) setTimeout(persist, 600); return r; };
  // drawer: switching to an older chat also needs the stored pictures
  setTimeout(loadImgs, 50);

  /* ================= 3) full-screen AI chat ================= */
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  var HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>';
  function goHome() { try { backTo = ""; } catch (e) {} try { go("s-home"); } catch (e) {} }
  function ensureBack() {
    var h = document.querySelector("#s-ai .card.aiCard > h3"); if (!h || h.querySelector(".jaBackBtn")) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "jaBackBtn jaChIcon"; b.setAttribute("aria-label", T("Back to Home", "واپس ہوم")); b.innerHTML = ARROW;
    b.onclick = function (e) { e.stopPropagation(); goHome(); };
    h.insertBefore(b, h.firstChild);
  }
  function ensureDrawerHome() {
    var dr = $("jaChDrawer"); if (!dr || dr.querySelector(".jaChHome")) return;
    var nb = $("jaChNew2"); if (!nb) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "jaChHome"; b.innerHTML = HOME + "<span>" + T("Home", "ہوم") + "</span>";
    b.onclick = function () { try { if (window.jaChats) jaChats.close(); } catch (e) {} goHome(); };
    nb.parentNode.insertBefore(b, nb);
  }
  function onAiCls() { var s = $("s-ai"); document.body.classList.toggle("jaOnAi", !!(s && s.classList.contains("on"))); }
  var _go = window.go || go;
  window.go = go = function () { var r = _go.apply(this, arguments); try { onAiCls(); ensureBack(); if (curTab !== "s-ai" && av.on) { av.cancel = true; setRec(false); } } catch (e) {} return r; };
  document.addEventListener("click", function () { setTimeout(function () { ensureDrawerHome(); addMemItem(); }, 0); }, true);
  var _jb = window.jaBack;
  window.jaBack = jaBack = function () {
    try {
      var dr = $("jaChDrawer"); if (dr && (dr.classList.contains("open") || dr.getAttribute("aria-hidden") === "false")) { try { jaChats.close(); } catch (e) { dr.classList.remove("open"); } return "1"; }
      var sh = document.querySelector(".jaSheet.open"); if (sh) { sh.classList.remove("open"); sh.setAttribute("aria-hidden", "true"); return "1"; }
      var mn = document.querySelector(".jaMenu.open"); if (mn) { mn.classList.remove("open"); return "1"; }
      if (typeof curTab !== "undefined" && curTab === "s-ai" && $("dlg").classList.contains("hidden")) { goHome(); return "1"; }
    } catch (e) {}
    return _jb ? _jb.apply(this, arguments) : "";
  };

  /* ================= 4) Memory in the ⋮ menu ================= */
  function addMemItem() {
    var m = document.querySelector(".jaMenu.open"); if (!m || m.querySelector(".jaMemItem")) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "jaMemItem"; b.textContent = T("Memory", "یادداشت");
    b.onclick = function (e) { e.stopPropagation(); m.classList.remove("open"); try { backTo = "s-ai"; } catch (x) {} try { go("s-more:memory"); } catch (x) {} };
    var ab = m.querySelector('[data-m="about"]'); if (ab) m.insertBefore(b, ab); else m.appendChild(b);
  }

  /* ================= 5) offline: one short line instead of silence ================= */
  var _ask = window.aiAsk || aiAsk;
  window.aiAsk = aiAsk = async function (text, img) {
    if (!navigator.onLine) {
      var line = T("No internet — AI needs internet.", "انٹرنیٹ نہیں — AI کے لیے انٹرنیٹ چاہیے۔");
      try { var ch = getChat(); ch.push({ r: "u", t: String(text || ""), img: !!img }); ch.push({ r: "a", t: line, err: true }); saveChat(ch); } catch (e) {}
      return { text: line, err: true };
    }
    return _ask.apply(this, arguments);
  };

  function boot() { onAiCls(); ensureBack(); setRec(false); try { var vl = $("verLine"); if (vl) vl.textContent = vl.textContent.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web 2.2.8"); } catch (e) {} }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  setTimeout(boot, 800);
})();
