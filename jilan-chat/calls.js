// Jilan Chat v3.0 — calls.js
// Voice calls FIRST, video calls SECOND. Both use WebRTC with Firestore
// signalling, exactly the calls/{callId} model in DATA-MODEL.md:
//   calls/{callId}: callerUid, calleeUid, kind ("voice" | "video"),
//                   status (ringing | accepted | declined | ended | missed),
//                   offer, answer, createdAt, endedAt
//   calls/{callId}/callerCandidates + calleeCandidates: ICE candidates.
// v4.23: free STUN + Metered TURN relay (fallback only when direct fails).
//
// HONEST LIMITS (do not remove this comment):
// 1. STUN-only calls fail on symmetric / carrier-grade NAT, which is common
//    on Pakistani mobile data. A share of calls will never connect until a
//    TURN server is added. There is NO free trustworthy public TURN server
//    (Google offers STUN only; public free TURN relays would route private
//    call media through an unknown third party — not acceptable for a
//    private chat app; a self-hosted TURN needs a server, which we do not
//    have). The UI reports "Call failed to connect" when ICE fails and
//    "No media" if the call connects but no audio/video arrives — it never
//    pretends a silent call is live.
// 2. No FCM in the shell yet, so an incoming call only rings while the
//    callee has the app OPEN in the foreground. If the app is closed or
//    killed, the callee gets nothing and the call is marked "missed".
// 3. No native call behaviour from JS: no earpiece/speakerphone switch
//    (the Speaker button tries the shell bridge first, then setSinkId,
//    and says so if it cannot), no audio focus, no incoming-call screen
//    while the phone is locked. The shell (vc4) sets AudioManager
//    MODE_IN_COMMUNICATION via Android.callAudioStart — until then the
//    remote audio may route to the earpiece quietly on some handsets.
// 4. WebView mic/camera capture is reported to fail on some Infinix
//    handsets ("Could not start audio source") even with permission.
//    Calls MUST be phone-tested on Dr Asif's actual phone before anyone
//    is told they work. This code has NOT been tested with a real peer.

