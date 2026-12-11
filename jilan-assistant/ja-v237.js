/* ja-v237.js — 2026-12-10 (web 2.3.7, loaded LAST)
   "Create video" with Google Vids (Dr Asif order 2026-12-10 "1 creat video"):
   - user types/says "video banao: <idea>" or taps Create video
   - the idea becomes one short English video prompt (user's own Gemini key if present, else his own words)
   - prompt is copied, Google Vids opens in the browser with the user's own Google account (free, no backend, no paid API)
   - a small card shows the steps + Open Google Vids / Copy again / Other video sites
   "Picture video" (slideshow made on the phone) stays on its own chip and on "picture/slideshow/tasveeron wali video". */
(function () {
  "use strict";
  var WEBV = "2.3.9";
  window.JA_WEBV = WEBV;
  function verLine() { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} }
  [600, 2200, 5200, 9000].forEach(function (t) { setTimeout(verLine, t); });

  var VIDS = "https://docs.google.com/videos/create";
  var $ = function (id) { return document.getElementById(id); };
  function esc2(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function bridge() { return typeof window.Assistant !== "undefined" && window.Assistant !== null; }
  function nf(n) { try { return N.fn(n); } catch (e) { return false; } }
  function tst(m, k) { try { toast(m, k || "ok"); } catch (e) {} }
  function lang(t) {
    try { if (t) setReplyFor(t); } catch (e) {}
    if (t && /[\u0600-\u06FF]/.test(t)) return "ur";
    var c = ""; try { c = curReply; } catch (e) {}
    if (c === "ur" || c === "ru" || c === "en") return c;
    try { if (LANG === "ru") return "ru"; } catch (e) {}
    return "en";
  }
  function P(l, en, ru, ur) { return l === "ur" ? ur : l === "ru" ? ru : en; }
  function acct() { try { var p = JSON.parse(localStorage.getItem("ja_gprof") || "null"); return (p && p.email) || localStorage.getItem("ja_acct") || ""; } catch (e) { return ""; } }
  function vidsUrl() { var em = acct(); return /@/.test(em) ? "https://accounts.google.com/AccountChooser?Email=" + encodeURIComponent(em) + "&continue=" + encodeURIComponent(VIDS) : VIDS; }
  function openExt(u) {
    try { if (bridge() && typeof Assistant.openUrl === "function") { Assistant.openUrl(u); return; } } catch (e) {}
    var w = null; try { w = window.open(u, "_blank", "noopener"); } catch (e) {}
    if (!w) location.href = u;
  }
  function copy(t) {
    var ok = false;
    try { if (nf("copyText")) { N.call("copyText", t); ok = true; } } catch (e) {}
    if (!ok) try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).catch(function () {}); ok = true; } } catch (e) {}
    if (!ok) try { var ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); ok = document.execCommand("copy"); ta.remove(); } catch (e) {}
    return ok;
  }
  function blocked(t) { try { return typeof window.jaImgBlocked === "function" && window.jaImgBlocked(t); } catch (e) { return false; } }

  /* idea -> one short English video prompt (own key only; else his own words) */
  async function enPrompt(idea) {
    idea = String(idea || "").trim(); if (!idea) return "";
    var key = ""; try { key = (localStorage.getItem("ja_gkey") || "").trim(); } catch (e) {}
    if (!key || !navigator.onLine) return idea;
    var ask = "Rewrite this video idea (it may be Urdu or Roman Urdu) as ONE short English prompt for an AI video generator. Describe the scene, subject, motion, camera movement, light and mood in max 50 words. Family-safe, no on-screen text, no real famous people. Reply with the prompt only.\nIdea: " + idea;
    var models = ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash"];
    for (var i = 0; i < models.length; i++) {
      try {
        var ac = new AbortController(); var tm = setTimeout(function () { ac.abort(); }, 8000);
        var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + models[i] + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", signal: ac.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: ask }] }], generationConfig: { temperature: 0.5 } }) });
        clearTimeout(tm);
        if (r.status === 404) continue;
        if (!r.ok) return idea;
        var j = await r.json();
        var t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ""; }).join("").replace(/^["'`\s]+|["'`\s]+$/g, "").replace(/\s+/g, " ").trim();
        return t && t.length >= 8 && t.length < 600 ? t : idea;
      } catch (e) { if (e && e.name === "AbortError") return idea; }
    }
    return idea;
  }

  /* ---------- card ---------- */
  var card = null, last = "", lastL = "en", openedAt = 0, oldChain = null;
  function stepsText(l) {
    return P(l,
      "Prompt copied. Google Vids is opening → AI video → Create → paste → Generate. Free, with your own Gmail.",
      "Prompt copy ho gaya. Google Vids khul raha hai → AI video → Create → paste → Generate. Free, apne Gmail se.",
      "پرامپٹ کاپی ہو گیا۔ Google Vids کھل رہا ہے ← AI video ← Create ← paste ← Generate۔ مفت، اپنے Gmail سے۔");
  }
  function hide() { if (card) card.classList.remove("open"); }
  function showCard() {
    if (!card) {
      card = document.createElement("div"); card.className = "jaVidCard jaVids"; card.setAttribute("role", "status");
      document.body.appendChild(card);
      card.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-w]"); if (!b) return;
        var w = b.getAttribute("data-w");
        if (w === "x") { openedAt = 0; hide(); return; }
        if (w === "open") { if (last) copy(last); openedAt = Date.now(); openExt(vidsUrl()); return; }
        if (w === "copy") { tst(copy(last) ? P(lastL, "Prompt copied", "Prompt copy ho gaya", "پرامپٹ کاپی ہو گیا") : P(lastL, "Copy not allowed here", "Copy nahi ho saka", "کاپی نہیں ہو سکا"), "ok"); return; }
        if (w === "other") { hide(); if (last) copy(last); try { if (oldChain) oldChain(); } catch (x) {} return; }
      });
    }
    var l = lastL;
    card.innerHTML = '<div class="t"><b>🎬 Google Vids</b><br>' + esc2(stepsText(l)) + "</div>" +
      (last ? '<div class="p">' + esc2(last) + "</div>" : "") +
      '<div class="r"><button type="button" class="go" data-w="open">' + esc2(P(l, "Open Google Vids", "Google Vids kholein", "Google Vids کھولیں")) + "</button>" +
      '<button type="button" class="x" data-w="x" aria-label="Close">✕</button></div>' +
      '<div class="r2"><button type="button" class="s" data-w="copy">' + esc2(P(l, "Copy again", "Dobara copy", "دوبارہ کاپی")) + '</button>' +
      '<button type="button" class="s" data-w="other">' + esc2(P(l, "Other video sites", "Aur video sites", "دوسری ویڈیو سائٹس")) + "</button></div>";
    card.classList.add("open");
  }
  var leftAt = 0;
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") leftAt = Date.now();
    else if (openedAt && Date.now() - openedAt < 6 * 3600e3) setTimeout(showCard, 350);
  });

  /* ---------- main flow ---------- */
  async function vidsFlow(idea, out) {
    idea = String(idea || "").trim();
    var l = lang(idea);
    if (blocked(idea)) {
      var no = P(l, "Sorry, I can't make this video.", "Maazrat, main ye video nahi bana sakta.", "معذرت، میں یہ ویڈیو نہیں بنا سکتا۔");
      try { go("s-ai"); var c0 = getChat(); c0.push({ r: "u", t: "🎬 " + idea }); c0.push({ r: "a", t: no }); saveChat(c0); renderChat(); } catch (e) { tst(no, "warn"); }
      return;
    }
    if (idea) { try { go("s-ai"); var c1 = getChat(); c1.push({ r: "u", t: "🎬 " + idea }); saveChat(c1); renderChat(); } catch (e) {} }
    tst(P(l, "Preparing video prompt…", "Video prompt tayyar ho raha hai…", "ویڈیو پرامپٹ تیار ہو رہا ہے…"), "ok");
    var pr = await enPrompt(idea);
    last = pr; lastL = l;
    if (pr) copy(pr);
    var msg = stepsText(l) + (pr ? "\n\n" + pr : "");
    try { var c2 = getChat(); c2.push({ r: "a", t: "🎬 " + msg }); saveChat(c2); renderChat(); try { histPush("a", "🎬 Google Vids: " + pr); } catch (e) {} } catch (e) {}
    try { if (typeof out === "function") out('<div class="note">🎬 ' + esc2(stepsText(l)) + "</div>"); } catch (e) {}
    try { nspeak(P(l, "Prompt copied. Opening Google Vids.", "Prompt copy ho gaya. Google Vids khol raha hoon.", "پرامپٹ کاپی ہو گیا۔ گوگل ووڈز کھول رہا ہوں۔")); } catch (e) {}
    showCard();
    openedAt = Date.now();
    setTimeout(function () { openExt(vidsUrl()); }, 900);
  }
  window.jaVidsFlow = vidsFlow;

  /* small ask box when Create video is tapped with an empty input */
  function askIdea() {
    var inp = $("aiInp"), t = inp ? inp.value.trim() : "";
    if (t) { inp.value = ""; return vidsFlow(t); }
    var l = lang("");
    var d = document.createElement("div"); d.className = "overlay jaVidsAsk";
    d.innerHTML = '<div class="dialog" role="dialog" aria-modal="true"><h4>🎬 ' + esc2(P(l, "Create video", "Video banayein", "ویڈیو بنائیں")) + "</h4>" +
      '<div class="note">' + esc2(P(l, "Write what the video should show. The prompt is copied and Google Vids opens with your Gmail.", "Likhein video me kya ho. Prompt copy hoga aur Google Vids aap ke Gmail se khulega.", "لکھیں ویڈیو میں کیا ہو۔ پرامپٹ کاپی ہو گا اور Google Vids آپ کے Gmail سے کھلے گا۔")) + "</div>" +
      '<textarea id="jaVidsIdea" rows="3" style="width:100%;box-sizing:border-box;margin-top:10px;border-radius:12px;padding:10px;font:inherit;background:var(--inp,#fff);color:var(--txt,#111);border:1px solid var(--line,#ddd)" placeholder="' + esc2(P(l, "e.g. sunset over a village mosque, birds flying", "jaise: gaon ki masjid par shaam, parinde urte hue", "جیسے: گاؤں کی مسجد پر شام، پرندے اڑتے ہوئے")) + '"></textarea>' +
      '<div class="acts"><button type="button" class="btn ghost" data-a="no">' + esc2(P(l, "Cancel", "Cancel", "منسوخ")) + '</button><button type="button" class="btn" data-a="go">' + esc2(P(l, "Copy prompt & open", "Copy karke kholein", "کاپی کر کے کھولیں")) + "</button></div></div>";
    document.body.appendChild(d);
    var ta = d.querySelector("textarea"); setTimeout(function () { try { ta.focus(); } catch (e) {} }, 60);
    d.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (!b && e.target !== d) return;
      var a = b ? b.getAttribute("data-a") : "no"; var v = ta.value.trim(); d.remove();
      if (a === "go") vidsFlow(v);
    });
  }

  /* ---------- wiring ---------- */
  var PIC_RE = /picture\s*video|pic\s*video|photo\s*video|slide\s*show|slideshow|tasveer\w*\s*(wali|vali|ki)?\s*video|تصویر\w*\s*(والی)?\s*ویڈیو|سلائیڈ/i;
  var picMode = false;
  function wire() {
    // 1) Create video (sheet item, chip, window.jaCreateVideo) -> Google Vids; old site chain kept as "Other video sites"
    if (typeof window.jaCreateVideo === "function" && !window.jaCreateVideo.__v237) { oldChain = window.jaCreateVideo; var cv = function () { askIdea(); }; cv.__v237 = 1; window.jaCreateVideo = cv; }
    var sheetBtn = document.querySelector('.jaSheet [data-k="flowvid"]');
    if (sheetBtn && !sheetBtn.__v237) {
      sheetBtn.__v237 = 1;
      var nb = sheetBtn.cloneNode(true); nb.__v237 = 1; sheetBtn.parentNode.replaceChild(nb, sheetBtn);
      var sm = nb.querySelector("small"); if (sm) sm.textContent = "Opens Google Vids — your prompt is copied, make the video with your own Gmail.";
      nb.addEventListener("click", function () { setTimeout(askIdea, 0); });
    }
    var chip = $("aiFlowVid"); if (chip && !chip.__v237) { chip.__v237 = 1; chip.onclick = function () { askIdea(); }; }
    // 2) "video banao ..." (typed/voice) -> Google Vids; picture-video wording + Picture video chip -> slideshow
    if (typeof window.jaVidGenerate === "function" && !window.jaVidGenerate.__v237) {
      var pic = window.jaVidGenerate;
      window.jaVidPicture = pic;
      var g = function (prompt, out) {
        if (picMode || !String(prompt || "").trim()) { picMode = false; return pic.apply(this, arguments); }
        return vidsFlow(prompt, out);
      };
      g.__v237 = 1; g.__g225 = pic.__g225;
      window.jaVidGenerate = g; try { jaVidGenerate = g; } catch (e) {}
    }
    var pv = $("aiVidGen");
    if (pv && !pv.__v237) { pv.__v237 = 1; pv.onclick = function () { var t = $("aiInp").value.trim(); $("aiInp").value = ""; picMode = true; window.jaVidGenerate(t); }; }
  }
  try {
    var _s = aiSend;
    aiSend = async function (fromVoice, override) {
      try { var t = (override || ($("aiInp") && $("aiInp").value) || "").trim(); picMode = PIC_RE.test(t); } catch (e) {}
      return _s.apply(this, arguments);
    };
  } catch (e) {}
  try {
    var _a = runVoiceAlts;
    runVoiceAlts = function (alts) { try { picMode = (alts || []).some(function (a) { return PIC_RE.test(String(a || "")); }); } catch (e) {} return _a.apply(this, arguments); };
  } catch (e) {}
  try {
    var st = document.createElement("style");
    st.textContent = ".jaVids .p{font-size:12.5px;color:var(--mut,#667);background:var(--card2,#f4f4f5);border-radius:12px;padding:8px 10px;margin:-2px 0 10px;max-height:84px;overflow:auto;word-break:break-word}" +
      ".jaVids .r2{display:flex;gap:8px;margin-top:8px}.jaVids .r2 .s{flex:1;background:var(--card2,#f4f4f5);color:var(--txt,#111);border:1px solid var(--line,#ddd);border-radius:999px;padding:9px 10px;font:inherit;font-size:13px;cursor:pointer}";
    document.head.appendChild(st);
  } catch (e) {}
  function boot() {
    wire();
    var pend = null;
    try { new MutationObserver(function () { if (pend) return; pend = setTimeout(function () { pend = null; wire(); }, 60); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
