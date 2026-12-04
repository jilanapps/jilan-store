/* Jilan Assistant v2.1.6 — "Jilan silent" (Dr Asif 2026-12-04 17:08: "Jab main bolu Jilan silent to ye bolna band kar de or sunna bhi")
   - "Jilan silent" / "silent" / "chup" / "khamosh" / "bas karo" / "stop" / خاموش / چپ / بس کرو / سائلنٹ
     -> stop speaking at once AND stop listening (voice mode + hands-free). The wake word stays ON:
        saying "Jilan" starts again; nothing restarts by itself.
   - "phone silent karo" / "volume band karo" keep the old phone-mute behaviour.
   - While the app speaks, the offline wake word listens too (barge-in): say "Jilan" -> speech stops
     and it listens, then say "silent". Plus a big 🔇 Silent button on screen while speaking/listening. */
(function () {
  "use strict";
  const ALWAYS = "silent|silent ho jao|silent ho ja|silent hojao|silent raho|silent mode|chup|chup ho jao|chup hojao|chup karo|chup kar|chup kar jao|chup raho|khamosh|khamosh ho jao|khamosh raho|bas karo|bas kar|bas kar do|stop|stop it|stop talking|stop speaking|be quiet|quiet|shut up|ruk jao|bolna band karo";
  const WITH_NAME = "silent karo|silent kar do|band karo|band ho jao|mute|mute karo|mute ho jao|bas|ruko";
  const RE_ALWAYS = new RegExp("^(?:(?:hey|ok|okay|acha|achha|ji)\\s+)?(?:jilan\\s+)?(?:" + ALWAYS + ")$");
  const RE_NAMED = new RegExp("^(?:(?:hey|ok|okay|acha|achha|ji)\\s+)?jilan\\s+(?:" + WITH_NAME + ")$");
  const RE_UR = /^(?:(?:جیلان|جیلانی)\s*[،,]?\s*)?(?:خاموش(?:\s*ہو\s*جا(?:ؤ|و|ئیں))?(?:\s*رہو)?|خاموشی|چپ(?:\s*ہو\s*جا(?:ؤ|و|ئیں)|\s*کر(?:و|یں)?|\s*کر\s*جا(?:ؤ|و)|\s*رہو)?|بس\s*کر(?:و|یں|\s*دو)?|سائلنٹ(?:\s*ہو\s*جا(?:ؤ|و))?|سائیلنٹ|سٹاپ|اسٹاپ|رک\s*جا(?:ؤ|و))[\s۔.!؟?]*$/;
  function isSilentCmd(raw) {
    const t = String(raw || "").trim(); if (!t || t.length > 40) return false;
    if (RE_UR.test(t)) return true;
    let s = ""; try { s = JA.norm(t); } catch (e) { s = t.toLowerCase(); }
    s = s.replace(/[.!?,؟۔]+/g, " ").replace(/\s+/g, " ").trim();
    return RE_ALWAYS.test(s) || RE_NAMED.test(s);
  }
  JA.isSilentCmd = isSilentCmd;

  const _pi = JA.parseIntent;
  JA.parseIntent = function (raw, ctx) { if (isSilentCmd(raw)) return { k: "jSilent" }; return _pi.apply(this, arguments); };

  // ---------- state ----------
  let silencedAt = 0, speakingUntil = 0, resumedAt = 0;
  const silenced = () => silencedAt && Date.now() - silencedAt < 20000;
  const clearSilence = () => { silencedAt = 0; };
  const voskAvail = () => { try { return N.fn("voskGet") && (N.json("voskGet") || {}).on; } catch (e) { return false; } };
  function isSpeaking() {
    if (Date.now() < speakingUntil) return true;
    try { if ("speechSynthesis" in window && speechSynthesis.speaking) return true; } catch (e) {}
    try { if (typeof natAudio !== "undefined" && natAudio && !natAudio.paused) return true; } catch (e) {}
    return false;
  }
  window.jaIsSpeaking = isSpeaking;

  function goSilent(out) {
    silencedAt = Date.now(); speakingUntil = 0;
    try { natStop(); } catch (e) {}
    try { stopSpeak(); } catch (e) {}
    try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch (e) {}
    try { recog && recog.abort && recog.abort(); } catch (e) {}
    try { clearTimeout(listenTimer); listening = false; } catch (e) {}
    try { if (convo.on) convoStop(true); } catch (e) {}
    try {
      if (hfOn) { hfCmdPending = false; clearTimeout(hfFinishTimer); hfOn = false; hfStateStr = "off"; Sraw("ja_handsfree", "0"); updHfUI(); N.call("handsFreeStop"); }
    } catch (e) {}
    try { resetVoiceUI(); } catch (e) {}
    try { orbPhase(""); orbState("idle"); } catch (e) {}
    const again = voskAvail() ? L("Silent — dobara shuru karne ke liye “Jilan” bolein", "Silent — say “Jilan” to start again") : L("Silent — dobara baat ke liye orb dabayein", "Silent — tap the orb to talk again");
    try { out && out("🔇 " + esc(again)); } catch (e) {}
    try { toast(again, "ok"); } catch (e) {}
    // a listen that was already queued (e.g. the 0.7 s wake-word hand-over) must not start after "silent"
    const sweep = () => { if (!silenced()) return; try { if (listening) { try { recog && recog.abort && recog.abort(); } catch (e) {} resetVoiceUI(); } if (convo.on) convoStop(true); } catch (e) {} updBtn(); };
    setTimeout(sweep, 750); setTimeout(sweep, 1500);
    try { if (voskAvail()) setTimeout(() => { if (silenced() && !listening && !convo.on) N.call("voskResume"); }, 1700); } catch (e) {}
    updBtn();
  }
  window.jaGoSilent = goSilent;

  const _ri = runIntent;
  runIntent = function (it, raw, out) { if (it && it.k === "jSilent") { goSilent(out); return true; } return _ri.apply(this, arguments); };
  window.runIntent = runIntent;

  // nothing may speak / auto-listen right after "silent" (late AI replies, TTS-done callbacks, late voice results)
  const _ns = nspeak; nspeak = function (t) { if (silenced()) return true; markSpeak(t); return _ns.apply(this, arguments); }; window.nspeak = nspeak;
  const _sr = speakReply; speakReply = function (t) { if (silenced()) return; markSpeak(t); return _sr.apply(this, arguments); }; window.speakReply = speakReply;
  const _td = onTtsDone; onTtsDone = function () { speakingUntil = 0; updBtn(); if (silenced()) { try { hfTtsNudge(); } catch (e) {} return; } return _td.apply(this, arguments); }; window.onTtsDone = onTtsDone;
  const _nd = onNspeakDone; onNspeakDone = function () { speakingUntil = 0; updBtn(); return _nd.apply(this, arguments); }; window.onNspeakDone = onNspeakDone;
  const _sp = stopSpeak; stopSpeak = function () { speakingUntil = 0; const r = _sp.apply(this, arguments); updBtn(); return r; }; window.stopSpeak = stopSpeak;

  const _rva = runVoiceAlts;
  runVoiceAlts = function (alts, single) {
    const a = (alts || []).map(x => String(x || "").trim()).filter(Boolean);
    if (a.some(isSilentCmd)) { try { resetVoiceUI(); } catch (e) {} goSilent(h => { try { vout(h); } catch (e) {} }); return; }
    if (silenced()) return; // result of a listen that was cut off (a new tap/wake clears the silence first)
    return _rva.apply(this, arguments);
  };
  window.runVoiceAlts = runVoiceAlts;

  // typed "silent" in AI chat or the command box
  const _send = aiSend;
  aiSend = async function (fromVoice, override) {
    const txt = String(override || ($("aiInp") && $("aiInp").value) || "").trim();
    if (txt && isSilentCmd(txt)) { if (!override) $("aiInp").value = ""; goSilent(); return; }
    clearSilence(); return _send.apply(this, arguments);
  };
  window.aiSend = aiSend;

  // a new interaction lifts the silence; startVoice waits if the wake word was just resumed (shared mic)
  const _sv = startVoice;
  startVoice = function () {
    const args = arguments, self = this; clearSilence();
    const wait = resumedAt ? 1100 - (Date.now() - resumedAt) : 0;
    if (wait > 0) { setTimeout(() => { resumedAt = 0; try { N.call("voskPause"); } catch (e) {} _sv.apply(self, args); }, wait); return; }
    resumedAt = 0; return _sv.apply(this, args);
  };
  window.startVoice = startVoice;
  const _cs = convoStart; convoStart = function () { clearSilence(); return _cs.apply(this, arguments); }; window.convoStart = convoStart;

  // ---------- barge-in: wake word listens while the app speaks ----------
  function markSpeak(t) {
    const s = String(t || ""); if (!s) return;
    speakingUntil = Date.now() + Math.min(30000, 1500 + s.length * 85);
    updBtn();
    // the app's own recognizer is idle while it speaks, so the mic is free for the wake word.
    // Skip when the reply itself says "Jilan" (it would wake itself) or the reply is very short.
    if (!voskAvail() || /jilan|جیلان|gillian/i.test(s) || s.length < 30) return;
    try { N.call("voskResume"); resumedAt = Date.now(); } catch (e) {}
  }
  const _wake = window.onVoskWake;
  window.onVoskWake = function () {
    if (isSpeaking() || (typeof convo !== "undefined" && convo.on && convo.phase === "speak")) {
      speakingUntil = 0; resumedAt = 0;
      try { natStop(); } catch (e) {}
      try { _sp(); } catch (e) {}
      try { if (convo.on) { clearTimeout(convo.ttsT); convoListen(); updBtn(); return; } } catch (e) {}
    }
    try { go("s-home"); if (!convo.on) convoStart(); else if (convo.phase !== "listen") convoListen(); } catch (e) { try { _wake && _wake(); } catch (er) {} }
    updBtn();
  };

  // ---------- big 🔇 Silent button while speaking / listening ----------
  const css = document.createElement("style");
  css.textContent = "#jaSilentBtn{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:9000;display:none;align-items:center;gap:8px;padding:14px 26px;border-radius:999px;border:0;font-size:18px;font-weight:700;background:#e53935;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.25);font-family:inherit}#jaSilentBtn.show{display:flex}";
  document.head.appendChild(css);
  const btn = document.createElement("button");
  btn.id = "jaSilentBtn"; btn.type = "button"; btn.setAttribute("aria-label", "Silent");
  btn.textContent = "🔇 Silent";
  btn.onclick = () => goSilent();
  document.body.appendChild(btn);
  function updBtn() {
    let on = false;
    try { on = !silenced() && (isSpeaking() || convo.on || listening); } catch (e) { on = isSpeaking(); }
    btn.classList.toggle("show", !!on);
    btn.textContent = "🔇 " + (typeof L === "function" ? L("Silent", "Silent") : "Silent");
  }
  window.jaUpdSilentBtn = updBtn;
  setInterval(updBtn, 400);

  try { if (typeof GUIDE !== "undefined" && GUIDE.splice) { GUIDE.splice(2, 0, ["🔇 Jilan silent", "Say <i>“Jilan silent”</i> (or “chup”, “bas karo”, “stop”) — Jilan stops speaking and stops listening at once. Say <i>“Jilan”</i> to start again. While Jilan is speaking you can also tap the red 🔇 Silent button.", "If the offline wake word is ON, it also listens while Jilan speaks — say “Jilan” to interrupt, then “silent”."]); renderGuide(); } } catch (e) {}
})();
