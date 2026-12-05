// Jilan Chat v4.20: loaded FIRST (before app.js) so later code can claim a
// Back press (popstate) before the screen router sees it — e.g. the media
// editor closes itself without closing the chat. A guard returns true to
// swallow the event.
(function () {
  var guards = window.__jcPopGuards = window.__jcPopGuards || [];
  window.addEventListener("popstate", function (e) {
    for (var i = 0; i < guards.length; i++) {
      var g = guards[i];
      try { if (g(e)) { e.stopImmediatePropagation(); return; } } catch (x) {}
    }
  });
})();
