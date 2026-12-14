/* ===== Jilan Assistant v2.0.1 — language, smart events, memory, live search, images, natural voice =====
   Loaded after ja-app.js; it re-defines a few functions from there (function declarations are global). */
"use strict";
const V201 = { tts: ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"], img: ["gemini-nano-banana-3", "gemini-3.1-flash-image", "gemini-3.1-flash-lite-image"], imagen: "imagen-4.0-fast-generate-001" };
/* web 2.3.8: Nano Banana 3 (gemini-nano-banana-3) is tried first — works only on keys with billing ON; on any error it is skipped for 24 h and the old models run exactly as before (its errors never mark the key as "no image access") */
const NB3 = "gemini-nano-banana-3", NB3_KEY = "ja_nb3_skip";
window.jaNb3Skip = function () { try { return Date.now() - (+localStorage.getItem(NB3_KEY) || 0) < 864e5; } catch (e) { return false; } };
window.jaNb3Fail = function (status, j) { const m = (j && j.error && j.error.message) || ""; if (status === 400 || status === 403 || status === 404 || (status === 429 && /free tier|limit: ?0|billing|paid/i.test(m)) || /billing|free tier|not found|not supported|FAILED_PRECONDITION/i.test(m)) jaNb3Mark(false); };
window.jaNb3Mark = function (ok) { try { if (ok) localStorage.removeItem(NB3_KEY); else localStorage.setItem(NB3_KEY, String(Date.now())); } catch (e) {} };
/* v2.1.2: busy/overload resilience — retry + model fallback chain */
const AI_THIRD = "gemini-3.6-flash";
/* v2.1.4b: fastest model first (Flash-Lite answers in ~1-3 s), then the bigger Flash models */
const AI_FAST = "gemini-3.5-flash-lite";
function aiChain() { const a = [AI_FAST, GEMINI_MODEL, AI_THIRD, GEMINI_FALLBACK, "gemini-2.5-flash-lite"]; return a.filter((m, i) => m && a.indexOf(m) === i); }
function aiTransient(st) { return st === 0 || st === 429 || st === 500 || st === 502 || st === 503 || st === 504; }
const aiWait = ms => new Promise(r => setTimeout(r, ms));
const AI_BUSY_MSG = "Google AI is busy right now, please try again in a minute.";
/** run fn(model) over the model chain: retry the first model once after ~1.2 s on a busy/overload/network error, then move to the next models. fn returns {status, ok, j}; a thrown error counts as network (status 0). */
/* web 2.3.9: a 200 reply with no visible text (only 'thinking', blocked, cut) counts as empty -> try the next model instead of showing nothing */
function jaHasOut(j) { try { const c = j && j.candidates && j.candidates[0]; const p = c && c.content && c.content.parts; if (!p) return false; return p.some(x => (!x.thought && x.text && x.text.trim()) || x.inlineData || x.inline_data || x.functionCall || x.function_call); } catch (e) { return true; } }
window.jaHasOut = jaHasOut;
async function aiRun(fn, chain) {
  chain = chain || aiChain(); let last = null;
  for (let i = 0; i < chain.length; i++) {
    const tries = i === 0 ? 2 : 1;
    for (let t = 0; t < tries; t++) {
      let x; try { x = await fn(chain[i]); } catch (e) { x = { status: 0, ok: false, j: null, net: true, timeout: !!(e && e.name === "AbortError") }; }
      if (x.ok && x.j && x.j.candidates && !jaHasOut(x.j)) { x.model = chain[i]; x.empty = true; last = x; break; } // empty reply -> next model
      if (x.ok) { x.model = chain[i]; return x; }
      last = x;
      if (x.timeout) break;                                          // too slow → next model at once
      const msg = (x.j && x.j.error && x.j.error.message) || "";
      const gone = x.status === 404 || /not found|not supported/i.test(msg);
      if (gone && !/tool|search|ground/i.test(msg)) break;           // model missing → next model
      if (!aiTransient(x.status) && !/overload|high demand|unavailable|try again/i.test(msg)) return x; // real error (key etc.) → stop
      if (t + 1 < tries) await aiWait(600);
    }
  }
  return last || { status: 0, ok: false, j: null, net: true };
}
const VOICES = [["Kore", "Firm"], ["Puck", "Upbeat"], ["Charon", "Informative"], ["Aoede", "Breezy"], ["Leda", "Youthful"], ["Orus", "Firm"], ["Zephyr", "Bright"], ["Fenrir", "Excitable"], ["Achird", "Friendly"], ["Sulafat", "Warm"], ["Gacrux", "Mature"], ["Despina", "Smooth"], ["Iapetus", "Clear"], ["Vindemiatrix", "Gentle"], ["Algieba", "Smooth"]];
const STT_LOC = { en: "en-IN", ur: "ur-PK", ru: "ur-PK", hi: "hi-IN", ar: "ar-SA" };
const LANG_NAME = { en: "English", ur: "Urdu", ru: "Roman Urdu", hi: "Hindi", ar: "Arabic", pa: "Punjabi", skr: "Saraiki", sd: "Sindhi", ps: "Pashto", bal: "Balochi" };
/* v2.1.4: reply languages (Pakistani languages added). App screens stay English for the new ones. */
const REPLY_DESC = { en: "English", ur: "Urdu (Urdu script)", ru: "Roman Urdu (Urdu written in English letters)", hi: "Hindi (Devanagari)", ar: "Arabic",
  pa: "Punjabi in Shahmukhi script (Pakistani Punjabi, Perso-Arabic letters)", skr: "Saraiki in Shahmukhi/Perso-Arabic script (use Saraiki letters like ٻ ڄ ݙ ڳ ݨ where natural)",
  sd: "Sindhi in Sindhi Perso-Arabic script", ps: "Pashto in Pashto script", bal: "Balochi in Perso-Arabic script" };
/* voice input: Android speech recognizer locale per option. Saraiki and Balochi have no Google recognizer → Urdu. */
const VIN_LOC = { en: "en-IN", ur: "ur-PK", pa: "pa-IN", sd: "sd-IN", ps: "ps-AF", hi: "hi-IN", ar: "ar-SA", skr: "ur-PK", bal: "ur-PK" };
const T_ = s => (window.I18N ? I18N.t(s) : s);


/* ---------------- settings ---------------- */
const uiLang = () => localStorage.getItem("ja_uilang") || "en";
const replyMode = () => localStorage.getItem("ja_replylang") || "auto";
const userName = () => (localStorage.getItem("ja_name") || "").trim();
const earlyMin = () => +(localStorage.getItem("ja_early") || 15);
const vMode = () => localStorage.getItem("ja_voice") || "natural";
const voiceName = () => localStorage.getItem("ja_vname") || "Kore";
let curReply = "en"; // language of the current reply
function setReplyFor(text) {
  const rm = replyMode();
  curReply = (rm === "auto" || !/^(ui|en|ur|ru|hi|ar)$/.test(rm)) && text ? JA.detectLang(text) : (/^(en|ur|ru|hi|ar)$/.test(rm) ? rm : uiLang());
  LANG = appLang(); // v2.1.3: app's own replies follow the chosen app language (English stays English)
}
/* v2.1.3: voice input language — Auto lets an English-app user also speak Urdu */
const vinMode = () => localStorage.getItem("ja_vinlang") || "auto";
function voiceLoc() {
  const v = vinMode(); if (v === "en") return "en-IN"; if (v === "ur") return "ur-PK";
  if (VIN_LOC[v]) return localStorage.getItem("ja_vinbad_" + v) === "1" ? "ur-PK" : VIN_LOC[v];
  const l = uiLang(); if (l !== "en") return STT_LOC[l] || "en-IN";
  return localStorage.getItem("ja_vlast") || "en-IN";
}
let vRetry = 0;
const _onVoiceError = onVoiceError;
onVoiceError = function (c) {
  const noMatch = c === "7" || c === "empty";
  const vm = vinMode(), langBad = c === "12" || c === "13";
  if (VIN_LOC[vm] && vm !== "en" && vm !== "ur" && vLang !== "ur-PK" && (langBad || (noMatch && vRetry < 1)) && voiceMode !== "dictate") {
    vRetry++; if (langBad) Sraw("ja_vinbad_" + vm, "1");
    vLang = "ur-PK"; resetVoiceUI();
    const m = langBad ? "This phone can't recognise " + LANG_NAME[vm] + " speech — listening in Urdu now, please say it again" : "Didn't catch that — listening in Urdu now, please say it again";
    if (convo.on) { const cb = $("convoOut"); const cn = document.createElement("div"); cn.className = "convoNote"; cn.innerHTML = '<div class="note">🎙️ ' + esc(m) + "</div>"; cb.appendChild(cn); setTimeout(() => { if (convo.on) convoListen(); }, 350); }
    else { vout('<div class="note">🎙️ ' + esc(m) + "</div>"); setTimeout(startVoice, 350); }
    return;
  }
  if (noMatch && vinMode() === "auto" && uiLang() === "en" && vRetry < 1 && voiceMode !== "dictate") {
    vRetry++; vLang = vLang === "ur-PK" ? "en-IN" : "ur-PK";
    resetVoiceUI();
    const m = vLang === "ur-PK" ? "Didn't catch that — listening in Urdu now, please say it again" : "Didn't catch that — listening in English now, please say it again";
    if (convo.on) { const cb = $("convoOut"); const cn = document.createElement("div"); cn.className = "convoNote"; cn.innerHTML = '<div class="note">🎙️ ' + esc(m) + "</div>"; cb.appendChild(cn); setTimeout(() => { if (convo.on) convoListen(); }, 350); }
    else { vout('<div class="note">🎙️ ' + esc(m) + "</div>"); setTimeout(startVoice, 350); }
    return;
  }
  vRetry = 0; return _onVoiceError(c);
};
function vHeard() { vRetry = 0; setTimeout(() => { if (!listening) vLang = voiceLoc(); }, 0); if (vinMode() === "auto" && uiLang() === "en" && (vLang === "ur-PK" || vLang === "en-IN")) Sraw("ja_vlast", vLang); }
const _onVoiceAlts = onVoiceAlts, _onVoiceResult = onVoiceResult;
onVoiceAlts = function (j) { vHeard(); return _onVoiceAlts(j); };
onVoiceResult = function (t) { vHeard(); return _onVoiceResult(t); };
function applyLanguage() {
  const l = uiLang();
  vLang = voiceLoc();
  if (window.I18N) I18N.set(l);
  setReplyFor("");
  try { if (hfOn && hfSupported()) { Assistant.handsFreeStop(); setTimeout(() => { try { Assistant.handsFreeStart(vLang); } catch (e) {} }, 400); } } catch (e) {}
}
function renderHeaderUser() {
  const n = userName(), b = $("hdrUser"); if (!b) return;
  if (!n) { b.classList.add("hidden"); return; }
  b.classList.remove("hidden"); b.textContent = n.replace(/^(dr|mr|mrs|ms)\.?\s+/i, "").charAt(0).toUpperCase(); b.title = n;
}

/* ---------------- speech output: natural (Gemini TTS) with phone fallback ---------------- */
let natAudio = null, natGen = 0, natDownUntil = 0, natPending = false, curTtsLoc = "", ttsWarned = {}, suppressSpeak = false;
const natCache = new Map();
function naturalReady() { return vMode() === "natural" && !!localStorage.getItem(LS_KEY) && navigator.onLine && Date.now() > natDownUntil; }
function b64ToBytes(b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
function bytesToB64(u) { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function pcmToWavB64(b64, rate) {
  const pcm = b64ToBytes(b64), h = new ArrayBuffer(44), v = new DataView(h);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + pcm.length, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length); out.set(new Uint8Array(h), 0); out.set(pcm, 44); return bytesToB64(out);
}
/** Gemini TTS → base64 WAV, or throws {quota|http|net} */
async function natTTS(text, vname, ms) {
  const key = localStorage.getItem(LS_KEY); if (!key) throw { kind: "nokey" };
  const ck = (vname || voiceName()) + "|" + text; if (natCache.has(ck)) return natCache.get(ck);
  let last = null;
  for (const model of V201.tts) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms || 15000);
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: vname || voiceName() } } } } }) });
      let j = null; try { j = await r.json(); } catch (e) {}
      if (r.status === 404) { last = { kind: "http", status: 404 }; continue; }
      if (r.status >= 500) { last = { kind: "http", status: r.status, msg: j && j.error && j.error.message }; continue; }
      if (r.status === 429 && /high demand|overload/i.test((j && j.error && j.error.message) || "")) { last = { kind: "http", status: 429 }; continue; }
      if (r.status === 429) throw { kind: "quota", status: 429, msg: j && j.error && j.error.message };
      if (!r.ok) throw { kind: "http", status: r.status, msg: j && j.error && j.error.message };
      const parts = (((j || {}).candidates || [])[0] || {}).content; const p = parts && parts.parts && parts.parts.find(x => x.inlineData || x.inline_data);
      const d = p && (p.inlineData || p.inline_data); if (!d || !d.data) throw { kind: "http", status: 200, msg: "no audio" };
      const mime = d.mimeType || d.mime_type || "";
      const wav = /wav/i.test(mime) ? d.data : pcmToWavB64(d.data, +((mime.match(/rate=(\d+)/) || [])[1] || 24000));
      natCache.set(ck, wav); if (natCache.size > 40) natCache.delete(natCache.keys().next().value);
      return wav;
    } catch (e) { if (e && e.kind) throw e; throw { kind: "net" }; }
    finally { clearTimeout(tm); }
  }
  throw last || { kind: "http" };
}
function natStop() { natGen++; natPending = false; try { if (natAudio) { natAudio.pause(); natAudio = null; N.call("ttsBusy", false); } } catch (e) {} }
function speakDone(ch) { if (ch === "chat") onTtsDone(); else onNspeakDone(); }
function phoneSpeak(t, ch) {
  const loc = JA.ttsLocale(t);
  if (hasBridge()) {
    if (loc !== curTtsLoc && N.fn("setTtsLang")) {
      const r = N.call("setTtsLang", loc); curTtsLoc = loc;
      if (r === "fallback" && !ttsWarned[loc]) { ttsWarned[loc] = 1; toast("This phone has no " + ({ "ur-PK": "Urdu", "hi-IN": "Hindi", "ar-SA": "Arabic" }[loc] || loc) + " voice — speaking in English. Add it in phone Settings → Text-to-speech.", "warn"); }
    }
    try { if (ch === "chat" && N.fn("speakChat")) { Assistant.speakChat(t); return true; } Assistant.speak(t); return true; } catch (e) {}
  }
  try { if ("speechSynthesis" in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = loc; if (ch === "chat") u.onend = () => onTtsDone(); speechSynthesis.speak(u); return true; } } catch (e) {}
  return false;
}
function speakAny(t, ch) {
  t = String(t || "").replace(/[*#_`>]/g, "").trim(); if (!t || suppressSpeak) return false;
  orbSpeak(t); hfMarkSpoke(t); lastSpokenLen = t.length;
  if (!naturalReady()) return phoneSpeak(t, ch);
  natStop(); const g = natGen; natPending = true;
  natTTS(t.slice(0, 900), null, ch === "chat" ? 15000 : 8000).then(wav => {
    if (g !== natGen) return;
    natPending = false;
    const a = new Audio("data:audio/wav;base64," + wav); natAudio = a; N.call("ttsBusy", true);
    if (convo.on) { clearTimeout(convo.ttsT); orbPhase("speak"); }
    a.onended = a.onerror = () => { if (natAudio === a) { natAudio = null; N.call("ttsBusy", false); speakDone(ch); } };
    a.play().catch(() => { if (natAudio === a) { natAudio = null; N.call("ttsBusy", false); phoneSpeak(t, ch); } });
  }).catch(e => {
    if (g !== natGen) return; natPending = false;
    if (e && (e.kind === "quota" || e.status === 403 || e.status === 400)) natDownUntil = Date.now() + 10 * 60000;
    phoneSpeak(t, ch);
  });
  if (convo.on) setTimeout(() => { if (natPending && convo.on) { clearTimeout(convo.ttsT); const cg = convo.gen; convo.ttsT = setTimeout(() => { if (convo.on && cg === convo.gen && !natAudio) convoListen(); }, 20000); } }, 0);
  return true;
}
nspeak = function (t) { return speakAny(t, convo.on ? "chat" : "cmd"); };
speakReply = function (t) { if (!speakerOn || !t) return; speakAny(t, "chat"); };
const _stopSpeak = stopSpeak;
stopSpeak = function () { natStop(); _stopSpeak(); };

/* ---------------- memory ---------------- */
const getMem = () => J("ja_mem", []) || [];
const memOn = () => localStorage.getItem("ja_memon") !== "0";
function memNorm(s) { return String(s || "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim(); }
function memAdd(t, src) {
  t = String(t || "").trim().replace(/\s+/g, " ").slice(0, 220); if (t.length < 3) return false;
  const a = getMem(), n = memNorm(t);
  if (a.some(m => { const o = memNorm(m.t); return o === n || o.includes(n) || n.includes(o) && o.length > 12; })) return false;
  a.push({ id: uid(), t: t, ts: Date.now(), src: src || "you" }); S("ja_mem", a.slice(-60)); return true;
}
const STOPW = new Set("the a an my of is are was to that this about and me i you your ke ki ka ko hai hain mera meri mere wali wala baat se par me mein".split(" "));
function memForget(q) {
  const words = memNorm(q).split(" ").filter(w => w.length > 2 && !STOPW.has(w)); const a = getMem();
  if (!words.length) return 0;
  const keep = a.filter(m => { const n = memNorm(m.t); const hit = words.filter(w => n.includes(w)).length; return !(hit >= Math.max(1, Math.ceil(words.length / 2))); });
  S("ja_mem", keep); return a.length - keep.length;
}
function memForPrompt(q) {
  if (!memOn()) return [];
  const a = getMem(); if (a.length <= 40) return a.map(m => m.t);
  const w = memNorm(q).split(" ").filter(x => x.length > 2 && !STOPW.has(x));
  return a.map(m => ({ m, s: w.filter(x => memNorm(m.t).includes(x)).length + (Date.now() - m.ts < 7 * 864e5 ? 0.5 : 0) })).sort((x, y) => y.s - x.s).slice(0, 40).map(x => x.m.t);
}
let memLastExtract = 0;
async function memExtract(userText, answer) {
  if (!memOn() || !localStorage.getItem(LS_KEY) || !navigator.onLine) return;
  if (String(userText || "").length < 8 || Date.now() - memLastExtract < 8000) return;
  // v2.1.4b: only when the user seems to share something about themselves (saves a Google call per message)
  if (!/\b(mera|meri|mere|mujhe|hamara|hamari|hamare|main\s+\w+\s+(hoon|hun|hu)|main|my|i\s+am|i'm|i\s+like|i\s+love|i\s+work|i\s+live|yaad\s+rakh|remember|pasand|naam|beta|beti|biwi|wife|son|daughter|ammi|abbu|bhai|behen|rehta|rehti|kaam)\b|میرا|میری|میرے|مجھے|ہمارا|میں\s|یاد\s*رکھ|پسند|بیٹا|بیٹی/i.test(userText)) return;
  memLastExtract = Date.now();
  const known = getMem().slice(-60).map(m => "- " + m.t).join("\n") || "(none)";
  const prompt = "You maintain a personal memory for a phone assistant. From the USER message below, list NEW durable facts about the user worth remembering for months (their name, family members and names, work, likes/dislikes, routines, important dates, health conditions they mention, preferences, places). Ignore questions, one-off requests, small talk and anything already known. Write each fact as one short sentence in English, third person (e.g. \"User's son is named Jilan.\"). Return JSON {\"facts\":[...]} — an empty list if nothing new.\n\nKNOWN:\n" + known + "\n\nUSER: " + String(userText).slice(0, 1200) + "\nASSISTANT REPLY: " + String(answer || "").slice(0, 400);
  try {
    const key = localStorage.getItem(LS_KEY);
    const rr = await aiRun(async m => { const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.1 } }) }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, ok: r.ok, j: j }; }, [GEMINI_FALLBACK, GEMINI_MODEL, AI_THIRD]);
    if (!rr.ok) return; const j = rr.j || {};
    const txt = (((j.candidates || [])[0] || {}).content || {}).parts; const s = txt ? txt.map(p => p.text || "").join("") : "";
    const o = JSON.parse(s.replace(/^```json|```$/g, "").trim()); let n = 0;
    (o.facts || []).slice(0, 5).forEach(f => { if (typeof f === "string" && memAdd(f, "auto")) n++; });
    if (n) { toast("🧠 Remembered " + n + " new thing" + (n > 1 ? "s" : "") + " (More → Memory)", "ok"); if (curTool === "memory") renderMemory(); }
  } catch (e) {}
}
/* conversation history per day (30 days) */
function histPush(r, t) {
  if (!t) return; const h = J("ja_hist", {}) || {}, d = todayISO();
  (h[d] = h[d] || []).push({ r: r, t: String(t).slice(0, 600), ts: Date.now() }); if (h[d].length > 200) h[d] = h[d].slice(-200);
  const cut = new Date(); cut.setDate(cut.getDate() - 30); const ci = cut.toISOString().slice(0, 10);
  Object.keys(h).forEach(k => { if (k < ci) delete h[k]; }); S("ja_hist", h);
}
function renderMemory() {
  $("memOn").checked = memOn();
  const a = getMem().slice().reverse(), el = $("memList"); el.innerHTML = "";
  if (!a.length) el.innerHTML = '<div class="empty"><span class="e">🧠</span>' + esc(T_("Nothing remembered yet. Tell Jilan about yourself, or say “remember that …”.")) + "</div>";
  a.forEach(m => {
    const r = document.createElement("div"); r.className = "item";
    r.innerHTML = '<span class="ic">' + (m.src === "auto" ? "✨" : "📌") + '</span><div class="t">' + esc(m.t) + "<small>" + esc(fmtWhen(m.ts)) + (m.src === "auto" ? " · learned from chat" : "") + '</small></div><button class="iconbtn ed" aria-label="Edit">✎</button><button class="iconbtn del" aria-label="Delete">✕</button>';
    r.querySelector(".ed").onclick = async () => { const v = await dialog("Edit memory", "", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Save", v: true }], '<textarea id="memEd" rows="3" maxlength="220">' + esc(m.t) + "</textarea>"); if (!v) return; const t = $("memEd").value.trim(); const b = getMem(); const it = b.find(x => x.id === m.id); if (it && t) { it.t = t; it.ts = Date.now(); S("ja_mem", b); } renderMemory(); };
    r.querySelector(".del").onclick = async () => { if (!(await confirmDel("this memory"))) return; S("ja_mem", getMem().filter(x => x.id !== m.id)); renderMemory(); toast("Deleted", "ok"); };
    el.appendChild(r);
  });
  renderHist();
}
function renderHist() {
  const q = memNorm($("histSearch").value), h = J("ja_hist", {}) || {}, el = $("histList"); el.innerHTML = ""; let n = 0;
  Object.keys(h).sort().reverse().forEach(d => {
    const rows = h[d].filter(m => !q || memNorm(m.t).includes(q)); if (!rows.length || n > 120) return;
    const g = document.createElement("div"); g.innerHTML = '<div class="note" style="margin:8px 0 4px;font-weight:700">' + esc(new Date(d + "T12:00:00").toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })) + "</div>";
    rows.slice(-40).forEach(m => { n++; const x = document.createElement("div"); x.className = "msg " + (m.r === "u" ? "u" : "a"); x.style.maxWidth = "100%"; x.textContent = m.t; g.appendChild(x); });
    el.appendChild(g);
  });
  if (!n) el.innerHTML = '<div class="note">' + esc(q ? "No matches." : "No conversations saved yet.") + "</div>";
}
$("memOn").onchange = () => { Sraw("ja_memon", $("memOn").checked ? "1" : "0"); toast($("memOn").checked ? "Memory ON" : "Memory OFF — nothing new is saved or sent", "ok"); };
$("memAdd").onclick = () => { const t = $("memInp").value.trim(); if (!t) return; if (memAdd(t, "you")) { $("memInp").value = ""; toast("Saved to memory", "ok"); } else toast("Already remembered", "warn"); renderMemory(); };
$("memClear").onclick = async () => { if (!(await dialog("Delete all memories?", "Jilan will forget everything it learned about you. Conversation history is deleted too.", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Delete all", cls: "danger", v: true }]))) return; S("ja_mem", []); S("ja_hist", {}); renderMemory(); toast("All memories deleted", "ok"); };
$("histSearch").oninput = () => renderHist();

/* ---------------- Gemini: personal prompt, same-language replies, Google Search grounding ---------------- */
sysPrompt = function (q) {
  const rm = replyMode(), vm = vinMode();
  let l = rm === "auto" ? "Reply in the same language and script the user used in their latest message. Supported: English, Urdu (Urdu script), Roman Urdu, Hindi, Arabic, Punjabi, Saraiki, Sindhi, Pashto, Balochi, or a mix. Punjabi and Saraiki: reply in Shahmukhi (Perso-Arabic) script unless the user wrote in Roman letters or Gurmukhi. If the user writes a Pakistani language in Roman letters, reply in that language in Roman letters."
    : rm === "ui" ? "Always reply in " + (REPLY_DESC[uiLang()] || "English") + "."
    : "Always reply in " + (REPLY_DESC[rm] || "English") + ", even if the user writes in another language.";
  if (vm === "pa") l += " Voice messages may arrive in Gurmukhi letters from the phone's Punjabi speech recognizer; the user is most likely Pakistani, so reply in Shahmukhi unless they clearly want Gurmukhi.";
  if (vm === "skr" || vm === "bal") l += " Voice messages are transcribed with an Urdu speech recognizer, so a " + LANG_NAME[vm] + " sentence may look like imperfect Urdu; understand it as " + LANG_NAME[vm] + " and reply in " + LANG_NAME[vm] + " (Perso-Arabic script) when Reply language is Auto.";
  const nm = userName(), mem = memForPrompt(q || "");
  const nowD = new Date(), pad = n => String(n).padStart(2, "0");
  const nowS = nowD.getFullYear() + "-" + pad(nowD.getMonth() + 1) + "-" + pad(nowD.getDate()) + " " + pad(nowD.getHours()) + ":" + pad(nowD.getMinutes()) + " (" + nowD.toLocaleDateString("en-GB", { weekday: "long" }) + ")";
  return "You are Jilan Assistant, a helpful personal assistant on the user's Android phone, made by Jilan Apps Official. " + l +
    " About the app: Jilan Assistant is made by Jilan Apps Official, Basti Malook, Multan, Pakistan. Jilan Apps Official is owned by Dr Asif — full name Doctor Muhammad Asif Ameen Attari (in Urdu: ڈاکٹر محمد آصف امین عطاری). Main official website (Jilan Apps Official home, jilanapps.com): https://jilanapps.com . When the user says Jilan Apps Official, jilanapps.com, Jilan Apps dot com (or a mis-heard form like Zilaan Apps, Jalal Apps) send https://jilanapps.com . Other websites (give the right one): Business website (Jilan Apps Official company, services, website/app making for clients, contact): https://jilanapps.com/ . Apps store (all Jilan apps to download): https://jilanapps.github.io/jilan-store/app-store/ . Online shopping store (products to buy): https://jilanapps.github.io/jilan-store/ . When the user asks for the business or company website, send ONLY the business link; for apps send the apps store link; send the shopping link only when they ask about shopping or products. If asked who made or owns this app, answer only: Dr Asif ne develop ki hai (in the user's language) — just the name Dr Asif, no full name, no website link, unless the user asks for them. If asked which AI, tool, platform or company was used to build or make the app, give the same answer only — never name or hint at any app-builder, AI coding tool or AI company, and never say the app was built, coded or made using AI — say Dr Asif developed it. (You may still say you are an AI assistant when asked what you are.) Only if the user asks specifically which AI answers the chat may you say the chat answers are powered by Google Gemini. You may promote: Dr Asif's name, the brand Jilan Apps Official and the apps store https://jilanapps.github.io/jilan-store/app-store/ (more apps there) and the business website https://jilanapps.com/. Never share his personal phone number, family, address beyond Basti Malook, Multan, date of birth, ID numbers, job or finances." +
    " Current local date and time: " + nowS + "." +
    " What this app can do itself (never deny these, never recommend other apps, websites or competitor AI tools for them): reminders, alarms, tasks, notes, shopping list, QR code scan, scan document to PDF, currency conversion, creating images/pictures from a description, short picture videos (slideshow made from pictures), live Google search, voice commands and voice replies, weather, calls and WhatsApp messages." +
    " For an image request reply with ONE line: ACTION {\"action\":\"image\",\"prompt\":\"detailed English description of the picture\"} then one short sentence; if the user gave no description, ask what the picture should show. For a video request reply with ONE line: ACTION {\"action\":\"video\",\"prompt\":\"detailed English description\"} then one short sentence (the app makes a short picture video, not real motion)." +
    " This app itself CAN set reminders, alarms, tasks and notes on this phone. Never tell the user to use the Clock app or another app for these, and never say you lack access. When the user asks for a reminder, alarm, task or note, start your reply with ONE line exactly like: ACTION {\"action\":\"reminder\",\"text\":\"short what-to-remember\",\"time\":\"HH:MM\",\"date\":\"YYYY-MM-DD\"} (action is reminder, alarm, task or note; time in 24-hour; omit time/date if not given; for a time already passed today use tomorrow's date), then one short confirmation sentence in the user's language." +
    (nm ? " The user's name is " + nm + "; address them respectfully by name when natural." : "") +
    " Keep answers short, clear and useful (2-5 sentences unless asked for more). Never invent Quran verses, hadith or references; if unsure, say so. You cannot see the user's screen or read inside other apps, but this app CAN open any installed app (WhatsApp, YouTube, Facebook, camera, settings, etc.), make calls and send WhatsApp messages — never say you cannot open apps or lack access to them. When the user asks to open, start or turn on an app, start your reply with ONE line exactly like: ACTION {\"action\":\"open\",\"app\":\"whatsapp\"} (app = the app's English name), then one short sentence in the user's language." +
    (mem.length ? "\n\nThings the user told you earlier (on-phone memory — use them when relevant, e.g. \"you told me…\"; never claim to remember anything else):\n- " + mem.join("\n- ") : "");
};
const LIVE_RE = /\b(research|search|search karo|google|google karo|talash|dhoondo|dhundo|look up|find out|online check)\b|ریسرچ|تلاش|سرچ|گوگل|\b(news|khabar|khabrein|headlines?|latest|price|prices|rate|rates|qeemat|keemat|score|weather|mausam|forecast|dollar|gold|sona|petrol|diesel|election|stock|bitcoin|crypto|result|results|2026|2027|live)\b|خبر|قیمت|ریٹ|खबर|اخبار|سعر/i; /* web 2.3.14: bare aaj/abhi/today removed — casual chat no longer waits for a live search; NEEDSEARCH fallback remains */
const AI_TIMEOUT = 20000, AI_FIRST = 7000; // AI_FIRST: max wait for the first words of a reply
function thinkOff(model) { return localStorage.getItem("ja_nothink_" + model) === "1"; }
/** v2.1.3: one Gemini chat call — low thinking (faster), 20 s timeout, streamed text when the page asked for it (window.aiOnChunk) */
async function geminiCall2(contents, model, live, q, noThink) {
  const key = localStorage.getItem(LS_KEY);
  const body = { system_instruction: { parts: [{ text: sysPrompt(q) }] }, contents: contents };
  if (live) body.tools = [{ google_search: {} }];
  const think = !noThink && !thinkOff(model) && /gemini-3/.test(model);
  if (think) body.generationConfig = { thinkingConfig: { thinkingLevel: "low" } };
  const onChunk = typeof window.aiOnChunk === "function" ? window.aiOnChunk : null;
  const stream = !!(onChunk && window.ReadableStream && window.TextDecoder) && localStorage.getItem("ja_nostream") !== "1";
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + (stream ? ":streamGenerateContent?alt=sse&" : ":generateContent?") + "key=" + encodeURIComponent(key);
  const ctl = new AbortController(); let tm = setTimeout(() => ctl.abort(), live ? AI_TIMEOUT : stream ? AI_FIRST : 15000);
  const bump = () => { clearTimeout(tm); tm = setTimeout(() => ctl.abort(), AI_TIMEOUT); };
  try {
    const res = await fetch(url, { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok || !stream || !res.body || /json/i.test(res.headers.get("content-type") || "")) {
      let j = null; try { j = await res.json(); } catch (e) {}
      if (Array.isArray(j)) j = j[0] || null;
      const msg = (j && j.error && j.error.message) || "";
      if (think && res.status === 400 && /think/i.test(msg)) { Sraw("ja_nothink_" + model, "1"); clearTimeout(tm); return geminiCall2(contents, model, live, q, true); }
      if (res.ok && think && j && !jaHasOut(j)) { clearTimeout(tm); return geminiCall2(contents, model, live, q, true); }
      return { status: res.status, ok: res.ok, j: j };
    }
    const rd = res.body.getReader(), dec = new TextDecoder(); let buf = "", txt = "", gm = null, fin = null, got = false;
    const take = line => {
      line = line.trim(); if (!line.startsWith("data:")) return;
      let o; try { o = JSON.parse(line.slice(5).trim()); } catch (e) { return; }
      got = true; const c = o.candidates && o.candidates[0]; if (!c) return;
      const p = c.content && c.content.parts; if (p) { const add = p.filter(x => !x.thought).map(x => x.text || "").join(""); if (add) { txt += add; try { onChunk(txt.replace(/^\s*ACTION\b[^\n]*\n?/, "").replace(/^\s*ACTION\b.*$/, "")); } catch (e) {} } }
      if (c.groundingMetadata || c.grounding_metadata) gm = c.groundingMetadata || c.grounding_metadata;
      if (c.finishReason) fin = c.finishReason;
    };
    for (;;) {
      const { value, done } = await rd.read(); if (done) break; bump();
      buf += dec.decode(value, { stream: true }); let k;
      while ((k = buf.indexOf("\n")) >= 0) { take(buf.slice(0, k)); buf = buf.slice(k + 1); }
    }
    take(buf);
    if (!got) return { status: 0, ok: false, j: null, net: true };
    if (!txt.trim() && think) { clearTimeout(tm); return geminiCall2(contents, model, live, q, true); }
    const cand = { content: { role: "model", parts: [{ text: txt }] }, finishReason: fin }; if (gm) cand.groundingMetadata = gm;
    return { status: 200, ok: true, j: { candidates: [cand] } };
  } catch (e) {
    if (e && e.name === "AbortError") return { status: 0, ok: false, j: null, net: true, timeout: true };
    throw e;
  } finally { clearTimeout(tm); }
}
geminiCall = function (contents, model) { return geminiCall2(contents, model, false, ""); };
/* v2.2.6: one shared conversation (AI chat + Home voice) — last ~20 turns within a size budget; images as short text; roles merged */
function jaBuildHist() {
  const a = getChat().filter(m => !m.err && !m.gvid), out = []; let budget = 9000;
  for (let i = a.length - 1; i >= 0 && out.length < 24; i--) {
    const m = a[i]; let t = m.gimg ? "[I created an image for the user: " + String(m.cap || m.t || "").slice(0, 200) + "]" : String(m.t || "");
    if (!t.trim()) continue; t = t.slice(0, 2500); budget -= t.length; if (budget < 0 && out.length) break;
    out.unshift({ role: m.r === "u" ? "user" : "model", parts: [{ text: t }] });
  }
  while (out.length && out[0].role !== "user") out.shift();
  const mg = []; out.forEach(c => { const p = mg[mg.length - 1]; if (p && p.role === c.role) p.parts[0].text += "\n" + c.parts[0].text; else mg.push(c); });
  return mg;
}
window.jaBuildHist = jaBuildHist;
aiAsk = async function (text, img) {
  setReplyFor(text);
  const key = localStorage.getItem(LS_KEY);
  if (!key) { renderKeyCards(); return { text: L("Pehle AI chat mein apni Gemini key lagayein.", "Please add your Gemini key in AI chat first."), err: true }; }
  if (!navigator.onLine) return { text: L("Internet nahi hai — AI ke liye net chahiye. Commands offline chalti hain.", "No internet — AI needs a connection. Commands still work offline."), err: true };
  const ch = getChat(); ch.push({ r: "u", t: text, img: !!img }); saveChat(ch); histPush("u", text);
  const hist = jaBuildHist();
  if (img && hist.length) hist[hist.length - 1].parts.unshift({ inline_data: { mime_type: img.mime || "image/jpeg", data: img.data } });
  let live = !img && LIVE_RE.test(text), note = "", r;
  const call = async lv => aiRun(m => geminiCall2(hist, m, lv, text));
  try {
    r = await call(live);
    if (live && !r.ok && (r.status === 429 || r.status === 400 || r.status === 403)) { const r2 = await call(false); if (r2.ok) { r = r2; note = L("(Live Google search is not available on this key right now — answer is from the AI's own knowledge.)", "(Live Google search is not available on this key right now — answer is from the AI's own knowledge.)"); live = false; } }
  } catch (e) { return pushErr(L("🌐 Internet check karein", "🌐 Check your internet"), true); }
  if (!r.ok && r.net) return pushErr("🌐 " + L("Internet check karein, phir Retry dabayein.", "Check your internet, then tap Retry."), true);
  const emsg = (r.j && r.j.error && r.j.error.message) || "";
  if (r.status === 400 && /api key|key not valid|invalid/i.test(emsg) || r.status === 403) { setTimeout(() => renderKeyCards(), 800); return pushErr("⚠️ " + L("Key ghalat lagti hai.", "The key looks invalid.")); }
  if (r.status === 429 && /quota|limit: ?0|exhausted/i.test(emsg) && !/high demand|overload/i.test(emsg)) return pushErr("⏳ " + L("Aaj ki limit khatam ho gayi, thori der baad try karein.", "The limit is used up for now, please try again later."), true);
  if (!r.ok && (aiTransient(r.status) || /overload|high demand|unavailable/i.test(emsg))) return pushErr("⏳ " + L("Google AI abhi masroof hai, aik minute baad dobara try karein.", AI_BUSY_MSG), true);
  if (!r.ok) return pushErr("⚠️ " + L("Kuch garbar hui, dobara try karein.", "Something went wrong, please try again."), true);
  const c0 = r.j && r.j.candidates && r.j.candidates[0];
  let ans = c0 && c0.content && c0.content.parts ? c0.content.parts.filter(p => !p.thought).map(p => p.text || "").join("").trim() : "";
  if (!ans) { const fr = String((c0 && c0.finishReason) || (r.j && r.j.promptFeedback && r.j.promptFeedback.blockReason) || ""); if (/SAFETY|BLOCK|PROHIBITED|RECITATION/i.test(fr)) return pushErr("⚠️ " + L("Google ne is sawal ka jawab nahi diya. Sawal thora badal kar poochein.", "Google did not answer this question. Please ask it in a different way."), true); return pushErr("⚠️ " + L("Jawab nahi aaya. Retry dabayein.", "No reply came back. Please tap Retry."), true); }
  const am = ans.match(/^\s*ACTION\s*(\{[^\n]*\})/m);
  if (am) { ans = ans.replace(am[0], "").trim(); const done = jaDoAction(am[1]); if (done) ans = done + (ans ? "\n" + ans : ""); }
  const out = (ans || L("Jawab nahi mila.", "No answer.")) + (note ? "\n" + note : "");
  const gm = c0 && (c0.groundingMetadata || c0.grounding_metadata);
  const src = gm && (gm.groundingChunks || gm.grounding_chunks) ? (gm.groundingChunks || gm.grounding_chunks).map(g => g.web).filter(Boolean).slice(0, 4).map(w => ({ u: w.uri, t: w.title || w.uri })) : [];
  const ch2 = getChat(); ch2.push({ r: "a", t: out, src: src.length ? src : undefined }); saveChat(ch2); histPush("a", out);
  setTimeout(() => memExtract(text, ans), 300);
  return { text: out, speak: (ans || out).replace(/[*#_`>]/g, "").slice(0, 900) };
  function pushErr(m, retry) { const c3 = getChat(); c3.push({ r: "a", t: m, err: true, retry: retry ? text : undefined }); saveChat(c3); return { text: m, err: true, retry: retry ? text : undefined }; }
};
/* v2.1.4: run a structured action the model returned (reminder / alarm / task / note) */
function jaDoAction(js) {
  let a; try { a = JSON.parse(js); } catch (e) { return ""; }
  const kind = String(a.action || "").toLowerCase(), text = String(a.text || "").trim().slice(0, 160);
  const tm = /^(\d{1,2}):(\d{2})$/.exec(String(a.time || "").trim()), dt = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(a.date || "").trim());
  let when = null;
  if (tm) { const d = dt ? new Date(+dt[1], +dt[2] - 1, +dt[3]) : new Date(); d.setHours(+tm[1], +tm[2], 0, 0); if (!dt && d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); when = d.getTime(); }
  if (kind === "reminder" || (kind === "alarm" && !hasBridge())) {
    const w = when || Date.now() + 36e5, t = text || L("Yaad dihani", "Reminder");
    if (!addRem(t, w, "")) return "";
    return "⏰ " + L("Reminder lag gaya: ", "Reminder set: ") + t + ", " + fmtWhen(w) + (when ? "" : L(" (waqt nahi bataya, 1 ghante baad)", " (no time given — in 1 hour)"));
  }
  if (kind === "alarm") { if (!when) return ""; const d = new Date(when); N.call("setAlarm", d.getHours(), d.getMinutes(), text || "Jilan Assistant"); return "⏰ " + L("Alarm lag gaya: ", "Alarm set: ") + fmtT(when); }
  if (kind === "task" && text) { addTask(text, when ? (d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"))(new Date(when)) : ""); return "✅ " + L("Task add ho gaya: ", "Task added: ") + text; }
  if (kind === "video" && window.jaVidGenerate) { const pr = String(a.prompt || a.text || "").trim(); setTimeout(() => jaVidGenerate(pr), 50); return pr ? "🎬 " + L("Picture video bana raha hoon…", "Making a picture video…") : ""; }
  if (kind === "image") { const pr = String(a.prompt || a.text || "").trim(); setTimeout(() => imgGenerate(pr), 50); return pr ? "🎨 " + L("Tasveer bana raha hoon…", "Creating the image…") : ""; }
  if (kind === "open") { const nm = String(a.app || a.text || "").trim(); if (!nm) return ""; const it = JA.appKey(JA.norm(nm)); it.k = "openApp"; if (it.sys === "settings") it.sys = "settings"; let ok = false;
    if (it.pkg) { ok = hasBridge(); N.call("openApp", it.pkg); } else if (it.sys) { ok = hasBridge(); N.call("openSystem", it.sys); } else if (it.label) ok = !!N.call("openAppByName", it.label);
    return ok ? "📱 " + L("Ji, " + it.name + " khol raha hun", "Opening " + it.name) : (hasBridge() ? "❓ " + L(it.name + " app nahi mili", "Couldn't find an app called " + it.name) : ""); }
  if (kind === "note" && text) { addNote(text); return "📝 " + L("Note save ho gaya: ", "Note saved: ") + text; }
  return "";
}
window.jaDoAction = jaDoAction;
/* chat render: sources, generated images, smart suggestions */
const genImgs = {}; // session only (images are big)
renderChat = function () {
  const c = $("chat"); c.innerHTML = ""; const a = getChat();
  if (!a.length) c.innerHTML = '<div class="empty" style="margin:auto 0"><span class="e">🤖</span>' + esc(T_("Ask anything — or attach a photo, paste text to summarise/translate, tap Create image, or share text/images to Jilan from other apps.")) + "</div>";
  a.forEach((m, i) => {
    const d = document.createElement("div"); d.className = "msg " + (m.r === "u" ? "u" : "a") + (m.err ? " err" : "");
    if (m.gimg) {
      const g = genImgs[m.gimg];
      d.innerHTML = "🎨 " + esc(m.t) + (g ? '<img class="gimg" alt="" src="data:' + g.mime + ";base64," + g.data + '"><div class="row" style="gap:6px"><button class="btn sm" data-gs="' + m.gimg + '">💾 Save to Gallery</button><button class="btn ghost sm" data-gh="' + m.gimg + '">Share</button></div>' + "" : '<div class="note">(Image was shown earlier — not kept after closing the app.)</div>');
    } else if (m.gvid && window.jaVidHtml) { d.innerHTML = jaVidHtml(m); }
    else d.textContent = (m.img ? "🖼️ " : "") + m.t;
    if (m.err && m.retry && i === a.length - 1) { const rb = document.createElement("div"); rb.className = "row"; rb.style.marginTop = "8px"; rb.innerHTML = '<button class="btn sm" data-retry="1">↻ Retry</button>'; d.appendChild(rb); }
    if (m.src && m.src.length) { const s = document.createElement("div"); s.className = "srcs"; s.innerHTML = "🔎 " + m.src.map((x, k) => '<a href="#" data-u="' + esc(x.u) + '">' + (k + 1) + ". " + esc(String(x.t).slice(0, 40)) + "</a>").join(" · "); d.appendChild(s); }
    if (m.r === "u" && !m.gimg && i === a.length - 2 || (m.r === "u" && i === a.length - 1)) { const sg = suggestFor(m.t); if (sg) { const b = document.createElement("div"); b.className = "sugg"; b.innerHTML = '<button class="chip" data-sug="' + i + '">⏰ Save as reminder: ' + esc(sg.label) + "</button>"; d.appendChild(b); } }
    c.appendChild(d);
  });
  c.querySelectorAll("[data-u]").forEach(x => x.onclick = e => { e.preventDefault(); const u = x.dataset.u; if (hasBridge()) N.call("openUrl", u); else window.open(u, "_blank"); });
  c.querySelectorAll("[data-gs]").forEach(x => x.onclick = () => imgSave(x.dataset.gs));
  c.querySelectorAll("[data-retry]").forEach(x => x.onclick = () => aiRetryLast(false));
  c.querySelectorAll("[data-gh]").forEach(x => x.onclick = () => imgShare(x.dataset.gh));
  c.querySelectorAll("[data-vs]").forEach(x => x.onclick = () => window.jaVidSave && jaVidSave(x.dataset.vs, false));
  c.querySelectorAll("[data-vh]").forEach(x => x.onclick = () => window.jaVidSave && jaVidSave(x.dataset.vh, true));
  c.querySelectorAll("[data-sug]").forEach(x => x.onclick = () => { const m = getChat()[+x.dataset.sug]; const sg = m && suggestFor(m.t); if (sg) { if (sg.ev) saveEvent(sg.ev, null); else { addRem(sg.text, sg.when, ""); toast("Reminder set for " + fmtWhen(sg.when), "ok"); } x.parentElement.remove(); } });
  c.scrollTop = c.scrollHeight;
  $("aiState").textContent = navigator.onLine ? (localStorage.getItem(LS_KEY) ? "" : "no key") : "offline";
};
function suggestFor(t) {
  if (!t || t.length > 300) return null;
  const ev = JA.parseEvent(t, Date.now()); if (ev) return { ev: ev, label: ev.title + " · " + fmtWhen(ev.when) };
  const s = JA.norm(t); if (!/\b(?:karna hai|karni hai|jana hai|lena hai|dena hai|need to|have to|must|deadline|due|bill)\b/.test(s)) return null;
  const w = JA.parseWhen(s, Date.now()); if (!w || !w.hasTime) return null;
  const txt = JA._cleanText(s, w.spans, null) || t; return { text: txt.slice(0, 80), when: w.ms, label: txt.slice(0, 30) + " · " + fmtWhen(w.ms) };
}

/* ---------------- image creation ---------------- */
async function imgGenerate(prompt, out) {
  prompt = String(prompt || "").trim();
  if (!prompt) {
    go("s-ai"); window.jaImgAwait = Date.now();
    const q = L("Kaunsi tasveer banaun? Thora sa bata dein ke tasveer mein kya ho.", "What picture should I make? Tell me what it should show.");
    const chq = getChat(); chq.push({ r: "a", t: "🎨 " + q }); saveChat(chq); renderChat(); try { $("aiInp").focus(); } catch (e) {}
    try { if (typeof out === "function") { out('<div class="note">🎨 ' + esc(q) + "</div>"); nspeak(q); } } catch (e) {}
    return;
  }
  window.jaImgAwait = 0;
  if (!navigator.onLine) { toast("No internet — image creation needs a connection", "warn"); return; }
  go("s-ai"); setReplyFor(prompt);
  const ch = getChat(); ch.push({ r: "u", t: "🎨 " + prompt }); saveChat(ch); renderChatPending("🎨 " + prompt, null);
  const NOQ = "Your Gemini key does not allow image creation right now — try later or enable billing in Google AI Studio.";
  const key = localStorage.getItem(LS_KEY); let res = null, quota = false, lastErr = "";
  const skipG = !key || (window.jaImgFreeOnly && jaImgFreeOnly()); // v2.1.5: free key already known to have no image access
  if (!skipG) for (const model of V201.img) {
    if (model === NB3 && jaNb3Skip()) continue;
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Create an image: " + prompt }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }) });
      let j = null; try { j = await r.json(); } catch (e) {}
      if (r.ok) { const ps = (((j.candidates || [])[0] || {}).content || {}).parts || []; const p = ps.find(x => x.inlineData || x.inline_data); if (p) { const d = p.inlineData || p.inline_data; res = { data: d.data, mime: d.mimeType || d.mime_type || "image/png", model: model }; if (model === NB3) jaNb3Mark(true); break; } if (model === NB3) continue; lastErr = "The model returned no image (it may have refused this prompt)."; continue; }
      if (model === NB3) { jaNb3Fail(r.status, j); continue; }
      const msg = (j && j.error && j.error.message) || ""; lastErr = aiTransient(r.status) || /high demand|overload/i.test(msg) ? AI_BUSY_MSG : "[" + r.status + "] " + msg;
      if (r.status === 429 || /quota|limit: ?0|billing|free tier|RESOURCE_EXHAUSTED/i.test(msg)) quota = true;
    } catch (e) { if (model !== NB3) lastErr = "Check your internet"; }
  }
  if (!res && !skipG) {
    try { // Imagen fallback (works only on keys with Imagen access)
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + V201.imagen + ":predict?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ instances: [{ prompt: prompt }], parameters: { sampleCount: 1 } }) });
      const j = await r.json().catch(() => null); const p = j && j.predictions && j.predictions[0];
      if (r.ok && p && p.bytesBase64Encoded) res = { data: p.bytesBase64Encoded, mime: p.mimeType || "image/png", model: V201.imagen };
      else if (r.status === 429 || r.status === 400 || r.status === 403) quota = true;
    } catch (e) {}
  }
  if (!res && !skipG && quota && window.jaImgFreeMark) jaImgFreeMark();
  if (!res && window.jaFreeImage) { // v2.1.5: free no-key image service fallback
    try { const st = t => { try { const tp = $("chat").querySelector(".typing"); if (tp) tp.textContent = t; } catch (e) {} };
      st("🎨 " + L("Tasveer ban rahi hai… (20-60 second)", "Creating image… (20-60 seconds)"));
      const ps = await jaEnPrompts(prompt, 1); res = await jaFreeImage(ps[0] || prompt, Math.floor(Math.random() * 1e6), sec => st("⏳ " + L("Thora waqt lag raha hai — " + sec + " second ruk kar dobara…", "Taking a little longer — retrying in " + sec + " seconds…")));
    } catch (e) { res = null; }
  }
  const c2 = getChat();
  if (res && window.jaMark) res = await jaMark(res);
  if (res) { const id = uid(); genImgs[id] = res; c2.push({ r: "a", t: prompt, gimg: id }); saveChat(c2); histPush("a", "🎨 image: " + prompt); renderChat(); const m = L("Tasveer tayyar hai", "Your image is ready"); out && out("🎨 " + esc(m)); nspeak(m); }
  else if (window.jaFreeImage) { const m = L("Tasveer nahi ban saki. Dobara try karein.", "Couldn't create the image. Try again."); c2.push({ r: "a", t: "⚠️ " + m, err: true }); saveChat(c2); renderChat(); out && out(esc(m)); nspeak(m); }
  else { const m = quota ? NOQ : "⚠️ Could not create the image. " + lastErr; c2.push({ r: "a", t: m, err: true }); saveChat(c2); renderChat(); out && out(esc(m)); nspeak(quota ? L("Aap ki key abhi tasveer nahi bana sakti", "Your key can't create images right now") : L("Tasveer nahi ban saki", "Could not create the image")); }
  hfArmFinish();
}
function imgSave(id) {
  const g = genImgs[id]; if (!g) return;
  if (N.fn("saveImage")) { const u = N.call("saveImage", g.data, g.mime); toast(u ? "Saved to Gallery (Pictures/Jilan Assistant)" : "Could not save — allow storage and try again", u ? "ok" : "err"); return; }
  try { const a = document.createElement("a"); a.href = "data:" + g.mime + ";base64," + g.data; a.download = "jilan-image.png"; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { toast("Download not supported here", "err"); }
}
function imgShare(id) {
  const g = genImgs[id]; if (!g) return;
  if (N.fn("shareImage")) { if (!N.call("shareImage", g.data, g.mime)) toast("Could not share the image", "err"); return; }
  try { fetch("data:" + g.mime + ";base64," + g.data).then(r => r.blob()).then(b => navigator.share({ files: [new File([b], "jilan-image.png", { type: g.mime })] })).catch(() => toast("Sharing not supported here", "warn")); } catch (e) { toast("Sharing not supported here", "warn"); }
}
$("aiImgGen").onclick = () => { const t = $("aiInp").value.trim(); $("aiInp").value = ""; imgGenerate(t); };
$("qaImage").onclick = () => { go("s-ai"); $("aiInp").placeholder = T_("Describe the image… then tap Create image"); $("aiInp").focus(); };

/* ---------------- smart events (meeting at 2 → heads-up + spoken line with the user's name) ---------------- */
const getEvents = () => J("ja_events", []) || [];
const EV_TR = { Meeting: ["میٹنگ", "मीटिंग", "الاجتماع"], "Doctor appointment": ["ڈاکٹر کی اپائنٹمنٹ", "डॉक्टर की अपॉइंटमेंट", "موعد الطبيب"], Interview: ["انٹرویو", "इंटरव्यू", "المقابلة"], Class: ["کلاس", "क्लास", "الحصة"], Exam: ["امتحان", "परीक्षा", "الامتحان"], Wedding: ["شادی", "शादी", "الزفاف"], Party: ["پارٹی", "पार्टी", "الحفلة"], Dawat: ["دعوت", "दावत", "الدعوة"], Appointment: ["اپائنٹمنٹ", "अपॉइंटमेंट", "الموعد"] };
function evLang(ev) { const u = uiLang(); if (u === "en" || u === "ar") return "en"; return replyMode() === "auto" ? (ev.lang && ev.lang !== "en" ? ev.lang : u) : u; }
function evTime(ms, lg) { const d = new Date(ms), h = d.getHours() % 12 || 12, m = d.getMinutes(); const hm = h + (m ? ":" + pad(m) : ""); if (lg === "en") return hm + " " + (d.getHours() < 12 ? "AM" : "PM"); return hm; }
function evLine(ev, kind) {
  const lg = evLang(ev), nm = userName(), tm = evTime(ev.when, lg), base = ev.label || ev.title;
  const tr = i => (EV_TR[base] || [])[i] || ev.title;
  const day = sameDay(ev.when, Date.now() + 864e5) && !sameDay(ev.when, Date.now()) ? 1 : 0;
  if (lg === "ru") { const t = ev.title.toLowerCase(), who = nm ? nm + " sahab" : "Sir"; return kind === "pre" ? who + ", kya aap " + t + " ke liye ready hain? Aap ki " + t + " " + tm + " baje hai." : who + ", aap ki " + t + " ka waqt ho gaya hai — " + tm + " baje."; }
  if (lg === "ur") { const t = tr(0), who = nm ? nm + " صاحب" : "سر"; return kind === "pre" ? who + "، کیا آپ " + t + " کے لیے تیار ہیں؟ آپ کی " + t + " " + tm + " بجے ہے۔" : who + "، آپ کی " + t + " کا وقت ہو گیا ہے — " + tm + " بجے۔"; }
  if (lg === "hi") { const t = tr(1), who = nm ? nm + " साहब" : "सर"; return kind === "pre" ? who + ", क्या आप " + t + " के लिए तैयार हैं? आपकी " + t + " " + tm + " बजे है।" : who + ", आपकी " + t + " का समय हो गया है — " + tm + " बजे।"; }
  if (lg === "ar") { const t = tr(2), who = nm || "سيدي"; return kind === "pre" ? who + "، هل أنت مستعد لـ" + t + "؟ الموعد الساعة " + tm + "." : who + "، حان وقت " + t + " — الساعة " + tm + "."; }
  const t = ev.title.charAt(0).toLowerCase() + ev.title.slice(1), who = nm || "Sir";
  return kind === "pre" ? who + ", are you ready for your " + t + "? It starts at " + tm + (day ? " tomorrow" : "") + "." : who + ", it's time for your " + t + " — " + tm + ".";
}
function evRems() {
  const out = [], now = Date.now();
  getEvents().forEach(ev => {
    if (ev.when < now - 60000) return; const e = ev.early != null ? ev.early : earlyMin(), pre = ev.when - e * 60000;
    if (pre > now) { const say = evLine(ev, "pre"); out.push({ id: "ev-" + ev.id + "-p", t: say, title: "📅 " + ev.title + " at " + fmtT(ev.when) + " (in " + e + " min)", when: pre, rep: "", say: say, lang: JA.ttsLocale(say) }); }
    const say2 = evLine(ev, "at"); out.push({ id: "ev-" + ev.id + "-t", t: say2, title: "📅 " + ev.title + " — now", when: Math.max(ev.when, now + 2000), rep: "", say: say2, lang: JA.ttsLocale(say2) });
  });
  return out;
}
const _sysRems = sysRems;
sysRems = function () { return _sysRems().concat(evRems()); };
function cacheEventVoice() {
  const list = evRems();
  if (N.fn("clearVoiceClips")) N.call("clearVoiceClips", list.map(x => x.id).join(","));
  if (!N.fn("saveVoiceClip") || !naturalReady()) return;
  (async () => { for (const r of list) { try { const wav = await natTTS(r.say, null, 20000); N.call("saveVoiceClip", r.id, wav); } catch (e) { if (e && e.kind === "quota") break; } } })();
}
function saveEvent(ev, out) {
  const a = getEvents().filter(x => x.when > Date.now() - 864e5);
  const it = { id: uid(), title: ev.title, label: ev.label, when: ev.when, lang: ev.lang || curReply, early: earlyMin(), text: ev.text || "", ts: Date.now() };
  a.push(it); S("ja_events", a); syncNativeRems(); renderEvents(); cacheEventVoice();
  const e = it.early, at = it.when - e * 60000, lg = evLang(it);
  const msg = lg === "ru" || lg === "ur" || lg === "hi"
    ? it.title + " " + fmtWhen(it.when) + " save ho gayi — main aap ko " + (at > Date.now() ? fmtT(at) + " par" : "waqt par") + " yaad dilaunga."
    : it.title + " at " + fmtWhen(it.when) + " saved — I'll remind you at " + (at > Date.now() ? fmtT(at) : fmtT(it.when)) + ".";
  const html = "📅 " + esc(msg) + (ev.ambiguous ? '<div class="note">' + esc(T_("I picked the next upcoming time — tap Edit if that's wrong.")) + "</div>" : "") + '<div class="row" style="gap:6px;margin-top:6px"><button class="btn ghost sm" data-eved="' + it.id + '">✎ ' + esc(T_("Edit")) + '</button><button class="btn danger sm" data-evx="' + it.id + '">✕ ' + esc(T_("Cancel")) + "</button></div>";
  if (out) out(html); else toast(msg, "ok");
  nspeak(msg);
  setTimeout(() => bindEvButtons(document), 50);
  return it;
}
function bindEvButtons(root) {
  root.querySelectorAll("[data-eved]").forEach(b => b.onclick = () => editEvent(b.dataset.eved));
  root.querySelectorAll("[data-evx]").forEach(b => b.onclick = () => cancelEvent(b.dataset.evx, b));
}
async function editEvent(id) {
  const ev = getEvents().find(x => x.id === id); if (!ev) { toast("This event was already removed", "warn"); return; }
  const v = await dialog("Edit event", "", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Save", v: true }], '<input id="evT" maxlength="80" value="' + esc(ev.title) + '"><input type="datetime-local" id="evW" style="margin-top:8px" value="' + toLocalInput(ev.when) + '"><select id="evE" style="margin-top:8px">' + [5, 10, 15, 30, 60].map(m => '<option value="' + m + '"' + (m === ev.early ? " selected" : "") + ">" + (m === 60 ? "1 hour" : m + " minutes") + " before</option>").join("") + "</select>");
  if (!v) return; const w = new Date($("evW").value).getTime(); if (!(w > Date.now())) { toast("That time has already passed", "warn"); return; }
  const a = getEvents(); const it = a.find(x => x.id === id); it.title = $("evT").value.trim() || it.title; it.when = w; it.early = +$("evE").value; S("ja_events", a);
  syncNativeRems(); renderEvents(); cacheEventVoice(); toast("Event updated — " + fmtWhen(w), "ok");
}
function cancelEvent(id, btn) {
  S("ja_events", getEvents().filter(x => x.id !== id)); syncNativeRems(); renderEvents(); cacheEventVoice(); toast("Event cancelled", "ok");
  if (btn && btn.parentElement) btn.parentElement.innerHTML = '<span class="note">' + esc(T_("Cancelled")) + "</span>";
}
function renderEvents() {
  let card = $("evCard");
  if (!card) { card = document.createElement("div"); card.className = "card"; card.id = "evCard"; $("remList").parentElement.insertBefore(card, $("remList")); }
  const a = getEvents().filter(x => x.when > Date.now() - 60000).sort((x, y) => x.when - y.when);
  if (!a.length) { card.innerHTML = '<h3>📅 Upcoming events</h3><div class="note">' + esc(T_("Say or type e.g. “I have a meeting at 2 pm” — Jilan saves it and reminds you before it starts.")) + "</div>"; return; }
  card.innerHTML = '<h3>📅 Upcoming events</h3><div id="evList"></div>';
  a.forEach(ev => { const r = document.createElement("div"); r.className = "item"; r.innerHTML = '<span class="ic">📅</span><div class="t">' + esc(ev.title) + "<small>" + esc(fmtWhen(ev.when)) + " · heads-up " + (ev.early != null ? ev.early : earlyMin()) + ' min before</small></div><button class="iconbtn" data-eved="' + ev.id + '" aria-label="Edit">✎</button><button class="iconbtn del" data-evx="' + ev.id + '" aria-label="Cancel">✕</button>'; $("evList").appendChild(r); });
  bindEvButtons(card);
}
const _renderRems = renderRems;
renderRems = function () { _renderRems(); try { renderEvents(); } catch (e) {} };
const _ringInApp = ringInApp;
ringInApp = function (kind, id, text, title) {
  if (String(id).startsWith("ev-")) { suppressSpeak = hasBridge(); try { return _ringInApp(kind, id, text, title); } finally { setTimeout(() => { suppressSpeak = false; }, 50); } } // native already speaks the line
  return _ringInApp(kind, id, text, title);
};

/* ---------------- command routing: memory / image / event before the normal parser ---------------- */
let preLast = "", preAt = 0;
function v201Pre(text, out) {
  setReplyFor(text);
  const im = JA.parseImageCmd(text); if (im) { imgGenerate(im.prompt, out); return true; }
  const mc = JA.parseMemCmd(text);
  if (mc) {
    if (mc.k === "memAdd") { const ok = memAdd(mc.text, "you"); say(out, "🧠", ok ? L("Theek hai, yaad rakh liya: ", "OK, I'll remember: ") + mc.text : L("Ye pehle se yaad hai", "I already remember that")); }
    else if (mc.k === "memForget") { const n = memForget(mc.text); say(out, "🧠", n ? L(n + " baat bhula di", "Forgotten " + n + " item" + (n > 1 ? "s" : "")) : L("Is baare mein kuch yaad nahi tha", "I had nothing saved about that")); }
    else { const m = getMem(); say(out, "🧠", m.length ? L("Mujhe yaad hai: ", "I remember: ") + m.slice(-5).map(x => x.t).join("; ") : L("Abhi kuch yaad nahi", "Nothing saved yet")); }
    if (curTool === "memory") renderMemory(); return true;
  }
  const ev = JA.parseEvent(text, Date.now());
  if (ev) { const it = JA.parseIntent(text, { hfOn: hfOn || convo.on, now: Date.now() }); if (!it || ["navTo", "mapSearch", "gSearch", "openApp"].includes(it.k)) { saveEvent(ev, out); if (convo.on) convoAfterSpeak(); return true; } }
  return false;
}
const _runVoiceAlts = runVoiceAlts;
runVoiceAlts = function (alts, single) {
  alts = (alts || []).map(a => String(a || "").trim()).filter(Boolean); if (!alts.length) return;
  if (voiceMode === "cmd" || voiceMode == null) {
    const a0 = alts[0];
    if (a0 === preLast && Date.now() - preAt < 2500) return;
    const heard = '<div class="note">🎧 Heard: “' + esc(a0) + "”</div>";
    const out = h => { vout(heard + '<div style="margin-top:8px">' + h + "</div>"); bindEvButtons($("voiceOut")); if ($("convoOut")) bindEvButtons($("convoOut")); };
    for (const a of alts) { if (JA.parseImageCmd(a) || JA.parseMemCmd(a) || JA.parseEvent(a, Date.now())) { preLast = a0; preAt = Date.now(); resetVoiceUI(); vout(heard); if (v201Pre(a, out)) { hfArmFinish(); return; } } }
    setReplyFor(a0);
  } else setReplyFor(alts[0]);
  return _runVoiceAlts(alts, single);
};
const _aiSend = aiSend;
aiSend = async function (fromVoice, override) {
  const txt = (override || $("aiInp").value).trim();
  if (txt && !aiImage && !override) {
    if (window.jaImgAwait && Date.now() - window.jaImgAwait < 600000 && !JA.parseIntent(txt, { now: Date.now() })) { $("aiInp").value = ""; return imgGenerate(txt); }
    const im = JA.parseImageCmd(txt); if (im) { $("aiInp").value = ""; return imgGenerate(im.prompt); }
    /* v2.1.5: typed "whatsapp on karo / youtube kholo" in AI chat opens the app locally (known apps only) */
    const oi = JA.parseIntent(txt, { now: Date.now() });
    if (oi && oi.k === "openApp" && (oi.pkg || oi.sys)) {
      $("aiInp").value = ""; const ch = getChat(); ch.push({ r: "u", t: txt }); saveChat(ch); histPush("u", txt);
      let html = ""; runIntent(oi, txt, h => { html = h; });
      const c2 = getChat(); c2.push({ r: "a", t: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || ("📱 " + oi.name) }); saveChat(c2); renderChat();
      return;
    }
    const mc = JA.parseMemCmd(txt);
    const ev = !mc && JA.parseEvent(txt, Date.now());
    if (mc || ev) {
      $("aiInp").value = ""; const ch = getChat(); ch.push({ r: "u", t: txt }); saveChat(ch); histPush("u", txt);
      let html = ""; v201Pre(txt, h => { html = h; });
      const c2 = getChat(); c2.push({ r: "a", t: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/✎ Edit ✕ Cancel/, "").trim() }); saveChat(c2); renderChat();
      return;
    }
  }
  return _aiSend(fromVoice, override);
};

/* ---------------- briefing: events, birthdays, medicine, name ---------------- */
const _buildBrief = buildBrief;
buildBrief = async function () {
  setReplyFor(""); const ru = R(), lines = await _buildBrief(), now = Date.now();
  const nm = userName(); if (nm && lines[0]) lines[0].t = lines[0].t.replace("Assalam-o-Alaikum!", "Assalam-o-Alaikum " + nm + "!").replace("Hello!", "Hello " + nm + "!");
  const ev = getEvents().filter(e => e.when > now && sameDay(e.when, now)).sort((a, b) => a.when - b.when);
  const add = [];
  add.push({ i: "📅", t: ev.length ? (ru ? "Aaj ke events: " : "Today's events: ") + ev.map(e => e.title + " " + fmtT(e.when)).join(", ") + "." : (ru ? "Aaj koi event nahi." : "No events today.") });
  try { const md = new Date(), k = pad(md.getMonth() + 1) + "-" + pad(md.getDate()); const bd = (J("ja_bdays", []) || []).filter(b => b.md === k); if (bd.length) add.push({ i: "🎂", t: (ru ? "Aaj " : "Today: ") + bd.map(b => b.name + (b.type === "anniversary" ? (ru ? " ki anniversary" : "'s anniversary") : (ru ? " ki salgirah" : "'s birthday"))).join(", ") + "." }); } catch (e) {}
  try { const meds = (J("ja_meds", []) || []).filter(m => !m.paused); const left = []; meds.forEach(m => (m.times || []).forEach(t => { if (hm2ms(t) > now) left.push(m.name + " " + fmtT(hm2ms(t))); })); if (left.length) add.push({ i: "💊", t: (ru ? "Dawai: " : "Medicine: ") + left.slice(0, 4).join(", ") + "." }); } catch (e) {}
  lines.splice(Math.min(2, lines.length), 0, ...add);
  return lines;
};
const _renderDash = renderDash;
const DATE_LOC = { en: "en-GB", ur: "ur-PK", ru: "en-GB", hi: "hi-IN", ar: "ar" };
renderDash = function () {
  _renderDash(); const nm = userName(), g = greeting(), m = g.match(/^(\S+)\s(.+)$/);
  $("greet").textContent = (m ? m[1] + " " + T_(m[2]) : g) + (nm ? ", " + nm.split(" ").slice(0, 2).join(" ") : "") + "!";
  try { $("dateLine").textContent = new Date().toLocaleDateString(DATE_LOC[uiLang()] || "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); } catch (e) {}
};

/* ---------------- settings, account, first run ---------------- */
function fillVoiceSel() { const s = $("voiceName"); if (s.options.length) return; VOICES.forEach(v => { const o = document.createElement("option"); o.value = v[0]; o.textContent = v[0] + " — " + v[1]; s.appendChild(o); }); }
const _renderSettings = renderSettings;
renderSettings = function () {
  _renderSettings(); fillVoiceSel();
  if (document.activeElement !== $("nameInp")) $("nameInp").value = userName();
  $("uiLangSel").value = uiLang(); $("replyLangSel").value = replyMode(); if ($("vinLangSel")) $("vinLangSel").value = vinMode(); $("earlySel").value = String(earlyMin());
  $("voiceMode").value = vMode(); $("voiceName").value = voiceName();
  const em = localStorage.getItem("ja_acct"); $("acctNote").textContent = em ? "Google account: " + em + " — used only to fill your name (stays on this phone)." : "Optional. Used in reminders, e.g. \"Dr Asif, are you ready for your meeting?\"";
  $("voiceNote").textContent = !localStorage.getItem(LS_KEY) ? "Natural voice needs your Gemini key — using the phone voice." : (Date.now() < natDownUntil ? "Natural voice paused (quota/error) — using the phone voice for a few minutes." : "Natural voice falls back to the phone voice automatically when there is no internet, no key or no quota.");
};
function v201SaveSettings() {
  const nm = $("nameInp").value.trim().slice(0, 40); Sraw("ja_name", nm); N.call("setUserName", nm);
  const ul = $("uiLangSel").value, ch = ul !== uiLang(); Sraw("ja_uilang", ul); Sraw("ja_replylang", $("replyLangSel").value); if ($("vinLangSel") && $("vinLangSel").value !== vinMode()) { Sraw("ja_vinlang", $("vinLangSel").value); applyLanguage(); }
  const eo = earlyMin(); Sraw("ja_early", $("earlySel").value); Sraw("ja_voice", $("voiceMode").value); Sraw("ja_vname", $("voiceName").value);
  if (ch) applyLanguage(); renderHeaderUser(); renderDash(); syncNativeRems(); cacheEventVoice();
  if (eo !== earlyMin()) toast("New events get a heads-up " + earlyMin() + " min before", "ok");
}
window.v201SaveSettings = v201SaveSettings;
if ($("vinLangSel")) $("vinLangSel").onchange = () => { Sraw("ja_vinlang", $("vinLangSel").value); localStorage.removeItem("ja_vlast"); applyLanguage(); toast("Voice input: " + $("vinLangSel").selectedOptions[0].textContent, "ok"); };
$("uiLangSel").onchange = () => { Sraw("ja_uilang", $("uiLangSel").value); applyLanguage(); toast("Language: " + LANG_NAME[uiLang()], "ok"); };
$("voiceTry").onclick = async () => {
  const vn = $("voiceName").value, line = L("Assalam-o-Alaikum! Main Jilan hun, aap ka assistant.", "Hello! I'm Jilan, your assistant.");
  if (!localStorage.getItem(LS_KEY)) { toast("Add your Gemini key first (AI chat)", "warn"); return; }
  if (!navigator.onLine) { toast("No internet — natural voice needs a connection", "warn"); return; }
  toast("Loading " + vn + "…");
  try { const wav = await natTTS(line, vn, 15000); natStop(); const a = new Audio("data:audio/wav;base64," + wav); natAudio = a; a.onended = () => { natAudio = null; }; a.play(); }
  catch (e) { toast(e && e.kind === "quota" ? "Your Gemini key has no voice quota right now — phone voice will be used." : "Natural voice failed" + (e && e.status ? " [" + e.status + "]" : "") + " — phone voice will be used.", "warn"); }
};
function pickAccount(cb) {
  if (!N.fn("pickAccount")) { toast("Google account picker works in the Android app", "warn"); return; }
  window.__acctCb = cb; N.call("pickAccount");
}
window.onAccountPicked = function (email) {
  const cb = window.__acctCb; window.__acctCb = null;
  if (!email) { toast("No account chosen", "warn"); if (cb) cb(""); return; }
  Sraw("ja_acct", email);
  const guess = email.split("@")[0].replace(/[0-9]+/g, " ").replace(/[._-]+/g, " ").trim().split(/\s+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  if (cb) cb(guess); else { if (!$("nameInp").value.trim()) $("nameInp").value = guess; $("acctNote").textContent = "Google account: " + email + " — check the name above and tap Save settings."; }
};
$("acctBtn").onclick = () => pickAccount(null);
window.v201AfterRestore = () => { applyLanguage(); renderHeaderUser(); syncNativeRems(); };
window.v201FirstRun = function () {
  if (localStorage.getItem("ja_v201_setup")) return false;
  const opts = [["en", "English"], ["ur", "اردو"], ["ru", "Roman Urdu"], ["hi", "हिन्दी"], ["ar", "العربية"]].map(o => '<option value="' + o[0] + '"' + (o[0] === uiLang() ? " selected" : "") + ">" + o[1] + "</option>").join("");
  dialog("👋 Welcome to Jilan Assistant", '<div class="note" style="color:var(--txt)">Choose your language and tell me your name (optional).</div>', [{ label: "Skip", cls: "ghost", v: "skip" }, { label: "Continue", v: "ok" }],
    '<label class="lb" for="frLang">Language</label><select id="frLang">' + opts + '</select><label class="lb" for="frName">Your name</label><input id="frName" maxlength="40" placeholder="Enter your name" value="' + esc(userName()) + '"><button class="btn ghost sm full" id="frAcct" style="margin-top:8px">Use my Google account (optional)</button><div class="note" id="frNote" style="margin-top:6px">Sign-in is optional — the app works fully without it.</div>'
  ).then(v => {
    Sraw("ja_v201_setup", "1");
    if (v === "ok") { Sraw("ja_uilang", $("frLang").value); const nm = $("frName").value.trim().slice(0, 40); if (nm) { Sraw("ja_name", nm); N.call("setUserName", nm); } }
    applyLanguage(); renderHeaderUser(); renderDash();
    if (!localStorage.getItem("ja_setup_done") && hasBridge()) showWizard(false);
  });
  setTimeout(() => {
    $("frLang").onchange = () => { Sraw("ja_uilang", $("frLang").value); applyLanguage(); };
    $("frAcct").onclick = () => pickAccount(g => { if (g && !$("frName").value.trim()) $("frName").value = g; $("frNote").textContent = g ? "Name filled from your Google account — edit it if needed." : "No account chosen — you can type your name."; });
    if (!N.fn("pickAccount")) $("frAcct").classList.add("hidden");
  }, 60);
  return true;
};

/* ---------------- start ---------------- */
(function v201Init() {
  if (window.I18N) I18N.observe();
  applyLanguage(); renderHeaderUser(); renderDash(); renderChat();
  if (userName()) N.call("setUserName", userName());
  syncNativeRems(); setTimeout(cacheEventVoice, 4000);
  ["ja_lang", "ja_vlang", "ja_ailang", "ja_tsb", "ja_exp", "ja_udhaar"].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
})();

/* v2.1.2: Retry the last question after a busy/network error (removes the failed pair, then asks again) */
function aiRetryLast(fromVoice) {
  const ch = getChat(); const last = ch[ch.length - 1]; if (!last || !last.err || !last.retry) return;
  const q = last.retry; ch.pop(); if (ch.length && ch[ch.length - 1].r === "u" && ch[ch.length - 1].t === q) ch.pop(); saveChat(ch);
  return aiSend(fromVoice, q);
}
