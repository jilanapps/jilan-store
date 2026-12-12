// Party Sharty — Home, treat plan, chanda, bill split, reminders
(function () {
  var PS = window.PS, S = PS.S, L = PS.L, $ = function (id) { return document.getElementById(id); }, esc = L.esc, rs = L.rs;

  PS.orderNext = function () { var o = L.turnOrder(S.people, S.treats), n = (S.nextBy && S.nextBy.by && !S.treats.some(function (t) { return t.by === S.nextBy.by && t.date >= (S.nextBy.since || ''); })) ? S.nextBy.by : null; if (n) { var i = o.findIndex(function (x) { return x.phone === n; }); if (i > 0) o.unshift(o.splice(i, 1)[0]); } return o; };
  PS.nextHost = function () { if (S.plan && S.plan.by) return S.plan.by; if (S.nextBy && S.nextBy.by && !S.treats.some(function (t) { return t.by === S.nextBy.by && t.date >= (S.nextBy.since || ''); })) return S.nextBy.by; var o = L.turnOrder(S.people, S.treats); return o.length ? o[0].phone : null; };

  PS.renderers.home = function () {
    var nx = PS.nextHost(), ld = nx ? L.lastTreat(nx, S.treats) : null;
    $('nextName').textContent = nx ? (nx === S.me ? 'You (' + PS.name(nx) + ')' : PS.name(nx)) : '—';
    $('nextInfo').textContent = !nx ? '' : ld ? 'Last treat ' + L.daysBetween(ld, PS.today()) + ' days ago' : 'Has not given a treat yet';
    var P = S.plan, h = '';
    if (P) {
      var top = L.leading(P);
      h = '<div class="row" style="border:0;padding:0"><div class="grow"><b>Upcoming treat</b><small>' + esc(PS.name(P.by)) + ' · ' + PS.fmtDate(P.date) + ' at ' + esc(P.time) + '</small>' +
        (top ? '<small>Leading: ' + esc(top.place.name) + ' (' + top.votes + ' vote' + (top.votes === 1 ? '' : 's') + ')</small>' : '') + '</div><button class="btn2" onclick="PS.tab(\'plans\')">Vote</button></div>' +
        '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' + (top ? '<button class="btn2" onclick="PS.open(PS.L.mapsUrl(' + esc(JSON.stringify(top.place.name)) + '))">Open map</button>' : '') +
        (P.date === PS.today() ? '<button class="btn2" onclick="PS.tab(\'loc\')">Live location</button>' : '') +
        '<button class="btn grow" onclick="PS.treatDone()">Treat done — add bill</button></div>';
    } else h = '<div class="muted">No treat planned yet. <a href="#" onclick="PS.tab(\'plans\');return false">Plan one</a></div>';
    var todayPlans = S.plans.filter(function (p) { return p.date === PS.today(); });
    todayPlans.forEach(function (p) { h += '<div class="row" style="margin-top:8px"><div class="grow"><b>Today: ' + esc(p.title) + '</b><small>' + esc(p.time || '') + ' ' + esc(p.place || '') + '</small></div><button class="btn2" onclick="PS.tab(\'plans\')">Open</button></div>'; });
    $('upcoming').innerHTML = h;
    // birthdays in next 30 days
    var now = Date.now(), bl = S.people.filter(function (p) { return p.bday; }).map(function (p) { return { p: p, d: L.daysToBirthday(p.bday, now) }; }).filter(function (x) { return x.d !== null && x.d <= 30; }).sort(function (a, b) { return a.d - b.d; });
    $('bdayCard').innerHTML = bl.length ? '<div class="card">' + bl.map(function (x) { return '<div class="row">' + PS.av(x.p.phone) + '<div class="grow"><b>' + esc(x.p.name) + '</b><small>' + (x.d === 0 ? 'Birthday today! Birthday treat pakki 🎂' : 'Birthday in ' + x.d + ' day' + (x.d === 1 ? '' : 's')) + '</small></div><span style="font-size:22px">🎂</span></div>'; }).join('') + '</div>' : '';
    var o = PS.orderNext();
    $('turns').innerHTML = o.map(function (p, i) { var l = L.lastTreat(p.phone, S.treats); return '<div class="row">' + PS.av(p.phone) + '<div class="grow"><b>' + esc(p.name) + (p.phone === S.me ? ' (you)' : '') + '</b><small>' + (l ? 'Last treat ' + L.daysBetween(l, PS.today()) + ' days ago' : 'No treat yet') + '</small></div><span class="tag">' + (i === 0 ? 'Next' : '#' + (i + 1)) + '</span></div>'; }).join('') || '<div class="muted">Loading...</div>';
    $('kanjoos').innerHTML = o.slice(0, 3).map(function (p, i) { var l = L.lastTreat(p.phone, S.treats); return '<div class="row"><span style="font-size:20px">' + ['🥇', '🥈', '🥉'][i] + '</span>' + PS.av(p.phone) + '<div class="grow"><b>' + esc(p.name) + '</b><small>' + (l ? L.daysBetween(l, PS.today()) + ' days without a treat' : 'Never gave a treat 😅') + '</small></div></div>'; }).join('');
  };
  $('btnRemind').onclick = function () { var nx = PS.nextHost(); if (!nx) return; PS.sendText('@' + PS.name(nx) + ' treat kab de rahe ho? 😄'); PS.tab('chat'); };

  // ---------- treat plan ----------
  var draftPlaces = [];
  function renderDraft() { $('pPlaces').innerHTML = draftPlaces.map(function (p, i) { return '<span>' + esc(p) + '<b onclick="PS.rmDraft(' + i + ')">×</b></span>'; }).join('') || '<small class="muted">Add at least 2 places</small>'; }
  PS.rmDraft = function (i) { draftPlaces.splice(i, 1); renderDraft(); };
  $('pAdd').onclick = function () { var v = $('pPlace').value.trim(); if (!v) return; if (draftPlaces.length >= 8) return PS.toast('Max 8 places'); draftPlaces.push(v.slice(0, 60)); $('pPlace').value = ''; renderDraft(); };
  $('pPlace').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('pAdd').click(); });
  $('pMake').onclick = function () {
    if (draftPlaces.length < 2) return PS.toast('Add at least 2 places');
    if (!$('pDate').value) return PS.toast('Choose a date');
    var plan = { by: $('pBy').value, date: $('pDate').value, time: $('pTime').value || '20:00', places: draftPlaces.map(function (n, i) { return { id: 'p' + i, name: n }; }), votes: {}, chanda: {}, target: 0, createdBy: S.me, at: PS.ts() };
    G().collection('plan').doc('current').set(plan).then(function () {
      PS.sendSys(PS.name(S.me) + ' planned ' + PS.name(plan.by) + "'s treat on " + PS.fmtDate(plan.date) + ' at ' + plan.time + '. Vote for the place!', 'treatpoll');
      draftPlaces = []; renderDraft(); PS.tab('chat');
    }).catch(PS.err);
  };
  function G() { return PS.G; }
  PS.vote = function (pid) { if (!S.plan) return; var u = {}; u['votes.' + S.me] = pid; G().collection('plan').doc('current').update(u).catch(PS.err); };
  PS.treatPollHTML = function () {
    var P = S.plan; if (!P) return '<div class="muted">This treat plan is finished.</div>';
    var c = L.voteCounts(P), tot = 0; Object.keys(c).forEach(function (k) { tot += c[k]; }); tot = tot || 1;
    return '<b>' + esc(PS.name(P.by)) + "'s treat · " + PS.fmtDate(P.date) + ' · ' + esc(P.time) + '</b><br><small class="muted">Where should we go?</small>' +
      P.places.map(function (pl) { var mine = P.votes && P.votes[S.me] === pl.id; return '<button class="opt" onclick="PS.vote(\'' + pl.id + '\')"><i style="width:' + Math.round(c[pl.id] / tot * 100) + '%"></i><span>' + esc(pl.name) + ' — ' + c[pl.id] + (mine ? ' ✓' : '') + '</span></button>'; }).join('') +
      '<div style="margin-top:6px;font-size:12px" class="muted">' + Object.keys(P.votes || {}).map(function (ph) { return esc(PS.name(ph)); }).join(', ') + (Object.keys(P.votes || {}).length ? ' voted' : 'No votes yet') + '</div>';
  };
  PS.renderers.plans = function () {
    var o = PS.orderNext();
    var cur = $('pBy').value; $('pBy').innerHTML = S.people.map(function (p) { return '<option value="' + p.phone + '">' + esc(p.name) + '</option>'; }).join('');
    $('pBy').value = cur || (o[0] && o[0].phone) || ''; if (!$('pDate').value) $('pDate').value = L.addDays(PS.today(), 2);
    renderDraft();
    var P = S.plan;
    $('treatPlanCard').innerHTML = P ? PS.treatPollHTML() + '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn2" onclick="PS.mapLeading()">Open map</button><button class="btn grow" onclick="PS.treatDone()">Treat done — add bill</button><button class="btn2" onclick="PS.cancelPlan()">Cancel</button></div>' : '<b>Treat plan</b><div class="muted" style="margin-top:4px">No treat planned. Make one below.</div>';
    var C = L.chanda(P, S.people);
    $('chandaCard').innerHTML = !P ? '<div class="muted">Chanda works with a treat plan. Make a plan first.</div>' :
      '<div class="switch"><div><small class="muted">Collected</small><div class="big">' + rs(C.total) + '</div></div><div style="text-align:right"><small class="muted">Target</small><div><b>' + rs(C.target) + '</b></div>' + (C.target ? '<small class="muted">Remaining ' + rs(C.remaining) + '</small>' : '') + '</div></div>' +
      C.rows.map(function (r) { return '<div class="row">' + PS.av(r.p.phone) + '<div class="grow"><b>' + esc(r.p.name) + '</b><small>' + (r.amt ? 'Paid ' + rs(r.amt) : 'Not paid yet') + '</small></div><button class="btn2" onclick="PS.chandaEdit(\'' + r.p.phone + '\')">Edit</button></div>'; }).join('') +
      '<button class="btn2 full" style="margin-top:8px" onclick="PS.chandaTarget()">Set target</button><small class="muted" style="display:block;margin-top:6px">Record only. No money moves through the app.</small>';
    PS.renderPlansList();
    calcSplit();
  };
  PS.mapLeading = function () { var t = S.plan && L.leading(S.plan); if (t) PS.open(L.mapsUrl(t.place.name)); };
  PS.cancelPlan = function () { if (!confirm('Cancel this treat plan?')) return; G().collection('plan').doc('current').delete().then(function () { PS.sendSys(PS.name(S.me) + ' cancelled the treat plan.'); }).catch(PS.err); };
  PS.chandaEdit = function (ph) { var cur = (S.plan.chanda || {})[ph] || 0; var a = prompt(PS.name(ph) + ' paid (Rs)?', cur); if (a === null) return; var u = {}; u['chanda.' + ph] = Math.max(0, Math.round(+a || 0)); G().collection('plan').doc('current').update(u).catch(PS.err); };
  PS.chandaTarget = function () { var a = prompt('Chanda target (Rs)?', S.plan.target || ''); if (a === null) return; G().collection('plan').doc('current').update({ target: Math.max(0, Math.round(+a || 0)) }).catch(PS.err); };
  PS.treatDone = function () {
    var P = S.plan; if (!P) return; var top = L.leading(P);
    PS.modal('<b>Treat done 🎉</b><label style="display:block;margin-top:10px">Who gave the treat?</label><select id="tdBy">' + S.people.map(function (p) { return '<option value="' + p.phone + '"' + (p.phone === P.by ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>' +
      '<label>Place</label><input id="tdPlace" value="' + esc(top ? top.place.name : '') + '"><label>Total bill (Rs)</label><input id="tdAmt" type="number" inputmode="numeric"><label>Date</label><input id="tdDate" type="date" value="' + (P.date <= PS.today() ? P.date : PS.today()) + '">' +
      '<div style="display:flex;gap:8px"><button class="btn2 grow" onclick="PS.closeModal()">Back</button><button class="btn grow" onclick="PS.saveTreat()">Save</button></div>');
  };
  PS.saveTreat = function () {
    var t = { by: $('tdBy').value, place: $('tdPlace').value.trim().slice(0, 60) || 'Treat', amt: Math.max(0, Math.round(+$('tdAmt').value || 0)), date: $('tdDate').value || PS.today(), ratings: {}, chanda: (S.plan && S.plan.chanda) || {}, at: PS.ts(), addedBy: S.me };
    G().collection('treats').add(t).then(function () { return G().collection('plan').doc('current').delete(); }).then(function () {
      PS.closeModal(); PS.sendSys('🎉 ' + PS.name(t.by) + ' gave the treat at ' + t.place + (t.amt ? ' (' + rs(t.amt) + ')' : '') + '. Shukriya! Rate it in Treats.');
    }).catch(PS.err);
  };
  function calcSplit() { $('bEach').textContent = rs(L.splitBill($('bTotal').value, $('bTip').value, $('bPeople').value)); }
  ['bTotal', 'bTip', 'bPeople'].forEach(function (i) { $(i).addEventListener('input', calcSplit); });
  $('bShare').onclick = function () { PS.sendText('Bill ' + rs($('bTotal').value) + ' + tip ' + ($('bTip').value || 0) + '% ÷ ' + $('bPeople').value + ' = ' + rs(L.splitBill($('bTotal').value, $('bTip').value, $('bPeople').value)) + ' each'); PS.toast('Sent to group'); };

  // ---------- reminders (local notifications on this phone) ----------
  PS.scheduleTreat = function () {
    for (var i = 0; i < 2; i++) PS.cancel(L.notifId('treat', i));
    if (!S.plan || !PS.S.me) return; var _p = JSON.parse(localStorage.getItem('ps_prefs') || '{}'); if (_p.rem === false) return;
    var top = L.leading(S.plan), where = top ? ' at ' + top.place.name : '';
    L.treatReminders(S.plan, Date.now()).forEach(function (r) { PS.schedule(L.notifId('treat', r.slot), r.at, 'Party Sharty 🎉', r.label + ': ' + PS.name(S.plan.by) + "'s treat" + where + ' (' + S.plan.time + ')'); });
  };
  PS.schedulePlans = function () {
    var _p = JSON.parse(localStorage.getItem('ps_prefs') || '{}');
    S.plans.forEach(function (p) {
      for (var i = 0; i < 2; i++) PS.cancel(L.notifId('plan' + p.id, i));
      if (_p.rem === false || (p.rsvp && p.rsvp[S.me] === 'no')) return;
      L.treatReminders(p, Date.now()).forEach(function (r) { PS.schedule(L.notifId('plan' + p.id, r.slot), r.at, 'Party Sharty — ' + p.title, r.label + (p.place ? ' at ' + p.place : '') + ' (' + (p.time || '') + ')'); });
    });
  };
  PS.scheduleBirthdays = function () {
    var _p = JSON.parse(localStorage.getItem('ps_prefs') || '{}');
    S.people.forEach(function (p) {
      var id = L.notifId('bday', p.phone), id2 = L.notifId('bday1', p.phone); PS.cancel(id); PS.cancel(id2);
      if (!p.bday || _p.brem === false) return;
      var at = L.nextBirthday(p.bday, Date.now());
      var me = p.phone === S.me;
      PS.schedule(id, at, 'Birthday 🎂', me ? 'Happy birthday! Today your friends expect a treat 😄' : 'Today is ' + p.name + "'s birthday! Birthday treat pakki 🎉");
      if (at - 864e5 > Date.now() && !me) PS.schedule(id2, at - 864e5, 'Birthday tomorrow 🎂', p.name + "'s birthday is tomorrow.");
    });
  };
})();
