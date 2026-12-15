/* ja-v2316.js — 2026-12-15 (web 2.3.16, loaded LAST)
   Dr Asif 2026-12-15: "sare jawab hindi me likhta hay or kafi der bad jawab deta hay"
   Hindi/Devanagari wajah: voice transcript kabhi Devanagari me aa jata tha, phir
   detectLang usay "hi" samajhta tha aur system prompt Hindi (Devanagari) me jawab
   mangta tha; purani Hindi replies history me reh kar model ko waisa hi rakhti thin.
   Fix: (1) saved Hindi language settings Urdu par migrate, (2) Devanagari input ko
   Urdu samjho, (3) system prompt me Devanagari par sakht pabandi — jawab Urdu script,
   Roman Urdu ya English me, (4) agar phir bhi Devanagari aa jaye to screen/voice/history
   se pehle usay Urdu script me badal do (guard), purani history bhi saaf.
   Speed: streaming lazmi on (ja_nostream saaf), model chain chhoti (Flash-Lite pehle,
   aik hi fallback — pehle 5 models aik aik kar ke try hote thay), history chhoti,
   NEEDSEARCH doosri call sirf waqai live sawal par, Gemini se pehle se connection. */
(function () {
  "use strict";
  var WEBV = "2.3.16";
  window.JA_WEBV = WEBV;
  function verLine() { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} }
  [500, 2000, 5000, 9000].forEach(function (t) { setTimeout(verLine, t); });

  var DEVA = /[\u0900-\u097F]/;

  /* ---------- Devanagari -> Urdu script guard ---------- */
  var CONS = { "क": "ک", "ख": "کھ", "ग": "گ", "घ": "گھ", "ङ": "نگ", "च": "چ", "छ": "چھ", "ज": "ج", "झ": "جھ", "ञ": "ن",
    "ट": "ٹ", "ठ": "ٹھ", "ड": "ڈ", "ढ": "ڈھ", "ण": "ن", "त": "ت", "थ": "تھ", "द": "د", "ध": "دھ", "न": "ن",
    "प": "پ", "फ": "پھ", "ब": "ب", "भ": "بھ", "म": "م", "य": "ی", "र": "ر", "ल": "ل", "व": "و",
    "श": "ش", "ष": "ش", "स": "س", "ह": "ہ", "ळ": "ل" };
  var NUKTA = { "क": "ق", "ख": "خ", "ग": "غ", "ज": "ز", "ड": "ڑ", "ढ": "ڑھ", "फ": "ف" };
  var VOW = { "अ": "ا", "आ": "آ", "इ": "ا", "ई": "ای", "उ": "ا", "ऊ": "او", "ऋ": "ر", "ए": "اے", "ऐ": "اے", "ओ": "او", "औ": "او" };
  var MATRA = { "ा": "ا", "ि": "ی", "ी": "ی", "ु": "ُ", "ू": "و", "ृ": "ر", "े": "ے", "ै": "ے", "ो": "و", "ौ": "و" };
  var WORDS = { "है": "ہے", "हैं": "ہیں", "मैं": "میں", "कैसे": "کیسے", "कैसा": "کیسا", "कैसी": "کیسی", "चाहिए": "چاہیے",
    "नहीं": "نہیں", "हाँ": "ہاں", "क्या": "کیا", "क्यों": "کیوں", "कहाँ": "کہاں", "कब": "کب", "कौन": "کون",
    "आप": "آپ", "मुझे": "مجھے", "मेरा": "میرا", "मेरी": "میری", "आपका": "آپ کا", "आपकी": "آپ کی",
    "धन्यवाद": "شکریہ", "शुक्रिया": "شکریہ", "ठीक": "ٹھیک", "आज": "آج", "कल": "کل", "अभी": "ابھی",
    "यह": "یہ", "वह": "وہ", "ये": "یہ", "वो": "وہ", "और": "اور", "भी": "بھی", "तो": "تو", "ही": "ہی",
    "कर": "کر", "करो": "کرو", "करें": "کریں", "करना": "کرنا", "हो": "ہو", "होगा": "ہوگا", "होता": "ہوتا",
    "रहा": "رہا", "रही": "رہی", "रहे": "رہے", "गया": "گیا", "गई": "گئی", "आया": "آیا", "बताओ": "بتاؤ",
    "बताइए": "بتائیے", "देखो": "دیکھو", "सुनो": "سنو", "पानी": "پانی", "मौसम": "موسم", "समय": "وقت",
    "दिन": "دن", "रात": "رات", "सुबह": "صبح", "शाम": "شام", "अच्छा": "اچھا", "बुरा": "برا", "बड़ा": "بڑا",
    "छोटा": "چھوٹا", "नया": "نیا", "पुराना": "پرانا", "काम": "کام", "घर": "گھر", "नाम": "نام" };
  function devaToUrdu(t) {
    t = String(t || "");
    if (!DEVA.test(t)) return t;
    t = t.replace(/[\u0900-\u0963\u0966-\u097F]+/g, function (w) { return WORDS[w] || w; });
    var out = "", i, ch, nx;
    for (i = 0; i < t.length; i++) {
      ch = t[i]; nx = t[i + 1] || "";
      if (CONS[ch]) {
        if (nx === "़" && NUKTA[ch]) { out += NUKTA[ch]; i++; }
        else out += CONS[ch];
      }
      else if (VOW[ch]) out += VOW[ch];
      else if (MATRA[ch]) out += MATRA[ch];
      else if (ch === "ं" || ch === "ँ") out += "ں";
      else if (ch === "ः") out += "ہ";
      else if (ch === "्" || ch === "़" || ch === "ऽ") { /* halant/nukta: drop */ }
      else if (ch === "।" || ch === "॥") out += "۔";
      else if (ch >= "०" && ch <= "९") out += String(ch.charCodeAt(0) - 0x966);
      else if (DEVA.test(ch)) { /* unknown Devanagari: drop */ }
      else out += ch;
    }
    return out;
  }
  window.jaDevaToUrdu = devaToUrdu;

  /* ---------- saved Hindi settings -> Urdu; streaming lazmi on ---------- */
  try {
    if (localStorage.getItem("ja_replylang") === "hi") localStorage.setItem("ja_replylang", "ur");
    if (localStorage.getItem("ja_uilang") === "hi") localStorage.setItem("ja_uilang", "ur");
    if (localStorage.getItem("ja_vinlang") === "hi") localStorage.setItem("ja_vinlang", "ur");
    localStorage.removeItem("ja_nostream");
  } catch (e) {}

  /* purani chat history me Hindi replies model ko Hindi par rakhti hain — Urdu me badal do */
  try {
    var raw = localStorage.getItem("ja_chat");
    if (raw && DEVA.test(raw)) {
      var arr = JSON.parse(raw), changed = false;
      if (Array.isArray(arr)) arr.forEach(function (m) { if (m && typeof m.t === "string" && DEVA.test(m.t)) { m.t = devaToUrdu(m.t); changed = true; } });
      if (changed) localStorage.setItem("ja_chat", JSON.stringify(arr));
    }
  } catch (e) {}

  /* ---------- Devanagari input = Urdu (Hindi nahi) ---------- */
  try {
    if (window.JA && typeof JA.detectLang === "function") {
      var _det = JA.detectLang;
      JA.detectLang = function (t) { if (DEVA.test(String(t || ""))) return "ur"; var r = _det(t); return r === "hi" ? "ur" : r; };
    }
  } catch (e) {}

  /* ---------- system prompt: Devanagari pabandi + tez jawab ---------- */
  try {
    var _sp = sysPrompt;
    sysPrompt = function (q) {
      var s = _sp.apply(this, arguments);
      s += "\n\nSCRIPT RULE (sab se ahem): NEVER write Hindi and NEVER use Devanagari script (like आप कैसे हैं) — not one word. The user is Pakistani. If the user speaks or writes Urdu/Punjabi/Saraiki, reply in Urdu script (آپ کیسے ہیں). If the user writes Roman Urdu in English letters, reply in Roman Urdu. If the user writes English, reply in English. Even if the user's message or an earlier reply appears in Devanagari, your reply must be in Urdu script. Urdu words always in Urdu script, never Hindi/Devanagari.";
      s += " SPEED: answer directly and briefly — first sentence must be the answer. Do NOT reply NEEDSEARCH for normal chat, greetings, religion basics, writing, translation or general knowledge; only for clearly current facts (today's news, prices, rates, weather, scores, results).";
      return s;
    };
    window.sysPrompt = sysPrompt;
  } catch (e) {}

  /* ---------- output guard: streaming + final jawab + stored history ---------- */
  try {
    var _ask = window.aiAsk || aiAsk;
    window.aiAsk = aiAsk = async function (text, img) {
      var keep = window.aiOnChunk;
      if (typeof keep === "function") window.aiOnChunk = function (t) { try { keep(devaToUrdu(t)); } catch (e) {} };
      var r;
      try { r = await _ask.apply(this, arguments); }
      finally { window.aiOnChunk = keep; }
      try {
        if (r) {
          if (typeof r.text === "string") r.text = devaToUrdu(r.text);
          if (typeof r.speak === "string") r.speak = devaToUrdu(r.speak);
        }
        var ch = getChat(), dirty = false;
        ch.forEach(function (m) { if (m && typeof m.t === "string" && DEVA.test(m.t)) { m.t = devaToUrdu(m.t); dirty = true; } });
        if (dirty) { saveChat(ch); try { renderChat(); } catch (e) {} }
      } catch (e) {}
      return r;
    };
  } catch (e) {}

  /* ---------- speed: chhoti model chain, chhoti history, pehle se connection ---------- */
  try {
    aiChain = function () { return ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite"]; };
    window.aiChain = aiChain;
  } catch (e) {}
  try {
    var _hist = jaBuildHist;
    jaBuildHist = function () { var h = _hist(); return h.length > 12 ? h.slice(-12) : h; };
    window.jaBuildHist = jaBuildHist;
  } catch (e) {}
  try {
    var l = document.createElement("link");
    l.rel = "preconnect"; l.href = "https://generativelanguage.googleapis.com"; l.crossOrigin = "anonymous";
    document.head.appendChild(l);
  } catch (e) {}
})();
