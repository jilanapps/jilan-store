/* ===== Jilan Assistant v2.1 — Shopping list, QR scanner, Currency tool, Scan to PDF, Find my phone =====
   Loaded after ja-v201.js. Everything stays on the phone. */
"use strict";
(function () {
  /* ---------- tools grid: add the new tools (before Backup) ---------- */
  const NEW_TOOLS = [["shop", "🛒", "Shopping list"], ["qr", "📷", "QR scan"], ["fx", "💱", "Currency"], ["pdf", "📄", "Scan to PDF"]];
  const bi = TOOLS.findIndex(t => t[0] === "backup");
  TOOLS.splice(bi < 0 ? TOOLS.length : bi, 0, ...NEW_TOOLS);
  buildTools();
  ["ja_shop", "ja_fx"].forEach(k => { if (!DATA_KEYS.includes(k)) DATA_KEYS.push(k); if (typeof BACKUP_KEYS !== "undefined" && !BACKUP_KEYS.includes(k)) BACKUP_KEYS.push(k); });

  const _openTool = openTool;
  openTool = function (id) {
    if (curTool === "qr" && id !== "qr") qrStop();
    _openTool(id);
    if (id === "shop") renderShop();
    if (id === "fx") fxInit();
    if (id === "pdf") renderPdf();
    if (id === "qr") qrReset();
  };
  window.openTool = openTool;
  const _go = go;
  go = function (t) { if (curTool === "qr" && !String(t).startsWith("s-more:qr")) qrStop(); return _go(t); };
  window.go = go;

  /* ---------- Guide ---------- */
  const g = [
    ["🛒 Shopping list", "<i>“shopping list mein doodh aur anday daal do”</i> · <i>“add milk and eggs to my shopping list”</i> · <i>“shopping list batao”</i> · <i>“remove milk from shopping list”</i> · <i>“clear shopping list”</i>", "More → Shopping list. Tick items as you buy them"],
    ["📷 QR scan", "<i>“QR scan karo”</i> · <i>“scan QR code”</i>", "More → QR scan: live camera, a photo or a gallery image. Open link, Copy or WhatsApp"],
    ["💱 Currency", "<i>“100 dollar kitne rupay”</i> · <i>“500 riyal to PKR”</i> · <i>“convert 50 euro to rupees”</i>", "Live rates; the last rates are kept for offline use"],
    ["📄 Scan to PDF", "<i>“scan to PDF”</i> · <i>“document scan karo”</i>", "More → Scan to PDF: photos → crop corners → Enhance / B&W → PDF in Downloads/Jilan Assistant"],
    ["📞 Find my phone", "Settings → Find my phone → set a secret code word. SMS that word from any phone and this phone rings loud for 60 seconds, even on silent.", "Not available from v2.1.2 — Google Play Protect blocks apps that can read SMS, so this feature was removed to let the app install."]
  ];
  const last = GUIDE.findIndex(x => /Anything else/.test(x[0]));
  GUIDE.splice(last < 0 ? GUIDE.length : last, 0, ...g);
  try { renderGuide(); } catch (e) {}

  /* ---------- voice intents ---------- */
  const _run = runIntent;
  runIntent = function (it, raw, out) {
    if (!it) return _run(it, raw, out);
    switch (it.k) {
      case "shopAdd": { const n = shopAdd(it.items); say(out, "🛒", n ? L(n + " cheez shopping list mein daal di: " + it.items.join(", "), "Added to shopping list: " + it.items.join(", ")) : L("Ye pehle se list mein hain", "Already on the list")); return true; }
      case "shopRemove": { const n = shopRemove(it.items); say(out, "🛒", n ? L("List se hata diya: " + it.items.join(", "), "Removed: " + it.items.join(", ")) : L("Ye list mein nahi mila", "Not found on the list")); return true; }
      case "shopClear": { const n = getShop().length; setShop([]); say(out, "🛒", L("Shopping list saaf kar di (" + n + ")", "Shopping list cleared (" + n + " items)")); return true; }
      case "shopShow": { const a = getShop().filter(x => !x.done); go("s-more:shop"); say(out, "🛒", a.length ? L("Shopping list: ", "Shopping list: ") + a.map(x => x.t).join(", ") : L("Shopping list khali hai", "Your shopping list is empty")); return true; }
      case "qrScan": go("s-more:qr"); setTimeout(() => qrLive(), 350); say(out, "📷", L("QR scanner khol diya", "QR scanner opened")); return true;
      case "docScan": go("s-more:pdf"); say(out, "📄", L("Scan to PDF khol diya — Camera dabayein", "Scan to PDF opened — tap Camera")); return true;
    }
    return _run(it, raw, out);
  };
  window.runIntent = runIntent;

  /* ================= 1. Shopping list ================= */
  const getShop = () => J("ja_shop", []) || [];
  const setShop = a => { S("ja_shop", a); if (curTool === "shop") renderShop(); };
  window.getShop = getShop;
  function shopAdd(items) {
    const a = getShop(); let n = 0;
    (items || []).forEach(t => { t = String(t || "").trim().slice(0, 80); if (!t) return; const ex = a.find(x => x.t.toLowerCase() === t.toLowerCase()); if (ex) { if (ex.done) { ex.done = false; n++; } return; } a.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t, done: false, ts: Date.now() }); n++; });
    setShop(a); return n;
  }
  function shopRemove(items) {
    const want = (items || []).map(x => String(x).toLowerCase().trim()); const a = getShop();
    const b = a.filter(x => !want.some(w => w && (x.t.toLowerCase() === w || x.t.toLowerCase().includes(w))));
    setShop(b); return a.length - b.length;
  }
  window.shopAdd = shopAdd; window.shopRemove = shopRemove;
  function renderShop() {
    const el = $("shopList"); const a = getShop();
    $("shopActs").classList.toggle("hidden", !a.length);
    if (!a.length) { el.innerHTML = '<div class="empty"><span class="e">🛒</span>Your shopping list is empty. Add items above or say <b>“shopping list mein doodh daal do”</b>.</div>'; return; }
    el.innerHTML = "";
    a.slice().sort((x, y) => (x.done - y.done)).forEach(x => {
      const d = document.createElement("div"); d.className = "item shopitem" + (x.done ? " done" : "");
      d.innerHTML = '<input type="checkbox" class="chk" aria-label="Bought" ' + (x.done ? "checked" : "") + '><div class="t"><span>' + esc(x.t) + '</span></div><button class="iconbtn del" aria-label="Delete">🗑</button>';
      d.querySelector(".chk").onchange = e => { const b = getShop(); const y = b.find(z => z.id === x.id); if (y) y.done = e.target.checked; setShop(b); };
      d.querySelector(".del").onclick = () => setShop(getShop().filter(z => z.id !== x.id));
      el.appendChild(d);
    });
  }
  window.renderShop = renderShop;
  const splitTyped = v => v.split(/\s*(?:,|\n|\baur\b|\band\b|&|\+|،)\s*/).map(x => x.trim()).filter(Boolean);
  $("shopAdd").onclick = () => { const v = $("shopInp").value.trim(); if (!v) return; const n = shopAdd(splitTyped(v)); $("shopInp").value = ""; toast(n ? n + " added" : "Already on the list", n ? "ok" : "warn"); };
  $("shopInp").addEventListener("keydown", e => { if (e.key === "Enter") $("shopAdd").click(); });
  $("shopMic").onclick = () => { voiceMode = "shop"; startVoice(); };
  const _rva = runVoiceAlts;
  runVoiceAlts = function (alts, single) {
    if (voiceMode === "shop") { voiceMode = "cmd"; const t = String((alts || [])[0] || "").trim(); try { resetVoiceUI(); } catch (e) {} if (!t) return; const it = JA.parseIntent(t, { now: Date.now() }); const items = it && it.k === "shopAdd" ? it.items : splitTyped(t); const n = shopAdd(items); toast(n ? "Added: " + items.join(", ") : "Already on the list", n ? "ok" : "warn"); nspeak(n ? L("List mein daal diya", "Added") : L("Pehle se list mein hai", "Already on the list")); return; }
    return _rva(alts, single);
  };
  window.runVoiceAlts = runVoiceAlts;
  $("shopClearDone").onclick = () => setShop(getShop().filter(x => !x.done));
  $("shopClearAll").onclick = async () => { if (await dialog("Clear shopping list?", "All items will be removed.", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Clear all", cls: "danger", v: true }])) setShop([]); };
  $("shopShare").onclick = () => { const a = getShop().filter(x => !x.done); const t = "Shopping list:\n" + a.map(x => "• " + x.t).join("\n"); if (N.fn("shareText")) N.call("shareText", t, "Share list"); else if (navigator.share) navigator.share({ text: t }).catch(() => {}); else toast("Sharing not supported here", "warn"); };

  /* ================= 2. QR scanner (jsQR, bundled, offline) ================= */
  let qrStream = null, qrRaf = 0, qrText = "", jsqrLoading = null;
  function loadJsQR() {
    if (window.jsQR) return Promise.resolve();
    if (jsqrLoading) return jsqrLoading;
    jsqrLoading = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "jsqr.js?v=10"; s.onload = () => res(); s.onerror = () => { jsqrLoading = null; rej(new Error("jsqr")); }; document.head.appendChild(s); });
    return jsqrLoading;
  }
  window.loadJsQR = loadJsQR;
  function qrReset() { $("qrOut").classList.add("hidden"); $("qrState").textContent = "Point the camera at a QR code. Works offline — nothing is uploaded."; }
  function qrStop() { try { cancelAnimationFrame(qrRaf); } catch (e) {} qrRaf = 0; if (qrStream) { qrStream.getTracks().forEach(t => t.stop()); qrStream = null; } const w = $("qrVideoWrap"); if (w) w.classList.add("hidden"); }
  window.qrStop = qrStop;
  function qrFound(text) {
    qrStop(); qrText = String(text || "");
    const isUrl = /^(https?:\/\/|www\.)/i.test(qrText.trim());
    $("qrResult").textContent = qrText; $("qrOut").classList.remove("hidden");
    $("qrOpen").classList.toggle("hidden", !isUrl);
    $("qrState").textContent = isUrl ? "Link found — check it before opening." : "Text found.";
    try { N.call("vibrate", 60); } catch (e) {}
    toast("QR code read", "ok");
  }
  window.qrFound = qrFound;
  function decodeCanvas(cv) {
    const ctx = cv.getContext("2d", { willReadFrequently: true }); const d = ctx.getImageData(0, 0, cv.width, cv.height);
    const r = window.jsQR(d.data, d.width, d.height, { inversionAttempts: "attemptBoth" });
    return r && r.data ? r.data : null;
  }
  window.qrDecodeCanvas = decodeCanvas;
  async function qrLive() {
    qrReset(); qrStop();
    try { await loadJsQR(); } catch (e) { toast("QR reader could not load", "err"); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $("qrState").textContent = "Live scan is not supported here — use Take photo."; return; }
    if (hasBridge() && N.fn("hasCameraPerm") && !N.call("hasCameraPerm")) { N.call("requestPerm", "camera"); $("qrState").textContent = "Allow the camera, then tap Live scan again."; return; }
    try {
      qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) { $("qrState").textContent = "Camera not available for live scan — use Take photo."; return; }
    const v = $("qrVideo"); v.srcObject = qrStream; $("qrVideoWrap").classList.remove("hidden"); try { await v.play(); } catch (e) {}
    $("qrState").textContent = "Scanning…";
    const cv = document.createElement("canvas"); let lastT = 0;
    const tick = t => {
      if (!qrStream) return; qrRaf = requestAnimationFrame(tick);
      if (t - lastT < 180 || v.readyState < 2) return; lastT = t;
      const w = v.videoWidth, h = v.videoHeight; if (!w) return; const sc = Math.min(1, 640 / Math.max(w, h));
      cv.width = Math.round(w * sc); cv.height = Math.round(h * sc); cv.getContext("2d").drawImage(v, 0, 0, cv.width, cv.height);
      const r = decodeCanvas(cv); if (r) qrFound(r);
    };
    qrRaf = requestAnimationFrame(tick);
  }
  window.qrLive = qrLive;
  async function qrFromFile(f) {
    if (!f) return; qrReset(); $("qrState").textContent = "Reading…";
    try { await loadJsQR(); } catch (e) { toast("QR reader could not load", "err"); return; }
    const img = await fileToImage(f); if (!img) { $("qrState").textContent = "Could not open that image."; return; }
    for (const max of [1000, 1600, 600]) {
      const sc = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      const r = decodeCanvas(cv); if (r) { qrFound(r); return; }
    }
    $("qrState").textContent = "No QR code found in that picture. Try again closer and in good light.";
  }
  window.qrFromFile = qrFromFile;
  $("qrLive").onclick = () => qrLive();
  $("qrPhoto").onclick = () => { qrStop(); $("qrCamIn").click(); };
  $("qrGal").onclick = () => { qrStop(); $("qrGalIn").click(); };
  $("qrCamIn").onchange = e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; qrFromFile(f); };
  $("qrGalIn").onchange = e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; qrFromFile(f); };
  $("qrOpen").onclick = () => { let u = qrText.trim(); if (/^www\./i.test(u)) u = "https://" + u; if (N.fn("openUrl")) N.call("openUrl", u); else window.open(u, "_blank"); };
  $("qrCopy").onclick = () => { if (N.fn("copyText")) N.call("copyText", qrText); else if (navigator.clipboard) navigator.clipboard.writeText(qrText).catch(() => {}); toast("Copied", "ok"); };
  $("qrWa").onclick = () => { if (N.fn("shareWhatsApp")) N.call("shareWhatsApp", qrText); else window.open("https://wa.me/?text=" + encodeURIComponent(qrText), "_blank"); };

  function fileToImage(f) {
    return new Promise(res => { const u = URL.createObjectURL(f); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = u; });
  }

  /* ================= 3. Currency (live + offline cache) ================= */
  const CUR = [["PKR", "Pakistani rupee"], ["USD", "US dollar"], ["SAR", "Saudi riyal"], ["AED", "UAE dirham"], ["EUR", "Euro"], ["GBP", "British pound"], ["QAR", "Qatari riyal"], ["KWD", "Kuwaiti dinar"], ["OMR", "Omani rial"], ["BHD", "Bahraini dinar"], ["INR", "Indian rupee"], ["CNY", "Chinese yuan"], ["MYR", "Malaysian ringgit"], ["TRY", "Turkish lira"], ["CAD", "Canadian dollar"], ["AUD", "Australian dollar"]];
  async function fxRates() {
    const c = J("ja_fx", null);
    if (c && c.rates && Date.now() - c.at < 6 * 3600 * 1000) return { rates: c.rates, date: c.date, cached: false };
    try {
      const j = await fetchJSON("https://open.er-api.com/v6/latest/USD", 8000);
      if (j && j.rates && j.rates.PKR) { const o = { at: Date.now(), date: (j.time_last_update_utc || "").slice(5, 16) || new Date().toDateString(), rates: j.rates }; S("ja_fx", o); return { rates: o.rates, date: o.date, cached: false }; }
      throw 0;
    } catch (e) { if (c && c.rates) return { rates: c.rates, date: c.date, cached: true }; return null; }
  }
  window.fxRates = fxRates;
  function fxConv(amt, from, to, rates) { const a = rates[from], b = rates[to]; if (!a || !b) return null; return amt / a * b; }
  window.fxConv = fxConv;
  const fmt = n => n.toLocaleString("en-US", { maximumFractionDigits: n < 1 ? 4 : 2 });
  doCurrency = async function (amt, from, to, out) {
    out && out('<span class="spin"></span> Checking rate…');
    const r = await fxRates();
    if (!r) { say(out, "💱", L("Currency rate ke liye internet chahiye", "Internet needed for currency rates")); return; }
    const v = fxConv(amt, from, to, r.rates);
    if (v == null) { say(out, "💱", L("Ye currency nahi mili", "That currency is not available")); return; }
    say(out, "💱", fmt(amt) + " " + from + " = " + fmt(v) + " " + to + (r.cached ? L(" (rates " + r.date + " ke)", " (rates from " + r.date + ")") : ""));
  };
  window.doCurrency = doCurrency;
  let fxReady = false;
  function fxInit() {
    if (!fxReady) {
      const opts = CUR.map(c => '<option value="' + c[0] + '">' + c[0] + " — " + c[1] + "</option>").join("");
      $("fxFrom").innerHTML = opts; $("fxTo").innerHTML = opts; $("fxFrom").value = "USD"; $("fxTo").value = "PKR"; fxReady = true;
    }
    const c = J("ja_fx", null); if (c && c.date) $("fxNote").textContent = "Rates from " + c.date + ". Voice: “100 dollar kitne rupay” · “500 riyal to PKR”.";
  }
  $("fxSwap").onclick = () => { const a = $("fxFrom").value; $("fxFrom").value = $("fxTo").value; $("fxTo").value = a; $("fxGo").click(); };
  $("fxGo").onclick = async () => {
    const amt = parseFloat($("fxAmt").value); if (!(amt >= 0)) { toast("Enter an amount", "warn"); return; }
    $("fxOut").innerHTML = '<span class="spin"></span>';
    const r = await fxRates(); if (!r) { $("fxOut").textContent = ""; toast("Internet needed for the first rates", "warn"); return; }
    const v = fxConv(amt, $("fxFrom").value, $("fxTo").value, r.rates);
    $("fxOut").textContent = v == null ? "—" : fmt(amt) + " " + $("fxFrom").value + " = " + fmt(v) + " " + $("fxTo").value;
    $("fxNote").textContent = (r.cached ? "Offline — using saved rates from " : "Rates from ") + r.date + " (open.er-api.com).";
  };

  /* ================= 4. Scan to PDF ================= */
  let pdfPages = [], pdfCur = null; // pdfCur = {img, rot, pts:[{x,y}x4 in 0..1], filter}
  const getPdfPages = () => pdfPages; window.getPdfPages = getPdfPages;
  function renderPdf() {
    const el = $("pdfPages"); el.innerHTML = "";
    pdfPages.forEach((p, i) => {
      const d = document.createElement("div"); d.className = "pdfthumb";
      d.innerHTML = '<img alt="" src="' + p + '"><span class="no">' + (i + 1) + '</span><div class="bar2"><button data-a="l" aria-label="Move left">◀</button><button data-a="d" aria-label="Delete page">✕</button><button data-a="r" aria-label="Move right">▶</button></div>';
      d.querySelector('[data-a="l"]').onclick = () => { if (i > 0) { [pdfPages[i - 1], pdfPages[i]] = [pdfPages[i], pdfPages[i - 1]]; renderPdf(); } };
      d.querySelector('[data-a="r"]').onclick = () => { if (i < pdfPages.length - 1) { [pdfPages[i + 1], pdfPages[i]] = [pdfPages[i], pdfPages[i + 1]]; renderPdf(); } };
      d.querySelector('[data-a="d"]').onclick = () => { pdfPages.splice(i, 1); renderPdf(); };
      el.appendChild(d);
    });
    $("pdfSaveRow").classList.toggle("hidden", !pdfPages.length || !!pdfCur);
    if (!$("pdfName").value) $("pdfName").value = "Jilan-scan-" + todayISO();
  }
  window.renderPdf = renderPdf;
  let pdfQueue = [];
  async function pdfLoad(files) {
    pdfQueue = Array.from(files || []); nextPdf();
  }
  async function nextPdf() {
    const f = pdfQueue.shift(); if (!f) return;
    const img = await fileToImage(f); if (!img) { toast("Could not open that image", "err"); nextPdf(); return; }
    // downscale big camera photos to keep memory low
    const sc = Math.min(1, 2000 / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    pdfCur = { src: c, rot: 0, filter: "enh", pts: autoCorners(c) };
    $("pdfEdit").classList.remove("hidden"); $("pdfSaveRow").classList.add("hidden");
    document.querySelectorAll("#pdfFilters .chip").forEach(x => x.classList.toggle("on", x.dataset.f === "enh"));
    drawCrop();
  }
  window.pdfLoad = pdfLoad;
  function rotated(c, rot) {
    if (!rot) return c; const o = document.createElement("canvas"); const r = rot % 4; o.width = r % 2 ? c.height : c.width; o.height = r % 2 ? c.width : c.height;
    const x = o.getContext("2d"); x.translate(o.width / 2, o.height / 2); x.rotate(r * Math.PI / 2); x.drawImage(c, -c.width / 2, -c.height / 2); return o;
  }
  // simple auto-detect: bounding box of pixels that differ from the border colour (works for paper on a darker table)
  function autoCorners(c) {
    try {
      const w = 160, h = Math.max(1, Math.round(c.height / c.width * 160)); const t = document.createElement("canvas"); t.width = w; t.height = h; const x = t.getContext("2d"); x.drawImage(c, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data; const L2 = (i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      let sum = 0, n = 0; for (let i = 0; i < w; i++) { sum += L2(i * 4) + L2(((h - 1) * w + i) * 4); n += 2; } for (let j = 0; j < h; j++) { sum += L2(j * w * 4) + L2((j * w + w - 1) * 4); n += 2; }
      const border = sum / n; let x0 = w, y0 = h, x1 = 0, y1 = 0, cnt = 0;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const l = L2((j * w + i) * 4); if (l > border + 35) { cnt++; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; } }
      if (cnt < w * h * 0.08 || (x1 - x0) < w * 0.3 || (y1 - y0) < h * 0.3) return fullPts();
      const p = (a, b) => ({ x: Math.max(0, Math.min(1, a / w)), y: Math.max(0, Math.min(1, b / h)) });
      return [p(x0, y0), p(x1 + 1, y0), p(x1 + 1, y1 + 1), p(x0, y1 + 1)];
    } catch (e) { return fullPts(); }
  }
  window.pdfAutoCorners = autoCorners;
  const fullPts = () => [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  function drawCrop() {
    const wrap = $("cropWrap"), cv = $("cropCv"); const src = rotated(pdfCur.src, pdfCur.rot);
    const W = Math.min(wrap.clientWidth || 320, 520); const sc = W / src.width; cv.width = Math.round(src.width * sc); cv.height = Math.round(src.height * sc);
    const x = cv.getContext("2d"); x.drawImage(src, 0, 0, cv.width, cv.height);
    const P = pdfCur.pts.map(p => [p.x * cv.width, p.y * cv.height]);
    x.fillStyle = "rgba(0,0,0,.45)"; x.beginPath(); x.rect(0, 0, cv.width, cv.height); x.moveTo(P[0][0], P[0][1]); for (let i = 3; i >= 0; i--) x.lineTo(P[i][0], P[i][1]); x.closePath(); x.fill("evenodd");
    x.strokeStyle = "#5eead4"; x.lineWidth = 2; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke();
    wrap.querySelectorAll(".cropDot").forEach(d => d.remove());
    pdfCur.pts.forEach((p, i) => {
      const d = document.createElement("div"); d.className = "cropDot"; d.style.left = (p.x * 100) + "%"; d.style.top = (p.y * 100) + "%";
      const move = e => { const r = cv.getBoundingClientRect(); const pt = e.touches ? e.touches[0] : e; pdfCur.pts[i] = { x: Math.max(0, Math.min(1, (pt.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (pt.clientY - r.top) / r.height)) }; drawCrop(); e.preventDefault(); };
      const up = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); };
      d.addEventListener("pointerdown", e => { e.preventDefault(); document.addEventListener("pointermove", move); document.addEventListener("pointerup", up); });
      wrap.appendChild(d);
    });
  }
  // perspective warp (homography, inverse mapping) to an upright page
  function homography(src, dst) { // maps dst -> src ; 4 point pairs
    const A = [], b = [];
    for (let i = 0; i < 4; i++) { const [x, y] = dst[i], [u, v] = src[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
    const n = 8; for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
    const h = b.map((v, i) => v / A[i][i]); h.push(1); return h;
  }
  window.pdfHomography = homography;
  function warp(srcCv, pts) {
    const sw = srcCv.width, sh = srcCv.height; const S2 = pts.map(p => [p.x * sw, p.y * sh]);
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    let W = Math.round(Math.max(dist(S2[0], S2[1]), dist(S2[3], S2[2]))), H = Math.round(Math.max(dist(S2[0], S2[3]), dist(S2[1], S2[2])));
    const sc = Math.min(1, 1700 / Math.max(W, H)); W = Math.max(50, Math.round(W * sc)); H = Math.max(50, Math.round(H * sc));
    const h = homography(S2, [[0, 0], [W, 0], [W, H], [0, H]]);
    const sd = srcCv.getContext("2d").getImageData(0, 0, sw, sh).data; const o = document.createElement("canvas"); o.width = W; o.height = H; const ox = o.getContext("2d"); const od = ox.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const z = h[6] * x + h[7] * y + 1; const u = Math.round((h[0] * x + h[1] * y + h[2]) / z), v = Math.round((h[3] * x + h[4] * y + h[5]) / z);
      const di = (y * W + x) * 4; if (u < 0 || v < 0 || u >= sw || v >= sh) { od.data[di] = od.data[di + 1] = od.data[di + 2] = 255; od.data[di + 3] = 255; continue; }
      const si = (v * sw + u) * 4; od.data[di] = sd[si]; od.data[di + 1] = sd[si + 1]; od.data[di + 2] = sd[si + 2]; od.data[di + 3] = 255;
    }
    ox.putImageData(od, 0, 0); return o;
  }
  window.pdfWarp = warp;
  function applyFilter(cv, f) {
    if (f === "orig") return cv; const x = cv.getContext("2d"); const d = x.getImageData(0, 0, cv.width, cv.height); const a = d.data;
    let lo = 255, hi = 0; for (let i = 0; i < a.length; i += 16) { const l = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]; if (l < lo) lo = l; if (l > hi) hi = l; }
    lo = Math.min(lo + 10, 120); hi = Math.max(hi - 10, 140); const k = 255 / Math.max(1, hi - lo);
    for (let i = 0; i < a.length; i += 4) {
      if (f === "bw") { const l = (0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2] - lo) * k; const v = l > 150 ? 255 : l < 90 ? 0 : (l - 90) * 4.25; a[i] = a[i + 1] = a[i + 2] = v; }
      else { for (let c = 0; c < 3; c++) { let v = (a[i + c] - lo) * k; v = v > 235 ? 255 : v; a[i + c] = Math.max(0, Math.min(255, v)); } }
    }
    x.putImageData(d, 0, 0); return cv;
  }
  window.pdfFilter = applyFilter;
  $("pdfCam").onclick = () => $("pdfCamIn").click();
  $("pdfGal").onclick = () => $("pdfGalIn").click();
  $("pdfCamIn").onchange = e => { const f = Array.from(e.target.files || []); e.target.value = ""; pdfLoad(f); };
  $("pdfGalIn").onchange = e => { const f = Array.from(e.target.files || []); e.target.value = ""; pdfLoad(f); };
  document.querySelectorAll("#pdfFilters .chip").forEach(c => c.onclick = () => { if (!pdfCur) return; pdfCur.filter = c.dataset.f; document.querySelectorAll("#pdfFilters .chip").forEach(x => x.classList.toggle("on", x === c)); });
  $("pdfAuto").onclick = () => { if (!pdfCur) return; pdfCur.pts = autoCorners(rotated(pdfCur.src, pdfCur.rot)); drawCrop(); };
  $("pdfFull").onclick = () => { if (!pdfCur) return; pdfCur.pts = fullPts(); drawCrop(); };
  $("pdfRot").onclick = () => { if (!pdfCur) return; pdfCur.rot = (pdfCur.rot + 1) % 4; pdfCur.pts = fullPts(); drawCrop(); };
  $("pdfApply").onclick = () => {
    if (!pdfCur) return; $("pdfState").innerHTML = '<span class="spin"></span> Processing…';
    setTimeout(() => {
      try { const out = applyFilter(warp(rotated(pdfCur.src, pdfCur.rot), pdfCur.pts), pdfCur.filter); pdfPages.push(out.toDataURL("image/jpeg", 0.85)); }
      catch (e) { toast("Could not process this page", "err"); }
      pdfCur = null; $("pdfEdit").classList.add("hidden"); $("pdfState").textContent = pdfPages.length + " page(s). Add more pages or Save PDF."; renderPdf(); nextPdf();
    }, 30);
  };
  function pdfSave(share) {
    if (!pdfPages.length) { toast("Add a page first", "warn"); return; }
    const name = ($("pdfName").value || "Jilan-scan").trim();
    if (!N.fn("pdfBegin")) { toast("Saving PDF works in the Android app (update to v2.1)", "warn"); return; }
    N.call("pdfBegin"); let ok = 0; pdfPages.forEach(p => { if (N.call("pdfAddPage", p)) ok++; });
    if (!ok) { toast("Could not create the PDF", "err"); return; }
    const where = N.call("pdfSave", name, !!share);
    if (where) { toast("Saved: " + where, "ok"); $("pdfState").textContent = "Saved " + ok + " page(s) to " + where; nspeak(L("PDF save ho gayi", "PDF saved")); }
    else toast("Could not save the PDF", "err");
  }
  $("pdfSave").onclick = () => pdfSave(false);
  $("pdfShare").onclick = () => pdfSave(true);

  /* ================= 5. Find my phone (Settings) ================= */
  function renderFind() {
    const card = $("findCard"); if (!card) return;
    const avail = hasBridge() && N.fn("findAvailable") && N.call("findAvailable");
    card.classList.toggle("hidden", !avail); if (!avail) return;
    const st = N.json("findGet") || {}; const perm = !!N.call("hasSmsPerm");
    $("findOn").checked = !!st.on && perm;
    $("findState").textContent = !st.on ? "Off." : !perm ? "Needs the Receive SMS permission — turn the switch on again to allow it." : st.hasCode ? "On — waiting for your code word by SMS." : "Set a code word first.";
  }
  window.renderFind = renderFind;
  let findWait = false;
  $("findOn").onchange = e => {
    const on = e.target.checked; const code = $("findCode").value.trim(); const st = N.json("findGet") || {};
    if (on && code.length < 4 && !st.hasCode) { e.target.checked = false; toast("Set a code word (4+ characters) first", "warn"); $("findCode").focus(); return; }
    if (on && !N.call("hasSmsPerm")) { findWait = true; N.call("requestPerm", "sms"); return; }
    N.call("findSet", on, code.length >= 4 ? code : ""); $("findCode").value = ""; renderFind(); toast(on ? "Find my phone ON" : "Find my phone OFF", "ok");
  };
  $("findSave").onclick = () => { const code = $("findCode").value.trim(); if (code.length < 4) { toast("At least 4 characters", "warn"); return; } N.call("findSet", $("findOn").checked, code); $("findCode").value = ""; toast("Code word saved", "ok"); renderFind(); };
  $("findTest").onclick = () => { if (!N.fn("findTest")) return; N.call("findTest"); toast("Ringing for 60 s — tap Found it — Stop", "ok"); };
  const _opr = onPermResult;
  onPermResult = function (kind, granted) {
    if (kind === "sms") { findWait = false; if (granted) { const code = $("findCode").value.trim(); N.call("findSet", true, code.length >= 4 ? code : ""); $("findCode").value = ""; toast("Find my phone ON", "ok"); } else toast("SMS permission not allowed — Find my phone stays off", "warn"); renderFind(); return; }
    return _opr(kind, granted);
  };
  window.onPermResult = onPermResult;
  const _rs = renderSettings;
  renderSettings = function () { _rs.apply(this, arguments); try { renderFind(); } catch (e) {} };
  window.renderSettings = renderSettings;
  try { renderFind(); } catch (e) {}

  /* ---------- AI chat: page scroll follows new messages (thread is no longer a fixed box) ---------- */
  try {
    new MutationObserver(() => { if (curTab === "s-ai") window.scrollTo(0, document.body.scrollHeight); }).observe($("chat"), { childList: true, subtree: true, characterData: true });
    const ta = $("aiInp"); ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(140, ta.scrollHeight) + "px"; });
  } catch (e) {}
})();

