/* Jilan Assistant v2.3.0 — "Voice chat" like ChatGPT voice mode (Dr Asif 2026-12-09):
   - one open microphone for the whole conversation (native VoiceCapture, no SpeechRecognizer => no beeps)
   - his words go to Gemini (his own key) for the text, reply streams and the first sentence is spoken at once
   - barge-in: when he starts talking the reply voice stops
   - history continues (same shared chat), session ends on "bas"/"band karo"/X or ~20 s quiet
   - camera "ye kya hai", headset button, voice speed, Share to WhatsApp, "note bana lo", live text
   Builds without VoiceCapture keep the old voice mode, but it now stops after 2 silent tries (fewer beeps). */
(function () {
  "use strict";
  var nf = function (n) { try { return N.fn(n); } catch (e) { return false; } };
  var vcAvail = function () { return hasBridge() && nf("vcStart"); };
  var VC = { on: false, gen: 0, q: [], playing: false, cur: null, waitPhone: false, think: false, last: 0, poll: null, img: null, turns: [], first: "", rest: "", spokeFirst: false, ended: false, sess: 0, asking: false, askQ: [], busy: 0, bargeT: null, speechAt: 0 };
  /* web 2.3.15: barge-in must be confirmed. A short/light noise used to stop the reply voice and
     cancel the work in progress at once (Dr Asif 2026-12-14). Now the voice only stops when speech
     is still going after ~550 ms, or when a real transcript arrives. Noise segments end before
     that (vcOnNoise / vcOnUtterance) and cancel the pending interrupt. */
  var BARGE_MS = 550;
  function cancelBarge() { if (VC.bargeT) { clearTimeout(VC.bargeT); VC.bargeT = null; } }
  function armBarge() {
    if (VC.bargeT || !speaking()) return;
    VC.bargeT = setTimeout(function () {
      VC.bargeT = null;
      if (!VC.on || !speaking()) return;
      hush(); setPhase("listen");
      var h = document.getElementById("orbHint"); if (h) h.textContent = LL("Sun raha hoon…", "Listening…");
    }, BARGE_MS);
  }
  window.__vc = VC;
  var SILENCE_MS = 20000;
  var END_RE = /^\s*(bas|bus|bss|bas karo|bas kro|bas kar do|band karo|band kro|band kar do|bnd kro|ruk jao|stop|stop it|khuda hafiz|khudahafiz|allah hafiz|bye|bye bye|goodbye|theek hai bas|thik hai bas|ok bas|chalo bas|بس|بس کرو|بس کر دو|بند کرو|بند کر دو|رک جاؤ|خدا حافظ|اللہ حافظ|बस|बंद करो)\s*[.!۔,،]*\s*(jilan|جیلان)?\s*[.!۔]*\s*$/i;
  var NOTE_RE = /(note|notes|نوٹ)\s*(bana|bna|banao|bnao|likh|kar|kr|save|me|mein|بنا|لکھ|کر)|summary\s*(bana|bna|likh)|(save|bana|make)\s+(a\s+)?note|خلاصہ/i;
  var CAM_RE = /^\s*(ye|yeh|yah|ya|is|ise|isko|ie|یہ|اس|ये)\s*(kya|kia|kiya|کیا|क्या)\s*(hai|hay|he|h|ہے|है)?\s*[?؟]?\s*$|camera\s*(kholo|khol|on|chalao|open)|کیمرہ|what\s+is\s+this|what's\s+this|dekho\s+ye|ye\s+dekho|یہ\s+دیکھو/i;
  var rate = function () { var v = parseFloat(localStorage.getItem("ja_vrate") || "1"); return isFinite(v) && v > 0.5 && v < 1.7 ? v : 1; };
  var esc2 = function (s) { try { return esc(s); } catch (e) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); } };
  var LL = function (ru, en) { try { return L(ru, en); } catch (e) { return en; } };

  /* ---------- voice speed: natural voice = playbackRate (pitch kept), phone voice = native rate ---------- */
  try {
    var _play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      try { if (/^data:audio\/wav/.test(this.src || "")) { this.preservesPitch = true; this.playbackRate = rate(); } } catch (e) {}
      return _play.apply(this, arguments);
    };
  } catch (e) {}
  function applyRate() { try { if (nf("setVoiceRate")) Assistant.setVoiceRate(rate()); } catch (e) {} }
  function speedUI() {
    var note = document.getElementById("voiceNote"); if (!note || document.getElementById("voiceRate")) return;
    var w = document.createElement("div");
    w.innerHTML = '<label class="lb" for="voiceRate">Voice speed</label><select id="voiceRate"><option value="0.8">Slow</option><option value="1">Normal</option><option value="1.2">Fast</option></select>';
    note.parentNode.insertBefore(w, note.nextSibling);
    var s = document.getElementById("voiceRate"); var r = rate(); s.value = r < 0.9 ? "0.8" : r > 1.1 ? "1.2" : "1";
    s.onchange = function () { localStorage.setItem("ja_vrate", s.value); applyRate(); try { toast("Voice speed: " + s.options[s.selectedIndex].text, "ok"); } catch (e) {} };
  }
  setTimeout(function () { speedUI(); applyRate(); }, 600);

  /* ---------- old hands-free (speech-service loop that beeps) -> silent offline wake word ---------- */
  function hfQuiet() {
    if (!nf("voskGet")) return; // builds without the offline wake word keep hands-free as it was
    try {
      if (typeof hfOn !== "undefined" && hfOn) { N.call("handsFreeStop"); }
      localStorage.setItem("ja_handsfree", "0");
      var b = document.getElementById("hfToggle");
      if (b && !b.__v236) {
        b.__v236 = true;
        b.onclick = function () { try { go("s-settings"); } catch (e) {} if (window.wwOpenSetup) try { window.wwOpenSetup(); } catch (e) {} };
        b.textContent = "Wake word “Jilan” settings";
        var st = document.getElementById("hfStatus"); if (st) st.textContent = "Hands-free now uses the silent wake word (no beeps). Turn it ON or OFF in Settings → Wake word.";
      }
    } catch (e) {}
  }
  try { var _ihf = initHandsFree; initHandsFree = function () { var r = _ihf.apply(this, arguments); hfQuiet(); return r; }; window.initHandsFree = initHandsFree; } catch (e) {}
  setTimeout(hfQuiet, 1200);
  try { var _uhf = updHfUI; updHfUI = function () { var r = _uhf.apply(this, arguments); if (nf("voskGet")) { var b = document.getElementById("hfToggle"); if (b && b.__v236) b.textContent = "Wake word “Jilan” settings"; } return r; }; window.updHfUI = updHfUI; } catch (e) {}

  /* ---------- older builds: voice mode stops after 2 silent tries instead of 3 ---------- */
  try {
    var _caf = convoAfterFail;
    convoAfterFail = function (msg) { if (VC.on) return; if (convo.fails >= 1) { convo.fails = 2; } return _caf.apply(this, arguments); };
    window.convoAfterFail = convoAfterFail;
  } catch (e) {}

  /* ---------- UI ---------- */
  function box() { return document.getElementById("convoOut"); }
  function bar() {
    var o = box(); if (!o) return;
    var b = document.getElementById("vcBar");
    if (!b) {
      b = document.createElement("div"); b.id = "vcBar";
      b.style.cssText = "display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:2px";
      b.innerHTML = '<button class="btn ghost sm" id="vcCam">📷 Camera</button><button class="btn ghost sm" id="vcNote">📝 Note</button><button class="btn ghost sm" id="vcEnd">✕ End</button>';
      o.insertBefore(b, o.firstChild);
      b.querySelector("#vcCam").onclick = function () { camera(LL("Ye kya hai?", "What is this?")); };
      b.querySelector("#vcNote").onclick = function () { saveNote(); };
      b.querySelector("#vcEnd").onclick = function () { end(false); };
    }
    b.style.display = VC.on ? "flex" : "none";
  }
  function addBubble(cls, html) {
    var o = box(); if (!o) return null;
    var d = document.createElement("div"); d.className = "cv " + cls; d.setAttribute("dir", "auto"); d.innerHTML = html; o.appendChild(d);
    while (o.querySelectorAll(".cv").length > 30) { var f = o.querySelector(".cv"); f.parentNode.removeChild(f); }
    try { d.scrollIntoView({ block: "end", behavior: "smooth" }); } catch (e) {}
    return d;
  }
  function shareBtn(d, text) {
    if (!d || !text) return;
    var r = document.createElement("div"); r.className = "row"; r.style.cssText = "margin-top:8px;gap:8px";
    r.innerHTML = '<button class="btn ghost sm">💬 Share to WhatsApp</button>';
    r.firstChild.onclick = function () { shareWA(text); };
    d.appendChild(r);
  }
  function shareWA(text) {
    text = String(text || "").trim(); if (!text) return;
    try { if (nf("shareWhatsApp")) { Assistant.shareWhatsApp(text); return; } } catch (e) {}
    try { if (nf("openUrl")) { N.call("openUrl", "https://wa.me/?text=" + encodeURIComponent(text)); return; } } catch (e) {}
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
  }
  window.jaShareWA = shareWA;
  try {
    var _vout = vout;
    vout = function (html) {
      if (!VC.on) return _vout.apply(this, arguments);
      var vo = document.getElementById("voiceOut"); if (vo) vo.innerHTML = html;
      var o = box(); if (!o) return;
      var n = document.getElementById("vcNoteLine");
      if (!n) { n = document.createElement("div"); n.id = "vcNoteLine"; n.style.cssText = "margin:4px 0"; }
      n.innerHTML = html; o.appendChild(n);
    };
    window.vout = vout;
  } catch (e) {}
  function setPhase(p) { try { orbPhase(p); } catch (e) {} var h = document.getElementById("orbHint"); if (h && VC.on && p === "listen") h.textContent = LL("Bolein… (khatam: “bas” ya ✕)", "Speak… (say “bas” or tap ✕ to end)"); }

  /* ---------- speaking queue: first sentence at once, the rest as one piece ---------- */
  function speaking() { return VC.playing || VC.q.length > 0; }
  function sayQ(t) {
    t = String(t || "").replace(/[*#_`>]/g, "").replace(/\s+/g, " ").trim(); if (!t) return;
    var it = { t: t, g: VC.gen, p: null };
    try { if (naturalReady()) it.p = natTTS(t.slice(0, 900), null, 15000); } catch (e) { it.p = null; }
    if (it.p) it.p.catch(function () {});
    VC.q.push(it); pump();
  }
  function pump() {
    if (VC.playing || !VC.q.length) { if (!speaking() && VC.on && !VC.think) { setPhase("listen"); VC.last = Date.now(); } return; }
    var it = VC.q.shift(); if (it.g !== VC.gen) return pump();
    VC.playing = true; setPhase("speak");
    var done = function () { if (VC.cur === it) { VC.cur = null; } VC.playing = false; try { N.call("ttsBusy", false); } catch (e) {} VC.last = Date.now(); pump(); };
    VC.cur = it;
    var phone = function () {
      if (it.g !== VC.gen) { done(); return; }
      VC.waitPhone = true; try { N.call("ttsBusy", true); } catch (e) {}
      if (!phoneSpeak(it.t, "chat")) { VC.waitPhone = false; done(); return; }
      it.done = done;
      clearTimeout(it.fs); it.fs = setTimeout(function () { if (VC.waitPhone && VC.cur === it) { VC.waitPhone = false; done(); } }, Math.min(45000, 2500 + it.t.length * 110 / rate()));
    };
    if (!it.p) { phone(); return; }
    it.p.then(function (wav) {
      if (it.g !== VC.gen || VC.cur !== it) { done(); return; }
      var a = new Audio("data:audio/wav;base64," + wav); it.a = a;
      try { N.call("ttsBusy", true); } catch (e) {}
      a.onended = a.onerror = function () { if (VC.cur === it) done(); };
      a.play().catch(function () { phone(); });
    }).catch(function (e) {
      try { if (e && (e.kind === "quota" || e.status === 403 || e.status === 400)) natDownUntil = Date.now() + 10 * 60000; } catch (er) {}
      phone();
    });
  }
  function hush() { // stop the reply voice now (barge-in / end)
    VC.gen++; VC.q = [];
    var it = VC.cur; VC.cur = null; VC.playing = false; VC.waitPhone = false;
    try { if (it && it.a) it.a.pause(); } catch (e) {}
    try { natStop(); } catch (e) {}
    try { stopSpeak(); } catch (e) {}
    try { N.call("ttsBusy", false); } catch (e) {}
  }
  try {
    var _otd = onTtsDone;
    onTtsDone = function () {
      if (VC.on) { if (VC.waitPhone && VC.cur && VC.cur.done) { VC.waitPhone = false; clearTimeout(VC.cur.fs); VC.cur.done(); } return; }
      return _otd.apply(this, arguments);
    };
    window.onTtsDone = onTtsDone;
    var _ond = onNspeakDone;
    onNspeakDone = function () { if (VC.on) { if (VC.waitPhone && VC.cur && VC.cur.done) { VC.waitPhone = false; clearTimeout(VC.cur.fs); VC.cur.done(); } return; } return _ond.apply(this, arguments); };
    window.onNspeakDone = onNspeakDone;
  } catch (e) {}
  // commands (open WhatsApp, timer, weather…) speak through nspeak — in voice chat send them through the queue
  try {
    var _ns = nspeak;
    nspeak = function (t) { if (VC.on) { sayQ(t); return true; } return _ns.apply(this, arguments); };
    window.nspeak = nspeak;
  } catch (e) {}

  /* ---------- Gemini: voice -> text ---------- */
  async function transcribe(b64) {
    var key = localStorage.getItem(LS_KEY); if (!key) return { err: "nokey" };
    /* web 2.3.15: richer prompt + the full Flash model first (not Flash-Lite) — Dr Asif: "sunta bhi theek nahi hai" */
    var prompt = "Transcribe this short voice message exactly as it was spoken, word for word. The speaker is a Pakistani man talking to his assistant named Jilan; he usually speaks Urdu, Roman Urdu, Punjabi, Saraiki or English, often mixed in one sentence. Write Urdu, Punjabi and Saraiki words in Urdu script and English words in English letters. Keep names, app names (WhatsApp, YouTube, Facebook, TikTok, Jilan, Rah-e-Noor), numbers, times and amounts exactly as spoken; write numbers as digits. Do not translate, do not correct grammar, do not add or drop words. If a word is unclear, write the most likely Urdu/Roman Urdu word that fits the sentence. Output ONLY the spoken words, nothing else. If there is no clear human speech meant for an assistant (silence, background noise, TV, music, a beep, someone else talking far away), output exactly: <none>";
    var rr = await aiRun(async function (m) {
      var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 12000);
      try {
        /* web 2.3.14 (speed): low thinking for transcription; if a model rejects it, retry once without */
        var gc = { temperature: 0 }; if (/gemini-3/.test(m) && localStorage.getItem("ja_nothink_" + m) !== "1") gc.thinkingConfig = { thinkingLevel: "low" };
        var mk = function (g) { return fetch("https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ inline_data: { mime_type: "audio/wav", data: b64 } }, { text: prompt }] }], generationConfig: g }) }); };
        var r = await mk(gc);
        var j = null; try { j = await r.json(); } catch (e) {}
        if (r.status === 400 && gc.thinkingConfig && /think/i.test((j && j.error && j.error.message) || "")) {
          try { localStorage.setItem("ja_nothink_" + m, "1"); } catch (e) {}
          r = await mk({ temperature: 0 }); j = null; try { j = await r.json(); } catch (e) {}
        }
        return { status: r.status, ok: r.ok, j: j };
      } finally { clearTimeout(tm); }
    }, (typeof GEMINI_MODEL !== "undefined" && GEMINI_MODEL) ? [GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-2.5-flash-lite"] : undefined);
    if (!rr || !rr.ok) return { err: (rr && rr.status === 429) ? "quota" : "net" };
    var p = ((((rr.j || {}).candidates || [])[0] || {}).content || {}).parts || [];
    var t = p.filter(function (x) { return !x.thought; }).map(function (x) { return x.text || ""; }).join("").trim();
    if (!t || /^<\s*none\s*>$/i.test(t) || /<none>/i.test(t) && t.length < 12) return { text: "" };
    return { text: t.replace(/^["“]|["”]$/g, "").trim() };
  }

  /* ---------- AI reply with streaming speech (replaces voice-mode convoAsk while voice chat is on) ---------- */
  var FIRST_RE = /^([\s\S]{12,}?[.!?؟۔\n])\s+\S/;
  function noteOff() { var n = document.getElementById("vcNoteLine"); if (n && n.parentNode) n.parentNode.removeChild(n); }
  function retryBtn(d, text, img) {
    if (!d || !text) return;
    var r = document.createElement("div"); r.className = "row"; r.style.cssText = "margin-top:8px;gap:8px";
    r.innerHTML = '<button class="btn ghost sm">↻ Retry</button>';
    r.firstChild.onclick = function () { if (r.parentNode) r.parentNode.removeChild(r); if (!VC.on) return; VC.last = Date.now(); if (VC.asking) { VC.askQ.push({ retry: text, img: img }); } else ask(text, img); };
    d.appendChild(r);
  }
  // 2.3.12: one question at a time. Speech heard while a question is still being answered waits in a
  // queue and is answered next — it no longer cancels the pending answer (Dr Asif: "Hello" got no reply).
  function drain() {
    if (!VC.on || VC.asking || !VC.askQ.length) { VC.anchor = null; return; }
    var t = VC.askQ.shift();
    if (t && typeof t === "object" && t.retry) { ask(t.retry, t.img); return; }
    if (t && typeof t === "object") { VC.anchor = t.u || null; if (t.u) t.u.style.opacity = ""; t = t.t; }
    if (NOTE_RE.test(t)) { saveNote(); setTimeout(drain, 0); return; }
    if (CAM_RE.test(t) && !VC.img) { sayQ(LL("Camera khol raha hoon, tasveer lein.", "Opening the camera, take a photo.")); setTimeout(function () { camera(t); }, 900); return; }
    try { voiceMode = "cmd"; } catch (e) {}
    try { runVoiceAlts([t], true); } catch (e) { ask(t); }
    if (!VC.asking) setTimeout(drain, 0);
  }
  var FIRST_RE = /^([\s\S]{12,}?[.!?؟۔\n])\s+\S/;
  async function ask(text, img) {
    var s = VC.sess, g0 = VC.gen; VC.asking = true; VC.think = true; setPhase("think");
    noteOff();
    var a = addBubble("a thinking", '<span class="spin"></span> ' + esc2(LL("Soch raha hoon…", "Thinking…")));
    var an = VC.anchor; VC.anchor = null; // answer goes right under its own question
    try { if (a && an && an.parentNode === a.parentNode && an.nextSibling !== a) an.parentNode.insertBefore(a, an.nextSibling); } catch (e) {}
    var spokeFirst = false, firstLen = 0;
    window.aiOnChunk = function (t) {
      if (!VC.on || s !== VC.sess) return;
      if (a) { a.classList.add("streaming"); a.textContent = t; }
      if (!spokeFirst && g0 === VC.gen) { var m = FIRST_RE.exec(t); if (m && !/^\s*(ACTION|REMEMBER|REPORT)\b/.test(m[1])) { spokeFirst = true; firstLen = m[1].length; VC.think = false; sayQ(m[1]); } }
    };
    var r;
    try { r = await aiAsk(text, img || null); } catch (e) { r = { text: "⚠️ " + LL("Kuch masla hua, Retry dabayein.", "Something went wrong, please tap Retry."), err: true }; }
    finally { window.aiOnChunk = null; }
    VC.think = false; VC.asking = false;
    try { renderChat(); } catch (e) {}
    if (!VC.on || s !== VC.sess) { if (a && a.classList.contains("thinking")) a.parentNode && a.parentNode.removeChild(a); return; }
    if (r && r.stale) { r = { text: r.text, speak: r.text, err: !String(r.text || "").trim() }; }
    var shown = String((r && r.text) || "").replace(/^[\u23F3\u26A0\uFE0F\u{1F511}\u{1F4F6}\u{1F310}\s]+/u, "").trim();
    if (!shown) { r = { text: "", err: true }; shown = LL("Jawab nahi aaya. Retry dabayein.", "No reply came back. Please tap Retry."); }
    if (a && !a.parentNode) { var o = box(); if (o) o.appendChild(a); }
    if (a) { a.className = "cv a" + (r.err ? " err" : ""); a.textContent = shown; if (!r.err) shareBtn(a, shown); else retryBtn(a, text, img); }
    VC.turns.push({ u: text, a: shown });
    var sp = String(r.speak || r.text || shown).replace(/^[\u23F3\u26A0\uFE0F\u{1F511}\u{1F4F6}\u{1F310}\s]+/u, "").trim();
    if (VC.gen !== g0) { pump(); } // he talked over this answer: it stays on screen, the voice does not go on
    else if (spokeFirst) {
      var restTxt = shown.length > firstLen ? shown.slice(firstLen) : "";
      if (sp !== shown) { // reply had hidden parts: speak what is left of the spoken version
        var k = sp.indexOf(shown.slice(0, Math.min(20, firstLen)).trim());
        restTxt = k === 0 && sp.length > firstLen ? sp.slice(firstLen) : restTxt;
      }
      if (restTxt.trim()) sayQ(restTxt); else pump();
    } else sayQ(r.err ? shown : sp);
    setTimeout(drain, 0);
  }
  try {
    var _ca = convoAsk;
    convoAsk = function (text) { if (VC.on) { var img = VC.img; VC.img = null; return ask(text, img); } return _ca.apply(this, arguments); };
    window.convoAsk = convoAsk;
  } catch (e) {}

  /* ---------- camera: "ye kya hai" ---------- */
  function shrink(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var s = Math.min(1, 1024 / Math.max(im.width, im.height)), c = document.createElement("canvas");
          c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
          var u = c.toDataURL("image/jpeg", 0.82); res({ mime: "image/jpeg", data: u.split(",")[1], url: u });
        };
        im.onerror = rej; im.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }
  function camera(q) {
    var inp = document.getElementById("vcCamInp");
    if (!inp) { inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.setAttribute("capture", "environment"); inp.id = "vcCamInp"; inp.style.display = "none"; document.body.appendChild(inp); }
    inp.value = ""; VC.camQ = q || LL("Ye kya hai?", "What is this?"); VC.camOpen = true;
    try { N.call("vcPause", true); } catch (e) {}
    inp.onchange = async function () {
      VC.camOpen = false;
      try { N.call("vcPause", false); } catch (e) {}
      VC.last = Date.now();
      var f = inp.files && inp.files[0]; if (!f) { setPhase("listen"); return; }
      try {
        var im = await shrink(f);
        var u = addBubble("u", '<img src="' + im.url + '" style="max-width:160px;border-radius:12px;display:block;margin-bottom:6px">' + esc2(VC.camQ));
        hush(); if (VC.asking) { VC.askQ.push({ retry: VC.camQ + " " + LL("(Is tasveer ko dekh kar mukhtasar jawab dein.)", "(Look at this photo and answer briefly.)"), img: im }); return; } ask(VC.camQ + " " + LL("(Is tasveer ko dekh kar mukhtasar jawab dein.)", "(Look at this photo and answer briefly.)"), im);
      } catch (e) { try { toast("Photo could not be read", "err"); } catch (er) {} }
    };
    inp.click();
  }
  window.jaVcCamera = camera;

  /* ---------- "note bana lo": summary of this conversation -> Notes ---------- */
  async function saveNote() {
    var turns = VC.turns.slice(-20);
    if (!turns.length) { sayQ(LL("Abhi koi baat nahi hui jis ka note banaun.", "There is nothing to note yet.")); return; }
    var key = localStorage.getItem(LS_KEY), txt = turns.map(function (t) { return "User: " + t.u + "\nAssistant: " + t.a; }).join("\n\n"), sum = "";
    if (key && navigator.onLine) {
      try {
        var rr = await aiRun(async function (m) {
          var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Write a short note (title line, then 3-8 bullet points) summarising this voice conversation, in the same language the user spoke. Keep names, numbers, dates and decisions exactly.\n\n" + txt.slice(0, 12000) }] }], generationConfig: { temperature: 0.2 } }) });
          var j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, ok: r.ok, j: j };
        });
        if (rr && rr.ok) sum = ((((rr.j || {}).candidates || [])[0] || {}).content || {}).parts.map(function (x) { return x.text || ""; }).join("").trim();
      } catch (e) {}
    }
    if (!sum) sum = "Voice chat " + new Date().toLocaleString() + "\n\n" + txt.slice(0, 1900);
    var ok = false; try { ok = addNote(sum); } catch (e) {}
    var d = addBubble("a", esc2(ok ? LL("📝 Note save ho gaya (Notes me dekhein).", "📝 Note saved (see Notes).") : LL("Note save nahi hua.", "Could not save the note.")));
    sayQ(ok ? LL("Note save ho gaya.", "Note saved.") : LL("Note save nahi hua.", "Could not save the note."));
  }

  /* ---------- session ---------- */
  function startVC() {
    if (VC.on) return;
    if (!localStorage.getItem(LS_KEY)) { try { toast(LL("Voice chat ke liye pehle AI chat me apni Gemini key lagayein", "Add your Gemini key in AI chat first"), "warn"); } catch (e) {} return false; }
    var ok = false; try { ok = !!Assistant.vcStart(); } catch (e) {}
    if (!ok) return false; // mic permission popup or no mic — the old way is not started (it beeps)
    cancelBarge();
    VC.on = true; VC.ended = false; VC.turns = []; VC.gen++; VC.sess++; VC.asking = false; VC.askQ = []; VC.busy = 0; VC.last = Date.now(); VC.q = []; VC.playing = false; VC.think = false;
    convo.on = true; convo.fails = 0; convo.gen++; convo.hfWas = false;
    try { if (curTab !== "s-home") go("s-home"); } catch (e) {}
    var o = box(); if (o) { o.classList.remove("hidden"); /* web 2.3.14: keep earlier voice messages on the home screen (Dr Asif: next message removed the previous one) */ var stale = o.querySelectorAll(".cv.thinking"); stale.forEach(function (n) { n.parentNode.removeChild(n); }); }
    bar(); setPhase("listen");
    clearInterval(VC.poll);
    VC.poll = setInterval(function () {
      if (!VC.on) { clearInterval(VC.poll); return; }
      if (speaking() || VC.think || VC.busy) { VC.last = Date.now(); return; }
      if (Date.now() - VC.last > SILENCE_MS) end(true, true);
    }, 1000);
    return true;
  }
  function end(quiet, bySilence) {
    if (!VC.on) return;
    cancelBarge();
    VC.on = false; VC.ended = true; clearInterval(VC.poll); VC.sess++; VC.askQ = []; VC.asking = false;
    try { N.call("vcStop"); } catch (e) {}
    hush();
    convo.on = false; convo.gen++;
    try { clearTimeout(convo.ttsT); } catch (e) {}
    bar();
    if (bySilence) addBubble("a", esc2(LL("😴 Kuch der koi baat nahi hui — voice chat band. “Jilan” bolein ya orb dabayein.", "😴 Quiet for a while — voice chat ended. Say “Jilan” or tap the orb.")));
    if (!quiet) { try { _ns(LL("Theek hai, Allah Hafiz", "OK, bye")); } catch (e) {} }
    try { orbPhase(""); orbState("idle"); } catch (e) {}
    try { if (nf("voskResume")) setTimeout(function () { N.call("voskResume"); }, 1500); } catch (e) {}
  }
  window.jaVcEnd = end;
  window.vcPermOk = function () { setTimeout(function () { try { convoStart(); } catch (e) {} }, 300); };

  try {
    var _cs = convoStart;
    convoStart = function () {
      if (vcAvail()) { if (convo.on && !VC.on) { try { convoStop(true); } catch (e) {} } if (startVC() !== false) return; if (!localStorage.getItem(LS_KEY)) return; return; }
      return _cs.apply(this, arguments);
    };
    window.convoStart = convoStart;
    var _cl = convoListen;
    convoListen = function () { if (VC.on) { if (!speaking() && !VC.think) setPhase("listen"); return; } return _cl.apply(this, arguments); };
    window.convoListen = convoListen;
    var _cst = convoStop;
    convoStop = function (silent, sayBye) { if (VC.on) { end(!sayBye && !!silent); return; } return _cst.apply(this, arguments); };
    window.convoStop = convoStop;
    var _caf2 = convoAfterSpeak;
    convoAfterSpeak = function () { if (VC.on) return; return _caf2.apply(this, arguments); };
    window.convoAfterSpeak = convoAfterSpeak;
  } catch (e) {}
  // orb tap while in voice chat: speaking -> stop the voice and listen; otherwise end
  try {
    var orb = document.getElementById("orb");
    if (orb) {
      var _oc = orb.onclick;
      orb.onclick = function (ev) {
        if (VC.on) { if (speaking()) { hush(); setPhase("listen"); VC.last = Date.now(); } else end(false); return; }
        return _oc && _oc.call(this, ev);
      };
    }
  } catch (e) {}

  /* ---------- native events ---------- */
  window.vcOnSpeechStart = function () {
    if (!VC.on) return;
    VC.last = Date.now(); VC.speechAt = Date.now();
    /* web 2.3.15: do NOT stop the reply voice on the first blip. Light/short noise ends before
       BARGE_MS and cancels the interrupt; only sustained speech (or a real transcript) hushes. */
    if (speaking()) { armBarge(); return; }
    if (!VC.think && !VC.asking) setPhase("listen");
    var h = document.getElementById("orbHint"); if (h && !VC.asking) h.textContent = LL("Sun raha hoon…", "Listening…");
  };
  window.vcOnNoise = function () {
    cancelBarge(); // it was only noise — the reply voice / pending work carries on
    if (VC.on && !speaking() && !VC.think && !VC.asking) setPhase("listen");
  };
  window.vcOnError = function () { if (VC.on) { end(true); try { toast(LL("Mic band ho gaya — orb dobara dabayein", "Microphone stopped — tap the orb again"), "warn"); } catch (e) {} } };
  window.vcOnUtterance = async function () {
    if (!VC.on) return;
    cancelBarge(); // segment ended; interrupt only if the transcript turns out to be real speech
    var wav = ""; try { wav = Assistant.vcTake(); } catch (e) {}
    if (!wav) return;
    var s = VC.sess; VC.last = Date.now(); VC.busy++;
    /* web 2.3.15: no hush and no bubble yet — a noise segment must not stop the reply voice,
       cancel the pending answer, or flicker a listening bubble on screen. */
    if (!VC.asking && !speaking()) { VC.think = true; setPhase("think"); }
    var r = await transcribe(wav);
    VC.busy = Math.max(0, VC.busy - 1);
    if (!VC.asking) VC.think = false;
    if (!VC.on || s !== VC.sess) return;
    if (r.err) {
      if (VC.speechAt && Date.now() - VC.speechAt < 900 && r.err === "net") { if (!VC.asking && !speaking()) setPhase("listen"); return; } // short noise + network hiccup: stay silent
      var m = r.err === "nokey" ? LL("Pehle Gemini key lagayein.", "Add your Gemini key first.") : r.err === "quota" ? LL("Google ki had poori ho gayi, thori der baad.", "Google limit reached, try a bit later.") : LL("Internet slow hai, dobara bolein.", "Network is slow, please say it again.");
      addBubble("a err", esc2(m)); if (!VC.asking && !speaking()) sayQ(m); return;
    }
    var t = String(r.text || "").trim();
    if (!t) { if (!VC.asking && !speaking()) setPhase("listen"); return; } // noise: nothing was cancelled
    if (!END_RE.test(t) && t.replace(/[\s.,!?؟۔،]/g, "").length < 3) { if (!VC.asking && !speaking()) setPhase("listen"); return; } // tiny fragment
    if (speaking()) hush(); // confirmed real speech: now stop the reply voice (barge-in)
    var u = addBubble("u", esc2(t));
    VC.last = Date.now();
    if (END_RE.test(t)) { end(false); return; }
    if (VC.askQ.length >= 3) VC.askQ.shift();
    VC.askQ.push({ t: t, u: u });
    if (VC.asking && u) { u.style.opacity = ".75"; }
    drain();
  };
  window.vcMediaButton = function () {
    try { if (VC.on) { if (speaking()) { hush(); setPhase("listen"); VC.last = Date.now(); } else end(false); return; } go("s-home"); convoStart(); } catch (e) {}
  };
  // app goes to background (home button / screen off): end the chat so the mic is not left open
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") { if (VC.on && VC.camOpen) setTimeout(function () { if (VC.camOpen) { VC.camOpen = false; try { N.call("vcPause", false); } catch (e) {} VC.last = Date.now(); } }, 1500); return; }
    if (VC.on && !VC.camOpen) setTimeout(function () { if (document.visibilityState === "hidden" && VC.on && !VC.camOpen) end(true); }, 8000);
  });
  window.jaVcAvail = vcAvail;

  /* ---------- Share to WhatsApp also in the action row under every AI chat answer ---------- */
  var WA_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.2-1.2-.2-.2-.4-.3z"/></svg>';
  function waRows() {
    try {
      var c = document.getElementById("chat"); if (!c) return;
      c.querySelectorAll(".jaActs").forEach(function (row) {
        if (row.querySelector('[data-a="wa"]') || !row.querySelector('[data-a="share"]')) return;
        var b = document.createElement("button"); b.type = "button"; b.setAttribute("data-a", "wa"); b.setAttribute("aria-label", "Share to WhatsApp"); b.innerHTML = WA_SVG;
        b.onclick = function (e) {
          e.stopPropagation();
          var msg = row.parentNode, box = msg && msg.querySelector(".jaMd");
          var t = ((box && box.innerText) || (msg && msg.innerText) || "").trim(); shareWA(t);
        };
        row.insertBefore(b, row.querySelector('[data-a="share"]'));
      });
    } catch (e) {}
  }
  function hookRC() { // other layers wrap renderChat after load, so wrap the newest one
    try {
      if (renderChat.__v236) return;
      var o = renderChat, n = function () { var r = o.apply(this, arguments); waRows(); return r; };
      n.__v236 = 1; if (o.__v224) n.__v224 = o.__v224;
      renderChat = n; window.renderChat = n; waRows();
    } catch (e) {}
  }
  hookRC(); var hk = 0, hkT = setInterval(function () { hookRC(); if (++hk > 15) clearInterval(hkT); }, 2000);
})();