(function () {
  var JC = window.JC = window.JC || {};

  var STUN_URL = "stun:stun.l.google.com:19302";
  // v4.22: several free STUN servers (one blocked network should not stop discovery).
  var ICE_SERVERS = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] }, { urls: "stun:stun.cloudflare.com:3478" }];
  JC.ICE_EXTRA = JC.ICE_EXTRA || []; // TURN servers can be added here later
  // v4.23: TURN relay (free Metered plan). Used ONLY when a direct path
  // fails (iceTransportPolicy "all"). Fetched at call start, 3 s timeout,
  // cached 12 h; if the fetch fails the call still runs on STUN only.
  var TURN_URL = "https://jilanchat.metered.live/api/v1/turn/credentials?apiKey=f66e195d84afb58794703a1ecb4b2c207d68";
  var TURN_KEY = "jc_turn_v1";
  var turnLoading = null;
  JC.turnInfo = { loaded: false, relay: false };
  function turnFromCache() {
    try {
      var c = JSON.parse(localStorage.getItem(TURN_KEY) || "null");
      if (c && c.at && (Date.now() - c.at) < 12 * 3600 * 1000 && c.list && c.list.length) return c.list;
    } catch (e) {}
    return null;
  }
  function useTurn(list) {
    JC.ICE_EXTRA = (list || []).filter(function (x) { return x && x.urls; });
    JC.turnInfo.loaded = JC.ICE_EXTRA.length > 0;
  }
  function loadTurn() {
    var cached = turnFromCache();
    if (cached) { useTurn(cached); return Promise.resolve(); }
    if (turnLoading) return turnLoading;
    var p = new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(); } }, 3000);
      try {
        fetch(TURN_URL, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (list) {
          if (Array.isArray(list) && list.length) {
            useTurn(list);
            try { localStorage.setItem(TURN_KEY, JSON.stringify({ at: Date.now(), list: list })); } catch (e) {}
          }
        }).catch(function () {}).then(function () { if (!done) { done = true; clearTimeout(t); resolve(); } });
      } catch (e) { done = true; clearTimeout(t); resolve(); }
    });
    turnLoading = p.then(function () { turnLoading = null; });
    return turnLoading;
  }
  JC.loadTurn = loadTurn;
  try { var c0 = turnFromCache(); if (c0) useTurn(c0); } catch (e) {}
  // Media + TURN in parallel; never lets a TURN problem block the call.
  function mediaAndTurn(kind) {
    return Promise.all([getLocalMedia(kind), loadTurn().catch(function () {})]).then(function (r) { return r[0]; });
  }
  // When the call runs through the relay, keep video small (free plan is
  // only 500 MB a month). Voice is left as it is (~30-40 kbps).
  function checkRelay(conn) {
    if (!conn || !conn.getStats) return;
    conn.getStats().then(function (stats) {
      var pairId = null, pairs = {}, cands = {};
      stats.forEach(function (r) {
        if (r.type === "transport" && r.selectedCandidatePairId) pairId = r.selectedCandidatePairId;
        if (r.type === "candidate-pair") pairs[r.id] = r;
        if (r.type === "local-candidate" || r.type === "remote-candidate") cands[r.id] = r;
      });
      var pair = pairId ? pairs[pairId] : null;
      if (!pair) { for (var k in pairs) { if (pairs[k].selected || (pairs[k].nominated && pairs[k].state === "succeeded")) { pair = pairs[k]; break; } } }
      if (!pair) return;
      var lc = cands[pair.localCandidateId] || {}, rc = cands[pair.remoteCandidateId] || {};
      var relay = lc.candidateType === "relay" || rc.candidateType === "relay";
      JC.turnInfo.relay = relay;
      try { var st = $("callRelayTag"); if (st) st.classList.toggle("hidden", !relay); } catch (e) {}
      if (!relay || callKind !== "video") return;
      conn.getSenders().forEach(function (snd) {
        if (!snd.track || snd.track.kind !== "video" || !snd.getParameters) return;
        try {
          var prm = snd.getParameters();
          if (!prm.encodings || !prm.encodings.length) prm.encodings = [{}];
          prm.encodings[0].maxBitrate = 300000;
          prm.encodings[0].scaleResolutionDownBy = 2;
          snd.setParameters(prm).catch(function () {});
        } catch (e) {}
      });
    }).catch(function () {});
  }
  // v4.22: ICE candidates that arrive before the remote description is set
  // were silently dropped (addIceCandidate fails) — the main reason a call
  // could stay "Connecting…" on one side. Buffer them and apply later.
  var candBuf = [];
  function addCand(data) {
    if (!pc) return;
    if (!pc.remoteDescription || !pc.remoteDescription.type) { candBuf.push(data); return; }
    pc.addIceCandidate(new RTCIceCandidate(data)).catch(function () {});
  }
  function flushCands() {
    if (!pc || !pc.remoteDescription) return;
    var b = candBuf; candBuf = [];
    b.forEach(function (d) { pc.addIceCandidate(new RTCIceCandidate(d)).catch(function () {}); });
  }
  var answerPoll = null, applyingAnswer = false, seenCand = {};
  var startSeq = 0, startStage = 0, startGuard = null;
  // v4.24 mid-call video (voice -> video, WhatsApp-style).
  var renegUnsub = null, renegBusy = false, renegAgain = false, renegN = 0, lastRemoteN = 0, renegTimer = null;
  var pc = null;               // RTCPeerConnection for the live call
  var localStream = null;
  var callDocRef = null;
  var callId = null;
  var callKind = "voice";      // "voice" | "video"
  var callRole = null;         // "caller" | "callee"
  var callOtherUid = null;
  var callTimer = null;
  var callSeconds = 0;
  var callState = "idle";      // idle | ringing | connecting | active | ended
  var incomingUnsub = null;
  var callUnsub = null;
  var answerUnsub = null;
  var candUnsub = null;
  var facingMode = "user";
  var muted = false;
  var videoOff = false;
  var remoteStream = null;     // persistent remote MediaStream built from ontrack tracks
  var gotRemoteTrack = false;  // at least one remote track actually arrived
  var mediaWatchdog = null;    // 15s: warn if no media yet
  var mediaWatchdog2 = null;   // 30s: end if still no media
  var connectedAtWritten = false; // v4.7 call log
  var finalStatus = null; // v4.7: keep "missed"/"declined" instead of overwriting with "ended"
  var iceDisconnectTimer = null; // grace period on transient ICE "disconnected"
  var iceConnected = false;    // ICE pair actually up (timer must not lie)
  var speakerOn = false;       // shell speakerphone state (video calls default on)

  function $(id) { return document.getElementById(id); }
  function remoteVideo() { return $("remoteVideo"); }
  function localVideo() { return $("localVideo"); }
  function remoteAudio() { return $("remoteAudio"); }

  function setCallState(text) {
    $("callState").textContent = text;
    // v4.19: classes for the WhatsApp-style call screen (busy pill, ring stops once connected)
    var sc = $("screen-call");
    if (sc && sc.classList) { sc.classList.toggle("call-busy", /^Busy/.test(text)); sc.classList.toggle("call-connected", /^\d+:\d\d/.test(text)); }
  }
  // v4.6: no screenshot / screen recording while a call is on screen
  // (FLAG_SECURE via the shell, vc7+). Guarded: older shells lack it.
  function setSecure(on) {
    try { if (window.Android && Android.setSecure) Android.setSecure(!!on); } catch (e) {}
  }
  JC._setCallSecure = setSecure;
  // v4.16: WhatsApp-style screen off at the ear during AUDIO calls
  // (proximity wake lock, vc13+/Play vc14+ shell). Guarded: older shells
  // and the web/iPhone route simply skip it. Never on for video calls or
  // while the speaker is on.
  var proximityOn = false;
  function setProximity(on) {
    on = !!on;
    try {
      if (!(window.Android && Android.setProximityLock)) return false;
      if (on === proximityOn) return true;
      var ok = Android.setProximityLock(on);
      proximityOn = on && ok !== false;
      return ok !== false;
    } catch (e) { proximityOn = false; return false; }
  }
  function updateProximity() {
    // v4.18: also while MY outgoing voice call is ringing ("Calling…"), like WhatsApp.
    var live = callState === "active" || (callState === "ringing" && callRole === "caller");
    setProximity(live && callKind === "voice" && !speakerOn);
  }
  JC._setProximity = setProximity;
  JC._updateProximity = updateProximity;
  function showCallScreen() { setSecure(true); JC.showScreen("screen-call"); }

  // ---------- incoming-call listener (only rings while the app is open) ----------
  JC.startIncomingCallListener = function () {
    if (!JC.db || !JC.currentUser || incomingUnsub) return;
    incomingUnsub = JC.db.collection("calls")
      .where("calleeUid", "==", JC.currentUser.uid)
      .where("status", "==", "ringing")
      .onSnapshot(function (snap) {
        snap.docChanges().forEach(function (ch) {
          if (ch.type !== "added") return;
          var data = ch.doc.data();
          // v4.18: already in a call -> tell the caller "Busy" (WhatsApp-style).
          if (callState !== "idle") {
            if (ch.doc.id !== callId) { try { ch.doc.ref.update({ status: "busy", busyAt: firebase.firestore.FieldValue.serverTimestamp() }).catch(function () {}); } catch (e) {} }
            return;
          }
          // Blocked callers never ring: ignore their call silently.
          if (JC.isBlocked && JC.isBlocked(data.callerUid)) return;
          showIncoming(ch.doc.id, data);
          // v4.18: ack -> caller screen changes "Calling…" to "Ringing…".
          try { ch.doc.ref.update({ ringAck: firebase.firestore.FieldValue.serverTimestamp() }).catch(function () {}); } catch (e) {}
        });
      }, function () { /* listener errors are non-fatal; calls just will not ring */ });
  };

  // Caller name + avatar letter. "Incoming call" is a STATE, never a
  // name — the old code showed it as the name when the profile was not
  // cached, so the screen kept saying "Incoming call" even after the
  // call was answered and the timer ran. Avatar is the first letter of
  // the name (photo is a separate feature); "?" only if no name at all.
  function setCallPeer(p) {
    var name = (p && p.displayName) || "Unknown caller";
    $("callName").textContent = name;
    $("callAvatar").textContent = ((name[0] || "?").toUpperCase());
  }

  function showIncoming(id, data) {
    callId = id;
    callDocRef = JC.db.collection("calls").doc(id);
    callKind = data.kind || "voice";
    callRole = "callee";
    callOtherUid = data.callerUid;
    callState = "ringing";
    var p = (window.JC && JC.getCachedProfile) ? JC.getCachedProfile(callOtherUid) : null;
    setCallPeer(p);
    if (!p && JC.db) {
      // Profile not cached: fetch it so the real name shows.
      JC.db.collection("users").doc(callOtherUid).get().then(function (snap) {
        if (snap && snap.exists && callState === "ringing") setCallPeer(snap.data());
      }).catch(function () {});
    }
    setCallState(callKind === "video" ? "Incoming video call…" : "Incoming voice call…");
    $("callButtonsIncoming").classList.remove("hidden");
    $("callButtonsActive").classList.add("hidden");
    $("btnVideoOff").classList.toggle("hidden", callKind !== "video");
    $("btnCamFlipCall").classList.toggle("hidden", callKind !== "video");
    if ($("btnFlashCall")) $("btnFlashCall").classList.toggle("hidden", callKind !== "video");
    localVideo().classList.toggle("hidden", callKind !== "video");
    setVideoMode(callKind === "video");
    showCallScreen();
    startRinging();
    // If the callee never answers, the caller-side timeout marks it missed.
  }

  // ---------- call history (Calls tab) ----------
  // Do queries: calls I made + calls I received. Each query has ONE
  // equality filter only (no orderBy) so no composite index is needed;
  // sorting happens here in the app. Rules allow read only for the
  // caller/callee, so each query only returns my own calls. Tap a row
  // to open that chat and call again (voice).
  JC.loadCallHistory = function () {
    var list = $("callList");
    var empty = $("callsEmpty");
    if (!JC.db || !JC.currentUser || !list) return;
    var me = JC.currentUser.uid;
    list.innerHTML = "<p style='padding:16px;color:#667781;'>Loading&hellip;</p>";
    if (empty) empty.classList.add("hidden");
    var qOut = JC.db.collection("calls").where("callerUid", "==", me).limit(20).get();
    var qIn = JC.db.collection("calls").where("calleeUid", "==", me).limit(20).get();
    Promise.all([qOut, qIn]).then(function (results) {
      var seen = {};
      var rows = [];
      results.forEach(function (snap) {
        snap.forEach(function (doc) {
          if (seen[doc.id]) return;
          seen[doc.id] = true;
          rows.push({ id: doc.id, data: doc.data() });
        });
      });
      rows.sort(function (a, b) {
        var ta = a.data.createdAt && a.data.createdAt.toMillis ? a.data.createdAt.toMillis() : 0;
        var tb = b.data.createdAt && b.data.createdAt.toMillis ? b.data.createdAt.toMillis() : 0;
        return tb - ta;
      });
      list.innerHTML = "";
      if (!rows.length) { if (empty) empty.classList.remove("hidden"); return; }
      rows.slice(0, 30).forEach(function (row) {
        var d = row.data;
        var otherUid = d.callerUid === me ? d.calleeUid : d.callerUid;
        var outgoing = d.callerUid === me;
        var missed = d.status === "missed" && !outgoing;
        var div = document.createElement("div");
        div.className = "chat-row call-row";
        div.innerHTML =
          '<div class="avatar">?</div>' +
          '<div class="info"><div class="top"><span class="name">...</span><span class="time"></span></div>' +
          '<div class="detail' + (missed ? " missed" : "") + '">' + (missed ? "Missed " : (outgoing ? "Outgoing " : "Incoming ")) + (d.kind === "video" ? "video call" : "voice call") + '</div></div>';
        list.appendChild(div);
        JC.db.collection("users").doc(otherUid).get().then(function (pSnap) {
          var p = pSnap.exists ? pSnap.data() : { displayName: "Unknown" };
          div.querySelector(".name").textContent = p.displayName || "Unknown";
          var av = div.querySelector(".avatar");
          av.textContent = ((p.displayName || "?")[0] || "?").toUpperCase();
          var t = d.createdAt && d.createdAt.toDate ? d.createdAt.toDate() : null;
          div.querySelector(".time").textContent = t ? (t.toDateString() === new Date().toDateString() ? t.getHours() + ":" + ("0" + t.getMinutes()).slice(-2) : t.toDateString()) : "";
        });
        div.addEventListener("click", function () {
          if (JC.chatIdFor && JC.openChat) {
            JC.openChat(JC.chatIdFor(me, otherUid), otherUid);
            JC.startCall("voice");
          }
        });
      });
    }).catch(function () {
      list.innerHTML = "<p style='padding:16px;color:#667781;'>Could not load calls.</p>";
    });
  };

  // ---------- start a call (voice first, video second — same path) ----------
  JC.startCall = function (kind) {
    if (!JC.db || !JC.currentUser || !JC.currentChatOtherUid) {
      JC.toast("Open a chat first.");
      return;
    }
    if (callState !== "idle") { JC.toast("You are already in a call."); return; }
    if (JC.isBlocked && JC.isBlocked(JC.currentChatOtherUid)) {
      JC.toast("Call failed.");
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      JC.toast("Calls are not supported on this device.");
      return;
    }
    callKind = kind;
    callRole = "caller";
    callOtherUid = JC.currentChatOtherUid;
    callState = "ringing";
    setCallPeer(JC.currentChatOther || null);
    setCallState(kind === "video" ? "Video calling…" : "Calling…");
    try { updateProximity(); } catch (e) {}
    $("callButtonsIncoming").classList.add("hidden");
    $("callButtonsActive").classList.remove("hidden");
    $("btnVideoOff").classList.toggle("hidden", kind !== "video");
    $("btnCamFlipCall").classList.toggle("hidden", kind !== "video");
    if ($("btnFlashCall")) $("btnFlashCall").classList.toggle("hidden", kind !== "video");
    localVideo().classList.toggle("hidden", kind !== "video");
    setVideoMode(kind === "video");
    showCallScreen();
    setCallState("Starting camera and microphone…");
    startRinging(true); // caller hears ringback only — caller phone never vibrates

    var attempt = ++startSeq; startStage = attempt;
    if (startGuard) clearTimeout(startGuard);
    startGuard = setTimeout(function () {
      startGuard = null;
      if (startStage === attempt && callState === "ringing" && callRole === "caller") endCall("Call could not start. Check internet and try again.");
    }, 40000);
    mediaAndTurn(kind).then(function (stream) {
      if (startStage !== attempt || callState !== "ringing") {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        var se = new Error("stopped"); se.jcSilent = true; throw se;
      }
      localStream = stream;
      localVideo().srcObject = kind === "video" ? stream : null; applyMirror();
      setCallState(kind === "video" ? "Video calling…" : "Calling…");
      // Create the call document first, then the offer inside it.
      return JC.db.collection("calls").add({
        callerUid: JC.currentUser.uid,
        calleeUid: callOtherUid,
        kind: kind,
        status: "ringing",
        offer: null,
        answer: null,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        endedAt: null
      });
    }).then(function (ref) {
      callId = ref.id;
      callDocRef = ref;
      pc = makePeerConnection();
      localStream.getTracks().forEach(function (t) { pc.addTrack(t, localStream); });
      return pc.createOffer();
    }).then(function (offer) {
      return pc.setLocalDescription(offer).then(function () {
        return callDocRef.update({ offer: { type: offer.type, sdp: offer.sdp } });
      });
    }).then(function () {
      startStage = 0;
      if (startGuard) { clearTimeout(startGuard); startGuard = null; }
      // v4.18: "Calling…" until the other phone confirms it is ringing.
      setCallState(callKind === "video" ? "Video calling…" : "Calling…");
      // Watch for the callee's answer.
      callUnsub = callDocRef.onSnapshot(function (snap) {
        var d = snap.data();
        if (!d) return;
        if (d.status === "busy" && callState === "ringing") {
          finalStatus = "busy";
          setCallState("Busy on another call");
          stopRinging();
          if (callTimer) { clearTimeout(callTimer); callTimer = null; }
          callState = "busy";
          setTimeout(function () { if (callState === "busy") { callState = "ringing"; endCall("Busy on another call"); } }, 3000);
          return;
        }
        if (d.ringAck && callState === "ringing" && !d.answer) setCallState("Ringing…");
        if (d.answer && pc && !pc.currentRemoteDescription && !applyingAnswer) {
          applyingAnswer = true;
          pc.setRemoteDescription(new RTCSessionDescription(d.answer)).then(function () {
            applyingAnswer = false; flushCands();
            onConnected();
          }).catch(function (e) { endCall("Connection failed: " + e.message); });
        }
        if (d.status === "declined") { finalStatus = "declined"; endCall("Call declined"); }
        if (d.status === "ended") endCall("Call ended");
      });
      // Watch for the callee's ICE candidates.
      candUnsub = callDocRef.collection("calleeCandidates").onSnapshot(function (snap) {
        snap.docChanges().forEach(function (ch) {
          if (ch.type === "added" && !seenCand[ch.doc.id]) { seenCand[ch.doc.id] = 1; addCand(ch.doc.data()); }
        });
      });
      // v4.22: fallback read every 4 s in case the live listener is slow.
      if (answerPoll) clearInterval(answerPoll);
      var pollRef = callDocRef;
      answerPoll = setInterval(function () {
        if (!pc || callDocRef !== pollRef || pc.currentRemoteDescription) { clearInterval(answerPoll); answerPoll = null; return; }
        pollRef.get({ source: "server" }).then(function (s2) {
          var d2 = s2.data(); if (!d2 || !pc || callDocRef !== pollRef) return;
          if (d2.answer && !pc.currentRemoteDescription && !applyingAnswer) {
            applyingAnswer = true;
            pc.setRemoteDescription(new RTCSessionDescription(d2.answer)).then(function () { applyingAnswer = false; flushCands(); onConnected(); }).catch(function () { applyingAnswer = false; });
          }
          if (d2.ringAck && callState === "ringing" && !d2.answer) setCallState("Ringing…");
        }).catch(function () {});
        pollRef.collection("calleeCandidates").get({ source: "server" }).then(function (cs) { cs.forEach(function (c) { var k = c.id; if (!seenCand[k]) { seenCand[k] = 1; addCand(c.data()); } }); }).catch(function () {});
      }, 4000);
      // If nobody answers in 60 seconds (was 45), mark it missed and hang up.
      callTimer = setTimeout(function () {
        if (callState === "ringing") {
          finalStatus = "missed";
          endCall("No answer");
        }
      }, 60000);
    }).catch(function (e) {
      if (e && e.jcSilent) return;
      if (startStage !== attempt) return;
      startStage = 0;
      // Media problems get a clear reason; anything else stays neutral on
      // purpose (a blocked caller must not learn they are blocked).
      endCall(e && e.jcMedia ? e.message : "Call failed.");
    });
  };

  // ---------- accept an incoming call ----------
  JC.acceptCall = function () {
    if (!callDocRef || callState !== "ringing") return;
    setCallState("Connecting…");
    stopRinging();
    $("callButtonsIncoming").classList.add("hidden");
    $("callButtonsActive").classList.remove("hidden");
    mediaAndTurn(callKind).then(function (stream) {
      localStream = stream;
      localVideo().srcObject = callKind === "video" ? stream : null; applyMirror();
      return callDocRef.get();
    }).then(function (snap) {
      var data = snap.data();
      if (!data || !data.offer) throw new Error("Call offer is missing.");
      pc = makePeerConnection();
      localStream.getTracks().forEach(function (t) { pc.addTrack(t, localStream); });
      return pc.setRemoteDescription(new RTCSessionDescription(data.offer));
    }).then(function () {
      flushCands();
      return pc.createAnswer();
    }).then(function (answer) {
      return pc.setLocalDescription(answer).then(function () {
        return callDocRef.update({
          answer: { type: answer.type, sdp: answer.sdp },
          status: "accepted"
        });
      });
    }).then(function () {
      // Watch for the caller's ICE candidates.
      candUnsub = callDocRef.collection("callerCandidates").onSnapshot(function (snap) {
        snap.docChanges().forEach(function (ch) {
          if (ch.type === "added") addCand(ch.doc.data());
        });
      });
      // Watch for the caller hanging up.
      callUnsub = callDocRef.onSnapshot(function (snap) {
        var d = snap.data();
        if (d && d.status === "ended") endCall("Call ended");
      });
      onConnected();
    }).catch(function (e) {
      endCall(e && e.jcMedia ? e.message : "Could not answer: " + (e && e.message));
    });
  };

  // ---------- decline / end ----------
  JC.declineCall = function () {
    if (!callDocRef) { resetCallUi(); return; }
    finalStatus = "declined";
    endCall("Call declined");
  };

  JC.endCall = function () { endCall("Call ended"); };

  function endCall(reason) {
    try { var rt = $("callRelayTag"); if (rt) rt.classList.add("hidden"); JC.turnInfo.relay = false; } catch (e) {}
    setSecure(false);
    try { setProximity(false); } catch (e) {}
    try { if (JC.onCallEnded) JC.onCallEnded(); } catch (e) {}
    try { if (JC.callKeepAlive) JC.callKeepAlive(false); } catch (e) {} // v4.26
    if (callDocRef && callState !== "idle") {
      callDocRef.update({ status: finalStatus || "ended", endedAt: firebase.firestore.FieldValue.serverTimestamp() }).catch(function () {});
    }
    if (callTimer) { clearTimeout(callTimer); callTimer = null; }
    if (answerPoll) { clearInterval(answerPoll); answerPoll = null; }
    candBuf = []; seenCand = {}; applyingAnswer = false;
    startStage = 0; if (startGuard) { clearTimeout(startGuard); startGuard = null; }
    if (renegUnsub) { try { renegUnsub(); } catch (e) {} renegUnsub = null; }
    if (renegTimer) { clearTimeout(renegTimer); renegTimer = null; }
    renegBusy = false; renegAgain = false; renegN = 0; lastRemoteN = 0;
    try { if ($("btnAddVideo")) $("btnAddVideo").classList.add("hidden"); } catch (e) {}
    if (mediaWatchdog) { clearTimeout(mediaWatchdog); mediaWatchdog = null; }
    if (mediaWatchdog2) { clearTimeout(mediaWatchdog2); mediaWatchdog2 = null; }
    if (iceDisconnectTimer) { clearTimeout(iceDisconnectTimer); iceDisconnectTimer = null; }
    stopRinging();
    try { if (window.Android && Android.callAudioStop) Android.callAudioStop(); } catch (e) {}
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    if (localStream) { localStream.getTracks().forEach(function (t) { t.stop(); }); localStream = null; }
    if (callUnsub) { callUnsub(); callUnsub = null; }
    if (answerUnsub) { answerUnsub(); answerUnsub = null; }
    if (candUnsub) { candUnsub(); candUnsub = null; }
    remoteVideo().srcObject = null;
    localVideo().srcObject = null;
    remoteAudio().srcObject = null;
    try { resetLight(); } catch (e) {}
    try { resetControls(); } catch (e) {}
    facingMode = "user"; flipping = false; try { resetPip(); } catch (e) {}
    remoteStream = null; gotRemoteTrack = false; iceConnected = false;
    connectedAtWritten = false; finalStatus = null;
    callState = "idle";
    callId = null; callDocRef = null; callRole = null; callOtherUid = null;
    muted = false; videoOff = false; speakerOn = false; callSeconds = 0;
    $("btnMute").classList.remove("off");
    $("btnVideoOff").classList.remove("off");
    $("btnSpeaker").classList.remove("on");
    remoteVideo().classList.remove("playing"); localVideo().classList.remove("playing");
    $("screen-call").classList.remove("has-remote-video");
    resetCallUi();
    if (reason) JC.toast(reason);
    // Return to wherever the user was: the open chat if there is one.
    if (JC.currentChatId) JC.showScreen("screen-chat");
    else JC.showScreen("screen-list");
  }

  function resetCallUi() {
    $("callButtonsIncoming").classList.add("hidden");
    $("callButtonsActive").classList.add("hidden");
  }

  // ---------- peer connection ----------
  function makePeerConnection() {
    var conn = new RTCPeerConnection({ iceServers: ICE_SERVERS.concat(JC.ICE_EXTRA || []), iceCandidatePoolSize: 4, iceTransportPolicy: "all" });
    // v4.8 screen share: one pre-negotiated data channel (id 7) on BOTH
    // sides, created before the offer/answer. Audio/video tracks are not
    // touched; frames go phone-to-phone (no Firebase writes).
    try { var dc = conn.createDataChannel("jcscreen", { negotiated: true, id: 7 }); if (JC.onCallDataChannel) JC.onCallDataChannel(dc); } catch (e) {}
    conn.onicecandidate = function (e) {
      if (!e.candidate || !callDocRef) return;
      var sub = callRole === "caller" ? "callerCandidates" : "calleeCandidates";
      callDocRef.collection(sub).add({
        candidate: e.candidate.candidate,
        sdpMid: e.candidate.sdpMid,
        sdpMLineIndex: e.candidate.sdpMLineIndex
      }).catch(function () {});
    };
    // Remote track: attach via e.track (streams[0] may be empty in some
    // WebView/Chromium builds — the old code returned early then and the
    // remote audio/video NEVER played). Keep one persistent remote
    // MediaStream, add each track once, and explicitly play() the element:
    // autoplay alone is unreliable in WebView.
    conn.ontrack = function (e) {
      if (e.track) attachRemoteTrack(e.track);
      else if (e.streams && e.streams[0]) {
        e.streams[0].getTracks().forEach(function (t) { attachRemoteTrack(t); });
      }
    };
    conn.oniceconnectionstatechange = function () {
      var s = conn.iceConnectionState;
      if (s === "connected" || s === "completed") {
        if (!iceConnected && callDocRef && !connectedAtWritten) {
          // v4.7 call log: real talk time starts here (display/history only).
          connectedAtWritten = true;
          callDocRef.update({ connectedAt: firebase.firestore.FieldValue.serverTimestamp() }).catch(function () {});
        }
        iceConnected = true;
        if (iceDisconnectTimer) { clearTimeout(iceDisconnectTimer); iceDisconnectTimer = null; }
        onConnected();
        setTimeout(function () { checkRelay(conn); }, 1500);
        setTimeout(function () { checkRelay(conn); }, 8000);
      } else if (s === "disconnected") {
        // Transient on mobile data — give it a few seconds to recover
        // instead of killing the call at once (old code ended instantly).
        setCallState("Reconnecting…");
        try { showControls(); } catch (e) {}
        if (!iceDisconnectTimer) {
          iceDisconnectTimer = setTimeout(function () {
            iceDisconnectTimer = null;
            if (pc && (pc.iceConnectionState === "disconnected" || pc.iceConnectionState === "failed")) {
              endCall("Call failed to connect — the network blocked the call. Try again on Wi-Fi.");
            }
          }, 25000);
        }
      } else if (s === "failed") {
        // STUN-only: the common mobile-NAT failure. Say so plainly.
        endCall("Call failed to connect — the network blocked the call. Try again on Wi-Fi.");
      }
    };
    return conn;
  }

  function attachRemoteTrack(track) {
    try {
      if (!remoteStream) {
        if (typeof MediaStream !== "undefined") remoteStream = new MediaStream();
        else return;
      }
      if (remoteStream.getTracks().indexOf(track) < 0) remoteStream.addTrack(track);
      gotRemoteTrack = true;
      if (mediaWatchdog2) { clearTimeout(mediaWatchdog2); mediaWatchdog2 = null; }
      if (track.kind === "video" && callKind !== "video") {
        refreshVideoUi();
        var who = ($("callName") && $("callName").textContent) || "The other person";
        try { JC.toast(who + " turned on video. Tap the camera button to turn on yours."); } catch (e) {}
        return;
      }
      var el = callKind === "video" ? remoteVideo() : remoteAudio();
      if (!el) return;
      if (callKind !== "video") { el.muted = false; el.volume = 1; }
      if (el.srcObject !== remoteStream) el.srcObject = remoteStream;
      if (el.paused) { var p = el.play(); if (p && p.catch) p.catch(function () {}); }
    } catch (e) {}
  }

  // Media watchdog: the call can LOOK connected (timer running) while ICE
  // is still checking and no media flows — that silent call is exactly
  // what the user reported ("awaz nahi aati"). Warn at 15s, end at 30s
  // if still no remote track and ICE is not connected.
  function armMediaWatchdog() {
    if (mediaWatchdog) clearTimeout(mediaWatchdog);
    if (mediaWatchdog2) clearTimeout(mediaWatchdog2);
    mediaWatchdog = setTimeout(function () {
      mediaWatchdog = null;
      if (callState === "active" && !gotRemoteTrack) {
        setCallState("No media — network issue?");
        if (JC.toast) JC.toast("No audio or video. Your network may be blocking the call. Try again on Wi-Fi.");
      }
    }, 15000);
    mediaWatchdog2 = setTimeout(function () {
      mediaWatchdog2 = null;
      if (callState === "active" && !gotRemoteTrack && pc
          && pc.iceConnectionState !== "connected" && pc.iceConnectionState !== "completed") {
        endCall("Call couldn't connect. Your network blocked the media. Try again on Wi-Fi.");
      }
    }, 45000);
  }

  function onConnected() {
    // The timer must not lie: only start it once ICE is actually up.
    // Before that the call shows "Connecting…" — a silent call with a
    // running timer is what the user reported.
    if (callState === "active") {
      if (iceConnected && !callTimer) startCallTimer();
      try { refreshVideoUi(); } catch (e) {}
      return;
    }
    if (callTimer) { clearTimeout(callTimer); callTimer = null; }
    callState = "active";
    try { if (JC.callKeepAlive) JC.callKeepAlive(true, callKind); } catch (e) {} // v4.26 vc17 keeps the call alive when minimised
    stopRinging();
    if (iceConnected) startCallTimer();
    else setCallState("Connecting…");
    armMediaWatchdog();
    // Shell audio mode (vc4): earpiece/speaker routing. Guarded — the
    // vc3 shell does not have these methods yet.
    try { if (window.Android && Android.callAudioStart) Android.callAudioStart(callKind); } catch (e) {}
    if (window.Android && Android.callAudioStart) { try { speakerOn = (callKind === "video"); } catch (e) {} }
    try { updateProximity(); } catch (e) {}
    try { startReneg(); refreshVideoUi(); } catch (e) {}
  }

  function startCallTimer() {
    try { scheduleHideControls(); } catch (e) {}
    callSeconds = 0;
    setCallState("00:00");
    callTimer = setInterval(function () {
      callSeconds++;
      var m = Math.floor(callSeconds / 60), s = callSeconds % 60;
      setCallState((m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s);
    }, 1000);
  }

  // v4.24: getUserMedia can HANG forever on some phones/WebViews (permission
  // sheet never answered, mic held by another app) -> the call stayed on
  // "Starting camera and microphone..." for ever. Hard 15 s timeout, clear
  // reasons, and one retry with plain constraints for older phones.
  function mediaErr(e) {
    var n = (e && e.name) || "";
    var m;
    if (e && e.jcTimeout) m = "Microphone did not start. Allow Microphone and Camera for Jilan Chat in phone Settings > Apps > Jilan Chat > Permissions, then try again.";
    else if (n === "NotAllowedError" || n === "PermissionDeniedError" || n === "SecurityError") m = "Microphone permission needed. Allow Microphone and Camera for Jilan Chat in phone Settings > Apps > Jilan Chat > Permissions.";
    else if (n === "NotReadableError" || n === "TrackStartError" || n === "AbortError") m = "Microphone is busy in another app. Close that app and try again.";
    else if (n === "NotFoundError" || n === "DevicesNotFoundError") m = "No microphone found on this phone.";
    else m = "Could not start the microphone" + (n ? " (" + n + ")" : "") + ".";
    var err = new Error(m); err.jcMedia = true; return err;
  }
  function gumWithTimeout(cons, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () {
        if (done) return; done = true;
        var e = new Error("timeout"); e.jcTimeout = true; reject(e);
      }, ms);
      try {
        navigator.mediaDevices.getUserMedia(cons).then(function (s) {
          if (done) { try { s.getTracks().forEach(function (x) { x.stop(); }); } catch (e2) {} return; }
          done = true; clearTimeout(t); resolve(s);
        }, function (e) { if (done) return; done = true; clearTimeout(t); reject(e); });
      } catch (e) { if (!done) { done = true; clearTimeout(t); reject(e); } }
    });
  }
  JC._gumWithTimeout = gumWithTimeout;
  var GUM_MS = 15000;
  function getLocalMedia(kind) {
    // "ideal" constraints: echo cancellation / noise suppression / gain.
    var audioConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    var constraints = kind === "video"
      ? { audio: audioConstraints, video: { facingMode: facingMode } }
      : { audio: audioConstraints, video: false };
    return gumWithTimeout(constraints, GUM_MS).catch(function (e) {
      var n = e && e.name;
      if ((e && e.jcTimeout) || n === "NotAllowedError" || n === "PermissionDeniedError" || n === "SecurityError") throw mediaErr(e);
      var plain = kind === "video" ? { audio: true, video: true } : { audio: true };
      return gumWithTimeout(plain, GUM_MS).catch(function (e2) { throw mediaErr(e2); });
    });
  }
  JC._getLocalMedia = getLocalMedia;

  // ---------- in-call buttons ----------
  function toggleMute() {
    if (!localStream) return;
    muted = !muted;
    localStream.getAudioTracks().forEach(function (t) { t.enabled = !muted; });
    $("btnMute").classList.toggle("off", muted);
    // Icon swap is CSS-only (.off shows the slashed-mic SVG).
  }
  function toggleVideo() {
    if (!localStream || callKind !== "video") return;
    videoOff = !videoOff;
    localStream.getVideoTracks().forEach(function (t) { t.enabled = !videoOff; });
    $("btnVideoOff").classList.toggle("off", videoOff);
  }
  // v4.10 (user report 2026-11-22 23:32: "camera change ni hota").
  // Old code asked for {facingMode} as a soft hint while the first camera
  // was still open — many Android phones then return the SAME camera, or
  // fail because two cameras can't be open at once. Now: stop the old
  // track first, ask for the other camera with an EXACT facingMode, fall
  // back to picking the other camera by deviceId, then replaceTrack() on
  // the existing video sender (no renegotiation, audio untouched).
  var flipping = false;
  function pickOtherCameraId() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return Promise.resolve(null);
    return navigator.mediaDevices.enumerateDevices().then(function (list) {
      var cams = (list || []).filter(function (d) { return d.kind === "videoinput"; });
      if (cams.length < 2) return null;
      var cur = localStream && localStream.getVideoTracks()[0];
      var curId = cur && cur.getSettings ? (cur.getSettings().deviceId || "") : "";
      var want = facingMode === "environment" ? /back|rear|environment/i : /front|user|face/i;
      var byLabel = cams.filter(function (d) { return want.test(d.label || "") && d.deviceId !== curId; })[0];
      if (byLabel) return byLabel.deviceId;
      var other = cams.filter(function (d) { return d.deviceId !== curId; })[0];
      return other ? other.deviceId : null;
    }).catch(function () { return null; });
  }
  function applyMirror() {
    var lv = localVideo();
    if (lv && lv.classList) lv.classList.toggle("mirror", facingMode === "user");
  }
  JC._applyMirror = applyMirror;
  function flipCamera() {
    if (!localStream || callKind !== "video" || !pc || flipping) return Promise.resolve(false);
    flipping = true;
    var prevMode = facingMode;
    var nextMode = facingMode === "user" ? "environment" : "user";
    var oldTrack = localStream.getVideoTracks()[0] || null;
    var oldId = oldTrack && oldTrack.getSettings ? (oldTrack.getSettings().deviceId || "") : "";
    var sender = pc.getSenders().find(function (s) { return s.track && s.track.kind === "video"; }) ||
                 pc.getSenders().find(function (s) { return !s.track && s.__jcVideo; });
    // Release the current camera first (phones often allow only one open).
    if (oldTrack && prevMode === "environment" && lightOn) { try { setTorch(oldTrack, false); } catch (e) {} }
    if (oldTrack) { try { oldTrack.stop(); } catch (e) {} }
    facingMode = nextMode;
    function tryExact() {
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: nextMode } }, audio: false });
    }
    function tryDevice() {
      return pickOtherCameraId().then(function (id) {
        if (!id || id === oldId) throw new Error("no other camera");
        return navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: id } }, audio: false });
      });
    }
    return tryExact().catch(tryDevice).then(function (newStream) {
      var newTrack = newStream.getVideoTracks()[0];
      if (!newTrack) throw new Error("no video track");
      newTrack.enabled = !videoOff;
      var p = sender ? sender.replaceTrack(newTrack) : null;
      if (sender) sender.__jcVideo = true;
      if (oldTrack) { try { localStream.removeTrack(oldTrack); } catch (e) {} }
      localStream.addTrack(newTrack);
      var lv = localVideo();
      lv.srcObject = null; lv.srcObject = localStream;
      try { var pp = lv.play && lv.play(); if (pp && pp.catch) pp.catch(function () {}); } catch (e) {}
      applyMirror();
      flipping = false;
      try { reapplyLight(); } catch (e) {}
      return Promise.resolve(p).then(function () { return true; });
    }).catch(function (e) {
      // Couldn't open the other camera: bring the previous one back.
      facingMode = prevMode;
      flipping = false;
      JC.toast("Couldn't switch camera on this phone.");
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: prevMode }, audio: false }).then(function (back) {
        var t = back.getVideoTracks()[0];
        if (!t) return false;
        t.enabled = !videoOff;
        if (sender) sender.replaceTrack(t);
        if (oldTrack) { try { localStream.removeTrack(oldTrack); } catch (e2) {} }
        localStream.addTrack(t);
        localVideo().srcObject = localStream;
        applyMirror();
        try { reapplyLight(); } catch (e3) {}
        return false;
      }).catch(function () { return false; });
    });
  }
  JC._flipCamera = flipCamera;

  // v4.14 (user 2026-11-23: "Is me flashlight honi chahiye WhatsApp ki
  // tarha front or back me"): one Flashlight button in the video call.
  // Back camera  -> real torch via applyConstraints({advanced:[{torch}]}).
  // Front camera -> soft white glow round the screen edges that lights the
  // face (remote video centre stays visible). Flip keeps the light on and
  // moves it to the new camera; hang-up resets everything.
  var lightOn = false;
  function curVideoTrack() { return localStream ? (localStream.getVideoTracks()[0] || null) : null; }
  function torchSupported(track) {
    try { var c = track && track.getCapabilities ? track.getCapabilities() : null; return !!(c && c.torch); }
    catch (e) { return false; }
  }
  function setTorch(track, on) {
    if (!track || !track.applyConstraints) return Promise.resolve(false);
    try {
      return Promise.resolve(track.applyConstraints({ advanced: [{ torch: !!on }] }))
        .then(function () { return true; }).catch(function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }
  function setFrontGlow(on) {
    var s = $("screen-call"); if (s && s.classList) s.classList.toggle("front-light", !!on);
  }
  function paintLightBtn() {
    var b = $("btnFlashCall"); if (b && b.classList) b.classList.toggle("on", !!lightOn);
  }
  function applyLight() {
    if (facingMode === "environment") {
      setFrontGlow(false);
      var t = curVideoTrack();
      if (!torchSupported(t)) {
        if (lightOn) { lightOn = false; paintLightBtn(); JC.toast("Flashlight isn't supported on this phone."); }
        return Promise.resolve(false);
      }
      return setTorch(t, lightOn).then(function (ok) {
        if (!ok && lightOn) { lightOn = false; paintLightBtn(); JC.toast("Flashlight isn't supported on this phone."); }
        return ok;
      });
    }
    setFrontGlow(lightOn);
    return Promise.resolve(true);
  }
  function toggleLight() {
    if (!localStream || callKind !== "video") return Promise.resolve(false);
    lightOn = !lightOn;
    paintLightBtn();
    return applyLight();
  }
  function reapplyLight() { if (lightOn) applyLight(); else setFrontGlow(false); }
  function resetLight() {
    if (lightOn && facingMode === "environment") { try { setTorch(curVideoTrack(), false); } catch (e) {} }
    lightOn = false; setFrontGlow(false); paintLightBtn();
  }
  JC._toggleLight = toggleLight;
  JC._lightState = function () { return { on: lightOn, mode: facingMode }; };

  // v4.10 (user 23:32: "tasvir jiski aa rahi ho wohi rehti, choti bari nahi
  // hoti"): tap the small self-view to swap it with the big view (WhatsApp
  // style); tap the small one again to swap back. Drag it to any corner.
  // v4.15 (user 2026-11-23: "Touch karne se button hat jayegay" + "Or
  // button ka look bhi waisa hoga"): WhatsApp-style video-call controls.
  // Tap the big video = hide/show the bottom panel + name/timer; after
  // 4 s without a touch they hide on their own. Only in VIDEO calls,
  // only once connected, never while a toast is showing. Buttons work
  // normally and restart the 4 s timer; a tap on the small PiP keeps
  // its swap/drag job and never toggles the controls.
  var CONTROLS_HIDE_MS = 4000;
  var ctrlHideTimer = null;
  function callScreen() { return $("screen-call"); }
  function setVideoMode(on) {
    var sc = callScreen();
    if (sc && sc.classList) { sc.classList.toggle("call-video", !!on); sc.classList.remove("controls-hidden"); }
  }
  function controlsCanHide() {
    return callKind === "video" && callState === "active" && iceConnected;
  }
  function toastOpen() {
    var t = $("toast");
    return !!(t && t.classList && t.classList.contains("show"));
  }
  function clearHideTimer() { if (ctrlHideTimer) { clearTimeout(ctrlHideTimer); ctrlHideTimer = null; } }
  function hideControls() {
    ctrlHideTimer = null;
    if (!controlsCanHide()) return false;
    if (toastOpen()) { scheduleHideControls(); return false; }
    var sc = callScreen(); if (sc && sc.classList) sc.classList.add("controls-hidden");
    return true;
  }
  function scheduleHideControls() {
    clearHideTimer();
    if (callKind !== "video") return;
    ctrlHideTimer = setTimeout(hideControls, CONTROLS_HIDE_MS);
  }
  function showControls() {
    var sc = callScreen(); if (sc && sc.classList) sc.classList.remove("controls-hidden");
    scheduleHideControls();
  }
  function controlsHidden() {
    var sc = callScreen();
    return !!(sc && sc.classList && sc.classList.contains("controls-hidden"));
  }
  function resetControls() {
    clearHideTimer();
    var sc = callScreen();
    if (sc && sc.classList) { sc.classList.remove("controls-hidden"); sc.classList.remove("call-video"); }
  }
  function isInside(node, test) {
    while (node && node !== document) { if (test(node)) return true; node = node.parentNode; }
    return false;
  }
  // One handler on the call screen: decides what a tap means.
  function onCallScreenTap(e) {
    if (callKind !== "video") return;
    var t = e && e.target;
    var small = smallVideo();
    if (t && t === small) return;                        // PiP: swap/drag only
    var onButton = isInside(t, function (n) {
      return (n.tagName === "BUTTON") || (n.classList && n.classList.contains && n.classList.contains("call-btn"));
    });
    if (onButton) { if (!controlsHidden()) scheduleHideControls(); return; }
    if (isInside(t, function (n) { return n.id === "screenShareSelfBar"; })) return;
    if (controlsHidden()) showControls();
    else if (controlsCanHide()) { clearHideTimer(); hideControls(); }
    else scheduleHideControls();
  }
  JC._callControls = { show: showControls, hide: hideControls, isHidden: controlsHidden,
    schedule: scheduleHideControls, reset: resetControls, tap: onCallScreenTap,
    setVideoMode: setVideoMode, HIDE_MS: CONTROLS_HIDE_MS };

  var swapped = false, pipDrag = null, pipMoved = false;
  function setSwapped(on) {
    swapped = !!on;
    var sc = $("screen-call");
    if (sc && sc.classList) sc.classList.toggle("pip-swapped", swapped);
    return swapped;
  }
  JC._setCallSwap = setSwapped;
  JC._toggleCallSwap = function () { return setSwapped(!swapped); };
  JC._isCallSwapped = function () { return swapped; };
  function smallVideo() { return swapped ? remoteVideo() : localVideo(); }
  function wirePip() {
    ["localVideo", "remoteVideo"].forEach(function (id) {
      var v = $(id);
      if (!v || !v.addEventListener) return;
      v.addEventListener("click", function () {
        if (callKind !== "video") return;
        if (pipMoved) { pipMoved = false; return; }
        if (v === smallVideo()) JC._toggleCallSwap();
      });
      v.addEventListener("touchstart", function (e) {
        if (v !== smallVideo() || !e.touches || !e.touches[0]) return;
        var r = v.getBoundingClientRect();
        pipDrag = { x: e.touches[0].clientX, y: e.touches[0].clientY, l: r.left, t: r.top, w: r.width, h: r.height, el: v };
        pipMoved = false;
      }, { passive: true });
      v.addEventListener("touchmove", function (e) {
        if (!pipDrag || pipDrag.el !== v || !e.touches || !e.touches[0]) return;
        var dx = e.touches[0].clientX - pipDrag.x, dy = e.touches[0].clientY - pipDrag.y;
        if (Math.abs(dx) + Math.abs(dy) > 8) pipMoved = true;
        if (!pipMoved) return;
        if (e.cancelable) e.preventDefault();
        v.style.left = (pipDrag.l + dx) + "px"; v.style.top = (pipDrag.t + dy) + "px";
        v.style.right = "auto"; v.style.bottom = "auto";
      }, { passive: false });
      v.addEventListener("touchend", function () {
        if (!pipDrag || pipDrag.el !== v) return;
        if (pipMoved) {
          // snap to nearest corner
          var r = v.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, m = 14;
          var left = (r.left + r.width / 2) < W / 2, top = (r.top + r.height / 2) < H / 2;
          v.style.left = left ? m + "px" : "auto"; v.style.right = left ? "auto" : m + "px";
          v.style.top = top ? (m + 40) + "px" : "auto"; v.style.bottom = top ? "auto" : "150px";
          setTimeout(function () { pipMoved = false; }, 350);
        }
        pipDrag = null;
      });
    });
  }
  function resetPip() {
    setSwapped(false);
    ["localVideo", "remoteVideo"].forEach(function (id) {
      var v = $(id); if (!v || !v.style) return;
      v.style.left = v.style.top = v.style.right = v.style.bottom = "";
    });
  }
  JC._resetPip = resetPip;
  function toggleSpeaker() {
    // Shell bridge first (vc4): real earpiece/speakerphone switch.
    // Guarded — the vc3 shell does not have it yet.
    if (window.Android && Android.setCallSpeaker) {
      speakerOn = !speakerOn;
      try {
        Android.setCallSpeaker(speakerOn);
        JC.toast(speakerOn ? "Speaker on" : "Speaker off");
      } catch (e) { JC.toast("Couldn't switch speaker."); }
      try { updateProximity(); } catch (e) {}
      return;
    }
    // WebView has no earpiece/speakerphone API. Try the audio element's
    // output device; if the browser cannot, say so instead of pretending.
    var audio = remoteAudio();
    if (audio && audio.setSinkId) {
      audio.setSinkId("").then(function () { JC.toast("Speaker output set to default."); })
        .catch(function () { JC.toast("Speaker switch is not available in this app yet — sound stays on the default output."); });
    } else {
      JC.toast("Speaker switch needs the Android shell — sound stays on the default output.");
    }
  }

  // ---------- ringtone (WhatsApp jaisi bell) ----------
  // No audio file needed: the tone is made with Web Audio. The callee
  // hears it while the call rings; the caller hears it while waiting.
  // Before this fix there was NO bell at all — the call screen just
  // appeared silently. App band ho to bell nahi bajti (FCM nahi hai —
  // alag track, abhi pending).
  var ringCtx = null, ringTimer = null, audioUnlocked = false, ringing = false;
  // WebView may block audio until the user has tapped once — unlock the
  // ringtone AudioContext on the first tap anywhere in the app, so the
  // bell can play when a call arrives later with no fresh gesture.
  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ringCtx) ringCtx = new AC();
      if (ringCtx.state === "suspended" && ringCtx.resume) ringCtx.resume().catch(function () {});
    } catch (e) {}
  }
  // Ringer mode (user rule, 2026-11-22): silent → bell NA baje, sirf
  // screen dikhe; vibrate → sirf vibration; normal → bell + vibrate.
  // Web JS phone ka ringer mode nahi parh sakta — shell (vc4) deta hai
  // Android.getRingerMode(). Bridge na ho (browser / vc3) to default
  // normal: bell + vibrate.
  function getRingerMode() {
    // v4.8 Do Not Disturb (features3.js): incoming calls still show, silently.
    try { if (JC.dndActive && JC.dndActive()) return "silent"; } catch (e) {}
    try {
      if (window.Android && Android.getRingerMode) {
        var m = String(Android.getRingerMode());
        if (m === "silent" || m === "vibrate" || m === "normal") return m;
      }
    } catch (e) {}
    return "normal";
  }
  function startRinging(asCaller) {
    try {
      if (ringing) return;
      var mode = getRingerMode();
      if (mode === "silent") return; // show only — no bell, no vibrate
      ringing = true;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (mode !== "vibrate" && !AC) { ringing = false; return; }
      if (mode === "normal" && !ringCtx && AC) ringCtx = new AC();
      var ctx = ringCtx;
      var master = null;
      if (mode === "normal" && ctx) {
        if (ctx.state === "suspended" && ctx.resume) ctx.resume().catch(function () {});
        master = ctx.createGain();
        master.gain.value = 0.2;
        master.connect(ctx.destination);
      }
      var ringOnce = function () {
        if (!ringing) return;
        // Vibrate on every ring until accept/decline/end (stopRinging
        // cancels it). One pattern alone only buzzes once.
        if (!asCaller && navigator.vibrate) { try { navigator.vibrate([500, 200, 500]); } catch (e) {} }
        if (mode !== "normal" || !ctx || !master) return;
        [0, 0.45].forEach(function (delay) {
          try {
            var t0 = ctx.currentTime + delay;
            var o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
            o1.type = "sine"; o1.frequency.value = 950;
            o2.type = "sine"; o2.frequency.value = 1180;
            var g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.05);
            g.gain.setValueAtTime(0.5, t0 + 0.35);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
            o1.connect(g); o2.connect(g); g.connect(master);
            o1.start(t0); o2.start(t0);
            o1.stop(t0 + 0.45); o2.stop(t0 + 0.45);
          } catch (e) {}
        });
      };
      ringOnce();
      ringTimer = setInterval(ringOnce, 1300);
    } catch (e) {}
  }
  function stopRinging() {
    try {
      ringing = false;
      if (ringTimer) { clearInterval(ringTimer); ringTimer = null; }
      if (ringCtx) { var c = ringCtx; ringCtx = null; c.close().catch(function () {}); }
      if (navigator.vibrate) { try { navigator.vibrate(0); } catch (e) {} }
    } catch (e) {}
  }

  // ---------- v4.24: switch a voice call to video (both sides) ----------
  // Tap the camera button -> my camera opens and is added to the live
  // call by renegotiation over the same Firestore call doc (fields
  // "reneg" / "renegAnswer"). The other phone sees my video at once and
  // gets a camera button to turn on theirs. If my camera is denied the
  // voice call simply continues.
  function hasLocalVideo() { return !!(localStream && localStream.getVideoTracks().length); }
  function hasRemoteVideo() { return !!(remoteStream && remoteStream.getVideoTracks().length); }
  function refreshVideoUi() {
    var hasLocal = hasLocalVideo();
    var vid = hasLocal || hasRemoteVideo();
    if (vid && callKind !== "video") {
      callKind = "video";
      try { remoteAudio().srcObject = null; } catch (e) {}
      if (remoteStream) {
        var rv = remoteVideo(); rv.srcObject = remoteStream;
        try { var pp = rv.play && rv.play(); if (pp && pp.catch) pp.catch(function () {}); } catch (e) {}
      }
      setVideoMode(true);
      try { if (!speakerOn && window.Android && Android.setCallSpeaker) { toggleSpeaker(); $("btnSpeaker").classList.toggle("on", !!speakerOn); } } catch (e) {}
      try { updateProximity(); } catch (e) {}
      try { scheduleHideControls(); } catch (e) {}
      if (pc) { setTimeout(function () { checkRelay(pc); }, 1500); setTimeout(function () { checkRelay(pc); }, 6000); }
    }
    $("btnVideoOff").classList.toggle("hidden", !hasLocal);
    $("btnCamFlipCall").classList.toggle("hidden", !hasLocal);
    if ($("btnFlashCall")) $("btnFlashCall").classList.toggle("hidden", !hasLocal);
    localVideo().classList.toggle("hidden", !hasLocal);
    if (hasLocal && localVideo().srcObject !== localStream) { localVideo().srcObject = localStream; applyMirror(); }
    var b = $("btnAddVideo");
    if (b) b.classList.toggle("hidden", !(callState === "active" && pc && !hasLocal));
  }
  JC._refreshVideoUi = refreshVideoUi;
  function startReneg() {
    if (renegUnsub || !callDocRef) return;
    renegUnsub = callDocRef.onSnapshot(onRenegSnap, function () {});
  }
  function negotiate() {
    if (!pc || !callDocRef || !JC.currentUser) return;
    if (renegBusy || pc.signalingState !== "stable") { renegAgain = true; return; }
    renegBusy = true; renegAgain = false;
    var n = Date.now(); if (n <= renegN) n = renegN + 1; renegN = n;
    pc.createOffer().then(function (o) {
      return pc.setLocalDescription(o).then(function () {
        return callDocRef.update({ reneg: { from: JC.currentUser.uid, n: n, type: o.type, sdp: o.sdp } });
      });
    }).then(function () {
      if (renegTimer) clearTimeout(renegTimer);
      renegTimer = setTimeout(function () {
        renegTimer = null;
        if (renegBusy && renegN === n && pc) {
          renegBusy = false;
          try { pc.setLocalDescription({ type: "rollback" }).catch(function () {}); } catch (e) {}
          JC.toast("Video could not start — the network is slow. Try again.");
        }
      }, 25000);
    }).catch(function () { renegBusy = false; });
  }
  JC._negotiate = negotiate;
  function onRenegSnap(snap) {
    var d = snap && snap.data ? snap.data() : null;
    if (!d || !pc || !JC.currentUser) return;
    var me = JC.currentUser.uid;
    var o = d.reneg, a = d.renegAnswer;
    if (a && a.from !== me && renegBusy && a.n === renegN && a.sdp && pc.signalingState === "have-local-offer") {
      var an = a.n;
      pc.setRemoteDescription(new RTCSessionDescription({ type: a.type, sdp: a.sdp })).then(function () {
        if (renegN === an) renegBusy = false;
        if (renegTimer) { clearTimeout(renegTimer); renegTimer = null; }
        refreshVideoUi();
        if (pc) { setTimeout(function () { checkRelay(pc); }, 1500); setTimeout(function () { checkRelay(pc); }, 6000); }
        if (renegAgain) { renegAgain = false; setTimeout(negotiate, 300); }
      }).catch(function () { renegBusy = false; });
    }
    if (o && o.from !== me && o.n > lastRemoteN && o.sdp) {
      lastRemoteN = o.n;
      var glare = pc.signalingState !== "stable";
      // Two offers at once: the caller wins, the callee rolls its own back
      // and offers again afterwards.
      if (glare && callRole === "caller") return;
      var p0 = glare
        ? pc.setLocalDescription({ type: "rollback" }).then(function () { renegBusy = false; renegAgain = true; if (renegTimer) { clearTimeout(renegTimer); renegTimer = null; } })
        : Promise.resolve();
      p0.then(function () {
        return pc.setRemoteDescription(new RTCSessionDescription({ type: o.type, sdp: o.sdp }));
      }).then(function () { return pc.createAnswer(); }).then(function (ans) {
        return pc.setLocalDescription(ans).then(function () {
          return callDocRef.update({ renegAnswer: { from: me, n: o.n, type: ans.type, sdp: ans.sdp } });
        });
      }).then(function () {
        refreshVideoUi();
        if (renegAgain) { renegAgain = false; setTimeout(negotiate, 300); }
      }).catch(function () {});
    }
  }
  var addingVideo = false;
  function addVideoMidCall() {
    if (!pc || !localStream || callState !== "active" || addingVideo || hasLocalVideo()) return;
    addingVideo = true;
    facingMode = "user";
    var b = $("btnAddVideo"); if (b) b.classList.add("off");
    gumWithTimeout({ video: { facingMode: "user" }, audio: false }, GUM_MS).catch(function () {
      return gumWithTimeout({ video: true, audio: false }, GUM_MS);
    }).then(function (s) {
      var t = s.getVideoTracks()[0];
      if (!t) throw new Error("no video");
      if (!pc || callState !== "active") { try { t.stop(); } catch (e) {} return; }
      localStream.addTrack(t);
      var tr = null;
      try {
        tr = (pc.getTransceivers ? pc.getTransceivers() : []).filter(function (x) {
          return x.receiver && x.receiver.track && x.receiver.track.kind === "video" && !(x.sender && x.sender.track) && !x.stopped;
        })[0] || null;
      } catch (e) { tr = null; }
      if (tr && tr.sender && tr.sender.replaceTrack) {
        tr.sender.replaceTrack(t);
        try { tr.direction = "sendrecv"; } catch (e) {}
        tr.sender.__jcVideo = true;
      } else {
        var snd = pc.addTrack(t, localStream); if (snd) snd.__jcVideo = true;
      }
      videoOff = false; $("btnVideoOff").classList.remove("off");
      refreshVideoUi();
      negotiate();
    }).catch(function () {
      JC.toast("Camera could not start. Allow Camera for Jilan Chat in phone Settings. The voice call continues.");
    }).then(function () {
      addingVideo = false;
      var b2 = $("btnAddVideo"); if (b2) b2.classList.remove("off");
    });
  }
  JC._addVideoMidCall = addVideoMidCall;

  // ---------- wire UI ----------
  document.addEventListener("DOMContentLoaded", function () {
    // Unlock the ringtone AudioContext on the first tap, so the bell can
    // play when a call arrives later with no fresh gesture (WebView rule).
    document.addEventListener("pointerdown", unlockAudio);
    $("btnVoiceCall").addEventListener("click", function () { JC.startCall("voice"); });
    $("btnVideoCall").addEventListener("click", function () { JC.startCall("video"); });
    $("btnAccept").addEventListener("click", JC.acceptCall);
    $("btnDecline").addEventListener("click", JC.declineCall);
    $("btnEndCall").addEventListener("click", JC.endCall);
    $("btnMute").addEventListener("click", toggleMute);
    $("btnVideoOff").addEventListener("click", toggleVideo);
    $("btnCamFlipCall").addEventListener("click", flipCamera);
    if ($("btnAddVideo")) $("btnAddVideo").addEventListener("click", addVideoMidCall);
    if ($("btnFlashCall")) $("btnFlashCall").addEventListener("click", toggleLight);
    wirePip();
    if ($("screen-call") && $("screen-call").addEventListener) $("screen-call").addEventListener("click", onCallScreenTap);
    $("btnSpeaker").addEventListener("click", function () {
      toggleSpeaker();
      $("btnSpeaker").classList.toggle("on", !!speakerOn);
    });
    // Display only: keep the <video> boxes invisible until real frames play,
    // so the WebView grey play-button placeholder never shows.
    ["remoteVideo", "localVideo"].forEach(function (id) {
      var v = $(id);
      if (!v || !v.addEventListener) return;
      v.addEventListener("playing", function () {
        v.classList.add("playing");
        if (id === "remoteVideo") $("screen-call").classList.add("has-remote-video");
      });
      ["emptied", "ended", "abort"].forEach(function (ev) {
        v.addEventListener(ev, function () {
          v.classList.remove("playing");
          if (id === "remoteVideo") $("screen-call").classList.remove("has-remote-video");
        });
      });
    });
  });
})();
