/* ===== Jilan Assistant web v2.1.4b — voice reliability + instant local answers (2026-12-04) =====
   Loaded last. Re-defines a few global functions from earlier files. */
"use strict";
(function () {
  /* ---------- voice log (Settings > Voice input language shows the last attempts) ---------- */
  const VD = "ja_vdiag";
  function vdiag(s) {
    try { const a = JSON.parse(localStorage.getItem(VD) || "[]"); const d = new Date(); a.push(String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + ":" + String(d.getSeconds()).padStart(2, "0") + " " + s); localStorage.setItem(VD, JSON.stringify(a.slice(-14))); } catch (e) {}
    try { renderVdiag(); } catch (e) {}
  }
  window.vdiag = vdiag;
  function renderVdiag() {
    const el = document.getElementById("vdiagBox"); if (!el) return;
    let a = []; try { a = JSON.parse(localStorage.getItem(VD) || "[]"); } catch (e) {}
    el.textContent = a.length ? a.slice(-8).join("\n") : "No voice attempts yet.";
  }
  function addVdiagUI() {
    const sel = document.getElementById("vinLangSel"); if (!sel || document.getElementById("vdiagBox")) return;
    const w = document.createElement("details"); w.style.marginTop = "8px";
    w.innerHTML = '<summary class="note" style="cursor:pointer">Voice check (last attempts)</summary><pre id="vdiagBox" class="note" style="white-space:pre-wrap;font-size:12px;margin:6px 0 0;max-width:100%;overflow:hidden"></pre>';
    let anchor = sel; while (anchor.nextElementSibling && anchor.nextElementSibling.classList && anchor.nextElementSibling.classList.contains("note")) anchor = anchor.nextElementSibling;
    anchor.parentNode.insertBefore(w, anchor.nextSibling); renderVdiag();
  }

  /* ---------- listen timeout: no answer at all from the phone's speech service ---------- */
  let vTimeouts = 0;
  armListenTimeout = function (ms) {
    clearTimeout(listenTimer);
    const lang = vLang; vdiag("listen " + lang);
    listenTimer = setTimeout(() => {
      try { recog && recog.stop(); } catch (e) {}
      vTimeouts++; vdiag("no reply from speech service (" + lang + ")");
      // Auto mode: the other language may work on this phone — try it next time
      if (vinMode() === "auto" && voiceMode !== "dictate") {
        if (lang === "ur-PK") { localStorage.removeItem("ja_vlast"); vLang = "en-IN"; } else vLang = "ur-PK";
      }
      const msg = vTimeouts >= 2
        ? L("Mic tak awaz nahi pohanch rahi. Screen recorder, call ya koi aur mic wali app band karein, phir orb dobara dabayein.", "The mic isn't getting your voice. If a screen recorder, call or another mic app is on, stop it and tap the orb again.")
        : L("Kuch sunai nahi diya", "Didn't hear anything");
      voiceFail(msg);
    }, ms);
  };
  const heardOk = () => { vTimeouts = 0; };
  const _ve = onVoiceError; onVoiceError = function (c) { heardOk(); vdiag("speech error " + c + " (" + vLang + ")"); return _ve(c); };
  const _va = onVoiceAlts; onVoiceAlts = function (j) { heardOk(); vdiag("heard (" + vLang + ")"); return _va(j); };
  const _vr = onVoiceResult; onVoiceResult = function (t) { heardOk(); return _vr(t); };
  window.onVoiceError = onVoiceError; window.onVoiceAlts = onVoiceAlts; window.onVoiceResult = onVoiceResult;

  /* ---------- free the mic from the offline wake word before listening (it stops asynchronously) ---------- */
  function voskListening() {
    try { if (!hasBridge() || !N.fn("voskGet")) return false; const o = JSON.parse(N.call("voskGet") || "{}"); return !!o.on; /* on = it may still hold the mic right after a pause request */ } catch (e) { return false; }
  }
  const _sv = startVoice;
  startVoice = function () {
    const args = arguments, self = this;
    if (hasBridge() && !listening && voskListening()) {
      try { N.call("voskPause"); } catch (e) {}
      vdiag("wake word paused, waiting for mic");
      listening = true; $("micBig").classList.add("lis"); orbState("listen");
      setTimeout(() => { listening = false; _sv.apply(self, args); }, 700);
      return;
    }
    return _sv.apply(self, args);
  };
  window.startVoice = startVoice;

  /* ---------- instant local answers (no internet / no AI wait) ---------- */
  const NAME_RE = /\b(tumhara|tumhare|tumhra|tera|tere|aap\s*ka|aapka|apka|ap\s*ka|your)\s+(naam|nam|name)\b|\b(naam|nam)\s+(kya|kia)\s+(hai|he|h)\b|what'?s\s+your\s+name|what\s+is\s+your\s+name|who\s+are\s+you\b|\b(tum|aap|ap)\s+(kaun|kon)\s+(ho|hain|hai)\b|تمہارا\s*نام|تیرا\s*نام|آپ\s*کا\s*نام|نام\s*کیا\s*ہے|تم\s*کون\s*ہو|آپ\s*کون\s*ہیں/i;
  const MAKER_RE = /\b(kis\s*ne|kisne|kis\s*nay|kisnay|kon\s+ne|kaun\s+ne)\s+(banaya|bnaya|banai|banayi|create\s+kiya)\b|who\s+(made|created|built|developed|owns)\s+(you|this|jilan)|\b(your|is\s+app\s+ka|iss?\s+ka|tumhara|aap\s*ka|jilan\s+apps?(\s+official)?\s+ka)\s+(owner|malik|maalik|banane\s+wala)\b|\bowner\s+of\s+(this\s+app|you|jilan)|\b(owner|malik|maalik)\s+(kon|kaun)\b|کس\s*نے\s*بنا|بنانے\s*والا|(اس|تمہارا|آپ|جیلان)[^\n]{0,25}(مالک|اونر)/i;
  const GREET_RE = /^(?:\s*(?:hi|hello|helo|hey|hy|salam|salaam|assalam[\s-]*o?[\s-]*alaikum|asalam[\s-]*o?[\s-]*alaikum|aoa|jilan|kya\s+haal\s+(?:hai|he|h)|kia\s+hal\s+(?:hai|he|h)|kya\s+hal\s+(?:hai|he|h)|kaise\s+ho|kese\s+ho|kaisay\s+ho|theek\s+ho|thik\s+ho|how\s+are\s+you|good\s+(?:morning|afternoon|evening)|سلام|السلام\s*علیکم|ہیلو|کیا\s*حال\s*ہے|کیسے\s*ہو|ٹھیک\s*ہو|جیلان)[\s,!?.؟،]*)+$/i;
  function langOf(text) { const c = typeof curReply === "string" ? curReply : "en"; if (/^(en|ur|ru)$/.test(c)) return c; return /[\u0600-\u06FF]/.test(text) ? "ur" : "ru"; }
  function quickAnswer(text) {
    const t = String(text || "").trim(); if (!t || t.length > 90) return null;
    const lg = langOf(t), pick = (en, ru, ur) => lg === "ur" ? ur : lg === "ru" ? ru : en;
    if (MAKER_RE.test(t)) return pick(
      "I'm Jilan Assistant, made by Jilan Apps Official. Jilan Apps Official is owned by Dr Asif (Doctor Muhammad Asif Ameen Attari), Basti Malook, Multan, Pakistan. Website: https://jilanapps.github.io/jilan-store/",
      "Main Jilan Assistant hoon, mujhe Jilan Apps Official ne banaya hai. Jilan Apps Official ke owner Dr Asif hain, poora naam Doctor Muhammad Asif Ameen Attari, Basti Malook, Multan. Website: https://jilanapps.github.io/jilan-store/",
      "میں جیلان اسسٹنٹ ہوں، مجھے جیلان ایپس آفیشل نے بنایا ہے۔ جیلان ایپس آفیشل کے مالک ڈاکٹر محمد آصف امین عطاری (Dr Asif) ہیں، بستی ملوک، ملتان۔ ویب سائٹ: https://jilanapps.github.io/jilan-store/");
    if (NAME_RE.test(t)) return pick(
      "My name is Jilan Assistant. I was made by Jilan Apps Official (owner: Dr Asif). How can I help?",
      "Mera naam Jilan Assistant hai. Mujhe Jilan Apps Official (owner Dr Asif) ne banaya hai. Bataiye, kya madad karoon?",
      "میرا نام جیلان اسسٹنٹ ہے۔ مجھے جیلان ایپس آفیشل (مالک: ڈاکٹر آصف) نے بنایا ہے۔ بتائیے، کیا مدد کروں؟");
    if (t.split(/\s+/).length <= 8 && GREET_RE.test(t)) {
      const salam = /salam|salaam|alaikum|aoa|سلام/i.test(t), un = (typeof userName === "function" ? userName() : "") || "";
      const nm = un ? " " + un : "";
      return salam ? pick("Wa alaikum assalam" + nm + "! I'm fine, how can I help you?", "Wa Alaikum Assalam" + nm + "! Main theek hoon. Bataiye, kya madad karoon?", "وعلیکم السلام" + nm + "! میں ٹھیک ہوں۔ بتائیے، کیا مدد کروں؟")
        : pick("Hello" + nm + "! I'm fine, how can I help you?", "Hello" + nm + "! Main theek hoon. Bataiye, kya madad karoon?", "ہیلو" + nm + "! میں ٹھیک ہوں۔ بتائیے، کیا مدد کروں؟");
    }
    return null;
  }
  window.jaQuickAnswer = function (t) { setReplyFor(t); return quickAnswer(t); };
  const _ask = aiAsk;
  aiAsk = async function (text, img) {
    if (!img) {
      setReplyFor(text);
      const qa = quickAnswer(text);
      if (qa) {
        const ch = getChat(); ch.push({ r: "u", t: text }); ch.push({ r: "a", t: qa }); saveChat(ch);
        try { histPush("u", text); histPush("a", qa); } catch (e) {}
        return { text: qa, speak: qa.replace(/https?:\/\/\S+/g, "").replace(/[*#_`>]/g, "").trim() };
      }
    }
    return _ask.apply(this, arguments);
  };
  window.aiAsk = aiAsk;

  try { addVdiagUI(); } catch (e) {}
  const _rs = renderSettings; renderSettings = function () { const r = _rs.apply(this, arguments); try { addVdiagUI(); renderVdiag(); } catch (e) {} return r; }; window.renderSettings = renderSettings;
})();
