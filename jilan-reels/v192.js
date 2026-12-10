/* Jilan Reels 1.9.2
 * Trim-only posts keep the original file; the stored duration is the trimmed
 * length. Every reel player stops (or loops) at that length.
 * Only enforced when the real file is clearly longer (> 1 s) than the stored
 * length, so older reels are not affected. */
(function () {
  'use strict';
  function end(v) { var e = +(v && v.getAttribute && v.getAttribute('data-end')); return e > 0 ? e : 0; }
  function trimmed(v) { var e = end(v); return !!e && isFinite(v.duration) && v.duration > e + 1; }
  window.JRT = {
    effDur: function (v) { return trimmed(v) ? end(v) : v.duration; },
    isTrimmed: trimmed
  };
  document.addEventListener('timeupdate', function (ev) {
    var v = ev.target; if (!v || v.tagName !== 'VIDEO' || !trimmed(v)) return;
    var e = end(v);
    if (v.currentTime >= e) {
      if (v.loop) { v.currentTime = 0; }
      else { v.pause(); v.currentTime = e; try { v.dispatchEvent(new Event('ended')); } catch (x) {} }
    }
  }, true);
})();
