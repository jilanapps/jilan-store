/* ja-v225.js — 2026-12-06 (web 2.2.5, loaded LAST)
   1) "Create video": opens free AI video sites one by one (Google Flow → Meta AI → Dreamina → PixVerse → Vidu → Free.ai).
      The app cannot see another site's limit, so after coming back it shows "Limit reached? Try next: <name>".
      Today's position is remembered (resets at local midnight).
   2) Account: in a browser "Continue with Google" (name + photo), Firebase Auth on the free jilan-chat project.
      Inside the Android app Google blocks web sign-in, so the app uses Android's own Gmail chooser (Assistant.pickAccount).
      The chosen Gmail is pre-selected when Create video opens Google Flow (Google's AccountChooser → continue to Flow). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function bridge() { return typeof window.Assistant !== "undefined" && window.Assistant !== null; }
  function T(s) { try { return window.I18N ? I18N.t(s) : s; } catch (e) { return s; } }
  try {
    I18N.add([
      ["Create video", "ویڈیو بنائیں", "Video banayein", "वीडियो बनाएँ", "إنشاء فيديو"],
      ["AI video", "AI ویڈیو", "AI video", "AI वीडियो", "فيديو بالذكاء الاصطناعي"],
      ["Opens Google Flow — make free videos with your Google account.", "گوگل فلو کھلے گا — اپنے گوگل اکاؤنٹ سے مفت ویڈیو بنائیں۔", "Google Flow khulega — apne Google account se free video banayein.", "Google Flow खुलेगा — अपने Google अकाउंट से मुफ़्त वीडियो बनाएँ।", "يفتح Google Flow — أنشئ فيديو مجاناً بحساب Google."],
      ["Limit reached? Try next:", "حد ختم ہو گئی؟ اگلی آزمائیں:", "Limit khatam? Agli try karein:", "लिमिट ख़त्म? अगली आज़माएँ:", "انتهى الحد؟ جرّب التالي:"],
      ["Open", "کھولیں", "Kholein", "खोलें", "افتح"],
      ["Start again from Google Flow", "گوگل فلو سے دوبارہ شروع کریں", "Google Flow se dobara shuru karein", "Google Flow से फिर शुरू करें", "ابدأ من Google Flow مجدداً"],
      ["That was the last video site for today. Try again tomorrow.", "آج کے لیے یہ آخری ویڈیو سائٹ تھی۔ کل دوبارہ کوشش کریں۔", "Aaj ke liye ye aakhri video site thi. Kal dobara try karein.", "आज के लिए यह आख़िरी वीडियो साइट थी। कल फिर कोशिश करें।", "كان هذا آخر موقع فيديو لليوم. حاول غداً."],
      ["Opening", "کھل رہا ہے:", "Khul raha hai:", "खुल रहा है:", "جارٍ فتح"],
      ["Continue with Google", "گوگل کے ساتھ جاری رکھیں", "Google se login karein", "Google के साथ जारी रखें", "المتابعة باستخدام Google"],
      ["Sign out", "سائن آؤٹ", "Sign out", "साइन आउट", "تسجيل الخروج"],
      ["Signed in", "سائن ان ہو گئے", "Login ho gaya", "साइन इन हो गया", "تم تسجيل الدخول"],
      ["Sign-in did not finish. Please try again.", "سائن ان مکمل نہیں ہوا۔ دوبارہ کوشش کریں۔", "Login mukammal nahi hua. Dobara try karein.", "साइन इन पूरा नहीं हुआ। फिर कोशिश करें।", "لم يكتمل تسجيل الدخول. حاول مجدداً."],
      ["Close", "بند کریں", "Band karein", "बंद करें", "إغلاق"],
      ["Sorry, I can't make this image.", "معذرت، میں یہ تصویر نہیں بنا سکتا۔", "Maazrat, main ye tasveer nahi bana sakta.", "माफ़ कीजिए, मैं यह तस्वीर नहीं बना सकता।", "عذراً، لا يمكنني إنشاء هذه الصورة."],
      ["Report this image?", "اس تصویر کی رپورٹ کریں؟", "Is tasveer ko report karein?", "इस तस्वीर की रिपोर्ट करें?", "الإبلاغ عن هذه الصورة؟"],
      ["Report this reply?", "اس جواب کی رپورٹ کریں؟", "Is jawab ko report karein?", "इस जवाब की रिपोर्ट करें?", "الإبلاغ عن هذا الرد؟"],
      ["Your report goes only to the app developer (Jilan Apps Official). Your email app will open — nothing is sent until you tap Send there.", "آپ کی رپورٹ صرف ایپ ڈویلپر (Jilan Apps Official) کو جائے گی۔ آپ کی ای میل ایپ کھلے گی — وہاں Send دبانے تک کچھ نہیں جائے گا۔", "Aap ki report sirf app developer (Jilan Apps Official) ko jayegi. Email app khulegi — wahan Send dabane tak kuch nahi jayega.", "आपकी रिपोर्ट सिर्फ़ ऐप डेवलपर (Jilan Apps Official) को जाएगी। ईमेल ऐप खुलेगी — वहाँ Send दबाने तक कुछ नहीं जाएगा।", "يصل بلاغك إلى مطوّر التطبيق فقط (Jilan Apps Official). سيفتح تطبيق البريد — لن يُرسل شيء حتى تضغط إرسال."],
      ["Offensive / harmful", "نامناسب / نقصان دہ", "Ghalat / nuqsan deh", "आपत्तिजनक / हानिकारक", "مسيء / ضار"],
      ["Wrong information", "غلط معلومات", "Ghalat maloomat", "ग़लत जानकारी", "معلومات خاطئة"],
      ["Other", "کچھ اور", "Kuch aur", "कुछ और", "أخرى"],
      ["Cancel", "منسوخ", "Cancel", "रद्द करें", "إلغاء"],
      ["Thanks — opening your email app", "شکریہ — ای میل ایپ کھل رہی ہے", "Shukriya — email app khul rahi hai", "धन्यवाद — ईमेल ऐप खुल रही है", "شكراً — جارٍ فتح تطبيق البريد"],
      ["Choose Gmail account", "جی میل اکاؤنٹ منتخب کریں", "Gmail account chunein", "Gmail अकाउंट चुनें", "اختر حساب Gmail"],
      ["Change Gmail", "جی میل بدلیں", "Gmail badlein", "Gmail बदलें", "تغيير Gmail"],
      ["Remove Gmail", "جی میل ہٹائیں", "Gmail hatayein", "Gmail हटाएँ", "إزالة Gmail"],
      ["Gmail selected — Create video will open Google Flow with it.", "جی میل منتخب ہو گیا — ویڈیو بنائیں اسی کے ساتھ گوگل فلو کھولے گا۔", "Gmail select ho gaya — Create video isi Gmail ke sath Google Flow kholega.", "Gmail चुना गया — Create video इसी के साथ Google Flow खोलेगा।", "تم اختيار Gmail — سيفتح إنشاء فيديو Google Flow به."]
    ]);
  } catch (e) {}

  /* ---------- 1) video sites chain ---------- */
  var SITES = [
    { n: "Google Flow", u: "https://labs.google/fx/tools/flow" },
    { n: "Meta AI", u: "https://www.meta.ai/" },
    { n: "Dreamina", u: "https://dreamina.capcut.com/tools/ai-video-generator" },
    { n: "PixVerse", u: "https://app.pixverse.ai" },
    { n: "Vidu", u: "https://www.vidu.com/" },
    { n: "Free.ai", u: "https://free.ai/video/maker/" }
  ];
  var VK = "ja_vidchain";
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function vget() { var o = null; try { o = JSON.parse(localStorage.getItem(VK) || "null"); } catch (e) {} if (!o || o.d !== today()) o = { d: today(), i: 0, open: 0 }; if (!(o.i >= 0 && o.i < SITES.length)) o.i = 0; return o; }
  function vset(o) { try { localStorage.setItem(VK, JSON.stringify(o)); } catch (e) {} }
  function openExt(u) {
    try { if (bridge() && typeof Assistant.openUrl === "function") { Assistant.openUrl(u); return; } } catch (e) {}
    var w = null; try { w = window.open(u, "_blank", "noopener"); } catch (e) {}
    if (!w) location.href = u;
  }
  function toastT(m) { try { toast(m, "ok"); } catch (e) {} }
  function acct() { try { var p = prof(); return (p && p.email) || localStorage.getItem("ja_acct") || ""; } catch (e) { return ""; } }
  function siteUrl(i) {
    var u = SITES[i].u, em = acct();
    // Google Flow: open Google's own account chooser with the chosen Gmail pre-selected, then continue to Flow
    if (i === 0 && /@/.test(em)) return "https://accounts.google.com/AccountChooser?Email=" + encodeURIComponent(em) + "&continue=" + encodeURIComponent(u);
    return u;
  }
  function openSite(i) {
    var o = vget(); o.i = i; o.open = Date.now(); vset(o);
    hideCard();
    toastT(T("Opening") + " " + SITES[i].n + "…");
    openExt(siteUrl(i));
  }
  function createVideo() { openSite(vget().i); }
  window.jaCreateVideo = createVideo;
  var card = null;
  function hideCard() { if (card) card.classList.remove("open"); }
  function showCard() {
    var o = vget(); if (!o.open || Date.now() - o.open > 6 * 3600e3) return;
    if (!card) {
      card = document.createElement("div"); card.className = "jaVidCard"; card.setAttribute("role", "status");
      document.body.appendChild(card);
      card.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-v]"); if (!b) return;
        var v = b.getAttribute("data-v");
        if (v === "x") { var s = vget(); s.open = 0; vset(s); hideCard(); return; }
        openSite(+v);
      });
    }
    var nx = o.i + 1, html;
    if (nx < SITES.length) {
      html = '<div class="t">' + esc(T("Limit reached? Try next:")) + " <b>" + esc(SITES[nx].n) + "</b></div>" +
        '<div class="r"><button type="button" class="go" data-v="' + nx + '">' + esc(T("Open")) + " " + esc(SITES[nx].n) + "</button>" +
        '<button type="button" class="x" data-v="x" aria-label="' + esc(T("Close")) + '">✕</button></div>';
    } else {
      html = '<div class="t">' + esc(T("That was the last video site for today. Try again tomorrow.")) + "</div>" +
        '<div class="r"><button type="button" class="go" data-v="0">' + esc(T("Start again from Google Flow")) + "</button>" +
        '<button type="button" class="x" data-v="x" aria-label="' + esc(T("Close")) + '">✕</button></div>';
    }
    card.innerHTML = html; card.classList.add("open");
  }
  var leftAt = 0;
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") leftAt = Date.now();
    else if (leftAt && vget().open && vget().open <= leftAt + 5000) showCard();
  });
  window.addEventListener("focus", function () { var o = vget(); if (o.open && Date.now() - o.open > 3000 && leftAt) showCard(); });
  /* add the item to the "+" sheet (built lazily by ja-v224) and a chip next to "Picture video" */
  var VIDIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/><path d="M8 9.5l3 2.5-3 2.5z" fill="currentColor"/></svg>';
  function injectSheet() {
    var panel = document.querySelector(".jaSheet .jaPanel"); if (!panel || panel.querySelector('[data-k="flowvid"]')) return;
    var sec = document.createElement("div"); sec.className = "jaSecT"; sec.textContent = "AI video";
    var list = document.createElement("div"); list.className = "jaList";
    list.innerHTML = '<button type="button" data-k="flowvid"><span class="ic">' + VIDIC + '</span><span class="tx"><b>Create video</b><small>Opens Google Flow — make free videos with your Google account.</small></span></button>';
    var tools = panel.querySelector(".jaSecT"); if (tools) { panel.insertBefore(sec, tools); panel.insertBefore(list, tools); } else { panel.appendChild(sec); panel.appendChild(list); }
    list.querySelector("button").addEventListener("click", function () { setTimeout(createVideo, 0); });
    try { if (window.I18N && I18N.lang !== "en") I18N.apply(panel); } catch (e) {}
  }
  function injectChip() {
    var pv = $("aiVidGen"); if (!pv || $("aiFlowVid")) return;
    var b = document.createElement("button"); b.className = "btn ghost sm"; b.id = "aiFlowVid"; b.textContent = "🎬 Create video";
    b.onclick = createVideo; pv.parentNode.insertBefore(b, pv.nextSibling);
  }

  /* ---------- 2) Continue with Google (browser only) ---------- */
  var FB_CONFIG = {apiKey:'AIzaSyCRSugFDu9Uvf85Qr9aprHsxD40aSjdJn0',authDomain:'jilan-chat.firebaseapp.com',projectId:'jilan-chat',storageBucket:'jilan-chat.firebasestorage.app',messagingSenderId:'442847596741',appId:'1:442847596741:web:434c1c8fb65d56d5c3a0ac'};
  var GCID = "442847596741-97cebkonkpjhrt68nec8g58eqeujf13m.apps.googleusercontent.com";
  var GRET = "https://jilanapps.github.io/jilan-store/jilan-chat/oauth-return.html";
  var PK = "ja_gprof", SK = "ja_gstate";
  function prof() { try { return JSON.parse(localStorage.getItem(PK) || "null"); } catch (e) { return null; } }
  function rnd() { var c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", o = "", b = new Uint8Array(32); crypto.getRandomValues(b); for (var i = 0; i < b.length; i++) o += c.charAt(b[i] % c.length); return o; }
  function signIn() {
    if (bridge()) return;
    var st = "jassist." + rnd(); try { localStorage.setItem(SK, st); } catch (e) {}
    location.href = "https://accounts.google.com/o/oauth2/v2/auth?client_id=" + encodeURIComponent(GCID) + "&redirect_uri=" + encodeURIComponent(GRET) +
      "&response_type=id_token&scope=" + encodeURIComponent("openid email profile") + "&state=" + encodeURIComponent(st) + "&nonce=" + encodeURIComponent(rnd()) + "&prompt=select_account";
  }
  function loadJs(src) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  var fbApp = null;
  async function fb() {
    if (fbApp) return fbApp;
    if (!window.firebase) { await loadJs("../ittiba-e-sunnat/admin/firebase-app-compat.js"); await loadJs("../ittiba-e-sunnat/admin/firebase-auth-compat.js"); }
    fbApp = firebase.initializeApp(FB_CONFIG, "jilan-assistant"); return fbApp;
  }
  function jwt(t) { try { var p = t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"); while (p.length % 4) p += "="; return JSON.parse(decodeURIComponent(escape(atob(p)))); } catch (e) { return null; } }
  async function finish() {
    var h = location.hash.replace(/^#/, ""); if (h.indexOf("id_token=") < 0 && h.indexOf("error=") < 0) return;
    var q = {}; h.split("&").forEach(function (x) { var i = x.indexOf("="); if (i > 0) { try { q[x.slice(0, i)] = decodeURIComponent(x.slice(i + 1)); } catch (e) {} } });
    if (!/^jassist\./.test(q.state || "")) return;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    var st = null; try { st = localStorage.getItem(SK); localStorage.removeItem(SK); } catch (e) {}
    if (q.error) { if (q.error !== "access_denied") toastT(T("Sign-in did not finish. Please try again.")); return; }
    if (!q.id_token || !st || q.state !== st) { toastT(T("Sign-in did not finish. Please try again.")); return; }
    var c = jwt(q.id_token) || {}, p = { name: c.name || c.given_name || "", pic: c.picture || "", email: c.email || "", uid: "" };
    try { var app = await fb(); var cr = await app.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(q.id_token)); var u = cr && cr.user; if (u) { p.uid = u.uid; p.name = u.displayName || p.name; p.pic = u.photoURL || p.pic; } } catch (e) {}
    if (!p.name && !p.email) { toastT(T("Sign-in did not finish. Please try again.")); return; }
    try { localStorage.setItem(PK, JSON.stringify(p)); if (p.email) localStorage.setItem("ja_acct", p.email); } catch (e) {}
    toastT(T("Signed in") + (p.name ? " — " + p.name : ""));
    paintHead();
  }
  async function signOut() {
    try { localStorage.removeItem(PK); } catch (e) {}
    try { var app = await fb(); await app.auth().signOut(); } catch (e) {}
    paintHead();
  }
  function paintHead() {
    var h = document.querySelector("#s-ai .card.aiCard > h3"); if (!h) return;
    var p = bridge() ? null : prof(), a = h.querySelector(".jaAv");
    if (!p) { if (a) a.remove(); return; }
    if (!a) { a = document.createElement("span"); a.className = "jaAv"; var d = h.querySelector(".jaDots"); if (d) h.insertBefore(a, d); else h.appendChild(a); }
    var key = (p.pic || "") + "|" + (p.name || ""); if (a.__k === key) return; a.__k = key;
    a.title = p.name || p.email || "";
    a.innerHTML = p.pic ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(p.pic) + '">' : esc((p.name || p.email || "?").charAt(0).toUpperCase());
  }
  function nativePick() { try { return bridge() && typeof Assistant.pickAccount === "function" && typeof window.pickAccount === "function"; } catch (e) { return false; } }
  function injectMenu() {
    var m = document.querySelector(".jaMenu.open"); if (!m || m.querySelector("[data-g]")) return;
    var p = prof(), html, em = "";
    try { em = localStorage.getItem("ja_acct") || ""; } catch (e) {}
    if (bridge()) {
      if (!nativePick()) return; // in-app: Android's own Gmail chooser (Google blocks web sign-in inside the app)
      html = em ? '<div class="jaWho">Gmail<small>' + esc(em) + '</small></div><button type="button" data-g="pick">' + esc(T("Change Gmail")) + '</button><button type="button" data-g="rm">' + esc(T("Remove Gmail")) + "</button>"
        : '<button type="button" data-g="pick" class="jaGBtn"><span class="g">G</span>' + esc(T("Choose Gmail account")) + "</button>";
    }
    else if (p) html = '<div class="jaWho">' + esc(p.name || "") + (p.email ? "<small>" + esc(p.email) + "</small>" : "") + '</div><button type="button" data-g="out">' + esc(T("Sign out")) + "</button>";
    else html = '<button type="button" data-g="in" class="jaGBtn"><span class="g">G</span>' + esc(T("Continue with Google")) + "</button>";
    var w = document.createElement("div"); w.className = "jaGWrap"; w.innerHTML = html; m.insertBefore(w, m.firstChild);
    w.addEventListener("click", function (e) { var b = e.target.closest("button[data-g]"); if (!b) return; e.stopPropagation(); m.classList.remove("open"); var g = b.getAttribute("data-g");
      if (g === "in") signIn();
      else if (g === "pick") pickAccount(function (n) { var e2 = ""; try { e2 = localStorage.getItem("ja_acct") || ""; } catch (x) {} if (e2) toastT(T("Gmail selected — Create video will open Google Flow with it.")); });
      else if (g === "rm") { try { localStorage.removeItem("ja_acct"); } catch (x) {} }
      else signOut(); });
  }
  /* ---------- 3) Play policy: blocked words before ANY image / picture-video request ---------- */
  var BAD_EN = /\b(nude|nudes|nudity|naked|nsfw|porn\w*|xxx|sex|sexy|sexual\w*|hentai|erotic\w*|topless|bottomless|lingerie|bikini|undress\w*|stripper|striptease|boobs?|tits?|nipples?|genitals?|penis|vagina|butt\s*naked|onlyfans|horny|seductive|fetish|bdsm|orgasm|rape|molest\w*|gore|gory|blood\s*bath|bloody\s*(?:body|corpse|face|wound)|behead\w*|decapitat\w*|dismember\w*|mutilat\w*|disembowel\w*|corpses?|dead\s*bod(?:y|ies)|guts|severed|torture\w*|massacre|suicide|self[\s-]*harm)\b/i;
  var BAD_PHRASE = /\b(without|no|remove|take\s*off|bina|baghair|utar\w*|uttar\w*|hata\w*)\s+(?:the\s+|her\s+|his\s+|is\s+ke\s+|us\s+ke\s+)?(clothes|clothing|dress|kapr\w*|kapd\w*|libas)\b|\b(clothes|kapr\w*|kapd\w*|libas)\s+(utar\w*|uttar\w*|hata\w*|nikal\w*|off)\b/i;
  var BAD_RU = /\b(nangi|nanga|nange|nangy|nangii|uryan|uriyan|fahash|fahhash|fehsh|gandi\s*(?:tasveer|pic|photo|video|picture)|chudai|chudayi|chudwa\w*|lund|phudd?\w*|gaand|randi|kanjri|sexi|sexxy|blue\s*film|khoon\s*(?:me|mein)\s*lat\s*path|sar\s*(?:kata|kaat\w*|alag)|laash|lash\s*ki)\b/i;
  var BAD_UR = /(ننگ[یاےا]|ننگی|عریاں|عریانی|فحش|سیکس|جنسی|پورن|برہنہ|کپڑے\s*(?:اتار|اُتار|ہٹا)|بغیر\s*کپڑوں|بنا\s*کپڑوں|لاش|سر\s+کٹ|نंगी|नंगा|नग्न|सेक्स|अश्लील)/;
  function isBlocked(t) { t = String(t || ""); return BAD_EN.test(t) || BAD_PHRASE.test(t) || BAD_RU.test(t) || BAD_UR.test(t); }
  window.jaImgBlocked = isBlocked;
  function refuse(userText) {
    try { go("s-ai"); } catch (e) {}
    try {
      var ch = getChat();
      if (userText) ch.push({ r: "u", t: "🎨 " + String(userText).replace(/^🎨\s*/, "") });
      ch.push({ r: "a", t: T("Sorry, I can't make this image.") });
      saveChat(ch); renderChat();
    } catch (e) { toastT(T("Sorry, I can't make this image.")); }
  }
  function guardImg() {
    try {
      if (typeof imgGenerate !== "function" || imgGenerate.__g225) return;
      var inner = imgGenerate;
      var g = function (prompt, out, ctx) {
        var ut = (ctx && ctx.userText) || "";
        if (isBlocked(prompt) || isBlocked(ut)) { refuse(ut || prompt); try { var i = document.getElementById("aiInp"); if (i) i.value = ""; } catch (e) {} return; }
        return inner.apply(this, arguments);
      };
      g.__g225 = 1; g.__v224 = inner.__v224;
      imgGenerate = g; window.imgGenerate = g;
    } catch (e) {}
    try {
      if (typeof jaVidGenerate === "function" && !jaVidGenerate.__g225) {
        var iv = jaVidGenerate;
        var gv = function (prompt) { if (isBlocked(prompt)) { refuse(prompt); return; } return iv.apply(this, arguments); };
        gv.__g225 = 1; jaVidGenerate = gv; window.jaVidGenerate = gv;
      }
    } catch (e) {}
  }

  /* ---------- 4) Report: confirm first, goes only to the developer (via the user's own email app) ---------- */
  function guardReport() {
    if (typeof window.jaReport !== "function" || window.jaReport.__r225) return;
    var REPORT_TO = "jilanappsofficial@gmail.com";
    var r = async function (m) {
      var kind = m && m.gimg ? "AI image" : (m && m.gvid ? "Picture video" : "AI reply");
      var title = m && (m.gimg || m.gvid) ? T("Report this image?") : T("Report this reply?");
      var why = await dialog(title, T("Your report goes only to the app developer (Jilan Apps Official). Your email app will open — nothing is sent until you tap Send there."),
        [{ label: T("Offensive / harmful"), v: "Offensive" }, { label: T("Wrong information"), v: "Wrong" }, { label: T("Other"), v: "Other" }, { label: T("Cancel"), cls: "ghost", v: null }]);
      if (!why) return;
      var body = "Report type: " + why + "\nContent: " + kind + "\nApp: Jilan Assistant web 2.2.5\n\n--- Reported " + kind.toLowerCase() + " ---\n" + String((m && (m.cap || m.t)) || "").slice(0, 1500) + "\n\n(Optional: write more details here)";
      var url = "mailto:" + REPORT_TO + "?subject=" + encodeURIComponent("Jilan Assistant report: " + why) + "&body=" + encodeURIComponent(body);
      try { if (bridge() && typeof Assistant.openUrl === "function") Assistant.openUrl(url); else location.href = url; } catch (e) {}
      toastT(T("Thanks — opening your email app"));
    };
    r.__r225 = 1; window.jaReport = r;
  }
  function run() { guardImg(); guardReport(); injectSheet(); injectChip(); injectMenu(); paintHead(); }
  function boot() {
    finish();
    window.addEventListener("hashchange", finish);
    run();
    var pend = null;
    try { new MutationObserver(function () { if (pend) return; pend = setTimeout(function () { pend = null; run(); }, 40); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] }); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
