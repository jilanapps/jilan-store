/* ja-v2315.js — 2026-12-14 (web 2.3.15, loaded LAST)
   Dr Asif 2026-12-14: "Sunta bhi theek nahi hai" + light noise mid-speech made it drop the current
   work and start listening. Fixes are in ja-v236.js / ja-app.js:
   - Barge-in is now confirmed, not instant: the reply voice stops only when speech is still going
     after ~550 ms, or when a real transcript arrives. A short/light noise segment ends first
     (vcOnNoise / vcOnUtterance) and cancels the pending interrupt, so the reply voice and the
     pending answer carry on. Noise segments also no longer flash a listening bubble.
   - Tiny fragments (<3 chars, except "bas") are ignored in every state, not only while asking.
   - Transcription hears better: full Flash model first (not Flash-Lite), richer prompt (names,
     app names, numbers as digits, no translating/correcting, far-away voices = <none>).
   - Browser recognizer: 5 alternatives, highest-confidence first.
   Wake word "Jilan", "bas" to end, account gate, voice-message-stays and faster-answers (2.3.14)
   are unchanged. */
(function () {
  "use strict";
  var WEBV = "2.3.15";
  window.JA_WEBV = WEBV;
  function verLine() { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} }
  [500, 2000, 5000, 9000].forEach(function (t) { setTimeout(verLine, t); });
})();
