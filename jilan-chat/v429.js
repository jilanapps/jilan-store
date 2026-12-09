// Jilan Chat 4.29 — Cloudinary videos are deleted for real.
//  - Sender taps "Delete for everyone" -> the video file is removed from the server
//    (a forwarded copy in another chat keeps its own file reference).
//  - Status video: removed from the server at 24 h, or when the owner deletes it.
//  - Disappearing messages (only if the user turned them on): removed when the timer ends.
//  - Copies someone saved to their own gallery stay on their phone.
// Worker: jilan-media.jilanapps.workers.dev (free Cloudflare). It checks the Firebase
// login and the Firestore message itself, so nobody can delete someone else's video.
(function () {
  var JC = window.JC = window.JC || {};
  JC.CLD_DELETE = true;
  JC.MEDIA_WORKER = "https://jilan-media.jilanapps.workers.dev";
  var QK = "jc_cld_reg_q";
  function token() {
    try { var u = JC.auth && JC.auth.currentUser; return u ? u.getIdToken() : Promise.reject(new Error("no user")); }
    catch (e) { return Promise.reject(e); }
  }
  function post(route, body, ms) {
    return token().then(function (t) {
      var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
      var tm = ctl ? setTimeout(function () { ctl.abort(); }, ms || 8000) : 0;
      return fetch(JC.MEDIA_WORKER + route, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + t },
        body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { clearTimeout(tm); return r.json().catch(function () { return { ok: false }; }); },
              function (e) { clearTimeout(tm); throw e; });
    });
  }
  function loadQ() { try { return JSON.parse(localStorage.getItem(QK) || "[]") || []; } catch (e) { return []; } }
  function saveQ(q) { try { localStorage.setItem(QK, JSON.stringify(q.slice(-50))); } catch (e) {} }
  // register: tells the cleaner which message/status owns this video (retried on next open if offline)
  JC.cldReg = function (body) {
    if (!JC.CLD_DELETE || !body || !body.id) return Promise.resolve();
    return post("/reg", body).then(function (j) {
      if (!j || !j.ok) throw new Error("reg");
      return j;
    }).catch(function () {
      var q = loadQ(); body.t = body.t || Date.now();
      if (Date.now() - body.t < 3 * 86400e3 && !q.some(function (x) { return x.id === body.id && x.chat === body.chat && x.path === body.path; })) q.push(body);
      saveQ(q);
    });
  };
  function flushQ() {
    var q = loadQ(); if (!q.length) return;
    saveQ([]);
    q.forEach(function (b) { JC.cldReg(b); });
  }
  // delete: must run BEFORE the Firestore doc loses its video id
  JC.cldDel = function (path) {
    if (!JC.CLD_DELETE || !path) return Promise.resolve();
    return post("/del", { path: path }, 6000).catch(function () { return null; });
  };
  function wrap() {
    if (JC.deleteForAll && !JC.deleteForAll._v429) {
      var dfa = JC.deleteForAll;
      JC.deleteForAll = function (msgId) {
        var self = this, args = arguments;
        var path = JC.currentChatId ? (JC.currentChatIsGroup ? "groups/" : "chats/") + JC.currentChatId + "/messages/" + msgId : "";
        var d = JC.getMsgData ? JC.getMsgData(msgId) : null;
        var go = function () { return dfa.apply(self, args); };
        var isVid = d && d.m && JC.isCldVideoMsg && JC.isCldVideoMsg(d.m) && JC.currentUser && d.m.senderId === JC.currentUser.uid;
        if (!path || !isVid) return go();
        if (d.isGroup !== undefined) path = (d.isGroup ? "groups/" : "chats/") + JC.currentChatId + "/messages/" + msgId;
        return JC.cldDel(path).then(go, go);
      };
      JC.deleteForAll._v429 = true;
    }
    if (JC.deleteMyStatus && !JC.deleteMyStatus._v429) {
      var dms = JC.deleteMyStatus;
      JC.deleteMyStatus = function (statusId) {
        var self = this, args = arguments;
        var go = function () { return dms.apply(self, args); };
        if (!JC.currentUser || !statusId) return go();
        return JC.cldDel("statuses/" + JC.currentUser.uid + "/items/" + statusId).then(go, go);
      };
      JC.deleteMyStatus._v429 = true;
    }
  }
  var tries = 0;
  (function tick() { wrap(); if (++tries < 40) setTimeout(tick, 500); })();
  var flushed = false;
  (function waitUser() {
    if (JC.auth && JC.auth.currentUser) { if (!flushed) { flushed = true; setTimeout(flushQ, 4000); } return; }
    setTimeout(waitUser, 2000);
  })();
  window.addEventListener("online", function () { if (JC.auth && JC.auth.currentUser) flushQ(); });
})();
