/* v2.3.4: required account (name + Gmail) with prominent disclosure, users record, in-app account deletion.
   Saved (only after "I agree"): name, Gmail, phone brand/model, Android version, app + web version,
   first/last seen, and city ONLY if the user ticks it (city they already set for namaz/weather; location is never requested here).
   NOT collected: IMEI, Android ID, advertising ID, contacts, exact/background location.
   Play build: off until the Play Data safety form + App access are updated (PLAY_ON). */
(function () {
  "use strict";
  var WEBV = "2.3.4";
  window.JA_WEBV = WEBV;
  var PLAY_ON = false; // set true only after Play Console Data safety + App access are updated
  var API = "https://jilan-users.jilanapps.workers.dev";
  var PRIV = "https://jilanapps.github.io/jilan-store/jilan-assistant/privacy-policy.html";
  var RK = "ja_reg"; // {id, tok, name, email, city:bool, sent, at}

  function verLine() { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} }
  [600, 2100, 5100].forEach(function (t) { setTimeout(verLine, t); });

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function reg() { try { return JSON.parse(get(RK) || "null"); } catch (e) { return null; } }
  function saveReg(r) { set(RK, JSON.stringify(r)); }
  function bridge() { try { return !!(window.Assistant); } catch (e) { return false; } }
  function ninfo() { try { return JSON.parse(window.Assistant.nativeInfo()) || {}; } catch (e) { return {}; } }
  function isPlay() { return bridge() && ninfo().play === true; }
  function enabled() { return !isPlay() || PLAY_ON; }
  function canPick() { try { return bridge() && typeof window.Assistant.pickAccount === "function" && typeof window.pickAccount === "function"; } catch (e) { return false; } }
  function rnd(n) { var c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", o = "", b = new Uint8Array(n); crypto.getRandomValues(b); for (var i = 0; i < n; i++) o += c.charAt(b[i] % c.length); return o; }
  function toastX(m, k) { try { toast(m, k); } catch (e) {} }
  function openLink(u) { try { if (bridge() && typeof window.Assistant.openUrl === "function") window.Assistant.openUrl(u); else window.open(u, "_blank"); } catch (e) {} }

  /* ---- language ---- */
  function ul() { var l = get("ja_uilang") || "en"; return l === "ur" ? "ur" : (l === "ru" || l === "hi") ? "ru" : "en"; }
  var TX = {
    title: ["Create your account", "Apna account banayein", "اپنا اکاؤنٹ بنائیں"],
    lead: ["Jilan Assistant needs your name and Gmail to start.", "Jilan Assistant shuru karne ke liye apna naam aur Gmail dein.", "جیلان اسسٹنٹ شروع کرنے کے لیے اپنا نام اور جی میل دیں۔"],
    name: ["Your name", "Aap ka naam", "آپ کا نام"],
    namePh: ["Enter your name", "Apna naam likhein", "اپنا نام لکھیں"],
    gmail: ["Gmail", "Gmail", "جی میل"],
    pick: ["Choose Gmail", "Gmail chunein", "جی میل چنیں"],
    change: ["Change", "Badlein", "بدلیں"],
    gmailPh: ["yourname@gmail.com", "yourname@gmail.com", "yourname@gmail.com"],
    whatT: ["What will be saved", "Kya save hoga", "کیا محفوظ ہو گا"],
    what: ["Your name, Gmail, phone model, Android version and app version.", "Aap ka naam, Gmail, phone model, Android version aur app version.", "آپ کا نام، جی میل، فون ماڈل، اینڈرائیڈ ورژن اور ایپ ورژن۔"],
    city: ["Also save my city", "Mera shehar bhi save karein", "میرا شہر بھی محفوظ کریں"],
    cityN: ["(optional — the city you set for namaz/weather)", "(marzi — jo shehar aap ne namaz/mausam ke liye likha)", "(اختیاری — جو شہر آپ نے نماز/موسم کے لیے لکھا)"],
    whyT: ["Why", "Kyun", "کیوں"],
    why: ["Jilan Apps Official keeps a users record for your account, support and updates. It is not sold, not shared and not used for ads. No IMEI, phone ID or exact location is taken.", "Jilan Apps Official aap ke account, madad aur updates ke liye users record rakhta hai. Ye bechi ya kisi ko di nahi jati, ads ke liye bhi nahi. IMEI, phone ID ya exact location nahi li jati.", "جیلان ایپس آفیشل آپ کے اکاؤنٹ، مدد اور اپڈیٹس کے لیے یوزرز ریکارڈ رکھتا ہے۔ یہ بیچی یا کسی کو دی نہیں جاتی، اشتہارات کے لیے بھی نہیں۔ IMEI، فون آئی ڈی یا درست مقام نہیں لیا جاتا۔"],
    del: ["You can delete it anytime: Settings → Delete my account & data.", "Aap jab chahein mita sakte hain: Settings → Delete my account & data.", "آپ جب چاہیں مٹا سکتے ہیں: Settings → Delete my account & data۔"],
    priv: ["Privacy policy", "Privacy policy", "پرائیویسی پالیسی"],
    agree: ["I agree, continue", "Main mutfiq hoon, aage chalein", "میں متفق ہوں، آگے چلیں"],
    no: ["Not now", "Abhi nahi", "ابھی نہیں"],
    need: ["An account is needed to use Jilan Assistant.", "Jilan Assistant istemal karne ke liye account zaroori hai.", "جیلان اسسٹنٹ استعمال کرنے کے لیے اکاؤنٹ ضروری ہے۔"],
    badName: ["Please enter your name", "Apna naam likhein", "اپنا نام لکھیں"],
    badMail: ["Please choose or type a valid Gmail", "Sahi Gmail chunein ya likhein", "درست جی میل چنیں یا لکھیں"],
    ok: ["Account created", "Account ban gaya", "اکاؤنٹ بن گیا"],
    accT: ["👤 Account", "👤 Account", "👤 اکاؤنٹ"],
    delBtn: ["Delete my account & data", "Delete my account & data", "Delete my account & data"],
    delQ: ["Delete your account?", "Account delete karein?", "اکاؤنٹ ڈیلیٹ کریں؟"],
    delB: ["Your name, Gmail, phone model, version and city will be removed from the Jilan Apps users record. To use the app again you will need to create the account again.", "Aap ka naam, Gmail, phone model, version aur shehar Jilan Apps ke users record se mita diya jayega. App dobara chalane ke liye account phir banana hoga.", "آپ کا نام، جی میل، فون ماڈل، ورژن اور شہر جیلان ایپس کے یوزرز ریکارڈ سے مٹا دیا جائے گا۔ ایپ دوبارہ چلانے کے لیے اکاؤنٹ پھر بنانا ہو گا۔"],
    cancel: ["Cancel", "Cancel", "منسوخ"],
    delOk: ["Account and data deleted", "Account aur data delete ho gaya", "اکاؤنٹ اور ڈیٹا ڈیلیٹ ہو گیا"],
    delNet: ["No internet — connect and try again", "Internet nahi — connect karke dobara try karein", "انٹرنیٹ نہیں — کنیکٹ کر کے دوبارہ کوشش کریں"],
    delWeb: ["Or request deletion on the web", "Ya web par delete ki darkhwast dein", "یا ویب پر ڈیلیٹ کی درخواست دیں"]
  };
  function t(k) { var i = { en: 0, ru: 1, ur: 2 }[ul()]; return (TX[k] || [k])[i]; }

  /* ---- device info (model + Android version only; no IDs) ---- */
  var BRANDS = [[/^SM-|^GT-|samsung/i, "Samsung"], [/infinix/i, "Infinix"], [/tecno/i, "Tecno"], [/itel/i, "itel"], [/^CPH|oppo/i, "OPPO"], [/^RMX|realme/i, "realme"], [/^V2\d{3}|vivo/i, "vivo"], [/redmi|poco|xiaomi|^M2\d{3}|^2\d{3}[0-9A-Z]{4,}/i, "Xiaomi"], [/pixel/i, "Google"], [/nokia|^TA-/i, "Nokia"], [/moto|motorola|^XT\d/i, "Motorola"], [/huawei|honor/i, "Huawei/Honor"], [/oneplus|^[A-Z]{2}\d{4}$/i, "OnePlus"], [/sparx/i, "Sparx"], [/dcode/i, "Dcode"], [/qmobile/i, "QMobile"]];
  async function device() {
    var ua = navigator.userAgent || "", model = "", av = "";
    var m = ua.match(/Android\s+([0-9.]+);\s*([^;)]+?)(?:\s+Build\/|\))/);
    if (m) { av = m[1]; if (m[2] && m[2] !== "K" && !/^wv$/i.test(m[2])) model = m[2].trim(); }
    try {
      if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
        var h = await navigator.userAgentData.getHighEntropyValues(["model", "platformVersion"]);
        if (h && h.model) model = h.model; if (h && h.platformVersion && !av) av = h.platformVersion;
      }
    } catch (e) {}
    model = model.replace(/;\s*wv$/i, "").trim();
    var brand = ""; for (var i = 0; i < BRANDS.length; i++) if (BRANDS[i][0].test(model)) { brand = BRANDS[i][1]; break; }
    if (!/Android/i.test(ua)) { av = ""; model = model || (/(iPhone|iPad|Windows|Mac|Linux)/.exec(ua) || [""])[0]; }
    return { brand: brand, model: model.slice(0, 40), android: String(av).slice(0, 12) };
  }
  function cityNow() {
    try { var g = JSON.parse(get("ja_geo") || "null"); if (g && g.name) return String(g.name).replace(/\s*\(default\)\s*$/, ""); } catch (e) {}
    return (get("ja_city") || "").trim();
  }

  /* ---- send / refresh the users record ---- */
  var sending = false;
  async function send(force) {
    var r = reg(); if (!r || !enabled() || sending) return;
    if (!force && r.sent && Date.now() - (r.at || 0) < 20 * 3600e3) return;
    if (!navigator.onLine) return;
    sending = true;
    try {
      var d = await device(), n = ninfo();
      var body = { id: r.id, tok: r.tok, name: r.name, email: r.email, brand: d.brand, model: d.model, android: d.android, app: bridge() ? String(n.vn || "") : "", web: WEBV, city: r.city ? cityNow().slice(0, 60) : "", play: isPlay() };
      var res = await fetch(API + "/reg", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) { r.sent = true; r.at = Date.now(); saveReg(r); }
    } catch (e) {} finally { sending = false; }
  }

  /* ---- required account screen ---- */
  var CSS = "#jaAcct{position:fixed;inset:0;z-index:9999;background:var(--scrim,#0000004d);display:flex;align-items:flex-end;justify-content:center;box-sizing:border-box}" +
    "#jaAcct *{box-sizing:border-box}#jaAcct .bx{background:var(--dlg,#fff);color:var(--txt,#0d0d0d);width:100%;max-width:560px;max-height:96vh;overflow:auto;border-radius:22px 22px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom));box-shadow:var(--shadow)}" +
    "#jaAcct h2{font-size:19px;font-weight:700;margin:0 0 4px}#jaAcct .ld{color:var(--dim);font-size:13.5px;margin-bottom:14px}#jaAcct label{display:block;font-size:12.5px;font-weight:600;margin:10px 0 5px}" +
    "#jaAcct input[type=text],#jaAcct input[type=email]{width:100%;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--inp,#fff);color:var(--txt);font-size:15px}" +
    "#jaAcct .gm{display:flex;gap:8px;align-items:center}#jaAcct .gm .em{flex:1;padding:12px;border:1px solid var(--line);border-radius:12px;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--txt)}" +
    "#jaAcct .gb{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--card,#fff);color:var(--txt);font-size:15px;font-weight:600}" +
    "#jaAcct .gb .g{width:22px;height:22px;border-radius:50%;background:#fff;border:1px solid #ddd;color:#4285f4;font-weight:800;display:inline-flex;align-items:center;justify-content:center;font-size:13px}" +
    "#jaAcct .sm{padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:transparent;color:var(--txt);font-size:13px}" +
    "#jaAcct .disc{margin-top:14px;border:1px solid var(--infoLine,#cfe7e3);background:var(--infoBg,#f3faf9);border-radius:14px;padding:12px;font-size:13px;line-height:1.55}#jaAcct .disc b{display:block;margin-top:6px}#jaAcct .disc b:first-child{margin-top:0}" +
    "#jaAcct .ck{display:flex;gap:9px;align-items:flex-start;margin-top:10px;font-size:13px}#jaAcct .ck input{width:20px;height:20px;margin:0;flex:0 0 auto}#jaAcct .ck small{color:var(--dim);display:block}" +
    "#jaAcct a{color:var(--acc);font-weight:600}#jaAcct .err{color:var(--red);font-size:12.5px;min-height:18px;margin-top:8px}" +
    "#jaAcct .act{display:flex;gap:10px;margin-top:8px}#jaAcct .act button{flex:1;padding:13px;border-radius:12px;font-size:15px;font-weight:650;border:1px solid var(--line)}#jaAcct .act .y{background:var(--btn,#0d0d0d);color:var(--btnTxt,#fff);border-color:transparent}#jaAcct .act .n{background:transparent;color:var(--txt)}";
  var EMAIL = /^[^\s@]{1,64}@[^\s@]{1,63}\.[^\s@]{2,24}$/;
  var shown = false;
  function gate() {
    if (shown || reg() || !enabled()) return;
    var d = document.getElementById("dlg"); if (d && !d.classList.contains("hidden")) { setTimeout(gate, 700); return; } // let the language/name dialog finish first
    shown = true;
    if (!document.getElementById("jaAcctCss")) { var st = document.createElement("style"); st.id = "jaAcctCss"; st.textContent = CSS; document.head.appendChild(st); }
    var pick = canPick(), email = (get("ja_acct") || "").trim(), nm = (get("ja_name") || "").trim();
    var hasCity = !!cityNow();
    var w = document.createElement("div"); w.id = "jaAcct"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
    w.innerHTML = '<div class="bx"><h2>' + esc(t("title")) + '</h2><div class="ld">' + esc(t("lead")) + "</div>" +
      '<label for="jaAN">' + esc(t("name")) + '</label><input type="text" id="jaAN" maxlength="40" autocomplete="name" placeholder="' + esc(t("namePh")) + '" value="' + esc(nm) + '">' +
      "<label>" + esc(t("gmail")) + '</label><div id="jaAG"></div>' +
      '<div class="disc"><b>' + esc(t("whatT")) + "</b>" + esc(t("what")) + "<b>" + esc(t("whyT")) + "</b>" + esc(t("why")) + "<br>" + esc(t("del")) + ' <a href="#" id="jaAP">' + esc(t("priv")) + "</a>" +
      (hasCity ? '<label class="ck"><input type="checkbox" id="jaAC"><span>' + esc(t("city")) + " — " + esc(cityNow()) + "<small>" + esc(t("cityN")) + "</small></span></label>" : "") + "</div>" +
      '<div class="err" id="jaAE"></div><div class="act"><button type="button" class="n" id="jaANo">' + esc(t("no")) + '</button><button type="button" class="y" id="jaAY">' + esc(t("agree")) + "</button></div></div>";
    document.body.appendChild(w);
    function paintG() {
      var g = document.getElementById("jaAG");
      if (pick) g.innerHTML = email ? '<div class="gm"><div class="em">' + esc(email) + '</div><button type="button" class="sm" id="jaAPk">' + esc(t("change")) + "</button></div>"
        : '<button type="button" class="gb" id="jaAPk"><span class="g">G</span>' + esc(t("pick")) + "</button>";
      else g.innerHTML = '<input type="email" id="jaAM" inputmode="email" autocomplete="email" maxlength="90" placeholder="' + esc(t("gmailPh")) + '" value="' + esc(email) + '">';
      var b = document.getElementById("jaAPk");
      if (b) b.onclick = function () {
        try { window.pickAccount(function (guess) { var e2 = (get("ja_acct") || "").trim(); if (e2) { email = e2; var ni = document.getElementById("jaAN"); if (ni && !ni.value.trim() && guess) ni.value = guess; } paintG(); }); } catch (e) {}
      };
    }
    paintG();
    document.getElementById("jaAP").onclick = function (e) { e.preventDefault(); openLink(PRIV); };
    document.getElementById("jaANo").onclick = function () { document.getElementById("jaAE").textContent = t("need"); };
    document.getElementById("jaAY").onclick = function () {
      var n = document.getElementById("jaAN").value.trim().slice(0, 40), er = document.getElementById("jaAE");
      var m = document.getElementById("jaAM"); if (m) email = m.value.trim().toLowerCase();
      if (n.length < 2) { er.textContent = t("badName"); return; }
      if (!EMAIL.test(email)) { er.textContent = t("badMail"); return; }
      var c = document.getElementById("jaAC");
      saveReg({ id: "ja-" + rnd(20), tok: rnd(32), name: n, email: email, city: !!(c && c.checked), sent: false, at: 0, ts: Date.now() });
      set("ja_acct", email); set("ja_name", n);
      try { if (window.Assistant && window.Assistant.setUserName) window.Assistant.setUserName(n); } catch (e) {}
      try { renderHeaderUser(); } catch (e) {} try { renderDash(); } catch (e) {}
      w.remove(); shown = false; toastX(t("ok"), "ok"); send(true);
    };
  }

  /* ---- Settings: Account card + delete ---- */
  async function delAcct() {
    var r = reg(); var ok = false;
    try { ok = await dialog(t("delQ"), esc(t("delB")), [{ label: t("cancel"), cls: "ghost", v: false }, { label: t("delBtn"), cls: "danger", v: true }]); } catch (e) { ok = confirm(t("delQ")); }
    if (!ok) return;
    if (r && r.sent) {
      if (!navigator.onLine) { toastX(t("delNet"), "warn"); return; }
      try { var res = await fetch(API + "/del", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, tok: r.tok }) }); if (!res.ok) throw 0; }
      catch (e) { toastX(t("delNet"), "warn"); return; }
    }
    try { localStorage.removeItem(RK); localStorage.removeItem("ja_acct"); } catch (e) {}
    toastX(t("delOk"), "ok"); card(); setTimeout(gate, 400);
  }
  function card() {
    var anchor = document.getElementById("wipeAll"); if (!anchor) return;
    var sec = anchor.closest(".card"); if (!sec) return;
    var c = document.getElementById("jaAcctCard");
    if (!enabled()) { if (c) c.remove(); return; }
    var r = reg();
    var html = "<h3>" + esc(t("accT")) + "</h3>" + (r ? '<div class="note" style="margin-bottom:8px">' + esc(r.name) + "<br>" + esc(r.email) + "</div>" : "") +
      '<button class="btn danger full" id="jaAcctDel"' + (r ? "" : " disabled") + ">" + esc(t("delBtn")) + "</button>" +
      '<div class="note" style="margin-top:8px"><a href="#" id="jaAcctWeb">' + esc(t("delWeb")) + '</a> · <a href="#" id="jaAcctPriv">' + esc(t("priv")) + "</a></div>";
    if (!c) { c = document.createElement("div"); c.className = "card"; c.id = "jaAcctCard"; sec.parentNode.insertBefore(c, sec); }
    if (c.__h === html) return; c.__h = html; c.innerHTML = html;
    var b = document.getElementById("jaAcctDel"); if (b) b.onclick = delAcct;
    document.getElementById("jaAcctWeb").onclick = function (e) { e.preventDefault(); openLink("https://jilanapps.github.io/jilan-store/jilan-assistant/delete-account.html"); };
    document.getElementById("jaAcctPriv").onclick = function (e) { e.preventDefault(); openLink(PRIV); };
  }

  function boot() { card(); gate(); send(false); }
  setTimeout(boot, 1500);
  setInterval(function () { card(); if (!reg()) gate(); }, 3000);
  window.addEventListener("online", function () { send(false); });
  window.jaAcct = { reg: reg, send: send, device: device, enabled: enabled };
})();
