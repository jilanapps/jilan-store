/* ja-v2319.js — 2026-12-27 (web 2.3.19, loaded LAST)
   Dr Asif video: "Bol k jawab do" par jawab sirf likha aata tha, awaz nahi.
   Wajah: typed chat ke jawab kabhi bole hi nahi jate thay
   (speakReply sirf fromVoice par chalta tha), aur Voice toggle
   band reh gaya ho to wo bhi chup rakhta tha.
   Fix:
   - Voice ON kar diya (ek dafa migration; baad me toggle ka ikhtiyar
     user ke paas rahega).
   - Har AI jawab bola jayega — typed ho ya bol kar manga ho.
     Voice wala rasta pehle se bolta hai, is liye double nahi hoga.
   Urdu pehchan / script:
   - Auto mode me mic hamesha Urdu (ur-PK) se shuru hoga. Pehle
     English kamyab ho jane par ja_vlast=en-IN save ho jata tha,
     phir Urdu bolna "on the" jaisa ghalat pehchana jata tha.
   - Agar phone Hindi (Devanagari) script me pehchane to wo alfaaz
     Urdu script me badal kar dikhaye / bheje jayenge, Devanagari
     chat me nahi ayegi. AI jawab me Devanagari aaye to wo bhi
     Urdu script me badal jayegi. */
