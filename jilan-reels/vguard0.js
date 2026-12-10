/* Jilan Reels — vguard0.js (web 1.9.12). Loads before app.js so this popstate
 * listener runs FIRST: if the editor has an unsaved video, vguard.js stops the
 * Back from closing it and asks Save draft / Discard / Cancel. */
window.addEventListener('popstate', function (e) {
  try { if (window.__jrPopGuard && window.__jrPopGuard(e) === true) e.stopImmediatePropagation(); } catch (er) {}
});
