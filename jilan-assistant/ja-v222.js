/* ja-v222.js — 2026-12-05 ChatGPT-style multiple chats (loaded LAST).
   - ja_chat stays the CURRENT conversation (all older code keeps working unchanged).
   - ja_chats = saved list [{id,title,custom,created,updated,msgs}], ja_chat_cur = open chat id.
   - Header: ☰ history (left) + New chat (right). Drawer: search, groups, rename/delete, clear all.
   - Long-term Memory (ja_mem) is never touched.
   - The "Live Google search is not available…" note is no longer shown in replies (console only). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var K_LIST = "ja_chats", K_CUR = "ja_chat_cur", MAX_CHATS = 100;
  var NOTE_RE = /\n?\(Live Google search is not available on this key right now[^)]*\)/g;
  function escH(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function rd(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function nid() { return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function strip(t) { if (typeof t !== "string" || t.indexOf("Live Google search") < 0) return t; try { console.log("[Jilan] live search unavailable on this key; answered from model knowledge"); } catch (e) {} return t.replace(NOTE_RE, "").trim(); }
  function stripMsgs(a) { if (!Array.isArray(a)) return a; return a.map(function (m) { if (m && typeof m.t === "string" && m.t.indexOf("Live Google search") > -1) { var n = {}; for (var k in m) n[k] = m[k]; n.t = strip(m.t); return n; } return m; }); }

  /* ---------- storage ---------- */
  function getList() { var l = rd(K_LIST, []); return Array.isArray(l) ? l : []; }
  function putList(l) {
    l.sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
    if (l.length > MAX_CHATS) l = l.slice(0, MAX_CHATS);
    for (var tries = 0; tries < 30; tries++) {
      try { localStorage.setItem(K_LIST, JSON.stringify(l)); try { scheduleBackup(); } catch (e) {} return true; }
      catch (e) { if (l.length <= 1) break; l = l.slice(0, l.length - 1); }
    }
    return false;
  }
  function curId() { var c = localStorage.getItem(K_CUR); if (!c) { c = nid(); try { localStorage.setItem(K_CUR, c); } catch (e) {} } return c; }
  function titleFrom(msgs) {
    for (var i = 0; i < msgs.length; i++) {
      var m = msgs[i]; if (!m || m.r !== "u" || !m.t) continue;
      var t = String(m.t).replace(/^[\s🎨🎬🖼️📷]+/u, "").replace(/\s+/g, " ").trim();
      if (!t) continue;
      return t.length > 42 ? t.slice(0, 40).trim() + "…" : t;
    }
    return "New chat";
  }
  function sync(msgs) {
    var id = curId(), l = getList(), now = Date.now(), e = null, i;
    for (i = 0; i < l.length; i++) if (l[i].id === id) { e = l[i]; break; }
    if (!msgs || !msgs.length) { if (e) { l.splice(i, 1); putList(l); } return; }
    if (!e) { e = { id: id, title: "", custom: false, created: now }; l.push(e); }
    e.msgs = msgs.slice(-40); e.updated = now;
    if (!e.custom) e.title = titleFrom(e.msgs);
    putList(l);
  }

  /* ---------- wrap the shared chat helpers ---------- */
  var origGet = window.getChat, origSave = window.saveChat;
  if (typeof origGet !== "function" || typeof origSave !== "function") return;
  window.getChat = getChat = function () { return stripMsgs(origGet()); };
  window.saveChat = saveChat = function (c) { var s = stripMsgs(c || []); var r = origSave(s); try { sync(s); } catch (e) {} return r; };
  if (typeof window.aiAsk === "function" || typeof aiAsk === "function") {
    var origAsk = window.aiAsk || aiAsk;
    window.aiAsk = aiAsk = async function (text, img) {
      var r = await origAsk.apply(this, arguments);
      if (r && typeof r === "object") { if (r.text) r.text = strip(r.text); if (r.speak) r.speak = strip(r.speak); }
      return r;
    };
  }
  try { ["ja_chats", "ja_chat_cur"].forEach(function (k) { if (typeof BACKUP_KEYS !== "undefined" && BACKUP_KEYS.indexOf(k) < 0) BACKUP_KEYS.push(k); if (typeof DATA_KEYS !== "undefined" && DATA_KEYS.indexOf(k) < 0) DATA_KEYS.push(k); }); } catch (e) {}

  /* migrate the old single conversation into the list (once) */
  (function migrate() {
    try {
      var cur = origGet() || [];
      var l = getList(), id = curId(), has = l.some(function (x) { return x.id === id; });
      if (!has && cur.length) sync(stripMsgs(cur));
      else if (has && cur.length) { /* keep in step */ }
      if (cur.some(function (m) { return m && typeof m.t === "string" && m.t.indexOf("Live Google search") > -1; })) origSave(stripMsgs(cur));
    } catch (e) {}
  })();

  /* ---------- actions ---------- */
  function rerender() { try { renderChat(); } catch (e) {} }
  function newChat(silent) {
    try { localStorage.setItem(K_CUR, nid()); } catch (e) {}
    origSave([]); closeDrawer(); rerender();
    try { $("aiInp").focus(); } catch (e) {}
    if (!silent) try { toast("New chat", "ok"); } catch (e) {}
  }
  function openChat(id) {
    var e = getList().filter(function (x) { return x.id === id; })[0]; if (!e) return;
    try { localStorage.setItem(K_CUR, id); } catch (x) {}
    origSave(e.msgs || []); closeDrawer(); rerender();
  }
  async function askDelete(id) {
    var ok = await dialog("Delete this chat?", "This conversation will be removed. Your saved Memory is not affected.", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Delete", cls: "danger", v: true }]);
    if (!ok) return;
    var l = getList().filter(function (x) { return x.id !== id; }); putList(l);
    if (id === localStorage.getItem(K_CUR)) { try { localStorage.setItem(K_CUR, nid()); } catch (e) {} origSave([]); rerender(); }
    drawList(); try { toast("Chat deleted", "ok"); } catch (e) {}
  }
  async function askRename(id) {
    var l = getList(), e = l.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var v = await dialog("Rename chat", "", [{ label: "Cancel", cls: "ghost", v: null }, { label: "Save", cls: "", v: "save" }], '<input id="jaRenInp" maxlength="60" value="' + escH(e.title) + '" style="width:100%">');
    if (v !== "save") return;
    var inp = $("jaRenInp"); var t = inp ? inp.value.replace(/\s+/g, " ").trim() : "";
    if (!t) return;
    e.title = t; e.custom = true; putList(l); drawList();
  }
  async function itemMenu(id) {
    var v = await dialog("Chat options", "", [{ label: "Rename", cls: "ghost", v: "r" }, { label: "Delete", cls: "danger", v: "d" }, { label: "Cancel", cls: "ghost", v: null }]);
    if (v === "r") askRename(id); else if (v === "d") askDelete(id);
  }
  async function clearAll() {
    var ok = await dialog("Clear all chats?", "Every saved conversation will be deleted. Your saved Memory is not affected.", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Clear all", cls: "danger", v: true }]);
    if (!ok) return;
    putList([]); try { localStorage.setItem(K_CUR, nid()); } catch (e) {} origSave([]); rerender(); drawList();
    try { toast("All chats cleared", "ok"); } catch (e) {}
  }

  /* ---------- drawer ---------- */
  var SVG = {
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h11"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h8"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>'
  };
  var dr = null, q = "";
  function buildDrawer() {
    if (dr) return dr;
    dr = document.createElement("div"); dr.id = "jaChDrawer"; dr.className = "jaChDrawer"; dr.setAttribute("aria-hidden", "true");
    dr.innerHTML = '<div class="jaChShade"></div><aside class="jaChPanel" role="dialog" aria-label="Chats">' +
      '<div class="jaChTop"><b>Chats</b><button type="button" class="jaChIcon" id="jaChClose" aria-label="Close">' + SVG.x + '</button></div>' +
      '<button type="button" class="jaChNewBig" id="jaChNew2">' + SVG.edit + '<span>New chat</span></button>' +
      '<input type="search" id="jaChSearch" placeholder="Search chats" autocomplete="off">' +
      '<div class="jaChList" id="jaChList"></div>' +
      '<button type="button" class="jaChClearAll" id="jaChClearAll">' + SVG.trash + '<span>Clear all chats</span></button></aside>';
    document.body.appendChild(dr);
    dr.querySelector(".jaChShade").onclick = closeDrawer;
    $("jaChClose").onclick = closeDrawer;
    $("jaChNew2").onclick = function () { newChat(); };
    $("jaChClearAll").onclick = clearAll;
    $("jaChSearch").addEventListener("input", function () { q = this.value.trim().toLowerCase(); drawList(); });
    var list = $("jaChList"), lpT = null, lpFired = false;
    list.addEventListener("click", function (ev) {
      var mb = ev.target.closest(".jaChMore"); var it = ev.target.closest(".jaChItem"); if (!it) return;
      if (lpFired) { lpFired = false; return; }
      if (mb) { itemMenu(it.dataset.id); return; }
      openChat(it.dataset.id);
    });
    list.addEventListener("touchstart", function (ev) { var it = ev.target.closest(".jaChItem"); if (!it || ev.target.closest(".jaChMore")) return; lpFired = false; lpT = setTimeout(function () { lpFired = true; itemMenu(it.dataset.id); }, 550); }, { passive: true });
    ["touchend", "touchmove", "touchcancel"].forEach(function (n) { list.addEventListener(n, function () { clearTimeout(lpT); }, { passive: true }); });
    list.addEventListener("contextmenu", function (ev) { var it = ev.target.closest(".jaChItem"); if (!it) return; ev.preventDefault(); if (!lpFired) itemMenu(it.dataset.id); });
    return dr;
  }
  function groupOf(ts) {
    var d = new Date(); d.setHours(0, 0, 0, 0); var t0 = d.getTime(), day = 864e5;
    if (ts >= t0) return 0; if (ts >= t0 - day) return 1; if (ts >= t0 - 7 * day) return 2; return 3;
  }
  var GN = ["Today", "Yesterday", "Previous 7 days", "Older"];
  function drawList() {
    if (!dr) return;
    var l = getList(), cur = localStorage.getItem(K_CUR), box = $("jaChList");
    l.sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
    if (q) l = l.filter(function (e) { if ((e.title || "").toLowerCase().indexOf(q) > -1) return true; return (e.msgs || []).some(function (m) { return m && typeof m.t === "string" && m.t.toLowerCase().indexOf(q) > -1; }); });
    if (!l.length) { box.innerHTML = '<div class="jaChEmpty">' + (q ? "No chats found" : "No saved chats yet. Start a conversation and it will appear here.") + "</div>"; $("jaChClearAll").style.display = q || getList().length ? "" : "none"; return; }
    var h = "", last = -1;
    l.forEach(function (e) {
      var g = groupOf(e.updated || e.created || 0);
      if (g !== last) { h += '<div class="jaChGroup">' + GN[g] + "</div>"; last = g; }
      h += '<div class="jaChItem' + (e.id === cur ? " on" : "") + '" data-id="' + escH(e.id) + '" role="button" tabindex="0"><span class="jaChTitle" dir="auto">' + escH(e.title || "New chat") + '</span><button type="button" class="jaChMore" aria-label="Chat options">' + SVG.dots + "</button></div>";
    });
    box.innerHTML = h; $("jaChClearAll").style.display = "";
  }
  function openDrawer() { buildDrawer(); q = ""; $("jaChSearch").value = ""; drawList(); dr.classList.add("open"); dr.setAttribute("aria-hidden", "false"); }
  function closeDrawer() { if (!dr) return; dr.classList.remove("open"); dr.setAttribute("aria-hidden", "true"); }
  window.jaChats = { open: openDrawer, close: closeDrawer, newChat: newChat, list: getList, openChat: openChat };

  /* ---------- header buttons ---------- */
  function ensureHeader() {
    var h = document.querySelector("#s-ai .card.aiCard > h3"); if (!h) return;
    if (!h.querySelector(".jaChMenuBtn")) {
      var m = document.createElement("button"); m.type = "button"; m.className = "jaChMenuBtn jaChIcon"; m.setAttribute("aria-label", "Chat history"); m.title = "Chats"; m.innerHTML = SVG.menu;
      m.onclick = function (e) { e.stopPropagation(); openDrawer(); };
      h.insertBefore(m, h.firstChild);
    }
    if (!h.querySelector(".jaChNewBtn")) {
      var n = document.createElement("button"); n.type = "button"; n.className = "jaChNewBtn"; n.setAttribute("aria-label", "New chat"); n.innerHTML = SVG.edit + "<span>New chat</span>";
      n.onclick = function (e) { e.stopPropagation(); newChat(); };
      h.appendChild(n);
    }
    h.classList.add("jaChHead");
    var oc = $("aiClear"); if (oc && !oc.__v222) { oc.__v222 = 1; oc.style.display = "none"; }
  }
  function boot() {
    ensureHeader();
    var pend = null;
    try { new MutationObserver(function () { if (pend) return; pend = setTimeout(function () { pend = null; ensureHeader(); }, 60); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    [500, 2000, 6000].forEach(function (t) { setTimeout(ensureHeader, t); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });
    window.addEventListener("popstate", closeDrawer);
    rerender();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
