// Party Sharty — pure logic (no DOM, no Firebase). Unit-tested in node.
(function (root) {
  var L = {};
  L.normPhone = function (s) {
    var d = String(s || '').replace(/\D/g, '');
    if (d.indexOf('0092') === 0) d = d.slice(4);
    if (d.indexOf('92') === 0 && d.length === 12) d = d.slice(2);
    if (d.length === 10 && d[0] === '3') d = '0' + d;
    return /^03\d{9}$/.test(d) ? d : null;
  };
  L.emailFor = function (phone) { return 'p' + phone + '@partysharty.jilanapps.app'; };
  L.phoneFromEmail = function (e) { var m = /^p(03\d{9})@partysharty\.jilanapps\.app$/.exec(String(e || '')); return m ? m[1] : null; };
  L.pwFor = function (phone, pin) { return 'PS#' + pin + '#' + phone + '#party'; };
  L.validPin = function (p) { return /^\d{4}$/.test(String(p || '')); };
  L.pad = function (n) { return (n < 10 ? '0' : '') + n; };
  L.localDate = function (d) { d = d || new Date(); return d.getFullYear() + '-' + L.pad(d.getMonth() + 1) + '-' + L.pad(d.getDate()); };
  L.addDays = function (dateStr, n) { var p = dateStr.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); d.setDate(d.getDate() + n); return L.localDate(d); };
  L.daysBetween = function (a, b) { // b - a in days, both YYYY-MM-DD
    var pa = a.split('-'), pb = b.split('-');
    return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 864e5);
  };
  L.lastTreat = function (phone, treats) {
    var last = null;
    (treats || []).forEach(function (t) { if (t.by === phone && t.date && (!last || t.date > last)) last = t.date; });
    return last;
  };
  // Order: never-gave first (keeping base order), then oldest last treat first.
  L.turnOrder = function (people, treats) {
    return people.map(function (p, i) { return { p: p, i: i, last: L.lastTreat(p.phone, treats) }; })
      .sort(function (a, b) {
        if (!a.last && !b.last) return a.i - b.i;
        if (!a.last) return -1; if (!b.last) return 1;
        if (a.last !== b.last) return a.last < b.last ? -1 : 1;
        return a.i - b.i;
      }).map(function (x) { return x.p; });
  };
  L.splitBill = function (total, tipPct, people) {
    total = Math.max(0, +total || 0); tipPct = Math.max(0, +tipPct || 0); people = Math.max(1, Math.floor(+people || 1));
    return Math.ceil(total * (1 + tipPct / 100) / people);
  };
  L.voteCounts = function (plan) {
    var c = {}; (plan.places || []).forEach(function (p) { c[p.id] = 0; });
    Object.keys(plan.votes || {}).forEach(function (k) { var v = plan.votes[k]; if (v in c) c[v]++; });
    return c;
  };
  L.leading = function (plan) {
    var c = L.voteCounts(plan), best = null;
    (plan.places || []).forEach(function (p) { if (!best || c[p.id] > c[best.id]) best = p; });
    return best ? { place: best, votes: c[best.id] } : null;
  };
  L.planTime = function (plan) { // ms epoch local
    if (!plan || !plan.date) return null;
    var d = plan.date.split('-'), t = String(plan.time || '20:00').split(':');
    return new Date(+d[0], +d[1] - 1, +d[2], +t[0] || 0, +t[1] || 0).getTime();
  };
  // Reminders: 1 day before, and 2 hours before. Only future ones.
  L.treatReminders = function (plan, nowMs) {
    var at = L.planTime(plan); if (!at) return [];
    var out = [];
    [[24 * 3600e3, 'Tomorrow'], [2 * 3600e3, 'In 2 hours']].forEach(function (x, i) {
      var when = at - x[0]; if (when > nowMs) out.push({ slot: i, at: when, label: x[1] });
    });
    return out;
  };
  // Next birthday at 09:00 local on/after now. mmdd = "MM-DD". Feb 29 -> Feb 28 in non-leap years.
  L.nextBirthday = function (mmdd, nowMs) {
    var m = /^(\d\d)-(\d\d)$/.exec(mmdd || ''); if (!m) return null;
    var mo = +m[1] - 1, da = +m[2], now = new Date(nowMs), y = now.getFullYear();
    function mk(yr) { var dd = da; if (mo === 1 && da === 29 && !((yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0)) dd = 28; return new Date(yr, mo, dd, 9, 0, 0).getTime(); }
    var t = mk(y); if (t <= nowMs) t = mk(y + 1);
    return t;
  };
  L.daysToBirthday = function (mmdd, nowMs) {
    var t = L.nextBirthday(mmdd, nowMs); if (!t) return null;
    var today = L.localDate(new Date(nowMs)), bd = L.localDate(new Date(t));
    // if birthday is today (and already past 9am) nextBirthday rolls to next year — treat as 0
    var m = /^(\d\d)-(\d\d)$/.exec(mmdd);
    if (today.slice(5) === mmdd) return 0;
    return L.daysBetween(today, bd);
  };
  L.chanda = function (plan, people) {
    var target = Math.max(0, +(plan && plan.target) || 0), paid = (plan && plan.chanda) || {}, total = 0;
    var rows = people.map(function (p) { var a = Math.max(0, +paid[p.phone] || 0); total += a; return { p: p, amt: a }; });
    return { target: target, total: total, remaining: Math.max(0, target - total), rows: rows };
  };
  L.hash = function (s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; } return Math.abs(h); };
  // Stable notification ids
  L.notifId = function (kind, key) { return (L.hash(kind + ':' + key) % 900000) + 1000; };
  L.mapsUrl = function (q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); };
  L.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  L.rs = function (n) { return 'Rs ' + Math.round(+n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  if (typeof module !== 'undefined') module.exports = L; else root.PSL = L;
})(this);
// ---- extra logic (v1 features: hisaab, ratings, memories, ludo) ----
(function (root) {
  var L = (typeof module !== 'undefined') ? module.exports : root.PSL;
  // Ledger entries: {type:'lend', from:A, to:B, amt} => B owes A amt ; {type:'settle', from:B, to:A, amt} => B paid A back
  // Returns list of {debtor, creditor, amt} netted per pair (amt>0).
  L.netDebts = function (entries) {
    var bal = {}; // key "A|B" with A<B : positive => B owes A
    (entries || []).forEach(function (e) {
      var amt = Math.round(+e.amt || 0); if (!amt || !e.from || !e.to || e.from === e.to) return;
      var creditor, debtor;
      if (e.type === 'settle') { creditor = e.to; debtor = e.from; amt = -amt; } else { creditor = e.from; debtor = e.to; }
      // amt>0 : debtor owes creditor more ; amt<0 : debt reduced
      var a = creditor < debtor ? creditor : debtor, b = creditor < debtor ? debtor : creditor;
      var k = a + '|' + b, sign = (creditor === a) ? 1 : -1;
      bal[k] = (bal[k] || 0) + sign * amt;
    });
    var out = [];
    Object.keys(bal).forEach(function (k) {
      var v = bal[k], p = k.split('|'); if (!v) return;
      if (v > 0) out.push({ creditor: p[0], debtor: p[1], amt: v }); else out.push({ creditor: p[1], debtor: p[0], amt: -v });
    });
    return out.sort(function (x, y) { return y.amt - x.amt; });
  };
  L.myNet = function (debts, me) { var n = 0; debts.forEach(function (d) { if (d.creditor === me) n += d.amt; if (d.debtor === me) n -= d.amt; }); return n; };
  L.avgRating = function (t) { var r = (t && t.ratings) || {}, k = Object.keys(r).filter(function (x) { return +r[x] >= 1 && +r[x] <= 5; }); if (!k.length) return 0; return k.reduce(function (s, x) { return s + (+r[x]); }, 0) / k.length; };
  L.bestTreats = function (treats) { return (treats || []).filter(function (t) { return L.avgRating(t) > 0; }).sort(function (a, b) { return L.avgRating(b) - L.avgRating(a) || (b.date > a.date ? 1 : -1); }); };
  L.hostRanking = function (treats, people) {
    return people.map(function (p) {
      var ts = (treats || []).filter(function (t) { return t.by === p.phone && L.avgRating(t) > 0; });
      var avg = ts.length ? ts.reduce(function (s, t) { return s + L.avgRating(t); }, 0) / ts.length : 0;
      return { p: p, avg: avg, n: ts.length };
    }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.avg - a.avg; });
  };
  L.groupByDate = function (photos) {
    var g = {}; (photos || []).forEach(function (p) { (g[p.date] = g[p.date] || []).push(p); });
    return Object.keys(g).sort().reverse().map(function (d) { return { date: d, items: g[d] }; });
  };
  L.onThisDay = function (photos, today) { var md = today.slice(5), y = +today.slice(0, 4); return (photos || []).filter(function (p) { return p.date && p.date.slice(5) === md && +p.date.slice(0, 4) < y; }); };
  // ---- Simple Ludo ----
  // Each player: 4 tokens, pos -1 = home, 0..50 on shared track relative to own start, 51..55 home column, 56 = finished.
  L.LUDO_START = [0, 13, 26, 39]; L.LUDO_SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
  L.ludoNew = function (players) { var t = {}; players.forEach(function (p) { t[p] = [-1, -1, -1, -1]; }); return { players: players.slice(), tokens: t, turn: 0, dice: 0, rolled: false, winner: null, log: 'New game', sixes: 0 }; };
  L.ludoAbs = function (seat, pos) { return (pos >= 0 && pos <= 50) ? (L.LUDO_START[seat] + pos) % 52 : null; };
  L.ludoCanMove = function (g, seat, ti) {
    var pos = g.tokens[g.players[seat]][ti], d = g.dice; if (!g.rolled || g.winner) return false;
    if (pos === 56) return false; if (pos === -1) return d === 6; return pos + d <= 56;
  };
  L.ludoMovable = function (g) { var s = g.turn, r = []; for (var i = 0; i < 4; i++) if (L.ludoCanMove(g, s, i)) r.push(i); return r; };
  L.ludoRoll = function (g, dice) { g = JSON.parse(JSON.stringify(g)); if (g.rolled || g.winner) return g; g.dice = dice; g.rolled = true; g.log = 'Rolled ' + dice;
    if (!L.ludoMovable(g).length) { g.log += ' — no move'; L._next(g, false); } return g; };
  L._next = function (g, extra) { g.rolled = false; if (extra && g.sixes < 2) { g.sixes++; } else { g.sixes = 0; g.turn = (g.turn + 1) % g.players.length; } };
  L.ludoMove = function (g, ti) {
    g = JSON.parse(JSON.stringify(g)); var s = g.turn, me = g.players[s]; if (!L.ludoCanMove(g, s, ti)) return g;
    var pos = g.tokens[me][ti], d = g.dice, np = pos === -1 ? 0 : pos + d, cut = false; g.tokens[me][ti] = np;
    var abs = L.ludoAbs(s, np);
    if (abs !== null && L.LUDO_SAFE.indexOf(abs) < 0) {
      g.players.forEach(function (op, os) { if (os === s) return; g.tokens[op] = g.tokens[op].map(function (p) { if (L.ludoAbs(os, p) === abs) { cut = true; return -1; } return p; }); });
    }
    g.log = (cut ? 'Cut! ' : '') + 'Moved token ' + (ti + 1);
    if (g.tokens[me].every(function (p) { return p === 56; })) { g.winner = me; g.rolled = false; return g; }
    L._next(g, d === 6 || cut || np === 56); return g;
  };
})(this);
