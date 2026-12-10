/* ja-v224.js — 2026-12-06 ChatGPT-style AI chat screen (loaded LAST).
   Decoration + small wrappers only. Every old id, storage key, handler and native call keeps working:
   - compact sticky header: ☰ history · "Jilan AI" · ✎ new chat · ⋮ menu (Voice, Auto-listen, Clear chat, Change key, About)
   - input pill: "+" sheet (Camera, Gallery, Create image, Picture video + Tools: Summarize/Translate/Quick reply),
     mic inside, round send arrow only when there is text or a photo, photo thumbnail chip with ✕
   - messages: user = soft grey bubble, assistant = full-width plain text with markdown, no emoji prefixes,
     action row (Copy, Speak, Regenerate, Share, Report), typewriter reveal when the reply was not streamed
   - big generated images with Save/Share, bottom nav hidden while the keyboard is open. */
(function () {
  "use strict";
  var WEBV = "2.3.0";
  window.JA_WEBV = WEBV;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function tst(m, k) { try { toast(m, k || "ok"); } catch (e) {} }
  function bridge() { try { return typeof hasBridge === "function" && hasBridge(); } catch (e) { return false; } }
  function nfn(n) { try { return bridge() && N.fn(n); } catch (e) { return false; } }
  var S = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    regen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4M8.2 13.2l7.6 4"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    gal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M20 16l-5-5-8 8.5"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>',
    vid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/></svg>',
    sum: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 6h14M5 11h14M5 16h9"/></svg>',
    tr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h8M8 3v2M5.5 5c1 3.5 3.5 6 6.5 7.5M10.5 5c-1 3.5-3.5 6.5-6.5 8"/><path d="M13 20l4-9 4 9M14.5 17h5"/></svg>',
    rep: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 8L5 12.5 10 17"/><path d="M5 12.5h9a5 5 0 0 1 5 5V19"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  /* ---------- markdown (escaped first, so it is safe) ---------- */
  function inl(s) {
    return s.replace(/`([^`\n]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, "$1<i>$2</i>")
      .replace(/(https?:\/\/[^\s<)]+)/g, '<a href="#" data-u="$1">$1</a>');
  }
  function md(src) {
    var t = esc(String(src || "").replace(/\r/g, ""));
    var parts = t.split(/```/), out = "";
    for (var p = 0; p < parts.length; p++) {
      if (p % 2) { out += "<pre><code>" + parts[p].replace(/^[a-z]*\n/i, "") + "</code></pre>"; continue; }
      var lines = parts[p].split("\n"), list = null, para = [];
      var flush = function () { if (para.length) { out += "<p>" + inl(para.join("<br>")) + "</p>"; para = []; } };
      var close = function () { if (list) { out += "</" + list + ">"; list = null; } };
      for (var i = 0; i < lines.length; i++) {
        var L = lines[i], m;
        if (!L.trim()) { flush(); close(); continue; }
        if ((m = L.match(/^\s*#{1,4}\s+(.*)$/))) { flush(); close(); out += "<h4>" + inl(m[1]) + "</h4>"; continue; }
        if ((m = L.match(/^\s*[-*•]\s+(.*)$/))) { flush(); if (list !== "ul") { close(); out += "<ul>"; list = "ul"; } out += "<li>" + inl(m[1]) + "</li>"; continue; }
        if ((m = L.match(/^\s*(\d+)[.)]\s+(.*)$/))) { flush(); if (list !== "ol") { close(); out += '<ol start="' + m[1] + '">'; list = "ol"; } out += "<li>" + inl(m[2]) + "</li>"; continue; }
        close(); para.push(L);
      }
      flush(); close();
    }
    return out;
  }
  var EMO = /^(?:[\s\u200d\ufe0f]|🎨|🎬|🖼️|🖼|📷|📸|🤖|ℹ️|💬|📱|📝|✅|🔎|🌐)+/u;
  function clean(t) { return String(t || "").replace(EMO, ""); }
  function plain(t) { return clean(t).replace(/```/g, "").replace(/\*\*|`/g, "").replace(/^\s*#+\s*/gm, "").trim(); }

  /* ---------- actions ---------- */
  function copyText(t) {
    var ok = false;
    try { if (nfn("copyText")) { N.call("copyText", t); ok = true; } } catch (e) {}
    if (!ok) try { navigator.clipboard.writeText(t); ok = true; } catch (e) {}
    if (!ok) try { var ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); } catch (e) {}
    tst("Copied");
  }
  function shareText(t) {
    try { if (nfn("shareText")) { N.call("shareText", t, "Share"); return; } } catch (e) {}
    try { if (navigator.share) { navigator.share({ text: t }).catch(function () {}); return; } } catch (e) {}
    copyText(t);
  }
  function speak(t) {
    try { if (typeof stopSpeak === "function") stopSpeak(); } catch (e) {}
    try { if (typeof speakAny === "function") { speakAny(t.slice(0, 900), "chat"); return; } } catch (e) {}
    try { var u = new SpeechSynthesisUtterance(t.slice(0, 900)); speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { tst("Speaking not supported here", "warn"); }
  }
  function regenerate() {
    var ch = getChat(), n = ch.length;
    if (n < 2 || ch[n - 1].r !== "a" || ch[n - 2].r !== "u" || ch[n - 2].img) return;
    var q = ch[n - 2].t; ch.splice(n - 2, 2); saveChat(ch);
    try { renderChat(); } catch (e) {}
    aiSend(false, q);
  }

  /* ---------- message post-processing ---------- */
  var twNext = false, twStreamed = false;
  function decorate() {
    var c = $("chat"); if (!c) return;
    var a = getChat(), nodes = c.querySelectorAll(":scope > .msg");
    if (nodes.length !== a.length) return;
    var lastA = -1; for (var k = a.length - 1; k >= 0; k--) if (a[k].r === "a") { lastA = k; break; }
    a.forEach(function (m, i) {
      var d = nodes[i]; if (!d || d.__v224) return; d.__v224 = 1;
      d.setAttribute("dir", "auto");
      var first = d.firstChild;
      if (m.r === "u") {
        if (first && first.nodeType === 3) first.nodeValue = clean(first.nodeValue);
        if (m.img) { var pt = document.createElement("span"); pt.className = "jaPhotoTag"; pt.innerHTML = S.gal + "<span>Photo</span>"; d.insertBefore(pt, d.firstChild); }
        if (m.gimg || /^🎨/.test(m.t || "")) d.classList.add("jaImgAsk");
        return;
      }
      d.classList.add("jaA");
      if (m.gimg) {
        if (first && first.nodeType === 3) first.nodeValue = clean(first.nodeValue);
        d.classList.add("jaGen");
      } else if (!m.gvid && !m.err && first && first.nodeType === 3) {
        var box = document.createElement("div"); box.className = "jaMd"; box.setAttribute("dir", "auto");
        box.innerHTML = md(first.nodeValue);
        d.replaceChild(box, first);
        box.querySelectorAll("[data-u]").forEach(function (x) { x.onclick = function (e) { e.preventDefault(); var u = x.getAttribute("data-u"); if (bridge()) N.call("openUrl", u); else window.open(u, "_blank"); }; });
        if (twNext && i === a.length - 1 && !twStreamed) typewriter(box);
      } else if (m.err && first && first.nodeType === 3) {
        first.nodeValue = clean(first.nodeValue);
      }
      if (m.err) return;
      var txt = plain(m.gimg ? (m.cap || m.t) : m.t);
      var row = document.createElement("div"); row.className = "jaActs";
      var h = "";
      if (!m.gimg && !m.gvid) h += '<button type="button" data-a="copy" aria-label="Copy">' + S.copy + "</button>" + '<button type="button" data-a="spk" aria-label="Read aloud">' + S.spk + "</button>";
      if (i === lastA && i === a.length - 1 && !m.gimg && !m.gvid && i > 0 && a[i - 1].r === "u" && !a[i - 1].img) h += '<button type="button" data-a="regen" aria-label="Regenerate">' + S.regen + "</button>";
      if (!m.gimg && !m.gvid) h += '<button type="button" data-a="share" aria-label="Share">' + S.share + "</button>";
      if (window.jaReport) h += '<button type="button" data-a="rep" class="jaRepI" aria-label="Report this reply">' + S.flag + "</button>";
      row.innerHTML = h;
      row.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-a]"); if (!b) return; e.stopPropagation();
        var act = b.getAttribute("data-a");
        if (act === "copy") { copyText(txt); b.innerHTML = S.check; setTimeout(function () { b.innerHTML = S.copy; }, 1400); }
        else if (act === "spk") speak(txt);
        else if (act === "regen") regenerate();
        else if (act === "share") shareText(txt);
        else if (act === "rep") window.jaReport(m);
      });
      var old = d.querySelector(":scope > .jaRep"); if (old) old.remove();
      if (h) d.appendChild(row);
    });
  }
  function typewriter(box) {
    var full = box.innerHTML, txtLen = box.textContent.length; if (txtLen < 12) return;
    var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null), tn = [], n;
    while ((n = walker.nextNode())) { tn.push([n, n.nodeValue]); n.nodeValue = ""; }
    var total = txtLen, shown = 0, step = Math.max(2, Math.ceil(total / 70)), idx = 0;
    box.classList.add("jaTyping");
    var timer = setInterval(function () {
      if (!box.isConnected) { clearInterval(timer); return; }
      var budget = step;
      while (budget > 0 && idx < tn.length) {
        var node = tn[idx][0], full2 = tn[idx][1], cur = node.nodeValue.length, take = Math.min(budget, full2.length - cur);
        node.nodeValue = full2.slice(0, cur + take); budget -= take; shown += take;
        if (node.nodeValue.length >= full2.length) idx++;
      }
      try { var sc = document.scrollingElement; if (sc) sc.scrollTop = sc.scrollHeight; } catch (e) {}
      if (idx >= tn.length) { clearInterval(timer); box.classList.remove("jaTyping"); }
    }, 22);
  }

  /* ---------- wrap renderChat / aiSend ---------- */
  function wrap() {
    if (typeof renderChat !== "function" || renderChat.__v224) return;
    var orc = renderChat;
    var nrc = function () {
      twStreamed = !!document.querySelector("#chat .streaming");
      var r = orc.apply(this, arguments);
      try { decorate(); } catch (e) { try { console.log("[v224] decorate", e); } catch (x) {} }
      try { decorateImg(); } catch (e) { try { console.log("[v224] img", e); } catch (x) {} }
      return r;
    };
    nrc.__v224 = 1;
    renderChat = nrc; window.renderChat = nrc;
    if (typeof aiSend === "function" && !aiSend.__v224) {
      var oas = aiSend;
      var sending = false;
      var nas = async function (fromVoice, override) {
        if (imgBusy) { tst(L2("Tasveer ban rahi hai — thora intezar karein", "A picture is being made — please wait"), "warn"); return; }
        if (sending && !override) return;
        var raw = String(override || ($("aiInp") && $("aiInp").value) || "").trim();
        if (raw) lastTyped = { t: raw, at: Date.now() };
        if (hasImg()) {
          lastPhoto = { data: aiImage.data, mime: aiImage.mime, at: Date.now() };
          if (raw && EDIT_RE.test(raw)) {
            var ph = lastPhoto; if (!override) $("aiInp").value = ""; aiImage = null; try { renderAiImg(); } catch (e) {}
            return newGen(raw, null, { userText: raw, edit: true, photo: ph, photoMsg: true });
          }
        }
        sending = true; twNext = true;
        try { return await oas.apply(this, arguments); } finally { sending = false; twNext = false; syncSend(); }
      };
      nas.__v224 = 1; aiSend = nas; window.aiSend = nas;
    }
    if (typeof renderAiImg === "function" && !renderAiImg.__v224) {
      var nri = function () {
        var b = $("aiImgBox"); if (!b) return;
        if (typeof aiImage === "undefined" || !aiImage) { b.classList.add("hidden"); b.innerHTML = ""; syncSend(); return; }
        b.classList.remove("hidden");
        b.innerHTML = '<div class="jaChip"><img src="' + aiImage.url + '" alt=""><button type="button" id="aiImgX" aria-label="Remove photo">' + S.x + "</button></div>";
        $("aiImgX").onclick = function () { aiImage = null; nri(); };
        var ep = document.createElement("button"); ep.type = "button"; ep.className = "jaEditP"; ep.textContent = "Edit photo";
        ep.onclick = function () { var t = $("aiInp"); if (!t) return; if (!/^Edit this photo/i.test(t.value)) t.value = "Edit this photo: " + t.value; try { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } catch (e) {} syncSend(); };
        b.appendChild(ep);
        syncSend();
      };
      nri.__v224 = 1; renderAiImg = nri; window.renderAiImg = nri;
    }
  }

  /* ---------- composer ---------- */
  function hasImg() { try { return typeof aiImage !== "undefined" && !!aiImage; } catch (e) { return false; } }
  function syncSend() {
    var inp = $("aiInp"), box = document.querySelector("#s-ai .composer .box"); if (!inp || !box) return;
    box.classList.toggle("jaHasText", !!inp.value.trim() || hasImg());
    if (!inp.value) inp.style.height = "";
  }
  function autoGrow() { var t = $("aiInp"); if (!t) return; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 150) + "px"; }
  function ensureComposer() {
    var box = document.querySelector("#s-ai .composer .box"), inp = $("aiInp"); if (!box || !inp) return;
    if (!box.querySelector(".jaPlus")) {
      var pb = document.createElement("button"); pb.type = "button"; pb.className = "jaPlus"; pb.setAttribute("aria-label", "Add photos and tools"); pb.innerHTML = S.plus;
      pb.onclick = function (e) { e.stopPropagation(); openSheet(); };
      box.insertBefore(pb, box.firstChild);
      inp.addEventListener("input", function () { syncSend(); autoGrow(); });
      inp.addEventListener("focus", kbCheck); inp.addEventListener("blur", function () { setTimeout(kbCheck, 250); });
    }
    var s = $("aiSend"), m = $("aiMic");
    if (s && !s.__v224) { s.__v224 = 1; s.innerHTML = S.up; }
    if (m && !m.__v224) { m.__v224 = 1; m.innerHTML = S.mic; }
    var ph = inp.getAttribute("placeholder") || "";
    if (/paste text/i.test(ph)) inp.setAttribute("placeholder", "Ask anything");
    syncSend();
  }

  /* ---------- bottom sheet (+) ---------- */
  var sheet = null;
  function clickId(id) { var b = $(id); if (b) b.click(); }
  function buildSheet() {
    if (sheet) return sheet;
    sheet = document.createElement("div"); sheet.className = "jaSheet"; sheet.setAttribute("aria-hidden", "true");
    var item = function (k, ic, l, sub) { return '<button type="button" data-k="' + k + '"><span class="ic">' + ic + "</span><span class=\"tx\"><b>" + l + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</span></button>"; };
    sheet.innerHTML = '<div class="jaShade"></div><div class="jaPanel" role="dialog" aria-label="Add"><div class="jaGrab"></div>' +
      '<div class="jaGrid">' +
      '<button type="button" data-k="cam"><span class="ic">' + S.cam + "</span><b>Camera</b></button>" +
      '<button type="button" data-k="gal"><span class="ic">' + S.gal + "</span><b>Gallery</b></button>" +
      '<button type="button" data-k="img"><span class="ic">' + S.img + "</span><b>Create image</b></button>" +
      '<button type="button" data-k="vid"><span class="ic">' + S.vid + "</span><b>Picture video</b></button></div>" +
      '<div class="jaSecT">Tools — type or paste text first</div><div class="jaList">' +
      item("sum", S.sum, "Summarize", "Short bullet points") +
      item("ur", S.tr, "Translate to Urdu", "اردو") +
      item("ru", S.tr, "Translate to Roman Urdu", "") +
      item("en", S.tr, "Translate to English", "") +
      item("reply", S.rep, "Quick reply", "Polite reply to a message") + "</div></div>";
    document.body.appendChild(sheet);
    sheet.querySelector(".jaShade").onclick = closeSheet;
    sheet.querySelector(".jaPanel").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k]"); if (!b) return;
      var k = b.getAttribute("data-k"); closeSheet();
      if (k === "cam") clickId("aiCamBtn");
      else if (k === "gal") clickId("aiGalBtn");
      else if (k === "img") clickId("aiImgGen");
      else if (k === "vid") clickId("aiVidGen");
      else { var t = document.querySelector('[data-tt="' + k + '"]'); if (t) t.click(); }
    });
    return sheet;
  }
  function openSheet() { buildSheet(); closeMenu(); sheet.classList.add("open"); sheet.setAttribute("aria-hidden", "false"); try { $("aiInp").blur(); } catch (e) {} }
  function closeSheet() { if (!sheet) return; sheet.classList.remove("open"); sheet.setAttribute("aria-hidden", "true"); }

  /* ---------- header + menu ---------- */
  var menu = null;
  function btnLabel(id, fb) { var b = $(id); var t = b ? b.textContent : fb; return clean(t || fb).trim(); }
  function openMenu(anchor) {
    closeSheet();
    if (!menu) {
      menu = document.createElement("div"); menu.className = "jaMenu"; menu.setAttribute("role", "menu");
      document.body.appendChild(menu);
      menu.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-m]"); if (!b) return; e.stopPropagation();
        var k = b.getAttribute("data-m"); closeMenu();
        if (k === "about") { try { dialog("About AI chat", '<div class="note" style="color:var(--txt);line-height:1.6">' + esc(aboutText) + "</div>", [{ label: "OK", v: 1 }]); } catch (x) {} }
        else clickId(k);
      });
      document.addEventListener("click", function (e) { if (menu && menu.classList.contains("open") && !e.target.closest(".jaMenu") && !e.target.closest(".jaDots")) closeMenu(); });
    }
    menu.innerHTML = '<button type="button" data-m="spkBtn">' + esc(btnLabel("spkBtn", "Voice")) + "</button>" +
      '<button type="button" data-m="autoBtn">' + esc(btnLabel("autoBtn", "Auto-listen")) + "</button>" +
      '<button type="button" data-m="aiClear">Clear chat</button>' +
      '<button type="button" data-m="keyChg">Change key</button>' +
      '<button type="button" data-m="about">About AI chat</button>';
    var r = anchor.getBoundingClientRect();
    menu.style.top = Math.round(r.bottom + 6) + "px";
    var rtl = document.documentElement.getAttribute("dir") === "rtl";
    if (rtl) { menu.style.left = Math.round(r.left) + "px"; menu.style.right = "auto"; } else { menu.style.right = Math.round(window.innerWidth - r.right) + "px"; menu.style.left = "auto"; }
    menu.classList.add("open");
  }
  function closeMenu() { if (menu) menu.classList.remove("open"); }
  var aboutText = "The AI remembers this conversation (last messages) until you clear it. It can read photos you attach and text you share to Jilan from other apps — it cannot see your screen or other apps. Replies can be read aloud with the phone's voice.";
  function ensureHeader() {
    var h = document.querySelector("#s-ai .card.aiCard > h3"); if (!h) return;
    h.classList.add("jaHead224");
    var kids = h.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (n.nodeType === 3 && n.nodeValue.trim() && n.nodeValue.trim() !== "Jilan AI") n.nodeValue = "";
      if (n.nodeType === 1 && n.tagName === "SVG" ) n.style.display = "none";
      if (n.nodeType === 1 && /^(I|SPAN)$/.test(n.tagName) && n.classList.contains("hi")) n.style.display = "none";
    }
    if (!h.querySelector(".jaTitle")) {
      var t = document.createElement("span"); t.className = "jaTitle"; t.textContent = "Jilan AI";
      var mb = h.querySelector(".jaChMenuBtn"); if (mb && mb.nextSibling) h.insertBefore(t, mb.nextSibling); else h.appendChild(t);
    }
    if (!h.querySelector(".jaDots")) {
      var d = document.createElement("button"); d.type = "button"; d.className = "jaDots jaChIcon"; d.setAttribute("aria-label", "Chat settings"); d.innerHTML = S.dots;
      d.onclick = function (e) { e.stopPropagation(); if (menu && menu.classList.contains("open")) closeMenu(); else openMenu(d); };
      h.appendChild(d);
    } else { var dd = h.querySelector(".jaDots"); if (dd !== h.lastElementChild) h.appendChild(dd); }
    var nb = h.querySelector(".jaChNewBtn"); if (nb) { nb.classList.add("jaChIcon"); nb.title = "New chat"; }
  }

  /* ---------- image providers: 1) own Cloudflare worker (FLUX, no mark)  2) online service with the bottom strip cropped ---------- */
  var CF_IMG_URL = "https://jilan-img.jilanapps.workers.dev/"; // own Cloudflare worker: FLUX.2 klein 4B (fallback FLUX.1 schnell); POST = photo edit
  function b64of(blob) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onerror = rej; fr.onload = function () { res(String(fr.result).split(",")[1] || ""); }; fr.readAsDataURL(blob); }); }
  async function cfImage(prompt) {
    if (!CF_IMG_URL || !navigator.onLine) return null;
    for (var at = 0; at < 2; at++) {
      try {
        var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 60000);
        var r = await fetch(CF_IMG_URL + (CF_IMG_URL.indexOf("?") > -1 ? "&" : "?") + "prompt=" + encodeURIComponent(String(prompt).slice(0, 1500)) + "&w=1024&h=1024", { signal: ac.signal, cache: "no-store" });
        clearTimeout(tm);
        var ct = r.headers.get("content-type") || "";
        if (r.ok && /^image\//.test(ct)) { var bl = await r.blob(); var d = await b64of(bl); if (d) return { data: d, mime: ct.split(";")[0], model: "cf-flux" }; }
        if (r.status >= 400 && r.status < 500 && r.status !== 429) return null;
      } catch (e) {}
    }
    return null;
  }
  function dataToBlob(photo) {
    var raw = String(photo.data || ""), mime = photo.mime || "image/jpeg";
    var m = raw.match(/^data:([^;,]+)[^,]*,/); if (m) { mime = m[1]; raw = raw.slice(m[0].length); }
    var bin = atob(raw), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type: mime });
  }
  async function enEdit(userText) { // short English edit instruction (Urdu / Roman Urdu -> English) using the user's own key; else as typed
    var key = ""; try { key = localStorage.getItem(LS_KEY) || ""; } catch (e) {}
    if (!key || !navigator.onLine || !/[^\x00-\x7F]|\b(karo|kar do|kardo|laga|pehna|hata|badal|bana)\w*/i.test(userText)) return userText;
    try {
      var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 8000);
      var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(key), { method: "POST", signal: ac.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Rewrite this photo-edit request (may be Urdu or Roman Urdu) as one short English instruction, max 30 words. Reply with the instruction only.\nRequest: " + userText }] }], generationConfig: { temperature: 0.2 } }) });
      clearTimeout(tm);
      if (r.ok) { var j = await r.json(), t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ""; }).join("").trim(); if (t) return t.slice(0, 400); }
    } catch (e) {}
    return userText;
  }
  async function cfEdit(userText, photo) {
    if (!CF_IMG_URL || !navigator.onLine) return null;
    try {
      var ins = await enEdit(userText);
      var fd = new FormData();
      fd.append("prompt", "Edit image 0: " + ins + ". Keep the same person, same face, same pose and same scene; change only what is asked. Photorealistic.");
      fd.append("image", dataToBlob(photo), "photo.jpg");
      var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 70000);
      var r = await fetch(CF_IMG_URL, { method: "POST", body: fd, signal: ac.signal, cache: "no-store" });
      clearTimeout(tm);
      var ct = r.headers.get("content-type") || "";
      if (r.ok && /^image\//.test(ct)) { var d = await b64of(await r.blob()); if (d) return { data: d, mime: ct.split(";")[0], model: "cf-klein-edit" }; }
    } catch (e) {}
    return null;
  }
  window.jaCfEdit = cfEdit;
  function wrapFree() {
    if (!window.jaFreeImage || window.jaFreeImage.__v224) return;
    var orig = window.jaFreeImage;
    var w = async function (prompt, seed, onWait) { var r = await cfImage(prompt); if (r) return r; return orig.apply(this, arguments); };
    w.__v224 = 1; window.jaFreeImage = w;
  }

  /* ---------- image creation: one prompt bubble, one in-place status card, brand-safe prompt ---------- */
  var imgBusy = null, lastTyped = { t: "", at: 0 }, lastPhoto = null, simPhoto = null;
  var SORRY = { en: "Sorry, I can't edit this photo.", ur: "معذرت، میں یہ تصویر ایڈٹ نہیں کر سکتا۔", ru: "Maazrat, main ye photo edit nahi kar sakta." };
  var EDIT_RE = /\b(edit|change|remove|erase|add|replace|put|wear|make (it|me|him|her|this)|turn (it|me|this)|convert|background|colou?r|cartoon|anime|pehna\w*|laga\w*|hata\w*|badal\w*|badl\w*|rang|ainak|chashma|saaf|blur)\b|ایڈٹ|بدل|ہٹا|لگا|پہنا|رنگ/i;
  function lg(text) { try { return window.jaLangFor ? jaLangFor(text) : "en"; } catch (e) { return "en"; } }
  function itx(k, l) {
    var X = { creating: { en: "Creating image…", ru: "Tasveer ban rahi hai…", ur: "تصویر بن رہی ہے…" }, again: { en: "Try again", ru: "Dobara try karein", ur: "دوبارہ کوشش کریں" } };
    if (X[k]) return X[k][l] || X[k].en;
    try { return jaImgTx(k, l); } catch (e) { return k; }
  }
  var LOGO_RE = /\b(logo|logu|lgo|emblem|icon)\b|لوگو|لوگو/i;
  var FILLER = /\b(ka|ki|ke|kay|ko|keliye|kelye|liye|lye|bana|banao|banado|bnado|banaa|banay|bana\s*do|do|dein|kar|karo|krdo|kardo|plz|please|make|create|draw|generate|design|a|an|the|for|me|mujhe|aik|ek|ik|tasveer|tasvir|picture|image|logo|logu)\b/gi;
  function brandOf(t) {
    var q = String(t || "").match(/["“']([^"”']{2,60})["”']/); if (q) return q[1].trim();
    var b = String(t || "").replace(/[🎨!?.,:;]/g, " ").replace(FILLER, " ").replace(/\s+/g, " ").trim();
    return b.split(" ").map(function (w) { return /^[a-z]/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w; }).join(" ").slice(0, 60);
  }
  function logoStyle(brand) { return "flat vector logo" + (brand ? ' for "' + brand + '", with the brand name text "' + brand + '"' : "") + ", clean minimal modern design, centered, white background, sharp edges, professional brand identity"; }
  async function enPrompt(userText, given, photo) {
    var isLogo = LOGO_RE.test(userText) || LOGO_RE.test(given || ""), brand = isLogo ? brandOf(userText) : "";
    var key = ""; try { key = localStorage.getItem(LS_KEY) || ""; } catch (e) {}
    if (key && navigator.onLine) {
      try {
        var ask = "Rewrite this picture request (it may be Urdu or Roman Urdu) as ONE English image-generation prompt, max 55 words, family-safe. Use the user's FULL request — do not drop any word that is a name. Keep brand names and names EXACTLY as written (for example \"Jilan Apps Official\") and put any text that must appear in the picture in double quotes." +
          (isLogo ? " This is a LOGO request: write a flat vector logo prompt — clean, minimal, centered, white background, include the brand name text exactly." : "") +
          " Reply with JSON {\"prompt\":\"...\"} only.\nRequest: " + userText;
        var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 9000);
        var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(key), { method: "POST", signal: ac.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: photo ? [{ text: ask + "\nThe attached photo is the user's photo: describe its person/scene in detail WITH the requested change, so a similar new picture can be made." }, { inline_data: { mime_type: photo.mime || "image/jpeg", data: String(photo.data || "").replace(/^data:[^,]*,/, "") } }] : [{ text: ask }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.5 } }) });
        clearTimeout(tm);
        if (r.ok) {
          var j = await r.json(), t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ""; }).join("");
          var p = String((JSON.parse(t.replace(/^```(?:json)?|```$/g, "").trim()) || {}).prompt || "").trim();
          if (p) { if (isLogo && !/logo/i.test(p)) p = logoStyle(brand) + ". " + p; if (brand && p.indexOf(brand) < 0) p += ' Brand name text: "' + brand + '".'; return p; }
        }
      } catch (e) {}
    }
    if (isLogo) return logoStyle(brand);
    return given && given !== userText ? given : String(userText).replace(/^🎨\s*/, "");
  }
  /* Gemini image models: real photo edit + first choice for new pictures when the user's key has billing ON */
  var GOK = "ja_gimg_ok";
  function gOk() { try { return !!localStorage.getItem(GOK); } catch (e) { return false; } }
  function gMark(ok) { try { if (ok) { localStorage.setItem(GOK, String(Date.now())); localStorage.removeItem("ja_img_freeonly"); } else { localStorage.removeItem(GOK); if (window.jaImgFreeMark) jaImgFreeMark(); } } catch (e) {} }
  function gModels() { var a = (window.jaNb3Skip && jaNb3Skip()) ? [] : ["gemini-nano-banana-3"]; a.push("gemini-2.5-flash-image"); try { (V201.img || []).forEach(function (m) { if (a.indexOf(m) < 0 && m !== "gemini-nano-banana-3") a.push(m); }); } catch (e) {} return a; }
  async function gCall(parts) { // -> {img} | {quota:true} | {}
    var key = ""; try { key = localStorage.getItem(LS_KEY) || ""; } catch (e) {}
    if (!key || !navigator.onLine) return {};
    var quota = false, ms = gModels();
    for (var i = 0; i < ms.length; i++) {
      try {
        var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 90000);
        var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + ms[i] + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", signal: ac.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: parts }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }) });
        clearTimeout(tm);
        var j = null; try { j = await r.json(); } catch (e) {}
        if (r.ok) { var ps = (((j && j.candidates || [])[0] || {}).content || {}).parts || []; for (var k = 0; k < ps.length; k++) { var d = ps[k].inlineData || ps[k].inline_data; if (d && d.data) { if (ms[i] === "gemini-nano-banana-3" && window.jaNb3Mark) jaNb3Mark(true); return { img: { data: d.data, mime: d.mimeType || d.mime_type || "image/png", model: ms[i] } }; } } continue; }
        if (ms[i] === "gemini-nano-banana-3") { if (window.jaNb3Fail) jaNb3Fail(r.status, j); continue; }
        var msg = (j && j.error && j.error.message) || "";
        if (r.status === 429 || r.status === 403 || /quota|limit: ?0|billing|free tier|RESOURCE_EXHAUSTED|not available in your|FAILED_PRECONDITION/i.test(msg)) quota = true;
      } catch (e) {}
    }
    return quota ? { quota: true } : {};
  }
  async function geminiEdit(instruction, photo) {
    var raw = String(photo.data || ""); if (raw.indexOf(",") > -1 && /^data:/.test(raw)) raw = raw.split(",")[1];
    var r = await gCall([{ text: "Edit this photo: " + instruction + ". Keep the same person, face and scene; change only what is asked. Return the edited image." }, { inline_data: { mime_type: photo.mime || "image/jpeg", data: raw } }]);
    if (r.img) gMark(true); else if (r.quota) gMark(false);
    return r;
  }
  async function geminiImage(prompt) {
    var key = ""; try { key = localStorage.getItem(LS_KEY) || ""; } catch (e) {}
    if (!key || typeof V201 === "undefined") return null;
    if (!gOk() && window.jaImgFreeOnly && jaImgFreeOnly()) return null;
    var r = await gCall([{ text: "Create an image: " + prompt }]);
    if (r.img) { gMark(true); return r.img; }
    if (r.quota) gMark(false);
    return null;
  }
  function pendStatus(t) { if (!imgBusy) return; imgBusy.status = t; var el = document.querySelector("#chat .jaPend .jaPendT"); if (el) el.textContent = t; }
  /* status text: only "Please wait…", "Creating image… Ns" (live countdown) or "Almost done…" */
  var cdTimer = null;
  function cdTick() {
    if (!imgBusy) { clearInterval(cdTimer); cdTimer = null; return; }
    var n = Math.ceil((imgBusy.until - Date.now()) / 1000);
    pendStatus(n > 0 ? "Creating image… " + n + "s" : "Almost done…");
  }
  function cdStart(sec) { if (!imgBusy) return; imgBusy.until = Date.now() + sec * 1000; cdTick(); if (!cdTimer) cdTimer = setInterval(cdTick, 1000); }
  function cdStop() { if (cdTimer) { clearInterval(cdTimer); cdTimer = null; } }
  function drawPend() {
    var c = $("chat"); if (!c) return; var old = c.querySelector(":scope > .jaPend");
    if (!imgBusy) { if (old) old.remove(); return; }
    if (!old) { old = document.createElement("div"); old.className = "jaPend"; old.innerHTML = '<div class="jaShim"></div><div class="jaPendT"></div>'; }
    c.appendChild(old); old.querySelector(".jaPendT").textContent = imgBusy.status || "";
    var e = c.querySelector(":scope > .empty"); if (e) e.remove();
  }
  function dropMaking(l) {
    var ch = getChat(), changed = false, mk = ["🎨 " + itx("making", l), "🎨 " + itx("editMaking", l)];
    for (var i = ch.length - 1; i >= 0 && i >= ch.length - 3; i--) if (ch[i].r === "a" && mk.indexOf(ch[i].t) > -1) { ch.splice(i, 1); changed = true; break; }
    if (changed) saveChat(ch);
  }
  var oldGen = null;
  async function newGen(prompt, out, ctx) {
    prompt = String(prompt || "").trim(); ctx = ctx || {};
    if (!prompt) return oldGen ? oldGen(prompt, out) : undefined;
    if (imgBusy) { tst(L2("Pehli tasveer ban rahi hai — thora intezar karein", "A picture is already being made — please wait"), "warn"); return; }
    var userText = ctx.userText || prompt;
    if (!ctx.userText && lastTyped.t && Date.now() - lastTyped.at < 6000) userText = lastTyped.t;
    userText = String(userText).replace(/^🎨\s*/, "");
    var l = lg(userText), edit = !!ctx.edit;
    window.jaImgAwait = 0;
    if (!navigator.onLine) { tst("No internet — image creation needs a connection", "warn"); return; }
    try { go("s-ai"); } catch (e) {}
    var photo = ctx.noEdit ? null : (ctx.photo || (edit && lastPhoto && Date.now() - lastPhoto.at < 180000 ? lastPhoto : null));
    if (ctx.photoMsg) { var chp = getChat(); chp.push({ r: "u", t: userText, img: true }); saveChat(chp); try { histPush("u", userText); } catch (e) {} }
    else if (!ctx.fromAction && !ctx.retry) { var ch = getChat(); ch.push({ r: "u", t: "🎨 " + userText }); saveChat(ch); try { histPush("u", "🎨 " + userText); } catch (e) {} }
    imgBusy = { status: "Please wait…" };
    document.body.classList.add("jaImgBusy");
    try { if (window.jaScreenHold) jaScreenHold(true, false); } catch (e) {}
    try { renderChat(); } catch (e) {}
    syncSend();
    var res = null, enP = prompt, edited = false, needBill = false;
    if (photo) {
      cdStart(25);
      var tryG = gOk() || !(window.jaImgFreeOnly && jaImgFreeOnly());
      if (tryG) { try { var er = await geminiEdit(userText, photo); if (er.img) { res = er.img; edited = true; enP = ""; } } catch (e) {} }
      if (!edited) { try { var ce = await cfEdit(userText, photo); if (ce) { res = ce; edited = true; enP = ""; } } catch (e) {} }
    }
    if (photo && !edited) {
      cdStop(); try { if (window.jaScreenHold) jaScreenHold(false); } catch (e) {}
      imgBusy = null; document.body.classList.remove("jaImgBusy");
      if (ctx.fromAction) dropMaking(l);
      var cb = getChat(), bm = SORRY[l] || SORRY.en;
      cb.push({ r: "a", t: bm }); saveChat(cb);
      try { renderChat(); } catch (e) {}
      try { if (out) out(esc(bm)); } catch (e) {}
      syncSend(); return;
    }
    try {
      if (!edited) enP = await enPrompt(userText, prompt, ctx.simPhoto || null);
      cdStart(20);
      if (!res) res = await geminiImage(enP);
      if (!res && window.jaFreeImage) res = await jaFreeImage(enP, Math.floor(Math.random() * 1e6), function (s) { cdStart((+s || 0) + 15); });
    } catch (e) { res = null; }
    finally { try { if (window.jaScreenHold) jaScreenHold(false); } catch (e) {} }
    cdStop(); imgBusy = null; document.body.classList.remove("jaImgBusy");
    if (ctx.fromAction) dropMaking(l);
    var c2 = getChat(), m;
    if (res) {
      if (window.jaMark) res = await jaMark(res);
      var id = uid(); genImgs[id] = res;
      m = edited ? "" : itx(edit ? "editDone" : "ready", l);
      c2.push({ r: "a", t: m, cap: enP || undefined, gimg: id, edit: (edit && !edited) || undefined }); saveChat(c2);
      try { histPush("a", "🎨 image: " + enP); } catch (e) {}
    } else {
      m = itx("fail", l);
      c2.push({ r: "a", t: "⚠️ " + m, err: true, imgRetry: userText, imgEdit: edit || undefined }); saveChat(c2);
    }
    try { renderChat(); } catch (e) {}
    try { if (out && m) out((res ? "🎨 " : "") + esc(m)); } catch (e) {}
    try { if (m && typeof nspeak === "function") nspeak(m); } catch (e) {}
    try { if (typeof hfArmFinish === "function") hfArmFinish(); } catch (e) {}
    syncSend();
  }
  function L2(ru, en) { try { return L(ru, en); } catch (e) { return en; } }
  function imgRetry(m) {
    var ch = getChat(); var i = ch.lastIndexOf(m); if (i < 0) for (i = ch.length - 1; i >= 0; i--) if (ch[i].imgRetry === m.imgRetry && ch[i].err) break;
    if (i >= 0) { ch.splice(i, 1); saveChat(ch); }
    newGen(m.imgRetry, null, { userText: m.imgRetry, retry: true, edit: !!m.imgEdit });
  }
  function wrapImg() {
    if (typeof imgGenerate !== "function" || imgGenerate.__v224) return;
    oldGen = imgGenerate;
    newGen.__v224 = 1; imgGenerate = newGen; window.imgGenerate = newGen;
  }
  function decorateImg() {
    var c = $("chat"); if (!c) return;
    drawPend();
    var a = getChat(), nodes = c.querySelectorAll(":scope > .msg"); if (nodes.length !== a.length) return;
    a.forEach(function (m, i) {
      var d = nodes[i];
      if (m.imgRetry && m.err && i === a.length - 1 && !d.querySelector(".jaAgain")) {
        var b = document.createElement("button"); b.type = "button"; b.className = "jaAgain"; b.textContent = itx("again", lg(m.imgRetry));
        b.onclick = function (e) { e.stopPropagation(); imgRetry(m); };
        d.appendChild(b);
      }
      if (m.gimg && d.classList.contains("jaGen")) {
        var cap = d.querySelector(".jaCap"); if (cap) cap.classList.add("jaCapS");
      }
    });
  }

  /* ---------- screen state ---------- */
  var maxH = window.innerHeight;
  function kbCheck() {
    var ae = document.activeElement, typing = ae && (ae.tagName === "TEXTAREA" || (ae.tagName === "INPUT" && /text|search|email|url|number|^$/.test(ae.type || "")));
    var h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    if (!typing) maxH = Math.max(maxH, window.innerHeight);
    document.body.classList.toggle("jaKb", !!typing && h < maxH * 0.78);
  }
  function onAi() { var s = $("s-ai"); document.body.classList.toggle("jaOnAi", !!(s && s.classList.contains("on"))); }

  function ver() { var vl = $("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; }
  var cleaned = false;
  function cleanOld() {
    if (cleaned || typeof getChat !== "function") return; cleaned = true;
    try { var ch = getChat(), ch2 = false; ch.forEach(function (m) { if (m.r === "a" && /free (image |picture )?service|فری سروس|फ्री सर्विस|الخدمة المجانية/i.test(m.t || "")) { m.t = "⚠️ " + itx("fail", lg(m.t)); m.err = true; ch2 = true; } }); if (ch2) saveChat(ch); } catch (e) {}
  }
  function run() { wrap(); wrapFree(); wrapImg(); cleanOld(); ensureHeader(); ensureComposer(); onAi(); ver(); try { decorate(); } catch (e) {} }
  function boot() {
    run();
    try { renderChat(); } catch (e) {}
    var pend = null;
    try { new MutationObserver(function () { if (pend) return; pend = setTimeout(function () { pend = null; run(); }, 50); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] }); } catch (e) {}
    [400, 1500, 4000].forEach(function (t) { setTimeout(run, t); });
    window.addEventListener("resize", kbCheck);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", kbCheck);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeSheet(); closeMenu(); } });
    window.addEventListener("popstate", function () { closeSheet(); closeMenu(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