/* ===== v2.1.1: offline wake word "Jilan" (Vosk, native foreground service) ===== */
(function () {
  const SENS = ["Low", "Medium", "High"];
  const avail = () => hasBridge() && N.fn("voskAvailable") && N.call("voskAvailable");
  function renderVosk() {
    const card = $("voskCard"); if (!card) return;
    card.classList.toggle("hidden", !avail()); if (!avail()) return;
    const st = N.json("voskGet") || {};
    $("voskOn").checked = !!st.on; $("voskSens").value = String(st.sens == null ? 1 : st.sens); $("voskSensL").textContent = SENS[+$("voskSens").value];
    const s = String(st.status || "off");
    const dlm = /^(dl|unzip):(\d+):(\d+)$/.exec(s), ready = N.fn("voskModelReady") ? !!N.call("voskModelReady") : true;
    const bar = $("voskDl"); if (bar) { bar.classList.toggle("hidden", !(st.on && (dlm || s === "verify"))); if (dlm) { const pc = Math.floor(+dlm[2] * 100 / Math.max(1, +dlm[3])); $("voskDlBar").style.width = (dlm[1] === "unzip" ? 100 : pc) + "%"; $("voskDlTxt").textContent = dlm[1] === "unzip" ? "Installing voice engine…" : "Downloading voice engine " + pc + "% (" + Math.round(+dlm[2] / 1048576) + " / " + Math.round(+dlm[3] / 1048576) + " MB) — use WiFi"; } else if (s === "verify") $("voskDlTxt").textContent = "Checking the download…"; }
    if ($("voskDel")) $("voskDel").classList.toggle("hidden", !ready || !N.fn("voskModelDelete"));
    if ($("voskRetry")) $("voskRetry").classList.toggle("hidden", !(st.on && s === "error:download"));
    if (st.on && (dlm || s === "verify")) { clearTimeout(window.__voskPoll); window.__voskPoll = setTimeout(renderVosk, 1000); }
    $("voskState").textContent = !st.on ? (ready ? "Off. Voice engine is downloaded." : "Off. Turning it on downloads the voice engine once (about 40 MB — use WiFi).") : !st.mic ? "Needs the microphone permission." : dlm || s === "verify" ? "Getting the voice engine ready — keep the app open or come back later." : s === "error:download" ? "Download failed — check internet and tap Retry download (it continues where it stopped)." : s === "error:cancelled" ? "Download stopped." : s === "loading" ? "Preparing the offline voice model (first time takes a few seconds)…" : s === "listening" ? "On — listening for “Jilan”." : s === "paused" ? "On — paused while Jilan is listening to you." : s.startsWith("error") ? "Could not start (" + s.slice(6) + "). Turn it off and on again." : "Starting…";
    $("voskOverlay").textContent = (st.overlay ? "✓ " : "") + "Display over other apps";
    $("voskBattery").textContent = (st.battery ? "✓ " : "") + "Battery: no restriction";
  }
  window.renderVosk = renderVosk;
  window.onVoskState = () => { try { renderVosk(); } catch (e) {} };
  window.onVoskWake = () => { try { go("s-home"); if (!convo.on) convoStart(); } catch (e) {} };
  $("voskOn").onchange = async e => {
    const on = e.target.checked;
    if (on) {
      const st = N.json("voskGet") || {};
      if (!st.overlay) {
        const ok = await dialog("Allow Jilan over other apps?", "So “Jilan” can open the assistant on top of WhatsApp or any other app, turn on <b>Display over other apps</b> for Jilan Assistant on the next screen, then come back.", [{ label: "Later", cls: "ghost", v: false }, { label: "Open settings", v: true }]);
        if (ok) N.call("openOverlaySettings");
      }
      try { if (typeof hfOn !== "undefined" && hfOn) N.call("handsFreeStop"); } catch (er) {}
    }
    if (on && N.fn("voskModelReady") && !N.call("voskModelReady")) {
      const wifi = N.fn("onWifi") ? !!N.call("onWifi") : true;
      const go2 = await dialog("Download voice engine?", "The offline “Jilan” wake word needs a one-time download of about <b>40 MB</b>." + (wifi ? "" : " <b>You are not on WiFi</b> — this will use mobile data."), [{ label: "Cancel", cls: "ghost", v: false }, { label: "Download", v: true }]);
      if (!go2) { e.target.checked = false; return; }
    }
    N.call("voskSet", on); toast(on ? (N.fn("voskModelReady") && !N.call("voskModelReady") ? "Downloading voice engine…" : "Offline wake word ON — say “Jilan”") : "Offline wake word OFF", "ok");
    setTimeout(renderVosk, 600); setTimeout(renderVosk, 3000);
  };
  if ($("voskRetry")) $("voskRetry").onclick = () => { N.call("voskSet", false); setTimeout(() => { N.call("voskSet", true); setTimeout(renderVosk, 800); }, 600); };
  if ($("voskDel")) $("voskDel").onclick = async () => { if (!(await dialog("Delete voice engine?", "Frees about 70 MB. The offline “Jilan” wake word turns off; turning it on again downloads it again (40 MB).", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Delete", cls: "danger", v: true }]))) return; N.call("voskModelDelete"); toast("Voice engine deleted", "ok"); setTimeout(renderVosk, 1500); };
  $("voskSens").oninput = () => { $("voskSensL").textContent = SENS[+$("voskSens").value]; };
  $("voskSens").onchange = () => { $("voskSensL").textContent = SENS[+$("voskSens").value]; N.call("voskSens", +$("voskSens").value); toast("Sensitivity: " + SENS[+$("voskSens").value], "ok"); };
  $("voskOverlay").onclick = () => N.call("openOverlaySettings");
  $("voskBattery").onclick = () => N.call("openBatterySettings");
  $("voskAuto").onclick = () => { const r = N.call("openAutostart"); if (r === "appinfo") toast("Open Battery / Autostart in App info", "warn"); };
  // the in-app recognizer and the wake word cannot share the mic: pause Vosk while the app listens
  const pause = () => { if (avail()) N.call("voskPause"); };
  let resT = null;
  const resumeLater = () => { if (!avail()) return; clearTimeout(resT); resT = setTimeout(() => { if (!listening && !convo.on) N.call("voskResume"); }, 1500); };
  window.voskPauseHook = pause; window.voskResumeHook = resumeLater;
  const _sv = startVoice; startVoice = function () { pause(); return _sv.apply(this, arguments); }; window.startVoice = startVoice;
  const _cs = convoStart; convoStart = function () { pause(); return _cs.apply(this, arguments); }; window.convoStart = convoStart;
  const _rv = resetVoiceUI; resetVoiceUI = function () { const r = _rv.apply(this, arguments); resumeLater(); return r; }; window.resetVoiceUI = resetVoiceUI;
  const _cst = convoStop; convoStop = function () { const r = _cst.apply(this, arguments); resumeLater(); return r; }; window.convoStop = convoStop;
  document.addEventListener("visibilitychange", () => { if (document.hidden) resumeLater(); else renderVosk(); });
  const _rs2 = renderSettings; renderSettings = function () { _rs2.apply(this, arguments); try { renderVosk(); } catch (e) {} }; window.renderSettings = renderSettings;
  GUIDE.splice(1, 0, ["🎧 Offline wake word", "Settings → Offline wake word → ON, then just say <i>“Jilan”</i> — screen off, locked, no internet, or while WhatsApp or another app is open. Then say your command.", "Uses more battery. Not while another app is using the mic (calls, voice notes, video). Calling your son Jilan nearby may wake it — use Low sensitivity"]);
  try { renderGuide(); renderVosk(); } catch (e) {}
})();
