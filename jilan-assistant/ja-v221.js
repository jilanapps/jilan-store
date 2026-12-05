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
    en: { h: ["Good morning", "Good afternoon", "Good evening"], q: "How can I help you today?", p: "Ask anything, talk by voice, or create an image.",
      s: [["Plan my day", "Make a simple plan for today", "Make a simple plan for my day today with tasks and short breaks."],
          ["Create an image", "A beautiful picture from words", "Create an image of a peaceful green village at sunrise."],
          ["Write a message", "Polite WhatsApp text", "Write a short polite WhatsApp message to a customer saying the order is ready."],
          ["Explain simply", "Learn something new", "Explain in simple words how the internet works."]] },
    ru: { h: ["Subha bakhair", "Dopehar bakhair", "Shaam bakhair"], q: "Aaj main aap ki kya madad karun?", p: "Kuch bhi poochein, awaz se baat karein, ya tasveer banwayein.",
      s: [["Mera din plan karo", "Aaj ka asaan plan", "Aaj ke din ka asaan plan bana do, kaam aur thore break ke sath."],
          ["Tasveer banao", "Lafzon se khoobsurat tasveer", "Create an image of a peaceful green village at sunrise."],
          ["Message likho", "Adab wala WhatsApp msg", "Customer ke liye chhota adab wala WhatsApp message likho ke order tayyar hai."],
          ["Asaan alfaz me samjhao", "Kuch naya seekhein", "Internet kaise kaam karta hai, asaan alfaz me samjhao."]] },
    ur: { h: ["صبح بخیر", "دوپہر بخیر", "شام بخیر"], q: "آج میں آپ کی کیا مدد کروں؟", p: "کچھ بھی پوچھیں، آواز سے بات کریں، یا تصویر بنوائیں۔",
      s: [["میرا دن پلان کریں", "آج کا آسان پلان", "آج کے دن کا آسان پلان بنا دیں، کاموں اور تھوڑے وقفوں کے ساتھ۔"],
          ["تصویر بنائیں", "الفاظ سے خوبصورت تصویر", "Create an image of a peaceful green village at sunrise."],
          ["میسج لکھیں", "ادب والا واٹس ایپ میسج", "گاہک کے لیے مختصر اور مؤدب واٹس ایپ میسج لکھیں کہ آرڈر تیار ہے۔"],
          ["آسان الفاظ میں سمجھائیں", "کچھ نیا سیکھیں", "انٹرنیٹ کیسے کام کرتا ہے، آسان الفاظ میں سمجھائیں۔"]] },
    hi: { h: ["सुप्रभात", "नमस्कार", "शुभ संध्या"], q: "आज मैं आपकी क्या मदद करूँ?", p: "कुछ भी पूछें, आवाज़ से बात करें, या तस्वीर बनवाएँ।",
      s: [["मेरा दिन प्लान करो", "आज का आसान प्लान", "आज के दिन का आसान प्लान बना दो, कामों और छोटे ब्रेक के साथ।"],
          ["तस्वीर बनाओ", "शब्दों से सुंदर तस्वीर", "Create an image of a peaceful green village at sunrise."],
          ["मैसेज लिखो", "विनम्र WhatsApp मैसेज", "ग्राहक के लिए छोटा विनम्र WhatsApp मैसेज लिखो कि ऑर्डर तैयार है।"],
          ["आसान शब्दों में समझाओ", "कुछ नया सीखें", "इंटरनेट कैसे काम करता है, आसान शब्दों में समझाओ।"]] },
    ar: { h: ["صباح الخير", "مساء الخير", "مساء الخير"], q: "كيف يمكنني مساعدتك اليوم؟", p: "اسأل أي شيء، تحدث بصوتك، أو أنشئ صورة.",
      s: [["خطط ليومي", "خطة بسيطة لليوم", "ضع لي خطة بسيطة لليوم مع المهام واستراحات قصيرة."],
          ["أنشئ صورة", "صورة جميلة من الكلمات", "Create an image of a peaceful green village at sunrise."],
          ["اكتب رسالة", "رسالة واتساب مهذبة", "اكتب رسالة واتساب قصيرة ومهذبة لعميل بأن الطلب جاهز."],
          ["اشرح ببساطة", "تعلم شيئًا جديدًا", "اشرح بكلمات بسيطة كيف يعمل الإنترنت."]] }
  };
  var SI = ["calendar", "image", "message", "book"];
  function lang() { var l = (window.I18N && I18N.lang) || "en"; return W[l] ? l : "en"; }
  function welcome() {
    var c = $("chat"); if (!c) return;
    var e = c.querySelector(":scope > .empty");
    if (!e || c.children.length !== 1 || e.classList.contains("jaWelcome")) return;
    var L = W[lang()], hr = new Date().getHours();
    var g = L.h[hr < 12 ? 0 : hr < 17 ? 1 : 2];
    var nm = ""; try { nm = (localStorage.getItem("ja_name") || "").trim().split(/\s+/)[0] || ""; } catch (x) {}
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); };
    var w = document.createElement("div");
    w.className = "jaWelcome empty";
    var h = '<div class="wOrb" aria-hidden="true"></div><h2>' + esc(g + (nm ? ", " + nm : "") ) + '</h2><p><b style="color:var(--txt);font-weight:600">' + esc(L.q) + "</b><br>" + esc(L.p) + '</p><div class="jaSugg">';
    L.s.forEach(function (s, i) { h += '<button type="button" data-q="' + esc(s[2]) + '"><span class="si">' + ic(SI[i]) + "</span><b>" + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></button>"; });
    w.innerHTML = h + "</div>";
    w.addEventListener("click", function (ev) {
      var b = ev.target.closest && ev.target.closest("button[data-q]"); if (!b) return;
      var inp = $("aiInp"), send = $("aiSend"); if (!inp || !send) return;
      inp.value = b.getAttribute("data-q");
      try { inp.dispatchEvent(new Event("input", { bubbles: true })); } catch (x) {}
      send.click();
    });
    c.replaceChild(w, e);
  }

  /* ---------- version label ---------- */
  function ver() {
    var vl = $("verLine"); if (!vl) return;
    var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web 2.2.1");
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
