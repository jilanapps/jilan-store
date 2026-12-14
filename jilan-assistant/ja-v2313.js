/* ja-v2313.js — 2026-12-12 (web 2.3.13, loaded LAST)
   Dr Asif 2026-12-12: "Iska data auto update kiu ni hota" / "jab isy koi chiz na mil rahi ho to isy
   waiting me kehna chahiye k falah sahab thora sa wait kary main dekh rahi hu" / "Or dhund k live batana chahiye".
   1. Own data auto-updates: info.json (websites) + app-store/apps.json (all apps, versions, links) are fetched
      at start (cached on the phone, built-in fallback) and added to the AI prompt.
   2. Live search when needed: if the AI is not sure (it answers NEEDSEARCH or says it has no live data),
      the question is asked again with Google Search on the user's own key. Sources show under the answer.
   3. Waiting line: during a live search (or a slow answer) the app shows — and in voice chat says —
      "<name> sahab, thora sa wait karein, main dekh rahi hoon…".
   4. "jilanapps.com kholo" / "business website kholo" / "jilan app store kholo" opens the site. */
(function () {
  "use strict";
  var WEBV = "2.3.13";
  window.JA_WEBV = WEBV;
  function verLine() { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} }
  [900, 2600, 6000, 10000].forEach(function (t) { setTimeout(verLine, t); });

  var BASE = "https://jilanapps.github.io/jilan-store/";
  var DEF_INFO = { sites: [
    { id: "home", name: "jilanapps.com", url: "https://jilanapps.com", about: "Main official website of Jilan Apps Official", keys: ["jilanapps.com", "jilanapps", "jilan apps official", "jilan apps dot com", "jilan apps com", "jilan apps website", "official website", "zilaan apps", "zilan apps", "jilaan apps", "jeelan apps", "jio app official"] },
    { id: "business", name: "Business website", url: "https://jilanapps.com", about: "Services, packages, apps and websites for businesses", keys: ["business website", "business site", "business page"] },
    { id: "apps", name: "Jilan App Store", url: BASE + "app-store/", about: "All Jilan apps to download", keys: ["jilan app store", "jilan apps store", "jilan store apps", "apps store"] },
    { id: "shop", name: "Jilan Online Shopping Store", url: BASE, about: "Online shopping store", keys: ["shopping store", "online store", "online shopping", "jilan store"] },
    { id: "channel", name: "Jilan Apps Official WhatsApp channel", url: "https://whatsapp.com/channel/0029VbDiXrS6rsR0hcipTa1K", about: "WhatsApp channel for new apps and updates", keys: ["whatsapp channel"] }
  ] };
  function jget(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- 1. auto-updating data ---------- */
  function info() { var i = jget("ja_info_v1"); return i && i.d && Array.isArray(i.d.sites) && i.d.sites.length ? i.d : DEF_INFO; }
  function apps() { var a = jget("ja_apps_v1"); return a && Array.isArray(a.d) ? a.d : []; }
  var fetching = false;
  async function refresh(force) {
    if (fetching || !navigator.onLine) return; fetching = true;
    try {
      var i = jget("ja_info_v1"), a = jget("ja_apps_v1"), now = Date.now(), SIX = 6 * 3600e3;
      if (force || !i || now - (i.t || 0) > SIX) {
        try {
          var r = await fetch("info.json?t=" + Math.floor(now / 600000), { cache: "no-cache" });
          if (r.ok) { var d = await r.json(); if (d && Array.isArray(d.sites) && d.sites.length) jset("ja_info_v1", { t: now, d: d }); }
        } catch (e) {}
      }
      if (force || !a || now - (a.t || 0) > SIX) {
        try {
          var r2 = await fetch(BASE + "app-store/apps.json?t=" + Math.floor(now / 600000), { cache: "no-cache" });
          if (r2.ok) {
            var j = await r2.json(), list = (j && j.apps) || (Array.isArray(j) ? j : []);
            var small = list.filter(function (x) { return x && x.name; }).map(function (x) {
              return { n: String(x.name).slice(0, 60), v: String(x.versionName || x.version || ""), c: String(x.category || ""), w: String(x.web || x.apk || ""), d: String(x.desc || "").slice(0, 160) };
            });
            if (small.length) jset("ja_apps_v1", { t: now, d: small });
          }
        } catch (e) {}
      }
    } finally { fetching = false; }
  }
  setTimeout(function () { refresh(false); }, 1500);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(false); });
  window.addEventListener("online", function () { refresh(false); });
  window.jaRefreshInfo = function () { return refresh(true); };

  function norm(s) { return String(s || "").toLowerCase().replace(/[\u064B-\u065F]/g, "").replace(/\s+/g, " ").trim(); }
  function appsFor(q) {
    var s = " " + norm(q).replace(/[^a-z0-9\u0600-\u06FF ]+/g, " ") + " ", out = [];
    apps().forEach(function (x) {
      var n = norm(x.n).replace(/[^a-z0-9\u0600-\u06FF ]+/g, " ").trim(); if (!n) return;
      var words = n.split(" ").filter(function (w) { return w.length > 2 && !/^(jilan|app|apps|the|and|for|pro|lite)$/.test(w); });
      if (s.indexOf(" " + n + " ") >= 0 || (words.length && words.every(function (w) { return s.indexOf(" " + w + " ") >= 0 || s.indexOf(" " + w) >= 0; }))) out.push(x);
    });
    return out.slice(0, 5);
  }
  var noNeed = false, curLive = false;
  try {
    var _sp = sysPrompt;
    sysPrompt = function (q) {
      var base = _sp.apply(this, arguments), inf = info(), al = apps(), add = "";
      add += "\n\nLATEST OFFICIAL INFO (auto-updated; these links replace any older link above): " +
        inf.sites.map(function (x) { return x.name + " (" + (x.about || "") + "): " + x.url; }).join(" | ") + ".";
      add += " Main official website of Jilan Apps Official is https://jilanapps.com — give it when the user asks for the Jilan Apps Official / company / main website (speech may mishear it as Zilaan Apps, Jalal Apps, Jio app official).";
      add += " To OPEN one of these websites for the user, start your reply with ONE line exactly like: ACTION {\"action\":\"url\",\"url\":\"<one of the links above>\"} then one short sentence.";
      if (al.length) {
        /* web 2.3.14 (speed): the full app-name list (~219 names) goes only with app/store questions;
           normal chat answers start much faster without it. Mentioned-app details still always included. */
        var appQ = /\b(app|apps|store|download|install|link|website|site|jilan)\b|ایپ|اسٹور|ڈاؤن لوڈ|لنک/i.test(String(q || ""));
        if (appQ) add += " The Jilan App Store (" + (inf.sites.filter(function (x) { return x.id === "apps"; })[0] || {}).url + ") currently has " + al.length + " apps: " + al.map(function (x) { return x.n; }).join(", ") + ".";
        var hit = appsFor(q || "");
        if (hit.length) add += " Details of apps mentioned now: " + hit.map(function (x) { return x.n + " v" + x.v + " — " + x.d + " Link: " + x.w; }).join(" || ") + ". When asked for an app's link give its Link above.";
      }
      if (!curLive && !noNeed) add += " LIVE SEARCH: if the latest message needs current, recent, local or specific real-world facts (news, prices, rates, schedules, results, a business, a person, a place, anything after your training) and you are not sure, reply with exactly the single word NEEDSEARCH and nothing else — the app will then search Google live for you. Never use NEEDSEARCH for chat, greetings, religion basics, maths, writing, translation, this app's own features or the official info above.";
      if (noNeed) add += " Live search is not available right now: answer from your own knowledge and say briefly that it may not be the latest.";
      return base + add;
    };
    window.sysPrompt = sysPrompt;
  } catch (e) {}

  /* ---------- 4. open our websites ---------- */
  var OPEN_RE = /\b(open|kholo|khol|kholna|khol do|khol dein|chalao|chala do|dikhao|dikha do|le jao|visit|par jao|pe jao)\b|کھول|اوپن|دکھاؤ|چلاؤ/i;
  function siteFor(text) {
    var s = norm(text).replace(/\s*\.\s*com\b/g, ".com"), best = null, bl = 0;
    info().sites.forEach(function (x) { (x.keys || []).forEach(function (k) { k = norm(k); if (k && s.indexOf(k) >= 0 && k.length > bl) { best = x; bl = k.length; } }); });
    if (!best && /\b(j|z|g)(ee|i|ii|ia|e)+l+a+a*n\s*apps?\s*(official|\.?\s*com|dot com)/.test(s)) best = info().sites[0];
    return best;
  }
  function openUrl(u) {
    try { if (typeof hasBridge === "function" && hasBridge() && N.fn("openUrl")) { N.call("openUrl", u); return true; } } catch (e) {}
    try { window.open(u, "_blank"); return true; } catch (e) { return false; }
  }
  function allowed(u) { u = String(u || ""); return info().sites.some(function (x) { return x.url === u || u.indexOf(x.url) === 0; }) || u.indexOf(BASE) === 0 || /^https:\/\/jilanapps\.com(\/|$)/.test(u); }
  function lang(t) {
    t = String(t || "");
    if (/[\u0600-\u06FF]/.test(t)) return "ur";
    if (/\b(hai|hay|hy|ka|ki|ke|ko|mein|me|main|aap|ap|kya|kia|karo|kro|kar|nahi|nai|kab|kaise|batao|btao|kholo|khol|hoon|hun|raha|rahi|wala|wali|abhi|aur|se|pe|par|bhi|kuch|koi|kaun|kahan|kyun|chahiye|sahab|dikhao|chalao|sawal|kaisa|kesa|theek|thik|acha|achha|yaar|jee|ji|bata|zara)\b/i.test(t)) return "ru";
    return "en";
  }
  function P(l, ur, ru, en) { return l === "ur" ? ur : l === "ru" ? ru : en; }
  function openSiteReply(site, text) {
    var l = lang(text), ok = openUrl(site.url);
    var msg = ok ? P(l, "یہ لیجیے، " + site.name + " کھل رہی ہے۔", "Ye lijiye, " + site.name + " khul rahi hai.", "Here you go, opening " + site.name + ".")
                 : P(l, site.name + " کا لنک:", site.name + " ka link:", site.name + " link:");
    return { msg: msg, url: site.url };
  }
  try {
    var _pi = JA.parseIntent;
    JA.parseIntent = function (raw, ctx) {
      try { var t = String(raw || ""); if (OPEN_RE.test(t)) { var st = siteFor(t); if (st) return { k: "jaSite", site: st, raw: t }; } } catch (e) {}
      return _pi.apply(this, arguments);
    };
  } catch (e) {}
  try {
    var _ri = runIntent;
    runIntent = function (it, raw, out) {
      if (it && it.k === "jaSite") {
        var r = openSiteReply(it.site, raw || it.raw);
        try { out && out("🌐 " + esc(r.msg) + ' <a href="#" data-u="' + esc(r.url) + '">' + esc(r.url) + "</a>"); } catch (e) {}
        try { nspeak(r.msg); } catch (e) {}
        try { if (convo.on) convoAfterSpeak(); } catch (e) {}
        try { var b = document.querySelectorAll('a[data-u="' + r.url + '"]'); b.forEach(function (a) { a.onclick = function (ev) { ev.preventDefault(); openUrl(r.url); }; }); } catch (e) {}
        return true;
      }
      return _ri.apply(this, arguments);
    };
    window.runIntent = runIntent;
  } catch (e) {}
  try {
    var _act = jaDoAction;
    jaDoAction = function (js) {
      var a = null; try { a = JSON.parse(js); } catch (e) {}
      var kind = a ? String(a.action || "").toLowerCase() : "";
      if (a && (kind === "url" || kind === "website" || kind === "site" || kind === "link")) {
        var u = String(a.url || a.link || "").trim();
        if (!allowed(u)) return u ? "🔗 " + u : "";
        openUrl(u); return "🌐 " + u;
      }
      return _act.apply(this, arguments);
    };
    window.jaDoAction = jaDoAction;
  } catch (e) {}

  /* ---------- 3. waiting line ---------- */
  var cur = null; // state of the question being answered
  function waitLine(q) {
    var nm = ""; try { nm = (typeof userName === "function" ? userName() : "") || ""; } catch (e) {}
    nm = String(nm).trim().split(/\s+/).slice(0, 3).join(" ");
    var l = lang(q), hon = nm && !/\b(sahab|sahib|sb|ji|jee)$/i.test(nm);
    if (l === "ur") return (nm ? nm + (hon ? " صاحب" : "") + "، " : "") + "تھوڑا سا انتظار کریں، میں دیکھ رہی ہوں…";
    if (l === "ru") return (nm ? nm + (hon ? " sahab" : "") + ", t" : "T") + "hora sa wait karein, main dekh rahi hoon…";
    return (nm ? nm + ", p" : "P") + "lease wait a moment, I'm checking…";
  }
  function announce(st) {
    if (!st || st.ann) return; st.ann = true;
    var line = waitLine(st.q);
    try { if (typeof st.chunk === "function") st.chunk(line); } catch (e) {}
    try { if (window.__vc && window.__vc.on && typeof nspeak === "function") nspeak(line); } catch (e) {}
  }
  window.jaWaitLine = waitLine;

  /* ---------- 2. live search when the AI is not sure ---------- */
  var UNSURE_RE = /(don'?t|do not|cannot|can'?t) (have )?(access to )?(real[- ]?time|live|current|up[- ]to[- ]date|the latest)|my (knowledge|training) (cut-?off|data)|as of my last (update|training)|i (cannot|can'?t|am unable to) (browse|search the (web|internet))|mere paas (live|real ?time|taaza|tazah)|میرے پاس (تازہ|لائیو)/i;
  function txtOf(r) { var c = r && r.j && r.j.candidates && r.j.candidates[0]; return c && c.content && c.content.parts ? c.content.parts.filter(function (p) { return !p.thought; }).map(function (p) { return p.text || ""; }).join("") : ""; }
  function isNeed(r) { var t = txtOf(r).trim(); return /^\W*NEEDSEARCH/i.test(t) || (t.length < 400 && UNSURE_RE.test(t)); }
  var NEED_PART = /^\s*N(E(E(D(S(E(A(R(C(H)?)?)?)?)?)?)?)?)?\W*$/i;
  try {
    var _gc = geminiCall2;
    geminiCall2 = async function (contents, model, live, q, noThink) {
      var self = this, args = arguments, st = cur, keep = window.aiOnChunk, slowT = null, got = false;
      if (st && keep && !st.chunk) st.chunk = keep;
      if (live && st) announce(st);
      if (keep) window.aiOnChunk = function (t) { if (!live && NEED_PART.test(String(t || ""))) return; if (String(t || "").trim()) { got = true; clearTimeout(slowT); } try { keep(t); } catch (e) {} };
      if (!live && st && !st.ann) slowT = setTimeout(function () { if (!got) announce(st); }, 4500);
      var r, pl = curLive; curLive = !!live;
      try { r = await _gc.apply(self, args); } finally { window.aiOnChunk = keep; clearTimeout(slowT); curLive = pl; }
      if (live && st && r && !r.ok && (r.status === 429 || r.status === 400 || r.status === 403)) st.liveFail = true;
      if (live || noNeed || !r || !r.ok || !isNeed(r)) return r;
      if (st && st.liveFail) { noNeed = true; try { var rx = await _gc.call(self, contents, model, false, q, noThink); if (rx && rx.ok && txtOf(rx).trim()) return rx; } catch (e) {} finally { noNeed = false; } return r; }
      // the AI is not sure -> search Google live (user's own key), with the waiting line
      if (st) announce(st);
      var r2 = null, r3 = null;
      curLive = true;
      try { if (keep) window.aiOnChunk = function (t) { try { keep(t); } catch (e) {} }; r2 = await _gc.call(self, contents, model, true, q, noThink); } catch (e) { r2 = null; } finally { window.aiOnChunk = keep; curLive = pl; }
      if (r2 && r2.ok && txtOf(r2).trim() && !/^\W*NEEDSEARCH/i.test(txtOf(r2))) return r2;
      noNeed = true;
      try { r3 = await _gc.call(self, contents, model, false, q, noThink); } catch (e) { r3 = null; } finally { noNeed = false; }
      if (r3 && r3.ok && txtOf(r3).trim() && !/^\W*NEEDSEARCH/i.test(txtOf(r3))) return r3;
      return r2 && !r2.ok ? r2 : (r3 || r2 || r);
    };
  } catch (e) {}

  /* ---------- aiAsk: open-site shortcut, question state, sources under voice/home answers ---------- */
  function addSrc(src, text) {
    if (!src || !src.length) return;
    var head = String(text || "").replace(/^[\s\S]{0,4}?(?=\S)/, "").slice(0, 18);
    var pick = [];
    var vc = document.querySelectorAll(".cv.a"); if (vc.length) pick.push(vc[vc.length - 1]);
    var hc = document.querySelectorAll("#homeChat .msg.a"); if (hc.length) pick.push(hc[hc.length - 1]);
    pick.forEach(function (b) {
      if (!b || b.getAttribute("data-jsrc") || b.classList.contains("err")) return;
      if (head && (b.textContent || "").indexOf(head.slice(0, 12)) < 0) return;
      b.setAttribute("data-jsrc", "1");
      var s = document.createElement("div"); s.className = "srcs";
      s.innerHTML = "🔎 " + src.slice(0, 4).map(function (x, k) { return '<a href="#" data-u="' + esc(x.u) + '">' + (k + 1) + ". " + esc(String(x.t || x.u).slice(0, 40)) + "</a>"; }).join(" · ");
      s.querySelectorAll("a").forEach(function (a) { a.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); openUrl(a.getAttribute("data-u")); }; });
      b.appendChild(s);
    });
  }
  try {
    var _ask = window.aiAsk || aiAsk;
    window.aiAsk = aiAsk = async function (text, img) {
      if (!img && text && OPEN_RE.test(text)) {
        var st0 = siteFor(text);
        if (st0) {
          var o = openSiteReply(st0, text), out = "🌐 " + o.msg + "\n" + o.url;
          try { var ch = getChat(); ch.push({ r: "u", t: text }); ch.push({ r: "a", t: out }); saveChat(ch); histPush("u", text); histPush("a", out); } catch (e) {}
          return { text: out, speak: o.msg };
        }
      }
      var st = { q: String(text || ""), ann: false, chunk: null }, prev = cur; cur = st;
      var r;
      try { r = await _ask.apply(this, arguments); } finally { cur = prev; }
      try {
        var last = getChat().slice(-1)[0];
        if (r && !r.err && last && last.r === "a" && last.src && last.src.length) { r.src = last.src; var tx = r.text; setTimeout(function () { addSrc(last.src, tx); }, 60); setTimeout(function () { addSrc(last.src, tx); }, 700); }
      } catch (e) {}
      return r;
    };
  } catch (e) {}
})();
