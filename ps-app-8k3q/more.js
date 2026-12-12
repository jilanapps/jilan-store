// Party Sharty — Plans (RSVP), Hisaab, More, Memories, Treats & ratings, Live location, Polls, Settings
(function () {
  var PS = window.PS, S = PS.S, L = PS.L, $ = function (id) { return document.getElementById(id); }, esc = L.esc, rs = L.rs;
  function G() { return PS.G; }
  function prefs() { try { return JSON.parse(localStorage.getItem('ps_prefs') || '{}'); } catch (e) { return {}; } }
  function setPref(k, v) { var p = prefs(); p[k] = v; localStorage.setItem('ps_prefs', JSON.stringify(p)); }
  var KINDS = ['Treat', 'Trip', 'Cricket', 'Travel', 'Dinner', 'Other'];
  var KICON = { Treat: '🍽️', Trip: '🚗', Cricket: '🏏', Travel: '✈️', Dinner: '🍲', Other: '📌' };

  // ---------- general plans with RSVP ----------
  PS.renderPlansList = function () {
    var today = PS.today(), up = S.plans.filter(function (p) { return p.date >= today; }), past = S.plans.filter(function (p) { return p.date < today; }).reverse().slice(0, 5);
    function card(p) {
      var r = p.rsvp || {}, yes = Object.keys(r).filter(function (k) { return r[k] === 'yes'; }), no = Object.keys(r).filter(function (k) { return r[k] === 'no'; }), mine = r[S.me];
      return '<div class="card"><div class="row" style="border:0;padding:0"><span style="font-size:26px">' + (KICON[p.kind] || '📌') + '</span><div class="grow"><b>' + esc(p.title) + '</b><small>' + esc(p.kind) + ' · ' + PS.fmtDate(p.date) + (p.time ? ' · ' + esc(p.time) : '') + '</small>' + (p.place ? '<small>📍 ' + esc(p.place) + '</small>' : '') + (p.note ? '<small>' + esc(p.note) + '</small>' : '') + '</div></div>' +
        '<div style="margin-top:8px;font-size:13px"><b style="color:var(--ok)">Coming (' + yes.length + '):</b> ' + (yes.map(PS.name).map(esc).join(', ') || '—') + '<br><b style="color:var(--red)">Not coming (' + no.length + '):</b> ' + (no.map(PS.name).map(esc).join(', ') || '—') + '</div>' +
        (p.date >= today ? '<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="' + (mine === 'yes' ? 'btn' : 'btn2') + ' grow" onclick="PS.rsvp(\'' + p.id + '\',\'yes\')">I\'m coming</button><button class="' + (mine === 'no' ? 'btn' : 'btn2') + ' grow" style="' + (mine === 'no' ? 'background:var(--red)' : '') + '" onclick="PS.rsvp(\'' + p.id + '\',\'no\')">Not coming</button>' + (p.place ? '<button class="btn2" onclick="PS.open(PS.L.mapsUrl(' + esc(JSON.stringify(p.place)) + '))">Map</button>' : '') + (p.by === S.me ? '<button class="btn2" onclick="PS.delPlan(\'' + p.id + '\')">Delete</button>' : '') + '</div>' : '') + '</div>';
    }
    $('plansList').innerHTML = (up.map(card).join('') || '<div class="card muted">No upcoming plans.</div>') + (past.length ? '<h2>Past plans</h2>' + past.map(card).join('') : '');
  };
  $('btnNewPlan').onclick = function () {
    PS.modal('<b>New plan</b><label style="display:block;margin-top:10px">Type</label><select id="npK">' + KINDS.map(function (k) { return '<option>' + k + '</option>'; }).join('') + '</select>' +
      '<label>Title</label><input id="npT" maxlength="60" placeholder="e.g. Sunday cricket match"><label>Place</label><input id="npP" maxlength="80" placeholder="e.g. Sports ground"><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label>Date</label><input id="npD" type="date" value="' + L.addDays(PS.today(), 1) + '"></div><div><label>Time</label><input id="npTm" type="time" value="17:00"></div></div><label>Note</label><input id="npN" maxlength="150" placeholder="optional">' +
      '<div style="display:flex;gap:8px"><button class="btn2 grow" onclick="PS.closeModal()">Back</button><button class="btn grow" onclick="PS.savePlan()">Create</button></div>');
  };
  PS.savePlan = function () {
    var p = { kind: $('npK').value, title: $('npT').value.trim().slice(0, 60), place: $('npP').value.trim().slice(0, 80), date: $('npD').value, time: $('npTm').value, note: $('npN').value.trim().slice(0, 150), rsvp: {}, by: S.me, at: PS.ts() };
    if (!p.title) p.title = p.kind; if (!p.date) return PS.toast('Choose a date');
    p.rsvp[S.me] = 'yes';
    G().collection('plans').add(p).then(function () { PS.closeModal(); PS.sendSys(PS.name(S.me) + ' made a plan: ' + (KICON[p.kind] || '') + ' ' + p.title + ' · ' + PS.fmtDate(p.date) + ' ' + p.time + '. Open Plans to say if you are coming.'); }).catch(PS.err);
  };
  PS.rsvp = function (id, v) { var u = {}; u['rsvp.' + S.me] = v; G().collection('plans').doc(id).update(u).catch(PS.err); };
  PS.delPlan = function (id) { if (confirm('Delete this plan?')) G().collection('plans').doc(id).delete().catch(PS.err); };

  // ---------- Hisaab ----------
  PS.renderers.hisaab = function () {
    var debts = L.netDebts(S.ledger), net = L.myNet(debts, S.me);
    $('hsMe').textContent = (net < 0 ? '-' : '') + rs(Math.abs(net)); $('hsMe').style.color = net > 0 ? 'var(--ok)' : net < 0 ? 'var(--red)' : '';
    $('hsMeInfo').textContent = net > 0 ? 'Friends owe you' : net < 0 ? 'You owe friends' : 'All settled';
    $('hsDebts').innerHTML = debts.map(function (d) { var involved = d.debtor === S.me || d.creditor === S.me; return '<div class="row">' + PS.av(d.debtor) + '<div class="grow"><b>' + esc(PS.name(d.debtor)) + '</b> owes <b>' + esc(PS.name(d.creditor)) + '</b><small>' + rs(d.amt) + '</small></div>' + (involved ? '<button class="btn2" onclick="PS.settle(\'' + d.debtor + '\',\'' + d.creditor + '\',' + d.amt + ')">Settle</button>' : '') + '</div>'; }).join('') || '<div class="muted">No udhaar. Sab hisaab barabar 👍</div>';
    $('hsList').innerHTML = S.ledger.slice(0, 40).map(function (e) {
      var txt = e.type === 'settle' ? esc(PS.name(e.from)) + ' paid back ' + esc(PS.name(e.to)) : esc(PS.name(e.from)) + ' paid for ' + esc(PS.name(e.to));
      return '<div class="card" style="margin-top:8px;padding:10px 14px"><div class="row" style="border:0;padding:0"><div class="grow"><b>' + txt + '</b><small>' + (e.note ? esc(e.note) + ' · ' : '') + PS.fmtDate(e.date) + '</small></div><b>' + rs(e.amt) + '</b>' + (e.addedBy === S.me ? '<button class="btn2" style="margin-left:6px;padding:6px 9px" onclick="PS.delLedger(\'' + e.id + '\')">×</button>' : '') + '</div></div>';
    }).join('');
  };
  function personOpts(sel) { return S.people.map(function (p) { return '<option value="' + p.phone + '"' + (p.phone === sel ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join(''); }
  $('btnLend').onclick = function () {
    var other = (S.people.find(function (p) { return p.phone !== S.me; }) || {}).phone;
    PS.modal('<b>Add hisaab</b><label style="display:block;margin-top:10px">Who paid?</label><select id="lgF">' + personOpts(S.me) + '</select><label>Paid for whom? (they owe)</label><select id="lgT">' + personOpts(other) + '</select>' +
      '<div class="switch" style="margin:4px 0 8px"><span>Split among everyone instead</span><input type="checkbox" id="lgAll" style="width:auto;margin:0"></div>' +
      '<label>Amount (Rs)</label><input id="lgA" type="number" inputmode="numeric"><label>Note</label><input id="lgN" maxlength="80" placeholder="e.g. Petrol, tea, cinema">' +
      '<div style="display:flex;gap:8px"><button class="btn2 grow" onclick="PS.closeModal()">Back</button><button class="btn grow" onclick="PS.saveLedger()">Save</button></div><small class="muted" style="display:block;margin-top:6px">Record only. No money moves through the app.</small>');
  };
  PS.saveLedger = function () {
    var f = $('lgF').value, t = $('lgT').value, a = Math.round(+$('lgA').value || 0), note = $('lgN').value.trim().slice(0, 80), all = $('lgAll').checked;
    if (a <= 0) return PS.toast('Enter amount');
    var batch = PS.db.batch(), base = { type: 'lend', from: f, note: note, date: PS.today(), addedBy: S.me, at: PS.ts() };
    if (all) { var share = Math.round(a / S.people.length); S.people.forEach(function (p) { if (p.phone !== f) batch.set(G().collection('ledger').doc(), Object.assign({}, base, { to: p.phone, amt: share, note: (note ? note + ' ' : '') + '(split)' })); }); }
    else { if (f === t) return PS.toast('Choose two different friends'); batch.set(G().collection('ledger').doc(), Object.assign({}, base, { to: t, amt: a })); }
    batch.commit().then(function () { PS.closeModal(); PS.toast('Saved'); }).catch(PS.err);
  };
  PS.settle = function (debtor, creditor, amt) {
    var a = prompt(PS.name(debtor) + ' paid ' + PS.name(creditor) + ' how much? (Rs)', amt); if (a === null) return; a = Math.round(+a || 0); if (a <= 0) return;
    G().collection('ledger').add({ type: 'settle', from: debtor, to: creditor, amt: a, note: 'Settle up', date: PS.today(), addedBy: S.me, at: PS.ts() }).then(function () { PS.sendSys('💸 ' + PS.name(debtor) + ' settled ' + rs(a) + ' with ' + PS.name(creditor)); }).catch(PS.err);
  };
  PS.delLedger = function (id) { if (confirm('Delete this entry?')) G().collection('ledger').doc(id).delete().catch(PS.err); };

  // ---------- More ----------
  var TILES = [['album', '📸', 'Memories', 'Party photos by date'], ['games', '🎲', 'Games', 'Ludo, Quiz, Truth or Dare'], ['hist', '⭐', 'Treats & ratings', 'History and best treat'], ['loc', '📍', 'Live location', 'Only on party day'], ['polls', '📊', 'Polls', 'Ask the group anything'], ['set', '⚙️', 'Settings', 'Name, birthday, dark mode']];
  PS.renderers.more = function () { $('moreTiles').innerHTML = TILES.map(function (t) { return '<div class="tile2" onclick="PS.tab(\'' + t[0] + '\')"><div style="font-size:28px">' + t[1] + '</div><b>' + t[2] + '</b><small>' + t[3] + '</small></div>'; }).join(''); };

  // ---------- Memories / album ----------
  PS.renderers.album = function () {
    $('albCount').textContent = S.photos.length + ' photo' + (S.photos.length === 1 ? '' : 's');
    var otd = L.onThisDay(S.photos, PS.today());
    $('otd').innerHTML = otd.length ? '<div class="card hero" style="background:linear-gradient(135deg,#7c3aed,#db2777)"><b>✨ On this day</b><small style="display:block">' + otd.length + ' photo' + (otd.length > 1 ? 's' : '') + ' from ' + (+PS.today().slice(0, 4) - +otd[0].date.slice(0, 4)) + ' year(s) ago</small><div class="grid3">' + otd.slice(0, 6).map(th).join('') + '</div></div>' : '';
    var groups = L.groupByDate(S.photos);
    $('album').innerHTML = groups.map(function (g) { return '<h2>' + PS.fmtDate(g.date) + '</h2><div class="grid3" style="margin-top:6px">' + g.items.map(th).join('') + '</div>'; }).join('') || '<div class="card muted">No photos yet. Add party photos and everyone in the group will see them.</div>';
  };
  function th(p) { return '<img src="' + p.thumb + '" alt="" loading="lazy" onclick="PS.openPhoto(\'' + p.id + '\')">'; }
  PS.openPhoto = function (id) {
    var p = S.photos.find(function (x) { return x.id === id; }); if (!p) return;
    var del = p.by === S.me ? function () { if (confirm('Delete this photo?')) { G().collection('photoFull').doc(id).delete().catch(function () {}); G().collection('photos').doc(id).delete().then(function () { history.back(); }).catch(PS.err); } } : null;
    PS.viewImg(p.thumb, 'by ' + PS.name(p.by) + ' · ' + PS.fmtDate(p.date), del);
    G().collection('photoFull').doc(id).get().then(function (d) { if (d.exists && $('viewer').classList.contains('on')) $('vImg').src = d.data().data; }).catch(function () {});
  };
  $('btnAddPhoto').onclick = function () { $('fileAlbum').click(); };
  $('fileAlbum').onchange = function () {
    var files = [].slice.call(this.files).slice(0, 10); this.value = ''; if (!files.length) return;
    var done = 0, fail = 0; PS.toast('Uploading ' + files.length + ' photo(s)...');
    files.forEach(function (f) {
      var dt = f.lastModified ? L.localDate(new Date(f.lastModified)) : PS.today(); if (dt > PS.today()) dt = PS.today();
      PS.compress(f, 1600, 750000, function (full) {
        PS.compress(f, 360, 40000, function (thumb) {
          if (!full || !thumb) { fail++; return fin(); }
          var ref = G().collection('photos').doc();
          ref.set({ thumb: thumb, by: S.me, date: dt, at: PS.ts() }).then(function () { return G().collection('photoFull').doc(ref.id).set({ data: full, by: S.me }); }).then(function () { done++; fin(); }).catch(function () { fail++; fin(); });
        });
      });
    });
    function fin() { if (done + fail < files.length) return; PS.toast(done + ' photo(s) added' + (fail ? ', ' + fail + ' failed' : '')); if (done) PS.sendSys('📸 ' + PS.name(S.me) + ' added ' + done + ' photo(s) to Memories'); }
  };

  // ---------- Treats & ratings ----------
  PS.renderers.hist = function () {
    var tot = 0, per = {}; S.treats.forEach(function (t) { tot += +t.amt || 0; per[t.by] = (per[t.by] || 0) + (+t.amt || 0); });
    $('hTotal').textContent = rs(tot); $('hCount').textContent = S.treats.length + ' treats';
    $('hPer').innerHTML = S.people.map(function (p) { return '<div class="row" style="padding:5px 0">' + PS.av(p.phone, 28) + '<div class="grow">' + esc(p.name) + '</div><b>' + rs(per[p.phone] || 0) + '</b></div>'; }).join('');
    var best = L.bestTreats(S.treats).slice(0, 3), hosts = L.hostRanking(S.treats, S.people);
    $('hBest').innerHTML = (best.length ? best.map(function (t, i) { return '<div class="row"><span style="font-size:20px">' + ['🥇', '🥈', '🥉'][i] + '</span><div class="grow"><b>' + esc(t.place) + '</b><small>' + esc(PS.name(t.by)) + ' · ' + PS.fmtDate(t.date) + '</small></div>' + PS.stars(L.avgRating(t)) + '</div>'; }).join('') : '<div class="muted">Rate treats below to see the best treat.</div>') +
      (hosts.length ? '<div style="margin-top:8px"><b>Best host:</b> ' + esc(hosts[0].p.name) + ' (' + hosts[0].avg.toFixed(1) + ' ★)</div>' : '');
    $('hist').innerHTML = S.treats.map(function (t) {
      var my = (t.ratings || {})[S.me] || 0, avg = L.avgRating(t), n = Object.keys(t.ratings || {}).length;
      return '<div class="card"><div class="row" style="border:0;padding:0">' + PS.av(t.by) + '<div class="grow"><b>' + esc(PS.name(t.by)) + ' gave a treat</b><small>' + esc(t.place) + ' · ' + PS.fmtDate(t.date) + '</small></div><b>' + rs(t.amt) + '</b></div>' +
        '<div class="switch" style="margin-top:6px"><span><small class="muted">Your rating</small><br>' + PS.stars(my, 'PS.rate_' + t.id.replace(/[^A-Za-z0-9]/g, '')) + '</span><span style="text-align:right"><small class="muted">Average (' + n + ')</small><br><b>' + (avg ? avg.toFixed(1) + ' ★' : '—') + '</b></span></div>' +
        (t.by === S.me || t.addedBy === S.me ? '<button class="btn2" style="margin-top:6px;padding:6px 10px" onclick="PS.delTreat(\'' + t.id + '\')">Delete</button>' : '') + '</div>';
    }).join('') || '<div class="card muted">No treats recorded yet.</div>';
    S.treats.forEach(function (t) { PS['rate_' + t.id.replace(/[^A-Za-z0-9]/g, '')] = function (v) { var u = {}; u['ratings.' + S.me] = v; G().collection('treats').doc(t.id).update(u).catch(PS.err); }; });
  };
  PS.delTreat = function (id) { if (confirm('Delete this treat from history?')) G().collection('treats').doc(id).delete().catch(PS.err); };

  // ---------- Live location (foreground only, party day only) ----------
  var watchId = null, lastSent = 0;
  PS.partyToday = function () { var t = PS.today(); if (S.plan && S.plan.date === t) return S.plan.time || '20:00'; var p = S.plans.find(function (x) { return x.date === t; }); return p ? (p.time || '18:00') : null; };
  PS.locUntil = function () { var t = PS.today(); var d = t.split('-'); return new Date(+d[0], +d[1] - 1, +d[2], 23, 59, 0).getTime(); };
  function locOff(silent) {
    if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId); watchId = null; setPref('locOn', false);
    G().collection('people').doc(S.me).update({ loc: firebase.firestore.FieldValue.delete() }).catch(function () {});
    if (!silent) PS.toast('Location sharing off'); PS.render('loc');
  }
  function locOn() {
    if (!PS.partyToday()) return PS.toast('Live location works only on a party day');
    if (!navigator.geolocation) return PS.toast('Location not supported');
    if (PS.N && PS.N.askLocation) try { PS.N.askLocation(); } catch (e) {}
    setPref('locOn', PS.today());
    watchId = navigator.geolocation.watchPosition(function (pos) {
      if (Date.now() > PS.locUntil()) return locOff(true);
      if (Date.now() - lastSent < 25000) return; lastSent = Date.now();
      G().collection('people').doc(S.me).update({ loc: { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: Math.round(pos.coords.accuracy || 0), at: Date.now(), until: PS.locUntil() } }).catch(function () {});
    }, function (e) { PS.toast(e.code === 1 ? 'Location permission denied' : 'Could not get location'); if (e.code === 1) locOff(true); }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 30000 });
    PS.render('loc');
  }
  PS.locTick = function () { var on = prefs().locOn; if (on && on !== PS.today()) locOff(true); else if (on === PS.today() && watchId === null && S.me) locOn(); };
  setInterval(function () { if (watchId !== null && Date.now() > PS.locUntil()) locOff(true); if (PS.cur === 'loc') PS.render('loc'); }, 30000);
  PS.renderers.loc = function () {
    var party = PS.partyToday(), on = watchId !== null;
    $('locMine').innerHTML = '<div class="switch"><div><b>Share my location</b><br><small class="muted">' + (party ? 'Party today at ' + esc(party) + '. Turns off at midnight.' : 'Available only on a party day (treat or plan today).') + '</small></div><button class="' + (on ? 'btn' : 'btn2') + '" ' + (!party && !on ? 'disabled' : '') + ' onclick="PS.locToggle()">' + (on ? 'On' : 'Off') + '</button></div>';
    var now = Date.now();
    $('locList').innerHTML = S.people.filter(function (p) { return p.phone !== S.me; }).map(function (p) {
      var l = p.loc, live = l && l.until > now && now - l.at < 15 * 60e3;
      return '<div class="row">' + PS.av(p.phone) + '<div class="grow"><b>' + esc(p.name) + '</b><small>' + (live ? 'Updated ' + Math.max(0, Math.round((now - l.at) / 60000)) + ' min ago' : l && l.until > now ? 'Last seen ' + Math.round((now - l.at) / 60000) + ' min ago' : 'Not sharing') + '</small></div>' + (l && l.until > now ? '<button class="btn2" onclick="PS.open(\'https://www.google.com/maps/search/?api=1&query=' + l.lat + ',' + l.lng + '\')">Map</button>' : '') + '</div>';
    }).join('');
  };
  PS.locToggle = function () { if (watchId !== null) locOff(); else locOn(); };

  // ---------- Polls page ----------
  PS.renderers.polls = function () { $('pollList').innerHTML = S.polls.map(function (p) { return '<div class="poll card" style="margin-top:10px">' + PS.pollHTML(p.id) + (p.by === S.me ? '<button class="btn2" style="margin-top:8px;padding:6px 10px" onclick="PS.delPoll(\'' + p.id + '\')">Delete</button>' : '') + '</div>'; }).join('') || '<div class="card muted">No polls yet.</div>'; };
  $('btnPoll2').onclick = function () { PS.newPoll(); };
  PS.delPoll = function (id) { if (!confirm('Delete this poll?')) return; G().collection('polls').doc(id).delete().catch(PS.err); G().collection('msgs').where('pollId', '==', id).get().then(function (q) { q.forEach(function (d) { d.ref.delete(); }); }).catch(function () {}); };

  // ---------- Settings ----------
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  $('sBM').innerHTML = '<option value="">Month</option>' + MONTHS.map(function (m, i) { return '<option value="' + L.pad(i + 1) + '">' + m + '</option>'; }).join('');
  $('sBD').innerHTML = '<option value="">Day</option>' + Array.from({ length: 31 }, function (_, i) { return '<option value="' + L.pad(i + 1) + '">' + (i + 1) + '</option>'; }).join('');
  PS.renderers.set = function () {
    var me = PS.person(S.me) || {}, p = prefs();
    if (document.activeElement !== $('sName')) $('sName').value = me.name || '';
    if (me.bday) { $('sBM').value = me.bday.slice(0, 2); $('sBD').value = me.bday.slice(3); }
    $('sDark').checked = !!p.dark; $('sRem').checked = p.rem !== false; $('sBRem').checked = p.brem !== false; $('sMsgN').checked = p.msgn !== false;
    $('members').innerHTML = S.people.map(function (x) { return '<div class="row">' + PS.av(x.phone) + '<div class="grow"><b>' + esc(x.name) + (x.phone === S.me ? ' (you)' : '') + '</b><small>' + (x.joined ? 'Joined' : 'Not joined yet') + (x.bday ? ' · Birthday ' + +x.bday.slice(3) + ' ' + MONTHS[+x.bday.slice(0, 2) - 1] : '') + '</small></div></div>'; }).join('');
  };
  $('sSave').onclick = function () {
    var nm = $('sName').value.trim(), m = $('sBM').value, d = $('sBD').value, u = {};
    if (nm) u.name = nm.slice(0, 30);
    if (m && d) { var dim = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][+m - 1]; if (+d > dim) return PS.toast('Invalid date'); u.bday = m + '-' + d; }
    G().collection('people').doc(S.me).update(u).then(function () { PS.toast('Saved'); }).catch(PS.err);
  };
  $('sDark').onchange = function () { setPref('dark', this.checked); document.body.classList.toggle('dark', this.checked); };
  $('sRem').onchange = function () { setPref('rem', this.checked); PS.scheduleTreat(); PS.schedulePlans(); };
  $('sBRem').onchange = function () { setPref('brem', this.checked); PS.scheduleBirthdays(); };
  $('sMsgN').onchange = function () { setPref('msgn', this.checked); };
  $('sTest').onclick = function () { if (!window.PSNative) return PS.toast('Notifications work in the Android app'); PS.notify('test' + Date.now(), 'Party Sharty', 'Notifications are working 🎉'); PS.schedule(L.notifId('test', 1), Date.now() + 60000, 'Party Sharty', 'Scheduled reminder test — 1 minute 🎉'); PS.toast('Now + one more in 1 minute'); };
  PS.N = window.PSNative || null;
  document.body.classList.toggle('dark', !!prefs().dark);
})();
