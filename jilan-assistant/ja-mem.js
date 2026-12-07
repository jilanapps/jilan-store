/* v2.3.5: Memory upgrade — remembers every durable fact from each chat (no extra Google call),
   saves reports / documents (photo or PDF) on this phone with a short summary, recalls them later,
   "Meri baatein" page with delete each / delete all. Everything stays on this phone only;
   a report is sent to Google Gemini only when the user sends it, so Gemini can read it. */
(function () {
  "use strict";
  var MEM_CAP = 1000, REP_CAP = 300, IDX = "ja_repidx", NOTICE = "ja_rep_notice";
  function $id(i) { return document.getElementById(i); }
  function rd(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function wr(k, v) { try { if (typeof S === "function") return S(k, v); localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function mkid() { return Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function norm(s) { return String(s || "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim(); }
  function isOn() { return localStorage.getItem("ja_memon") !== "0"; }
  function tst(m, k) { try { toast(m, k || "ok"); } catch (e) {} }

  /* ---------- language: from the user's own words, else app language ---------- */
  var ROMAN = /\b(hai|hain|kya|kia|mera|meri|mere|mujhe|aap|ap|ko|ki|ka|ke|se|me|mein|kar|karo|do|dikhao|dikha|batao|bata|thi|tha|kitni|kitna|wo|woh|ye|yeh|nahi|ni|hy|hay)\b/i;
  function langOf(t) {
    t = String(t || "");
    if (/[\u0600-\u06FF]/.test(t)) return "ur";
    if (ROMAN.test(t)) return "ru";
    if (t.trim()) return "en";
    var u = localStorage.getItem("ja_uilang") || ""; return u === "ur" ? "ur" : u === "ru" ? "ru" : "en";
  }
  function P(l, en, ru, ur) { return l === "ur" ? ur : l === "ru" ? ru : en; }
  function uiL() { var u = localStorage.getItem("ja_uilang") || localStorage.getItem("ja_lang") || ""; return /^ur/.test(u) ? "ur" : /^ru/.test(u) ? "ru" : "en"; }

  /* ---------- 1) facts: bigger memory, update instead of duplicate ---------- */
  function facts() { return rd("ja_mem", []) || []; }
  function similar(a, b) {
    var x = norm(a), y = norm(b); if (!x || !y) return false;
    return x === y || (x.length > 12 && y.includes(x)) || (y.length > 12 && x.includes(y));
  }
  var addFact = function (t, src) {
    t = String(t || "").trim().replace(/\s+/g, " ").slice(0, 240); if (t.length < 3) return false;
    var a = facts(); if (a.some(function (m) { return similar(m.t, t); })) return false;
    a.push({ id: mkid(), t: t, ts: Date.now(), src: src || "you" });
    if (a.length > MEM_CAP) a = a.slice(-MEM_CAP);
    return wr("ja_mem", a) !== false;
  };
  try { memAdd = addFact; window.memAdd = addFact; } catch (e) {}
  function updFact(oldT, newT) {
    newT = String(newT || "").trim().slice(0, 240); if (newT.length < 3) return false;
    var a = facts(), on = norm(oldT), best = -1, bs = 0;
    a.forEach(function (m, i) {
      var n = norm(m.t); if (n === on) { best = i; bs = 99; return; }
      var w = on.split(" ").filter(function (x) { return x.length > 2; }), hit = w.filter(function (x) { return n.indexOf(x) >= 0; }).length;
      var s = w.length ? hit / w.length : 0; if (s > bs) { bs = s; best = i; }
    });
    if (best >= 0 && bs >= 0.6) { a[best].t = newT; a[best].ts = Date.now(); a[best].src = "auto"; return wr("ja_mem", a) !== false; }
    return addFact(newT, "auto");
  }
  function forgetFact(t) { var a = facts(), b = a.filter(function (m) { return !similar(m.t, t); }); if (b.length !== a.length) wr("ja_mem", b); return a.length - b.length; }
  var STOP = new Set("the a an my of is are was to that this about and me i you your ke ki ka ko hai hain mera meri mere wali wala baat se par me mein kya kia tha thi".split(" "));
  function words(q) { return norm(q).split(" ").filter(function (x) { return x.length > 2 && !STOP.has(x); }); }
  var memFP = function (q) {
    if (!isOn()) return [];
    var a = facts(); if (a.length <= 60) return a.map(function (m) { return m.t; });
    var w = words(q), now = Date.now();
    return a.map(function (m, i) {
      var n = norm(m.t), s = w.filter(function (x) { return n.indexOf(x) >= 0; }).length;
      if (/\b(name|named|son|daughter|wife|husband|mother|father|brother|sister|lives|works|born|allerg|diabet|pressure)\b/i.test(m.t)) s += 0.7;
      if (now - m.ts < 7 * 864e5) s += 0.4;
      return { t: m.t, s: s, i: i };
    }).sort(function (x, y) { return y.s - x.s || y.i - x.i; }).slice(0, 60).map(function (x) { return x.t; });
  };
  try { memForPrompt = memFP; window.memForPrompt = memFP; } catch (e) {}

  /* ---------- 2) reports: list + summary in localStorage, file in IndexedDB ---------- */
  function idx() { return rd(IDX, []) || []; }
  function saveIdx(a) { return wr(IDX, a.slice(-REP_CAP)); }
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      try { var r = indexedDB.open("ja_reports", 1); r.onupgradeneeded = function () { r.result.createObjectStore("files", { keyPath: "id" }); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; } catch (e) { rej(e); }
    });
    return dbp;
  }
  function tx(mode, fn) { return db().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction("files", mode), s = t.objectStore("files"), out = fn(s); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error); }; }); }); }
  function fileGet(id) { return tx("readonly", function (s) { return s.get(id); }); }
  function filePut(o) { return tx("readwrite", function (s) { s.put(o); }); }
  function fileDel(id) { return tx("readwrite", function (s) { s.delete(id); }); }
  function fileClear() { return tx("readwrite", function (s) { s.clear(); }); }
  function fileKeys() { return tx("readonly", function (s) { return s.getAllKeys(); }); }
  function thumbOf(data, mime) {
    return new Promise(function (res) {
      if (!/^image\//.test(mime || "")) return res("");
      var im = new Image();
      im.onload = function () { try { var sc = Math.min(1, 160 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.7)); } catch (e) { res(""); } };
      im.onerror = function () { res(""); }; im.src = "data:" + mime + ";base64," + data;
    });
  }
  async function saveReport(o, img) {
    var id = mkid(), a = idx();
    var rec = { id: id, ts: Date.now(), title: String(o.title || "Report").slice(0, 80), date: /^\d{4}-\d{2}-\d{2}$/.test(o.date || "") ? o.date : "", kind: String(o.kind || "other").slice(0, 20), sum: String(o.summary || "").slice(0, 1500), mime: img ? img.mime : "", file: false };
    if (img && img.data) {
      try { rec.thumb = await thumbOf(img.data, img.mime); await filePut({ id: id, mime: img.mime, data: img.data }); rec.file = true; } catch (e) { rec.file = false; }
    }
    a.push(rec); saveIdx(a); return rec;
  }
  async function delReport(id) { saveIdx(idx().filter(function (r) { return r.id !== id; })); try { await fileDel(id); } catch (e) {} }
  async function delAllReports() { wr(IDX, []); try { await fileClear(); } catch (e) {} }
  async function reconcile() { try { var keep = {}; idx().forEach(function (r) { keep[r.id] = 1; }); var ks = await fileKeys(); for (var i = 0; i < ks.length; i++) if (!keep[ks[i]]) await fileDel(ks[i]); } catch (e) {} }
  window.jaReports = { list: idx, get: fileGet, del: delReport, delAll: delAllReports };

  var REP_RE = /\b(reports?|test|tests|lab|sugar|glucose|cbc|hb|hba1c|cholesterol|bp|pressure|thyroid|tsh|urine|ultrasound|usg|scan|x-?ray|mri|ct|ecg|prescription|nuskha|nuskhe|parchi|medicine|dawai|dawa|bill|receipt|result|results|marks|card)\b|رپورٹ|ٹیسٹ|شوگر|نسخہ|پرچی|دوائی|الٹرا|ایکسرے|بل|رزلٹ/i;
  function scoreReps(q) {
    var w = words(q), a = idx();
    return a.map(function (r, i) {
      var n = norm(r.title + " " + r.kind + " " + r.sum + " " + r.date), s = w.filter(function (x) { return n.indexOf(x) >= 0; }).length;
      if (norm(r.title).split(" ").some(function (x) { return x.length > 2 && w.indexOf(x) >= 0; })) s += 1;
      return { r: r, s: s, i: i };
    }).sort(function (x, y) { return y.s - x.s || y.i - x.i; });
  }
  function repsForPrompt(q) {
    if (!isOn()) return "";
    var a = idx(); if (!a.length) return "";
    var sc = scoreReps(q), pick = sc.filter(function (x) { return x.s > 0; }).slice(0, 3).map(function (x) { return x.r; });
    if (!pick.length && REP_RE.test(q)) pick = a.slice(-3).reverse();
    var list = a.slice(-30).reverse().map(function (r) { return "- " + r.title + (r.date ? " (" + r.date + ")" : "") + " [saved " + new Date(r.ts).toISOString().slice(0, 10) + "]"; }).join("\n");
    var full = pick.map(function (r) { return "### " + r.title + (r.date ? " — date " + r.date : "") + " (saved " + new Date(r.ts).toISOString().slice(0, 10) + ")\n" + r.sum; }).join("\n\n");
    return "\n\nReports and documents the user saved earlier on this phone (" + a.length + " total, newest first):\n" + list + (full ? "\n\nDetails of the most relevant saved reports (use these exact values when the user asks; say which report and date you used):\n" + full : "");
  }

  /* ---------- 3) system prompt: accuracy + memory instructions + recalled reports ---------- */
  var curImg = null;
  if (typeof sysPrompt === "function") {
    var _sp = sysPrompt;
    sysPrompt = function (q) {
      var base = _sp.apply(this, arguments);
      try {
        var qq = String(q || window.__jaLastQ || "");
        base += "\n\nAccuracy: give correct, checked answers. If you are not sure, or the fact may have changed (news, prices, rules, dates, sports, people in office), use Google Search when it is available; if you still are not sure say so plainly (e.g. \"mujhe yaqeen nahi\") — never invent facts, numbers, names, references, Quran verses or hadith. For deeni masail give the reference (Quran surah:ayah or the hadith book and number) and suggest asking a reliable aalim for a personal masla. For medicines and health: general information only, no diagnosis, no prescriptions; end with \"doctor se mashwara karein\" in the user's language.";
        if (isOn()) {
          base += "\n\nMemory: if the user's latest message tells you a NEW durable fact about themselves or their family (name, relatives and their names, age, work, city, likes/dislikes, routines, important dates, health conditions, medicines they take, plans), or changes a known fact, add at the very end of your reply ONE extra line exactly like: REMEMBER {\"add\":[\"User's son is named Ali.\"],\"update\":[{\"old\":\"exact known fact\",\"new\":\"corrected fact\"}],\"forget\":[]} — short English third-person sentences; leave out empty lists; skip the line completely when there is nothing new. Do not put report values in REMEMBER. Never mention this line to the user.";
          base += repsForPrompt(qq);
          if (curImg) {
            base += "\n\nThe user attached a " + (/pdf/.test(curImg) ? "PDF document" : "picture") + ". If it is a personal document with data — medical or lab report, ultrasound/X-ray report, prescription, bill, receipt, result card, or any table of the user's data (not a normal photo of people, places or things) — read it carefully and, after your normal reply, add at the very end ONE line exactly like: REPORT {\"title\":\"short title e.g. Blood sugar test\",\"date\":\"YYYY-MM-DD from the document or empty\",\"kind\":\"lab|prescription|ultrasound|xray|bill|other\",\"summary\":\"every key value with units and normal range, test or medicine names with dose, lab/doctor name, patient name/age if shown — plain English, max 900 characters\"}. The app saves it on the phone so the user can ask about it later. For medical documents explain simply, give no diagnosis, and end your normal reply with \"doctor se mashwara karein\" in the user's language. Never mention the REPORT line to the user.";
          }
        }
      } catch (e) {}
      return base;
    };
    window.sysPrompt = sysPrompt;
  }

  /* ---------- control lines ---------- */
  var CTRL = /^[ \t>*`]*(REMEMBER|REPORT)\s*:?\s*(\{.*\})\s*`*\s*$/gm;
  function strip(t) { return String(t || "").replace(CTRL, "").replace(/\n?[ \t]*(REMEMBER|REPORT)\s*:?\s*\{[^\n]*$/, "").replace(/\n\s*(R|RE|REM|REME|REMEM|REMEMB|REMEMBE|REP|REPO|REPOR)\s*$/, "").replace(/\n{3,}/g, "\n\n").trim(); }
  function parse(t) {
    var out = { rem: [], rep: [] }, m; CTRL.lastIndex = 0;
    while ((m = CTRL.exec(String(t || "")))) { try { var o = JSON.parse(m[2]); (m[1] === "REPORT" ? out.rep : out.rem).push(o); } catch (e) {} }
    return out;
  }
  function applyRemember(list) {
    var n = 0;
    list.forEach(function (o) {
      (o.add || []).slice(0, 6).forEach(function (f) { if (typeof f === "string" && addFact(f, "auto")) n++; });
      (o.update || []).slice(0, 4).forEach(function (u) { if (u && u.new && updFact(u.old || "", u.new)) n++; });
      (o.forget || []).slice(0, 4).forEach(function (f) { if (typeof f === "string") n += forgetFact(f) ? 1 : 0; });
    });
    return n;
  }
  /* the old separate memory call is skipped when the reply already carried REMEMBER */
  if (typeof memExtract === "function") {
    var _mx = memExtract;
    var nmx = function (u, ans) { if (/(^|\n)\s*REMEMBER\s*:?\s*\{/.test(String(ans || "")) || window.__jaRemDone) return; return _mx.apply(this, arguments); };
    try { memExtract = nmx; window.memExtract = nmx; } catch (e) {}
  }
  function cleanStores(raw, clean) {
    try {
      var ch = getChat(), ch2 = false;
      for (var i = ch.length - 1; i >= 0 && i >= ch.length - 4; i--) if (ch[i].r === "a" && /(REMEMBER|REPORT)\s*:?\s*\{/.test(ch[i].t || "")) { ch[i].t = strip(ch[i].t) || clean; ch2 = true; }
      if (ch2) saveChat(ch);
    } catch (e) {}
    try {
      var hs = rd("ja_hist", {}), ks = Object.keys(hs).sort(), d = ks[ks.length - 1], ch3 = false;
      if (d) for (var j = hs[d].length - 1; j >= 0 && j >= hs[d].length - 4; j--) if (/(REMEMBER|REPORT)\s*:?\s*\{/.test(hs[d][j].t || "")) { hs[d][j].t = strip(hs[d][j].t); ch3 = true; }
      if (ch3) wr("ja_hist", hs);
    } catch (e) {}
  }

  /* ---------- report viewer ---------- */
  function ensureViewer() {
    if ($id("jaRepView")) return;
    var st = document.createElement("style");
    st.textContent = "#jaRepView{position:fixed;inset:0;z-index:9999;background:var(--bg,#fff);color:var(--tx,#111);display:flex;flex-direction:column;box-sizing:border-box}#jaRepView.hidden{display:none}#jaRepView .hd{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid rgba(127,127,127,.25)}#jaRepView .hd b{flex:1;font-size:16px}#jaRepView .bd{flex:1;overflow:auto;padding:12px 14px}#jaRepView img{max-width:100%;border-radius:10px;display:block;margin:0 auto 12px}#jaRepView .sm{white-space:pre-wrap;line-height:1.6;font-size:14px}#jaRepView .x{border:0;background:transparent;font-size:22px;color:inherit;padding:4px 8px}.jaRepRow{display:flex;gap:10px;align-items:center;padding:10px;border-radius:12px;margin:6px 0;background:rgba(127,127,127,.08)}.jaRepRow .th{width:48px;height:48px;border-radius:8px;object-fit:cover;flex:none;background:rgba(127,127,127,.15);display:flex;align-items:center;justify-content:center;font-size:20px}.jaRepRow .t{flex:1;min-width:0}.jaRepRow .t b{display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jaRepRow .t small{opacity:.7}";
    document.head.appendChild(st);
    var d = document.createElement("div"); d.id = "jaRepView"; d.className = "hidden";
    d.innerHTML = '<div class="hd"><b id="jaRepT"></b><button type="button" class="x" id="jaRepX" aria-label="Close">✕</button></div><div class="bd"><div id="jaRepImg"></div><div class="sm" id="jaRepS"></div><div class="row" style="margin-top:14px"><button type="button" class="btn danger sm" id="jaRepDel"></button></div></div>';
    document.body.appendChild(d);
    $id("jaRepX").onclick = function () { d.classList.add("hidden"); $id("jaRepImg").innerHTML = ""; };
  }
  async function openReport(id) {
    ensureViewer();
    var r = idx().find(function (x) { return x.id === id; }); if (!r) return false;
    var l = uiL(), d = $id("jaRepView");
    $id("jaRepT").textContent = r.title + (r.date ? " · " + r.date : "");
    $id("jaRepS").textContent = r.sum || "";
    $id("jaRepImg").innerHTML = "";
    $id("jaRepDel").textContent = P(l, "Delete this report", "Ye report delete karein", "یہ رپورٹ ڈیلیٹ کریں");
    $id("jaRepDel").onclick = async function () { if (!(await askDel(P(l, "Delete this report?", "Ye report delete karein?", "یہ رپورٹ ڈیلیٹ کریں؟")))) return; await delReport(r.id); d.classList.add("hidden"); renderPage(); tst(P(l, "Deleted", "Delete ho gayi", "ڈیلیٹ ہو گئی")); };
    d.classList.remove("hidden");
    if (r.file) {
      try {
        var f = await fileGet(r.id);
        if (f && /^image\//.test(f.mime)) { var im = document.createElement("img"); im.alt = ""; im.src = "data:" + f.mime + ";base64," + f.data; $id("jaRepImg").appendChild(im); }
        else if (f) { var b = document.createElement("div"); b.className = "note"; b.style.margin = "0 0 12px"; b.textContent = "📄 PDF"; $id("jaRepImg").appendChild(b); }
      } catch (e) {}
    }
    return true;
  }
  window.jaOpenReport = openReport;
  async function askDel(t) { try { return await dialog(t, "", [{ label: P(uiL(), "Cancel", "Cancel", "منسوخ"), cls: "ghost", v: false }, { label: P(uiL(), "Delete", "Delete", "ڈیلیٹ"), cls: "danger", v: true }]); } catch (e) { return confirm(t); } }

  /* ---------- 4) "Meri baatein" — facts + reports on the Memory page ---------- */
  function renderPage() {
    var tool = $id("tool-memory"); if (!tool) return;
    var l = uiL(), c = $id("jaRepCard");
    if (!c) {
      c = document.createElement("div"); c.className = "card"; c.id = "jaRepCard";
      var anchor = $id("memList"); if (anchor && anchor.parentNode === tool) tool.insertBefore(c, anchor.nextSibling); else tool.appendChild(c);
      var top = tool.querySelector(".card"); if (top && !$id("jaMemLocal")) { var n = document.createElement("div"); n.id = "jaMemLocal"; n.className = "note"; n.style.cssText = "margin-top:8px;font-weight:700"; top.appendChild(n); }
    }
    var lo = $id("jaMemLocal"); if (lo) lo.textContent = P(l, "All of this is saved only on your phone.", "Ye sab sirf aap ke phone me save hai.", "یہ سب صرف آپ کے فون میں محفوظ ہے۔");
    var a = idx().slice().reverse();
    var hd = '<h3>📄 ' + h(P(l, "Saved reports", "Saved reports", "محفوظ رپورٹس")) + ' <span class="rt">' + a.length + "</span></h3>";
    hd += '<div class="note">' + h(P(l, "Send a report, prescription or bill photo in AI chat — Jilan reads it, saves it here and remembers it. Ask later, e.g. \"my last sugar report\".", "AI chat me report, nuskha ya bill ki photo bhejein — Jilan parh kar yahan save kar leta hai aur yaad rakhta hai. Baad me poochein, jaise \"meri pichhli sugar report\".", "AI چیٹ میں رپورٹ، نسخہ یا بل کی تصویر بھیجیں — جیلان پڑھ کر یہاں محفوظ کر لیتا ہے۔ بعد میں پوچھیں، جیسے \"میری پچھلی شوگر رپورٹ\"۔")) + "</div>";
    c.innerHTML = hd + '<div id="jaRepList"></div>' + (a.length ? '<div class="row" style="justify-content:center;margin-top:8px"><button type="button" class="btn danger sm" id="jaRepAll">' + h(P(l, "Delete all reports", "Saari reports delete karein", "تمام رپورٹس ڈیلیٹ کریں")) + "</button></div>" : "");
    var list = $id("jaRepList");
    if (!a.length) list.innerHTML = '<div class="note" style="margin-top:8px">' + h(P(l, "No reports saved yet.", "Abhi koi report save nahi.", "ابھی کوئی رپورٹ محفوظ نہیں۔")) + "</div>";
    a.forEach(function (r) {
      var row = document.createElement("div"); row.className = "jaRepRow";
      row.innerHTML = (r.thumb ? '<img class="th" alt="" src="' + h(r.thumb) + '">' : '<span class="th">📄</span>') + '<div class="t"><b>' + h(r.title) + "</b><small>" + h((r.date ? r.date + " · " : "") + new Date(r.ts).toLocaleDateString()) + '</small></div><button type="button" class="iconbtn del" aria-label="Delete">✕</button>';
      row.querySelector(".t").onclick = function () { openReport(r.id); };
      if (row.querySelector("img.th")) row.querySelector("img.th").onclick = function () { openReport(r.id); };
      row.querySelector(".del").onclick = async function () { if (!(await askDel(P(l, "Delete this report?", "Ye report delete karein?", "یہ رپورٹ ڈیلیٹ کریں؟")))) return; await delReport(r.id); renderPage(); tst(P(l, "Deleted", "Delete ho gayi", "ڈیلیٹ ہو گئی")); };
      list.appendChild(row);
    });
    var all = $id("jaRepAll"); if (all) all.onclick = async function () { if (!(await askDel(P(l, "Delete all saved reports?", "Saari saved reports delete karein?", "تمام محفوظ رپورٹس ڈیلیٹ کریں؟")))) return; await delAllReports(); renderPage(); tst(P(l, "All reports deleted", "Saari reports delete ho gayin", "تمام رپورٹس ڈیلیٹ ہو گئیں")); };
  }
  window.jaRenderReports = renderPage;
  if (typeof renderMemory === "function") {
    var _rm = renderMemory;
    var nrm = function () { var r = _rm.apply(this, arguments); try { renderPage(); } catch (e) {} return r; };
    try { renderMemory = nrm; window.renderMemory = nrm; } catch (e) {}
  }
  /* "Delete all memories" now also deletes saved reports — one clear wipe */
  function hookClear() {
    var b = $id("memClear"); if (!b || b.__jaMem) return; b.__jaMem = 1;
    b.onclick = async function () {
      var l = uiL();
      var ok = false; try { ok = await dialog(P(l, "Delete everything Jilan remembers?", "Jilan ki saari yaad delete karein?", "جیلان کی ساری یادداشت ڈیلیٹ کریں؟"), P(l, "All memories, saved reports and conversation history on this phone will be deleted.", "Saari baatein, saved reports aur purani baat-cheet is phone se delete ho jayengi.", "تمام باتیں، محفوظ رپورٹس اور پرانی بات چیت اس فون سے ڈیلیٹ ہو جائیں گی۔"), [{ label: P(l, "Cancel", "Cancel", "منسوخ"), cls: "ghost", v: false }, { label: P(l, "Delete all", "Sab delete", "سب ڈیلیٹ"), cls: "danger", v: true }]); } catch (e) { ok = confirm("Delete all?"); }
      if (!ok) return;
      wr("ja_mem", []); wr("ja_hist", {}); await delAllReports();
      try { renderMemory(); } catch (e) { renderPage(); }
      tst(P(l, "Everything deleted", "Sab delete ho gaya", "سب ڈیلیٹ ہو گیا"));
    };
  }
  /* Settings → "Meri baatein" */
  function settingsCard() {
    if ($id("jaMemSet")) return;
    var km = $id("keyManage"); var card = km && km.closest ? km.closest(".card") : null; if (!card || !card.parentNode) return;
    var l = uiL(), c = document.createElement("div"); c.className = "card"; c.id = "jaMemSet";
    c.innerHTML = "<h3>🧠 " + h(P(l, "My memory", "Meri baatein", "میری باتیں")) + '</h3><div class="note" style="margin-bottom:8px">' + h(P(l, "What Jilan remembers about you and your saved reports. Saved only on this phone.", "Jilan aap ke baare me jo yaad rakhta hai aur aap ki saved reports. Sirf aap ke phone me save hai.", "جیلان آپ کے بارے میں جو یاد رکھتا ہے اور آپ کی محفوظ رپورٹس۔ صرف آپ کے فون میں۔")) + '</div><button type="button" class="btn ghost full" id="jaMemOpen">' + h(P(l, "Open", "Kholein", "کھولیں")) + "</button>";
    card.parentNode.insertBefore(c, card.nextSibling);
    $id("jaMemOpen").onclick = function () { try { backTo = "s-settings"; } catch (e) {} try { go("s-more:memory"); } catch (e) {} setTimeout(renderPage, 200); };
  }

  /* ---------- PDF attach in AI chat (gallery button) ---------- */
  var PDF_ICON = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="10" fill="#e53935"/><text x="32" y="40" font-size="18" font-family="Arial" font-weight="700" fill="#fff" text-anchor="middle">PDF</text></svg>');
  function hookPdf() {
    var g = $id("aiGal"); if (!g || g.__jaPdf) return; g.__jaPdf = 1;
    g.setAttribute("accept", "image/*,application/pdf");
    var old = g.onchange;
    g.onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""))) {
        e.target.value = "";
        if (f.size > 8 * 1024 * 1024) { tst(P(uiL(), "PDF is too big (max 8 MB)", "PDF bohat bari hai (8 MB tak)", "پی ڈی ایف بہت بڑی ہے (8 MB تک)"), "warn"); return; }
        var fr = new FileReader();
        fr.onload = function () { try { aiImage = { data: String(fr.result).split(",")[1] || "", mime: "application/pdf", url: PDF_ICON }; renderAiImg(); tst(P(uiL(), "PDF attached", "PDF lag gayi", "پی ڈی ایف لگ گئی")); } catch (x) {} };
        fr.onerror = function () { tst("Could not read that file", "err"); };
        fr.readAsDataURL(f); return;
      }
      return old ? old.apply(this, arguments) : undefined;
    };
  }

  /* ---------- 5) the chat wrapper: recall, show report, save facts + reports ---------- */
  var SHOW_RE = /\b(dikhao|dikha\s*do|dikhayen|dikhaen|dikhaiye|dikhado|show|open|kholo|khol\s*do)\b|دکھا|کھول/i;
  function firstNoticeIfNeeded(l) {
    if (localStorage.getItem(NOTICE) === "1") return;
    try { localStorage.setItem(NOTICE, "1"); } catch (e) {}
    var msg = P(l, "This report is saved only on your phone. To read it, it is sent to Google Gemini.", "Ye report sirf aap ke phone me save hogi; padhne ke liye Google Gemini ko bheji jati hai.", "یہ رپورٹ صرف آپ کے فون میں محفوظ ہوگی؛ پڑھنے کے لیے گوگل جیمنائی کو بھیجی جاتی ہے۔");
    try { dialog(P(l, "Report saved", "Report save ho gayi", "رپورٹ محفوظ ہو گئی"), msg, [{ label: "OK", v: true }]); } catch (e) { tst(msg); }
  }
  if (typeof aiAsk === "function") {
    var prev = window.aiAsk || aiAsk;
    var ask = async function (text, img) {
      var l = langOf(text), t = String(text || "");
      window.__jaLastQ = t;
      /* "wo prescription dikhao" → open the saved file, no Google call */
      if (!img && isOn() && SHOW_RE.test(t) && REP_RE.test(t) && idx().length) {
        var best = scoreReps(t)[0].r, line = P(l, "Here is your saved report: ", "Ye rahi aap ki saved report: ", "یہ رہی آپ کی محفوظ رپورٹ: ") + best.title + (best.date ? " (" + best.date + ")" : "");
        try { var ch = getChat(); ch.push({ r: "u", t: t }); ch.push({ r: "a", t: line }); saveChat(ch); } catch (e) {}
        setTimeout(function () { openReport(best.id); }, 250);
        return { text: line, speak: line };
      }
      curImg = img ? (img.mime || "image/jpeg") : null;
      window.__jaRemDone = false;
      var oc = window.aiOnChunk;
      if (typeof oc === "function") window.aiOnChunk = function (x) { return oc.call(this, strip(x)); };
      var r;
      try { r = await prev.apply(this, arguments); }
      finally { curImg = null; if (typeof oc === "function" && window.aiOnChunk !== oc) window.aiOnChunk = oc; }
      try {
        if (r && typeof r.text === "string" && /(REMEMBER|REPORT)\s*:?\s*\{/.test(r.text)) {
          var raw = r.text, p = parse(raw), clean = strip(raw);
          r.text = clean; if (r.speak) r.speak = strip(r.speak).replace(/[*#_`>]/g, "");
          window.__jaRemDone = true;
          cleanStores(raw, clean);
          if (isOn()) {
            var n = applyRemember(p.rem);
            if (n) tst("🧠 " + P(uiL(), "Remembered (My memory)", "Yaad rakh liya (Meri baatein)", "یاد رکھ لیا (میری باتیں)"));
            if (img && p.rep.length) { var rec = await saveReport(p.rep[0], img); if (rec) { tst("📄 " + P(uiL(), "Report saved: ", "Report save ho gayi: ", "رپورٹ محفوظ: ") + rec.title); firstNoticeIfNeeded(l); } }
          }
          try { if (typeof curTool !== "undefined" && curTool === "memory") renderMemory(); } catch (e) {}
        }
      } catch (e) {}
      return r;
    };
    aiAsk = ask; window.aiAsk = ask;
  }

  /* backup: report list + summaries go into the backup file (files themselves stay on the phone) */
  try { if (typeof DATA_KEYS !== "undefined" && DATA_KEYS.indexOf(IDX) < 0) DATA_KEYS.push(IDX); if (typeof BACKUP_KEYS !== "undefined" && BACKUP_KEYS.indexOf(IDX) < 0) BACKUP_KEYS.push(IDX); } catch (e) {}

  function boot() {
    try { hookClear(); settingsCard(); hookPdf(); } catch (e) {}
    try { var vl = $id("verLine"); if (vl && /web 2\.(2|3\.[0-4])\b/.test(vl.textContent)) vl.textContent = vl.textContent.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web 2.3.5"); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  setTimeout(boot, 900); setTimeout(boot, 2500);
  setTimeout(reconcile, 4000);
})();
