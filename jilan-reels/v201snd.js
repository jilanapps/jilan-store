/* Jilan Reels 1.9.13 — v201snd.js : "Add sound" (TikTok style)
 * - Sound picker sheet: "Jilan Reels sounds" (original sounds of app videos) and
 *   "From my phone" (an mp3/m4a/any audio file). The chosen piece (15/30/60 s)
 *   is cut on the phone and turned into a small Opus/WebM file (~0.7 MB a minute).
 * - Photo posts, photo slideshows and the video editor can use it.
 * - Photo posts play the sound in the feed (looped, follows Tap for sound / mute).
 *   The sound link is saved inside the post's "fx" data (rules v1.9): {v:1, mu, md}.
 * - "Free music" tab: tracks from Audius (public API, no key), streamed from Audius, never
 *   re-uploaded by us. Saved in fx as {v:1, au:"<track id>", as:start, md:length}.
 *   Credit "via Audius" + Audius API Terms / Privacy Policy links (see LICENSES-SOUNDS.md).
 *   Audius audio is never kept for offline (Audius API Terms allow session caching only).
 * Exposes window.JRSND.
 */
(function () {
  'use strict';
  if (window.JRSND) return;
  var L = window.JRLib || {};
  var AC = window.AudioContext || window.webkitAudioContext;
  var MU_RE = /^https:\/\/res\.cloudinary\.com\/rw1wri3w\/video\/upload\/[A-Za-z0-9_\/-]{1,200}$/;
  var LENS = [15, 30, 60];
  function JR() { return window.JR; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return L.esc ? L.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function toast(m) { if (JR() && JR().toast) JR().toast(m); }
  function fmt(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  /* ================= fx helpers ================= */
  function parseFx(str) { try { var o = JSON.parse(str); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
  var AUD_APP = 'JilanReels', AUD_ID = /^[A-Za-z0-9]{1,20}$/;
  function audStream(id) { return 'https://api.audius.co/v1/tracks/' + id + '/stream?app_name=' + AUD_APP; }
  function num(x, lo, hi) { x = +x; return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : 0; }
  // the sound of a post: {url, as (start s), md (length s), au?} or null
  function segOf(v) {
    if (!v || !v.fx) return null;
    var o = parseFx(v.fx); if (!o || o.v !== 1) return null;
    if (typeof o.au === 'string' && AUD_ID.test(o.au)) return { url: audStream(o.au), au: o.au, as: num(o.as, 0, 36000), md: num(o.md, 0, 600) };
    if (typeof o.mu === 'string' && MU_RE.test(o.mu)) return { url: o.mu, as: 0, md: num(o.md, 0, 600) };
    return null;
  }
  // music link of a post (photo or video), '' if none
  function muOf(v) { var g = segOf(v); return g ? g.url : ''; }
  function fxFor(snd, url) {
    var md = Math.round((snd.dur || 0) * 100) / 100;
    if (snd.au && AUD_ID.test(snd.au)) return JSON.stringify({ v: 1, au: snd.au, as: Math.round((snd.start || 0) * 10) / 10, md: md });
    return JSON.stringify({ v: 1, mu: url, md: md });
  }
  // audio source of a post for "Use this sound": music link first, else the video file
  function audioUrlOf(v) {
    var m = muOf(v); if (m) return m;
    if (!v || !v.video || (L.isPhoto && L.isPhoto(v))) return '';
    return L.origUrl ? L.origUrl(v.video.url) : v.video.url;
  }

  /* ================= tiny WebM (Opus) writer ================= */
  function idBytes(id) { var a = []; while (id > 0) { a.unshift(id & 255); id = Math.floor(id / 256); } return a; }
  function vsize(n) {
    if (n < 127) return [0x80 | n];
    if (n < 16383) return [0x40 | (n >> 8), n & 255];
    if (n < 2097151) return [0x20 | (n >> 16), (n >> 8) & 255, n & 255];
    if (n < 268435455) return [0x10 | (n >>> 24), (n >> 16) & 255, (n >> 8) & 255, n & 255];
    var out = [1], hi = Math.floor(n / 4294967296), lo = n >>> 0;
    out.push(0, 0, 0, hi & 255, (lo >>> 24) & 255, (lo >> 16) & 255, (lo >> 8) & 255, lo & 255);
    return out;
  }
  function cat(parts) {
    var n = 0; parts.forEach(function (p) { n += p.length; });
    var u = new Uint8Array(n), o = 0; parts.forEach(function (p) { u.set(p, o); o += p.length; }); return u;
  }
  function el(id, body) { body = body instanceof Uint8Array ? body : cat(body); return cat([new Uint8Array(idBytes(id)), new Uint8Array(vsize(body.length)), body]); }
  function uint(id, n) { var a = []; do { a.unshift(n & 255); n = Math.floor(n / 256); } while (n > 0); return el(id, new Uint8Array(a)); }
  function str(id, s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return el(id, a); }
  function flt(id, f) { var b = new ArrayBuffer(8); new DataView(b).setFloat64(0, f); return el(id, new Uint8Array(b)); }
  function opusHead(ch, preskip, rate) {
    var b = new Uint8Array(19), d = new DataView(b.buffer);
    'OpusHead'.split('').forEach(function (c, i) { b[i] = c.charCodeAt(0); });
    b[8] = 1; b[9] = ch; d.setUint16(10, preskip, true); d.setUint32(12, rate, true); d.setInt16(16, 0, true); b[18] = 0;
    return b;
  }
  // packets: [{data:Uint8Array, ts: microseconds}]
  function webm(packets, ch, durSec, head) {
    var hdr = el(0x1A45DFA3, [uint(0x4286, 1), uint(0x42F7, 1), uint(0x42F2, 4), uint(0x42F3, 8), str(0x4282, 'webm'), uint(0x4287, 4), uint(0x4285, 2)]);
    var info = el(0x1549A966, [uint(0x2AD7B1, 1000000), str(0x4D80, 'JilanReels'), str(0x5741, 'JilanReels'), flt(0x4489, durSec * 1000)]);
    var track = el(0xAE, [uint(0xD7, 1), uint(0x73C5, 1), uint(0x83, 2), str(0x86, 'A_OPUS'), el(0x63A2, head || opusHead(ch, 312, 48000)),
      uint(0x56AA, 6500000), uint(0x56BB, 80000000), el(0xE1, [flt(0xB5, 48000), uint(0x9F, ch)])]);
    var tracks = el(0x1654AE6B, [track]);
    var clusters = [], i = 0;
    while (i < packets.length) {
      var t0 = Math.round(packets[i].ts / 1000), blocks = [uint(0xE7, t0)];
      while (i < packets.length) {
        var rel = Math.round(packets[i].ts / 1000) - t0;
        if (rel > 30000) break;
        var p = packets[i].data, b = new Uint8Array(4 + p.length);
        b[0] = 0x81; b[1] = (rel >> 8) & 255; b[2] = rel & 255; b[3] = 0x80; b.set(p, 4);
        blocks.push(el(0xA3, b)); i++;
      }
      clusters.push(el(0x1F43B675, blocks));
    }
    var seg = el(0x18538067, [info, tracks].concat(clusters));
    return new Blob([hdr, seg], { type: 'audio/webm' });
  }

  /* ================= cut + encode ================= */
  function decode(arrayBuf) {
    if (!AC) return Promise.reject(new Error('Sound is not supported on this phone.'));
    var ctx = new AC();
    return new Promise(function (ok, no) {
      var done = false;
      var p = ctx.decodeAudioData(arrayBuf, function (b) { if (!done) { done = true; ok(b); } }, function () { if (!done) { done = true; no(new Error('Could not read this sound file.')); } });
      if (p && p.then) p.then(function (b) { if (!done) { done = true; ok(b); } }, function () { if (!done) { done = true; no(new Error('Could not read this sound file.')); } });
    }).then(function (b) { try { ctx.close(); } catch (e) {} return b; }, function (e) { try { ctx.close(); } catch (x) {} throw e; });
  }
  // cut [start, start+len) to a 48 kHz stereo buffer, soft 0.3 s fade in/out
  function cut(buf, start, len) {
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    len = Math.max(1, Math.min(len, buf.duration - start));
    var ch = Math.min(2, buf.numberOfChannels || 1), oc = new OAC(ch, Math.ceil(48000 * len), 48000);
    var src = oc.createBufferSource(), g = oc.createGain(); src.buffer = buf; src.connect(g); g.connect(oc.destination);
    var f = Math.min(0.3, len / 4);
    g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, f); g.gain.setValueAtTime(1, Math.max(f, len - f)); g.gain.linearRampToValueAtTime(0, len);
    src.start(0, start, len);
    return oc.startRendering ? new Promise(function (ok, no) {
      var r = oc.startRendering(); if (r && r.then) r.then(ok, no); else oc.oncomplete = function (e) { ok(e.renderedBuffer); };
    }) : Promise.reject(new Error('Sound is not supported on this phone.'));
  }
  function encodeWebCodecs(buf, onP) {
    var ch = buf.numberOfChannels, cfg = { codec: 'opus', sampleRate: 48000, numberOfChannels: ch, bitrate: ch > 1 ? 96000 : 64000 };
    return window.AudioEncoder.isConfigSupported(cfg).then(function (s) {
      if (!s || !s.supported) throw new Error('nocodec');
      return new Promise(function (ok, no) {
        var packets = [], head = null;
        var enc = new window.AudioEncoder({
          output: function (chunk, meta) {
            var d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); packets.push({ data: d, ts: chunk.timestamp });
            if (!head && meta && meta.decoderConfig && meta.decoderConfig.description) {
              var x = meta.decoderConfig.description; x = x instanceof ArrayBuffer ? new Uint8Array(x) : new Uint8Array(x.buffer || x, x.byteOffset || 0, x.byteLength);
              if (x.length >= 19 && String.fromCharCode.apply(null, x.subarray(0, 8)) === 'OpusHead') head = new Uint8Array(x);
            }
          },
          error: function (e) { no(e); }
        });
        enc.configure(cfg);
        var N = buf.length, step = 48000, chans = [];
        for (var c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
        for (var o = 0; o < N; o += step) {
          var n = Math.min(step, N - o), data = new Float32Array(n * ch);
          for (var k = 0; k < ch; k++) data.set(chans[k].subarray(o, o + n), k * n);
          var ad = new window.AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: ch, timestamp: Math.round(o / 48 * 1000), data: data });
          enc.encode(ad); ad.close();
        }
        enc.flush().then(function () {
          try { enc.close(); } catch (e) {}
          if (!packets.length) { no(new Error('nocodec')); return; }
          packets.sort(function (a, b) { return a.ts - b.ts; });
          if (onP) onP(1);
          ok(webm(packets, ch, buf.duration, head));
        }, no);
      });
    });
  }
  // fallback: play the cut piece once into MediaRecorder (takes as long as the piece)
  function encodeRecorder(buf, onP) {
    return new Promise(function (ok, no) {
      if (!window.MediaRecorder || !AC) { no(new Error('Sound is not supported on this phone.')); return; }
      var ctx = new AC(), dest = ctx.createMediaStreamDestination(), src = ctx.createBufferSource();
      src.buffer = buf; src.connect(dest);
      var mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].filter(function (m) { return !MediaRecorder.isTypeSupported || MediaRecorder.isTypeSupported(m); })[0] || '';
      var mr; try { mr = mime ? new MediaRecorder(dest.stream, { mimeType: mime, audioBitsPerSecond: 96000 }) : new MediaRecorder(dest.stream); } catch (e) { no(new Error('Sound is not supported on this phone.')); return; }
      var chunks = [], t0 = 0, iv = 0;
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () { clearInterval(iv); try { ctx.close(); } catch (e) {} ok(new Blob(chunks, { type: (mime || 'audio/webm').split(';')[0] })); };
      src.onended = function () { setTimeout(function () { if (mr.state === 'recording') mr.stop(); }, 150); };
      var go = function () { mr.start(500); src.start(); t0 = ctx.currentTime; iv = setInterval(function () { if (onP) onP(Math.min(0.99, (ctx.currentTime - t0) / buf.duration)); }, 300); };
      if (ctx.resume) ctx.resume().then(go, go); else go();
    });
  }
  function encode(buf, onP) {
    if (window.AudioEncoder && window.AudioData) return encodeWebCodecs(buf, onP).catch(function () { return encodeRecorder(buf, onP); });
    return encodeRecorder(buf, onP);
  }
  function upload(blob, onP) {
    var c = window.JR_CLOUDINARY || {};
    return new Promise(function (ok, no) {
      if (!c.cloudName || !c.uploadPreset) return no(new Error('Upload is not set up.'));
      if (blob.size > 8 * 1048576) return no(new Error('This sound is too big.'));
      var fd = new FormData(); fd.append('file', blob, /mp4/.test(blob.type) ? 'sound.mp4' : 'sound.webm');
      fd.append('upload_preset', c.uploadPreset); fd.append('tags', 'jilan-reels,jr-sound');
      var x = new XMLHttpRequest(); x.open('POST', 'https://api.cloudinary.com/v1_1/' + c.cloudName + '/video/upload');
      x.upload.onprogress = function (e) { if (e.lengthComputable && onP) onP(e.loaded / e.total); };
      x.onload = function () {
        try {
          var r = JSON.parse(x.responseText);
          if (x.status !== 200) throw new Error((r.error && r.error.message) || 'Upload failed.');
          if (!/^[A-Za-z0-9_\/-]{1,200}$/.test(r.public_id || '')) throw new Error('Upload failed: bad response.');
          var u = 'https://res.cloudinary.com/' + c.cloudName + '/video/upload/' + r.public_id;
          if (!MU_RE.test(u)) throw new Error('Upload failed.');
          ok(u);
        } catch (e) { no(e); }
      };
      x.onerror = function () { no(new Error('Upload failed. Check your internet.')); };
      x.send(fd);
    });
  }
  // a chosen sound -> link on Cloudinary (uploaded once, cached on the object)
  function ensureUploaded(snd, onP) {
    if (snd.au) return Promise.resolve(audStream(snd.au));   // Audius: streamed, never uploaded
    if (snd.url) return Promise.resolve(snd.url);
    return upload(snd.blob, onP).then(function (u) { snd.url = u; return u; });
  }

  /* ================= picker UI ================= */
  var prevA = null;
  function stopPrev() { if (prevA) { try { prevA.pause(); } catch (e) {} prevA = null; } $$('.snd-play.on').forEach(function (b) { b.classList.remove('on'); b.textContent = 'Play'; }); }
  function css() {
    if (document.getElementById('jrSndCss')) return;
    var st = document.createElement('style'); st.id = 'jrSndCss';
    st.textContent = '.snd-tabs{display:flex;gap:6px;margin:0 0 10px}.snd-tabs button{flex:1;padding:9px 6px;border-radius:10px;background:rgba(127,127,127,.15);font-weight:600;font-size:13.5px}' +
      '.snd-tabs button.on{background:#fe2c55;color:#fff}.snd-q{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;margin-bottom:8px;font-size:14px}' +
      '.snd-list{max-height:46vh;overflow:auto}.snd-row{display:flex;align-items:center;gap:8px;padding:8px 2px;border-bottom:1px solid rgba(127,127,127,.15)}' +
      '.snd-row .snd-t{flex:1;min-width:0}.snd-row b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.snd-row span{font-size:12px;opacity:.65}' +
      '.snd-row button{padding:7px 11px;border-radius:16px;font-size:12.5px;font-weight:700;background:rgba(127,127,127,.18)}.snd-row button.snd-use{background:#fe2c55;color:#fff}' +
      '.snd-play.on{background:#25f4ee;color:#000}.snd-cut{padding:4px 0}.snd-cut input[type=range]{width:100%}.snd-lens{display:flex;gap:6px;margin:8px 0}.snd-lens button{flex:1;padding:8px;border-radius:10px;background:rgba(127,127,127,.15);font-weight:700}' +
      '.snd-lens button.on{background:#fe2c55;color:#fff}.snd-chip{display:flex;align-items:center;gap:8px;margin:6px 0 10px;padding:9px 12px;border-radius:12px;background:rgba(127,127,127,.15);font-size:14px;font-weight:600}' +
      '.snd-chip .snd-n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.snd-chip .snd-x{padding:2px 8px;font-size:16px;opacity:.75}.snd-chip svg{width:18px;height:18px;flex:none}' +
      '.snd-note{font-size:12px;opacity:.7;margin:6px 0}.snd-qc{display:flex;gap:6px;overflow-x:auto;margin:0 0 8px;padding-bottom:2px}.snd-qc button{flex:none;padding:6px 11px;border-radius:14px;background:rgba(127,127,127,.15);font-size:12.5px;font-weight:600}' +
      '.snd-qc button.on{background:#25f4ee;color:#000}.snd-credit{font-size:11.5px;opacity:.7;margin-top:8px}.snd-credit a{color:inherit;text-decoration:underline}';
    document.head.appendChild(st);
  }
  var MUSIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';

  // group app videos by sound
  function soundsFrom(list) {
    var m = {};
    (list || []).forEach(function (v) {
      if (!v || v.hidden || (L.isScheduled && L.isScheduled(v))) return;
      if (window.JRApi && JRApi.isBlocked && JRApi.isBlocked(v.ownerUid)) return;
      var a = audioUrlOf(v); if (!a) return;
      var id = v.soundId || v.id, name = v.soundName || ('Original sound - ' + (v.ownerName || v.ownerUsername || ''));
      var g = segOf(v);
      if (!m[id]) m[id] = { id: id, name: name, owner: v.ownerUsername || '', count: 0, views: 0, v: v, audio: a, seg: g };
      m[id].count++; m[id].views += v.views || 0;
      if (v.id === id) { m[id].v = v; m[id].audio = a; m[id].seg = g; }   // the original post is the best source
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return (b.count - a.count) || (b.views - a.views); });
  }
  function loadSounds() {
    var have = [];
    try { var c = JR() && JR().cache; if (c) Object.keys(c).forEach(function (k) { have.push(c[k]); }); } catch (e) {}
    var Api = window.JRApi;
    var more = Api && Api.feedPage ? Api.feedPage(null, 60).then(function (r) { return (r && (r.items || r)) || []; }).catch(function () { return []; }) : Promise.resolve([]);
    return more.then(function (l) { var seen = {}; return have.concat(l).filter(function (v) { if (!v || seen[v.id]) return false; seen[v.id] = 1; return true; }); }).then(soundsFrom);
  }
  function fetchBuf(url, onP) {
    return fetch(url, { mode: 'cors', credentials: 'omit' }).then(function (r) {
      if (!r.ok) throw new Error('Could not load this sound. Check your internet.');
      var total = +r.headers.get('content-length') || 0;
      if (total > 80 * 1048576) throw new Error('This video is too big to take its sound.');
      if (!r.body || !r.body.getReader || !total) return r.arrayBuffer();
      var rd = r.body.getReader(), got = 0, parts = [];
      return (function pump() { return rd.read().then(function (x) { if (x.done) return; parts.push(x.value); got += x.value.length; if (onP) onP(got / total); return pump(); }); })().then(function () { return cat(parts).buffer; });
    });
  }

  /* ---- Audius (Free music) ---- */
  var AUD_TERMS = 'https://marcus.audius.co/documents/ApiTerms.pdf', AUD_PRIV = 'https://artist-coins.audius.co/documents/PrivacyPolicy.pdf';
  var AUD_CHIPS = [['top', 'Trending'], ['naat', 'Naat / Nasheed'], ['calm', 'Calm'], ['inst', 'Instrumental'], ['lofi', 'Lofi'], ['happy', 'Happy']];
  var AUD_CHIP_Q = { top: null, naat: ['naat sharif', 'naat', 'nasheed no music', 'islamic background nasheed'], calm: ['calm relaxing'], inst: ['instrumental'], lofi: ['lofi'], happy: ['happy upbeat'] };
  // no war / political / militant anthems (Dr Asif: never siyasi), no adult words (L.badWord)
  var AUD_BLOCK = /(jihad|jehad|mujahid|mujahed|soldier|army|militar|war\b|battle|revolution|syria|isis|daesh|khilaf|caliph|taliban|hamas|martyr|shaheed|shahid|militant|politic|election|imran khan|nawaz|zardari|bhutto|modi|tlp\b|pti\b|الجهاد|جهاد|مجاهد|الشهادة|شهيد|بايعوا|استخلف|خلافة|الدولة|قتال|جيش|ثورة|سوريا|معركة|سيف|جہاد|مجاہد|سیاس)/i;
  var AUD_BLOCK_USER = /^(nasheed|alhanbali)$/i;
  var audHost = null;
  function audiusHost() {
    if (audHost) return Promise.resolve(audHost);
    return fetch('https://api.audius.co', { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (j) {
      var l = ((j && j.data) || []).filter(function (h) { return typeof h === 'string' && /^https:\/\/[A-Za-z0-9.-]{3,100}$/.test(h); });
      return (audHost = l.length ? l[Math.floor(Math.random() * l.length)] : 'https://api.audius.co');
    }).catch(function () { return (audHost = 'https://api.audius.co'); });
  }
  function audOk(t) {
    if (!t || !AUD_ID.test(t.id || '') || t.is_delete || t.is_streamable === false || t.stream_conditions || t.is_unlisted) return false;
    if (!(t.duration >= 10)) return false;
    var u = t.user || {}, txt = [t.title, t.tags, t.description, t.genre, u.name, u.handle].join(' ');
    if (AUD_BLOCK.test(txt) || AUD_BLOCK_USER.test(u.name || '') || AUD_BLOCK_USER.test(u.handle || '')) return false;
    if (L.badWord && L.badWord(String(t.title || '') + ' ' + (t.tags || '') + ' ' + (u.name || ''))) return false;
    return true;
  }
  function audMap(t) { return { au: t.id, title: String(t.title || 'Untitled').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70), artist: String((t.user && t.user.name) || 'Audius artist').slice(0, 40), dur: t.duration }; }
  // queries: null = trending, else a list of searches (merged)
  function audList(queries) {
    return audiusHost().then(function (h) {
      var urls = queries ? queries.map(function (q) { return h + '/v1/tracks/search?query=' + encodeURIComponent(q) + '&limit=30&app_name=' + AUD_APP; })
        : [h + '/v1/tracks/trending?limit=50&app_name=' + AUD_APP];
      return Promise.all(urls.map(function (u) { return fetch(u, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('x'); return r.json(); }).then(function (j) { return (j && j.data) || []; }).catch(function () { return null; }); }));
    }).then(function (res) {
      if (res.every(function (x) { return x === null; })) { audHost = null; throw new Error('Free music could not load.'); }
      var seen = {}, out = [];
      res.forEach(function (l) { (l || []).forEach(function (t) { if (audOk(t) && !seen[t.id]) { seen[t.id] = 1; out.push(audMap(t)); } }); });
      out = out.slice(0, 60); if (!queries) out._chip = 'top';
      return out;
    });
  }

  // main entry: pick({title}) -> Promise<{blob, dur, name, soundId?, url?}> (rejects 'cancel' if closed)
  function pick(opts) {
    opts = opts || {}; css();
    return new Promise(function (resolve, reject) {
      var settled = false, buf = null, meta = null;
      var fin = function (v) { if (settled) return; settled = true; stopPrev(); resolve(v); };
      var html = JR().head(opts.title || 'Add sound') + '<div class="sh-body snd-body">' +
        '<div class="snd-tabs"><button data-tab="app" class="on">Jilan Reels sounds</button><button data-tab="free">Free music</button><button data-tab="phone">From my phone</button></div>' +
        '<div id="sndPane"></div><input type="file" id="sndFile" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus" hidden></div>';
      JR().openSheet(html, function (sh) {
        var pane = $('#sndPane', sh), all = null;
        var watch = setInterval(function () {
          if (settled) { clearInterval(watch); return; }
          if (!document.body.contains(pane) || sh.classList.contains('hidden')) { clearInterval(watch); stopPrev(); settled = true; reject(new Error('cancel')); }
        }, 300);
        function tab(t) {
          stopPrev();
          $$('.snd-tabs button', sh).forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
          if (t === 'app') appPane(); else if (t === 'free') freePane(); else phonePane();
        }
        $$('.snd-tabs button', sh).forEach(function (b) { b.addEventListener('click', function () { tab(b.dataset.tab); }); });
        function appPane() {
          pane.innerHTML = '<input class="snd-q" id="sndQ" placeholder="Search sound or @username"><div class="snd-list" id="sndList"><div class="center" style="padding:24px"><div class="spinner"></div></div></div>';
          var paint = function () {
            var qi = $('#sndQ', sh); if (!qi) return;   // user moved to another tab
            var q = (qi.value || '').trim().toLowerCase().replace(/^@/, '');
            var l = (all || []).filter(function (s) { return !q || (s.name + ' ' + s.owner).toLowerCase().indexOf(q) >= 0; }).slice(0, 60);
            var box = $('#sndList', sh); if (!box) return;
            box.innerHTML = l.length ? l.map(function (s, i) {
              return '<div class="snd-row" data-i="' + all.indexOf(s) + '"><div class="snd-t"><b>' + esc(s.name) + '</b><span>@' + esc(s.owner) + ' · ' + s.count + ' video' + (s.count > 1 ? 's' : '') + '</span></div>' +
                '<button class="snd-play">Play</button><button class="snd-use">Use</button></div>';
            }).join('') : '<div class="empty small"><b>No sounds found</b></div>';
          };
          $('#sndQ', sh).addEventListener('input', paint);
          $('#sndList', sh).addEventListener('click', function (e) {
            var row = e.target.closest('.snd-row'); if (!row) return; var s = all[+row.dataset.i]; if (!s) return;
            if (e.target.closest('.snd-play')) {
              var b = e.target.closest('.snd-play'), was = b.classList.contains('on'); stopPrev(); if (was) return;
              prevA = new Audio(s.audio); prevA.crossOrigin = 'anonymous'; prevA.play().catch(function () { toast('Could not play this sound.'); });
              b.classList.add('on'); b.textContent = 'Stop';
            } else if (e.target.closest('.snd-use')) {
              stopPrev(); meta = { name: s.name, soundId: s.id };
              var g = s.seg;
              if (g && g.au) { audCut({ au: g.au, name: s.name, dur: g.as + g.md, start: g.as, len: g.md, soundId: s.id }); return; }
              if (g && g.md > 0 && g.md <= 61) { JR().closeSheet(function () { fin({ url: g.url, previewUrl: g.url, dur: g.md, name: s.name, soundId: s.id }); }); return; }
              pane.innerHTML = '<div class="snd-note" id="sndLoad">Loading sound... 0%</div>';
              fetchBuf(s.audio, function (f) { var n = $('#sndLoad', sh); if (n) n.textContent = 'Loading sound... ' + Math.round(f * 100) + '%'; })
                .then(decode).then(function (b) { buf = b; cutPane(); })
                .catch(function (er) { toast(er.message || 'Could not load this sound.'); appPane(); });
            }
          });
          if (all) paint(); else loadSounds().then(function (l) { all = l; paint(); }).catch(function () { all = []; paint(); });
        }
        var freeQ = '', freeChip = 'top', freeList = null;
        function freePane() {
          pane.innerHTML = '<input class="snd-q" id="sndFQ" placeholder="Search free music" value="' + esc(freeQ) + '">' +
            '<div class="snd-qc">' + AUD_CHIPS.map(function (c) { return '<button data-c="' + c[0] + '"' + (freeChip === c[0] ? ' class="on"' : '') + '>' + esc(c[1]) + '</button>'; }).join('') + '</div>' +
            '<div class="snd-list" id="sndFL"><div class="center" style="padding:24px"><div class="spinner"></div></div></div>' +
            '<div class="snd-credit">Free music via Audius. Songs belong to their artists. <a href="' + AUD_TERMS + '" target="_blank" rel="noopener">Audius API Terms</a> · <a href="' + AUD_PRIV + '" target="_blank" rel="noopener">Audius Privacy</a></div>';
          var box = $('#sndFL', sh), tok = 0;
          var paint = function () {
            if (!box || !document.body.contains(box)) return;
            box.innerHTML = freeList && freeList.length ? freeList.map(function (t, i) {
              return '<div class="snd-row" data-i="' + i + '"><div class="snd-t"><b>' + esc(t.title) + '</b><span>' + esc(t.artist) + ' · ' + fmt(t.dur) + ' · via Audius</span></div>' +
                '<button class="snd-play">Play</button><button class="snd-use">Use</button></div>';
            }).join('') : (freeList ? '<div class="empty small"><b>No music found</b><span>Try another word.</span></div>' : '<div class="empty small"><b>Free music could not load</b><span>Check your internet and try again.</span></div>');
          };
          var load = function () {
            var my = ++tok; box.innerHTML = '<div class="center" style="padding:24px"><div class="spinner"></div></div>';
            audList(freeQ ? [freeQ] : (AUD_CHIP_Q[freeChip] || null)).then(function (l) { if (my !== tok) return; freeList = l; paint(); })
              .catch(function () { if (my !== tok) return; freeList = null; paint(); });
          };
          var tmr = null;
          $('#sndFQ', sh).addEventListener('input', function () { var q = this.value.trim(); clearTimeout(tmr); tmr = setTimeout(function () { freeQ = q; if (q) { freeChip = ''; $$('.snd-qc button', sh).forEach(function (b) { b.classList.remove('on'); }); } else if (!freeChip) freeChip = 'top'; load(); }, 450); });
          $$('.snd-qc button', sh).forEach(function (b) { b.addEventListener('click', function () {
            freeChip = b.dataset.c; freeQ = ''; $('#sndFQ', sh).value = ''; $$('.snd-qc button', sh).forEach(function (x) { x.classList.toggle('on', x === b); }); stopPrev(); load();
          }); });
          box.addEventListener('click', function (e) {
            var row = e.target.closest('.snd-row'); if (!row || !freeList) return; var t = freeList[+row.dataset.i]; if (!t) return;
            if (e.target.closest('.snd-play')) {
              var b = e.target.closest('.snd-play'), was = b.classList.contains('on'); stopPrev(); if (was) return;
              prevA = new Audio(audStream(t.au)); prevA.play().catch(function () { toast('This song is not available now.'); stopPrev(); });
              prevA.onerror = function () { toast('This song is not available now.'); stopPrev(); };
              b.classList.add('on'); b.textContent = 'Stop';
            } else if (e.target.closest('.snd-use')) {
              stopPrev(); audCut({ au: t.au, name: t.title + ' - ' + t.artist + ' (Audius)', dur: t.dur, start: 0 });
            }
          });
          if (freeList && !freeQ && freeChip === 'top' && freeList._chip === 'top') paint(); else load();   // reuse trending list
        }
        // choose the part of an Audius song (no download: it plays from Audius)
        function audCut(t) {
          var D = Math.max(1, t.dur || 0), len = t.len || Math.min(30, D), start = Math.min(t.start || 0, Math.max(0, D - len));
          var a = new Audio(audStream(t.au)); a.preload = 'metadata'; var playing = false, dead = false;
          a.onerror = function () { dead = true; toast('This song is not available now.'); };
          pane.innerHTML = '<div class="snd-chip">' + MUSIC + '<span class="snd-n">' + esc(t.name) + '</span><span>' + fmt(D) + '</span></div>' +
            '<div class="snd-cut"><div class="snd-note">Start from: <b id="sndSt">' + fmt(start) + '</b> · length <b id="sndLn">' + fmt(len) + '</b></div><input type="range" id="sndR" min="0" max="' + Math.max(0, D - len).toFixed(1) + '" step="0.5" value="' + start + '"></div>' +
            '<div class="snd-lens">' + LENS.map(function (x) { return '<button data-l="' + x + '"' + (x > D + 0.5 ? ' disabled' : '') + (x === len ? ' class="on"' : '') + '>' + x + ' s</button>'; }).join('') + '</div>' +
            '<div class="row"><button class="bigbtn alt small" id="sndTry">Play</button><button class="bigbtn small" id="sndOk">Use this sound</button></div>' +
            '<div class="snd-credit">Plays from Audius (via Audius). If the artist removes it, your post stays without sound.</div>';
          var r = $('#sndR', sh);
          var stopTry = function () { playing = false; try { a.pause(); } catch (e) {} var b = $('#sndTry', sh); if (b) b.textContent = 'Play'; };
          var upd = function () { start = +r.value || 0; $('#sndSt', sh).textContent = fmt(start); $('#sndLn', sh).textContent = fmt(len); };
          a.addEventListener('timeupdate', function () { if (playing && a.currentTime >= start + len) stopTry(); });
          r.addEventListener('input', function () { stopTry(); upd(); });
          $$('.snd-lens button', sh).forEach(function (b) { b.addEventListener('click', function () {
            if (b.disabled) return; stopTry(); len = Math.min(+b.dataset.l, D); r.max = Math.max(0, D - len).toFixed(1); if (+r.value > +r.max) r.value = r.max;
            $$('.snd-lens button', sh).forEach(function (x) { x.classList.toggle('on', x === b); }); upd();
          }); });
          $('#sndTry', sh).addEventListener('click', function () {
            if (playing) { stopTry(); return; }
            try { a.currentTime = start; } catch (e) {}
            playing = true; this.textContent = 'Stop'; a.play().catch(function () { stopTry(); toast('This song is not available now.'); });
          });
          prevA = a;
          $('#sndOk', sh).addEventListener('click', function () {
            stopTry(); if (dead) { toast('This song is not available now. Choose another.'); return; }
            var nm = L.cleanText ? L.cleanText(t.name, 60) : String(t.name).slice(0, 60);
            if (L.badWord && L.badWord(nm)) nm = 'Free music (Audius)';
            var out = { au: t.au, start: Math.round(start * 10) / 10, dur: Math.round(len * 100) / 100, name: nm, previewUrl: audStream(t.au) };
            if (t.soundId) out.soundId = t.soundId;
            JR().closeSheet(function () { fin(out); });
          });
        }
        function phonePane() {
          pane.innerHTML = '<p class="snd-note">Choose a song or sound from your phone (mp3, m4a...). Only use music you have the right to use.</p>' +
            '<button class="bigbtn small" id="sndPick">' + MUSIC + ' Choose sound file</button>';
          $('#sndPick', sh).addEventListener('click', function () { var f = $('#sndFile', sh); f.value = ''; f.click(); });
        }
        $('#sndFile', sh).addEventListener('change', function () {
          var f = this.files && this.files[0]; if (!f) return;
          if (f.size > 60 * 1048576) { toast('This file is too big.'); return; }
          var nm = String(f.name || 'My sound').replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[_]+/g, ' ').slice(0, 50);
          meta = { name: nm || 'My sound' };
          pane.innerHTML = '<div class="snd-note">Reading sound...</div>';
          f.arrayBuffer().then(decode).then(function (b) { buf = b; cutPane(); }).catch(function (er) { toast(er.message || 'Could not read this sound file.'); phonePane(); });
        });
        function cutPane() {
          var D = buf.duration, len = LENS.filter(function (x) { return x <= D + 0.5; }).pop() || D; if (D > 30) len = 30; len = Math.min(len, D);
          var start = 0;
          pane.innerHTML = '<div class="snd-chip">' + MUSIC + '<span class="snd-n">' + esc(meta.name) + '</span><span>' + fmt(D) + '</span></div>' +
            '<div class="snd-cut"><div class="snd-note">Start from: <b id="sndSt">0:00</b> · length <b id="sndLn">' + fmt(len) + '</b></div><input type="range" id="sndR" min="0" max="' + Math.max(0, D - len).toFixed(1) + '" step="0.5" value="0"></div>' +
            '<div class="snd-lens">' + LENS.map(function (x) { return '<button data-l="' + x + '"' + (x > D + 0.5 ? ' disabled' : '') + (x === len ? ' class="on"' : '') + '>' + x + ' s</button>'; }).join('') + '</div>' +
            '<div class="row"><button class="bigbtn alt small" id="sndTry">Play</button><button class="bigbtn small" id="sndOk">Use this sound</button></div><div class="snd-note" id="sndProg"></div>';
          var r = $('#sndR', sh), ctx = null, node = null;
          var stopTry = function () { if (node) { try { node.stop(); } catch (e) {} node = null; } if (ctx) { try { ctx.close(); } catch (e) {} ctx = null; } var b = $('#sndTry', sh); if (b) b.textContent = 'Play'; };
          var upd = function () { start = +r.value || 0; $('#sndSt', sh).textContent = fmt(start); $('#sndLn', sh).textContent = fmt(len); };
          r.addEventListener('input', function () { stopTry(); upd(); });
          $$('.snd-lens button', sh).forEach(function (b) { b.addEventListener('click', function () {
            if (b.disabled) return; stopTry(); len = Math.min(+b.dataset.l, D); r.max = Math.max(0, D - len).toFixed(1); if (+r.value > +r.max) r.value = r.max;
            $$('.snd-lens button', sh).forEach(function (x) { x.classList.toggle('on', x === b); }); upd();
          }); });
          $('#sndTry', sh).addEventListener('click', function () {
            if (node) { stopTry(); return; }
            ctx = new AC(); node = ctx.createBufferSource(); node.buffer = buf; node.connect(ctx.destination); node.start(0, start, len);
            node.onended = stopTry; this.textContent = 'Stop';
          });
          $('#sndOk', sh).addEventListener('click', function () {
            stopTry(); var btn = this; btn.disabled = true; var pr = $('#sndProg', sh);
            pr.textContent = 'Preparing sound...';
            cut(buf, start, len).then(function (piece) {
              return encode(piece, function (f) { if (pr) pr.textContent = 'Preparing sound... ' + Math.round(f * 100) + '%'; }).then(function (blob) {
                var out = { blob: blob, dur: Math.round(piece.duration * 100) / 100, name: L.cleanText ? L.cleanText(meta.name, 60) : meta.name.slice(0, 60), previewUrl: URL.createObjectURL(blob) };
                if (meta.soundId) out.soundId = meta.soundId;
                JR().closeSheet(function () { fin(out); });
              });
            }).catch(function (e) { btn.disabled = false; pr.textContent = ''; toast((e && e.message) || 'Could not prepare this sound.'); });
          });
        }
        tab(opts.tab === 'phone' ? 'phone' : 'app');
      });
    });
  }

  // a small "Add sound" chip for composers. The picker uses the shared sheet, so the composer
  // saves its state, calls onPick() (which opens the picker) and re-opens itself afterwards.
  function chipHtml(cur) {
    css();
    return '<button type="button" class="snd-chip" data-snd="pick">' + MUSIC + '<span class="snd-n">' + (cur ? esc(cur.name) : 'Add sound') + '</span>' +
      (cur ? '<span>' + fmt(cur.dur) + '</span><span class="snd-x" data-snd="x" aria-label="Remove sound">\u00d7</span>' : '') + '</button>';
  }
  function wireChip(root, onPick, onRemove) {
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-snd=x]')) { e.preventDefault(); onRemove(); return; }
      if (e.target.closest('[data-snd=pick]')) { e.preventDefault(); onPick(); }
    });
  }

  /* ================= feed: photo posts with sound ================= */
  // app.js puts <audio class="jr-mu"> in the reel; it is played/paused/muted like a video.
  function reelAudioHtml(v, soundOn) {
    var g = segOf(v); if (!g) return '';
    var src = v._muLocal || g.url;   // offline copy (Cloudinary sounds only)
    return '<audio class="jr-mu" data-src="' + esc(src) + '" data-as="' + g.as + '" data-md="' + g.md + '"' + (g.au ? ' data-au="1"' : '') +
      ' loop preload="none"' + (soundOn ? '' : ' muted') + '></audio>';
  }
  // keep a sound inside its chosen part (start "as", length "md"); a dead link just stays silent
  function segFix(a) {
    var as = +a.dataset.as || 0, md = +a.dataset.md || 0;
    if (as > 0 && a.currentTime < as - 0.3) { try { a.currentTime = as; } catch (e) {} return; }
    if (md > 0 && a.currentTime >= as + md) { try { a.currentTime = as; } catch (e) {} }
  }
  ['timeupdate', 'loadedmetadata', 'play'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { var a = e.target; if (a && a.classList && a.classList.contains('jr-mu')) segFix(a); }, true);
  });
  document.addEventListener('error', function (e) {
    var a = e.target; if (a && a.classList && a.classList.contains('jr-mu')) { a.dataset.dead = '1'; try { a.pause(); } catch (x) {} }
  }, true);
  // a playable element for "Use this sound" / slideshow (Audius part starts at "as")
  function audioEl(snd) {
    var a = new Audio(); a.crossOrigin = 'anonymous'; a.preload = 'auto';
    a.src = snd.previewUrl || snd.url || (snd.au ? audStream(snd.au) : '');
    a._st = +snd.start || 0; a._len = +snd.dur || 0;
    if (a._st) a.addEventListener('loadedmetadata', function () { try { a.currentTime = a._st; } catch (e) {} }, { once: true });
    a.addEventListener('timeupdate', function () { if (a.loop && a._len && a.currentTime >= a._st + a._len) { try { a.currentTime = a._st; } catch (e) {} } });
    return a;
  }
  // "Use this sound" on a post: its added music (Cloudinary or Audius part) as a playable element, or null
  function useEl(v) { var g = segOf(v); return g ? audioEl({ url: g.url, au: g.au, start: g.as, dur: g.md }) : null; }

  window.JRSND = { pick: pick, chipHtml: chipHtml, wireChip: wireChip, upload: upload, ensureUploaded: ensureUploaded, encode: encode, cut: cut, decode: decode, webm: webm,
    muOf: muOf, segOf: segOf, audStream: audStream, audList: audList, audOk: audOk, audioEl: audioEl, useEl: useEl, fxFor: fxFor, audioUrlOf: audioUrlOf, reelAudioHtml: reelAudioHtml, MU_RE: MU_RE };
})();
