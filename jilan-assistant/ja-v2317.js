/* ja-v2317.js — 2026-12-21 (web 2.3.17, loaded LAST)
   Dr Asif: "Aik game bana raha hu ai se prompt likh do" par Assistant ne
   prompt likhne ki jagah tasveer bana di.
   Fix: tasveer sirf tab bane jab tasveer/image/photo/poster/logo wazeh
   manga jaye. Prompt/text/caption/script/code likhne ki request par
   hamesha text jawab — image command bhi roko, model ka ACTION image
   bhi roko, aur system prompt me bhi yehi sakht hidayat do. */
(function () {
  "use strict";
  var WEBV = "2.3.17";
  if (typeof window !== "undefined") {
    window.JA_WEBV = WEBV;
    var verLine = function () { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} };
    [500, 2000, 5000, 9000].forEach(function (t) { setTimeout(verLine, t); });
  }

  var IMG_NOUN = /(?:^|[^a-z])(?:tasveer|tasvir|tasweer|tasveeren|picture|pictures|pic|photo|image|images|drawing|poster|logo|wallpaper)(?![a-z])|تصویر|تصاویر|پکچر|فوٹو|امیج|तस्वीर|फोटो|चित्र/i;
  var DRAW = /(?:^|[^a-z])draw(?![a-z])/i;
  /* text mangna: prompt likh do / write a prompt / caption, script, code, text */
  var TEXT_REQ = /\bprompt\b[^.]{0,40}\b(?:likh|write|bana|banao|de|do|chahiye)\b|\b(?:likh|write)\b[^.]{0,40}\bprompt\b|\b(?:caption|script|code|text|message|mazmoon|khat|letter|email|description|desc)\b[^.]{0,40}\b(?:likh|write|bana|banao)\b|\b(?:likh|write)\b[^.]{0,40}\b(?:caption|script|code|text|message|mazmoon|khat|letter|email|description)\b|پرامپٹ|کیپشن|اسکرپٹ/i;

  function explicitImage(t) {
    t = String(t || "");
    if (TEXT_REQ.test(t)) return false;
    return IMG_NOUN.test(t) || DRAW.test(t);
  }
  if (typeof window !== "undefined") window.jaExplicitImage = explicitImage;

  /* 1) local image command: wazeh tasveer mange baghair kabhi nahi */
  try {
    if (typeof JA !== "undefined" && JA.parseImageCmd && !JA.parseImageCmd.__v2317) {
      var _pic = JA.parseImageCmd;
      JA.parseImageCmd = function (t) { return explicitImage(t) ? _pic(t) : null; };
      JA.parseImageCmd.__v2317 = 1;
    }
  } catch (e) {}

  /* 2) model ka ACTION image: aakhri user message wazeh tasveer na mange to roko */
  try {
    if (typeof window !== "undefined" && typeof window.jaDoAction === "function" && !window.jaDoAction.__v2317) {
      var _act = window.jaDoAction;
      var wrapped = function (js) {
        try {
          var a = JSON.parse(js);
          if (String(a.action || "").toLowerCase() === "image") {
            var lastUser = "";
            try {
              var ch = (typeof getChat === "function") ? getChat() : [];
              for (var i = ch.length - 1; i >= 0; i--) if (ch[i].r === "u") { lastUser = ch[i].t || ""; break; }
            } catch (e2) {}
            if (!explicitImage(lastUser)) return "";
          }
        } catch (e3) {}
        return _act(js);
      };
      wrapped.__v2317 = 1;
      window.jaDoAction = wrapped;
    }
  } catch (e) {}

  /* 3) system prompt: model ko sakht hidayat */
  try {
    if (typeof window !== "undefined" && typeof window.sysPrompt === "function" && !window.sysPrompt.__v2317) {
      var _sp = window.sysPrompt;
      var sp = function (q) {
        return _sp(q) + " IMPORTANT image rule: use ACTION image ONLY when the user explicitly asks for a picture/image/photo/poster/logo/wallpaper/drawing (tasveer) to be created. If the user asks you to WRITE a prompt, caption, script, code or any text (for example 'prompt likh do' or 'write a prompt for a game'), reply with that text only — NEVER use ACTION image for a writing request, even if the prompt is about a game, app or picture.";
      };
      sp.__v2317 = 1;
      window.sysPrompt = sp;
    }
  } catch (e) {}
})();
