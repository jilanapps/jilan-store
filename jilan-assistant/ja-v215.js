/* ===== Jilan Assistant v2.1.5 — free images (no key) + picture videos =====
 * Google's free Gemini keys have no image output. When Gemini image fails (or no key),
 * pictures come from the free anonymous image service (image.pollinations.ai — 1 image per
 * ~45 s per internet connection, 768px max, small logo in the corner, safe mode on).
 * "Picture video" = 3 free pictures stitched on the phone into a ~11 s slideshow with
 * gentle zoom + crossfade (canvas + MediaRecorder). It is NOT real AI motion video —
 * no free no-key text-to-video API exists (checked 2026-12-04: all video models need a paid key).
 */
(function () {
  const FREE_GAP = 46000, FREE_KEY = "ja_free_last", FREEONLY_KEY = "ja_img_freeonly";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  window.jaImgFreeOnly = () => { const t = +localStorage.getItem(FREEONLY_KEY) || 0; return Date.now() - t < 864e5; };
  window.jaImgFreeMark = () => { try { localStorage.setItem(FREEONLY_KEY, String(Date.now())); } catch (e) {} };

  const b64 = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = rej; fr.onload = () => res(String(fr.result).split(",")[1] || ""); fr.readAsDataURL(blob); });

  /* English prompts (the free model understands English best). Uses the user's own key once if present. */
  window.jaEnPrompts = async function (prompt, n) {
    prompt = String(prompt || "").trim(); n = n || 1;
    const fallback = () => { const v = [", wide view", ", close-up detail", ", different angle, soft cinematic light", ", evening light"]; return Array.from({ length: n }, (_, i) => prompt + (n > 1 ? v[i % v.length] : "")); };
    const key = localStorage.getItem(LS_KEY); if (!key || !navigator.onLine) return fallback();
    const ask = n === 1
      ? "Rewrite this picture request as ONE short English image-generation prompt (max 40 words, describe the scene only, keep it family-safe). Reply with JSON {\"prompts\":[\"...\"]} only.\nRequest: " + prompt
      : "Turn this request into " + n + " short English image-generation prompts for consecutive scenes of one short slideshow video about the same subject (max 35 words each, same style, family-safe). Reply with JSON {\"prompts\":[...]} only.\nRequest: " + prompt;
    try {
      const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 8000);
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(key), { method: "POST", signal: ac.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: ask }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.6 } }) });
      clearTimeout(tm); if (!r.ok) return fallback();
      const j = await r.json(); const t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || "").join("");
      const a = (JSON.parse(t.replace(/^```(?:json)?|```$/g, "").trim()).prompts || []).map(x => String(x).trim()).filter(Boolean);
      if (a.length >= n) return a.slice(0, n);
      return a.length ? a.concat(fallback().slice(a.length)) : fallback();
    } catch (e) { return fallback(); }
  };

  /* v2.2.4: the service puts a small mark in the bottom strip. We ask for a taller picture
     (768x840) and keep only the top square, so the mark is cut off and the picture stays square.
     Works on a same-origin blob URL, so the canvas is never tainted. */
  async function cropSquare(blob) {
    try {
      const u = URL.createObjectURL(blob);
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
      const w = im.naturalWidth, h = im.naturalHeight; URL.revokeObjectURL(u);
      if (!w || h <= w) return null;
      const cv = document.createElement("canvas"); cv.width = w; cv.height = w;
      cv.getContext("2d").drawImage(im, 0, 0, w, w, 0, 0, w, w);
      const d = cv.toDataURL("image/jpeg", 0.92).split(",")[1];
      return d ? { data: d, mime: "image/jpeg", model: "free", free: true } : null;
    } catch (e) { return null; }
  }

  /* one free picture → { data (base64), mime, model, free } or null */
  window.jaFreeImage = async function (prompt, seed, onWait) {
    const url = "https://image.pollinations.ai/prompt/" + encodeURIComponent(String(prompt).slice(0, 400)) + "?width=768&height=840&nologo=true&safe=true&seed=" + (seed || 1);
    for (let at = 0; at < 4; at++) {
      const since = Date.now() - (+localStorage.getItem(FREE_KEY) || 0);
      if (since < FREE_GAP) { const w = Math.ceil((FREE_GAP - since) / 1000); onWait && onWait(w); await sleep(FREE_GAP - since); }
      let r;
      try { const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 120000); r = await fetch(url, { signal: ac.signal, cache: "no-store" }); clearTimeout(tm); }
      catch (e) { if (!navigator.onLine) return null; await sleep(3000); continue; }
      const ct = r.headers.get("content-type") || "";
      if (r.ok && /^image\//.test(ct)) {
        try { localStorage.setItem(FREE_KEY, String(Date.now())); } catch (e) {}
        const blob = await r.blob(); const sq = await cropSquare(blob); if (sq) return sq; return { data: await b64(blob), mime: ct.split(";")[0] || "image/jpeg", model: "free", free: true };
      }
      if (r.status === 402 || r.status === 429 || r.status === 503) {
        let w = +(r.headers.get("retry-after") || 0);
        if (!w) { try { const j = await r.json(); const m = /after\s+(\d+)\s*s/i.exec((j && j.error && j.error.message) || ""); w = m ? +m[1] : 15; } catch (e) { w = 15; } }
        w = Math.max(3, Math.min(w, 60)); onWait && onWait(w); await sleep(w * 1000 + 300); continue;
      }
      return null; // refused / bad request (safe mode can refuse some prompts)
    }
    return null;
  };

  /* ---------------- picture video ---------------- */
  const genVids = window.jaGenVids = {};
  const pickMime = () => { if (!window.MediaRecorder) return ""; for (const m of ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) {} } return ""; };
  const loadImg = g => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = "data:" + g.mime + ";base64," + g.data; });

  async function makeSlideshow(imgs, onProg) {
    const mime = pickMime(); if (!mime) throw new Error("rec");
    const W = 720, H = 1280, FPS = 30, PER = 3.6, FADE = 0.7;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const ctx = cv.getContext("2d");
    const els = []; for (const g of imgs) els.push(await loadImg(g));
    // pre-render a blurred backdrop per picture (fills the vertical frame)
    const bgs = els.map(im => { const c = document.createElement("canvas"); c.width = W / 4; c.height = H / 4; const x = c.getContext("2d"); try { x.filter = "blur(8px)"; } catch (e) {} const s = Math.max(c.width / im.width, c.height / im.height); x.drawImage(im, (c.width - im.width * s) / 2, (c.height - im.height * s) / 2, im.width * s, im.height * s); return c; });
    const total = els.length * PER;
    const draw = (t) => {
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
      const i = Math.min(els.length - 1, Math.floor(t / PER));
      const layer = (k, alpha) => {
        if (k < 0 || k >= els.length || alpha <= 0) return; ctx.globalAlpha = alpha;
        ctx.drawImage(bgs[k], 0, 0, W, H); ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(0, 0, W, H);
        const lt = Math.max(0, Math.min(1, (t - k * PER) / (PER + FADE))); const z = 1 + 0.12 * lt; const dir = k % 2 ? -1 : 1;
        const sz = W * z, x = (W - sz) / 2 + dir * 18 * lt, y = (H - sz) / 2 - 10 * lt;
        ctx.drawImage(els[k], x, y, sz, sz); ctx.globalAlpha = 1;
      };
      layer(i, 1);
      const into = t - i * PER; if (i + 1 < els.length && into > PER - FADE) layer(i + 1, (into - (PER - FADE)) / FADE);
    };
    draw(0);
    const stream = cv.captureStream(FPS); const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3000000 }); const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const done = new Promise(r => { rec.onstop = r; });
    rec.start(250); const t0 = performance.now();
    await new Promise(res => { const iv = setInterval(() => { const t = (performance.now() - t0) / 1000; if (t >= total) { clearInterval(iv); draw(total - 0.001); res(); return; } draw(t); onProg && onProg(t / total); }, 1000 / FPS); });
    await sleep(200); rec.stop(); await done; stream.getTracks().forEach(tr => tr.stop());
    const type = mime.split(";")[0]; return { blob: new Blob(chunks, { type: type }), mime: type, secs: Math.round(total) };
  }

  window.jaVidHtml = function (m) {
    const v = genVids[m.gvid];
    if (!v) return "🎬 " + esc(m.t) + '<div class="note">(Video was shown earlier — not kept after closing the app.)</div>';
    return "🎬 " + esc(m.t) + '<video class="gimg" controls playsinline preload="metadata" style="width:100%;max-height:60vh;background:#000;border-radius:12px" src="' + v.url + '"></video>' +
      '<div class="row" style="gap:6px"><button class="btn sm" data-vs="' + m.gvid + '">💾 Save to Gallery</button><button class="btn ghost sm" data-vh="' + m.gvid + '">Share</button></div>' +
      '<div class="note" style="font-size:11px;opacity:.75">Picture video (' + v.secs + ' s, made from ' + v.n + ' pictures by a free image service — not real motion)</div>';
  };

  window.jaVidSave = async function (id, share) {
    const v = genVids[id]; if (!v) return;
    const fn = share ? "shareVideo" : "saveVideo";
    if (N.fn(fn)) { const d = await b64(v.blob); const ok = N.call(fn, d, v.mime); if (!share) toast(ok ? "Saved to Gallery (Movies/Jilan Assistant)" : "Could not save — allow storage and try again", ok ? "ok" : "err"); else if (!ok) toast("Could not share the video", "err"); return; }
    if (hasBridge()) { toast(L("Video save/share ke liye app update karein (More › Check for update)", "Update the app to save or share videos (More › Check for update)"), "warn"); return; }
    if (share && navigator.canShare) { try { const f = new File([v.blob], "jilan-video." + (/mp4/.test(v.mime) ? "mp4" : "webm"), { type: v.mime }); if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) {} }
    try { const a = document.createElement("a"); a.href = v.url; a.download = "jilan-video." + (/mp4/.test(v.mime) ? "mp4" : "webm"); document.body.appendChild(a); a.click(); a.remove(); } catch (e) { toast("Download not supported here", "err"); }
  };

  window.jaVidGenerate = async function (prompt, out) {
    prompt = String(prompt || "").trim();
    if (!prompt) {
      go("s-ai"); window.jaVidAwait = Date.now();
      const q = L("Kis cheez ki video banaun? Thora sa bata dein video mein kya ho.", "What should the video show? Tell me in a few words.");
      const chq = getChat(); chq.push({ r: "a", t: "🎬 " + q }); saveChat(chq); renderChat(); try { $("aiInp").focus(); } catch (e) {}
      try { if (typeof out === "function") { out('<div class="note">🎬 ' + esc(q) + "</div>"); nspeak(q); } } catch (e) {}
      return;
    }
    window.jaVidAwait = 0;
    if (!navigator.onLine) { toast("No internet — video creation needs a connection", "warn"); return; }
    go("s-ai"); setReplyFor(prompt);
    const ch = getChat(); ch.push({ r: "u", t: "🎬 " + prompt }); saveChat(ch); renderChatPending("🎬 " + prompt, null);
    const st = t => { try { const tp = $("chat").querySelector(".typing"); if (tp) tp.textContent = t; } catch (e) {} };
    const N_PICS = 3;
    st("🎬 " + L("Picture video ban rahi hai — 3 tasveerein banengi, 2-3 minute lagenge. App khuli rakhein.", "Making a picture video — 3 pictures, about 2-3 minutes. Keep the app open."));
    try { out && out('<div class="note">🎬 ' + esc(L("Picture video ban rahi hai, 2-3 minute lagenge…", "Making a picture video, about 2-3 minutes…")) + "</div>"); } catch (e) {}
    const ps = await jaEnPrompts(prompt, N_PICS); const seed = Math.floor(Math.random() * 1e6); const imgs = [];
    for (let k = 0; k < N_PICS; k++) {
      st("🎨 " + L("Tasveer " + (k + 1) + " / " + N_PICS + " ban rahi hai…", "Making picture " + (k + 1) + " of " + N_PICS + "…"));
      const g = await jaFreeImage(ps[k], seed + k, w => st("⏳ " + L("Tasveer " + (k + 1) + " / " + N_PICS + " — thora intezar, " + w + " second…", "Picture " + (k + 1) + " of " + N_PICS + " — waiting " + w + " s…")));
      if (g) imgs.push(g);
    }
    const c2 = getChat();
    if (imgs.length < 2) { const m = L("Video nahi ban saki. Thori der baad dobara try karein.", "Couldn't make the video. Please try again in a little while."); c2.push({ r: "a", t: "⚠️ " + m, err: true }); saveChat(c2); renderChat(); nspeak(m); hfArmFinish(); return; }
    let v = null;
    try { st("🎬 " + L("Video jor raha hoon…", "Putting the video together…")); v = await makeSlideshow(imgs, p => st("🎬 " + L("Video jor raha hoon… ", "Putting the video together… ") + Math.round(p * 100) + "%")); }
    catch (e) { v = null; }
    if (!v || !v.blob.size) { // recorder not available: still give the pictures
      if (window.jaMark) for (let k = 0; k < imgs.length; k++) imgs[k] = await jaMark(imgs[k]);
      imgs.forEach((g, k) => { const id = uid(); genImgs[id] = g; c2.push({ r: "a", t: prompt + " (" + (k + 1) + ")", gimg: id }); });
      c2.push({ r: "a", t: L("Is phone par video jorna mumkin nahi hua, tasveerein upar hain.", "This phone could not join the video, so here are the pictures.") }); saveChat(c2); renderChat(); hfArmFinish(); return;
    }
    const id = uid(); genVids[id] = { blob: v.blob, url: URL.createObjectURL(v.blob), mime: v.mime, secs: v.secs, n: imgs.length };
    c2.push({ r: "a", t: prompt, gvid: id }); saveChat(c2); histPush("a", "🎬 picture video: " + prompt); renderChat();
    const m = L("Video tayyar hai", "Your video is ready"); out && out("🎬 " + esc(m)); nspeak(m); hfArmFinish();
  };

  /* ---------------- routing: "video bana do" etc. ---------------- */
  JA.parseVideoCmd = function (raw) {
    const u = String(raw || "").trim().replace(/^(?:hey |ok )?jilan[, ]+/i, "");
    const VN = /(?:^|[^a-z])(?:video|videos|vedio|vidio|vdo|clip|reel|slideshow)(?![a-z])|ویڈیو|وڈیو|ریل|वीडियो/i;
    const VB = /(?:^|[^a-z])(?:bana|banao|banado|banaa|banayein|banaen|banaiye|banaye|bnao|bna|create|generate|make)(?![a-z])|بنا|बना/i;
    if (!VN.test(u) || !VB.test(u)) return null;
    if (/\b(?:download|youtube|dikhao|show|send|bhejo|edit|call|record|kaise banate|how to make)\b/i.test(u)) return null;
    const pr = (" " + u + " ").replace(/[?؟!.,]/g, " ")
      .replace(/\b(?:kya|kia|tum|ap|aap|mere|meri|mera|liye|lie|mujhe|muje|ek|aik|one|short|choti|chhoti|kar|kr|karo|sakte|sakti|sakta|skte|ho|hain|hai|please|plz|can|could|would|you|u|for|me|my|a|an|the|of|about|ki|ka|ke|ko|par|pe|do|dein|de|bana|banao|banado|banaa|banayein|banaen|banaiye|banaye|bnao|bna|create|generate|make|video|videos|vedio|vidio|vdo|clip|reel|slideshow|picture|tasveer|tasveeron|wali|wala|jilan|hey|ok)\b/gi, " ")
      .replace(/(?:کیا|تم|آپ|میرے|لیے|ایک|کر|سکتے|ہو|ہیں|کی|کا|کے|پر|بنا|بناؤ|بناو|دو|دیں|ویڈیو|وڈیو|ریل|تصویروں|والی)/g, " ")
      .replace(/\s+/g, " ").trim();
    return { k: "vidGen", prompt: pr.length >= 3 ? pr : "" };
  };
  const _pic = JA.parseImageCmd; JA.parseImageCmd = function (t) { return JA.parseVideoCmd(t) ? null : _pic(t); };

  const _send = aiSend;
  aiSend = async function (fromVoice, override) {
    const txt = (override || $("aiInp").value).trim();
    if (txt && !aiImage && !override) {
      if (window.jaVidAwait && Date.now() - window.jaVidAwait < 600000 && !JA.parseIntent(txt, { now: Date.now() })) { $("aiInp").value = ""; return jaVidGenerate(txt); }
      const vc = JA.parseVideoCmd(txt); if (vc) { $("aiInp").value = ""; return jaVidGenerate(vc.prompt); }
    }
    return _send(fromVoice, override);
  };
  const _alts = runVoiceAlts;
  runVoiceAlts = function (alts, single) {
    alts = (alts || []).map(a => String(a || "").trim()).filter(Boolean);
    if (alts.length && (voiceMode === "cmd" || voiceMode == null)) {
      for (const a of alts) { const vc = JA.parseVideoCmd(a); if (vc) { try { resetVoiceUI(); vout('<div class="note">🎧 Heard: “' + esc(alts[0]) + "”</div>"); } catch (e) {} jaVidGenerate(vc.prompt, h => { try { vout(h); } catch (e) {} }); return; } }
    }
    return _alts(alts, single);
  };
})();
(function () { const b = document.getElementById("aiVidGen"); if (b) b.onclick = () => { const t = $("aiInp").value.trim(); $("aiInp").value = ""; jaVidGenerate(t); }; })();
/* v2.1.5: "which AI/tool made this app" — always the owner answer, never a builder tool (Dr Asif's order 2026-12-04) */
(function () {
  const TOOL_RE = /\b(muse|meta|claude|chat\s*gpt|openai|gemini|ai|a\.i\.|tool|software|platform|builder)\b[^\n]{0,40}?\b(bani|banai|banayi|banaya|bnaya|bnai|made|built|created|developed|coded|programmed|written|likhi|develop)\b|\b(made|built|created|developed|coded|programmed|written)\s+(with|by|using|on|in)\s+(muse|meta|ai|which|what|an?\s+ai|claude|chatgpt)|\b(which|what|kon\s*si|konsi|kaun\s*si|kis)\s+(ai|tool|app|software|platform|website)\b[^\n]{0,40}\b(made|built|created|developed|bani|banai|banaya|bnaya)\b|(میوز|میٹا|اے\s*آئی)[^\n]{0,25}(بنی|بنایا|بنائی)/i;
  const CTX = /\b(muse|claude|chat\s*gpt|openai|app|apps|you|tum|tumhe|aap|ap|ye|yeh|ya|this|is|iss|jilan|assistant)\b|ایپ|تم|آپ|یہ|اس|جیلان/i;
  const MAKER2 = /\b(kis\s*ne|kisne|kon\s*ne|kaun\s*ne)\b[^\n]{0,30}\b(banaya|bnaya|banai|banayi|bani)\b|\bwho\s+(made|created|built|developed|designed|coded|programmed|wrote)\b|\b(kis\s*ne|kisne|kon\s*ne|kaun\s*ne)\b[^\n]{0,30}\b(code|coding|develop|program)|کس\s*نے/i;
  function lg(t) { const c = typeof curReply === "string" ? curReply : "en"; if (/^(en|ur|ru)$/.test(c)) return c; return /[\u0600-\u06FF]/.test(t) ? "ur" : "ru"; }
  window.jaMakerAnswer = function (text) {
    const t = String(text || "").trim(); if (!t || t.length > 140) return null;
    if (!((TOOL_RE.test(t) && CTX.test(t)) || MAKER2.test(t))) return null;
    if (/\b(which|what|kon\s*si|konsi|kaun\s*si)\s+ai\b[^\n]{0,30}\b(answer|reply|jawab|chat|use\s+karti|use\s+karta|chalti)\b/i.test(t) && !/\b(made|built|bani|banai|banaya)\b/i.test(t)) return null; // "which AI answers" -> model may say Gemini
    const l = lg(t);
    if (l === "ur") return "جیلان اسسٹنٹ ایپ ڈاکٹر آصف نے ڈیولپ کی ہے۔";
    if (l === "ru") return "Jilan Assistant app Dr Asif ne develop ki hai.";
    return "The Jilan Assistant app was developed by Dr Asif.";
  };
  const _ask2 = aiAsk;
  aiAsk = async function (text, img) {
    if (!img) { try { setReplyFor(text); } catch (e) {} const qa = jaMakerAnswer(text);
      if (qa) { const ch = getChat(); ch.push({ r: "u", t: text }); ch.push({ r: "a", t: qa }); saveChat(ch); try { histPush("u", text); histPush("a", qa); } catch (e) {}
        return { text: qa, speak: qa.replace(/https?:\/\/\S+/g, "").trim() }; } }
    return _ask2(text, img);
  };
})();
