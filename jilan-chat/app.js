// Jilan Chat v4.0 — app.js
// Chat list, 1-to-1 chat, text/media/voice messages, read ticks,
// user search by Gmail, profile screen. No calls here — see calls.js.

(function () {
  var JC = window.JC = window.JC || {};
  JC.currentChatId = null;
  JC.currentChatOther = null;   // { uid, displayName, photoURL, online, lastSeen }
  JC.currentChatOtherUid = null;
  JC.currentChatIsGroup = false; // true when the open chat is a group (see groups.js)

  // Route a send to the open chat: 1-to-1 or group. Groups live in
  // groups.js; this falls back to 1-to-1 if that file is not loaded.
  JC.sendCurrentMessage = function (data) {
    if (JC.currentChatIsGroup && JC.sendGroupMessage) return JC.sendGroupMessage(data);
    return JC.sendMessage(data);
  };
  // Media path for the open chat: group media goes under group-media/,
  // 1-to-1 media under chat-media/. Voice in groups also uses group-media/.
  JC.mediaPathForCurrentChat = function (fileName) {
    if (JC.currentChatIsGroup) return "group-media/" + JC.currentChatId + "/" + fileName;
    return "chat-media/" + JC.currentChatId + "/" + fileName;
  };

  var listUnsub = null;
  var chatUnsub = null;
  var partnerUnsub = null;
  var otherProfiles = {};       // uid -> profile (cached for list previews)
  var msgEls = {};              // msgId -> bubble element (for tick updates)

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  // v4.10: visible-height tracker. The chat screen uses --app-h so its
  // composer always sits at the bottom of what is actually on screen —
  // keyboard open (smaller) or closed (full) — and never ends up below.
  JC.fitAppHeight = function () {
    var h = window.innerHeight || 0;
    var vv = window.visualViewport;
    if (vv && vv.height && vv.height < h) h = vv.height;
    var box = document.getElementById("messages");
    var nearBottom = box && (box.scrollHeight - box.scrollTop - box.clientHeight < 160);
    if (h > 0) document.documentElement.style.setProperty("--app-h", Math.round(h) + "px");
    if (box && nearBottom) box.scrollTop = box.scrollHeight;
    // A WebView can leave the page scrolled after the keyboard hides;
    // the chat screen never needs page scroll, so snap back to top.
    var sc = document.getElementById("screen-chat");
    if (sc && sc.classList.contains("active") && (window.scrollY || document.documentElement.scrollTop)) {
      try { window.scrollTo(0, 0); } catch (e) {}
    }
    return h;
  };
  (function () {
    var t = null;
    function later() { JC.fitAppHeight(); clearTimeout(t); t = setTimeout(JC.fitAppHeight, 250); }
    window.addEventListener("resize", later);
    window.addEventListener("orientationchange", later);
    if (window.visualViewport) { window.visualViewport.addEventListener("resize", later); window.visualViewport.addEventListener("scroll", later); }
    document.addEventListener("focusout", function () { setTimeout(JC.fitAppHeight, 300); });
  })();
  JC.toast = function (msg) {
    var t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    setTimeout(function () { t.classList.remove("show"); }, 3000);
  };
  // ---------- clickable links in messages (v4.10) ----------
  // User report 2026-11-22 23:31: a link in a message showed as plain text
  // and tapping it did nothing. Text is ALWAYS escaped first; only http(s)
  // URLs, www. links and bare domains with a common ending become links.
  // javascript:, data:, file: etc. are never turned into links.
  var LINK_RE = /((?:https?:\/\/|www\.)[^\s<>"'`]+|\b[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|pk|me|app|dev|co|info|edu|gov|biz|tv|in|uk|ai)(?:\/[^\s<>"'`]*)?)/gi;
  function trimLink(u) {
    var tail = "";
    for (;;) {
      var last = u.charAt(u.length - 1);
      if (/[.,!?;:'"\]}>*]/.test(last)) { tail = last + tail; u = u.slice(0, -1); continue; }
      if (last === ")" && (u.split("(").length < u.split(")").length)) { tail = last + tail; u = u.slice(0, -1); continue; }
      break;
    }
    return { url: u, tail: tail };
  }
  JC.safeLinkHref = function (raw) {
    var u = String(raw || "").trim();
    if (!u) return "";
    if (/^www\./i.test(u) || !/^[a-z][a-z0-9+.-]*:/i.test(u)) u = "https://" + u;
    if (!/^https?:\/\/[^\s\/?#]+/i.test(u)) return "";
    return u;
  };
  // Splits plain text into [{text}|{link, href}] pieces.
  JC.linkPieces = function (text) {
    var s = String(text == null ? "" : text), out = [], last = 0, mt;
    LINK_RE.lastIndex = 0;
    while ((mt = LINK_RE.exec(s))) {
      var start = mt.index, raw = mt[0];
      var prev = start > 0 ? s.charAt(start - 1) : "";
      // skip e-mail addresses (name@site.com) and parts of longer words
      if (prev === "@" || /[a-z0-9_.\-\/]/i.test(prev)) continue;
      var t = trimLink(raw);
      var href = JC.safeLinkHref(t.url);
      if (!href || t.url.length < 4) continue;
      if (start > last) out.push({ text: s.slice(last, start) });
      out.push({ link: t.url, href: href });
      last = start + t.url.length;
      LINK_RE.lastIndex = last;
    }
    if (last < s.length) out.push({ text: s.slice(last) });
    return out;
  };
  function attrQ(s) { return esc(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  JC.linkifyHtml = function (text) {
    return JC.linkPieces(text).map(function (p) {
      return p.link ? '<a class="msg-link" href="' + attrQ(p.href) + '" data-url="' + attrQ(p.href) + '" rel="noopener noreferrer">' + esc(p.link) + "</a>" : esc(p.text);
    }).join("");
  };
  // DOM version: wraps links found in text nodes of a bubble. Skips the time
  // row, reply quotes, existing links, buttons and mentions.
  var LINK_SKIP = /(^|\s)(meta|reply-quote|msg-link|mention|poll-card|contact-card|loc-card|vo-bubble|edited-tag|fwd-label|sender-name)(\s|$)/;
  JC.linkifyEl = function (root) {
    if (!root || !root.childNodes) return 0;
    var count = 0;
    Array.prototype.slice.call(root.childNodes).forEach(function (n) {
      if (n.nodeType === 1) {
        var tag = (n.tagName || "").toUpperCase();
        if (tag === "A" || tag === "BUTTON" || tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA" || tag === "INPUT") return;
        var cls = typeof n.className === "string" ? n.className : ((n.getAttribute && n.getAttribute("class")) || "");
        if (LINK_SKIP.test(cls)) return;
        count += JC.linkifyEl(n);
        return;
      }
      if (n.nodeType !== 3 || !n.nodeValue) return;
      var pieces = JC.linkPieces(n.nodeValue);
      if (!pieces.some(function (p) { return p.link; })) return;
      var frag = document.createDocumentFragment();
      pieces.forEach(function (p) {
        if (p.link) {
          var a = document.createElement("a");
          a.className = "msg-link";
          a.setAttribute("href", p.href);
          a.setAttribute("data-url", p.href);
          a.setAttribute("rel", "noopener noreferrer");
          a.textContent = p.link;
          frag.appendChild(a); count++;
        } else frag.appendChild(document.createTextNode(p.text));
      });
      root.replaceChild(frag, n);
    });
    return count;
  };
  JC.openLink = function (url) {
    var href = JC.safeLinkHref(url);
    if (!href) return false;
    // v4.11: our own invite / profile / channel links open INSIDE the app.
    if (/^https:\/\/jilanapps\.github\.io\/jilan-store\/jilan-chat\/join\.html\?/i.test(href) && window.__jcDeepLink) {
      try { window.__jcDeepLink(href); return true; } catch (e) {}
    }
    if (JC.openExternal) JC.openExternal(href);
    else { try { window.open(href, "_blank"); } catch (e) { location.href = href; } }
    return true;
  };
  // One tap handler for every .msg-link (chats, groups, channels).
  // Capture phase so bubble handlers (photo viewer, reply) don't also run.
  document.addEventListener("click", function (e) {
    var t = e.target;
    while (t && t !== document && !(t.classList && t.classList.contains("msg-link"))) t = t.parentNode;
    if (!t || t === document) return;
    e.preventDefault();
    e.stopPropagation();
    JC.openLink(t.getAttribute("data-url"));
  }, true);
  // ---------- navigation history (v4.2 — back bug fix) ----------
  // Masla (user report 2026-11-22 12:45): kisi screen se Back dabane par
  // poori app band ho jati thi. Wajah: showScreen sirf CSS class badalta
  // tha — browser history me kabhi entry nahi banti thi, is liye shell ka
  // onBackPressed (WebView.goBack() -> canGoBack() false -> finish())
  // seedha app band kar deta tha. Fix: har drill-down screen history me
  // push hoti hai; popstate (system Back) pichli screen dikhata hai; chat
  // list par Back se app band hona theek hai (history khatam).
  // opts: {push:true} drill-down ke liye, {replace:true} home-level ke liye.
  var currentScreen = "screen-login";
  function showScreen(id, opts) {
    opts = opts || {};
    document.querySelectorAll(".screen").forEach(function (s) { s.classList.remove("active"); });
    var el = $(id);
    if (el) el.classList.add("active");
    // Bottom tabs sirf Chats / Calls / Updates screens par dikhte hain.
    var bar = $("tabBar");
    if (bar) {
      var tab = TAB_SCREENS[id];
      bar.classList.toggle("hidden", !tab);
      if (tab) {
        bar.querySelectorAll(".tab-btn").forEach(function (b) {
          b.classList.toggle("active", b.getAttribute("data-tab") === tab);
        });
      }
    }
    // Browser history: push = nayi entry (Back se wapas aaye ga),
    // replace = wahi entry badlo (home-level screens: list/calls/status,
    // login — in se Back seedha app band kare ya pichli drill-down par jaye).
    try {
      if (opts.push) window.history.pushState({ screen: id }, "");
      else if (opts.replace) window.history.replaceState({ screen: id }, "");
    } catch (e) { /* history na ho to bhi screen dikhni chahiye */ }
    currentScreen = id;
  }
  // Header back arrow (←) aur koi bhi in-app back: browser history se
  // wapas jao — popstate handler screen badalta hai. History me entry na
  // ho (purana flow) to seedha chat list dikhao.
  JC.goBack = function () {
    try {
      if (window.history && window.history.length > 1) { window.history.back(); return; }
    } catch (e) {}
    if (currentScreen === "screen-chat") closeChat();
    if (currentScreen === "screen-nearby" && JC.nearbyLeave) { JC.nearbyLeave(); return; }
    showScreen("screen-list", { replace: true });
  };
  // System Back (Android): history entry ho to pichli screen; warna
  // WebView khud app band kar deta hai (shell onBackPressed).
  window.addEventListener("popstate", function (e) {
    var id = (e.state && e.state.screen) || "screen-list";
    // Chhori hui screen ki safai: chat listeners band, Nearby session khatam.
    if (currentScreen === "screen-chat") closeChat();
    if (currentScreen === "screen-nearby" && JC.nearbyLeave) {
      // nearbyLeave khud list dikhata hai — popstate ka showScreen na chale.
      JC.nearbyLeave(); return;
    }
    showScreen(id);
  });
  // Tab bar mapping: screen id -> tab name.
  var TAB_SCREENS = { "screen-list": "chats", "screen-calls": "calls", "screen-status": "updates" };
  JC.showScreen = showScreen;
  function fmtTime(ts) {
    if (!ts) return "";
    var d = ts.toDate ? ts.toDate() : new Date(ts);
    var h = d.getHours(), m = d.getMinutes();
    var ap = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return h + ":" + (m < 10 ? "0" : "") + m + " " + ap;
  }
  // v4.7: WhatsApp-style list time — today "4:14 PM", yesterday
  // "Yesterday", older "22/11/2026". `now` is injectable for tests.
  function fmtListTime(ts, now) {
    if (!ts) return "";
    var d = ts.toDate ? ts.toDate() : new Date(ts);
    if (isNaN(d.getTime())) return "";
    now = now ? new Date(now) : new Date();
    if (d.toDateString() === now.toDateString()) return fmtTime(d);
    var y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return "Yesterday";
    return d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear();
  }
  JC.fmtListTime = fmtListTime;
  JC.fmtTime12 = fmtTime;
  // v4.7: chat-list preview pieces. Chat docs store a ready-made
  // `lastMessage` string (old code read .text/.type, which chat docs never
  // have — that is why the list showed "You:" with nothing after it).
  var SVG_TICK1 = '<svg class="lp-tick" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>';
  var SVG_TICK2 = '<svg class="lp-tick" width="18" height="16" viewBox="0 0 28 24" fill="currentColor" aria-hidden="true"><path d="M7 16.2 2.8 12l-1.4 1.4L7 19 19 7l-1.4-1.4zM13.4 17.6 12 19l1 1L25 8l-1.4-1.4z"/></svg>';
  var SVG_PHOTO = '<svg class="lp-ic" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3.17L15 2H9z"/></svg>';
  var SVG_MIC = '<svg class="lp-ic" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>';
  var SVG_BAN = '<svg class="lp-ic" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4 12a8 8 0 0 1 12.9-6.32L5.68 16.9A7.96 7.96 0 0 1 4 12zm8 8a7.96 7.96 0 0 1-4.9-1.68L18.32 7.1A8 8 0 0 1 12 20z"/></svg>';
  var SVG_FILE = '<svg class="lp-ic" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 7V3.5L18.5 9H13z"/></svg>';
  var SVG_VIDEO = '<svg class="lp-ic" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/></svg>';
  function fmtDur(sec) { sec = Math.max(0, Math.round(sec || 0)); return Math.floor(sec / 60) + ":" + (sec % 60 < 10 ? "0" : "") + (sec % 60); }
  // chat = chat doc data; last = newest message doc data (optional);
  // me = my uid. Returns HTML (all user text escaped).
  function chatPreviewHtml(chat, last, me) {
    chat = chat || {};
    var mine = !!(me && chat.lastSenderId === me);
    var text = String(chat.lastMessage || "");
    var type = last && last.type ? last.type : "";
    var deleted = !!(last && last.deleted) || text === "This message was deleted";
    if (!text && !last) return "";
    var icon = "", label = "";
    if (deleted) { icon = SVG_BAN; label = mine ? "You deleted this message" : "This message was deleted"; }
    else if (type === "image" || (!type && text === "Photo")) { icon = SVG_PHOTO; label = "Photo"; }
    else if (type === "voice" && last && last.walkie) { icon = SVG_MIC; label = "Walkie-Talkie" + (last.durationSec ? " " + fmtDur(last.durationSec) : ""); }
    else if (type === "voice" || (!type && text === "Voice message")) {
      icon = SVG_MIC; label = "Voice message" + (last && last.durationSec ? " " + fmtDur(last.durationSec) : "");
    }
    else if (type === "file" || (!type && text.indexOf("File: ") === 0)) { icon = SVG_FILE; label = text || "File"; }
    else if (type === "video" || (!type && text === "Video")) { icon = SVG_VIDEO; label = "Video" + (last && last.durationSec ? " " + fmtDur(last.durationSec) : ""); }
    else if (type === "call" && JC.callLogInfo) { var ci = JC.callLogInfo(last, me); label = ci.preview; } // v4.26
    else label = text || (last && last.text) || "";
    var tick = "";
    if (mine && !deleted && type !== "call") {
      var st = last && last.status;
      if (st === "read" && JC.hideReadReceiptsOn && JC.hideReadReceiptsOn()) st = "delivered";
      if (st === "read") tick = '<span class="lp-ticks read">' + SVG_TICK2 + '</span>';
      else if (st === "delivered") tick = '<span class="lp-ticks">' + SVG_TICK2 + '</span>';
      else tick = '<span class="lp-ticks">' + SVG_TICK1 + '</span>';
    }
    return tick + icon + '<span class="lp-text' + (deleted ? " lp-deleted" : "") + '">' + esc(label) + '</span>';
  }
  JC.chatPreviewHtml = chatPreviewHtml;
  JC.SVG_TICK1 = SVG_TICK1; JC.SVG_TICK2 = SVG_TICK2;
  function fmtLastSeen(profile) {
    if (!profile) return "";
    // v4.8 privacy: hide last seen (WhatsApp rule — if you hide yours,
    // you don't see others' either).
    if (JC.hideLastSeenOn && JC.hideLastSeenOn()) return "";
    if (profile.online) return "online";
    if (!profile.lastSeen) return "offline";
    var d = profile.lastSeen.toDate ? profile.lastSeen.toDate() : new Date(profile.lastSeen);
    var today = new Date();
    var sameDay = d.toDateString() === today.toDateString();
    return "last seen " + (sameDay ? "today at " + fmtTime(d) : d.toDateString());
  }
  JC.fmtLastSeen = fmtLastSeen; // v4.20: used by Contact info too
  function initials(name) {
    var parts = String(name || "?").trim().split(/\s+/);
    return ((parts[0] || "?")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }
  function avatarHtml(profile, large) {
    if (profile && profile.photoURL) return '<img src="' + esc(profile.photoURL) + '" alt="">';
    return esc(initials(profile ? profile.displayName : "?"));
  }
  // ---------- profile: About bio (v4.2, WhatsApp-like) ----------
  // About max 139 characters (WhatsApp limit). Khaali ho to "Available".
  JC.ABOUT_MAX = 139;
  JC.DEFAULT_ABOUT = "Available";
  JC.aboutOf = function (p) {
    var a = p && p.about ? String(p.about).trim() : "";
    return a || JC.DEFAULT_ABOUT;
  };
  // ---------- profile: photo (v4.2) ----------
  // NO Firebase Storage (bucket nahi hai — Blaze nahi). Photo ko chhota
  // kar ke (square crop, max 256px, JPEG) base64 data URL bana kar
  // users/{uid}.photoURL me save karte hain — avatarHtml use har jagah
  // dikhata hai (chat list, header, search, contact, status). Firestore
  // doc 1 MB limit — data URL ~30 KB se neeche rehna lazmi hai.
  JC.PHOTO_MAX_SIZE = 256;
  JC.PHOTO_MAX_URL = 250000; // data URL characters (rules bhi 300k tak rokte hain)
  // Pure helper (testable): image ko square-crop kar ke data URL banao.
  JC.photoDataUrlFromImage = function (img, size, quality) {
    var canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    var w = img.naturalWidth || img.width || size;
    var h = img.naturalHeight || img.height || size;
    var side = Math.min(w, h);
    var sx = Math.max(0, (w - side) / 2), sy = Math.max(0, (h - side) / 2);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", quality);
  };
  // File -> data URL. Pehle 256px/0.7, bara ho to 192px/0.5, phir bhi
  // bara ho to reject (doc limit). Non-image file par reject.
  JC.compressProfilePhoto = function (file) {
    return new Promise(function (resolve, reject) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) {
        reject(new Error("Please choose a photo.")); return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("Could not read the photo.")); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("Could not open the photo.")); };
        img.onload = function () {
          var url = JC.photoDataUrlFromImage(img, JC.PHOTO_MAX_SIZE, 0.7);
          if (url && url.length <= JC.PHOTO_MAX_URL) { resolve(url); return; }
          url = JC.photoDataUrlFromImage(img, 192, 0.5);
          if (url && url.length <= JC.PHOTO_MAX_URL) { resolve(url); return; }
          reject(new Error("Photo is too big — choose a smaller one."));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  };
  JC.saveProfilePhoto = function (file) {
    if (!JC.db || !JC.currentUser) return Promise.reject(new Error("not-signed-in"));
    return JC.compressProfilePhoto(file).then(function (url) {
      return JC.db.collection("users").doc(JC.currentUser.uid).update({ photoURL: url }).then(function () {
        if (JC.userProfile) JC.userProfile.photoURL = url;
        JC.loadProfileScreen();
        JC.toast("Photo updated");
        return url;
      });
    });
  };
  JC.removeProfilePhoto = function () {
    if (!JC.db || !JC.currentUser) return Promise.reject(new Error("not-signed-in"));
    return JC.db.collection("users").doc(JC.currentUser.uid).update({ photoURL: "" }).then(function () {
      if (JC.userProfile) JC.userProfile.photoURL = "";
      JC.loadProfileScreen();
      JC.toast("Photo removed");
    });
  };
  // About save — 139 se zyada ho to kaat do, khaali ho to "Available" likho.
  JC.saveAbout = function (text) {
    if (!JC.db || !JC.currentUser) return Promise.reject(new Error("not-signed-in"));
    var a = String(text == null ? "" : text).trim().slice(0, JC.ABOUT_MAX);
    if (!a) a = JC.DEFAULT_ABOUT;
    return JC.db.collection("users").doc(JC.currentUser.uid).update({ about: a }).then(function () {
      if (JC.userProfile) JC.userProfile.about = a;
      JC.toast("About saved");
      return a;
    });
  };
  JC.saveDisplayName = function (name) {
    if (!JC.db || !JC.currentUser) return Promise.reject(new Error("not-signed-in"));
    var n = String(name == null ? "" : name).trim();
    if (!n) return Promise.reject(new Error("Type a name first."));
    return JC.db.collection("users").doc(JC.currentUser.uid).update({ displayName: n }).then(function () {
      if (JC.userProfile) JC.userProfile.displayName = n;
      JC.toast("Name saved");
      return n;
    });
  };
  function chatIdFor(a, b) { return [a, b].sort().join("_"); }
  JC.chatIdFor = chatIdFor; // calls.js (call history) bhi yehi istemal karta hai.
  JC.getCachedProfile = function (uid) { return otherProfiles[uid] || null; };
  function lastMessagePreview(m) {
    if (!m) return "";
    if (m.location) return "Location";
    if (m.type === "image") return "Photo";
    if (m.type === "video") return "Video";
    if (m.type === "voice") return "Voice message";
    if (m.type === "file") return "File: " + (m.mediaName || "");
    return m.text || "";
  }

  // ---------- auth hooks (called from auth.js) ----------
  JC.onSignedIn = function (user, profile) {
    showScreen("screen-list", { replace: true });
    JC.loadProfileScreen();
    if (JC.loadBlockedList) JC.loadBlockedList();
    startChatListListener();
    if (window.JC && JC.startIncomingCallListener) JC.startIncomingCallListener();
  };
  JC.onSignedOut = function () {
    if (listUnsub) { listUnsub(); listUnsub = null; }
    if (typeof clearProfileUnsubs === "function") clearProfileUnsubs();
    closeChat();
    showScreen("screen-login");
  };

  // ---------- chat list ----------
  var profileUnsubs = []; // partner profile live listeners (name/photo updates)
  var profileWatch = {};  // v4.22: uid -> unsubscribe (one per contact)
  var previewCache = {};  // v4.22: chatId -> {at, html, time}
  function clearProfileUnsubs() {
    profileUnsubs.forEach(function (u) { try { u(); } catch (e) {} });
    profileUnsubs = []; profileWatch = {}; previewCache = {};
  }
  // v4.25 FAST OPEN: names + previews of the chat list are kept on the phone,
  // so the list paints at once on the next open (no "..." rows while
  // Firestore connects). Small fields only; big photos are skipped.
  var lcTimer = null;
  function lcKey() { return "jc_lc_" + ((JC.currentUser && JC.currentUser.uid) || "x"); }
  function seedListCache() {
    try {
      var c = JSON.parse(localStorage.getItem(lcKey()) || "null");
      if (!c) return;
      Object.keys(c.p || {}).forEach(function (u) { if (!otherProfiles[u]) otherProfiles[u] = c.p[u]; });
      Object.keys(c.v || {}).forEach(function (k) { if (!previewCache[k]) previewCache[k] = c.v[k]; });
    } catch (e) {}
  }
  function saveListCacheSoon() {
    if (lcTimer) return;
    lcTimer = setTimeout(function () {
      lcTimer = null;
      try {
        var p = {};
        Object.keys(otherProfiles).forEach(function (u) {
          var o = otherProfiles[u] || {};
          var ph = (typeof o.photoURL === "string" && o.photoURL.length < 30000) ? o.photoURL : "";
          p[u] = { displayName: o.displayName || "", username: o.username || "", photoURL: ph };
        });
        localStorage.setItem(lcKey(), JSON.stringify({ p: p, v: previewCache }));
      } catch (e) {}
    }, 1500);
  }
  JC.saveListCacheSoon = saveListCacheSoon;
  function startChatListListener() {
    if (!JC.db || !JC.currentUser) return;
    if (listUnsub) listUnsub();
    clearProfileUnsubs();
    seedListCache();
    listUnsub = JC.db.collection("userChats").doc(JC.currentUser.uid).collection("list")
      .orderBy("lastMessageAt", "desc")
      .onSnapshot(function (snap) {
        var list = $("chatList");
        var empty = $("listEmpty");
        var liveUids = {};
        list.innerHTML = "";
        if (snap.empty) { empty.classList.remove("hidden"); return; }
        empty.classList.add("hidden");
        snap.forEach(function (doc) {
          var entry = doc.data();
          var otherUid = entry.otherUid;
          // Blocked contacts: their 1-to-1 chat is hidden from my list.
          // (Groups are NOT filtered — block never applies inside groups.)
          if (entry.type !== "group" && JC.isBlocked && JC.isBlocked(otherUid)) return;
          var row = document.createElement("div");
          row.className = "chat-row";
          row.dataset.chatId = entry.chatId;
          row.dataset.otherUid = otherUid;
          row.innerHTML =
            '<div class="avatar">' + esc(initials("?")) + '</div>' +
            '<div class="info"><div class="top"><span class="name">...</span><span class="time"></span></div>' +
            '<div class="handle"></div>' +
            '<div class="preview"></div></div>' +
            (entry.unreadCount > 0 ? '<span class="badge">' + entry.unreadCount + '</span>' : '');
          row.addEventListener("click", function () {
            if (entry.type === "group") { JC.openGroupChat(entry.groupId || entry.chatId); return; }
            JC.openChat(entry.chatId, otherUid);
          });
          list.appendChild(row);
          if (entry.type === "group") {
            // Group row: group icon + member count, name from the group doc.
            var gav = row.querySelector(".avatar");
            gav.textContent = "G";
            JC.db.collection("groups").doc(entry.groupId || entry.chatId).get().then(function (gSnap) {
              if (!gSnap.exists) return;
              var g = gSnap.data();
              row.querySelector(".name").textContent = g.name || "Group";
              if (JC.groupAvatarHtml && g.photo) gav.innerHTML = JC.groupAvatarHtml(g);
              var prev = row.querySelector(".preview");
              prev.textContent = g.lastMessage ? g.lastMessage : (g.members || []).length + " members";
              if (entry.unreadCount > 0) prev.classList.add("unread");
              row.querySelector(".time").textContent = fmtListTime(g.lastMessageAt);
              if (entry.unreadCount > 0) row.classList.add("unread");
            });
            return; // no delivered-marking in groups (ticks stop at "sent")
          }
          // Fill in the partner profile + last-message preview.
          // LIVE listener (v4.2): dusre bande ka naam/photo badle to chat
          // list me khud update ho jaye — app dobara kholne ki zaroorat nahi.
          // v4.22: ONE live listener per contact for the whole session. The old
          // code added a NEW listener on every chat-list change and never
          // removed the old ones — after many messages hundreds of listeners
          // piled up and slowed every incoming message and call.
          var paintProfile = function (p, r) {
            var av = r.querySelector(".avatar");
            if (av) av.innerHTML = avatarHtml(p);
            var nm = r.querySelector(".name");
            if (nm) nm.textContent = p.displayName || "Unknown";
            // @username hi asli pehchan hai — do "Asif" hon to bhi farq
            // nazar aaye. Gmail wale user ke paas username nahi hota.
            var handle = r.querySelector(".handle");
            if (handle) handle.textContent = p.username ? "@" + p.username : "";
          };
          liveUids[otherUid] = 1;
          if (otherProfiles[otherUid]) paintProfile(otherProfiles[otherUid], row);
          if (!profileWatch[otherUid]) {
            profileWatch[otherUid] = JC.db.collection("users").doc(otherUid).onSnapshot(function (pSnap) {
              var p = pSnap.exists ? pSnap.data() : { displayName: "Unknown", photoURL: "" };
              otherProfiles[otherUid] = p;
              saveListCacheSoon();
              var rows = document.querySelectorAll('#chatList .chat-row');
              Array.prototype.forEach.call(rows, function (r) { if (r.dataset.otherUid === otherUid) paintProfile(p, r); });
            });
            profileUnsubs.push(profileWatch[otherUid]);
          }
          if (entry.unreadCount > 0) row.classList.add("unread");
          var chatRef = JC.db.collection("chats").doc(entry.chatId);
          // v4.22: re-read the preview only when this chat really changed.
          var atKey = (entry.lastMessageAt && entry.lastMessageAt.toMillis) ? entry.lastMessageAt.toMillis() : String(entry.lastMessageAt || "");
          var pc0 = previewCache[entry.chatId];
          if (pc0 && pc0.at === atKey) {
            var prv = row.querySelector(".preview"); prv.innerHTML = pc0.html;
            if (entry.unreadCount > 0) prv.classList.add("unread");
            row.querySelector(".time").textContent = pc0.time;
            if (entry.unreadCount > 0) markDelivered(entry.chatId);
            return;
          }
          chatRef.get().then(function (cSnap) {
            if (!cSnap.exists) return;
            var c = cSnap.data();
            var prev = row.querySelector(".preview");
            var me = JC.currentUser.uid;
            prev.innerHTML = chatPreviewHtml(c, null, me);
            if (entry.unreadCount > 0) prev.classList.add("unread");
            row.querySelector(".time").textContent = fmtListTime(c.lastMessageAt || entry.lastMessageAt);
            previewCache[entry.chatId] = { at: atKey, html: prev.innerHTML, time: row.querySelector(".time").textContent };
            saveListCacheSoon();
            if (!c.lastMessage) return;
            // One small read for ticks / voice length / deleted state.
            chatRef.collection("messages").orderBy("createdAt", "desc").limit(1).get().then(function (mSnap) {
              var last = null;
              mSnap.forEach(function (d) { last = d.data(); });
              if (last) prev.innerHTML = chatPreviewHtml(c, last, me);
              if (previewCache[entry.chatId]) { previewCache[entry.chatId].html = prev.innerHTML; saveListCacheSoon(); }
            }).catch(function () {});
          });
          // Mark this chat's incoming "sent" messages as delivered:
          // the app has now received them, even if the chat is not open.
          markDelivered(entry.chatId);
        });
        // v4.22: drop listeners of contacts no longer in the list.
        Object.keys(profileWatch).forEach(function (u) { if (!liveUids[u]) { try { profileWatch[u](); } catch (e) {} delete profileWatch[u]; } });
        // If every chat was filtered out (all blocked), show the empty state.
        if (!list.children.length) empty.classList.remove("hidden");
        // v4.5: pin order, mute icons, in-app message tone (extras.js).
        if (JC.afterChatListRender) JC.afterChatListRender(snap);
      }, function (err) {
        JC.toast("Could not load chats: " + err.message);
      });
  }

  // Move incoming messages from "sent" to "delivered" (receiver-only;
  // rules forbid the sender from changing their own message status).
  function markDelivered(chatId) {
    if (!JC.db || !JC.currentUser) return;
    JC.db.collection("chats").doc(chatId).collection("messages")
      .where("status", "==", "sent")
      .get().then(function (snap) {
        snap.forEach(function (doc) {
          var m = doc.data();
          if (m.senderId !== JC.currentUser.uid) {
            doc.ref.update({ status: "delivered", deliveredAt: firebase.firestore.FieldValue.serverTimestamp() }).catch(function () { return doc.ref.update({ status: "delivered" }); }).catch(function () {});
          }
        });
      }).catch(function () {});
  }

  // ---------- open chat ----------
  JC.openChat = function (chatId, otherUid) {
    if (!JC.db || !JC.currentUser) return;
    if (JC.currentChatIsGroup && JC.closeGroupChat) JC.closeGroupChat();
    JC.currentChatId = chatId;
    JC.currentChatIsGroup = false;
    JC.currentChatOtherUid = otherUid;
    JC.currentChatOther = otherProfiles[otherUid] || null;
    showScreen("screen-chat", { push: true });
    $("messages").innerHTML = "";
    msgEls = {};
    $("msgInput").value = "";
    updateChatHeader();
    // Partner profile (live: online / last seen line).
    if (partnerUnsub) partnerUnsub();
    partnerUnsub = JC.db.collection("users").doc(otherUid).onSnapshot(function (snap) {
      if (snap.exists) {
        JC.currentChatOther = snap.data();
        otherProfiles[otherUid] = JC.currentChatOther;
        updateChatHeader();
      }
    });
    // Messages (live).
    if (chatUnsub) chatUnsub();
    chatUnsub = JC.db.collection("chats").doc(chatId).collection("messages")
      .orderBy("createdAt", "asc")
      .onSnapshot(function (snap) {
        snap.docChanges().forEach(function (ch) {
          // hasPendingWrites: ye message abhi sirf is phone par hai,
          // server tak nahi pahuncha (offline likha gaya) — ghari dikhao.
          var pending = ch.doc.metadata && ch.doc.metadata.hasPendingWrites;
          if (ch.type === "added") renderMessage(ch.doc.id, ch.doc.data(), true, pending);
          // v4.13: a write the server rejected (or a deleted doc) leaves the
          // query — drop its bubble so no stuck clock remains.
          if (ch.type === "removed" && msgEls[ch.doc.id]) {
            var gone = msgEls[ch.doc.id]; delete msgEls[ch.doc.id];
            if (gone.parentNode) gone.parentNode.removeChild(gone);
          }
          if (ch.type === "modified") {
            updateMessageTicks(ch.doc.id, ch.doc.data(), pending);
            if (JC.refreshMessage) JC.refreshMessage(ch.doc.id, ch.doc.data(), false);
          }
        });
        scrollMessagesToBottom();
        markRead(chatId);
      });
    // Reset my unread badge for this chat.
    JC.db.collection("userChats").doc(JC.currentUser.uid).collection("list").doc(chatId)
      .set({ unreadCount: 0 }, { merge: true }).catch(function () {});
    markDelivered(chatId);
    if (JC.onChatOpened) JC.onChatOpened(chatId, otherUid, false);
  };

  function updateChatHeader() {
    var p = JC.currentChatOther;
    $("chatName").textContent = p ? (p.displayName || "Unknown") : "...";
    $("chatStatus").textContent = p ? fmtLastSeen(p) : "";
    if (JC.onChatHeaderUpdated) JC.onChatHeaderUpdated();
    $("chatAvatar").innerHTML = avatarHtml(p);
    // Private-chat notice — naam aate hi update ho jata hai.
    var notice = $("e2eNotice");
    if (notice && !JC.currentChatIsGroup) {
      notice.textContent = "Messages are private. Only you and " + (p && p.displayName ? p.displayName : "this person") + " can read this chat.";
    }
  }

  function closeChat() {
    if (JC.onChatClosed) JC.onChatClosed(JC.currentChatId);
    if (JC.currentChatIsGroup && JC.closeGroupChat) JC.closeGroupChat();
    JC.currentChatId = null;
    JC.currentChatIsGroup = false;
    JC.currentChatOtherUid = null;
    JC.currentChatOther = null;
    if (chatUnsub) { chatUnsub(); chatUnsub = null; }
    if (partnerUnsub) { partnerUnsub(); partnerUnsub = null; }
  }
  JC.closeChat = closeChat;

  // Mark incoming messages "read" while the chat is open (receiver-only).
  function markRead(chatId) {
    if (!JC.db || !JC.currentUser) return;
    // v4.8 privacy: read receipts OFF — never send blue ticks (delivered only).
    if (JC.hideReadReceiptsOn && JC.hideReadReceiptsOn()) return;
    JC.db.collection("chats").doc(chatId).collection("messages")
      .where("status", "!=", "read")
      .get().then(function (snap) {
        snap.forEach(function (doc) {
          var m = doc.data();
          if (m.senderId !== JC.currentUser.uid) {
            doc.ref.update({ status: "read", readAt: firebase.firestore.FieldValue.serverTimestamp() }).catch(function () { return doc.ref.update({ status: "read" }); }).catch(function () {});
          }
        });
      }).catch(function () {});
  }

  // ---------- render messages ----------
  function tickHtml(status, isOut) {
    if (!isOut) return "";
    if (status === "read" && JC.hideReadReceiptsOn && JC.hideReadReceiptsOn()) status = "delivered";
    // v4.13: crisp SVG ticks (same shapes as the chat list).
    if (status === "read") return '<span class="ticks read" data-tick="read">' + SVG_TICK2 + '</span>';
    if (status === "delivered") return '<span class="ticks" data-tick="delivered">' + SVG_TICK2 + '</span>';
    return '<span class="ticks" data-tick="sent">' + SVG_TICK1 + '</span>';
  }
  function renderMessage(msgId, m, scroll, pending) {
    if (msgEls[msgId]) return;
    // v4.8: system notes + disappearing (expired) messages — features.js.
    if (JC.preRenderMessage && JC.preRenderMessage(msgId, m, false)) return;
    var isOut = m.senderId === JC.currentUser.uid;
    var div = document.createElement("div");
    div.className = "msg " + (isOut ? "out" : "in");
    var body = JC.mediaBodyHtml(m);
    // Pending (offline likha gaya, server tak nahi pahuncha): ghari
    // dikhao, tick nahi — taake pata chale ke message abhi gaya nahi,
    // queue me hai. Net aate hi tick aa jayega.
    var metaHtml = fmtTime(m.createdAt);
    if (pending && isOut) metaHtml += '<span class="ticks pending"><svg class="tick-clock" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>';
    else metaHtml += tickHtml(m.status, isOut);
    div.innerHTML = body + '<div class="meta">' + metaHtml + "</div>";
    JC.tagPhotoBubble(div);
    JC.wireMediaBubble(div, m, msgId, false);
    if (JC.decorateMessage) JC.decorateMessage(div, msgId, m, false);
    $("messages").appendChild(div);
    msgEls[msgId] = div;
  }
  function updateMessageTicks(msgId, m, pending) {
    var el = msgEls[msgId];
    if (!el) return;
    var meta = el.querySelector(".meta");
    if (!meta) return;
    var isOut = m.senderId === JC.currentUser.uid;
    if (pending && isOut) meta.innerHTML = fmtTime(m.createdAt) + '<span class="ticks pending"><svg class="tick-clock" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>';
    else meta.innerHTML = fmtTime(m.createdAt) + tickHtml(m.status, isOut);
  }
  function scrollMessagesToBottom() {
    var box = $("messages");
    box.scrollTop = box.scrollHeight;
  }

  // ---------- send ----------
  // A message counts as sent ONLY after the Storage upload AND the
  // Firestore message write both succeed. Nothing is shown as sent before.
  JC.sendMessage = function (data) {
    if (!JC.db || !JC.currentUser || !JC.currentChatId) return Promise.reject(new Error("no-chat-open"));
    var chatId = JC.currentChatId;
    var otherUid = JC.currentChatOtherUid;
    var msg = {
      senderId: JC.currentUser.uid,
      type: data.type,
      text: data.text || "",
      mediaUrl: data.mediaUrl || "",
      mediaName: data.mediaName || "",
      durationSec: data.durationSec || 0,
      mediaData: data.mediaData || "",
      mediaMime: data.mediaMime || "",
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      status: "sent"
    };
    // Strip empty media fields so the document stays clean.
    // v4.5: reply quote + forwarded label (extras.js).
    if (data.replyTo) msg.replyTo = data.replyTo;
    if (data.forwarded) msg.forwarded = true;
    // v4.13: chunked video — the chunks are uploaded first under a known
    // message id, then the message doc is written with that same id.
    if (data.type === "video" && data.video) msg.video = data.video;
    // v4.18: walkie-talkie flag (auto-plays on the other phone while the app is open).
    if (data.walkie && data.type === "voice") msg.walkie = true;
    // v4.8: location / disappearing timer / system note (features.js).
    if (JC.applyMessageExtras) JC.applyMessageExtras(msg, data, false);
    if (!msg.mediaData) delete msg.mediaData;
    if (!msg.mediaMime) delete msg.mediaMime;
    if (!msg.mediaUrl) delete msg.mediaUrl;
    if (!msg.mediaName) delete msg.mediaName;
    if (!msg.durationSec) delete msg.durationSec;
    var preview = lastMessagePreview(msg);
    var msgCol = JC.db.collection("chats").doc(chatId).collection("messages");
    var write = data._docId ? msgCol.doc(data._docId).set(msg) : msgCol.add(msg);
    return write.then(function () {
      var chatRef = JC.db.collection("chats").doc(chatId);
      return chatRef.update({
        lastMessage: preview,
        lastMessageAt: firebase.firestore.FieldValue.serverTimestamp(),
        lastSenderId: JC.currentUser.uid
      }).then(function () {
        // Bump the receiver's unread badge.
        return JC.db.collection("userChats").doc(otherUid).collection("list").doc(chatId)
          .set({
            chatId: chatId,
            otherUid: JC.currentUser.uid,
            unreadCount: firebase.firestore.FieldValue.increment(1),
            lastMessageAt: firebase.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
      }).then(function () {
        // FCM (v4.3): tell the receiver's phone — fire-and-forget, never
        // breaks sending (queuePushEvent never rejects).
        if (JC.queuePushEvent) JC.queuePushEvent({
          type: "message", toUid: otherUid, chatId: chatId,
          title: (JC.userProfile && JC.userProfile.displayName) || "",
          body: JC.pushBodyFor ? (JC.pushBodyFor(msg) || preview) : preview
        });
        // v4.26: my own list entry moves to the top too.
        if (JC.bumpMyChat) JC.bumpMyChat(chatId);
      });
    });
  };

  function sendText() {
    var input = $("msgInput");
    var text = (input.value || "").trim();
    if (!text) return;
    input.value = "";
    updateComposer();
    // v4.10: keep the keyboard open after send (WhatsApp style).
    try { input.focus({ preventScroll: true }); } catch (e) { try { input.focus(); } catch (e2) {} }
    JC.sendCurrentMessage({ type: "text", text: text }).catch(function (e) {
      // Neutral on purpose: never say why a send failed, so a blocked
      // sender cannot tell they were blocked.
      JC.toast("Message not sent.");
      input.value = text;
      updateComposer();
    });
  }

  // ---------- media (photo + voice) WITHOUT Storage — v4.4 ----------
  // Firebase Storage needs the paid Blaze plan, which this app does NOT
  // use (Spark free only). So photos and voice notes are shrunk on the
  // phone and saved INSIDE the message document as a base64 data URL.
  // Hard cap: JC.MEDIA_MAX_CHARS (~200 KB of data) so a message doc never
  // nears Firestore's 1 MiB limit. Video and other files cannot fit this
  // way — they get a clear message instead of a stuck "Uploading 0%".
  JC.MEDIA_MAX_CHARS = 270000;      // ~200 KB binary as base64 (rules allow 300,000)
  JC.VOICE_MAX_SEC = 60;
  // Shrink steps: [max side px, JPEG quality]. First one that fits wins.
  JC.IMAGE_STEPS = [[1024, 0.6], [900, 0.55], [800, 0.5], [640, 0.5], [512, 0.45], [400, 0.4]];
  JC.NO_BIG_FILES_MSG = "This file can't be sent. You can send photos, videos (up to 1 minute), voice messages and documents up to 200 KB."; // v4.20: old text said videos can't be sent

  // Draw any image source to JPEG data URLs, step by step smaller, until
  // it fits under JC.MEDIA_MAX_CHARS. done(dataUrl) or done(null).
  JC.sourceToDataUrl = function (src, w, h, done, filter, mirror) {
    var steps = JC.IMAGE_STEPS;
    for (var i = 0; i < steps.length; i++) {
      var scale = Math.min(1, steps[i][0] / Math.max(w, h));
      var canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      var ctx = canvas.getContext("2d");
      if (filter) ctx.filter = filter;
      if (mirror) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
      var url = "";
      try { url = canvas.toDataURL("image/jpeg", steps[i][1]); } catch (e) { url = ""; }
      if (url && url.indexOf("data:image/") === 0 && url.length <= JC.MEDIA_MAX_CHARS) { done(url); return; }
    }
    done(null);
  };
  JC.imageFileToDataUrl = function (file, done) {
    var img = new Image();
    var url = URL.createObjectURL(file);
    img.onload = function () {
      URL.revokeObjectURL(url);
      JC.sourceToDataUrl(img, img.naturalWidth, img.naturalHeight, done);
    };
    img.onerror = function () { URL.revokeObjectURL(url); done(null); };
    img.src = url;
  };
  // Kept for older callers: returns a Blob (not used for sending anymore).
  JC.compressImage = function (file, done) { done(file); };

  JC.showSending = function (text) {
    var bar = $("uploadBar");
    if (!bar) return;
    if (text) { bar.textContent = text; bar.classList.add("show"); }
    else bar.classList.remove("show");
  };

  JC.sendImageDataUrl = function (dataUrl, name) {
    if (!dataUrl) { JC.showSending(""); JC.toast("Photo is too large to send."); return Promise.resolve(false); }
    JC.showSending("Sending photo…");
    return JC.sendCurrentMessage({ type: "image", mediaData: dataUrl, mediaMime: "image/jpeg", mediaName: name || "photo.jpg" })
      .then(function () { JC.showSending(""); JC.toast("Photo sent"); return true; })
      .catch(function () { JC.showSending(""); JC.toast("Message not sent."); return false; });
  };

  JC.sendFile = function (file) {
    if (!file || !JC.currentChatId) return;
    var kind = JC.mediaKindOf ? JC.mediaKindOf(file) : "";
    var isImage = kind ? kind === "image" : (file.type && file.type.indexOf("image/") === 0);
    var isVideo = kind ? kind === "video" : (file.type && file.type.indexOf("video/") === 0);
    // v4.13: chunked video send (v413.js) — only when the flag is ON
    // (needs the v4.13 Firestore rules). Off = the honest message below.
    if (isVideo && JC.VIDEO_CHUNKS_ENABLED && JC.sendVideoFile) { JC.sendVideoFile(file); return; }
    if (!isImage) { JC.toast(JC.NO_BIG_FILES_MSG); return; }
    JC.showSending("Preparing photo…");
    // v4.13: instant local preview bubble while the photo is shrunk.
    var ghost = JC.optimisticPhoto ? JC.optimisticPhoto(file) : null;
    JC.imageFileToDataUrl(file, function (dataUrl) {
      var p = JC.sendImageDataUrl(dataUrl, file.name);
      if (ghost) ghost.settle(p, dataUrl);
    });
  };

  // ---------- voice messages (max 60 s, low bitrate, no Storage) ----------
  // v4.18: WhatsApp-style recorder rebuilt (user report 2026-11-29):
  //  - hold = record, release = send, slide LEFT = cancel, slide UP = lock
  //  - quick tap does NOT record: shows "Hold to record, release to send"
  //  - under 1 s is always discarded (no accidental 0:01 messages)
  //  - releasing before the mic opens aborts the start (no ghost recording)
  //  - locked mode: Delete, Pause / Resume, preview Play (while paused), Send
  //  - opts.walkie = Walkie-Talkie message (auto-plays on the other phone)
  var recorder = null, recChunks = [], recTimer = null, recSeconds = 0, recStream = null, recStartedAt = 0;
  var recPausedAt = 0, recPausedMs = 0, recAbort = false, recWalkie = false, recPreview = null;
  JC.pickVoiceMime = function () {
    if (typeof MediaRecorder === "undefined") return "";
    var list = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
    for (var i = 0; i < list.length; i++) {
      try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
    }
    return "";
  };
  function fmtRec(sec) { return Math.floor(sec / 60) + ":" + (sec % 60 < 10 ? "0" : "") + (sec % 60); }
  JC.isRecording = function () { return !!(recorder && (recorder.state === "recording" || recorder.state === "paused")); };
  JC.isRecPaused = function () { return !!(recorder && recorder.state === "paused"); };
  var recStarting = false;
  JC.isRecStarting = function () { return recStarting; };
  function setComposerRec(on) {
    var c = document.getElementById("composer");
    if (!c || !c.classList) return;
    if (on) c.classList.add("recording");
    else ["recording", "holding", "cancel-armed", "locked", "rec-paused", "walkie"].forEach(function (k) { c.classList.remove(k); });
  }
  JC.recElapsedMs = function () {
    if (!JC.isRecording()) return 0;
    var end = JC.isRecPaused() ? recPausedAt : Date.now();
    return Math.max(0, end - recStartedAt - recPausedMs);
  };
  function stopPreview() { if (recPreview) { try { recPreview.pause(); } catch (e) {} recPreview = null; } var pb = $("btnRecPlay"); if (pb) pb.classList.remove("playing"); }
  JC.startVoiceRecord = function (opts) {
    opts = opts || {};
    if (JC.isRecording() || recStarting) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
      JC.toast("Voice recording isn't supported on this phone.");
      return;
    }
    recStarting = true; recAbort = false; recWalkie = !!opts.walkie;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      recStarting = false;
      // Finger already lifted / cancelled before the mic opened: do nothing.
      if (recAbort) { recAbort = false; stream.getTracks().forEach(function (t) { t.stop(); }); setComposerRec(false); return; }
      recStream = stream;
      var o = { audioBitsPerSecond: 16000 };
      var mt = JC.pickVoiceMime();
      if (mt) o.mimeType = mt;
      try { recorder = new MediaRecorder(stream, o); }
      catch (e) {
        try { recorder = new MediaRecorder(stream); }
        catch (e2) { JC.toast("Couldn't start recording."); stream.getTracks().forEach(function (t) { t.stop(); }); recStream = null; setComposerRec(false); return; }
      }
      recChunks = [];
      recorder._walkie = recWalkie;
      recorder.ondataavailable = function (e) { if (e.data && e.data.size) recChunks.push(e.data); };
      recorder.onstop = function () { finishVoiceRecord(this); };
      recorder.start(1000);
      recSeconds = 0; recPausedMs = 0; recPausedAt = 0;
      recStartedAt = Date.now();
      $("recTime").textContent = "0:00";
      $("recBar").classList.add("show");
      setComposerRec(true);
      var c = document.getElementById("composer");
      if (c && c.classList && recWalkie) c.classList.add("walkie");
      recTimer = setInterval(function () {
        recSeconds = Math.min(JC.VOICE_MAX_SEC, Math.floor(JC.recElapsedMs() / 1000));
        $("recTime").textContent = fmtRec(recSeconds);
        // 60 s limit: stop and send automatically.
        if (recSeconds >= JC.VOICE_MAX_SEC) JC.stopVoiceRecord(true);
      }, 250);
      if (JC.onRecordStarted) { try { JC.onRecordStarted(recWalkie); } catch (e) {} }
    }).catch(function () {
      recStarting = false; recAbort = false;
      setComposerRec(false);
      JC.toast("Microphone permission denied. Allow Microphone for Jilan Chat in your phone Settings.");
    });
  };
  // Cancel a start that is still waiting for the microphone.
  JC.abortVoiceStart = function () { if (recStarting) recAbort = true; };
  JC.pauseVoiceRecord = function () {
    if (!recorder || recorder.state !== "recording" || !recorder.pause) return false;
    try { recorder.pause(); } catch (e) { return false; }
    recPausedAt = Date.now();
    try { recorder.requestData(); } catch (e) {}
    var c = document.getElementById("composer"); if (c && c.classList) c.classList.add("rec-paused");
    return true;
  };
  JC.resumeVoiceRecord = function () {
    if (!recorder || recorder.state !== "paused" || !recorder.resume) return false;
    stopPreview();
    try { recorder.resume(); } catch (e) { return false; }
    recPausedMs += Date.now() - recPausedAt; recPausedAt = 0;
    var c = document.getElementById("composer"); if (c && c.classList) c.classList.remove("rec-paused");
    return true;
  };
  JC.toggleVoicePause = function () { if (JC.isRecPaused()) JC.resumeVoiceRecord(); else JC.pauseVoiceRecord(); };
  // Preview what is recorded so far (only while paused).
  JC.previewVoiceRecord = function () {
    if (!JC.isRecPaused()) return;
    if (recPreview) { stopPreview(); return; }
    var type = ((recorder && recorder.mimeType) || "audio/webm").split(";")[0];
    if (!recChunks.length) { JC.toast("Nothing recorded yet."); return; }
    try {
      recPreview = new Audio(URL.createObjectURL(new Blob(recChunks, { type: type })));
      var pb = $("btnRecPlay"); if (pb) pb.classList.add("playing");
      recPreview.onended = stopPreview;
      var pr = recPreview.play(); if (pr && pr.catch) pr.catch(function () { stopPreview(); JC.toast("Couldn't play the preview."); });
    } catch (e) { stopPreview(); }
  };
  JC.lockVoiceRecord = function () {
    var c = document.getElementById("composer");
    if (c && c.classList) { c.classList.remove("holding"); c.classList.remove("cancel-armed"); c.classList.add("locked"); }
  };
  JC.stopVoiceRecord = function (send) {
    if (recStarting && !recorder) { recAbort = true; }
    stopPreview();
    if (recTimer) { clearInterval(recTimer); recTimer = null; }
    if (recorder && recorder.state !== "inactive") {
      if (recorder.state === "paused") { recPausedMs += Date.now() - recPausedAt; recPausedAt = 0; }
      var ms = Math.max(0, Date.now() - recStartedAt - recPausedMs);
      recSeconds = Math.max(1, Math.min(JC.VOICE_MAX_SEC, Math.round(ms / 1000)));
      // Under 1 second is never sent (accidental tap / bounce).
      recorder._sendAfterStop = !!send && ms >= JC.VOICE_MIN_MS;
      recorder._tooShort = !!send && ms < JC.VOICE_MIN_MS;
      try { recorder.stop(); } catch (e) {}
    } else if (recorder) { recorder._sendAfterStop = false; }
    recorder = null;
    $("recBar").classList.remove("show");
    setComposerRec(false);
    if (recStream) { recStream.getTracks().forEach(function (t) { t.stop(); }); recStream = null; }
  };
  JC.VOICE_MIN_MS = 1000;
  JC.blobToDataUrl = function (blob, done) {
    var r = new FileReader();
    r.onload = function () { done(String(r.result || "")); };
    r.onerror = function () { done(""); };
    r.readAsDataURL(blob);
  };
  function finishVoiceRecord(rec) {
    rec = rec || {};
    var send = rec._sendAfterStop, walkie = !!rec._walkie;
    var type = (rec.mimeType || "audio/webm").split(";")[0];
    var blob = new Blob(recChunks, { type: type });
    recChunks = [];
    var dur = recSeconds;
    if (rec._tooShort) { JC.toast("Hold to record, release to send"); return; }
    if (!send || !blob.size) return;
    if (!JC.currentChatId) { JC.toast("Open a chat first."); return; }
    JC.showSending(walkie ? "Sending walkie-talkie…" : "Sending voice message…");
    JC.blobToDataUrl(blob, function (dataUrl) {
      if (!dataUrl || dataUrl.indexOf("data:") !== 0) { JC.showSending(""); JC.toast("Voice message not sent."); return; }
      // Firestore cannot store the codec suffix reliably — normalise.
      dataUrl = dataUrl.replace(/^data:[^,]*?;base64,/, "data:" + type + ";base64,");
      if (dataUrl.length > JC.MEDIA_MAX_CHARS) {
        JC.showSending("");
        JC.toast("Voice message is too long. Record a shorter one.");
        return;
      }
      var data = { type: "voice", mediaData: dataUrl, mediaMime: type, durationSec: dur };
      if (walkie) data.walkie = true;
      JC.sendCurrentMessage(data)
        .then(function () { JC.showSending(""); JC.toast(walkie ? "Walkie-talkie sent" : "Voice message sent"); })
        .catch(function () { JC.showSending(""); JC.toast("Message not sent."); });
    });
  }

  // ---------- mic button (WhatsApp-style) ----------
  // Press and hold = record; release = send; slide left = cancel;
  // slide up = lock (hands-free, with Pause / Delete / Send).
  // A quick tap only shows the hint — it never records or sends.
  JC.HOLD_MS = 220;          // press longer than this = hold-to-record
  JC.SLIDE_CANCEL_PX = 90;   // slide this far left while holding = cancel
  JC.SLIDE_LOCK_PX = 70;     // slide this far up while holding = lock
  JC.wireHoldToRecord = function (btn, opts) {
    opts = opts || {};
    if (!btn || btn._jcHoldWired) return;
    btn._jcHoldWired = true;
    var composer = document.getElementById("composer");
    var hint = document.getElementById("recHint");
    var holdTimer = null, holding = false, startX = 0, startY = 0, pid = null;
    function cls(add, c) { if (composer && composer.classList) composer.classList[add ? "add" : "remove"](c); }
    function resetHint() { if (hint && hint.style) hint.style.transform = ""; cls(false, "cancel-armed"); }
    function endHold() { holding = false; cls(false, "holding"); resetHint(); }
    if (typeof window === "undefined" || !window.PointerEvent) {
      btn.addEventListener("click", function () { if (!JC.isRecording()) { JC.startVoiceRecord(opts); setTimeout(JC.lockVoiceRecord, 50); } });
      return;
    }
    btn.addEventListener("pointerdown", function (e) {
      if (JC.isRecording() || JC.isRecStarting()) return;
      if (e.preventDefault) e.preventDefault();
      startX = e.clientX || 0; startY = e.clientY || 0; pid = e.pointerId;
      try { btn.setPointerCapture(e.pointerId); } catch (er) {}
      holdTimer = setTimeout(function () {
        holdTimer = null; holding = true;
        cls(true, "holding");
        JC.startVoiceRecord(opts);
      }, JC.HOLD_MS);
    });
    btn.addEventListener("pointermove", function (e) {
      if (!holding) return;
      var dx = Math.min(0, (e.clientX || 0) - startX);
      var dy = Math.min(0, (e.clientY || 0) - startY);
      if (opts.allowLock !== false && dy <= -JC.SLIDE_LOCK_PX && dx > -JC.SLIDE_CANCEL_PX / 2) {
        endHold();
        if (JC.isRecording()) JC.lockVoiceRecord();
        else if (JC.isRecStarting()) setTimeout(JC.lockVoiceRecord, 400);
        return;
      }
      if (hint && hint.style) hint.style.transform = "translateX(" + dx + "px)";
      cls(dx < -JC.SLIDE_CANCEL_PX / 2, "cancel-armed");
      if (dx <= -JC.SLIDE_CANCEL_PX) {
        endHold();
        JC.stopVoiceRecord(false);
        JC.toast(opts.walkie ? "Walkie-talkie cancelled" : "Voice message cancelled");
      }
    });
    function release() {
      if (holdTimer) {            // quick tap: hint only, never records
        clearTimeout(holdTimer); holdTimer = null;
        JC.toast(opts.walkie ? "Hold to talk, release to send" : "Hold to record, release to send");
        return;
      }
      if (!holding) return;
      endHold();
      if (JC.isRecStarting() && !JC.isRecording()) { JC.abortVoiceStart(); JC.toast(opts.walkie ? "Hold to talk, release to send" : "Hold to record, release to send"); return; }
      if (!JC.isRecording()) return;
      JC.stopVoiceRecord(true);   // under 1 s is discarded inside
    }
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", function () {
      // The system took the touch (scroll / gesture). Never send by
      // accident: keep the recording, locked, so Delete or Send is a choice.
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; return; }
      if (holding) { endHold(); if (JC.isRecording()) JC.lockVoiceRecord(); else JC.abortVoiceStart(); }
    });
    btn.addEventListener("contextmenu", function (e) { if (e.preventDefault) e.preventDefault(); });
  };
  JC.wireMicButton = function () {
    JC.wireHoldToRecord($("btnMic"), {});
    var pause = $("btnRecPause");
    if (pause && !pause._jcW) { pause._jcW = true; pause.addEventListener("click", function (e) { e.stopPropagation(); JC.toggleVoicePause(); }); }
    var play = $("btnRecPlay");
    if (play && !play._jcW) { play._jcW = true; play.addEventListener("click", function (e) { e.stopPropagation(); JC.previewVoiceRecord(); }); }
  };

  // ---------- new chat: find a user by Gmail ----------
  JC.searchUserByGmail = function (gmail) {
    if (!JC.db) return Promise.reject(new Error("firebase-not-configured"));
    return JC.db.collection("users").where("gmail", "==", gmail.toLowerCase()).limit(1).get()
      .then(function (snap) {
        if (snap.empty) return null;
        var doc = snap.docs[0];
        return { uid: doc.id, data: doc.data() };
      });
  };
  // ---------- new chat: find a user by exact @username ----------
  // Sirf POORA username — partial match ya naam se search NAHI hoti.
  // usernames/{username} claim doc se uid nikalo, phir profile parho.
  // Koi "Asif" likh kar logon ki list nahi nikal sakta.
  JC.searchUserByUsername = function (username) {
    if (!JC.db) return Promise.reject(new Error("firebase-not-configured"));
    var raw = String(username || "").trim().replace(/^@/, "");
    var v = null;
    if (JC.validateUsername) v = JC.validateUsername(raw);
    else v = /^[a-z0-9_]{3,20}$/.test(raw.toLowerCase()) ? { ok: true, username: raw.toLowerCase() } : { ok: false, error: "Invalid username." };
    if (!v.ok) return Promise.reject(new Error(v.error));
    return JC.db.collection("usernames").doc(v.username).get().then(function (snap) {
      if (!snap.exists) return null;
      var uid = (snap.data() || {}).uid;
      if (!uid) return null;
      return JC.db.collection("users").doc(uid).get().then(function (pSnap) {
        if (!pSnap.exists) return null;
        return { uid: uid, data: pSnap.data() };
      });
    });
  };

  // Search result dikhao — Gmail aur @username dono ke liye aik hi jagah.
  // Self-check (uid + Gmail) aur friendly "Ye aap khud hain" yahin hai.
  // NOTE: naam se search yahan kabhi nahi aati — sirf exact @username
  // ya exact Gmail (user ka hukm 2026-11-22).
  // v4.0: button ka label state par depend karta hai — chat maujood ho to
  // "Chat", warna "Send request" (request jati hai, seedha chat nahi banta);
  // pending request ho to "Request sent" (disabled) ya "View request".
  function renderSearchResult(found, box, label) {
    if (!found) {
      box.innerHTML = "<p style='margin-top:12px;'>No Jilan Chat user found for <b>" + esc(label) + "</b>.</p>";
      return;
    }
    // Khud se chat nahi — uid se bhi check, Gmail se bhi, taake koi
    // bhi rasta khud tak na pahunche. Friendly message, koi error nahi.
    if (found.uid === JC.currentUser.uid
      || (found.data.gmail && JC.currentUser.email
        && found.data.gmail.toLowerCase() === String(JC.currentUser.email).toLowerCase())) {
      box.innerHTML = "<p style='margin-top:12px;'>This is you. You can't chat with yourself.</p>";
      return;
    }
    // Maine is ko block kiya hai to request nahi — pehle unblock karna pare ga.
    if (JC.isBlocked && JC.isBlocked(found.uid)) {
      box.innerHTML = "<p style='margin-top:12px;'>You blocked this contact — unblock from Settings to send a request.</p>";
      return;
    }
    box.innerHTML = "<p style='margin-top:12px;color:#667781;'>Checking&hellip;</p>";
    var chatId = chatIdFor(JC.currentUser.uid, found.uid);
    Promise.all([
      JC.db.collection("chats").doc(chatId).get(),
      JC.db.collection("chatRequests").doc(chatId).get()
    ]).then(function (results) {
      var state = {
        chatExists: results[0].exists,
        request: results[1].exists ? results[1].data() : null,
        me: JC.currentUser.uid
      };
      var action = JC.decideChatAction
        ? JC.decideChatAction(state)
        : (state.chatExists ? "open" : "send");
      var labelMap = { "open": "Chat", "send": "Send request", "already-sent": "Request sent", "incoming": "View request", "resend": "Send request", "create": "Chat" };
      var btnLabel = labelMap[action] || "Send request";
      var disabled = action === "already-sent" ? " disabled" : "";
      box.innerHTML =
        '<div class="user-result"><div class="avatar">' + avatarHtml(found.data) + '</div>' +
        '<div class="info"><div class="name">' + esc(found.data.displayName || "Unknown") + '</div>' +
        '<div class="gmail">' + esc(found.data.username ? "@" + found.data.username : (found.data.gmail || "")) + '</div>' +
        '<div class="gmail" style="font-style:italic;">' + esc(JC.aboutOf(found.data)) + '</div></div>' +
        '<button class="btn btn-primary btn-small" id="btnStartChat"' + disabled + '>' + btnLabel + '</button></div>';
      if (action === "already-sent") return;
      $("btnStartChat").addEventListener("click", function () {
        if (action === "incoming") { JC.openRequests(); return; }
        JC.requestOrOpenChat(found.uid).then(function (res) {
          if (!res) return;
          if (res.action === "sent") JC.toast("Request sent");
          else if (res.action === "already-sent") JC.toast("Request already sent");
          else if (res.action === "incoming") JC.toast("You already have a request from this person — check Requests.");
        }).catch(function (e) {
          if (e && e.message === "cannot-chat-with-self") {
            JC.toast("This is you. You can't chat with yourself.");
          } else if (e && e.message === "you-blocked-them") {
            JC.toast("You blocked this contact. Unblock to send a request.");
          } else if (e && e.message === "request-already-sent") {
            JC.toast("Request already sent");
          } else if (e && e.message === "incoming-request-pending") {
            JC.openRequests();
          } else {
            // Neutral on purpose: kabhi block ka pata na chale.
            JC.toast("Couldn't send request.");
          }
        });
      });
    }).catch(function (e) {
      box.innerHTML = "<p style='color:#ea0038;margin-top:12px;'>Could not check: " + esc(e.message) + "</p>";
    });
  }

  // v4.0: Chat dabane se seedha chat NAHI banta — request jati hai.
  // (requestOrOpenChat requests.js me hai; chat tab banti hai jab dusra
  // banda Accept kare. Rules bhi yehi enforce karti hain.)
  JC.startChatWith = function (otherUid) {
    if (JC.requestOrOpenChat) return JC.requestOrOpenChat(otherUid);
    return Promise.reject(new Error("requests-not-loaded"));
  };

  // ---------- profile screen (v4.2: username read-only + About + photo) ----------
  // Username PERMANENT hai — kabhi edit nahi hota, sirf dikhta hai (+ Copy).
  // Gmail wale user ka username nahi hota — us ka Gmail dikhta hai.
  JC.loadProfileScreen = function () {
    var p = JC.userProfile;
    if (!p && JC.db && JC.currentUser) {
      // Profile abhi load nahi hui (v4.0 fallback case) — aik dafa parho.
      JC.db.collection("users").doc(JC.currentUser.uid).get().then(function (snap) {
        if (snap.exists) { JC.userProfile = snap.data(); JC.loadProfileScreen(); }
      }).catch(function () {});
      return;
    }
    if (!p) return;
    $("profileAvatar").innerHTML = avatarHtml(p, true);
    $("profileName").value = p.displayName || "";
    var uEl = $("profileUsername"), copyBtn = $("btnCopyUsername");
    if (p.username) {
      if (uEl) uEl.textContent = "@" + p.username;
      if (copyBtn) copyBtn.classList.remove("hidden");
    } else {
      if (uEl) uEl.textContent = "No username — this account uses Gmail.";
      if (copyBtn) copyBtn.classList.add("hidden");
    }
    $("profileGmail").textContent = p.gmail || (JC.currentUser && JC.currentUser.email) || "—";
    var aboutEl = $("profileAbout");
    if (aboutEl) aboutEl.value = (p.about || "").trim();
    var cnt = $("aboutCount");
    if (cnt) cnt.textContent = String((p.about || "").trim().length);
    // Status screen ka apna avatar bhi yahin se fresh rakho.
    var myAv = $("myStatusAvatar");
    if (myAv) myAv.innerHTML = p.photoURL ? '<img src="' + esc(p.photoURL) + '" alt="">' : esc((p.displayName || "?")[0] || "?");
  };

  // Replaces a dead media element (Storage file deleted after 3 days)
  // with a plain note. Chat TEXT is never deleted — only the media file.
  JC.mediaGone = function (el) {
    if (!el || !el.parentNode) return;
    var note = document.createElement("div");
    note.style.cssText = "color:#667781;font-style:italic;font-size:13px;padding:6px 2px;";
    note.textContent = "Media deleted";
    el.parentNode.replaceChild(note, el);
  };

  // ---------- shared bubble rendering (1-to-1 + groups) — v4.4 ----------
  // Photo/voice can come from mediaData (v4.4, base64 inside the message)
  // or mediaUrl (older Storage-era messages, normally none exist).
  function attr(s) { return esc(s).replace(/"/g, "&quot;"); }
  JC.mediaSrc = function (m) {
    var d = m && m.mediaData;
    if (typeof d === "string" && /^data:(image|audio)\//.test(d)) return d;
    return (m && m.mediaUrl) || "";
  };
  function fmtDur(sec) { sec = Math.max(0, Math.round(sec || 0)); return Math.floor(sec / 60) + ":" + (sec % 60 < 10 ? "0" : "") + (sec % 60); }
  JC.fmtDur = fmtDur;
  JC.mediaBodyHtml = function (m) {
    var src = JC.mediaSrc(m);
    var cap = m.text ? "<div>" + esc(m.text) + "</div>" : "";
    if (m.location && JC.locationHtml) return JC.locationHtml(m);
    if (m.type === "text") return esc(m.text || "");
    if (m.type === "image") return src ? '<img class="bubble-img" src="' + attr(src) + '" alt="Photo">' + cap : '<div class="media-gone">Photo not available</div>' + cap;
    if (m.type === "voice") {
      return '<div class="voice-bubble"><button type="button" class="vb-play" aria-label="Play" data-state="play"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button>' +
        '<div class="vb-track"><div class="vb-fill"></div></div>' +
        '<span class="vb-time">' + fmtDur(m.durationSec) + '</span>' +
        '<audio class="vb-audio" preload="metadata" src="' + attr(src) + '"></audio></div>';
    }
    if (m.type === "video" && m.video && JC.videoBubbleHtml) return JC.videoBubbleHtml(m) + cap;
    if (m.type === "video") return '<video class="bubble-video" src="' + attr(src) + '" controls playsinline></video>' + cap;
    if (m.type === "file") return '<div class="file-chip"><span class="file-icon"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg></span><a href="' + attr(src) + '" target="_blank" rel="noopener">' + esc(m.mediaName || "File") + "</a></div>";
    return esc(m.text || "");
  };
  JC.ICON_PLAY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  JC.ICON_PAUSE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
  var playingAudio = null;
  // WhatsApp-style photo bubble: thin frame, time over the photo (v4.8).
  JC.tagPhotoBubble = function (div) {
    var img = div.querySelector(":scope > img.bubble-img");
    div.classList.toggle("photo-msg", !!img);
    var cap = img && img.nextElementSibling;
    div.classList.toggle("has-cap", !!(cap && !cap.classList.contains("meta")));
  };
  JC.wireMediaBubble = function (div, m, msgId, isGroup) {
    var src = JC.mediaSrc(m);
    var vbub = div.querySelector(".vbub");
    if (vbub && JC.wireVideoBubble) JC.wireVideoBubble(vbub, m, msgId, isGroup);
    var img = div.querySelector("img.bubble-img");
    if (img) {
      img.addEventListener("click", function () { JC.openViewer("image", src); });
      img.addEventListener("error", function () { JC.mediaGone(img); });
    }
    var vid = div.querySelector("video.bubble-video");
    if (vid) {
      vid.addEventListener("click", function () { JC.openViewer("video", src); });
      vid.addEventListener("error", function () { JC.mediaGone(vid); });
    }
    var vb = div.querySelector(".voice-bubble");
    if (vb) {
      var audio = vb.querySelector("audio");
      var btn = vb.querySelector(".vb-play");
      var fill = vb.querySelector(".vb-fill");
      var time = vb.querySelector(".vb-time");
      var total = m.durationSec || 0;
      var setIcon = function (playing) { btn.innerHTML = playing ? JC.ICON_PAUSE : JC.ICON_PLAY; btn.setAttribute("aria-label", playing ? "Pause" : "Play"); btn.setAttribute("data-state", playing ? "pause" : "play"); };
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (!audio.paused) { audio.pause(); return; }
        if (playingAudio && playingAudio !== audio) { try { playingAudio.pause(); } catch (er) {} }
        playingAudio = audio;
        var p = audio.play();
        if (p && p.catch) p.catch(function () { JC.toast("Couldn't play voice message."); setIcon(false); });
      });
      audio.addEventListener("play", function () { setIcon(true); });
      audio.addEventListener("pause", function () { setIcon(false); });
      audio.addEventListener("ended", function () { setIcon(false); fill.style.width = "0%"; time.textContent = fmtDur(total); });
      audio.addEventListener("timeupdate", function () {
        var d = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : total;
        if (d > 0) fill.style.width = Math.min(100, (audio.currentTime / d) * 100) + "%";
        time.textContent = fmtDur(audio.currentTime);
      });
      audio.addEventListener("error", function () { JC.mediaGone(vb); });
    }
  };

  // ---------- media viewer ----------
  JC.openViewer = function (kind, url) {
    var v = $("viewer");
    var img = $("viewerImg"), vid = $("viewerVideo");
    if (kind === "image") {
      img.src = url; img.classList.remove("hidden"); vid.classList.add("hidden"); vid.pause();
    } else {
      vid.src = url; vid.classList.remove("hidden"); img.classList.add("hidden");
    }
    v.classList.add("show");
  };

  // ---------- composer: mic button vs send button ----------
  function updateComposer() {
    var hasText = ($("msgInput").value || "").trim().length > 0;
    $("btnSend").classList.toggle("hidden", !hasText);
    $("btnMic").classList.toggle("hidden", hasText);
  }

  // ---------- wire UI ----------
  document.addEventListener("DOMContentLoaded", function () {
    // ---------- bottom tabs: Chats / Calls / Updates ----------
    document.querySelectorAll("#tabBar .tab-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        var tab = b.getAttribute("data-tab");
        if (tab === "chats") showScreen("screen-list");
        else if (tab === "calls") { if (JC.loadCallHistory) JC.loadCallHistory(); showScreen("screen-calls"); }
        else if (tab === "updates") { showScreen("screen-status"); if (JC.loadStatusLists) JC.loadStatusLists(); }
      });
    });
    var btnCallsBack = $("btnCallsBack");
    if (btnCallsBack) btnCallsBack.addEventListener("click", function () { JC.goBack(); });

    // ---------- chat list search (LOCAL filter only) ----------
    // Ye sirf apni pehle se khuli chats ko filter karta hai — server par
    // naam se search kabhi nahi hoti (user ka hukm 2026-11-22).
    var chatSearchInput = $("chatSearchInput");
    if (chatSearchInput) {
      chatSearchInput.addEventListener("input", function () {
        var q = (chatSearchInput.value || "").trim().toLowerCase();
        document.querySelectorAll("#chatList .chat-row").forEach(function (row) {
          var name = (row.querySelector(".name") || {}).textContent || "";
          var handle = (row.querySelector(".handle") || {}).textContent || "";
          row.style.display = (!q || (name + " " + handle).toLowerCase().indexOf(q) >= 0) ? "" : "none";
        });
      });
    }

    // ---------- emoji panel ----------
    var EMOJIS = ["😀","😂","😊","😍","😘","😎","🤔","😢","😭","😡","👍","👎","🙏","👏","🎉","❤️","🔥","⭐","✅","❌","💐","🌹","🤲","🕌"];
    var emojiPanel = $("emojiPanel");
    if (emojiPanel) {
      emojiPanel.innerHTML = EMOJIS.map(function (e) { return "<span>" + e + "</span>"; }).join("");
      emojiPanel.addEventListener("click", function (ev) {
        var t = ev.target;
        if (t && t.tagName === "SPAN") {
          var input = $("msgInput");
          input.value = (input.value || "") + t.textContent;
          input.focus();
          updateComposer();
        }
      });
    }
    var btnEmoji = $("btnEmoji");
    if (btnEmoji) btnEmoji.addEventListener("click", function () {
      // v4.10: full picker (emoji.js); the small list is only a fallback.
      if (JC.toggleEmojiPicker) { JC.toggleEmojiPicker(); return; }
      if (emojiPanel) emojiPanel.classList.toggle("hidden");
    });

    $("btnProfile").addEventListener("click", function () { JC.loadProfileScreen(); showScreen("screen-profile", { push: true }); });
    $("btnProfileBack").addEventListener("click", function () { JC.goBack(); });
    $("btnNewChat").addEventListener("click", function () { showScreen("screen-newchat", { push: true }); });
    $("btnNewChatBack").addEventListener("click", function () { JC.goBack(); });
    $("btnBack").addEventListener("click", function () { JC.goBack(); });
    $("msgInput").addEventListener("input", updateComposer);
    $("msgInput").addEventListener("keydown", function (e) { if (e.key === "Enter") sendText(); });
    $("btnSend").addEventListener("click", sendText);
    // v4.10: tapping Send must not take focus from the input (that closed
    // the keyboard). preventDefault on press keeps focus where it is.
    ["mousedown", "pointerdown", "touchstart"].forEach(function (ev) {
      $("btnSend").addEventListener(ev, function (e) { if (e.cancelable) e.preventDefault(); }, ev === "touchstart" ? { passive: false } : false);
    });
    $("btnSend").addEventListener("touchend", function (e) {
      // touchstart was cancelled, so no click follows on some WebViews:
      // send here and swallow the synthetic click.
      if (e.cancelable) e.preventDefault();
      sendText();
    }, { passive: false });
    JC.fitAppHeight();
    JC.wireMicButton();
    $("btnRecCancel").addEventListener("click", function (e) { e.stopPropagation(); JC.stopVoiceRecord(false); JC.toast("Voice message cancelled"); });
    var btnRecSend = $("btnRecSend");
    if (btnRecSend) btnRecSend.addEventListener("click", function (e) { e.stopPropagation(); JC.stopVoiceRecord(true); });
    // v4.8: attach opens a small sheet (Photo / Location) when features.js is loaded.
    $("btnAttach").addEventListener("click", function () {
      if (JC.openAttachSheet) JC.openAttachSheet(); else $("fileInput").click();
    });
    $("fileInput").addEventListener("change", function () {
      // v4.18: several photos/videos picked at once are all sent, in order.
      var list = Array.prototype.slice.call($("fileInput").files || []);
      $("fileInput").value = "";
      if (!list.length) return;
      if (list.length === 1 || !JC.sendFilesInOrder) { JC.sendFile(list[0]); return; }
      JC.sendFilesInOrder(list);
    });
    $("btnCamera").addEventListener("click", function () {
      if (window.JC && JC.openCamera) JC.openCamera();
    });
    $("viewerClose").addEventListener("click", function () {
      $("viewer").classList.remove("show");
      $("viewerVideo").pause();
      $("viewerVideo").removeAttribute("src");
      $("viewerImg").removeAttribute("src");
    });
    $("btnSearch").addEventListener("click", function () {
      var gmail = ($("searchInput").value || "").trim().toLowerCase();
      var box = $("searchResult");
      if (!gmail || gmail.indexOf("@") < 0) { box.innerHTML = "<p style='color:#ea0038;margin-top:12px;'>Type a valid Gmail address.</p>"; return; }
      box.innerHTML = "<p style='margin-top:12px;color:#667781;'>Searching&hellip;</p>";
      JC.searchUserByGmail(gmail).then(function (found) {
        renderSearchResult(found, box, gmail);
      }).catch(function (e) {
        box.innerHTML = "<p style='color:#ea0038;margin-top:12px;'>Search failed: " + esc(e.message) + "</p>";
      });
    });
    // Exact @username search — poora username likhna pare ga; naam se
    // search nahi hoti (user ka hukm 2026-11-22).
    var btnSearchUsername = $("btnSearchUsername");
    if (btnSearchUsername) {
      btnSearchUsername.addEventListener("click", function () {
        var u = ($("searchUsernameInput").value || "").trim();
        var box = $("searchResult");
        if (!u) { box.innerHTML = "<p style='color:#ea0038;margin-top:12px;'>Type a username first.</p>"; return; }
        box.innerHTML = "<p style='margin-top:12px;color:#667781;'>Searching&hellip;</p>";
        JC.searchUserByUsername(u).then(function (found) {
          renderSearchResult(found, box, u.charAt(0) === "@" ? u : "@" + u);
        }).catch(function (e) {
          box.innerHTML = "<p style='color:#ea0038;margin-top:12px;'>Search failed: " + esc(e.message) + "</p>";
        });
      });
    }
    $("btnSaveName").addEventListener("click", function () {
      JC.saveDisplayName($("profileName").value).catch(function (e) { JC.toast(e.message || "Save failed"); });
    });
    // ---------- profile v4.2: About + photo + username copy ----------
    var aboutEl = $("profileAbout");
    if (aboutEl) aboutEl.addEventListener("input", function () {
      var cnt = $("aboutCount");
      if (cnt) cnt.textContent = String((aboutEl.value || "").length);
    });
    $("btnSaveAbout").addEventListener("click", function () {
      JC.saveAbout($("profileAbout").value).catch(function (e) { JC.toast(e.message || "Save failed"); });
    });
    var photoInput = $("profilePhotoInput");
    $("btnChangePhoto").addEventListener("click", function () { if (photoInput) photoInput.click(); });
    // v4.9: tapping the photo opens a bottom sheet (profile.js).
    if (photoInput) photoInput.addEventListener("change", function () {
      var f = photoInput.files && photoInput.files[0];
      if (f) JC.saveProfilePhoto(f).catch(function (e) { JC.toast(e.message || "Photo update failed"); });
      photoInput.value = "";
    });
    $("btnRemovePhoto").addEventListener("click", function () {
      JC.removeProfilePhoto().catch(function (e) { JC.toast(e.message || "Remove failed"); });
    });
    $("btnCopyUsername").addEventListener("click", function () {
      var u = JC.userProfile && JC.userProfile.username ? "@" + JC.userProfile.username : "";
      if (!u) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(u).then(function () { JC.toast("Username copied"); })
          .catch(function () { JC.toast(u); });
      } else JC.toast(u);
    });
    // NO logout button in this app (v4.0, user ka sakht hukm): logout
    // ka koi rasta nahi — is liye is button ka listener yahan maujood
    // hi nahi hai.
    updateComposer();

    // Offline banner (v4.0): net na ho to batado — message likhe ja
    // sakte hain, net aate hi khud chale jayenge (Firestore queue).
    function updateOfflineBar() {
      var off = !navigator.onLine;
      document.querySelectorAll(".offline-bar").forEach(function (b) {
        b.classList.toggle("hidden", !off);
      });
    }
    window.addEventListener("online", updateOfflineBar);
    window.addEventListener("offline", updateOfflineBar);
    updateOfflineBar();
  });
})();
