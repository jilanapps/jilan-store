// Party Sharty v1.0 — main app
(function () {
  var L = window.PSL, $ = function (id) { return document.getElementById(id); };
  var VERSION = '1.0.1';
  var COL = ['#7c3aed', '#db2777', '#0891b2', '#16a34a', '#ea580c', '#4f46e5'];
  var N = window.PSNative || null; // Android bridge
  var PS = window.PS = { L: L };
  var S = PS.S = { me: null, people: [], plan: null, plans: [], treats: [], polls: [], ledger: [], pins: [], photos: [], games: {}, msgs: [], call: null };
  var db, auth, G; // G = group doc ref
  var prefs = {}; try { prefs = JSON.parse(localStorage.getItem('ps_prefs') || '{}'); } catch (e) {}
  ['rem', 'brem', 'msgn'].forEach(function (k) { if (!(k in prefs)) prefs[k] = true; });
  function savePrefs() { localStorage.setItem('ps_prefs', JSON.stringify(prefs)); }
  var esc = L.esc, rs = L.rs;
  PS.today = function () { return L.localDate(new Date()); };

  // ---------- helpers ----------
  PS.toast = function (t) { var e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(PS._tt); PS._tt = setTimeout(function () { e.style.display = 'none'; }, 2600); };
  PS.person = function (ph) { for (var i = 0; i < S.people.length; i++) if (S.people[i].phone === ph) return S.people[i]; return null; };
  PS.name = function (ph) { var p = PS.person(ph); return p ? p.name : 'Friend'; };
  PS.color = function (ph) { var i = S.people.findIndex(function (p) { return p.phone === ph; }); return COL[(i < 0 ? 0 : i) % COL.length]; };
  PS.av = function (ph, size) { var n = PS.name(ph).replace(/^Dr\.?\s+/i, ''); var st = size ? 'width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size / 2.6) + 'px;' : ''; return '<span class="av" style="' + st + 'background:' + PS.color(ph) + '">' + esc(n[0] || '?') + '</span>'; };
  PS.ts = function () { return firebase.firestore.FieldValue.serverTimestamp(); };
  PS.ms = function (t) { return t && t.toMillis ? t.toMillis() : (typeof t === 'number' ? t : Date.now()); };
  PS.hm = function (ms) { var d = new Date(ms); return L.pad(d.getHours()) + ':' + L.pad(d.getMinutes()); };
  PS.fmtDate = function (ds) { if (!ds) return ''; var p = ds.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); };
  PS.open = function (url) { if (N && N.openUrl) N.openUrl(url); else window.open(url, '_blank'); };
  PS.notify = function (key, title, body) { if (N && N.notify) try { N.notify(L.notifId('m', key), title, body); } catch (e) {} };
  PS.schedule = function (id, at, title, body) { if (N && N.schedule) try { N.schedule(id, at, title, body); } catch (e) {} };
  PS.cancel = function (id) { if (N && N.cancel) try { N.cancel(id); } catch (e) {} };
  PS.isBg = function () { if (N && N.isBackground) try { return N.isBackground(); } catch (e) {} return document.hidden; };
  PS.col = function (c) { return G.collection(c); };
  PS.err = function (e) { console.error(e); PS.toast(e && e.code === 'permission-denied' ? 'Not allowed' : 'Could not save. Check internet.'); };
  PS.modal = function (html) { $('sheet').innerHTML = html; $('modal').classList.add('on'); };
  PS.closeModal = function () { $('modal').classList.remove('on'); };
  $('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') PS.closeModal(); });
  PS.stars = function (val, onclick) { var h = '<span class="stars">'; for (var i = 1; i <= 5; i++) h += '<span class="' + (i <= Math.round(val) ? 'on' : '') + '"' + (onclick ? ' onclick="' + onclick + '(' + i + ')"' : '') + '>★</span>'; return h + '</span>'; };

  // ---------- navigation ----------
  var TITLES = { home: 'Party Sharty', chat: 'Group chat', plans: 'Plans', hisaab: 'Hisaab', more: 'More', album: 'Memories', games: 'Games', hist: 'Treats & ratings', loc: 'Live location', polls: 'Polls', set: 'Settings' };
  var SUB = { album: 1, games: 1, hist: 1, loc: 1, polls: 1, set: 1 };
  PS.cur = 'home';
  PS.tab = function (p, noHist) {
    PS.cur = p;
    document.querySelectorAll('.page').forEach(function (x) { x.classList.toggle('on', x.id === 'p-' + p); });
    var navP = SUB[p] ? 'more' : p;
    document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.p === navP); });
    $('hTitle').textContent = TITLES[p] || 'Party Sharty';
    $('hBack').style.display = SUB[p] ? 'flex' : 'none';
    if (p === 'chat') { S.unread = 0; PS.renderUnread(); setTimeout(function () { var c = $('chat'); c.scrollTop = c.scrollHeight; }, 30); localStorage.setItem('ps_lastSeen', Date.now()); }
    PS.render(p);
    window.scrollTo(0, 0);
    if (!noHist) history.pushState({ p: p }, '');
  };
  window.addEventListener('popstate', function (e) {
    if ($('viewer').classList.contains('on')) { $('viewer').classList.remove('on'); return; }
    if ($('modal').classList.contains('on')) { PS.closeModal(); return; }
    PS.tab((e.state && e.state.p) || 'home', true);
  });
  PS.back = function () { if (SUB[PS.cur]) PS.tab('more'); else PS.tab('home'); };
  $('hBack').onclick = function () { PS.back(); };
  // Native back button hook
  window.__psBack = function () {
    if ($('viewer').classList.contains('on')) { $('viewer').classList.remove('on'); return true; }
    if ($('modal').classList.contains('on')) { PS.closeModal(); return true; }
    if (PS.cur !== 'home') { PS.back(); return true; }
    return false;
  };
  document.querySelectorAll('nav button').forEach(function (b) { b.onclick = function () { PS.tab(b.dataset.p); }; });

  PS.renderers = {};
  PS.render = function (p) {
    try {
      if (!S.me) return;
      try { document.body.classList.toggle('dark', !!JSON.parse(localStorage.getItem('ps_prefs') || '{}').dark); } catch (e) {}
      var joined = S.people.filter(function (x) { return x.joined; }).length;
      $('gsub').textContent = PS.headSub ? PS.headSub() : (S.people.length || 4) + ' friends · ' + joined + ' joined'; PS.renderSeen && PS.renderSeen();
      var f = PS.renderers[p || PS.cur]; if (f) f();
    } catch (e) { console.error(e); }
  };
  PS.renderAll = function () { PS.render(PS.cur); if (PS.cur !== 'home') PS.renderers.home && PS.renderers.home(); };

  // ---------- Firebase + login ----------
  firebase.initializeApp(window.PS_CONFIG);
  auth = firebase.auth(); db = firebase.firestore();
  try { db.enablePersistence({ synchronizeTabs: true }).catch(function () {}); } catch (e) {}
  G = db.collection('ps').doc('g'); PS.G = G; PS.db = db;
  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function () {});

  function showLogin(err) { $('login').classList.add('on'); $('lStep1').style.display = 'block'; $('lStep2').style.display = 'none'; $('lErr').textContent = err || ''; $('lGo').disabled = false; }
  function notInGroup() { var u = auth.currentUser; showLogin('This number is not in the Party Sharty group.'); if (u) { u.delete().catch(function () { auth.signOut(); }); } }

  $('lGo').onclick = function () {
    var ph = L.normPhone($('lPhone').value), pin = $('lPin').value.trim();
    if (!ph) { $('lErr').textContent = 'Enter a valid mobile number like 03xx-xxxxxxx.'; return; }
    if (!L.validPin(pin)) { $('lErr').textContent = 'PIN must be 4 digits.'; return; }
    $('lErr').textContent = 'Please wait...'; $('lGo').disabled = true;
    var em = L.emailFor(ph), pw = L.pwFor(ph, pin);
    auth.signInWithEmailAndPassword(em, pw).catch(function (e) {
      if (e.code === 'auth/too-many-requests') throw e;
      if (/user-not-found|invalid-credential|invalid-login-credentials|wrong-password/.test(e.code)) {
        return auth.createUserWithEmailAndPassword(em, pw).catch(function (e2) {
          if (e2.code === 'auth/email-already-in-use') { var x = new Error('pin'); x.code = 'wrong-pin'; throw x; }
          throw e2;
        });
      }
      throw e;
    }).catch(function (e) {
      $('lGo').disabled = false;
      $('lErr').textContent = e.code === 'wrong-pin' ? 'Wrong PIN for this number.' : e.code === 'auth/too-many-requests' ? 'Too many tries. Wait a few minutes.' : e.code === 'auth/network-request-failed' ? 'No internet connection.' : 'Could not join (' + (e.code || e.message) + ').';
    });
  };
  $('lConfirm').onclick = function () {
    var nm = $('lNameIn').value.trim() || $('lName').textContent;
    G.collection('people').doc(S.me).set({ name: nm.slice(0, 30), joined: true, uid: auth.currentUser.uid, joinedAt: PS.ts() }, { merge: true })
      .then(function () { $('login').classList.remove('on'); start(); }).catch(PS.err);
  };

  auth.onAuthStateChanged(function (u) {
    if (!u) { showLogin(); return; }
    var ph = L.phoneFromEmail(u.email); if (!ph) { auth.signOut(); return; }
    S.me = ph;
    G.collection('people').doc(ph).get().then(function (d) {
      if (!d.exists) { notInGroup(); return; }
      var p = d.data();
      if (!p.joined || p.uid !== u.uid) { $('login').classList.add('on'); $('lStep1').style.display = 'none'; $('lStep2').style.display = 'block'; $('lName').textContent = p.name; $('lNameIn').value = p.name; return; }
      $('login').classList.remove('on'); start();
    }).catch(function (e) {
      if (e.code === 'permission-denied') notInGroup();
      else { $('login').classList.remove('on'); start(); } // offline: use cache
    });
  });

  // ---------- listeners ----------
  var started = false;
  function start() {
    if (started) return; started = true;
    history.replaceState({ p: 'home' }, '');
    $('ver').textContent = VERSION;
    G.collection('people').onSnapshot(function (q) {
      S.people = q.docs.map(function (d) { var x = d.data(); x.phone = d.id; return x; }).sort(function (a, b) { return (a.order || 9) - (b.order || 9); });
      PS.renderAll(); PS.scheduleBirthdays(); PS.locTick && PS.locTick();
    }, PS.err);
    G.collection('meta').doc('next').onSnapshot(function (d) { S.nextBy = d.exists ? d.data() : null; PS.renderAll(); });
    G.collection('plan').doc('current').onSnapshot(function (d) { S.plan = d.exists ? d.data() : null; PS.renderAll(); PS.scheduleTreat(); });
    G.collection('plans').orderBy('date').onSnapshot(function (q) { S.plans = q.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); PS.renderAll(); PS.schedulePlans(); });
    G.collection('treats').orderBy('date', 'desc').onSnapshot(function (q) { S.treats = q.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); PS.renderAll(); });
    G.collection('polls').orderBy('at', 'desc').limit(40).onSnapshot(function (q) { S.polls = q.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); PS.refreshPolls(); PS.renderAll(); });
    G.collection('ledger').orderBy('at', 'desc').limit(300).onSnapshot(function (q) { S.ledger = q.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); PS.renderAll(); });
    G.collection('pins').orderBy('at', 'desc').onSnapshot(function (q) { S.pins = q.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); PS.renderPins(); });
    G.collection('photos').orderBy('at', 'desc').limit(300).onSnapshot(function (q) { S.photos = q.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); PS.renderAll(); });
    G.collection('games').onSnapshot(function (q) { S.games = {}; q.docs.forEach(function (d) { S.games[d.id] = d.data(); }); if (PS.cur === 'games') PS.render('games'); });
    PS.listenChat();
    PS.callInit && PS.callInit();
    PS.tab('home', true);
  }
  PS.start = start;
})();
