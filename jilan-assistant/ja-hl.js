/* Jilan Assistant v2.1.7 — "ja-hl": answer without opening the app + namaz awareness + new voice commands
   Dr Asif 2026-12-05 16:33–16:39: "app kholy bager hi jawab dy dy, chahe lock bhi laga ho", "Prayer times hata do lekin
   ussy pata to hona chahiye k kis nimaz ka waqt hay or kitna baqi hay", "Playstore wali sharty puri", "Sab dal do".
   - Mirrors key / language / name / memory / location / notes to the native app (hlSync) so the app-closed
     voice answer (Headless.java) can work. Pulls back what was said while the app was closed (hlTake) into the
     current chat (ja_chat format {r,t}) and notes (ja_notes) — works with the 2.2.2 multi-chat layer (saveChat).
   - Prominent disclosure before the wake word turns on (Play policy).
   - New intents (typed + in-app voice): namaz now/next/time-left (no prayer UI), notes read-back, recall,
     tomorrow weather / rain, dollar rate, unit conversion, driving mode, find my phone. Brief gets Hijri + next namaz.
   - No prayer-times tab or card comes back. */
(function () {
  "use strict";
  var MULTAN = { lat: 30.157, lng: 71.525, name: "Multan" };
  function rd(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function raw(k) { var v = localStorage.getItem(k) || ""; if (v.charAt(0) === '"') { try { v = JSON.parse(v); } catch (e) {} } return v; }
  function lang() { try { var r = replyMode(); if (r === "en" || r === "ur" || r === "ru") return r; } catch (e) {} try { return R() ? "ru" : "en"; } catch (e) { return "ru"; } }
  function T(ru, ur, en) { var l = lang(); return l === "ur" ? ur : l === "en" ? en : ru; }
  function drive() { return localStorage.getItem("ja_drive") === "1"; }
  function hasNat(n) { try { return N.fn(n); } catch (e) { return false; } }

  /* ---------------- location used for namaz / weather ---------------- */
  function place() {
    var g = rd("ja_geo", null);
    if (g && isFinite(+g.lat) && isFinite(+g.lng)) return { lat: +g.lat, lng: +g.lng, name: g.name || g.q || "" };
    try { var c = (localStorage.getItem("ja_city") || "").trim().toLowerCase(); if (c && JA.CITIES[c]) return { lat: JA.CITIES[c][0], lng: JA.CITIES[c][1], name: c.replace(/\b\w/g, function (x) { return x.toUpperCase(); }) }; } catch (e) {}
    return MULTAN;
  }

  /* ---------------- namaz (same algorithm as PrayerCalc.java: Karachi 18°, Hanafi Asr) ---------------- */
  var PN = { fajr: ["Fajr", "فجر"], sunrise: ["Sunrise", "طلوع آفتاب"], dhuhr: ["Zuhr", "ظہر"], asr: ["Asr", "عصر"], maghrib: ["Maghrib", "مغرب"], isha: ["Isha", "عشاء"] };
  function pn(k) { return lang() === "ur" ? PN[k][1] : PN[k][0]; }
  function clk(d) { var h = d.getHours(), m = d.getMinutes(), ap = h < 12 ? "AM" : "PM"; h = h % 12 || 12; return h + ":" + (m < 10 ? "0" : "") + m + " " + ap; }
  function left(ms) { var t = Math.max(0, Math.round(ms / 60000)), h = Math.floor(t / 60), m = t % 60; var l = lang();
    if (l === "ur") return ((h ? h + " گھنٹے " : "") + (m || !h ? m + " منٹ" : "")).trim();
    if (l === "en") return ((h ? h + (h === 1 ? " hour " : " hours ") : "") + (m || !h ? m + (m === 1 ? " minute" : " minutes") : "")).trim();
    return ((h ? h + " ghante " : "") + (m || !h ? m + " minute" : "")).trim(); }
  function pState(now) {
    var p = place(), o = { lat: p.lat, lng: p.lng, method: "karachi", asr: "hanafi" }, d = new Date(now);
    var t = JA.prayerTimes(new Date(d.getFullYear(), d.getMonth(), d.getDate()), o), K = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
    var cur = null, next = null, at = null;
    for (var i = 0; i < K.length; i++) if (t[K[i]].getTime() <= now) cur = K[i];
    if (cur === "sunrise") cur = null; // between sunrise and Zuhr: no prayer time
    if (cur === null && now < t.fajr.getTime()) cur = "isha"; // after midnight, before Fajr
    var PR = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
    for (var j = 0; j < PR.length; j++) if (t[PR[j]].getTime() > now) { next = PR[j]; at = t[PR[j]]; break; }
    if (!next) { var tm = JA.prayerTimes(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), o); next = "fajr"; at = tm.fajr; }
    return { p: p, t: t, cur: cur, next: next, at: at };
  }
  function prayerAnswer(ask) {
    if (hasNat("hlPrayer")) { try { var r = Assistant.hlPrayer(ask || "", lang()); if (r) return r; } catch (e) {} }
    var now = Date.now(), s = pState(now), at = s.p.name ? " (" + s.p.name + ")" : "";
    if (ask && s.t[ask]) {
      var tt = s.t[ask], fut = tt.getTime() > now;
      return T(pn(ask) + " ka waqt " + clk(tt) + " hai" + (fut ? ", " + left(tt - now) + " baqi hain." : ", ye waqt guzar chuka.") + at,
               pn(ask) + " کا وقت " + clk(tt) + " ہے" + (fut ? "، " + left(tt - now) + " باقی ہیں۔" : "، یہ وقت گزر چکا۔") + at,
               pn(ask) + " is at " + clk(tt) + (fut ? ", in " + left(tt - now) + "." : "; that time has passed.") + at);
    }
    var a = s.cur ? T("Abhi " + pn(s.cur) + " ka waqt hai. ", "ابھی " + pn(s.cur) + " کا وقت ہے۔ ", "It is " + pn(s.cur) + " time now. ") : T("Abhi kisi namaz ka waqt nahi. ", "ابھی کسی نماز کا وقت نہیں۔ ", "No prayer time right now. ");
    return a + T(pn(s.next) + " " + clk(s.at) + " par hai, " + left(s.at - now) + " baqi hain.", pn(s.next) + " " + clk(s.at) + " پر ہے، " + left(s.at - now) + " باقی ہیں۔", pn(s.next) + " is at " + clk(s.at) + ", in " + left(s.at - now) + ".") + at;
  }
  function prayerContext() {
    try {
      var now = Date.now(), s = pState(now), K = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
      return " Today's prayer times" + (s.p.name ? " for " + s.p.name : "") + " (Karachi method, Hanafi Asr, calculated on the phone): " + K.map(function (k) { return PN[k][0] + " " + clk(s.t[k]); }).join(", ") +
        ". Current prayer: " + (s.cur ? PN[s.cur][0] : "none") + ". Next: " + PN[s.next][0] + " at " + clk(s.at) + ", in " + left(s.at - now).replace(/ghante|minute/g, function (w) { return w === "ghante" ? "hours" : "minutes"; }) + ". Use these when asked about namaz; there is no prayer-times screen in this app.";
    } catch (e) { return ""; }
  }
  JA.hlPrayerAnswer = prayerAnswer;

  /* ---------------- unit conversion (local) ---------------- */
  var UNITS = [["kilo|kg|kilogram", "kilo", "pound|lb|lbs", "pound", 2.20462], ["pound|lb|lbs", "pound", "kilo|kg", "kilo", 0.453592], ["km|kilometer|kilometre", "km", "mile|meel", "mile", 0.621371],
    ["mile|meel", "mile", "km|kilometer", "km", 1.60934], ["feet|foot|fut|ft", "feet", "meter|metre", "meter", 0.3048], ["meter|metre", "meter", "feet|foot|ft", "feet", 3.28084],
    ["inch|inches|inchi", "inch", "cm|centimeter", "cm", 2.54], ["cm|centimeter", "cm", "inch|inches", "inch", 0.393701], ["liter|litre|litr", "liter", "gallon", "gallon", 0.264172],
    ["gallon", "gallon", "liter|litre", "liter", 3.78541], ["tola|tole", "tola", "gram|gm", "gram", 11.6638], ["gram|gm", "gram", "tola|tole", "tola", 0.0857353]];
  function f2(v) { return Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : String(+v.toFixed(2)); }
  function convert(s) {
    for (var i = 0; i < UNITS.length; i++) { var u = UNITS[i], m = s.match(new RegExp("([\\d.]+)\\s*(?:" + u[0] + ")\\b.*\\b(?:" + u[2] + ")")); if (m) { var v = +m[1]; return f2(v) + " " + u[1] + " = " + f2(v * u[4]) + " " + u[3]; } }
    var c = s.match(/([\d.]+)\s*(?:degree |°)?\s*(c|celsius|centigrade|f|fahrenheit)\b.*\b(c|celsius|centigrade|f|fahrenheit)\b/);
    if (c) { var x = +c[1], fc = c[2].charAt(0) === "c", tc = c[3].charAt(0) === "c"; if (fc && !tc) return f2(x) + " °C = " + f2(x * 9 / 5 + 32) + " °F"; if (!fc && tc) return f2(x) + " °F = " + f2((x - 32) * 5 / 9) + " °C"; }
    return null;
  }

  /* ---------------- intents ---------------- */
  function norm(raw) { var s = ""; try { s = JA.norm(raw); } catch (e) { s = String(raw || "").toLowerCase(); } return s.replace(/[.!?,؟۔،]+/g, " ").replace(/\s+/g, " ").trim().replace(/^(?:hey |ok |okay |ji )?jilan\s*/, ""); }
  function detectPrayer(raw) {
    var t = String(raw || "").toLowerCase();
    if (!/namaz|namaaz|nimaz|nimaaz|salah|salat|prayer|azan|azaan|اذان|نماز|नमाज/.test(t) && !/\b(fajr|zuhr|zohar|zohr|dhuhr|asr|maghrib|magrib|isha|esha)\b|فجر|ظہر|عصر|مغرب|عشاء/.test(t)) return null;
    if (/reminder|alarm|yaad dila|remind/.test(t)) return null; // "Asr ke baad reminder" is a reminder, not a question
    if (/fajr|فجر/.test(t)) return "fajr"; if (/zuhr|zohar|zohr|dhuhr|ظہر/.test(t)) return "dhuhr"; if (/\basr\b|عصر/.test(t)) return "asr";
    if (/maghrib|magrib|مغرب/.test(t)) return "maghrib"; if (/isha|esha|عشاء/.test(t)) return "isha";
    return "";
  }
  var _pi = JA.parseIntent;
  JA.parseIntent = function (rawIn, ctx) {
    var s = norm(rawIn);
    var pk = detectPrayer(rawIn); if (pk !== null) return { k: "jPrayer", ask: pk };
    if (/\bdriving mode\b|\bdrive mode\b|ڈرائیونگ موڈ/.test(s)) return { k: "jDrive", on: !/\boff\b|band|بند|khatam|disable/.test(s) };
    if (/kahan ho|kahaan ho|phone dhoond|phone dhund|mobile dhoond|find (?:my )?phone|where are you|فون ڈھونڈ|کہاں ہو/.test(s)) return { k: "jFind" };
    if (/kal (?:maine|mene|main ne|mein ne) kya|kal kya (?:poocha|pucha|note)|kal ka note|what did i (?:ask|note) yesterday/.test(s)) return { k: "jRecall", what: /poocha|pucha|ask/.test(s) ? "chat" : /note/.test(s) ? "notes" : "both" };
    if (/notes? batao|notes? sunao|notes? parho|notes? dikhao|mere notes|my notes|read (?:my )?notes|\bka note\b|wala note|نوٹس|نوٹ بتاؤ|نوٹ سناؤ/.test(s)) { var f = s.match(/(.+?)\s+(?:wale |wali |wala )?ka note/); return { k: "jNotesRead", f: f ? f[1].replace(/^(?:mera|meri|mere|woh|wo|us)\s+/, "").trim() : "" }; }
    if (/\b(?:mausam|mosam|weather|barish|baarish|rain|forecast)\b|موسم|بارش/.test(s) && /\bkal\b|tomorrow|کل/.test(s)) return { k: "jWxTom" };
    if (/\b(?:dollar|usd)\b|ڈالر/.test(s) && !/\d/.test(s)) return { k: "jDollar" };
    var cv = convert(s); if (cv) return { k: "jConvert", t: cv };
    var pc = s.match(/([\d,.]+)\s*(?:ka|ki|ke|of)\s*([\d.]+)\s*(?:%|percent|fisad|feesad)/); if (pc) return { k: "jConvert", t: f2(+pc[1].replace(/,/g, "") * +pc[2] / 100) };
    if (/\b(?:kis ne banaya|kisne banaya|kis ne bnaya|who made you|who created you|who developed you)\b|کس نے بنایا/.test(s)) return { k: "jMaker" };
    return _pi.apply(this, arguments);
  };

  var _ri = runIntent;
  runIntent = function (it, rawIn, out) {
    if (!it || typeof it.k !== "string" || it.k.indexOf("j") !== 0) return _ri.apply(this, arguments);
    switch (it.k) {
      case "jPrayer": say(out, "🕌", prayerAnswer(it.ask || null)); return true;
      case "jMaker": say(out, "ℹ️", "Dr Asif ne develop ki hai."); return true;
      case "jConvert": say(out, "🧮", it.t); return true;
      case "jDrive": setDrive(it.on); say(out, "🚗", it.on ? T("Driving mode on. Chhote jawab, bari likhai, aur har jawab ke baad dobara sununga.", "ڈرائیونگ موڈ آن۔", "Driving mode on. Short answers, big text, and I listen again after each reply.") : T("Driving mode off.", "ڈرائیونگ موڈ آف۔", "Driving mode off.")); return true;
      case "jFind":
        if (hasNat("hlFindPhone")) { N.call("hlFindPhone", 10); say(out, "📢", T("Main yahan hoon! 10 second ghanti baj rahi hai.", "میں یہاں ہوں!", "I am here! Ringing for 10 seconds.")); }
        else say(out, "📢", T("Ye sirf phone app me chalta hai.", "یہ صرف فون ایپ میں چلتا ہے۔", "This works in the phone app only."));
        return true;
      case "jNotesRead": {
        var a = (typeof getNotes === "function" ? getNotes() : rd("ja_notes", [])).filter(function (n) { return !it.f || String(n.t).toLowerCase().indexOf(it.f) > -1; }).slice(0, 3);
        if (!a.length) { say(out, "📝", it.f ? T(it.f + " ka koi note nahi mila.", it.f + " کا کوئی نوٹ نہیں ملا۔", "No note found about " + it.f + ".") : T("Abhi koi note nahi.", "ابھی کوئی نوٹ نہیں۔", "You have no notes yet.")); return true; }
        say(out, "📝", T("Aap ke notes: ", "آپ کے نوٹس: ", "Your notes: ") + a.map(function (n, i) { return (i + 1) + ". " + n.t; }).join(". "));
        try { setTimeout(function () { go("s-notes"); }, 2500); } catch (e) {}
        return true; }
      case "jRecall": {
        var d = new Date(); d.setHours(0, 0, 0, 0); var st = d.getTime() - 864e5, en = d.getTime(), parts = [];
        var dayIso = new Date(st + 12 * 36e5); var iso = dayIso.getFullYear() + "-" + ("0" + (dayIso.getMonth() + 1)).slice(-2) + "-" + ("0" + dayIso.getDate()).slice(-2);
        if (it.what !== "chat") { var nn = rd("ja_notes", []).filter(function (n) { return n.ts >= st && n.ts < en; }).slice(0, 3); if (nn.length) parts.push(T("Kal ke notes: ", "کل کے نوٹس: ", "Yesterday's notes: ") + nn.map(function (n) { return n.t; }).join(". ")); }
        if (it.what !== "notes") { var h = (rd("ja_hist", {}) || {})[iso] || []; var qs = h.filter(function (m) { return m.r === "u"; }).slice(-3).map(function (m) { return m.t; }); if (qs.length) parts.push(T("Kal aap ne poocha: ", "کل آپ نے پوچھا: ", "Yesterday you asked: ") + qs.join("? ") + "?"); }
        say(out, "🕘", parts.length ? parts.join(" ") + " (" + iso + ")" : T("Kal ka koi note ya sawal mere paas nahi.", "کل کا کوئی نوٹ یا سوال میرے پاس نہیں۔", "I have nothing saved from yesterday."));
        return true; }
      case "jWxTom": wxTomorrow(out); return true;
      case "jDollar": dollar(out); return true;
    }
    return _ri.apply(this, arguments);
  };
  window.runIntent = runIntent;

  async function getJ(u) { try { var r = await fetch(u, { cache: "no-store" }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
  async function wxTomorrow(out) {
    out && out('<span class="spin"></span> …');
    var p = place(), j = await getJ("https://api.open-meteo.com/v1/forecast?latitude=" + p.lat + "&longitude=" + p.lng + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=2&timezone=auto");
    if (!j || !j.daily) { say(out, "🌦️", T("Mausam ke liye internet chahiye.", "موسم کے لیے انٹرنیٹ چاہیے۔", "Internet is needed for the weather.")); return; }
    var dd = j.daily, rain = (dd.precipitation_probability_max || [0, 0])[1] || 0, mx = Math.round(dd.temperature_2m_max[1]), mn = Math.round(dd.temperature_2m_min[1]);
    var y = rain >= 50 ? T("Haan, kal barish ho sakti hai", "جی ہاں، کل بارش ہو سکتی ہے", "Yes, rain is likely tomorrow") : rain >= 20 ? T("Kal halki barish ka thora imkaan hai", "کل ہلکی بارش کا تھوڑا امکان ہے", "Small chance of rain tomorrow") : T("Kal barish ka imkaan nahi", "کل بارش کا امکان نہیں", "No rain expected tomorrow");
    say(out, "🌦️", y + " (" + rain + "%). " + T("Kal " + mn + " se " + mx + " degree.", "کل " + mn + " سے " + mx + " ڈگری۔", "Tomorrow " + mn + " to " + mx + " degrees.") + (p.name ? " (" + p.name + ")" : ""));
  }
  async function dollar(out) {
    out && out('<span class="spin"></span> …');
    var j = await getJ("https://open.er-api.com/v6/latest/USD");
    if (!j || j.result !== "success" || !j.rates || !j.rates.PKR) { say(out, "💵", T("Dollar rate ke liye internet chahiye.", "ڈالر ریٹ کے لیے انٹرنیٹ چاہیے۔", "Internet is needed for the dollar rate.")); return; }
    var r = (+j.rates.PKR).toFixed(2), dt = String(j.time_last_update_utc || "").slice(5, 16);
    say(out, "💵", T("Aik dollar takreeban " + r + " rupay ka hai (international rate, " + dt + "). Bank ka rate thora mukhtalif ho sakta hai.", "ایک ڈالر تقریباً " + r + " روپے کا ہے (" + dt + ")۔", "One US dollar is about " + r + " rupees (rate of " + dt + "). Bank rates may differ."));
  }

  /* ---------------- brief: + Hijri + next namaz ---------------- */
  async function hijri() {
    var d = new Date(); d.setDate(d.getDate() - 1); // Pakistan moon sighting usually one day behind (aladhan-style -1)
    var j = await getJ("https://api.aladhan.com/v1/gToH/" + ("0" + d.getDate()).slice(-2) + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + d.getFullYear());
    try { var h = j.data.hijri, M = ["Muharram", "Safar", "Rabi ul Awwal", "Rabi us Sani", "Jumada al Awwal", "Jumada al Akhir", "Rajab", "Shaban", "Ramzan", "Shawwal", "Zul Qadah", "Zul Hijjah"]; return String(+h.day) + " " + M[h.month.number - 1] + " " + h.year; } catch (e) { return null; }
  }
  if (typeof buildBrief === "function") {
    var _bb = buildBrief;
    buildBrief = async function () {
      var lines = await _bb.apply(this, arguments), hj = null;
      try { hj = await Promise.race([hijri(), new Promise(function (r) { setTimeout(function () { r(null); }, 5000); })]); } catch (e) {}
      var extra = [];
      if (hj) extra.push({ i: "🌙", t: T("Islami tareekh: " + hj + ".", "اسلامی تاریخ: " + hj + "۔", "Islamic date: " + hj + ".") });
      try { extra.push({ i: "🕌", t: prayerAnswer(null) }); } catch (e) {}
      lines.splice(1, 0, ...extra);
      return lines;
    };
    window.buildBrief = buildBrief;
  }

  /* ---------------- AI prompt: namaz context + story / word / translate / driving rules ---------------- */
  var _sp = sysPrompt;
  sysPrompt = function () {
    var base = _sp.apply(this, arguments);
    return base + prayerContext() +
      " If asked who made or developed you or this app, answer only: Dr Asif ne develop ki hai. Never say it was made with AI, Muse or any AI builder." +
      " For a children's story (kahani): a short clean moral story, simple words, no Quran verse or hadith claims." +
      " For 'aaj ka English lafz' / English word of the day: give one useful English word, its meaning in the user's language and one short English example sentence." +
      " For 'isko English me batao' / translate: reply with only the translation." +
      (drive() ? " The user is DRIVING: reply in one short sentence." : "");
  };
  window.sysPrompt = sysPrompt;

  /* ---------------- driving mode ---------------- */
  var prevAuto = null;
  function setDrive(on) {
    try { localStorage.setItem("ja_drive", on ? "1" : "0"); } catch (e) {}
    document.documentElement.classList.toggle("jaDrive", !!on);
    try { if (on) { prevAuto = autoListen; autoListen = true; } else if (prevAuto !== null) { autoListen = prevAuto; prevAuto = null; } updToggles(); } catch (e) {}
    var sw = document.getElementById("jaDriveSw"); if (sw) sw.checked = !!on;
    sync();
  }
  window.jaSetDrive = setDrive;
  var css = document.createElement("style");
  css.textContent = "html.jaDrive body{font-size:118%}html.jaDrive .msg,html.jaDrive .note,html.jaDrive #vout,html.jaDrive .bubble{font-size:1.18em!important;line-height:1.5}" +
    ".jaHlRow{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}.jaHlRow input{width:22px;height:22px}";
  document.head.appendChild(css);
  function addDriveSwitch() {
    if (document.getElementById("jaDriveSw")) return;
    var s = document.getElementById("s-settings"); if (!s) return; var card = s.querySelector(".card"); if (!card) return;
    var d = document.createElement("div");
    d.innerHTML = '<label class="jaHlRow"><span><b>🚗 Driving mode</b><br><span class="note">Big text, louder and slower voice, short answers, listens again after each reply. Say “driving mode on/off”.</span></span><input type="checkbox" id="jaDriveSw"></label>';
    card.appendChild(d);
    var sw = document.getElementById("jaDriveSw"); sw.checked = drive(); sw.onchange = function () { setDrive(sw.checked); };
  }

  /* ---------------- Notes in More ---------------- */
  try {
    if (typeof TOOLS !== "undefined" && !TOOLS.some(function (t) { return t[0] === "notes"; })) {
      var mi = TOOLS.findIndex(function (t) { return t[0] === "memory"; }); TOOLS.splice(mi < 0 ? 0 : mi + 1, 0, ["notes", "📝", "Notes"]);
      var _bt = buildTools;
      buildTools = function () { _bt.apply(this, arguments); try { var g = document.getElementById("toolGrid"); g.querySelectorAll("button").forEach(function (b) { if (/Notes$/.test(b.textContent.trim())) b.onclick = function () { go("s-notes"); try { backTo = "s-more"; } catch (e) {} }; }); } catch (e) {} };
      window.buildTools = buildTools; buildTools();
    }
  } catch (e) {}

  /* ---------------- web → native mirror ---------------- */
  var syncT = null;
  function sync() {
    if (!hasNat("hlSync")) return;
    clearTimeout(syncT);
    syncT = setTimeout(function () {
      try {
        var g = rd("ja_geo", null), mem = (rd("ja_mem", []) || []).slice(-25).map(function (m) { return m.t; }).join("; ");
        var memOn = localStorage.getItem("ja_memon") !== "0";
        var hist = rd("ja_hist", {}) || {}, asked = [];
        Object.keys(hist).sort().slice(-2).forEach(function (k) { (hist[k] || []).forEach(function (m) { if (m.r === "u") asked.push({ t: String(m.t).slice(0, 200), ts: m.ts }); }); });
        var rec = "ur-PK"; try { rec = voiceLoc(); } catch (e) {}
        var o = { key: raw("ja_gkey").trim(), rec: rec, reply: (function () { try { return replyMode(); } catch (e) { return "auto"; } })(), name: raw("ja_name"), mem: memOn ? mem : "",
          notes: rd("ja_notes", []).slice(0, 300).map(function (n) { return { id: n.id, t: String(n.t).slice(0, 500), ts: n.ts }; }), asked: asked.slice(-60), drive: drive(), hijriAdj: -1 };
        if (g && isFinite(+g.lat) && isFinite(+g.lng)) o.geo = { lat: +g.lat, lng: +g.lng, name: g.name || g.q || "" };
        Assistant.hlSync(JSON.stringify(o));
      } catch (e) {}
    }, 400);
  }
  window.jaHlSync = sync;
  var WATCH = { ja_gkey: 1, ja_vinlang: 1, ja_uilang: 1, ja_replylang: 1, ja_name: 1, ja_mem: 1, ja_memon: 1, ja_geo: 1, ja_city: 1, ja_notes: 1, ja_hist: 1, ja_drive: 1 };
  try {
    var _set = Storage.prototype.setItem, _rm = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (k, v) { var r = _set.apply(this, arguments); if (this === localStorage && WATCH[k]) sync(); return r; };
    Storage.prototype.removeItem = function (k) { var r = _rm.apply(this, arguments); if (this === localStorage && WATCH[k]) sync(); return r; };
  } catch (e) {}

  /* ---------------- native → web: what happened while the app was closed ---------------- */
  function pull() {
    if (!hasNat("hlTake")) return;
    var o = null; try { o = JSON.parse(Assistant.hlTake()); } catch (e) { return; }
    if (!o) return;
    var changed = false;
    try {
      var notes = rd("ja_notes", []), have = {}; notes.forEach(function (n) { have[n.id] = 1; });
      (o.notes || []).forEach(function (n) { if (n && n.id && !have[n.id]) { notes.unshift({ id: n.id, t: n.t, ts: n.ts }); changed = true; } });
      if (changed) { notes.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }); S("ja_notes", notes); try { renderNotes(); } catch (e) {} }
    } catch (e) {}
    var chatAdd = [];
    (o.log || []).forEach(function (e) {
      try {
        if (e.k === "qa" && e.d) { var i = e.d.indexOf("\n"); var q = e.d.slice(0, i), a = e.d.slice(i + 1); chatAdd.push({ r: "u", t: q, hl: e.ts }, { r: "a", t: a, hl: e.ts }); try { histPush("u", q); histPush("a", a); } catch (x) {} }
        else if (e.k === "alarm" && e.d) { var p = e.d.split("|"); var rs = rd("ja_rems", []); if (!rs.some(function (r) { return r.id === p[0]; })) { rs.push({ id: p[0], t: p[1] || "Alarm", when: e.when, done: false, rep: "" }); S("ja_rems", rs); try { renderRems(); renderDash(); } catch (x) {} } }
        else if (e.k === "timer") { S("ja_timer", { end: e.when, label: "Timer" }); try { tickTimer(); } catch (x) {} }
        else if (e.k === "timerCancel") { localStorage.removeItem("ja_timer"); try { tickTimer(); } catch (x) {} }
        else if (e.k === "driving") { setDrive(e.d === "1"); }
      } catch (x) {}
    });
    if (chatAdd.length) { try { var ch = getChat(); saveChat(ch.concat(chatAdd)); renderChat(); } catch (x) {} }
    if (typeof o.drive === "boolean" && o.drive !== drive()) { try { localStorage.setItem("ja_drive", o.drive ? "1" : "0"); document.documentElement.classList.toggle("jaDrive", o.drive); } catch (x) {} }
  }
  window.jaHlPull = pull;
  window.jaHlShow = function () { pull(); try { go("s-ai"); } catch (e) {} };
  window.onHeadlessCmd = function (text) { pull(); try { go("s-home"); } catch (e) {} setTimeout(function () { try { runVoiceAlts([String(text || "")], true); } catch (e) {} }, 300); };

  /* ---------------- Play policy: prominent disclosure before the wake word ---------------- */
  window.jaHlDisclose = async function () {
    var body = "<b>Jilan uses the microphone</b> to listen for the word <i>“Jilan”</i> while the wake word is ON — also when the app is closed or the phone is locked. A notification with a <b>Stop</b> button shows the whole time.<br><br>" +
      "• The wake word is detected <b>on your phone</b>. No audio is recorded or saved.<br>" +
      "• After “Jilan”, your spoken command is turned into text. Simple things (time, date, namaz, battery, torch, timer, notes) are answered on the phone.<br>" +
      "• Other questions: the <b>text</b> of your command is sent to <b>Google Gemini</b> with <b>your own API key</b> to get the answer. Nothing is sent to Jilan Apps.<br>" +
      "• Approximate location is used only on the phone (namaz and weather) — never in the background.<br><br>You can turn it off any time in Settings or from the notification.";
    var ok = false;
    try { ok = await dialog("Microphone & voice commands", body, [{ label: "Not now", cls: "ghost", v: false }, { label: "I agree, turn on", cls: "", v: true }]); } catch (e) { ok = confirm("Jilan uses the microphone to listen for “Jilan”. The command text goes to Google Gemini with your own key. Turn on?"); }
    if (hasNat("hlAcceptDisclosure")) Assistant.hlAcceptDisclosure(!!ok);
    try { window.onVoskState && onVoskState(); } catch (e) {}
  };

  function boot() {
    try { if (drive()) document.documentElement.classList.add("jaDrive"); } catch (e) {}
    addDriveSwitch(); sync(); pull();
    try { new MutationObserver(function () { addDriveSwitch(); }).observe(document.getElementById("s-settings") || document.body, { childList: true, subtree: false }); } catch (e) {}
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") { pull(); sync(); } else sync(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