(function () {
  "use strict";
  var WEBV = "2.3.19";
  var hasWin = typeof window !== "undefined";
  var hasDoc = typeof document !== "undefined";
  if (hasWin) {
    window.JA_WEBV = WEBV;
    var verLine = function () { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} };
    if (hasDoc) [500, 2000, 5000, 9000].forEach(function (t) { setTimeout(verLine, t); });
  }
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ================= Devanagari -> Urdu script ================= */
  var WORDS = {
    "कैसे":"کیسے","कैसा":"کیسا","कैसी":"کیسی","हो":"ہو","है":"ہے","हैं":"ہیں","हूँ":"ہوں","मैं":"میں","में":"میں","आप":"آپ","तुम":"تم","हम":"ہم","यह":"یہ","वह":"وہ","ये":"یہ","वो":"وہ",
    "क्या":"کیا","क्यों":"کیوں","कब":"کب","कहाँ":"کہاں","कहां":"کہاں","कौन":"کون","किस":"کس","किसी":"کسی","कुछ":"کچھ","सब":"سب","और":"اور","भी":"بھی","नहीं":"نہیں","नही":"نہیں",
    "कर":"کر","करो":"کرو","करें":"کریں","करता":"کرتا","करती":"کرتی","करते":"کرتے","किया":"کیا","हुआ":"ہوا","हुई":"ہوئی","हुए":"ہوئے","था":"تھا","थी":"تھی","थे":"تھے",
    "मुझे":"مجھے","मेरा":"میرا","मेरी":"میری","मेरे":"میرے","आपका":"آپ کا","आपकी":"آپ کی","आपके":"آپ کے","उस":"اس","उसे":"اسے","इन":"ان","उन":"ان","अगर":"اگر","लेकिन":"لیکن",
    "फिर":"پھر","साथ":"ساتھ","अब":"اب","आज":"آج","कल":"کل","दिन":"دن","रात":"رات","सुबह":"صبح","शाम":"شام","बिल्कुल":"بالکل","बताओ":"بتاؤ","बताइए":"بتائیے","बताएं":"بتائیں",
    "बोलो":"بولو","बोल":"بول","बोलकर":"بول کر","जवाब":"جواب","दो":"دو","दे":"دے","दीजिए":"دیجیے","चाहिए":"چاہیے","ठीक":"ٹھیک","अच्छा":"اچھا","अच्छी":"اچھی",
    "बहुत":"بہت","ज्यादा":"زیادہ","थोड़ा":"تھوڑا","बड़ा":"بڑا","बड़ी":"بڑی","छोटा":"چھوٹا","नाम":"نام","काम":"کام","बात":"بات","समय":"وقت","वक्त":"وقت","घर":"گھر",
    "फोन":"فون","मोबाइल":"موبائل","ऐप":"ایپ","खोलो":"کھولو","खोल":"کھول","बंद":"بند","चालू":"چالو","आवाज़":"آواز","आवाज":"آواز","सुनो":"سنو","सुन":"سن",
    "डॉक्टर":"ڈاکٹر","असिफ":"آصف","आसिफ":"آصف","जिलान":"جیلان","सलाम":"سلام","अल्लाह":"اللہ","नमाज़":"نماز","नमाज":"نماز","दुआ":"دعا","शुक्रिया":"شکریہ",
    "मदद":"مدد","सवाल":"سوال","समझ":"سمجھ","आया":"آیا","आई":"آئی","गया":"گیا","गई":"گئی","जाओ":"جاؤ","आओ":"آؤ","देखो":"دیکھو","लिखो":"لکھو","पढ़ो":"پڑھو",
    "से":"سے","पर":"پر","को":"کو","का":"کا","की":"کی","के":"کے","ने":"نے","तक":"تک","बाद":"بعد","पहले":"پہلے","यहाँ":"یہاں","वहाँ":"وہاں","इधर":"ادھر","उधर":"ادھر",
    "कितना":"کتنا","कितनी":"کتنی","कितने":"کتنے","बजे":"بجے","मिनट":"منٹ","घंटा":"گھنٹہ","घंटे":"گھنٹے","पैसा":"پیسہ","पैसे":"پیسے","रुपये":"روپے","रुपया":"روپیہ"
  };
  var CONS = {"क":"ک","ख":"کھ","ग":"گ","घ":"گھ","ङ":"نگ","च":"چ","छ":"چھ","ज":"ج","झ":"جھ","ञ":"نج","ट":"ٹ","ठ":"ٹھ","ड":"ڈ","ढ":"ڈھ","ण":"ن","त":"ت","थ":"تھ","द":"د","ध":"دھ","न":"ن","प":"پ","फ":"ف","ब":"ب","भ":"بھ","म":"م","य":"ی","र":"ر","ल":"ل","व":"و","श":"ش","ष":"ش","स":"س","ह":"ہ","ड़":"ڑ","ढ़":"ڑھ","क़":"ق","ख़":"خ","ग़":"غ","ज़":"ز","फ़":"ف"};
  var MATRA = {"ा":"ا","ि":"ی","ी":"ی","ु":"ُ","ू":"و","ृ":"ر","े":"ے","ै":"ے","ो":"و","ौ":"و","ॉ":"و","ॅ":"ے"};
  var VOWEL = {"अ":"ا","आ":"آ","इ":"ا","ई":"ای","उ":"ا","ऊ":"او","ए":"اے","ऐ":"اے","ओ":"او","औ":"او","ऋ":"ر"};
  function devaWord(w) {
    if (WORDS[w]) return WORDS[w];
    var out = "", i = 0;
    while (i < w.length) {
      var two = w.substr(i, 2);
      if (CONS[two]) { out += CONS[two]; i += 2; continue; }
      var ch = w[i];
      if (CONS[ch]) out += CONS[ch];
      else if (MATRA[ch]) out += MATRA[ch];
      else if (VOWEL[ch]) out += VOWEL[ch];
      else if (ch === "ं" || ch === "ँ") out += "ں";
      else if (ch === "ः") out += "ہ";
      else if (ch === "्" || ch === "़") { /* halant / nuqta: skip */ }
      else if (ch >= "०" && ch <= "९") out += String(ch.charCodeAt(0) - 0x966);
      else out += ch;
      i++;
    }
    return out;
  }
  function devaToUrdu(t) {
    t = String(t || "");
    if (!/[\u0900-\u097F]/.test(t)) return t;
    return t.replace(/[\u0900-\u097F]+/g, function (w) { return devaWord(w); })
            .replace(/।/g, "۔");
  }
  if (hasWin) window.jaDevaToUrdu = devaToUrdu;

  /* ================= Voice ON + har jawab bole ================= */
  try {
    if (!ls("ja_spk2319")) { lset("ja_spk2319", "1"); lset("ja_spk", "1"); }
    if (typeof speakerOn !== "undefined") speakerOn = ls("ja_spk") !== "0";
    if (typeof updToggles === "function") updToggles();
  } catch (e) {}

  function cleanForSpeech(t) {
    return String(t || "")
      .replace(/https?:\/\/\S+/g, " link ")
      .replace(/[*#_`>~|]/g, " ")
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, " ")
      .replace(/\s+/g, " ").trim().slice(0, 900);
  }
  function chatNow() { try { return (typeof getChat === "function") ? getChat() : []; } catch (e) { return []; } }
  function fixChatScript() {
    /* AI jawab Devanagari me aaya ho to Urdu script me badal do */
    try {
      var ch = chatNow(), dirty = false;
      ch.forEach(function (m) {
        if (m && m.t && /[\u0900-\u097F]/.test(m.t)) { m.t = devaToUrdu(m.t); dirty = true; }
      });
      if (dirty && typeof saveChat === "function") { saveChat(ch); if (typeof renderChat === "function") renderChat(); }
      return ch;
    } catch (e) { return chatNow(); }
  }

  try {
    if (typeof aiSend === "function" && !aiSend.__v2319) {
      var _send = aiSend;
      var wrappedSend = async function (fromVoice, override) {
        var beforeArr = chatNow(), before = beforeArr.length;
        var prevLast = before ? String((beforeArr[before - 1] || {}).t || "") : "";
        var r = await _send.apply(this, arguments);
        try {
          var ch = fixChatScript();
          /* typed jawab pehle kabhi bola nahi jata tha — ab har jawab
             bolega. Voice wala rasta khud bolta hai, double na ho. */
          if (!fromVoice && typeof speakerOn !== "undefined" && speakerOn) {
            var fresh = ch.slice(Math.min(before, ch.length)).filter(function (m) { return m && m.r === "a" && String(m.t || "").trim(); });
            if (!fresh.length && ch.length) { var tail = ch[ch.length - 1]; if (tail && tail.r === "a" && String(tail.t || "") !== prevLast) fresh = [tail]; }
            var last = fresh[fresh.length - 1];
            var say = cleanForSpeech(last && last.t);
            if (say && typeof speakReply === "function") speakReply(say);
          }
        } catch (e) {}
        return r;
      };
      wrappedSend.__v2319 = 1;
      aiSend = wrappedSend;
      if (hasWin) window.aiSend = wrappedSend;
    }
  } catch (e) {}

  /* ================= mic: Auto = hamesha Urdu pehle ================= */
  try {
    if (typeof startVoice === "function" && !startVoice.__v2319) {
      var _sv = startVoice;
      var wrappedStart = function () {
        try {
          var vin = (typeof vinMode === "function") ? vinMode() : (ls("ja_vinlang") || "auto");
          if (vin === "auto") { vLang = "ur-PK"; lset("ja_vlast", "ur-PK"); }
        } catch (e) {}
        return _sv.apply(this, arguments);
      };
      wrappedStart.__v2319 = 1;
      startVoice = wrappedStart;
      if (hasWin) window.startVoice = wrappedStart;
    }
  } catch (e) {}

  /* pehchana hua jumla Devanagari me aaye to Urdu script me badlo */
  ["onVoiceAlts", "onVoiceResult"].forEach(function (name) {
    try {
      var orig = hasWin ? window[name] : null;
      if (!orig || orig.__v2319) return;
      var w = function (a) {
        try {
          if (name === "onVoiceAlts") {
            var alts = a;
            if (typeof a === "string") { try { alts = JSON.parse(a); } catch (e) { alts = [a]; } }
            if (Array.isArray(alts)) a = JSON.stringify(alts.map(function (x) { return devaToUrdu(x); }));
            else a = devaToUrdu(a);
          } else {
            a = devaToUrdu(a);
          }
        } catch (e) {}
        return orig.call(this, a);
      };
      w.__v2319 = 1;
      window[name] = w;
      if (name === "onVoiceAlts") { try { onVoiceAlts = w; } catch (e) {} }
      else { try { onVoiceResult = w; } catch (e) {} }
    } catch (e) {}
  });

  if (hasWin) window.jaVoice2319 = { version: WEBV, devaToUrdu: devaToUrdu, cleanForSpeech: cleanForSpeech };
})();
