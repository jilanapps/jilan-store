/* Jilan Reels v1.9.4 — TikTok-style feed (layout only).
 * Download / Save offline / Options move from the right rail into the Share sheet
 * (second row), like TikTok. Long-press Options is unchanged. Never changes data. */
(function () {
  'use strict';
  var SV = function (p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  var IC = {
    dl: SV('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    off: SV('<path d="M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path d="M12 8v6M9 11l3 3 3-3"/>'),
    opt: SV('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>')
  };
  function wrap() {
    var J = window.JR19;
    if (!J || !J.shareSheet || J.shareSheet.__v194) return !!(J && J.shareSheet && J.shareSheet.__v194);
    var orig = J.shareSheet;
    var fn = function (o) {
      orig(o);
      var v = o && o.video; if (!v || !v.id) return;
      var sh = document.getElementById('sheet'); if (!sh) return;
      var body = sh.querySelector('.sh-body'); if (!body || body.querySelector('.act194')) return;
      var photo = window.JRLib && window.JRLib.isPhoto ? window.JRLib.isPhoto(v) : (v.type === 'photo');
      var row = document.createElement('div');
      row.className = 'opt-row share19 act194';
      row.innerHTML =
        (window.JR16 && window.JR16.download ? '<button class="mini" data-a194="dl">' + IC.dl + '<span>Download</span></button>' : '') +
        (!photo && window.JR16 && window.JR16.saveOffline ? '<button class="mini" data-a194="off">' + IC.off + '<span>Save offline</span></button>' : '') +
        '<button class="mini" data-a194="opt">' + IC.opt + '<span>More options</span></button>';
      var qr = body.querySelector('#qr19');
      body.insertBefore(row, qr || null);
      row.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a194]'); if (!b) return;
        var a = b.getAttribute('data-a194'), R = window.JR;
        if (a === 'opt') { if (R && R.openMore) R.openMore(v.id); return; }
        var run = function () { try { if (a === 'dl') window.JR16.download(v); else window.JR16.saveOffline(v); } catch (er) {} };
        if (R && R.closeSheet) R.closeSheet(run); else run();
      });
    };
    fn.__v194 = true;
    J.shareSheet = fn;
    return true;
  }
  if (!wrap()) {
    var n = 0, t = setInterval(function () { if (wrap() || ++n > 80) clearInterval(t); }, 100);
  }
  window.JR194 = { wrap: wrap };
})();
