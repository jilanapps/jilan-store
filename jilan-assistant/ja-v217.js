/* Jilan Assistant v2.1.5 — simple setup flows (Dr Asif 2026-12-04: "aam user itne button kaise dabaye ga")
   1) "Turn on Jilan" wake word = ONE guided sheet, Step x of N, auto-advances when the user comes back from Settings.
   2) AI key card = one big "Get free key (1 minute)" button; key auto-found from clipboard on return. */
(function () {
  "use strict";
  const ul = () => { try { return localStorage.getItem("ja_uilang") || "en"; } catch (e) { return "en"; } };
  const T = (en, ru, ur) => { const l = ul(); return l === "ur" ? (ur || ru || en) : l === "ru" ? (ru || en) : en; };
  const nf = n => { try { return N.fn(n); } catch (e) { return false; } };
  const nj = n => { try { return N.json(n) || {}; } catch (e) { return {}; } };
  const E = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ======================= 1) WAKE WORD SETUP SHEET ======================= */
  const ovSkipped = () => { try { return localStorage.getItem("ja_ww_skipov") === "1"; } catch (e) { return false; } };
  const allSet = st => st.mic && (st.overlay || ovSkipped()) && notifOK() && engineReady();
  const wwAvail = () => nf("voskGet") && nf("voskSet");
  function notifOK() { if (!nf("permStatus")) return true; const p = nj("permStatus"); return p.notif !== false; }
  function engineReady() { return nf("voskModelReady") ? !!N.call("voskModelReady") : true; }

  const ww = { open: false, steps: [], idx: 0, waitOverlay: false, micChain: false, dlStarted: false, poll: null, done: false };
  window.__ww = ww; // for tests

  function planSteps() {
    const st = nj("voskGet"), s = [];
    if (!st.mic || !notifOK()) s.push("perm");
    if (!st.overlay && !ovSkipped()) s.push("overlay");
    s.push("engine"); // always last: download if needed, then switch on
    return s;
  }

  function sheetEl() {
    let el = document.getElementById("wwSheet"); if (el) return el;
    el = document.createElement("div"); el.id = "wwSheet"; el.className = "overlay hidden";
    el.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" style="text-align:center;max-width:400px">' +
      '<div class="note" id="wwProg" style="font-weight:700;letter-spacing:.3px"></div>' +
      '<div id="wwDots" style="display:flex;justify-content:center;gap:8px;margin:10px 0"></div>' +
      '<div id="wwIcon" style="font-size:52px;margin:6px 0 4px"></div>' +
      '<h4 id="wwTitle" style="font-size:20px;margin:4px 0 8px"></h4>' +
      '<div id="wwDesc" class="note" style="font-size:15px;line-height:1.7;margin-bottom:14px"></div>' +
      '<div id="wwBar" class="hidden" style="margin:0 0 14px"><div style="height:10px;border-radius:6px;background:rgba(127,127,127,.25);overflow:hidden"><div id="wwBarIn" style="height:100%;width:0;background:var(--acc,#19c3b4);transition:width .3s"></div></div><div class="note" id="wwBarTxt" style="margin-top:6px"></div></div>' +
      '<button class="btn gold full" id="wwMain" style="padding:15px;font-size:16px"></button>' +
      '<div style="display:flex;justify-content:center;gap:10px;margin-top:10px"><button class="btn ghost sm" id="wwSkip"></button><button class="btn ghost sm" id="wwClose"></button></div>' +
      '</div>';
    document.body.appendChild(el);
    el.addEventListener("click", e => { if (e.target === el && ww.done) closeSheet(); });
    el.querySelector("#wwClose").onclick = closeSheet;
    return el;
  }

  function dots() {
    return ww.steps.map((_, i) => '<span style="width:30px;height:30px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;' +
      (i < ww.idx || ww.done ? "background:var(--acc,#19c3b4);color:#fff" : i === ww.idx ? "border:2px solid var(--acc,#19c3b4);color:var(--acc,#19c3b4)" : "border:2px solid var(--line,#ccc);color:var(--muted,#888)") + '">' +
      (i < ww.idx || ww.done ? "✓" : (i + 1)) + "</span>").join("");
  }

  function render() {
    const el = sheetEl(), $s = id => el.querySelector("#" + id);
    const n = ww.steps.length, step = ww.steps[ww.idx];
    $s("wwDots").innerHTML = dots();
    $s("wwProg").textContent = ww.done ? T("All done", "Sab ho gaya", "سب ہو گیا") : T("Step " + (ww.idx + 1) + " of " + n, "Step " + (ww.idx + 1) + " / " + n, "مرحلہ " + (ww.idx + 1) + " از " + n);
    const main = $s("wwMain"), skip = $s("wwSkip"), close = $s("wwClose"), bar = $s("wwBar");
    bar.classList.add("hidden"); skip.classList.add("hidden"); main.disabled = false; main.classList.remove("hidden");
    close.textContent = ww.done ? T("Close", "Band karein", "بند کریں") : T("Later", "Baad mein", "بعد میں");
    close.classList.toggle("hidden", ww.done);
    if (ww.done) {
      $s("wwIcon").textContent = "✅";
      $s("wwTitle").textContent = T("Done — say “Jilan”", "Ho gaya — “Jilan” bolein", "ہو گیا — “جیلان” بولیں");
      $s("wwDesc").innerHTML = T("Say <b>Jilan</b> and then your question — even with the screen off. To stop it, tap <b>Stop</b> in the notification.", "<b>Jilan</b> bolein, phir apna sawal — screen band ho tab bhi. Band karna ho to notification mein <b>Stop</b> dabayein.", "<b>جیلان</b> بولیں، پھر اپنا سوال — اسکرین بند ہو تب بھی۔ بند کرنا ہو تو نوٹیفکیشن میں <b>Stop</b> دبائیں۔");
      main.textContent = T("OK", "Theek hai", "ٹھیک ہے"); main.onclick = closeSheet; return;
    }
    if (step === "perm") {
      $s("wwIcon").textContent = "🎙️";
      $s("wwTitle").textContent = T("Allow microphone", "Mic ki ijazat", "مائیک کی اجازت");
      $s("wwDesc").innerHTML = T("So Jilan can hear its name. Tap the button, then tap <b>Allow</b> on the questions that appear.", "Taake Jilan apna naam sun sake. Button dabayein, phir jo sawal aayein un par <b>Allow</b> dabayein.", "تاکہ جیلان اپنا نام سن سکے۔ بٹن دبائیں، پھر جو سوال آئیں ان پر <b>Allow</b> دبائیں۔");
      main.textContent = T("Allow", "Allow karein", "اجازت دیں");
      main.onclick = () => { ww.micChain = true; main.disabled = true; N.call("requestPerm", "mic"); };
    } else if (step === "overlay") {
      $s("wwIcon").textContent = "🪟";
      $s("wwTitle").textContent = T("Open on top of other apps", "Doosri apps ke upar khulna", "دوسری ایپس کے اوپر کھلنا");
      $s("wwDesc").innerHTML = T("Optional. Lets Jilan pop up while WhatsApp or any app is open. Tap the button, switch <b>Jilan Assistant</b> ON, then press Back — this screen moves on by itself.", "Zaroori nahi. Is se Jilan WhatsApp ya kisi bhi app ke upar khul sakti hai. Button dabayein, <b>Jilan Assistant</b> ka switch ON karein, phir Back dabayein — ye screen khud aage chalegi.", "ضروری نہیں۔ اس سے جیلان واٹس ایپ یا کسی بھی ایپ کے اوپر کھل سکتی ہے۔ بٹن دبائیں، <b>Jilan Assistant</b> کا سوئچ آن کریں، پھر Back دبائیں — یہ اسکرین خود آگے چلے گی۔");
      main.textContent = T("Open setting", "Setting kholein", "سیٹنگ کھولیں");
      main.onclick = () => { ww.waitOverlay = true; N.call("openOverlaySettings"); };
      skip.textContent = T("Skip", "Chhor dein", "چھوڑ دیں"); skip.classList.remove("hidden"); skip.onclick = () => { try { localStorage.setItem("ja_ww_skipov", "1"); } catch (e) {} next(); };
    } else if (step === "engine") {
      const ready = engineReady();
      $s("wwIcon").textContent = ready ? "🎧" : "⬇️";
      $s("wwTitle").textContent = ready ? T("Turn on", "ON karein", "آن کریں") : T("Download voice engine", "Voice engine download", "وائس انجن ڈاؤن لوڈ");
      const wifi = nf("onWifi") ? !!N.call("onWifi") : true;
      $s("wwDesc").innerHTML = ready ? T("Everything is ready.", "Sab tayyar hai.", "سب تیار ہے۔") :
        T("One time only, about <b>40 MB</b>." + (wifi ? " Starting on WiFi…" : " <b>You are not on WiFi</b> — it will use mobile data."), "Sirf aik dafa, takreeban <b>40 MB</b>." + (wifi ? " WiFi par shuru ho raha hai…" : " <b>Aap WiFi par nahi hain</b> — mobile data lagega."), "صرف ایک دفعہ، تقریباً <b>40 MB</b>۔" + (wifi ? " وائی فائی پر شروع ہو رہا ہے…" : " <b>آپ وائی فائی پر نہیں ہیں</b> — موبائل ڈیٹا لگے گا۔"));
      main.textContent = ready ? T("Turn on “Jilan”", "“Jilan” ON karein", "“جیلان” آن کریں") : T("Download (40 MB)", "Download karein (40 MB)", "ڈاؤن لوڈ کریں (40 MB)");
      main.onclick = startEngine;
      if (ww.dlStarted) { main.classList.add("hidden"); showProgress(); }
      else if (!ready && wifi) setTimeout(() => { if (ww.open && ww.steps[ww.idx] === "engine" && !ww.dlStarted) startEngine(); }, 700); // WiFi: auto start
    }
  }

  function showProgress() {
    const el = sheetEl(), bar = el.querySelector("#wwBar"); bar.classList.remove("hidden");
    const st = nj("voskGet"), s = String(st.status || "");
    const m = /^(dl|unzip):(\d+):(\d+)$/.exec(s);
    const pc = m ? (m[1] === "unzip" ? 100 : Math.floor(+m[2] * 100 / Math.max(1, +m[3]))) : (s === "listening" ? 100 : 0);
    el.querySelector("#wwBarIn").style.width = pc + "%";
    el.querySelector("#wwBarTxt").textContent = m ? (m[1] === "unzip" ? T("Installing…", "Install ho raha hai…", "انسٹال ہو رہا ہے…") : pc + "% (" + Math.round(+m[2] / 1048576) + " / " + Math.round(+m[3] / 1048576) + " MB)")
      : s === "verify" ? T("Checking…", "Check ho raha hai…", "چیک ہو رہا ہے…")
      : s === "loading" ? T("Getting ready…", "Tayyar ho raha hai…", "تیار ہو رہا ہے…")
      : s === "error:download" ? T("Download stopped — check internet and tap Try again.", "Download ruk gaya — internet check kar ke Dobara dabayein.", "ڈاؤن لوڈ رک گیا — انٹرنیٹ چیک کر کے دوبارہ دبائیں۔")
      : T("Starting…", "Shuru ho raha hai…", "شروع ہو رہا ہے…");
    if (s === "error:download") { const main = el.querySelector("#wwMain"); main.classList.remove("hidden"); main.textContent = T("Try again", "Dobara", "دوبارہ"); main.onclick = () => { N.call("voskSet", false); setTimeout(() => { N.call("voskSet", true); }, 600); main.classList.add("hidden"); }; }
  }

  function startEngine() {
    ww.dlStarted = true;
    try { if (typeof hfOn !== "undefined" && hfOn) N.call("handsFreeStop"); } catch (e) {}
    N.call("voskSet", true);
    render(); pollEngine();
  }
  function pollEngine() {
    clearTimeout(ww.poll);
    if (!ww.open) return;
    const st = nj("voskGet"), s = String(st.status || "");
    if (st.on && (s === "listening" || s === "paused")) { finish(); return; }
    if (st.on && s.startsWith("error") && s !== "error:download") { ww.dlStarted = false; render(); const d = sheetEl().querySelector("#wwDesc"); d.innerHTML = T("Could not start (" + E(s.slice(6)) + "). Tap to try again.", "Shuru nahi ho saka (" + E(s.slice(6)) + "). Dobara dabayein.", "شروع نہیں ہو سکا (" + E(s.slice(6)) + ")۔ دوبارہ دبائیں۔"); return; }
    showProgress();
    ww.poll = setTimeout(pollEngine, 1000);
  }
  function finish() {
    ww.done = true; clearTimeout(ww.poll); render();
    try { toast(T("Wake word ON — say “Jilan”", "Wake word ON — “Jilan” bolein", "ویک ورڈ آن — “جیلان” بولیں"), "ok"); } catch (e) {}
    try { if (window.renderVosk) renderVosk(); } catch (e) {}
    try { window.ww_onDone && window.ww_onDone(); } catch (e) {}
  }
  function next() {
    ww.idx++;
    // skip steps that got satisfied meanwhile
    while (ww.idx < ww.steps.length - 1) {
      const s = ww.steps[ww.idx], st = nj("voskGet");
      if (s === "perm" && st.mic && notifOK()) { ww.idx++; continue; }
      if (s === "overlay" && st.overlay) { ww.idx++; continue; }
      break;
    }
    render();
  }
  function openSheet() {
    Object.assign(ww, { open: true, steps: planSteps(), idx: 0, waitOverlay: false, micChain: false, dlStarted: false, done: false });
    sheetEl().classList.remove("hidden"); render();
  }
  function closeSheet() {
    ww.open = false; clearTimeout(ww.poll); sheetEl().classList.add("hidden");
    try { if (window.renderVosk) renderVosk(); } catch (e) {}
  }
  window.wwOpenSetup = openSheet;

  // permission chain: mic → notifications → next step
  const _opr = window.onPermResult;
  window.onPermResult = onPermResult = function (kind, granted) {
    if (ww.open && ww.micChain && (kind === "mic" || kind === "notif")) {
      if (kind === "mic") {
        if (!granted) { ww.micChain = false; render(); try { toast(T("Microphone is needed for “Jilan” — tap Allow again", "“Jilan” ke liye mic zaroori hai — dobara Allow karein", "“جیلان” کے لیے مائیک ضروری ہے — دوبارہ اجازت دیں"), "warn"); } catch (e) {} return; }
        N.call("requestPerm", "notif"); return;
      }
      ww.micChain = false; next(); return; // notifications are nice-to-have; move on either way
    }
    return _opr ? _opr(kind, granted) : undefined;
  };

  // coming back from the overlay settings screen → re-check and move on by itself
  function onBack() {
    if (!ww.open) return;
    const step = ww.steps[ww.idx], st = nj("voskGet");
    if (step === "overlay" && ww.waitOverlay) {
      ww.waitOverlay = false;
      if (st.overlay) { try { toast("✓ " + T("Allowed", "Ijazat mil gayi", "اجازت مل گئی"), "ok"); } catch (e) {} next(); }
      else render();
    } else if (step === "perm" && st.mic && notifOK()) { ww.micChain = false; next(); }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(onBack, 300); });
  const _foc = window.onAppFocus;
  window.onAppFocus = onAppFocus = function () { try { onBack(); } catch (e) {} const r = _foc ? _foc.apply(this, arguments) : undefined; try { if (window.__keyBack) setTimeout(window.__keyBack, 500); } catch (e) {} return r; };

  function turnOnNow() {
    try { if (typeof hfOn !== "undefined" && hfOn) N.call("handsFreeStop"); } catch (e) {}
    N.call("voskSet", true);
    try { toast(T("Wake word ON — say “Jilan”", "Wake word ON — “Jilan” bolein", "ویک ورڈ آن — “جیلان” بولیں"), "ok"); } catch (e) {}
    setTimeout(() => { try { renderVosk(); } catch (e) {} }, 600); setTimeout(() => { try { renderVosk(); } catch (e) {} }, 3000);
  }
  // the wake-word switch now opens the guided sheet instead of a chain of separate pop-ups
  function hookCard() {
    const sw = document.getElementById("voskOn"); if (!sw || sw.__ww) return; sw.__ww = 1;
    const old = sw.onchange;
    sw.onchange = e => {
      if (e.target.checked) {
        const st = nj("voskGet");
        if (allSet(st)) { turnOnNow(); return; } // nothing to set up
        e.target.checked = false; openSheet(); return;
      }
      return old && old(e);
    };
    // big friendly button on the card
    const card = document.getElementById("voskCard");
    if (card && !document.getElementById("wwStart")) {
      const b = document.createElement("button"); b.id = "wwStart"; b.className = "btn gold full"; b.style.cssText = "margin:10px 0 4px;padding:13px;font-size:15px";
      b.textContent = T("▶ Turn on “Jilan”", "▶ “Jilan” ON karein", "▶ “جیلان” آن کریں");
      b.onclick = () => { if (allSet(nj("voskGet"))) turnOnNow(); else openSheet(); };
      const first = card.querySelector(".perm"); if (first && first.nextSibling) card.insertBefore(b, first.nextSibling); else card.appendChild(b);
      // tuck the small extra buttons away
      const ov = document.getElementById("voskOverlay"), row = ov && ov.parentElement;
      if (row && !row.closest("details")) { const d = document.createElement("details"); d.style.marginTop = "10px"; const sm = document.createElement("summary"); sm.className = "note"; sm.textContent = T("More settings", "Mazeed settings", "مزید سیٹنگز"); d.appendChild(sm); row.parentElement.insertBefore(d, row); d.appendChild(row); }
    }
  }
  const _rv = window.renderVosk;
  if (_rv) window.renderVosk = renderVosk = function () { const r = _rv.apply(this, arguments); try { hookCard(); const st = nj("voskGet"), b = document.getElementById("wwStart"); if (b) b.classList.toggle("hidden", !!st.on); } catch (e) {} return r; };
  const _ovs = window.onVoskState;
  window.onVoskState = function () { try { _ovs && _ovs(); } catch (e) {} try { hookCard(); const b = document.getElementById("wwStart"); if (b) b.classList.toggle("hidden", !!nj("voskGet").on); } catch (e) {} };
  try { if (wwAvail()) { hookCard(); renderVosk(); } } catch (e) {}

  /* ======================= 2) SHORT AI-KEY CARD ======================= */
  let keyAsked = false;
  const FREE_LINE = () => T("Without a key you can still use reminders, alarms, torch, QR scan, notes and free pictures.", "Key ke baghair bhi reminders, alarm, torch, QR scan, notes aur free tasveerein chalti hain.", "کی کے بغیر بھی ریمائنڈر، الارم، ٹارچ، QR اسکین، نوٹس اور مفت تصویریں چلتی ہیں۔");
  if (typeof keyCardHTML === "function") {
    keyCardHTML = function (where) {
      if (keyOffer) return '<h3>✅ ' + E(T("Key found — use it?", "Key mil gayi — laga dein?", "کی مل گئی — لگا دیں؟")) + '</h3><div class="note" style="margin-bottom:10px">' + E(T("Found in your clipboard:", "Clipboard mein mili:", "کلپ بورڈ میں ملی:")) + " <b>" + E(keyOffer.slice(0, 6)) + "…" + E(keyOffer.slice(-4)) + '</b></div><button class="btn gold full" data-k="use" style="padding:15px;font-size:16px">✓ ' + E(T("Use this key", "Ye key lagayein", "یہ کی لگائیں")) + '</button><button class="btn ghost sm full" data-k="no" style="margin-top:8px">' + E(T("Not now", "Abhi nahi", "ابھی نہیں")) + "</button>";
      return '<h3>🔑 ' + E(T("Turn on AI chat — free", "AI chat ON karein — free", "اے آئی چیٹ آن کریں — مفت")) + ' <span class="rt">' + (where === "home" ? '<button class="iconbtn" data-k="hide" aria-label="Hide">✕</button>' : "") + "</span></h3>" +
        '<button class="btn gold full" data-k="get" style="padding:15px;font-size:16px">' + E(T("Get free key (1 minute)", "Free key lein (1 minute)", "مفت کی لیں (1 منٹ)")) + " ↗</button>" +
        '<div class="note" style="margin:8px 0 6px;line-height:1.6">' + E(T("Google opens → tap Create API key → tap Copy → come back. Jilan finds the key by itself.", "Google khulega → Create API key → Copy dabayein → wapas aayein. Jilan key khud dhoond legi.", "گوگل کھلے گا → Create API key → Copy دبائیں → واپس آئیں۔ جیلان کی خود ڈھونڈ لے گی۔")) + "</div>" +
        '<div class="note" style="margin-bottom:6px">' + E(FREE_LINE()) + "</div>" +
        '<details><summary class="note">' + E(T("Help / paste key myself", "Madad / key khud paste karein", "مدد / کی خود پیسٹ کریں")) + "</summary>" +
        '<button class="btn ghost sm full" data-k="vid" style="margin-top:8px">▶ ' + E(T("Watch how (video)", "Tareeqa dekhein (video)", "طریقہ دیکھیں (ویڈیو)")) + "</button>" +
        '<div class="row" style="margin-top:8px"><button class="btn ghost sm" data-k="paste">📋 ' + E(T("Paste", "Paste", "پیسٹ")) + '</button><input data-k="inp" placeholder="AQ… / AIza…" autocomplete="off" spellcheck="false"><button class="btn sm" data-k="save">' + E(T("Save", "Save", "محفوظ")) + "</button></div></details>" +
        '<div class="note" style="margin-top:6px;opacity:.8">' + E(T("Free. Stays on this phone, sent only to Google.", "Free. Sirf is phone par rehti hai, sirf Google ko jaati hai.", "مفت۔ صرف اس فون پر رہتی ہے، صرف گوگل کو جاتی ہے۔")) + "</div>";
    };
    window.keyCardHTML = keyCardHTML;
    // remember that the user went to get a key, so the return trip is checked at once and a hint is shown if nothing was copied
    document.addEventListener("click", e => { const b = e.target && e.target.closest && e.target.closest('[data-k="get"]'); if (b) keyAsked = true; }, true);
    const back = window.__keyBack = async () => {
      if (!keyAsked || !nf("readClipboard")) return;
      try { if (localStorage.getItem(LS_KEY)) { keyAsked = false; return; } } catch (e) {}
      try { await checkClipForKey(); } catch (e) {}
      keyAsked = false;
      try { if (!localStorage.getItem(LS_KEY) && !keyOffer) toast(T("No key copied yet — on the Google page tap Copy next to the key, then come back.", "Abhi key copy nahi hui — Google page par key ke saath Copy dabayein, phir wapas aayein.", "ابھی کی کاپی نہیں ہوئی — گوگل پیج پر کی کے ساتھ Copy دبائیں، پھر واپس آئیں۔"), "warn"); } catch (e) {}
    };
    try { renderKeyCards(); } catch (e) {}
  }
})();
