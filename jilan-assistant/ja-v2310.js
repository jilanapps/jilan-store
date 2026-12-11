/* ja-v2310.js — 2026-12-11 (web 2.3.10, loaded LAST)
   Dr Asif 2026-12-11: "Chatgpt ki tarha msg udhar likha kiu ni ata, side pe AI me ata hay".
   Before: Home had only the orb; a typed question (Voice tab box) jumped to the separate AI screen.
   Now: Home has an "Ask anything" box. The question and the streamed answer appear right there,
   ChatGPT-style (your message on the right, the answer under it). Commands (open WhatsApp, timer, ...)
   still run as commands. The same messages are saved in the normal AI chat history, so the AI tab
   shows them too. The Voice tab "type a command" box also answers questions inline now. */
(function () {
  "use strict";
  var WEBV = "2.3.10";
  window.JA_WEBV = WEBV;
  function verLine() { try { var vl = document.getElementById("verLine"); if (!vl) return; var t = vl.textContent, n = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (n !== t) vl.textContent = n; } catch (e) {} }
  [700, 2400, 5600, 9500].forEach(function (t) { setTimeout(verLine, t); });

  var $ = function (id) { return document.getElementById(id); };
  function e2(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function hasKey() { try { return !!localStorage.getItem("ja_gkey"); } catch (e) { return false; } }
  function clean(t) { return String(t || "").replace(/^[\u23F3\u26A0\uFE0F\u{1F511}\u{1F4F6}\u{1F310}\s]+/u, ""); }

  var css = document.createElement("style");
  css.textContent =
    "#homeChat{display:flex;flex-direction:column;gap:10px;margin:14px 0 4px}" +
    "#homeChat:empty{display:none}" +
    "#homeChat .msg{max-width:88%;white-space:pre-wrap;word-break:break-word}" +
    "#homeChat .msg.u{align-self:flex-end}" +
    "#homeChat .msg.a{align-self:flex-start}" +
    "#homeChat .msg.a.err{color:var(--txt)}" +
    "#homeChat .hcTools{display:flex;gap:8px;flex-wrap:wrap;margin-top:2px}" +
    ".hcComposer{display:flex;align-items:center;gap:8px;margin-top:12px;border:1px solid rgba(0,0,0,.12);border-radius:26px;padding:5px 5px 5px 16px;background:var(--card,#fff);box-sizing:border-box;width:100%}" +
    "html[data-theme=dark] .hcComposer{border-color:rgba(255,255,255,.18)}" +
    ".hcComposer textarea{flex:1;min-width:0;border:0;outline:0;background:transparent;color:inherit;font:inherit;font-size:15px;resize:none;max-height:120px;padding:8px 0;line-height:1.4}" +
    ".hcComposer button{flex:0 0 auto;width:40px;height:40px;border-radius:50%;border:0;background:#111;color:#fff;font-size:18px;display:flex;align-items:center;justify-content:center;cursor:pointer}" +
    "html[data-theme=dark] .hcComposer button{background:#fff;color:#111}" +
    ".hcComposer button:disabled{opacity:.4}" +
    "#voiceOut .hcThread{display:flex;flex-direction:column;gap:10px;text-align:left;margin-top:8px}" +
    "#voiceOut .hcThread .msg{max-width:88%;white-space:pre-wrap;word-break:break-word}" +
    "#voiceOut .hcThread .msg.u{align-self:flex-end}#voiceOut .hcThread .msg.a{align-self:flex-start}";
  document.head.appendChild(css);

  function bubble(box, cls, text) { var d = document.createElement("div"); d.className = "msg " + cls; d.setAttribute("dir", "auto"); d.textContent = text; box.appendChild(d); return d; }
  function typing(box) { var d = document.createElement("div"); d.className = "typing"; d.innerHTML = "<span>.</span><span>.</span><span>.</span>"; box.appendChild(d); return d; }
  function show(el) { try { el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {} }

  /* ask the AI and show the conversation inside `box` (same history as the AI tab) */
  var busy = false;
  async function askInline(box, text, onDone) {
    if (busy) { try { toast("Please wait for the answer…", "warn"); } catch (e) {} return; }
    busy = true;
    bubble(box, "u", text);
    var tp = typing(box); show(tp);
    window.aiOnChunk = function (t) { if (!tp) return; tp.className = "msg a streaming"; tp.setAttribute("dir", "auto"); tp.textContent = t; show(tp); };
    var r;
    try { r = await aiAsk(text, null); }
    catch (er) { r = { text: "Something went wrong. Please tap Retry.", err: true, retry: text }; }
    finally { window.aiOnChunk = null; busy = false; }
    if (!r) r = { text: "No reply came back. Please tap Retry.", err: true, retry: text };
    var fin = document.createElement("div");
    fin.setAttribute("dir", "auto");
    if (r.err) {
      fin.className = "msg a err";
      fin.textContent = clean(r.text);
      var rb = document.createElement("div"); rb.className = "hcTools";
      rb.innerHTML = '<button class="btn ghost sm" type="button">↻ Retry</button>';
      rb.firstChild.onclick = function () {
        try { var ch = getChat(); if (ch.length && ch[ch.length - 1].err) { ch.pop(); if (ch.length && ch[ch.length - 1].r === "u") ch.pop(); saveChat(ch); } } catch (e) {}
        var u = fin.previousElementSibling; fin.remove(); rb.remove(); if (u && u.classList.contains("u")) u.remove();
        askInline(box, r.retry || text, onDone);
      };
      tp.replaceWith(fin); box.appendChild(rb);
    } else {
      fin.className = "msg a";
      fin.textContent = r.text;
      tp.replaceWith(fin);
    }
    show(fin);
    try { renderChat(); } catch (e) {}
    if (onDone) try { onDone(r); } catch (e) {}
  }
  window.jaAskInline = askInline;

  /* run a typed line: local command first (open WhatsApp, timer, ...), otherwise ask the AI inline */
  function runTyped(box, v) {
    var it = null;
    try { it = JA.parseIntent(v, { hfOn: false, now: Date.now() }); } catch (e) { it = null; }
    if (it) {
      bubble(box, "u", v);
      var a = document.createElement("div"); a.className = "msg a"; a.setAttribute("dir", "auto"); a.innerHTML = '<span class="spin"></span>'; box.appendChild(a); show(a);
      try { voiceMode = "cmd"; } catch (e) {}
      try { runIntent(it, v, function (h) { a.innerHTML = h; show(a); }); } catch (e) { a.textContent = "Could not run that command."; }
      setTimeout(function () { if (a.querySelector && a.innerHTML === '<span class="spin"></span>') a.textContent = "✓"; }, 4000);
      return;
    }
    if (!hasKey()) {
      bubble(box, "u", v);
      var k = bubble(box, "a err", "Please add your free Gemini key first (AI tab), then ask anything here.");
      show(k);
      try { renderKeyCards(); } catch (e) {}
      return;
    }
    askInline(box, v);
  }

  function addHomeComposer() {
    if ($("homeAsk")) return;
    var hint = $("orbHint"), out = $("convoOut");
    if (!hint || !out) return;
    var thread = document.createElement("div"); thread.id = "homeChat"; thread.setAttribute("aria-live", "polite");
    var comp = document.createElement("div"); comp.className = "hcComposer";
    comp.innerHTML = '<textarea id="homeAsk" rows="1" placeholder="Ask anything" aria-label="Ask anything"></textarea><button id="homeAskGo" type="button" aria-label="Send">&#8593;</button>';
    out.parentNode.insertBefore(thread, out.nextSibling);
    thread.parentNode.insertBefore(comp, thread.nextSibling);
    var ta = $("homeAsk"), go_ = $("homeAskGo");
    function grow() { ta.style.height = "auto"; ta.style.height = Math.min(120, ta.scrollHeight) + "px"; }
    function send() { var v = ta.value.trim(); if (!v) { ta.focus(); return; } ta.value = ""; grow(); runTyped(thread, v); }
    ta.addEventListener("input", grow);
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
    go_.onclick = send;
  }

  function fixVoiceTyped() {
    var b = $("cmdGo"), inp = $("cmdInp"); if (!b || !inp) return;
    b.onclick = function () {
      var v = inp.value.trim(); if (!v) return; inp.value = "";
      var it = null; try { it = JA.parseIntent(v, { hfOn: false, now: Date.now() }); } catch (e) {}
      if (it || !hasKey()) { try { voiceMode = "cmd"; runVoiceAlts([v], true); } catch (e) {} return; }
      var o = $("voiceOut"); if (!o) return;
      var th = o.querySelector(".hcThread");
      if (!th) { o.innerHTML = ""; th = document.createElement("div"); th.className = "hcThread"; o.appendChild(th); }
      askInline(th, v);
    };
  }

  function init() { try { addHomeComposer(); } catch (e) {} try { fixVoiceTyped(); } catch (e) {} }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  setTimeout(init, 1500);
})();
