/* ja-v2314.js — 2026-12-14 (web 2.3.14, loaded LAST)
   Dr Asif 2026-12-14: (1) "Jo bol k msg karty hain wo agle msg k dafa remove ho jata hay pehli screen se"
   (2) option 3: "Jawab tez aur sahi aayein".
   1. Voice messages now stay on the home screen like typed ones. Fixes are in the files that wiped them:
      ja-v232 convoAsk appended bubbles instead of replacing #convoOut; ja-v236 startVC no longer clears
      the thread when a new voice-chat session starts (bubble cap 12 -> 30); ja-app vout/convoAfterFail and
      ja-v201 onVoiceError append notes instead of replacing the thread.
   2. Faster answers, same quality: ja-v2313 sends the full ~219 app-name list only with app/store
      questions; ja-v201 history budget 16k/40 msgs -> 9k/24, first-token timeout 10s -> 7s, busy-retry
      wait 1.2s -> 0.6s, LIVE_RE no longer triggers a live Google search on bare aaj/abhi/today
      (NEEDSEARCH fallback in ja-v2313 remains); ja-v236 transcription uses low thinking with a
      no-thinking retry. Model order (Flash-Lite first), streaming and the 2.3.9 empty-reply
      next-model retry are unchanged. */
(function () {
  "use strict";
  var WEBV = "2.3.14";
  window.JA_WEBV = WEBV;
  function verLine() { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} }
  [500, 2000, 5000, 9000].forEach(function (t) { setTimeout(verLine, t); });
})();
