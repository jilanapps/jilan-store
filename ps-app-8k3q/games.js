// Party Sharty — Games: simple Ludo, Quiz, Truth or Dare (online, turn-based via Firestore)
(function () {
  var PS = window.PS, S = PS.S, L = PS.L, $ = function (id) { return document.getElementById(id); }, esc = L.esc;
  var cur = 'ludo';
  function ref(id) { return PS.G.collection('games').doc(id); }
  document.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { cur = b.dataset.g; PS.render('games'); }; });
  PS.renderers.games = function () {
    document.querySelectorAll('[data-g]').forEach(function (b) { b.className = (b.dataset.g === cur ? 'btn' : 'btn2') + ' grow'; });
    $('gameBox').innerHTML = cur === 'ludo' ? ludoHTML() : cur === 'quiz' ? quizHTML() : todHTML();
  };
  function tx(id, fn) { return PS.db.runTransaction(function (t) { return t.get(ref(id)).then(function (d) { var r = fn(d.exists ? d.data() : null); if (r) t.set(ref(id), r); }); }).catch(PS.err); }

  // ---------- Ludo ----------
  var TC = ['#e11d48', '#16a34a', '#eab308', '#2563eb'];
  function ludoHTML() {
    var g = S.games.ludo;
    var newBtn = '<button class="btn2 full" style="margin-top:10px" onclick="PS.ludoNew()">' + (g ? 'Start new game' : 'Start Ludo') + '</button>';
    if (!g) return '<div class="card"><b>Ludo</b><div class="muted" style="margin-top:4px">Simple online Ludo for the group. Each player plays on their own phone. Roll 6 to bring a token out, land on a friend to cut, reach 56 steps with all 4 tokens to win.</div>' + newBtn + '</div>';
    var seat = g.players.indexOf(S.me), myTurn = seat === g.turn && !g.winner, mov = myTurn && g.rolled ? L.ludoMovable(g) : [];
    var h = '<div class="card"><div class="switch"><div><b>' + (g.winner ? '🏆 ' + esc(PS.name(g.winner)) + ' won!' : (myTurn ? 'Your turn' : esc(PS.name(g.players[g.turn])) + "'s turn")) + '</b><br><small class="muted">' + esc(g.log || '') + '</small></div><div class="dice">' + (g.dice ? ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][g.dice] : '🎲') + '</div></div>';
    if (myTurn && !g.rolled) h += '<button class="btn full" style="margin-top:10px;font-size:17px" onclick="PS.ludoRoll()">Roll dice</button>';
    if (myTurn && g.rolled) h += '<div class="muted" style="margin-top:8px">Tap a glowing token to move</div>';
    h += '</div>';
    g.players.forEach(function (ph, s) {
      var tk = g.tokens[ph], fin = tk.filter(function (p) { return p === 56; }).length;
      h += '<div class="card" style="border-left:5px solid ' + TC[s] + '"><div class="switch"><b>' + esc(PS.name(ph)) + (ph === S.me ? ' (you)' : '') + '</b><small class="muted">' + fin + '/4 home</small></div><div>' +
        tk.map(function (p, i) { var can = s === seat && mov.indexOf(i) >= 0; return '<span class="tok' + (can ? ' mv' : '') + '" style="background:' + TC[s] + ';opacity:' + (p === -1 ? .45 : 1) + '"' + (can ? ' onclick="PS.ludoMove(' + i + ')"' : '') + '>' + (p === 56 ? '✓' : p === -1 ? 'H' : p) + '</span>'; }).join('') +
        '</div><div class="track">' + tk.map(function (p) { return p >= 0 ? '<i style="left:' + (p / 56 * 100) + '%;background:' + TC[s] + '"></i>' : ''; }).join('') + '</div><small class="muted">H = home · number = steps (56 = finish)</small></div>';
    });
    return h + newBtn;
  }
  PS.ludoNew = function () {
    var pl = S.people.filter(function (p) { return p.joined; }).map(function (p) { return p.phone; }); if (pl.indexOf(S.me) < 0) pl.unshift(S.me);
    if (pl.length < 2) return PS.toast('At least 2 friends must join the app');
    if (S.games.ludo && !S.games.ludo.winner && !confirm('Start a new game? Current game will end.')) return;
    var g = L.ludoNew(pl.slice(0, 4)); g.at = Date.now(); g.by = S.me; ref('ludo').set(g).then(function () { PS.sendSys('🎲 ' + PS.name(S.me) + ' started a Ludo game. Open More → Games.'); }).catch(PS.err);
  };
  PS.ludoRoll = function () { var d = 1 + Math.floor(Math.random() * 6); tx('ludo', function (g) { if (!g || g.players[g.turn] !== S.me || g.rolled || g.winner) return null; var n = L.ludoRoll(g, d); n.at = Date.now(); return n; }); };
  PS.ludoMove = function (i) { tx('ludo', function (g) { if (!g || g.players[g.turn] !== S.me) return null; var n = L.ludoMove(g, i); n.at = Date.now(); if (n.winner && !g.winner) setTimeout(function () { PS.sendSys('🏆 ' + PS.name(n.winner) + ' won the Ludo game!'); }, 300); return n; }); };

  // ---------- Quiz ----------
  var QB = [
    ['What is the capital of Pakistan?', ['Karachi', 'Lahore', 'Islamabad', 'Peshawar'], 2],
    ['How many players are in a cricket team on the field?', ['9', '10', '11', '12'], 2],
    ['Which is the largest ocean?', ['Atlantic', 'Indian', 'Arctic', 'Pacific'], 3],
    ['How many days are in a leap year?', ['364', '365', '366', '367'], 2],
    ['Which planet is called the Red Planet?', ['Venus', 'Mars', 'Jupiter', 'Saturn'], 1],
    ['What is the national language of Pakistan?', ['Punjabi', 'Urdu', 'Sindhi', 'English'], 1],
    ['Which is the highest mountain in Pakistan?', ['Nanga Parbat', 'K2', 'Rakaposhi', 'Tirich Mir'], 1],
    ['How many continents are there?', ['5', '6', '7', '8'], 2],
    ['Which gas do plants take in from the air?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'], 2],
    ['How many hours are in a day?', ['12', '20', '24', '30'], 2],
    ['What is 15 × 4?', ['45', '55', '60', '65'], 2],
    ['Which river is the longest in Pakistan?', ['Jhelum', 'Chenab', 'Indus', 'Ravi'], 2],
    ['Which is the largest planet in our solar system?', ['Earth', 'Saturn', 'Jupiter', 'Neptune'], 2],
    ['How many sides does a hexagon have?', ['5', '6', '7', '8'], 1],
    ['Which organ pumps blood in the body?', ['Liver', 'Lungs', 'Heart', 'Kidney'], 2],
    ['What is the boiling point of water in Celsius?', ['90', '100', '110', '120'], 1],
    ['Which city is known as the City of Saints in Pakistan?', ['Multan', 'Lahore', 'Quetta', 'Sialkot'], 0],
    ['How many minutes are in one hour?', ['30', '60', '90', '100'], 1],
    ['Which animal is known as the Ship of the Desert?', ['Horse', 'Camel', 'Elephant', 'Donkey'], 1],
    ['What is 100 ÷ 4?', ['20', '25', '30', '40'], 1],
    ['Which is the smallest prime number?', ['0', '1', '2', '3'], 2],
    ['In which year did Pakistan win the Cricket World Cup?', ['1987', '1992', '1996', '1999'], 1],
    ['How many colours are in a rainbow?', ['5', '6', '7', '8'], 2],
    ['Which is the fastest land animal?', ['Lion', 'Cheetah', 'Horse', 'Tiger'], 1],
    ['What do bees make?', ['Milk', 'Honey', 'Silk', 'Wax only'], 1],
    ['Which shape has three sides?', ['Square', 'Circle', 'Triangle', 'Pentagon'], 2],
    ['How many months have 31 days?', ['5', '6', '7', '8'], 2],
    ['Which is the national sport of Pakistan?', ['Cricket', 'Hockey', 'Squash', 'Football'], 1],
    ['What is frozen water called?', ['Steam', 'Ice', 'Fog', 'Dew'], 1],
    ['How many legs does a spider have?', ['6', '8', '10', '12'], 1],
    ['Which metal is liquid at room temperature?', ['Iron', 'Mercury', 'Gold', 'Silver'], 1],
    ['What is 9 × 9?', ['72', '81', '90', '99'], 1],
    ['Which is the largest desert in the world (hot)?', ['Thar', 'Gobi', 'Sahara', 'Kalahari'], 2],
    ['How many seconds are in a minute?', ['30', '60', '100', '120'], 1],
    ['Which is the largest province of Pakistan by area?', ['Punjab', 'Sindh', 'Balochistan', 'KPK'], 2],
    ['Which instrument measures temperature?', ['Barometer', 'Thermometer', 'Speedometer', 'Compass'], 1]
  ];
  PS.QB = QB;
  function quizHTML() {
    var g = S.games.quiz, start = '<button class="btn2 full" style="margin-top:10px" onclick="PS.quizNew()">' + (g ? 'Start new round' : 'Start quiz round') + '</button>';
    if (!g) return '<div class="card"><b>Quiz</b><div class="muted" style="margin-top:4px">5 questions per round. Everyone answers on their own phone. Highest score wins.</div>' + start + '</div>';
    var mine = (g.answers || {})[S.me] || [], qi = mine.length, h = '';
    if (qi < g.qs.length) {
      var q = QB[g.qs[qi]];
      h += '<div class="card"><small class="muted">Question ' + (qi + 1) + ' of ' + g.qs.length + '</small><div style="font-size:17px;font-weight:700;margin:6px 0 4px">' + esc(q[0]) + '</div>' + q[1].map(function (o, i) { return '<button class="opt" onclick="PS.quizAns(' + i + ')"><span>' + esc(o) + '</span></button>'; }).join('') + '</div>';
    } else {
      h += '<div class="card"><b>Your score: ' + score(g, S.me) + ' / ' + g.qs.length + '</b><div style="margin-top:6px">' + g.qs.map(function (qq, i) { var q = QB[qq], ok = mine[i] === q[2]; return '<div style="font-size:13px;margin:4px 0">' + (ok ? '✅' : '❌') + ' ' + esc(q[0]) + ' <b>' + esc(q[1][q[2]]) + '</b></div>'; }).join('') + '</div></div>';
    }
    var rows = S.people.map(function (p) { var a = (g.answers || {})[p.phone] || []; return { p: p, n: a.length, s: score(g, p.phone) }; }).sort(function (a, b) { return b.s - a.s || b.n - a.n; });
    h += '<div class="card"><b>Scoreboard</b>' + rows.map(function (r) { return '<div class="row">' + PS.av(r.p.phone, 30) + '<div class="grow">' + esc(r.p.name) + '<small>' + (r.n >= g.qs.length ? 'Finished' : r.n ? 'Answering ' + r.n + '/' + g.qs.length : 'Not started') + '</small></div><b>' + r.s + '</b></div>'; }).join('') + '</div>';
    return h + start;
  }
  function score(g, ph) { var a = (g.answers || {})[ph] || []; return a.filter(function (x, i) { return QB[g.qs[i]] && x === QB[g.qs[i]][2]; }).length; }
  PS.quizNew = function () {
    var idx = QB.map(function (_, i) { return i; }); for (var i = idx.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    ref('quiz').set({ qs: idx.slice(0, 5), answers: {}, by: S.me, at: Date.now() }).then(function () { PS.sendSys('❓ ' + PS.name(S.me) + ' started a quiz round. Open More → Games → Quiz.'); }).catch(PS.err);
  };
  PS.quizAns = function (i) { tx('quiz', function (g) { if (!g) return null; g.answers = g.answers || {}; var a = g.answers[S.me] || []; if (a.length >= g.qs.length) return null; a.push(i); g.answers[S.me] = a; return g; }); };

  // ---------- Truth or Dare ----------
  var TRUTH = ['What is the funniest thing that happened to you this year?', 'Who in this group gives the best treats?', 'What is a food you secretly hate?', 'What was your most embarrassing moment in school?', 'What is one thing you want to learn this year?', 'Which friend here do you call first when in trouble?', 'What is the biggest lie you told your teacher?', 'What is your dream job?', 'What was the last thing you searched on your phone?', 'Which hotel had the worst food you ever ate?', 'What is a habit you want to quit?', 'Who was your childhood hero?'];
  var DARE = ['Send a funny selfie in the group chat.', 'Sing two lines of any song in a voice note.', 'Speak in English only for the next 3 messages.', 'Do 10 push-ups and send a voice note counting.', 'Say something nice about every friend in the group.', 'Change your display name to something funny for one hour.', 'Tell a joke in a voice note.', 'Promise the next chai is on you ☕', 'Send the 5th photo in your gallery (if it is okay to share).', 'Speak like a news anchor in a voice note.', 'Write a two-line poem about the group.', 'Do your best impression of a friend in a voice note.'];
  function todHTML() {
    var g = S.games.tod, h = '<div class="card" style="text-align:center"><b>Truth or Dare</b>';
    if (g && g.player) {
      h += '<div style="margin:12px 0 4px">' + PS.av(g.player, 64) + '</div><div class="big">' + esc(PS.name(g.player)) + '</div>';
      if (g.kind) h += '<div class="tag" style="display:inline-block;margin-top:6px;font-size:13px">' + (g.kind === 't' ? 'TRUTH' : 'DARE') + '</div><div style="font-size:17px;margin:10px 0">' + esc(g.text) + '</div>';
      else h += '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn grow" onclick="PS.todPick(\'t\')">Truth</button><button class="btn grow" style="background:#db2777" onclick="PS.todPick(\'d\')">Dare</button></div>';
    } else h += '<div class="muted" style="margin:10px 0">Spin to choose a friend.</div>';
    return h + '<button class="btn2 full" style="margin-top:12px" onclick="PS.todSpin()">Spin</button></div>';
  }
  PS.todSpin = function () {
    var pl = S.people.map(function (p) { return p.phone; }), last = S.games.tod && S.games.tod.player, pick;
    do { pick = pl[Math.floor(Math.random() * pl.length)]; } while (pl.length > 1 && pick === last);
    ref('tod').set({ player: pick, kind: '', text: '', by: S.me, at: Date.now() }).catch(PS.err);
  };
  PS.todPick = function (k) { var list = k === 't' ? TRUTH : DARE; ref('tod').update({ kind: k, text: list[Math.floor(Math.random() * list.length)], at: Date.now() }).catch(PS.err); };
})();
