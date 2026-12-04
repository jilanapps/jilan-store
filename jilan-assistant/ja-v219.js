/* ===== Jilan Assistant v2.1.7 web — honest photo "edits" + replies in the prompt's language =====
 * 1) The picture services the app uses (free image service, and the Gemini text-to-image path) only
 *    make a NEW picture from a description — they never change the user's real photo. When the user
 *    attached a photo and asked to change it ("Ainak pehna do"), the app now says so plainly:
 *    "Aap ki asli photo edit nahi ho sakti, milti julti nayi picture bana di hai."
 * 2) Image-flow messages follow the language/script of the user's prompt (Roman Urdu -> Roman Urdu,
 *    Urdu script -> Urdu script, English, Hindi, Arabic). The internal English picture description is
 *    shown only as a small caption under the picture, not as the bot's message.
 * 3) Roman Urdu detection improved ("Ainak pehna do" was detected as English) and Gemini gets an
 *    explicit per-message language line when Reply language is Auto.
 */
(function () {
  /* ---------- better Roman Urdu detection ---------- */
  const RU2 = /\b(pehna|pehnao|pehnado|pehnaa|pehen|laga|lagao|lagado|lagaen|lagayen|hata|hatao|hatado|badal|badlo|badaldo|bana|banado|bnado|banaa|dein|dijiye|kijiye|karein|krein|karen|kardo|krdo|kar|mujhe|mujhy|mujhay|muje|hamein|humein|apna|apni|apne|iss|yeh|ye|woh|wo|tasveer|tasvir|tasweer|ainak|enak|chashma|chashmah|kapray|kapre|kapde|rang|achi|achay|acha|bara|bari|chota|choti|zara|jaldi|shukriya|jee|haan|nahin|kro|kru|karun|sakti|dikhao|dikha|bhejo|likho|suno|chalao|wapas|sab|thora|thori|zyada|kam|bilkul|janab|jnab|wala|wali|walay|kya|kia|kyun|kese|kaise|ho|hai|hain)\b/g;
  const RU_DO = /\b(?:kar|de|le|bana|laga|pehna|hata|badal|bhej|dikha|sun|bata|likh|chala|band|khol|mila|rakh|nikal|saja|bara|chota|kala|safed|theek|thik)\s+(?:do|dein|den|dijiye|dena|dijye)\b/g;
  const EN2 = /\b(the|is|are|am|i|you|my|what|have|has|at|to|for|please|can|will|of|and|in|on|it|this|that|with|your|was|be|does|how|when|where|who|why|tell|show|set|make|an|a|put|add|remove|change|give|me|picture|photo|image)\b/g;
  const _det = JA.detectLang;
  JA.detectLang = function (t) {
    const r = _det(t); if (r !== "en") return r;
    const l = String(t || "").toLowerCase(); if (!/[a-z]/.test(l)) return r;
    const ru = (l.match(RU2) || []).length + 2 * (l.match(RU_DO) || []).length, en = (l.match(EN2) || []).length;
    return ru > en ? "ru" : r;
  };

  /* ---------- texts in the prompt's language ---------- */
  const TX = {
    making: { en: "Creating a new picture…", ru: "Nayi tasveer bana raha hoon…", ur: "نئی تصویر بنا رہا ہوں…", hi: "नई तस्वीर बना रहा हूँ…", ar: "أُنشئ صورة جديدة…" },
    editMaking: { en: "Your real photo can't be edited — making a similar new picture…", ru: "Aap ki asli photo edit nahi ho sakti — milti julti nayi picture bana raha hoon…", ur: "آپ کی اصل تصویر ایڈٹ نہیں ہو سکتی — ملتی جلتی نئی تصویر بنا رہا ہوں…", hi: "आपकी असली फोटो एडिट नहीं हो सकती — मिलती-जुलती नई तस्वीर बना रहा हूँ…", ar: "لا يمكن تعديل صورتك الأصلية — أُنشئ صورة جديدة مشابهة…" },
    ready: { en: "Your picture is ready.", ru: "Tasveer tayyar hai.", ur: "تصویر تیار ہے۔", hi: "तस्वीर तैयार है।", ar: "الصورة جاهزة." },
    editDone: { en: "Your real photo can't be edited — a similar new picture has been made.", ru: "Aap ki asli photo edit nahi ho sakti, milti julti nayi picture bana di hai.", ur: "آپ کی اصل تصویر ایڈٹ نہیں ہو سکتی، ملتی جلتی نئی تصویر بنا دی ہے۔", hi: "आपकी असली फोटो एडिट नहीं हो सकती, मिलती-जुलती नई तस्वीर बना दी है।", ar: "لا يمكن تعديل صورتك الأصلية، تم إنشاء صورة جديدة مشابهة." },
    fail: { en: "Could not create the picture right now. The free image service is busy — please try again in a little while.", ru: "Tasveer abhi nahi ban saki. Free service busy hai — thori der baad dobara try karein.", ur: "تصویر ابھی نہیں بن سکی۔ فری سروس مصروف ہے — تھوڑی دیر بعد دوبارہ کوشش کریں۔", hi: "तस्वीर अभी नहीं बन सकी। फ्री सर्विस बिज़ी है — थोड़ी देर बाद फिर कोशिश करें।", ar: "تعذّر إنشاء الصورة الآن. الخدمة المجانية مشغولة — حاول بعد قليل." }
  };
  function langFor(text) {
    let l;
    try { const rm = replyMode(); l = (rm === "auto" || !/^(ui|en|ur|ru|hi|ar)$/.test(rm)) ? JA.detectLang(text || "") : (rm === "ui" ? uiLang() : rm); } catch (e) { l = "en"; }
    if (TX.ready[l]) return l;
    if (/^(pa|skr|sd|ps|bal)$/.test(l)) return /[\u0600-\u06FF]/.test(text || "") ? "ur" : "ru";
    return "en";
  }
  const tx = (k, l) => TX[k][l] || TX[k].en;
  window.jaLangFor = langFor; window.jaImgTx = tx;

  /* ---------- Gemini: explicit language line + photo-edit honesty ---------- */
  const DESC = {
    ru: "Roman Urdu (Urdu written in English/Latin letters). Reply in Roman Urdu using Latin letters only — do NOT use Urdu/Arabic script",
    ur: "Perso-Arabic (Urdu) script. Reply in the same language using Urdu/Perso-Arabic script",
    hi: "Hindi (Devanagari script). Reply in Hindi using Devanagari script",
    ar: "Arabic. Reply in Arabic"
  };
  const PHOTO_RULE = " PHOTO EDITS: this app can NOT edit or change the user's real photo (it cannot add glasses, change clothes, background, face, etc. on the real photo). It can only make a NEW, similar picture from a text description. If the user attached a photo and asks to change it, reply with ONE line ACTION {\"action\":\"image\",\"prompt\":\"detailed English description of the person/scene in the photo WITH the requested change\"} and then one short honest sentence in the user's language saying the real photo can't be edited and a similar new picture is being made. Never claim the real photo was edited.";
  const _sp = sysPrompt;
  sysPrompt = function (q) {
    let s = _sp(q) + PHOTO_RULE;
    try { if (replyMode() === "auto" && q) { const l = JA.detectLang(q); if (DESC[l]) s += "\n\nLANGUAGE FOR THIS REPLY: the user's latest message is written in " + DESC[l] + "."; } } catch (e) {}
    return s;
  };

  /* ---------- remember what the user asked (for the image action) ---------- */
  let ask = null;
  const _ask = aiAsk;
  aiAsk = async function (text, img) {
    ask = { text: String(text || ""), img: !!img, t: Date.now(), edit: false, imgAct: false };
    const me = ask;
    const r = await _ask(text, img);
    try {
      if (me.imgAct && r && !r.err) { // replace the model's own words with the honest line in the user's language
        const l = langFor(me.text), m = "🎨 " + tx(me.edit ? "editMaking" : "making", l);
        const ch = getChat(); for (let i = ch.length - 1; i >= 0 && i >= ch.length - 4; i--) if (ch[i].r === "a" && ch[i].t === r.text) { ch[i].t = m; saveChat(ch); break; }
        r.text = m; r.speak = m.replace(/^🎨\s*/, "");
      }
    } catch (e) {}
    if (ask === me) setTimeout(() => { if (ask === me) ask = null; }, 1500);
    return r;
  };

  const _act = jaDoAction;
  jaDoAction = function (js) {
    let a = null; try { a = JSON.parse(js); } catch (e) {}
    if (a && String(a.action || "").toLowerCase() === "image") {
      const pr = String(a.prompt || a.text || "").trim(); if (!pr) return "";
      const me = ask && Date.now() - ask.t < 120000 ? ask : null;
      const ctx = { userText: me ? me.text : pr, edit: !!(me && me.img), fromAction: true };
      if (me) { me.imgAct = true; me.edit = ctx.edit; }
      setTimeout(() => imgGenerate(pr, null, ctx), 50);
      return "🎨 " + tx(ctx.edit ? "editMaking" : "making", langFor(ctx.userText));
    }
    return _act(js);
  };
  window.jaDoAction = jaDoAction;

  /* ---------- image results: message in the user's language, prompt as a small caption ---------- */
  let imgCtx = null;
  const _setR = setReplyFor;
  setReplyFor = function (t) { _setR(t); if (imgCtx) { const l = imgCtx.lang; LANG = (l === "ru" || l === "ur" || l === "hi") ? "ru" : "en"; } };
  const _rcp = renderChatPending;
  renderChatPending = function (t, img) {
    if (imgCtx && imgCtx.fromAction) { renderChat(); const c = $("chat"); const tp = document.createElement("div"); tp.className = "typing"; tp.innerHTML = "<span>.</span><span>.</span><span>.</span>"; c.appendChild(tp); c.scrollTop = c.scrollHeight; return; }
    return _rcp(t, img);
  };
  const _gen = imgGenerate;
  imgGenerate = async function (prompt, out, ctx) {
    prompt = String(prompt || "").trim();
    if (!prompt) return _gen(prompt, out);
    ctx = ctx || {}; const userText = ctx.userText || prompt;
    const c0 = ctx.edit !== undefined ? null : (ask && Date.now() - ask.t < 120000 ? ask : null);
    const my = { lang: langFor(userText), edit: !!ctx.edit || !!(c0 && c0.img), fromAction: !!ctx.fromAction, prompt: prompt };
    const prev = imgCtx; imgCtx = my; const n0 = getChat().length;
    try { return await _gen(prompt, out); }
    finally {
      imgCtx = prev;
      try {
        const ch = getChat(); let changed = false;
        for (let i = ch.length - 1; i >= Math.max(0, Math.min(n0, ch.length) - 1); i--) {
          const m = ch[i];
          if (m.gimg && m.t === prompt && !m.cap) { m.cap = prompt; m.t = tx(my.edit ? "editDone" : "ready", my.lang); if (my.edit) m.edit = true; changed = true; }
          else if (m.r === "a" && m.err && /^⚠️/.test(m.t || "") && i >= n0) { m.t = "⚠️ " + tx("fail", my.lang); changed = true; }
          else if (my.fromAction && m.r === "u" && m.t === "🎨 " + prompt && i >= n0 - 1) { ch.splice(i, 1); changed = true; }
        }
        if (changed) { saveChat(ch); renderChat(); }
      } catch (e) {}
    }
  };

  const _rc = renderChat;
  renderChat = function () {
    _rc();
    try {
      const c = $("chat"), a = getChat(); if (!a.length) return;
      const els = c.querySelectorAll(":scope > .msg");
      a.forEach((m, i) => {
        if (!m.cap || !els[i]) return;
        const d = els[i]; d.setAttribute("dir", "auto");
        const n = document.createElement("div"); n.className = "note jaCap"; n.style.cssText = "font-size:11px;opacity:.7;margin-top:4px"; n.textContent = "✏️ " + m.cap;
        const free = d.querySelector(".note:last-child"); d.insertBefore(n, free && /free image service/.test(free.textContent) ? free : null);
      });
    } catch (e) {}
  };
  try { renderChat(); } catch (e) {}
})();
