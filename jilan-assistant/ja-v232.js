/* ja-v232.js — 2026-12-07 (web 2.3.2)
   Fixes from a tester video/screenshots:
   1) Follow-up photo edits ("is ko park me bitha do") use the SAME photo / last edited picture — never a new text-to-image of another person.
      Wider edit words ("khoobsurat bana do"). An "edit" that comes back almost identical counts as failed -> one honest sorry line.
   2) "Ye kiski hai" after a picture = about the picture, not the maker line.
   3) "Is par song laga do" -> honest line, never opens YouTube.
   4) "Mera naam kisne bataya / mera naam kya hai" answered locally.
   5) "On karo" with no object -> asks back locally.
   6) Busy Google AI -> one automatic retry after ~3 s; voice orb never stuck on "Speaking…" after an error.
   7) Late replies attach to their own question; a stale reply never shows under a newer one. */
(function () {
  "use strict";
  var WEBV = "2.3.2";
  window.JA_WEBV = WEBV;
  function verLine() { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} }
  [500, 2000, 5000].forEach(function (t) { setTimeout(verLine, t); });

  function lang(t) {
    try { setReplyFor(t); } catch (e) {}
    var c = ""; try { c = curReply; } catch (e) {}
    if (/[\u0600-\u06FF]/.test(t)) return "ur";
    if (c === "en" || c === "ru" || c === "ur") return c;
    return "ru";
  }
  function P(l, en, ru, ur) { return l === "ur" ? ur : l === "en" ? en : ru; }
  function chat() { try { return getChat(); } catch (e) { return []; } }
  function localReply(text, ans) {
    var ch = chat(); ch.push({ r: "u", t: text }); ch.push({ r: "a", t: ans }); saveChat(ch);
    try { histPush("u", text); histPush("a", ans); } catch (e) {}
    return { text: ans, speak: ans.replace(/https?:\/\/\S+/g, "").replace(/[*#_`>]/g, "").trim() };
  }

  /* ---------- photo context ---------- */
  var photoCtx = null; // last photo the user attached {data,mime,at}
  function attached() { try { return !!aiImage; } catch (e) { return false; } }
  function recentImage() { // newest picture in the last few messages: {img, edited, generated} or null
    var ch = chat();
    for (var i = ch.length - 1, n = 0; i >= 0 && n < 8; i--, n++) {
      var m = ch[i];
      if (m.r === "a" && m.gimg) { var g = null; try { g = genImgs[m.gimg]; } catch (e) {} if (g && g.data) return { img: { data: g.data, mime: g.mime || "image/png" }, edited: !m.t, generated: !!m.t }; }
      if (m.r === "u" && m.img && photoCtx && Date.now() - photoCtx.at < 900000) return { img: photoCtx, edited: false, user: true };
    }
    return null;
  }
  var CMD = /\b(remind\w*|alarm|timer|torch|wifi|bluetooth|note|task|call|whatsapp|youtube|sms|message|namaz|weather|volume)\b|یاد|الارم|ٹارچ|کال|واٹس/i;
  function lastIsImage() { var ch = chat(); for (var i = ch.length - 1, n = 0; i >= 0 && n < 3; i--, n++) { var m = ch[i]; if (m.gimg || m.img) return true; if (m.r === "a" && /edit nahi kar sakta|can't edit|ایڈٹ نہیں/i.test(m.t || "")) return true; } return false; }
  function anyImageContext() { var ch = chat(); for (var i = ch.length - 1, n = 0; i >= 0 && n < 10; i--, n++) if (ch[i].gimg || ch[i].img) return true; return false; }

  var REF = /\b(as|is|isko|asko|iss|isy|isay|ise|isey|ese|ye|yeh|ya|this|it|him|her|us|usko|isme|ispe|ispar|isey)\b|اس|اسے|یہ|ان\s*کو/i;
  var VERB = /\b(bana\w*|bna\w*|kar\s*do|kardo|krdo|kr\s*do|bitha\w*|bittha\w*|baitha\w*|betha\w*|bitah\w*|khara\w*|khada\w*|laga\w*|daal\w*|dal\s*do|rakh\w*|hata\w*|badal\w*|badl\w*|pehna\w*|khoobsurat|khubsurat|khobsurat|khoobsoorat|kobsorat|kobsurat|kubsurat|sundar|beautiful|beautify|make|put|place|add|change|edit|remove|turn|cartoon|anime|smile)\b|بنا|بٹھا|بیٹھا|کھڑا|لگا|ڈال|رکھ|ہٹا|بدل|پہنا|خوبصورت|ایڈٹ|کر\s*دو/i;
  var QUES = /[?؟]|\b(kya|kia|kiski|kiska|kis|kaun|kon|kab|kahan|kyun|kyon|kaise|kese|what|who|whose|why|how|where)\b|کیا|کس|کون|کیوں|کیسے|کہاں/i;
  var SONG = /\b(song|songs|gana|gaana|ganay|gane|music|muzik|naat|audio|tune|beat)\b|گانا|گانے|میوزک|موسیقی|نعت|سانگ/i;
  var SONGV = /\b(laga\w*|lag\s*a|add|daal\w*|dal\s*do|put|chala\w*|bajao|baja\s*do)\b|لگا|ڈال|چلا|بجا/i;
  var WHOSE = /\b(kiski|kis\s*ki|kiska|kis\s*ka|kiske|whose)\b|\bwho\s+is\s+(this|it)\b|\b(ye|yeh|ya|is|this)\b[^\n]{0,15}\b(kaun|kon)\b|یہ[^\n]{0,12}(کس|کون)|کس\s*کی|کس\s*کا/i;
  var MAKER_WORD = /\b(banaya|bnaya|banai|banayi|bani|develop|made|created|built|owner|malik|app|apps|ap\s*ka)\b|بنایا|بنائی|ایپ|مالک/i;
  var MYNAME = /\b(mera|meri|mere|my)\s+(naam|nam|name)\b|میرا\s*نام/i;
  var MYNAMEQ = /\b(kisne|kis\s*ne|kaise|kese|kaisay|kya|kia|kahan|pata|bataya|btaya|what|how|who|know|yaad)\b|[?؟]|کس|کیسے|کیا|پتا|پتہ|بتایا|کہاں|معلوم/i;
  var INC_RU = /^\s*(zara\s+)?(on|off|aan|of|band|bandh|chalu|chaloo|start|stop|khol\w*|open|turn\s+on|turn\s+off|switch\s+on|switch\s+off)\s*(karo|kar\s*do|kardo|krdo|kro|kar|kariye|karein|karen|kr|do)?\s*(zara|jaldi|please|plz|na|do)?\s*[.!?؟]*\s*$/i;
  var INC_UR = /^\s*(ذرا\s*)?(ان|آن|اون|آف|بند|چالو|کھولو|کھول|اوپن)\s*(کرو|کر\s*دو|کریں|کر|دو)?\s*(ذرا|جلدی|پلیز|نا)?\s*[.!?؟۔]*\s*$/;

  function isEditReq(t, hasPhotoNow) {
    if (!t || t.length > 200 || SONG.test(t) || QUES.test(t) && !/\b(bana|kar)\s*do\b|بنا\s*دو|کر\s*دو/i.test(t)) return false;
    if (!VERB.test(t)) return false;
    return hasPhotoNow || REF.test(t);
  }

  function songAnswer(l) {
    return P(l, "Sorry, I can't add a song to this picture. Save it to your gallery and add music in any video editing app.",
      "Maazrat, main is tasveer par gaana nahi laga sakta. Tasveer gallery me save kar ke kisi video editing app me gaana laga sakte hain.",
      "معذرت، میں اس تصویر پر گانا نہیں لگا سکتا۔ تصویر گیلری میں محفوظ کر کے کسی ویڈیو ایڈیٹنگ ایپ میں گانا لگا سکتے ہیں۔");
  }
  function whoseAnswer(l, ri) {
    if (ri && ri.edited) return P(l, "This is an edited version of the photo you sent.", "Ye aap ki bheji hui photo ka edit kiya hua version hai.", "یہ آپ کی بھیجی ہوئی تصویر کا ایڈٹ کیا ہوا ورژن ہے۔");
    if (ri && ri.user) return P(l, "This is the photo you sent. I don't know who is in it.", "Ye aap ki bheji hui photo hai. Main nahi jaanta is me kaun hai.", "یہ آپ کی بھیجی ہوئی تصویر ہے۔ میں نہیں جانتا اس میں کون ہے۔");
    return P(l, "This picture was made by Jilan Assistant from your request. It is not a real photo of anyone.", "Ye tasveer Jilan Assistant ne aap ki request par banayi hai. Ye kisi ki asli photo nahi hai.", "یہ تصویر جیلان اسسٹنٹ نے آپ کی درخواست پر بنائی ہے۔ یہ کسی کی اصلی تصویر نہیں ہے۔");
  }
  function nameAnswer(l) {
    var nm = ""; try { nm = userName(); } catch (e) {}
    if (!nm) return P(l, "You haven't added your name yet. You can add it in Settings.", "Aap ne abhi tak apna naam nahi likha. Settings me likh sakte hain.", "آپ نے ابھی تک اپنا نام نہیں لکھا۔ سیٹنگز میں لکھ سکتے ہیں۔");
    var g = null; try { g = JSON.parse(localStorage.getItem("ja_gprof") || "null"); } catch (e) {}
    if (g && g.name && String(g.name).trim().toLowerCase() === nm.toLowerCase())
      return P(l, "Your name " + nm + " came from your Google account. You can change it in Settings.", "Aap ka naam " + nm + " aap ke Google account se liya gaya tha. Settings me badal sakte hain.", "آپ کا نام " + nm + " آپ کے گوگل اکاؤنٹ سے لیا گیا تھا۔ سیٹنگز میں بدل سکتے ہیں۔");
    return P(l, "You typed your name " + nm + " when you started the app. You can change it in Settings.", "Aap ne app shuru karte waqt apna naam " + nm + " likha tha. Settings me badal sakte hain.", "آپ نے ایپ شروع کرتے وقت اپنا نام " + nm + " لکھا تھا۔ سیٹنگز میں بدل سکتے ہیں۔");
  }
  function incAnswer(t, l) {
    var off = /\b(off|of|band|bandh|stop|turn\s+off|switch\s+off)\b|آف|بند/i.test(t), open = /\b(khol\w*|open)\b|کھول|اوپن/i.test(t);
    if (open) return P(l, "Which app should I open? Say its name, like \"open YouTube\".", "Kaunsi app kholun? Naam ke saath bolein, jaise \"YouTube kholo\".", "کون سی ایپ کھولوں؟ نام کے ساتھ بولیں، جیسے \"یوٹیوب کھولو\"۔");
    if (off) return P(l, "What should I turn off? Torch, WiFi, Bluetooth or an alarm? Say it with the name.", "Kya band karun? Torch, WiFi, Bluetooth ya alarm? Naam ke saath bolein.", "کیا بند کروں؟ ٹارچ، وائی فائی، بلوٹوتھ یا الارم؟ نام کے ساتھ بولیں۔");
    return P(l, "What should I turn on? Torch, WiFi, Bluetooth? Say it with the name, like \"torch on\".", "Kya on karun? Torch, WiFi, Bluetooth? Naam ke saath bolein, jaise \"torch on karo\".", "کیا آن کروں؟ ٹارچ، وائی فائی، بلوٹوتھ؟ نام کے ساتھ بولیں، جیسے \"ٹارچ آن کرو\"۔");
  }
  /** local answer for text (no photo attached) or null */
  function localAnswer(t) {
    t = String(t || "").trim(); if (!t || t.length > 140) return null;
    var l = lang(t);
    if (INC_RU.test(t) || INC_UR.test(t)) return incAnswer(t, l);
    if (MYNAME.test(t) && MYNAMEQ.test(t) && !/\b(mera|my)\s+(naam|name)\s+\S+\s+(hai|he|h|is)\s*$/i.test(t)) return nameAnswer(l);
    var ctx = anyImageContext();
    if (ctx && SONG.test(t) && SONGV.test(t)) return songAnswer(l);
    if (ctx && WHOSE.test(t) && !MAKER_WORD.test(t)) return whoseAnswer(l, recentImage());
    return null;
  }
  window.jaLocalAnswer232 = localAnswer;

  /* ---------- 7 + 6: request ids, busy retry, stale replies ---------- */
  var seq = 0;
  function isBusy(m) { return /masroof|busy|overload|high demand/i.test(String(m || "")); }
  function reorder(text, ans) {
    var ch = chat(), ai = -1, ui = -1, i;
    for (i = ch.length - 1; i >= 0; i--) if (ch[i].r === "a" && ch[i].t === ans) { ai = i; break; }
    if (ai < 0) return;
    for (i = ai - 1; i >= 0; i--) if (ch[i].r === "u" && ch[i].t === text) { ui = i; break; }
    if (ui < 0 || ai === ui + 1) return;
    var m = ch.splice(ai, 1)[0]; ch.splice(ui + 1, 0, m); saveChat(ch);
  }
  function dropErrPair(text) {
    var ch = chat();
    if (ch.length && ch[ch.length - 1].err) ch.pop();
    if (ch.length && ch[ch.length - 1].r === "u" && ch[ch.length - 1].t === text) ch.pop();
    saveChat(ch);
  }
  var prevAsk = aiAsk;
  var nAsk = async function (text, img) {
    var my = ++seq;
    if (!img) { var la = localAnswer(text); if (la) return localReply(text, la); }
    var r = await prevAsk.apply(this, arguments);
    if (r && r.err && r.retry && isBusy(r.text) && my === seq) {
      dropErrPair(text);
      await new Promise(function (res) { setTimeout(res, 3000); });
      if (my === seq) r = await prevAsk.apply(this, arguments);
    }
    if (my !== seq && r) { try { reorder(text, r.text); } catch (e) {} return { text: r.text, speak: "", err: true, stale: true }; }
    return r;
  };
  aiAsk = nAsk; window.aiAsk = nAsk;

  /* ---------- 1–4: AI chat send ---------- */
  function sorryLine(l) { return P(l, "Sorry, I can't edit this photo.", "Maazrat, main ye photo edit nahi kar sakta.", "معذرت، میں یہ تصویر ایڈٹ نہیں کر سکتا۔"); }
  function loadImg(d, mime) {
    return new Promise(function (res) {
      var s = String(d || ""); if (!/^data:/.test(s)) s = "data:" + (mime || "image/png") + ";base64," + s;
      var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = s;
    });
  }
  async function nearSame(a, b) { // mean abs diff on 32x32 greyscale (0..255)
    try {
      var x = await loadImg(a.data, a.mime), y = await loadImg(b.data, b.mime); if (!x || !y) return false;
      function px(im) { var c = document.createElement("canvas"); c.width = c.height = 32; var g = c.getContext("2d"); g.drawImage(im, 0, 0, 32, 32); var d = g.getImageData(0, 0, 32, 32).data, o = []; for (var i = 0; i < d.length; i += 4) o.push((d[i] + d[i + 1] + d[i + 2]) / 3); return o; }
      var p = px(x), q = px(y), s = 0; for (var i = 0; i < p.length; i++) s += Math.abs(p[i] - q[i]);
      return s / p.length < 6;
    } catch (e) { return false; }
  }
  var editing = false;
  async function editRoute(raw, photo, fromAttach) {
    var l = lang(raw); editing = true;
    try {
      var inp = $("aiInp"); if (inp) inp.value = "";
      if (fromAttach) { try { aiImage = null; renderAiImg(); } catch (e) {} }
      var before = chat().length;
      await imgGenerate(raw, null, { userText: raw, edit: true, photo: photo, photoMsg: !!fromAttach });
      var ch = chat(), last = ch[ch.length - 1];
      if (ch.length > before && last && last.r === "a" && last.gimg && !last.t) {
        var g = null; try { g = genImgs[last.gimg]; } catch (e) {}
        if (g && await nearSame(g, photo)) { ch[ch.length - 1] = { r: "a", t: sorryLine(l) }; saveChat(ch); try { renderChat(); } catch (e) {} }
      }
    } finally { editing = false; }
  }
  var prevSend = aiSend;
  var nSend = async function (fromVoice, override) {
    var raw = String(override || ($("aiInp") && $("aiInp").value) || "").trim();
    var hasNow = attached();
    if (hasNow) { try { photoCtx = { data: aiImage.data, mime: aiImage.mime || "image/jpeg", at: Date.now() }; } catch (e) {} }
    if (raw && !editing) {
      if (hasNow && SONG.test(raw) && SONGV.test(raw)) { try { aiImage = null; renderAiImg(); } catch (e) {} var la0 = songAnswer(lang(raw)); localReply(raw, la0); if ($("aiInp")) $("aiInp").value = ""; renderChat(); return; }
      if (hasNow && isEditReq(raw, true)) return editRoute(raw, photoCtx, true);
      if (!hasNow && isEditReq(raw, false) && !CMD.test(raw) && lastIsImage()) { var ri = recentImage(); if (ri) return editRoute(raw, ri.img, false); }
    }
    return prevSend.apply(this, arguments);
  };
  aiSend = nSend; window.aiSend = nSend;

  /* model side: an image ACTION right after a photo becomes a real edit of that photo, never a stranger */
  try {
    var prevAct = jaDoAction;
    jaDoAction = function (js) {
      var a = null; try { a = JSON.parse(js); } catch (e) {}
      if (a && String(a.action || "").toLowerCase() === "image" && !editing) {
        var ch = chat(), u = null; for (var i = ch.length - 1; i >= 0; i--) if (ch[i].r === "u") { u = ch[i]; break; }
        var ri = recentImage();
        if (u && ri && lastIsImage() && (u.img || REF.test(u.t || ""))) {
          var t = String(u.t || "");
          setTimeout(function () { imgGenerate(t, null, { userText: t, edit: true, photo: ri.img, fromAction: true }); }, 50);
          return "🎨 " + P(lang(t), "Editing the photo…", "Photo edit kar raha hoon…", "تصویر ایڈٹ کر رہا ہوں…");
        }
      }
      return prevAct.apply(this, arguments);
    };
    window.jaDoAction = jaDoAction;
  } catch (e) {}

  /* system prompt: maker line only for a clear "who made the app" question */
  try {
    var prevSys = sysPrompt;
    sysPrompt = function () {
      return prevSys.apply(this, arguments) +
        " Give the maker answer ONLY when the user clearly asks who made, developed or owns this app. Short questions like \"ye kiski hai\" / \"whose is this\" refer to the last thing in the chat (for example a picture): answer about that, not about the app." +
        " You cannot add songs or music to a picture; never open YouTube for that — say honestly that the app can't add music to a picture." +
        " Never create a picture of a different person when the user asks to change their photo.";
    };
    window.sysPrompt = sysPrompt;
  } catch (e) {}

  /* ---------- voice orb: errors reset to idle, stale replies dropped ---------- */
  var cseq = 0;
  function cleanErr(t) { return String(t || "").replace(/^[\u23F3\u26A0\uFE0F\u{1F511}\u{1F4F6}\u{1F310}\s]+/u, ""); }
  try {
    convoAsk = async function (text) {
      var g = convo.gen, my = ++cseq; orbPhase("think");
      /* web 2.3.14: append bubbles — earlier voice messages stay on the home screen, like typed ones */
      var box = $("convoOut"); box.classList.remove("hidden");
      var ub = document.createElement("div"); ub.className = "cv u"; ub.setAttribute("dir", "auto"); ub.textContent = text; box.appendChild(ub);
      var ab = document.createElement("div"); ab.className = "cv a thinking"; ab.setAttribute("dir", "auto"); ab.innerHTML = '<span class="spin"></span> Thinking…'; box.appendChild(ab);
      while (box.querySelectorAll(".cv").length > 30) { var f0 = box.querySelector(".cv"); if (!f0 || f0 === ub) break; f0.parentNode.removeChild(f0); }
      try { ab.scrollIntoView({ block: "end", behavior: "smooth" }); } catch (e) {}
      window.aiOnChunk = function (t) { if (!convo.on || g !== convo.gen || my !== cseq) return; ab.classList.add("streaming"); ab.textContent = t; };
      var r; try { r = await aiAsk(text, null); } catch (e) { r = { text: "⚠️ Something went wrong, please try again.", err: true }; } finally { window.aiOnChunk = null; }
      if (r && r.stale) { try { renderChat(); } catch (e) {} return; }
      if (!convo.on || g !== convo.gen || my !== cseq) return;
      ab.className = "cv a" + (r.err ? " err" : "");
      if (r.err) {
        ab.innerHTML = '<i class="ic" data-ic="info"></i><div dir="auto">' + esc(cleanErr(r.text)) + (r.retry ? '<div class="row" style="margin-top:10px"><button class="btn ghost sm" type="button">↻ Retry</button></div>' : "") + "</div>";
        var rb = ab.querySelector("button");
        if (r.retry && rb) rb.onclick = function () {
          dropErrPair(r.retry);
          if (!convo.on) { convo.on = true; convo.fails = 0; convo.gen++; $("convoOut").classList.remove("hidden"); }
          convoAsk(r.retry);
        };
      } else ab.textContent = r.text;
      try { ab.scrollIntoView({ block: "end", behavior: "smooth" }); } catch (e) {}
      try { renderChat(); } catch (e) {}
      if (r.err) { try { nspeak(cleanErr(r.text)); } catch (e) {} convoStop(true); try { orbPhase(""); orbState("idle"); } catch (e) {} return; }
      nspeak(r.speak || r.text); convoAfterSpeak();
    };
    window.convoAsk = convoAsk;
  } catch (e) {}
})();
