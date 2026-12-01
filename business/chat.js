/* Jilan Apps Official — free rule-based help chat (no API, no keys).
   Answers only from facts already on this website. Unknown → WhatsApp. */
(function () {
  "use strict";
  if (window.__jaChat) return; window.__jaChat = 1;
  var WA = "923057867149";
  var STORE = "https://jilanapps.github.io/jilan-store/";
  var A = {
    price: {
      label: "Prices & packages",
      text: "On Fiverr our packages are <b>$100</b> (basic), <b>$180</b> (standard) and <b>$300</b> (premium), depending on features and revisions. For direct orders on WhatsApp we give a <b>custom quote</b> after understanding your business and feature list — you only pay for what you actually need.",
      keys: ["price","cost","rate","charges","fee","package","budget","how much","kitna","kitne","paise","qeemat","quote","fiverr","dollar","$"]
    },
    time: {
      label: "Delivery time",
      text: "Typically <b>7 to 21 days</b> depending on the package: simple catalog apps in about a week, bigger apps with ordering, booking or khata features in two to three weeks. We confirm the exact timeline before starting and keep you updated during the build.",
      keys: ["time","days","long","deliver","delivery","week","kab","kitne din"," din ","deadline","fast","jaldi"]
    },
    services: {
      label: "Services",
      text: "We build custom Android apps for small businesses: <b>business catalog apps</b>, <b>WhatsApp ordering</b>, <b>booking & appointments</b>, <b>e-commerce stores</b> with cart and cash on delivery, <b>khata & customer records</b>, <b>Urdu / English</b> interface, and <b>branding + Play Store ready</b> builds. <a href=\"services.html\">See all services</a>.",
      keys: ["service","what do you","build","make","app for","restaurant","shop","salon","clinic","school","booking","appointment","khata","ecommerce","e-commerce","store app","catalog","menu","urdu","ordering","banwana","banana"]
    },
    play: {
      label: "Google Play publishing",
      text: "Yes — we prepare the store-ready app file and guide you through publishing. Publishing needs <b>your own Google Play developer account</b> (a one-time <b>$25</b> fee paid to Google, not to us). We walk you through every step of the upload.",
      keys: ["play","playstore","play store","google play","publish","upload","developer account","25"]
    },
    ios: {
      label: "iPhone (iOS)?",
      text: "No — <b>Android only</b>. Our apps are built for Android phones. If you need an iPhone app, we're not the right fit and we'll tell you honestly.",
      keys: ["iphone","ios","apple","ipad"]
    },
    start: {
      label: "How to start",
      text: "Just four things: 1) your business type and name, 2) your logo and any photos (or we work without them), 3) the feature list — catalog, WhatsApp ordering, booking, khata, and 4) your WhatsApp number for order notifications. No technical knowledge needed.",
      keys: ["start","need from me","requirement","begin","order","how to","kaise","shuru","process","steps"]
    },
    pay: {
      label: "Payment & safety",
      text: "Orders through Fiverr or Upwork are protected by the platform — your payment is held safely until the work is delivered and approved. For direct WhatsApp orders, we agree on clear milestones in writing before starting.",
      keys: ["payment","pay","safe","advance","milestone","upwork","trust","refund","scam"]
    },
    offline: {
      label: "Works offline?",
      text: "It depends on the features. Catalogs, menus and saved records can work fully offline. Features like WhatsApp ordering need internet at the moment of ordering. Ask us about your specific features.",
      keys: ["offline","internet","without net","net ke baghair"]
    },
    contact: {
      label: "Contact",
      text: "WhatsApp: <b>+92 305 7867149</b><br>Email: <a href=\"mailto:jilanappsofficial@gmail.com\">jilanappsofficial@gmail.com</a><br>Fiverr: <a href=\"https://www.fiverr.com/jilanapps\" target=\"_blank\" rel=\"noopener\">fiverr.com/jilanapps</a><br>Based in Multan, Pakistan — we reply within 24 hours, usually much faster on WhatsApp.",
      keys: ["contact","whatsapp","number","phone","email","mail","address","location","where","multan","call","reach","rabta"]
    },
    shop: {
      label: "Shop products",
      text: "Looking for products? Visit our online store — cash on delivery all over Pakistan.<br><a class=\"jac-shop\" href=\"" + STORE + "\" target=\"_blank\" rel=\"noopener\">Shop Now</a>",
      keys: ["shop now","products","buy","shopping","store","kharid","cod","cash on delivery"]
    }
  };
  var ORDER = ["services","price","time","play","ios","start","pay","contact","shop"];

  var css = "" +
  "#jaChatBtn{position:fixed;right:18px;bottom:18px;z-index:9998;display:flex;align-items:center;gap:8px;background:var(--gold,#e8b93c);color:#0b1120;border:0;border-radius:999px;padding:12px 18px 12px 14px;font:700 15px/1 var(--font,system-ui,sans-serif);box-shadow:0 10px 28px rgba(0,0,0,.45);cursor:pointer;transition:transform .2s}" +
  "#jaChatBtn:hover{transform:translateY(-2px)}#jaChatBtn svg{width:22px;height:22px}" +
  "#jaChat{position:fixed;right:18px;bottom:84px;z-index:9999;width:min(370px,calc(100vw - 24px));height:min(560px,calc(100vh - 110px));display:none;flex-direction:column;background:var(--surface,#111c33);color:var(--text,#f1f5f9);border:1px solid var(--line,rgba(232,185,60,.2));border-radius:18px;box-shadow:0 24px 60px rgba(0,0,0,.6);overflow:hidden;font-family:var(--font,system-ui,sans-serif);box-sizing:border-box}" +
  "#jaChat *{box-sizing:border-box}#jaChat.open{display:flex}" +
  ".jac-head{display:flex;align-items:center;gap:10px;padding:12px 14px;background:var(--bg-2,#0f172a);border-bottom:1px solid var(--line,rgba(232,185,60,.2))}" +
  ".jac-head b{display:block;font-size:15px}.jac-head span{font-size:12px;color:var(--muted,#a9b2c6)}" +
  ".jac-av{width:34px;height:34px;border-radius:50%;background:var(--gold,#e8b93c);color:#0b1120;display:flex;align-items:center;justify-content:center;font-weight:800;flex:0 0 auto}" +
  ".jac-x{margin-left:auto;background:transparent;border:0;color:var(--muted,#a9b2c6);font-size:24px;line-height:1;cursor:pointer;padding:4px 8px}" +
  ".jac-body{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}" +
  ".jac-m{max-width:88%;padding:10px 12px;border-radius:14px;font-size:14px;line-height:1.5;overflow-wrap:anywhere}" +
  ".jac-bot{background:var(--surface-2,#16233f);border:1px solid var(--line-soft,rgba(255,255,255,.08));align-self:flex-start;border-bottom-left-radius:4px}" +
  ".jac-me{background:var(--gold,#e8b93c);color:#0b1120;align-self:flex-end;border-bottom-right-radius:4px}" +
  ".jac-bot a{color:var(--gold,#e8b93c)}" +
  ".jac-topics{display:flex;flex-wrap:wrap;gap:6px}" +
  ".jac-t{background:transparent;color:var(--text,#f1f5f9);border:1px solid var(--line,rgba(232,185,60,.35));border-radius:999px;padding:7px 11px;font:600 13px/1.2 var(--font,system-ui,sans-serif);cursor:pointer}" +
  ".jac-t:hover{border-color:var(--gold,#e8b93c);color:var(--gold,#e8b93c)}" +
  ".jac-wa,.jac-shop{display:inline-flex;align-items:center;gap:6px;margin-top:8px;background:var(--wa,#25d366);color:#062b16!important;text-decoration:none;font-weight:700;border-radius:999px;padding:8px 14px}" +
  ".jac-shop{background:var(--gold,#e8b93c);color:#0b1120!important}" +
  ".jac-in{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line,rgba(232,185,60,.2));background:var(--bg-2,#0f172a)}" +
  ".jac-in input{flex:1;min-width:0;background:var(--surface,#111c33);color:var(--text,#f1f5f9);border:1px solid var(--line-soft,rgba(255,255,255,.12));border-radius:999px;padding:10px 14px;font:14px var(--font,system-ui,sans-serif);outline:none}" +
  ".jac-in input:focus{border-color:var(--gold,#e8b93c)}" +
  ".jac-in button{background:var(--gold,#e8b93c);color:#0b1120;border:0;border-radius:999px;padding:0 16px;font-weight:700;cursor:pointer}" +
  "@media(max-width:480px){#jaChat{right:12px;bottom:78px}#jaChatBtn{right:12px;bottom:12px}}";

  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function waLink(q) { return "https://wa.me/" + WA + "?text=" + encodeURIComponent("Assalam-o-Alaikum! " + (q || "I have a question about a mobile app for my business.")); }

  function init() {
    var st = el("style"); st.textContent = css; document.head.appendChild(st);
    var btn = el("button", "", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Help</span>');
    btn.id = "jaChatBtn"; btn.type = "button"; btn.setAttribute("aria-label", "Open help chat");
    var box = el("div"); box.id = "jaChat"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Help chat");
    box.innerHTML = '<div class="jac-head"><div class="jac-av">J</div><div><b>Jilan Apps Help</b><span>Instant answers · Dr Asif on WhatsApp</span></div><button class="jac-x" type="button" aria-label="Close chat">&times;</button></div><div class="jac-body"></div><div class="jac-in"><input type="text" placeholder="Type your question…" aria-label="Your question" maxlength="300"><button type="button">Send</button></div>';
    document.body.appendChild(btn); document.body.appendChild(box);
    var body = box.querySelector(".jac-body"), inp = box.querySelector("input"), started = false;

    function scroll() { body.scrollTop = body.scrollHeight; }
    function bot(h) { var m = el("div", "jac-m jac-bot", h); body.appendChild(m); scroll(); return m; }
    function me(t) { body.appendChild(el("div", "jac-m jac-me", esc(t))); scroll(); }
    function topics() {
      var w = el("div", "jac-topics");
      ORDER.forEach(function (k) { var b = el("button", "jac-t", A[k].label); b.type = "button"; b.setAttribute("data-topic", k); b.onclick = function () { me(A[k].label); answer(k); }; w.appendChild(b); });
      var a = el("button", "jac-t", "Ask Dr Asif"); a.type = "button"; a.setAttribute("data-topic", "ask"); a.onclick = function () { me("Ask Dr Asif"); handoff(""); }; w.appendChild(a);
      body.appendChild(w); scroll();
    }
    function answer(k) { bot(A[k].text + '<div style="margin-top:8px;font-size:12.5px;opacity:.8">More questions? Pick a topic below or type.</div>'); topics(); }
    function handoff(q) {
      bot((q ? "I don't have a ready answer for that. " : "") + 'Dr Asif will answer you personally on WhatsApp (replies within 24 hours).<br><a class="jac-wa" href="' + waLink(q) + '" target="_blank" rel="noopener">Ask Dr Asif on WhatsApp</a>');
    }
    function match(q) {
      var s = " " + q.toLowerCase() + " ", best = null, score = 0;
      ORDER.concat(["offline"]).forEach(function (k) {
        var n = 0; A[k].keys.forEach(function (w) { if (s.indexOf(w) > -1) n += w.length; });
        if (n > score) { score = n; best = k; }
      });
      return best;
    }
    function send() {
      var q = inp.value.trim(); if (!q) return; inp.value = ""; me(q);
      var k = match(q);
      if (/order status|my order|refund|complain|status/i.test(q)) k = null;
      if (k) answer(k); else { handoff(q); topics(); }
    }
    function open() {
      box.classList.add("open"); btn.setAttribute("aria-expanded", "true");
      if (!started) { started = true; bot("Assalam-o-Alaikum! I'm the Jilan Apps help assistant. Ask about our apps, prices or delivery — or pick a topic:"); topics(); }
      setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 50);
    }
    btn.onclick = function () { box.classList.contains("open") ? (box.classList.remove("open"), btn.setAttribute("aria-expanded", "false")) : open(); };
    box.querySelector(".jac-x").onclick = function () { box.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); };
    box.querySelector(".jac-in button").onclick = send;
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") send(); });
    window.jaChatOpen = open;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
