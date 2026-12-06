/* ja-v221.js — 2026-12-05 redesign layer (loaded LAST).
   Only DOM decoration: orb stage (never overlaps cards), mic glyph + wave rings, orb state mirror,
   ChatGPT-style AI welcome with suggestion chips, nav safety, web version label.
   No feature, id, storage key or native bridge call is changed. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
  function ic(n) { try { if (window.JAUI && JAUI.svg) return JAUI.svg(n); } catch (e) {} return ""; }

  /* ---------- Home orb ---------- */
  function setupOrb() {
    var orb = $("orb"), hint = $("orbHint");
    if (!orb || !hint || orb.__v221) return;
    orb.__v221 = 1;
    var stage = document.createElement("div");
    stage.className = "orbStage";
    orb.parentNode.insertBefore(stage, orb);
    var waves = document.createElement("div");
    waves.className = "orbWaves"; waves.setAttribute("aria-hidden", "true");
    waves.innerHTML = "<i></i><i></i><i></i>";
    stage.appendChild(waves);
    stage.appendChild(orb);
    stage.appendChild(hint);
    if (!orb.querySelector(".orbMic")) {
      var m = document.createElement("span"); m.className = "orbMic"; m.innerHTML = MIC; orb.appendChild(m);
      var s = document.createElement("span"); s.className = "orbShine"; orb.appendChild(s);
    }
    var mirror = function () {
      ["lis", "thk", "spk"].forEach(function (c) { stage.classList.toggle(c, orb.classList.contains(c)); });
    };
    mirror();
    try { new MutationObserver(mirror).observe(orb, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}
  }

  /* ---------- AI welcome (ChatGPT style) ---------- */
  var W = {
    en: { q: "What can I help with?", s: [["Explain this photo", "Pick a photo and ask", "Explain this photo"], ["Create an image", "A picture from your words", "Create an image of "], ["Write a WhatsApp message", "Polite, short and clear", "Write a short polite WhatsApp message to "], ["Translate to Urdu", "Paste any text", "Translate to Urdu: "]] },
    ru: { q: "Main kya madad karun?", s: [["Is photo ko samjhao", "Photo chunein aur poochein", "Is photo ko samjhao"], ["Tasveer banao", "Lafzon se tasveer", "Tasveer banao: "], ["WhatsApp message likho", "Chhota aur adab wala", "Chhota adab wala WhatsApp message likho: "], ["Urdu me tarjuma", "Koi bhi text paste karein", "Translate to Urdu: "]] },
    ur: { q: "میں کیا مدد کروں؟", s: [["اس تصویر کو سمجھائیں", "تصویر چنیں اور پوچھیں", "اس تصویر کو سمجھائیں"], ["تصویر بنائیں", "الفاظ سے تصویر", "تصویر بنائیں: "], ["واٹس ایپ میسج لکھیں", "مختصر اور مؤدب", "مختصر اور مؤدب واٹس ایپ میسج لکھیں: "], ["اردو میں ترجمہ", "کوئی بھی متن لکھیں", "Translate to Urdu: "]] },
    hi: { q: "मैं क्या मदद करूँ?", s: [["इस फोटो को समझाओ", "फोटो चुनें और पूछें", "इस फोटो को समझाओ"], ["तस्वीर बनाओ", "शब्दों से तस्वीर", "Create an image of "], ["WhatsApp मैसेज लिखो", "छोटा और विनम्र", "छोटा विनम्र WhatsApp मैसेज लिखो: "], ["उर्दू में अनुवाद", "कोई भी टेक्स्ट", "Translate to Urdu: "]] },
    ar: { q: "كيف يمكنني المساعدة؟", s: [["اشرح هذه الصورة", "اختر صورة واسأل", "اشرح هذه الصورة"], ["أنشئ صورة", "صورة من كلماتك", "Create an image of "], ["اكتب رسالة واتساب", "قصيرة ومهذبة", "اكتب رسالة واتساب قصيرة ومهذبة إلى "], ["ترجم إلى الأردية", "ألصق أي نص", "Translate to Urdu: "]] }
  };
  var SI = ["book", "image", "message", "calendar"];
  function lang() { var l = (window.I18N && I18N.lang) || "en"; return W[l] ? l : "en"; }
  function welcome() {
    var c = $("chat"); if (!c) return;
    var e = c.querySelector(":scope > .empty");
    if (!e || c.children.length !== 1 || e.classList.contains("jaWelcome")) return;
    var L = W[lang()];
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); };
    var w = document.createElement("div");
    w.className = "jaWelcome empty";
    var h = '<h2>' + esc(L.q) + '</h2><div class="jaSugg">';
    L.s.forEach(function (s, i) { h += '<button type="button" data-i="' + i + '" data-q="' + esc(s[2]) + '"><span class="si">' + ic(SI[i]) + "</span><b>" + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></button>"; });
    w.innerHTML = h + "</div>";
    w.addEventListener("click", function (ev) {
      var b = ev.target.closest && ev.target.closest("button[data-q]"); if (!b) return;
      var inp = $("aiInp"), send = $("aiSend"); if (!inp || !send) return;
      inp.value = b.getAttribute("data-q");
      try { inp.dispatchEvent(new Event("input", { bubbles: true })); } catch (x) {}
      if (b.getAttribute("data-i") === "0") { var g = $("aiGalBtn"); if (g) g.click(); return; }
      try { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } catch (x) {}
    });
    c.replaceChild(w, e);
  }

  /* ---------- version label ---------- */
  function ver() {
    var vl = $("verLine"); if (!vl) return;
    var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + (window.JA_WEBV || "2.2.2"));
    if (n !== t) vl.textContent = n;
  }

  function run() { setupOrb(); welcome(); ver(); }
  function boot() {
    run();
    var pend = null;
    try {
      new MutationObserver(function () { if (pend) return; pend = setTimeout(function () { pend = null; run(); }, 40); })
        .observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
    [600, 2000, 6000, 10000].forEach(function (t) { setTimeout(run, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
