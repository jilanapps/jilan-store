// Party Sharty — group voice/video call (WebRTC mesh for up to 4, Firestore signalling)
(function () {
  var PS = window.PS, S = PS.S, L = PS.L, $ = function (id) { return document.getElementById(id); }, esc = L.esc;
  var ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }], iceExtra = [];
  var C = null; // active call state {id,type,stream,pcs:{phone:{pc,stream,q:[]}},unsubs:[],beat,timer,start}
  var dismissed = {}, curDoc = null;
  function CD() { return PS.G.collection('calls').doc('current'); }
  function sigCol(id) { return PS.G.collection('calls').doc(id).collection('sig'); }
  function loadTurn() { if (!window.PS_TURN_URL || iceExtra.length) return Promise.resolve(); return fetch(window.PS_TURN_URL, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (l) { iceExtra = (l || []).filter(function (x) { return x && x.urls; }); }).catch(function () {}); }
  function liveMembers(d) { var m = (d && d.members) || {}, now = Date.now(); return Object.keys(m).filter(function (k) { return now - m[k] < 70000; }); }
  function isLive(d) { return d && d.active && liveMembers(d).length > 0 && Date.now() - (d.startedAt || 0) < 6 * 3600e3; }

  PS.callInit = function () {
    CD().onSnapshot(function (d) {
      curDoc = d.exists ? d.data() : null;
      if (C) { // drop peers who left
        var live = liveMembers(curDoc); Object.keys(C.pcs).forEach(function (ph) { if (live.indexOf(ph) < 0) closePeer(ph); });
        if (!curDoc || curDoc.id !== C.id) { leave(true); }
        renderTiles(); return;
      }
      if (isLive(curDoc) && liveMembers(curDoc).indexOf(S.me) < 0 && !dismissed[curDoc.id]) {
        $('ringT').textContent = (curDoc.type === 'video' ? 'Group video call' : 'Group voice call');
        $('ringS').textContent = liveMembers(curDoc).map(PS.name).join(', ') + ' in the call';
        $('ring').classList.add('on');
        if (!curDoc._notified) { PS.notify('call' + curDoc.id, 'Party Sharty call 📞', PS.name(curDoc.by) + ' started a group ' + curDoc.type + ' call. Tap to join.'); if (navigator.vibrate) navigator.vibrate([400, 200, 400]); curDoc._notified = 1; }
      } else $('ring').classList.remove('on');
    });
  };
  $('ringNo').onclick = function () { if (curDoc) dismissed[curDoc.id] = 1; $('ring').classList.remove('on'); };
  $('ringYes').onclick = function () { $('ring').classList.remove('on'); join(curDoc.id, curDoc.type); };
  $('hCallV').onclick = function () { startOrJoin('voice'); };
  $('hCallVid').onclick = function () { startOrJoin('video'); };

  function startOrJoin(type) {
    if (C) { $('callScr').classList.add('on'); return; }
    if (isLive(curDoc)) return join(curDoc.id, curDoc.type);
    var id = 'c' + Date.now().toString(36), m = {}; m[S.me] = Date.now();
    CD().set({ id: id, type: type, by: S.me, startedAt: Date.now(), active: true, members: {} }).then(function () {
      PS.sendSys('📞 ' + PS.name(S.me) + ' started a group ' + type + ' call');
      join(id, type);
    }).catch(PS.err);
  }

  function join(id, type) {
    if (C) return;
    if (window.PSNative && PSNative.askCallPerms) try { PSNative.askCallPerms(type === 'video'); } catch (e) {}
    C = { id: id, type: type, pcs: {}, unsubs: [], start: 0, muted: false, camOff: false, front: true };
    $('cType').textContent = 'Group ' + type + ' call'; $('cTime').textContent = 'Starting microphone...'; $('callScr').classList.add('on');
    $('cCam').style.display = $('cFlip').style.display = type === 'video' ? '' : 'none';
    renderTiles();
    var gum = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: type === 'video' ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false });
    Promise.all([gum, loadTurn()]).then(function (r) {
      if (!C) { r[0].getTracks().forEach(function (t) { t.stop(); }); return; }
      C.stream = r[0]; renderTiles();
      return PS.db.runTransaction(function (t) { return t.get(CD()).then(function (d) { var x = d.data(); if (!x || x.id !== id) throw new Error('ended'); var live = liveMembers(x); var u = {}; u['members.' + S.me] = Date.now(); t.update(CD(), u); return live.filter(function (p) { return p !== S.me; }); }); });
    }).then(function (others) {
      if (!C) return;
      $('cTime').textContent = others.length ? 'Connecting...' : 'Waiting for friends...';
      C.beat = setInterval(function () { var u = {}; u['members.' + S.me] = Date.now(); CD().update(u).catch(function () {}); }, 20000);
      C.unsubs.push(sigCol(id).where('to', '==', S.me).onSnapshot(function (q) { q.docChanges().forEach(function (ch) { if (ch.type === 'added') { onSig(ch.doc.data()); ch.doc.ref.delete().catch(function () {}); } }); }));
      others.forEach(function (ph) { makeOffer(ph); });
    }).catch(function (e) { PS.toast(e && e.message === 'ended' ? 'Call has ended' : 'Microphone/camera not available'); leave(); });
  }
  function send(to, data) { data.from = S.me; data.to = to; data.at = Date.now(); return sigCol(C.id).add(data).catch(function () {}); }
  function peer(ph) {
    if (C.pcs[ph]) return C.pcs[ph];
    var pc = new RTCPeerConnection({ iceServers: ICE.concat(iceExtra), iceCandidatePoolSize: 2 }), P = { pc: pc, stream: new MediaStream(), q: [], ready: false };
    C.pcs[ph] = P;
    C.stream.getTracks().forEach(function (t) { pc.addTrack(t, C.stream); });
    pc.onicecandidate = function (e) { if (e.candidate) send(ph, { kind: 'ice', cand: JSON.stringify(e.candidate.toJSON()) }); };
    pc.ontrack = function (e) { e.streams[0] ? (P.stream = e.streams[0]) : P.stream.addTrack(e.track); renderTiles(); };
    pc.onconnectionstatechange = function () { if (pc.connectionState === 'connected' && !C.start) { C.start = Date.now(); C.timer = setInterval(tick, 1000); } if (pc.connectionState === 'failed') { try { pc.restartIce && pc.restartIce(); } catch (e) {} } renderTiles(); };
    return P;
  }
  function makeOffer(ph) { var P = peer(ph); P.pc.createOffer().then(function (o) { return P.pc.setLocalDescription(o); }).then(function () { send(ph, { kind: 'offer', sdp: P.pc.localDescription.sdp }); }).catch(function (e) { console.error(e); }); }
  function flush(P) { P.ready = true; P.q.forEach(function (c) { P.pc.addIceCandidate(c).catch(function () {}); }); P.q = []; }
  function onSig(d) {
    if (!C || !d.from) return;
    if (d.kind === 'offer') {
      var ex = C.pcs[d.from]; if (ex && ex.pc.signalingState === 'have-local-offer' && S.me < d.from) return; // glare: smaller number keeps its offer
      if (ex) closePeer(d.from); var P = peer(d.from);
      P.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp }).then(function () { flush(P); return P.pc.createAnswer(); }).then(function (a) { return P.pc.setLocalDescription(a); }).then(function () { send(d.from, { kind: 'answer', sdp: P.pc.localDescription.sdp }); }).catch(function (e) { console.error(e); });
    } else if (d.kind === 'answer') { var P2 = C.pcs[d.from]; if (P2) P2.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }).then(function () { flush(P2); }).catch(function (e) { console.error(e); }); }
    else if (d.kind === 'ice') { var P3 = C.pcs[d.from]; if (!P3) return; var c = new RTCIceCandidate(JSON.parse(d.cand)); if (P3.ready) P3.pc.addIceCandidate(c).catch(function () {}); else P3.q.push(c); }
  }
  function closePeer(ph) { var P = C && C.pcs[ph]; if (!P) return; try { P.pc.close(); } catch (e) {} delete C.pcs[ph]; }
  function tick() { if (!C || !C.start) return; var s = Math.floor((Date.now() - C.start) / 1000); $('cTime').textContent = L.pad(Math.floor(s / 60)) + ':' + L.pad(s % 60) + ' · ' + (Object.keys(C.pcs).length + 1) + ' in call'; }
  function renderTiles() {
    if (!C) { $('vids').innerHTML = ''; return; }
    var box = $('vids'), want = [S.me].concat(Object.keys(C.pcs));
    [].slice.call(box.children).forEach(function (el) { if (want.indexOf(el.dataset.ph) < 0) el.remove(); });
    want.forEach(function (ph) {
      var el = box.querySelector('[data-ph="' + ph + '"]');
      if (!el) { el = document.createElement('div'); el.className = 'tile'; el.dataset.ph = ph; el.innerHTML = PS.av(ph, 64) + '<video autoplay playsinline' + (ph === S.me ? ' muted' : '') + '></video><span class="nm">' + esc(ph === S.me ? 'You' : PS.name(ph)) + '</span>'; box.appendChild(el); }
      var v = el.querySelector('video'), st = ph === S.me ? C.stream : C.pcs[ph] && C.pcs[ph].stream;
      if (st && v.srcObject !== st) { v.srcObject = st; v.play && v.play().catch(function () {}); }
      var hasVid = st && st.getVideoTracks().some(function (t) { return t.enabled && t.readyState === 'live'; }) && !(ph === S.me && C.camOff);
      v.style.opacity = hasVid ? 1 : 0; v.style.transform = ph === S.me && C.front ? 'scaleX(-1)' : '';
      var stt = ph === S.me ? '' : C.pcs[ph] ? C.pcs[ph].pc.connectionState : '';
      el.querySelector('.nm').textContent = (ph === S.me ? 'You' : PS.name(ph)) + (stt && stt !== 'connected' ? ' · ' + stt : '');
    });
    box.style.gridTemplateColumns = want.length <= 1 ? '1fr' : '1fr 1fr';
  }
  function leave(remote) {
    if (!C) return; var id = C.id;
    clearInterval(C.beat); clearInterval(C.timer); C.unsubs.forEach(function (u) { try { u(); } catch (e) {} });
    Object.keys(C.pcs).forEach(closePeer); if (C.stream) C.stream.getTracks().forEach(function (t) { t.stop(); });
    var dur = C.start ? Math.round((Date.now() - C.start) / 1000) : 0; C = null;
    $('callScr').classList.remove('on'); renderTiles(); dismissed[id] = 1;
    if (window.PSNative && PSNative.setSpeaker) try { PSNative.setSpeaker(false); PSNative.callEnded && PSNative.callEnded(); } catch (e) {}
    if (remote) return;
    PS.db.runTransaction(function (t) { return t.get(CD()).then(function (d) { var x = d.data(); if (!x || x.id !== id) return; var u = {}; u['members.' + S.me] = firebase.firestore.FieldValue.delete(); var left = liveMembers(x).filter(function (p) { return p !== S.me; }); if (!left.length) u.active = false; t.update(CD(), u); if (!left.length) setTimeout(function () { PS.sendSys('📞 Group call ended' + (dur ? ' · ' + Math.floor(dur / 60) + 'm ' + (dur % 60) + 's' : '')); }, 200); }); }).catch(function () {});
  }
  $('cEnd').onclick = function () { leave(); };
  $('cMute').onclick = function () { if (!C || !C.stream) return; C.muted = !C.muted; C.stream.getAudioTracks().forEach(function (t) { t.enabled = !C.muted; }); this.textContent = C.muted ? 'Unmute' : 'Mute'; };
  $('cCam').onclick = function () { if (!C || !C.stream) return; C.camOff = !C.camOff; C.stream.getVideoTracks().forEach(function (t) { t.enabled = !C.camOff; }); this.textContent = C.camOff ? 'Camera on' : 'Camera'; renderTiles(); };
  $('cSpk').onclick = function () { C && (C.spk = !C.spk); if (window.PSNative && PSNative.setSpeaker) try { PSNative.setSpeaker(!!(C && C.spk)); } catch (e) {} this.textContent = C && C.spk ? 'Earpiece' : 'Speaker'; };
  $('cFlip').onclick = function () {
    if (!C || !C.stream) return; C.front = !C.front;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: C.front ? 'user' : 'environment' } }).then(function (s) {
      var nt = s.getVideoTracks()[0], old = C.stream.getVideoTracks()[0];
      Object.keys(C.pcs).forEach(function (ph) { C.pcs[ph].pc.getSenders().forEach(function (sn) { if (sn.track && sn.track.kind === 'video') sn.replaceTrack(nt); }); });
      if (old) { C.stream.removeTrack(old); old.stop(); } C.stream.addTrack(nt); var v = $('vids').querySelector('[data-ph="' + S.me + '"] video'); if (v) { v.srcObject = null; } renderTiles();
    }).catch(function () { PS.toast('Could not switch camera'); C.front = !C.front; });
  };
  window.addEventListener('beforeunload', function () { if (C) leave(); });
})();
