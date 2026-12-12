// Party Sharty — chat, voice notes, photos in chat, polls, pinned notes
(function () {
  var PS = window.PS, S = PS.S, L = PS.L, $ = function (id) { return document.getElementById(id); }, esc = L.esc;
  var rendered = {}, firstLoad = true;
  S.unread = 0; S.latestMs = 0;
  function M() { return PS.G.collection('msgs'); }
  PS.renderUnread = function () { var u = $('unread'); u.style.display = S.unread ? 'block' : 'none'; u.textContent = S.unread > 9 ? '9+' : S.unread; };

  function bubble(id, m) {
    var mine = m.by === S.me, t = PS.hm(PS.ms(m.at)), d = document.createElement('div');
    d.dataset.id = id; d.dataset.ms = PS.ms(m.at);
    if (m.type === 'sys') { d.className = 'sys'; d.innerHTML = esc(m.text) + (m.kind === 'treatpoll' ? '<div class="poll" data-treatpoll="1" style="text-align:left;color:var(--text)">' + PS.treatPollHTML() + '</div>' : ''); return d; }
    if (m.type === 'poll') { d.className = 'poll'; d.dataset.poll = m.pollId; d.innerHTML = PS.pollHTML(m.pollId); addPress(d, function () { pollMenu(id, m); }); return d; }
    d.className = 'msg ' + (mine ? 'me' : 'them');
    var body = '';
    if (m.type === 'voice') body = '<audio controls preload="none" src="' + m.data + '"></audio><small class="t">Voice ' + (m.dur || 0) + 's</small>';
    else if (m.type === 'image') body = '<img src="' + m.data + '" alt="photo" onclick="PS.viewImg(this.src)">' + (m.text ? '<div>' + esc(m.text) + '</div>' : '');
    else body = esc(m.text).replace(/(https?:\/\/[^\s<]+)/g, '<a href="#" onclick="PS.open(\'$1\');return false" style="color:inherit">$1</a>');
    d.innerHTML = (mine ? '' : '<small class="w">' + esc(PS.name(m.by)) + '</small>') + body + '<span class="t">' + t + '</span>';
    d.addEventListener('contextmenu', function (e) { e.preventDefault(); msgMenu(id, m); });
    var pt; d.addEventListener('touchstart', function () { pt = setTimeout(function () { msgMenu(id, m); }, 600); }, { passive: true });
    d.addEventListener('touchend', function () { clearTimeout(pt); }); d.addEventListener('touchmove', function () { clearTimeout(pt); }, { passive: true });
    return d;
  }
  function addPress(d, fn) {
    d.addEventListener('contextmenu', function (e) { e.preventDefault(); fn(); });
    var pt; d.addEventListener('touchstart', function () { pt = setTimeout(fn, 600); }, { passive: true });
    d.addEventListener('touchend', function () { clearTimeout(pt); }); d.addEventListener('touchmove', function () { clearTimeout(pt); }, { passive: true });
  }
  function pollMenu(id, m) {
    var p = S.polls.find(function (x) { return x.id === m.pollId; });
    PS.modal('<b>Poll</b><div class="muted" style="margin:6px 0 12px">' + esc(p ? p.q : 'Poll') + '</div>' +
      (m.by === S.me ? '<button class="btn2 full" style="color:var(--red)" onclick="PS.delPollMsg(\'' + id + '\',\'' + m.pollId + '\')">Delete poll</button>' : '<div class="muted">Only ' + esc(PS.name(m.by)) + ' can delete this poll.</div>') +
      '<button class="btn full" style="margin-top:8px" onclick="PS.closeModal()">Close</button>');
  }
  PS.delPollMsg = function (mid, pid) { if (!confirm('Delete this poll?')) return; PS.G.collection('polls').doc(pid).delete().catch(function () {}); M().doc(mid).delete().then(PS.closeModal).catch(PS.err); };
  function msgMenu(id, m) {
    PS.modal('<b>Message</b><div class="muted" style="margin:6px 0 12px">' + esc((m.text || (m.type === 'voice' ? 'Voice note' : 'Photo')).slice(0, 120)) + '</div>' +
      (m.type === 'text' ? '<button class="btn2 full" onclick="PS.pinText(' + esc(JSON.stringify(m.text)) + ');PS.closeModal()">Pin to top</button>' : '') +
      (m.by === S.me ? '<button class="btn2 full" style="margin-top:8px;color:var(--red)" onclick="PS.delMsg(\'' + id + '\')">Delete</button>' : '') +
      '<button class="btn full" style="margin-top:8px" onclick="PS.closeModal()">Close</button>');
  }
  PS.delMsg = function (id) { M().doc(id).delete().then(PS.closeModal).catch(PS.err); };

  PS.listenChat = function () {
    M().orderBy('at', 'desc').limit(150).onSnapshot({ includeMetadataChanges: false }, function (q) {
      var box = $('chat'), atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120, newOnes = [];
      q.docChanges().forEach(function (ch) {
        var id = ch.doc.id, m = ch.doc.data(); if (m.type !== 'sys') { var _ms = PS.ms(m.at); if (_ms > S.latestMs) S.latestMs = _ms; }
        if (ch.type === 'removed') { if (rendered[id]) { rendered[id].remove(); delete rendered[id]; } return; }
        var el = bubble(id, m);
        if (rendered[id]) { if (ch.type === 'modified' && !rendered[id].querySelector('audio')) { rendered[id].replaceWith(el); rendered[id] = el; } return; }
        rendered[id] = el; newOnes.push(el);
        if (!firstLoad && m.by && m.by !== S.me && m.type !== 'sys') {
          if (PS.cur !== 'chat' || PS.isBg()) { S.unread++; PS.renderUnread(); }
          var pr = JSON.parse(localStorage.getItem('ps_prefs') || '{}');
          if (pr.msgn !== false && PS.isBg()) PS.notify(id, PS.name(m.by), m.type === 'voice' ? '🎤 Voice note' : m.type === 'image' ? '📷 Photo' : m.type === 'poll' ? '📊 New poll' : (m.text || '').slice(0, 100));
        }
      });
      if (PS.markRead) setTimeout(PS.markRead, 400);
      newOnes.forEach(function (el) {
        var ms = +el.dataset.ms, kids = box.children, i = kids.length - 1;
        while (i >= 0 && +kids[i].dataset.ms > ms) i--;
        box.insertBefore(el, kids[i + 1] || null);
      });
      if (firstLoad) { var seen = +localStorage.getItem('ps_lastSeen') || 0; q.docs.forEach(function (d) { var m = d.data(); if (m.by !== S.me && PS.ms(m.at) > seen && m.type !== 'sys') S.unread++; }); if (PS.cur === 'chat') S.unread = 0; PS.renderUnread(); }
      firstLoad = false; PS.markRead(); PS.renderSeen();
      if (atBottom || newOnes.some(function (e) { return e.classList.contains('me'); })) box.scrollTop = box.scrollHeight;
    }, PS.err);
  };
  PS.refreshPolls = function () {
    document.querySelectorAll('#chat [data-poll]').forEach(function (e) { e.innerHTML = PS.pollHTML(e.dataset.poll); });
    if (PS.cur === 'polls') PS.render('polls');
  };
  PS.refreshTreatPolls = function () { document.querySelectorAll('#chat [data-treatpoll]').forEach(function (e) { e.innerHTML = PS.treatPollHTML(); }); };
  var _ra = PS.renderAll; PS.renderAll = function () { _ra(); PS.refreshTreatPolls(); };

  PS.send = function (m) { m.by = S.me; m.at = PS.ts(); return M().add(m).catch(PS.err); };
  PS.sendText = function (t) { t = String(t || '').trim(); if (!t) return; return PS.send({ type: 'text', text: t.slice(0, 1000) }); };
  PS.sendSys = function (t, kind) { var m = { type: 'sys', text: t }; if (kind) m.kind = kind; return PS.send(m); };
  $('btnSend').onclick = function () { var v = $('txt').value; $('txt').value = ''; PS.sendText(v); $('txt').focus(); };
  $('txt').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('btnSend').click(); });

  // ---- voice notes ----
  var rec = null, chunks = [], recStart = 0, recTimer;
  $('btnMic').onclick = function () {
    if (rec) { rec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) return PS.toast('Voice notes not supported on this phone');
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
      var opts = { audioBitsPerSecond: 24000 }; if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) opts.mimeType = 'audio/webm;codecs=opus';
      rec = new MediaRecorder(st, opts); chunks = []; recStart = Date.now();
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        clearTimeout(recTimer); st.getTracks().forEach(function (t) { t.stop(); });
        var dur = Math.round((Date.now() - recStart) / 1000); $('btnMic').classList.remove('rec'); $('recInfo').style.display = 'none'; rec = null;
        if (dur < 1) return PS.toast('Too short');
        var blob = new Blob(chunks, { type: chunks[0] ? chunks[0].type : 'audio/webm' }), fr = new FileReader();
        fr.onload = function () { if (fr.result.length > 900000) return PS.toast('Voice note too long'); PS.send({ type: 'voice', data: fr.result, dur: dur }); };
        fr.readAsDataURL(blob);
      };
      rec.start(); $('btnMic').classList.add('rec'); $('recInfo').style.display = 'block';
      recTimer = setTimeout(function () { if (rec) rec.stop(); }, 60000);
    }).catch(function () { PS.toast('Microphone permission needed'); });
  };

  // ---- images ----
  PS.compress = function (file, maxDim, maxLen, cb) {
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var w = img.width, h = img.height, sc = Math.min(1, maxDim / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.round(w * sc); c.height = Math.round(h * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      var q = 0.8, out = c.toDataURL('image/jpeg', q);
      while (out.length > maxLen && q > 0.3) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      URL.revokeObjectURL(url); cb(out.length <= maxLen ? out : null, c.width, c.height);
    };
    img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    img.src = url;
  };
  $('btnPhotoChat').onclick = function () { $('fileChat').click(); };
  $('fileChat').onchange = function () { var f = this.files[0]; this.value = ''; if (!f) return; PS.toast('Sending photo...'); PS.compress(f, 1280, 600000, function (d) { if (!d) return PS.toast('Photo could not be sent'); PS.send({ type: 'image', data: d }); }); };
  PS.viewImg = function (src, info, delFn) { $('vImg').src = src; $('vInfo').textContent = info || ''; $('vDel').style.display = delFn ? 'inline-block' : 'none'; $('vDel').onclick = delFn || null; $('viewer').classList.add('on'); history.pushState({ p: PS.cur }, ''); };
  $('vClose').onclick = function () { history.back(); };

  // ---- polls ----
  PS.pollHTML = function (id) {
    var p = S.polls.find(function (x) { return x.id === id; }); if (!p) return '<div class="muted">Poll</div>';
    var c = {}, tot = 0; p.opts.forEach(function (o) { c[o.id] = 0; }); Object.keys(p.votes || {}).forEach(function (k) { if (p.votes[k] in c) { c[p.votes[k]]++; tot++; } });
    return '<b>📊 ' + esc(p.q) + '</b><br><small class="muted">by ' + esc(PS.name(p.by)) + ' · ' + tot + ' vote' + (tot === 1 ? '' : 's') + '</small>' + p.opts.map(function (o) {
      var mine = p.votes && p.votes[S.me] === o.id, who = Object.keys(p.votes || {}).filter(function (k) { return p.votes[k] === o.id; }).map(PS.name).join(', ');
      return '<button class="opt" onclick="PS.pollVote(\'' + id + '\',\'' + o.id + '\')"><i style="width:' + Math.round(c[o.id] / (tot || 1) * 100) + '%"></i><span>' + esc(o.t) + ' — ' + c[o.id] + (mine ? ' ✓' : '') + (who ? '<br><small class="muted">' + esc(who) + '</small>' : '') + '</span></button>';
    }).join('');
  };
  PS.pollVote = function (id, oid) { var u = {}; u['votes.' + S.me] = oid; PS.G.collection('polls').doc(id).update(u).catch(PS.err); };
  PS.newPoll = function () {
    PS.modal('<b>New poll</b><label style="display:block;margin-top:10px">Question</label><input id="npQ" maxlength="120" placeholder="e.g. Kal cricket khelein?">' +
      '<label>Options</label>' + [1, 2, 3, 4].map(function (i) { return '<input class="npO" maxlength="50" placeholder="Option ' + i + (i > 2 ? ' (optional)' : '') + '"' + (i === 1 ? ' value="Yes"' : i === 2 ? ' value="No"' : '') + '>'; }).join('') +
      '<div style="display:flex;gap:8px"><button class="btn2 grow" onclick="PS.closeModal()">Back</button><button class="btn grow" onclick="PS.savePoll()">Send poll</button></div>');
  };
  PS.savePoll = function () {
    var q = $('npQ').value.trim(), opts = [].slice.call(document.querySelectorAll('.npO')).map(function (e) { return e.value.trim(); }).filter(Boolean);
    if (!q) return PS.toast('Write a question'); if (opts.length < 2) return PS.toast('At least 2 options');
    if (PS._pollBusy) return; PS._pollBusy = true; setTimeout(function () { PS._pollBusy = false; }, 4000);
    PS.G.collection('polls').add({ q: q, opts: opts.map(function (t, i) { return { id: 'o' + i, t: t.slice(0, 50) }; }), votes: {}, by: S.me, at: PS.ts() })
      .then(function (r) { PS.closeModal(); return PS.send({ type: 'poll', pollId: r.id }); }).then(function () { PS.tab('chat'); }).catch(PS.err);
  };
  $('btnPoll').onclick = PS.newPoll;

  // ---- pinned notes ----
  PS.pinText = function (t) { return PS.G.collection('pins').add({ text: String(t).slice(0, 300), by: S.me, at: PS.ts() }).then(function () { PS.toast('Pinned'); }).catch(PS.err); };
  PS.renderPins = function () {
    var b = $('pinBar'); if (!S.pins.length) { b.style.display = 'none'; return; }
    b.style.display = 'block'; b.innerHTML = '<small class="muted">📌 Pinned' + (S.pins.length > 1 ? ' (' + S.pins.length + ')' : '') + '</small><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(S.pins[0].text) + '</div>';
  };
  $('pinBar').onclick = function () { PS.pinsSheet(); };
  PS.pinsSheet = function () {
    PS.modal('<b>📌 Pinned notes</b>' + S.pins.map(function (p) { return '<div class="row"><div class="grow">' + esc(p.text) + '<small>by ' + esc(PS.name(p.by)) + '</small></div><button class="btn2" onclick="PS.unpin(\'' + p.id + '\')">Unpin</button></div>'; }).join('') +
      '<label style="display:block;margin-top:10px">New note</label><input id="pinNew" maxlength="300" placeholder="e.g. Treat Friday 8pm, everyone bring Rs 500">' +
      '<div style="display:flex;gap:8px"><button class="btn2 grow" onclick="PS.closeModal()">Close</button><button class="btn grow" onclick="var v=document.getElementById(\'pinNew\').value.trim();if(v)PS.pinText(v).then(PS.pinsSheet)">Pin</button></div>');
  };
  PS.unpin = function (id) { PS.G.collection('pins').doc(id).delete().then(function () { if (S.pins.length <= 1) PS.closeModal(); else setTimeout(PS.pinsSheet, 300); }).catch(PS.err); };

  // ---------- seen by + online ----------
  function others() { return S.people.filter(function (p) { return p.joined && p.phone !== S.me; }); }
  PS.isOnline = function (p) { return p.seen && Date.now() - PS.ms(p.seen) < 100000; };
  PS.seenText = function (ms, full) {
    var o = others(), seen = o.filter(function (p) { return (p.chatRead || 0) >= ms; });
    if (!o.length) return full ? '<span class="muted">No one else has joined yet</span>' : '';
    if (seen.length === o.length) return '✓✓ Seen by everyone';
    if (!seen.length) return full ? '<span class="muted">✓ Sent · not seen yet</span>' : '✓ Sent';
    return '✓✓ Seen by ' + seen.map(function (p) { return esc(p.name); }).join(', ');
  };
  PS.renderSeen = function () {
    var box = $('chat'); if (!box) return;
    box.querySelectorAll('.seenby').forEach(function (e) { e.remove(); });
    var mine = box.querySelectorAll('.msg.me'), last = mine[mine.length - 1]; if (!last) return;
    var t = PS.seenText(+last.dataset.ms); if (!t) return;
    var d = document.createElement('div'); d.className = 'seenby'; d.dataset.ms = last.dataset.ms; d.innerHTML = t;
    last.parentNode.insertBefore(d, last.nextSibling);
  };
  PS.headSub = function () {
    var o = others(), on = o.filter(PS.isOnline), joined = S.people.filter(function (x) { return x.joined; }).length;
    if (on.length) return '🟢 ' + on.map(function (p) { return p.name; }).join(', ') + ' online';
    var ls = o.filter(function (p) { return p.seen; }).sort(function (a, b) { return PS.ms(b.seen) - PS.ms(a.seen); })[0];
    if (ls) { var ms = PS.ms(ls.seen), d = new Date(ms), today = new Date().toDateString() === d.toDateString(); return ls.name + ' last seen ' + (today ? 'today ' : PS.fmtDate(L.localDate(d)) + ' ') + PS.hm(ms); }
    return (S.people.length || 4) + ' friends · ' + joined + ' joined';
  };
  PS.markRead = function () {
    if (!S.me || PS.cur !== 'chat' || PS.isBg() || !S.latestMs) return;
    var me = S.people.filter(function (p) { return p.phone === S.me; })[0];
    if (me && (me.chatRead || 0) >= S.latestMs) return;
    PS.G.collection('people').doc(S.me).set({ chatRead: S.latestMs }, { merge: true }).catch(function () {});
  };
  PS.ping = function () { if (!S.me || PS.isBg()) return; PS.G.collection('people').doc(S.me).set({ seen: PS.ts() }, { merge: true }).catch(function () {}); };
  var _l = PS.listenChat; PS.listenChat = function () { _l(); PS.ping(); };
  setInterval(function () { PS.ping(); PS.markRead(); var g = $('gsub'); if (g && S.me) g.textContent = PS.headSub(); }, 45000);
  setInterval(function () { var g = $('gsub'); if (g && S.me) g.textContent = PS.headSub(); PS.renderSeen(); }, 15000);
  setTimeout(PS.ping, 1500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { PS.ping(); PS.markRead(); } });
  var _t = PS.tab; PS.tab = function (p, n) { var r = _t.apply(this, arguments); if (p === 'chat') setTimeout(PS.markRead, 300); return r; };
})();
