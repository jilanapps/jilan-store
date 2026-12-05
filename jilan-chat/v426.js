// Jilan Chat v4.26 — call entries inside chats, push text for every message
// type, chat list always newest-first (also for my own sent messages).
//  1) type:"call" messages (written by the VM when a call ends, doc id
//     call_<callId>) render as WhatsApp-style call bubbles: caller's side
//     right, callee's left; "Voice call · 2:15", "Missed voice call" (red),
//     "No answer", "Declined", "Busy"; tap = call back.
//  2) JC.pushBodyFor(m): "🎙️ Walkie-Talkie (0:05)", "🎤 Voice message (0:05)",
//     "📷 Photo", "🎥 Video (0:12)", "👤 Contact: …", "📍 Location" …
//     JC.notifyAfterSend(): one push per receiver + my own list bump, used by
//     forward paths that never sent a push before.
//  3) JC.bumpMyChat(id): my own userChats entry gets lastMessageAt = now, so
//     the chat jumps to the top of MY list too (before: only the receiver's
//     list moved). Once per app open, stale entries are repaired from the
//     chat/group doc's lastMessageAt.
(function () {
  var JC = window.JC = window.JC || {};
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function me() { return JC.currentUser && JC.currentUser.uid; }
  function fv() { return firebase.firestore.FieldValue; }
  function dur(sec) {
    sec = Math.max(0, Math.round(+sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }
  function tsMs(t) {
    if (!t) return 0;
    if (typeof t === "number") return t;
    if (t.toMillis) return t.toMillis();
    if (t.seconds != null) return t.seconds * 1000;
    var x = new Date(t).getTime(); return isNaN(x) ? 0 : x;
  }
  function hm(ms) {
    if (!ms) return "";
    var d = new Date(ms), h = d.getHours(), m = d.getMinutes();
    return (h % 12 || 12) + ":" + (m < 10 ? "0" : "") + m + " " + (h < 12 ? "AM" : "PM");
  }

  // ---------------------------------------------------------------- 1. calls
  // Viewer-aware label. viewer = my uid.
  JC.callLogInfo = function (m, viewer) {
    var c = (m && m.call) || {};
    var video = c.kind === "video";
    var k = video ? "video call" : "voice call";
    var K = video ? "Video call" : "Voice call";
    var outgoing = (c.callerUid || m.senderId) === viewer;
    var o = c.outcome || "missed";
    var r = { outgoing: outgoing, video: video, missed: false, title: K, sub: "" };
    if (o === "done") { r.sub = c.durationSec ? dur(c.durationSec) : ""; }
    else if (outgoing) { r.sub = o === "declined" ? "Declined" : o === "busy" ? "Busy" : "No answer"; }
    else if (o === "declined") { r.sub = "Declined"; }
    else { r.title = "Missed " + k; r.missed = true; r.sub = "Tap to call back"; }
    r.preview = (video ? "\uD83C\uDFA5 " : "\uD83D\uDCDE ") + r.title + (r.sub && r.sub !== "Tap to call back" ? " \u00B7 " + r.sub : "");
    return r;
  };
  var ICON_PHONE = '<path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z"/>';
  var ICON_VIDEO = '<path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/>';
  JC.callBubbleHtml = function (m, viewer) {
    var i = JC.callLogInfo(m, viewer);
    return '<button type="button" class="cl-bub' + (i.missed ? " missed" : "") + '">' +
      '<span class="cl-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + (i.video ? ICON_VIDEO : ICON_PHONE) + '</svg></span>' +
      '<span class="cl-txt"><span class="cl-t">' + esc(i.title) + '</span>' +
      (i.sub ? '<span class="cl-s">' + esc(i.sub) + '</span>' : "") + '</span>' +
      '<span class="cl-tm">' + esc(hm(tsMs(m.createdAt))) + '</span></button>';
  };
  var callEls = {};
  function renderCall(msgId, m, isGroup) {
    var box = $("messages"); if (!box) return true;
    if (callEls[msgId] && callEls[msgId].parentNode === box) return true;
    var i = JC.callLogInfo(m, me());
    var div = document.createElement("div");
    div.className = "call-note " + (i.outgoing ? "out" : "in");
    div.setAttribute("data-msg-id", msgId);
    div.setAttribute("data-call", "1");
    div.innerHTML = JC.callBubbleHtml(m, me());
    var b = div.querySelector(".cl-bub");
    if (b) b.addEventListener("click", function () {
      if (isGroup || JC.currentChatIsGroup) return;
      if (JC.startCall) JC.startCall(i.video ? "video" : "voice");
    });
    // keep time order: insert before the first later message we know of
    var ms = tsMs(m.createdAt), placed = false;
    if (ms && JC.getMsgData) {
      var kids = box.children;
      for (var k = 0; k < kids.length; k++) {
        var id = kids[k].getAttribute && kids[k].getAttribute("data-msg-id");
        if (!id) continue;
        var dd = JC.getMsgData(id), t = dd && dd.m ? tsMs(dd.m.createdAt) : 0;
        if (!t && kids[k]._jcAt) t = kids[k]._jcAt;
        if (t && t > ms) { box.insertBefore(div, kids[k]); placed = true; break; }
      }
    }
    div._jcAt = ms;
    if (!placed) box.appendChild(div);
    callEls[msgId] = div;
    return true;
  }
  function wrapPreRender() {
    var orig = JC.preRenderMessage;
    if (orig && orig._v426) return;
    JC.preRenderMessage = function (msgId, m, isGroup) {
      if (m && m.type === "call") return renderCall(msgId, m, isGroup);
      return orig ? orig.apply(this, arguments) : false;
    };
    JC.preRenderMessage._v426 = true;
  }

  // ------------------------------------------------------------ 2. push text
  JC.pushBodyFor = function (m) {
    if (!m) return "";
    var d = m.durationSec ? " (" + dur(m.durationSec) + ")" : "";
    var cap = m.text ? ": " + String(m.text).slice(0, 120) : "";
    if (m.type === "call") return JC.callLogInfo(m, "").preview;
    if (m.viewOnce) return m.type === "video" ? "\uD83C\uDFA5 View once video" : "\uD83D\uDCF7 View once photo";
    if (m.type === "voice") return m.walkie ? "\uD83C\uDF99\uFE0F Walkie-Talkie" + d : "\uD83C\uDFA4 Voice message" + d;
    if (m.type === "image") return "\uD83D\uDCF7 Photo" + cap;
    if (m.type === "video") return "\uD83C\uDFA5 Video" + d + cap;
    if (m.type === "file") return "\uD83D\uDCC4 " + (m.mediaName || "Document");
    if (m.location) return "\uD83D\uDCCD Location";
    if (m.contact) return "\uD83D\uDC64 Contact: " + (m.contact.name || "");
    if (m.sticker) return "Sticker";
    if (m.poll) return "\uD83D\uDCCA Poll: " + (m.poll.q || "");
    return String(m.text || "").slice(0, 300);
  };

  // ------------------------------------------------------- 3. list ordering
  JC.bumpMyChat = function (id) {
    try {
      if (!JC.db || !me() || !id) return Promise.resolve();
      return JC.db.collection("userChats").doc(me()).collection("list").doc(id)
        .update({ lastMessageAt: fv().serverTimestamp() }).catch(function () {});
    } catch (e) { return Promise.resolve(); }
  };
  // After a forward (or any path that wrote the message itself): my list
  // bump + one push per receiver. Never throws.
  JC.notifyAfterSend = function (isGroup, id, otherUid, m) {
    try {
      JC.bumpMyChat(id);
      if (!JC.queuePushEvent) return;
      var myName = (JC.userProfile && JC.userProfile.displayName) || "";
      var body = JC.pushBodyFor(m);
      if (!isGroup) {
        JC.queuePushEvent({ type: "message", toUid: otherUid, chatId: id, title: myName, body: body });
        return;
      }
      JC.db.collection("groups").doc(id).get().then(function (s) {
        if (!s.exists) return;
        var g = s.data() || {}, gName = g.name || "Group";
        (g.members || []).forEach(function (u) {
          if (u === me()) return;
          JC.queuePushEvent({ type: "message", toUid: u, chatId: id, groupId: id, groupName: gName, title: gName, body: (myName ? myName + ": " : "") + body });
        });
      }).catch(function () {});
    } catch (e) {}
  };
  // Once per app open: if a chat/group doc is newer than my list entry, copy
  // its time so the list order is right for chats I wrote in before 4.26.
  var repaired = false;
  JC.repairListOrder = function () {
    if (repaired || !JC.db || !me()) return Promise.resolve(0);
    repaired = true;
    var uid = me(), fixed = 0;
    return JC.db.collection("userChats").doc(uid).collection("list").get().then(function (snap) {
      var jobs = [];
      snap.forEach(function (doc) {
        var e = doc.data() || {}, isG = e.type === "group";
        var ref = JC.db.collection(isG ? "groups" : "chats").doc(e.groupId || e.chatId || doc.id);
        jobs.push(ref.get().then(function (s) {
          if (!s.exists) return;
          var c = s.data() || {}, ct = tsMs(c.lastMessageAt), et = tsMs(e.lastMessageAt);
          if (ct && ct - et > 1500) { fixed++; return doc.ref.update({ lastMessageAt: c.lastMessageAt }); }
        }).catch(function () {}));
      });
      return Promise.all(jobs);
    }).then(function () { return fixed; }).catch(function () { return fixed; });
  };
  function wrapList() {
    var orig = JC.afterChatListRender;
    if (orig && orig._v426) return;
    JC.afterChatListRender = function () {
      var r = orig ? orig.apply(this, arguments) : undefined;
      if (!repaired) setTimeout(function () { JC.repairListOrder(); }, 1500);
      return r;
    };
    JC.afterChatListRender._v426 = true;
  }
  function wrapSignOut() {
    var so = JC.onSignedOut;
    if (!so || so._v426) return;
    JC.onSignedOut = function () { repaired = false; callEls = {}; return so.apply(this, arguments); };
    JC.onSignedOut._v426 = true;
  }
  // Chat switch: old call bubbles belong to the old chat.
  function wrapOpen() {
    ["openChat", "openGroupChat"].forEach(function (n) {
      var o = JC[n]; if (!o || o._v426) return;
      JC[n] = function () { callEls = {}; return o.apply(this, arguments); };
      JC[n]._v426 = true;
    });
  }

  // ------------------------------------------- 4. keep calls alive (bridge)
  // vc17+ APK: a foreground service keeps mic/camera + WebView running when
  // the app is minimised. Older APKs have no bridge -> nothing happens.
  JC.callKeepAlive = function (on, kind) {
    try {
      if (window.Android && Android.callServiceStart && on) Android.callServiceStart(kind === "video" ? "video" : "voice");
      else if (window.Android && Android.callServiceStop && !on) Android.callServiceStop();
    } catch (e) {}
  };
  window.__jcHangupFromNotification = function () { try { if (JC.endCall) JC.endCall(); } catch (e) {} };

  function init() { wrapPreRender(); wrapList(); wrapSignOut(); wrapOpen(); }
  init();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else setTimeout(init, 0);
})();
