/* Jilan Chat v4.25
 * A. FAST OPEN — the last chat list is saved on the phone and shown at once
 *    on the next open (index.html boot script), while Firebase connects.
 * B. SCHEDULE MESSAGE — WhatsApp-style: long-press Send (or + > Schedule
 *    message), pick day / hour / minute / AM-PM, "Send today at 1:30 PM".
 *    The message waits in a PRIVATE queue (scheduledMessages, only the sender
 *    can read it). At the chosen time it is released by the sender's app if
 *    it is open, otherwise by the VM push listener — the receiver sees
 *    nothing before that (no bubble, no preview, no unread badge).
 */
(function () {
  "use strict";
  var JC = window.JC = window.JC || {};
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function me() { return JC.currentUser && JC.currentUser.uid; }
  function FV() { return firebase.firestore.FieldValue; }

  // =====================================================================
  // A. FAST OPEN: keep a copy of the rendered chat list
  // =====================================================================
  var saveT = null;
  function saveListHtml() {
    saveT = null;
    var l = $("chatList"), u = me();
    if (!l || !u || l.getAttribute("data-boot") === "1") return;
    if (!l.querySelector(".chat-row")) return;
    var html = l.innerHTML.replace(/<img[^>]*src="data:[^"]{3000,}"[^>]*>/g, "");
    if (html.length > 350000) return;
    try { localStorage.setItem("jc_listCache_" + u, JSON.stringify({ at: Date.now(), html: html })); } catch (e) {}
  }
  function watchListForCache() {
    var l = $("chatList"); if (!l || !window.MutationObserver) return;
    new MutationObserver(function () {
      if (saveT) clearTimeout(saveT);
      saveT = setTimeout(saveListHtml, 2000);
    }).observe(l, { childList: true, subtree: true, characterData: true });
  }
  function hookListRender() {
    var orig = JC.afterChatListRender;
    if (orig && orig._v425) return;
    JC.afterChatListRender = function () {
      var r = orig ? orig.apply(this, arguments) : undefined;
      var l = $("chatList");
      if (l && l.getAttribute("data-boot") === "1") {
        l.removeAttribute("data-boot");
        var tap = window.JC_BOOT_TAP; window.JC_BOOT_TAP = null;
        if (tap) {
          var row = l.querySelector('.chat-row[data-chat-id="' + String(tap).replace(/"/g, "") + '"]');
          if (row) setTimeout(function () { row.click(); }, 0);
        }
      }
      return r;
    };
    JC.afterChatListRender._v425 = true;
  }
  var so = JC.onSignedOut;
  if (so && !so._v425) {
    JC.onSignedOut = function () {
      var l = $("chatList"); if (l) l.removeAttribute("data-boot");
      return so.apply(this, arguments);
    };
    JC.onSignedOut._v425 = true;
  }

  // =====================================================================
  // B1. Server clock (phones can be minutes off)
  // =====================================================================
  var offset = 0;           // serverTime - phoneTime (ms)
  JC.serverNow = function () { return Date.now() + offset; };
  JC.serverOffset = function () { return offset; };
  function measureOffset() {
    try {
      var t0 = Date.now();
      fetch("version.json?t=" + t0, { cache: "no-store" }).then(function (r) {
        var t1 = Date.now(), d = r.headers.get("Date");
        if (!d) return;
        var srv = new Date(d).getTime() + 500;            // Date header has whole seconds
        var off = srv - (t0 + t1) / 2;
        if (isFinite(off) && Math.abs(off) > 2500) offset = off;
      }).catch(function () {});
    } catch (e) {}
  }

  // =====================================================================
  // B2. Queue: listen to my scheduled messages, release when due
  // =====================================================================
  var items = {};           // id -> data
  var unsub = null, dueTimer = null, releasing = {};
  function qcol() { return JC.db.collection("scheduledMessages"); }
  function ms(ts) { return ts && ts.toMillis ? ts.toMillis() : (typeof ts === "number" ? ts : 0); }
  function startQueue() {
    if (!JC.db || !me()) return;
    if (unsub) { try { unsub(); } catch (e) {} }
    items = {};
    unsub = qcol().where("senderId", "==", me()).onSnapshot(function (snap) {
      var next = {};
      snap.forEach(function (d) {
        next[d.id] = d.data() || {};
      });
      items = next;
      renderSched();
      planRelease();
    }, function () {});
  }
  function stopQueue() {
    if (unsub) { try { unsub(); } catch (e) {} unsub = null; }
    items = {}; renderSched();
    if (dueTimer) { clearTimeout(dueTimer); dueTimer = null; }
  }
  JC.scheduledItems = function () { return items; };
  function planRelease() {
    if (dueTimer) { clearTimeout(dueTimer); dueTimer = null; }
    var now = JC.serverNow(), soonest = Infinity;
    Object.keys(items).forEach(function (id) {
      var v = items[id]; if (v.status !== "pending") return;
      var at = ms(v.deliverAt);
      if (at <= now) releaseNow(id);
      else soonest = Math.min(soonest, at);
    });
    if (soonest < Infinity) dueTimer = setTimeout(planRelease, Math.min(Math.max(soonest - now, 300), 60000));
  }
  function trimPreview(t) { t = String(t || ""); return t.length > 300 ? t.slice(0, 297) + "..." : t; }
  // Claim (pending -> releasing) in a transaction, so the sender's phone and
  // the VM can never both deliver it. The real message gets doc id = queue id.
  function releaseNow(id) {
    if (releasing[id] || !JC.db) return Promise.resolve(false);
    releasing[id] = 1;
    var ref = qcol().doc(id), data = null;
    return JC.db.runTransaction(function (tx) {
      return tx.get(ref).then(function (s) {
        if (!s.exists) throw new Error("gone");
        var d = s.data();
        if (d.status !== "pending") throw new Error("taken");
        data = d;
        tx.update(ref, { status: "releasing", claimedAt: FV().serverTimestamp() });
      });
    }).then(function () { return deliver(id, data); })
      .then(function () { return ref.delete().catch(function () {}); })
      .then(function () { delete releasing[id]; return true; })
      .catch(function (e) {
        delete releasing[id];
        var m = String(e && e.message || e);
        if (m !== "gone" && m !== "taken") {
          // delivery failed after the claim: put it back so it is retried
          if (data) ref.update({ status: "pending" }).catch(function () {});
        }
        return false;
      });
  }
  JC.releaseScheduled = releaseNow;
  function deliver(id, d) {
    var uid = me(), text = d.text || "";
    var msg = { senderId: uid, type: "text", text: text, createdAt: FV().serverTimestamp(), status: "sent" };
    var preview = trimPreview(text);
    var myName = (JC.userProfile && JC.userProfile.displayName) || d.senderName || "";
    if (!d.isGroup) {
      var chatId = d.chatId, other = chatId.split("_").filter(function (x) { return x !== uid; })[0] || "";
      var mref = JC.db.collection("chats").doc(chatId).collection("messages").doc(id);
      return mref.set(msg).then(function () {
        return JC.db.collection("chats").doc(chatId).update({ lastMessage: preview, lastMessageAt: FV().serverTimestamp(), lastSenderId: uid });
      }).then(function () {
        return JC.db.collection("userChats").doc(other).collection("list").doc(chatId).set({
          chatId: chatId, otherUid: uid, unreadCount: FV().increment(1), lastMessageAt: FV().serverTimestamp()
        }, { merge: true });
      }).then(function () {
        if (JC.queuePushEvent) JC.queuePushEvent({ type: "message", toUid: other, chatId: chatId, title: myName, body: preview });
        if (JC.bumpMyChat) JC.bumpMyChat(chatId); // v4.26
      });
    }
    var gid = d.chatId, gref = JC.db.collection("groups").doc(gid);
    return gref.get().then(function (gs) {
      if (!gs.exists) throw new Error("no-group");
      var g = gs.data() || {}, members = (g.members || []).slice();
      return gref.collection("messages").doc(id).set(msg).then(function () {
        return gref.update({ lastMessage: preview, lastMessageAt: FV().serverTimestamp() });
      }).then(function () {
        return Promise.all(members.filter(function (u) { return u !== uid; }).map(function (u) {
          return JC.db.collection("userChats").doc(u).collection("list").doc(gid).set({
            chatId: gid, groupId: gid, type: "group", otherUid: "", unreadCount: FV().increment(1), lastMessageAt: FV().serverTimestamp()
          }, { merge: true });
        }));
      }).then(function () {
        if (JC.bumpMyChat) JC.bumpMyChat(gid); // v4.26
        if (!JC.queuePushEvent) return;
        var gName = g.name || d.groupName || "Group";
        members.filter(function (u) { return u !== uid; }).forEach(function (u) {
          JC.queuePushEvent({ type: "message", toUid: u, chatId: gid, groupId: gid, groupName: gName, title: gName, body: trimPreview(myName ? myName + ": " + preview : preview) });
        });
      });
    });
  }
  JC.scheduleMessage = function (text, atMs) {
    if (!JC.db || !me() || !JC.currentChatId) return Promise.reject(new Error("Open a chat first"));
    text = String(text || "").trim();
    if (!text) return Promise.reject(new Error("Type a message first"));
    if (text.length > 4000) return Promise.reject(new Error("Message is too long to schedule"));
    if (atMs <= JC.serverNow() + 30000) return Promise.reject(new Error("Choose a time in the future"));
    var isGroup = !!JC.currentChatIsGroup;
    var doc = {
      senderId: me(), chatId: JC.currentChatId, isGroup: isGroup, type: "text", text: text,
      deliverAt: firebase.firestore.Timestamp.fromMillis(Math.round(atMs)),
      createdAt: FV().serverTimestamp(), status: "pending",
      senderName: String((JC.userProfile && JC.userProfile.displayName) || "").slice(0, 100)
    };
    if (isGroup) doc.groupName = String((JC.currentGroup && JC.currentGroup.name) || "Group").slice(0, 100);
    return qcol().add(doc);
  };
  JC.rescheduleMessage = function (id, atMs) {
    if (atMs <= JC.serverNow() + 30000) return Promise.reject(new Error("Choose a time in the future"));
    return qcol().doc(id).update({ deliverAt: firebase.firestore.Timestamp.fromMillis(Math.round(atMs)) });
  };
  JC.deleteScheduled = function (id) { return qcol().doc(id).delete(); };

  // =====================================================================
  // B3. Sender's view: "Scheduled for ..." bubbles at the end of the chat
  // =====================================================================
  var CLOCK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  function dayLabel(d, now) {
    var a = new Date(now); a.setHours(0, 0, 0, 0);
    var b = new Date(d); b.setHours(0, 0, 0, 0);
    var diff = Math.round((b - a) / 86400000);
    if (diff === 0) return "today";
    if (diff === 1) return "tomorrow";
    return b.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  }
  function timeLabel(d) { return new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }
  JC.schedWhenText = function (atMs) {
    // deliverAt is a real moment; the phone's time zone shows it as wall time
    return dayLabel(atMs, JC.serverNow()) + ", " + timeLabel(atMs);
  };
  function box() {
    var host = $("messages"); if (!host) return null;
    var b = $("schedBox");
    if (!b) { b = document.createElement("div"); b.id = "schedBox"; }
    if (b.parentNode !== host || host.lastElementChild !== b) host.appendChild(b);
    return b;
  }
  function renderSched() {
    var host = $("messages"); if (!host) return;
    var cid = JC.currentChatId;
    var list = Object.keys(items).filter(function (id) { return cid && items[id].chatId === cid; })
      .sort(function (a, b) { return ms(items[a].deliverAt) - ms(items[b].deliverAt); });
    var b = $("schedBox");
    if (!list.length) { if (b) b.innerHTML = ""; return; }
    b = box();
    b.innerHTML = list.map(function (id) {
      var v = items[id];
      var when = v.status === "pending" ? "Scheduled for " + JC.schedWhenText(ms(v.deliverAt)) : "Sending...";
      return '<div class="msg out sched-msg" data-sched-id="' + esc(id) + '"><div class="bubble-text">' + esc(v.text) +
        '</div><div class="meta sched-meta">' + CLOCK + '<span>' + esc(when) + '</span></div></div>';
    }).join("");
  }
  JC.renderScheduled = renderSched;
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest(".sched-msg") : null;
    if (!t) return;
    e.stopPropagation();
    var id = t.getAttribute("data-sched-id"), v = items[id]; if (!v) return;
    if (!JC.openSheet) return;
    var it = function (a, l, c) { return '<button type="button" class="sheet-item' + (c ? " " + c : "") + '" data-act="' + a + '">' + l + "</button>"; };
    JC.openSheet('<div class="sheet-title">Scheduled for ' + esc(JC.schedWhenText(ms(v.deliverAt))) + "</div>" +
      it("now", "Send now") + it("edit", "Edit time") + it("del", "Delete", "danger"), function (act) {
      if (act === "now") releaseNow(id).then(function (ok) { if (!ok && JC.toast) JC.toast("Could not send. Check your internet."); });
      else if (act === "edit") openPicker({ text: v.text, editId: id, at: ms(v.deliverAt) });
      else if (act === "del") JC.deleteScheduled(id).then(function () { if (JC.toast) JC.toast("Scheduled message deleted"); }).catch(function () { if (JC.toast) JC.toast("Could not delete. Check your internet."); });
    });
  }, true);
  // keep the scheduled bubbles under new messages
  function watchMessages() {
    var host = $("messages"); if (!host || !window.MutationObserver) return;
    new MutationObserver(function () {
      var b = $("schedBox");
      if (b && b.innerHTML && host.lastElementChild !== b) host.appendChild(b);
      if (!b && JC.currentChatId) renderSched();
    }).observe(host, { childList: true });
  }

  // =====================================================================
  // B4. The picker sheet (WhatsApp style)
  // =====================================================================
  var ROW = 40;
  var pick = { day: 0, hour: 1, min: 0, ap: 0 };   // hour 1..12, ap 0=AM 1=PM
  var pctx = null;
  function days() {
    var out = [], base = new Date(); base.setHours(0, 0, 0, 0);
    for (var i = 0; i < 7; i++) {
      var d = new Date(base.getTime()); d.setDate(base.getDate() + i);
      out.push({ d: d, label: i === 0 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) });
    }
    return out;
  }
  function chosenMs() {
    var d = days()[pick.day].d;
    var h = pick.hour % 12 + (pick.ap ? 12 : 0);
    var t = new Date(d.getTime()); t.setHours(h, pick.min, 0, 0);
    return t.getTime();   // wall time in the phone's zone = a real moment (clock error does not matter here)
  }
  function buttonText() {
    var at = chosenMs();
    var t = timeLabel(at);
    if (at <= JC.serverNow() + 30000) return { ok: false, text: "Choose a time in the future" };
    if (pick.day === 0) return { ok: true, text: "Send today at " + t };
    if (pick.day === 1) return { ok: true, text: "Send tomorrow at " + t };
    return { ok: true, text: "Send on " + days()[pick.day].label + " at " + t };
  }
  function col(name, labels) {
    return '<div class="sp-col" data-col="' + name + '"><div class="sp-pad"></div>' +
      labels.map(function (l, i) { return '<div class="sp-item" data-i="' + i + '">' + esc(l) + "</div>"; }).join("") +
      '<div class="sp-pad"></div></div>';
  }
  function ensureSheet() {
    var s = $("schedSheet"); if (s) return s;
    s = document.createElement("div"); s.id = "schedSheet"; s.className = "sched-sheet hidden";
    document.body.appendChild(s);
    s.addEventListener("click", function (e) { if (e.target === s) closePicker(); });
    return s;
  }
  function setCol(name, i, smooth) {
    var s = $("schedSheet"); if (!s) return;
    var c = s.querySelector('[data-col="' + name + '"]'); if (!c) return;
    c._lockUntil = Date.now() + (smooth ? 450 : 200);
    if (smooth) { try { c.scrollTo({ top: i * ROW, behavior: "smooth" }); } catch (e) { c.scrollTop = i * ROW; } }
    else { c.style.scrollSnapType = "none"; c.scrollTop = i * ROW; requestAnimationFrame(function () { c.scrollTop = i * ROW; c.style.scrollSnapType = ""; }); }
    mark(c, i);
  }
  function mark(c, i) {
    Array.prototype.forEach.call(c.querySelectorAll(".sp-item"), function (el) { el.classList.toggle("sel", +el.getAttribute("data-i") === i); });
  }
  function refreshBtn() {
    var b = $("schedSend"); if (!b) return;
    var r = buttonText(); b.textContent = r.text; b.disabled = !r.ok;
    b.classList.toggle("off", !r.ok);
  }
  function openPicker(opts) {
    opts = opts || {};
    pctx = opts;
    var s = ensureSheet();
    var hrs = []; for (var h = 1; h <= 12; h++) hrs.push(String(h));
    var mins = []; for (var m = 0; m < 60; m++) mins.push(m < 10 ? "0" + m : String(m));
    s.innerHTML = '<div class="sp-card" role="dialog" aria-label="Schedule message">' +
      '<div class="sp-grab"></div><div class="sp-title">' + (opts.editId ? "Edit scheduled time" : "Schedule message") + "</div>" +
      '<div class="sp-wheels"><div class="sp-band"></div>' +
      col("day", days().map(function (x) { return x.label; })) + col("hour", hrs) + col("min", mins) + col("ap", ["AM", "PM"]) +
      "</div>" +
      '<button type="button" class="sp-send" id="schedSend"></button></div>';
    // starting time: the old time when editing, else ~now + 1 hour (rounded to 5 min)
    var start = opts.at ? new Date(opts.at) : new Date(JC.serverNow() + 3600000);
    if (!opts.at) { start.setMinutes(Math.ceil(start.getMinutes() / 5) * 5, 0, 0); }
    var base = new Date(); base.setHours(0, 0, 0, 0);
    var sd = new Date(start.getTime()); sd.setHours(0, 0, 0, 0);
    pick.day = Math.max(0, Math.min(6, Math.round((sd - base) / 86400000)));
    pick.hour = start.getHours() % 12 || 12; pick.min = start.getMinutes(); pick.ap = start.getHours() >= 12 ? 1 : 0;
    s.classList.remove("hidden");
    ["day", "hour", "min", "ap"].forEach(function (name) {
      var c = s.querySelector('[data-col="' + name + '"]');
      var t = null;
      c.addEventListener("scroll", function () {
        if (t) clearTimeout(t);
        if (c._lockUntil && Date.now() < c._lockUntil) return;
        t = setTimeout(function () {
          var n = c.querySelectorAll(".sp-item").length;
          var i = Math.max(0, Math.min(n - 1, Math.round(c.scrollTop / ROW)));
          if (name === "hour") pick.hour = i + 1; else pick[name] = i;
          mark(c, i); refreshBtn();
        }, 80);
      });
      c.addEventListener("click", function (e) {
        var it = e.target.closest && e.target.closest(".sp-item"); if (!it) return;
        var i = +it.getAttribute("data-i");
        if (name === "hour") pick.hour = i + 1; else pick[name] = i;
        setCol(name, i, true); refreshBtn();
      });
    });
    setCol("day", pick.day); setCol("hour", pick.hour - 1); setCol("min", pick.min); setCol("ap", pick.ap);
    refreshBtn();
    $("schedSend").addEventListener("click", function () {
      var r = buttonText(); if (!r.ok) { refreshBtn(); return; }
      var at = chosenMs(), ctx = pctx;
      var p = ctx.editId ? JC.rescheduleMessage(ctx.editId, at) : JC.scheduleMessage(ctx.text, at);
      var b = $("schedSend"); b.disabled = true;
      p.then(function () {
        closePicker();
        if (!ctx.editId) { var inp = $("msgInput"); if (inp && (inp.value || "").trim() === String(ctx.text).trim()) { inp.value = ""; try { inp.dispatchEvent(new Event("input", { bubbles: true })); } catch (e) {} } }
        if (JC.toast) JC.toast((ctx.editId ? "Rescheduled for " : "Scheduled for ") + JC.schedWhenText(at));
      }).catch(function (e) { b.disabled = false; if (JC.toast) JC.toast(String(e && e.message || "Could not schedule. Check your internet.")); });
    });
    // re-check every 20 s so a time that just passed turns grey
    if (s._tick) clearInterval(s._tick);
    s._tick = setInterval(function () { if (s.classList.contains("hidden")) { clearInterval(s._tick); return; } refreshBtn(); }, 20000);
  }
  function closePicker() { var s = $("schedSheet"); if (s) { s.classList.add("hidden"); s.innerHTML = ""; } }
  JC.openSchedulePicker = function (text) {
    text = String(text == null ? (($("msgInput") || {}).value || "") : text).trim();
    if (!JC.currentChatId) return;
    if (!text) { if (JC.toast) JC.toast("Type a message first, then schedule it"); var i = $("msgInput"); if (i) i.focus(); return; }
    openPicker({ text: text });
  };
  JC.closeSchedulePicker = closePicker;
  // test hook: set the wheels directly
  JC._schedSet = function (day, hour, min, ap) { pick.day = day; pick.hour = hour; pick.min = min; pick.ap = ap; setCol("day", day); setCol("hour", hour - 1); setCol("min", min); setCol("ap", ap); refreshBtn(); return buttonText(); };

  // Long-press on Send opens the picker (short tap still sends).
  function wireSendLongPress() {
    var b = $("btnSend"); if (!b || b._v425) return; b._v425 = true;
    var t = null, fired = false;
    function down() { fired = false; if (t) clearTimeout(t); t = setTimeout(function () { fired = true; t = null; JC.openSchedulePicker(); }, 550); }
    function up() { if (t) { clearTimeout(t); t = null; } }
    b.addEventListener("touchstart", down, { passive: true });
    b.addEventListener("mousedown", down);
    ["touchend", "touchcancel", "mouseup", "mouseleave"].forEach(function (ev) { b.addEventListener(ev, up); });
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    // swallow the click that follows a long-press (capture, before app.js)
    b.addEventListener("click", function (e) { if (fired) { fired = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    // app.js sends on touchend (WebView): after a long-press that must not send
    b.addEventListener("touchend", function (e) { if (fired) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); setTimeout(function () { fired = false; }, 400); } }, { capture: true, passive: false });
  }
  // "Schedule message" item in the + / attach sheet
  function wrapAttach() {
    if (!JC.openAttachSheet || JC.openAttachSheet._v425) return;
    var orig = JC.openAttachSheet;
    JC.openAttachSheet = function () {
      var r = orig.apply(this, arguments);
      var sh = $("actionSheet"); if (!sh) return r;
      var card = sh.querySelector(".sheet-card"), cancel = sh.querySelector('[data-act="cancel"]');
      if (card && !sh.querySelector('[data-act="schedule"]')) {
        var tmp = document.createElement("div");
        tmp.innerHTML = '<button type="button" class="sheet-item" data-act="schedule">Schedule message</button>';
        card.insertBefore(tmp.firstChild, cancel || null);
      }
      return r;
    };
    JC.openAttachSheet._v425 = true;
    var sh = $("actionSheet");
    if (sh) sh.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== sh && !(t.getAttribute && t.getAttribute("data-act"))) t = t.parentNode;
      if (!t || t === sh || t.getAttribute("data-act") !== "schedule") return;
      e.stopPropagation();
      if (JC.closeActionSheet) JC.closeActionSheet();
      JC.openSchedulePicker();
    }, true);
  }
  // open/close chat -> re-render the scheduled bubbles for that chat
  function wrapOpen(fn) {
    var o = JC[fn]; if (!o || o._v425) return;
    JC[fn] = function () { var r = o.apply(this, arguments); setTimeout(renderSched, 0); setTimeout(renderSched, 800); return r; };
    JC[fn]._v425 = true;
  }
  function wrapSignedIn() {
    var si = JC.onSignedIn; if (!si || si._v425b) return;
    JC.onSignedIn = function () { var r = si.apply(this, arguments); setTimeout(startQueue, 0); return r; };
    JC.onSignedIn._v425b = true;
    var so2 = JC.onSignedOut;
    JC.onSignedOut = function () { stopQueue(); return so2 ? so2.apply(this, arguments) : undefined; };
  }

  function wireAll() {
    watchListForCache(); hookListRender();
    wireSendLongPress(); wrapAttach(); watchMessages();
    wrapOpen("openChat"); wrapOpen("openGroupChat");
    wrapSignedIn();
    if (JC.currentUser) startQueue();
    measureOffset();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { measureOffset(); planRelease(); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(wireAll, 0); }); else setTimeout(wireAll, 0);
})();
