/* Jilan Assistant web 2.2.8
   1) AI chat: "Bilal ki chat kholo / Bilal ko WhatsApp karo / phir Bilal chat" opens that contact's WhatsApp chat.
      The AI can also return ACTION {"action":"whatsapp","contact":"Bilal","text":"..."}.
      Contact not found -> clear message in the user's language + WhatsApp app opens. Never silent.
   2) "Open WhatsApp" checks the result: WhatsApp -> WhatsApp Business -> app by name -> clear message.
   3) A reply cut off mid-stream (no finish from Google) is asked again once without streaming, so the line is complete. */
(function () {
  "use strict";
  var WEBV = "2.3.0";
  window.JA_WEBV = WEBV;

  function lg(t) { try { return JA.detectLang(t || ""); } catch (e) { return "en"; } }
  function M(l, ur, ru, en) { return l === "ur" ? ur : l === "ru" ? ru : en; }
  function bridge() { try { return typeof hasBridge === "function" && hasBridge(); } catch (e) { return false; } }
  function pushA(t) { try { var c = getChat(); c.push({ r: "a", t: t }); saveChat(c); renderChat(); } catch (e) {} }
  function pushU(t) { try { var c = getChat(); c.push({ r: "u", t: t }); saveChat(c); histPush("u", t); } catch (e) {} }

  /* ---------- open WhatsApp app (with fallbacks, real result) ---------- */
  function openWaApp() {
    if (!bridge()) return false;
    var pk = ["com.whatsapp", "com.whatsapp.w4b"];
    for (var i = 0; i < pk.length; i++) { if (N.call("openApp", pk[i]) === true) return true; }
    return !!N.call("openAppByName", "whatsapp");
  }
  window.jaOpenWaApp = openWaApp;

  /* ---------- open a contact's WhatsApp chat; returns the line to show ---------- */
  function waTo(name, msg, l) {
    name = String(name || "").trim();
    var shown = name;
    if (!bridge()) return M(l, "یہ کام صرف اینڈرائیڈ ایپ میں ہوتا ہے۔", "Ye kaam sirf Android app me hota hai.", "This works in the Android app only.");
    if (!name) { openWaApp(); return "💬 " + M(l, "واٹس ایپ کھول دی۔", "WhatsApp khol di.", "Opened WhatsApp."); }
    try {
      if (N.fn("hasContactsPerm") && !Assistant.hasContactsPerm()) {
        N.call("requestPerm", "contacts");
        return "⚠️ " + M(l, "کانٹیکٹس کی اجازت دیں، پھر دوبارہ کہیں۔", "Contacts ki ijazat dein, phir dobara kahein.", "Please allow Contacts, then ask again.");
      }
    } catch (e) {}
    var list = [];
    try { list = findContacts(name) || []; } catch (e) { list = []; }
    if (!list.length) {
      var opened = openWaApp();
      return "❓ " + M(l, shown + " کا نمبر کانٹیکٹس میں نہیں ملا۔", shown + " ka number contacts me nahi mila.", shown + "'s number was not found in your contacts.") +
        (opened ? " " + M(l, "واٹس ایپ کھول دی ہے، وہاں چیٹ خود چن لیں۔", "WhatsApp khol di hai, wahan chat khud chun lein.", "WhatsApp is open, pick the chat there.") : "");
    }
    var go = function (c) {
      var num = intlNumber(c.phone);
      if (N.fn("waChat")) N.call("waChat", num, msg || ""); else N.call("whatsappChat", c.phone, msg || "");
    };
    if (list.length === 1) {
      go(list[0]);
      return "💬 " + M(l, list[0].name + " کی واٹس ایپ چیٹ کھول رہا ہوں۔", list[0].name + " ki WhatsApp chat khol raha hun.", "Opening " + list[0].name + "'s WhatsApp chat.") +
        (msg ? " " + M(l, "پیغام لکھا ہوا ہے، سینڈ خود دبائیں۔", "Message likha hua hai, Send khud dabayein.", "Message is typed, tap Send yourself.") : "");
    }
    pickContact(name).then(function (c) {
      if (!c) { pushA(M(l, "کوئی کانٹیکٹ نہیں چنا گیا۔", "Koi contact nahi chuna gaya.", "No contact was picked.")); return; }
      go(c); pushA("💬 " + M(l, c.name + " کی واٹس ایپ چیٹ کھول رہا ہوں۔", c.name + " ki WhatsApp chat khol raha hun.", "Opening " + c.name + "'s WhatsApp chat."));
    });
    return "👥 " + M(l, "ایک سے زیادہ " + shown + " ملے — اسکرین پر چنیں۔", "Aik se zyada " + shown + " mile — screen par chunein.", "More than one " + shown + " — pick on screen.");
  }
  window.jaWaTo = waTo;

  /* ---------- local parse: "<name> ki chat kholo", "phir Bilal chat", "open Bilal chat" ---------- */
  var APPWORDS = /^(?:whatsapp|youtube|facebook|instagram|tiktok|google|chrome|gmail|telegram|imo|messenger|ai|new|group|ye|yeh|is|us|meri|mera|apni|apna|last|purani|mujhe|mere|meri|hamari|tumhari|kis|koi|kya|kaun|sab|wo|woh|u|the|my|a)$/;
  function parseChat(raw) {
    var s = String(raw || "").trim();
    try { s = JA.norm(s); } catch (e) { s = s.toLowerCase(); }
    s = s.replace(/^(?:(?:hey|ok|okay|acha|achha|ji)\s+)?jilan\s+/, "").replace(/[.!?۔؟]+$/, "").trim();
    s = s.replace(/^(?:phir|pir|per|fir|to|tou|ab|acha|achha|ok|plz|please)\s+/, "").trim();
    var m = s.match(/^(?:open|kholo|khol do)\s+(.+?)(?:'s|\s+ki|\s+ka)?\s+(?:whatsapp\s+)?chat(?:\s+on\s+whatsapp)?$/) ||
            s.match(/^(.+?)\s+(?:ki|ka|ke|di|da)?\s*(?:whatsapp\s+)?chat\s*(?:kholo|khol do|khol|open|open karo|karo|dikhao|chalao|lagao|par jao|pe jao)?$/) ||
            s.match(/^whatsapp\s+(?:par|pe|me|mein)\s+(.+?)\s+(?:ki|ka)?\s*chat\s*(?:kholo|open|karo)?$/);
    if (!m) return null;
    var nm = m[1].replace(/\s+(?:ki|ka|ke)$/, "").trim();
    if (!nm || nm.split(/\s+/).length > 3 || APPWORDS.test(nm)) return null;
    return { name: nm };
  }
  window.jaParseChat = parseChat;

  /* ---------- AI chat send: handle contact WhatsApp locally before Gemini ---------- */
  function wrapSend() {
    if (typeof aiSend !== "function" || aiSend.__v228) return;
    var o = aiSend;
    var n = async function (fromVoice, override) {
      try {
        var txt = String(override || ($("aiInp") && $("aiInp").value) || "").trim();
        var hasPic = false; try { hasPic = !!aiImage; } catch (e) {}
        if (txt && !hasPic) {
          var it = null; try { it = JA.parseIntent(txt, { now: Date.now() }); } catch (e) {}
          var ch = parseChat(txt), l = lg(txt);
          if (it && it.k === "whatsapp" && it.target) { if (!override) $("aiInp").value = ""; pushU(txt); pushA(waTo(it.target, it.msg || "", l)); return; }
          if (!it && ch) { if (!override) $("aiInp").value = ""; pushU(txt); pushA(waTo(ch.name, "", l)); return; }
          if (it && it.k === "openApp" && it.pkg === "com.whatsapp") {
            if (!override) $("aiInp").value = ""; pushU(txt);
            pushA(openWaApp() ? "📱 " + M(l, "واٹس ایپ کھول رہا ہوں۔", "WhatsApp khol raha hun.", "Opening WhatsApp.") : "❓ " + M(l, "واٹس ایپ نہیں کھل سکی۔ فون میں واٹس ایپ انسٹال ہے؟", "WhatsApp nahi khul saki. Kya phone me WhatsApp installed hai?", "Couldn't open WhatsApp. Is it installed on this phone?"));
            return;
          }
        }
      } catch (e) { try { console.log("[v228] send", e); } catch (x) {} }
      return o.apply(this, arguments);
    };
    n.__v228 = 1;
    for (var k in o) { try { if (k !== "__v228") n[k] = o[k]; } catch (e) {} }
    aiSend = n; window.aiSend = n;
  }

  /* ---------- AI actions: whatsapp to contact; checked "open whatsapp" ---------- */
  var lastQ = "";
  if (typeof sysPrompt === "function") {
    var _sp = sysPrompt;
    sysPrompt = function (q) {
      if (q) lastQ = String(q);
      return _sp.apply(this, arguments) +
        " WHATSAPP TO A PERSON: when the user asks to open a person's WhatsApp chat, message a person on WhatsApp, or says a person's name with 'chat' (also as a follow-up like 'phir Bilal chat'), do NOT use the open action; start your reply with ONE line exactly like: ACTION {\"action\":\"whatsapp\",\"contact\":\"Bilal\",\"text\":\"\"} (contact = the person's name as the user said it, text = message only if the user gave one), then nothing else — the app writes the confirmation.";
    };
    window.sysPrompt = sysPrompt;
  }
  if (typeof jaDoAction === "function") {
    var _act = jaDoAction;
    jaDoAction = function (js) {
      var a = null; try { a = JSON.parse(js); } catch (e) {}
      var kind = a ? String(a.action || "").toLowerCase() : "";
      var l = lg(lastQ);
      if (a && (kind === "whatsapp" || kind === "wa" || kind === "chat") ) return waTo(a.contact || a.name || a.to || "", String(a.text || a.message || "").trim(), l);
      if (a && kind === "open" && /whats\s*app|واٹس/i.test(String(a.app || a.text || ""))) {
        if (a.contact) return waTo(a.contact, "", l);
        return openWaApp() ? "📱 " + M(l, "واٹس ایپ کھول رہا ہوں۔", "WhatsApp khol raha hun.", "Opening WhatsApp.") : (bridge() ? "❓ " + M(l, "واٹس ایپ نہیں کھل سکی۔ فون میں واٹس ایپ انسٹال ہے؟", "WhatsApp nahi khul saki. Kya phone me WhatsApp installed hai?", "Couldn't open WhatsApp. Is it installed on this phone?") : "");
      }
      return _act(js);
    };
    window.jaDoAction = jaDoAction;
  }

  /* ---------- cut-off replies: ask once more without streaming ---------- */
  if (typeof geminiCall2 === "function") {
    var _gc = geminiCall2;
    geminiCall2 = async function (contents, model, live, q, noThink) {
      var r = await _gc.apply(this, arguments);
      try {
        var c = r && r.ok && r.j && r.j.candidates && r.j.candidates[0];
        if (c && !c.finishReason && typeof window.aiOnChunk === "function") {
          var t = c.content && c.content.parts ? c.content.parts.map(function (p) { return p.text || ""; }).join("") : "";
          if (t.trim()) {
            var keep = window.aiOnChunk; window.aiOnChunk = null;
            var r2 = null; try { r2 = await _gc.call(this, contents, model, live, q, noThink); } finally { window.aiOnChunk = keep; }
            var c2 = r2 && r2.ok && r2.j && r2.j.candidates && r2.j.candidates[0];
            var t2 = c2 && c2.content && c2.content.parts ? c2.content.parts.filter(function (p) { return !p.thought; }).map(function (p) { return p.text || ""; }).join("") : "";
            if (t2.trim()) return r2;
            c.content.parts[0].text = t.replace(/\s*\S*$/, "") + "…";
          }
        }
      } catch (e) {}
      return r;
    };
    window.geminiCall2 = geminiCall2;
  }

  function ver() { try { var vl = document.getElementById("verLine"); if (vl) { var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } } catch (e) {} }
  function boot() { wrapSend(); ver(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  setTimeout(boot, 900); setTimeout(boot, 2500);
})();
