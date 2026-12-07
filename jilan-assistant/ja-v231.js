/* ja-v231.js — 2026-12-07
   Play Store build must NEVER show the store (sideload APK) update card.
   The Play build's nativeInfo() returns "play":true (store build has no such key),
   and the Play app also injects window.JA_PLAY=true after page load.
   Old guard raced: checkUpdate() started at 3 s, the guard cleared the card,
   then the version.json fetch finished and filled the card again. */
(function () {
  function isPlay() {
    if (window.JA_PLAY === true) return true;
    try { var n = JSON.parse(window.Assistant.nativeInfo()); return !!(n && n.play === true); } catch (e) { return false; }
  }
  window.jaIsPlayBuild = isPlay;
  function hideCard() {
    var c = document.getElementById("updateCard");
    if (c && (c.innerHTML || !c.classList.contains("hidden"))) { c.innerHTML = ""; c.classList.add("hidden"); }
  }
  try {
    var orig = window.checkUpdate;
    if (typeof orig === "function") {
      window.checkUpdate = function (manual) {
        if (isPlay()) {
          hideCard();
          if (manual) {
            try { window.Assistant.openUrl("market://details?id=com.jilanapps.jilanassistant"); }
            catch (e) { try { location.href = "market://details?id=com.jilanapps.jilanassistant"; } catch (e2) {} }
          }
          return Promise.resolve();
        }
        return orig.apply(this, arguments);
      };
    }
  } catch (e) {}
  function apply() {
    if (!isPlay()) return;
    hideCard();
    var b = document.getElementById("updBtn");
    if (b && !b.dataset.play) { b.dataset.play = "1"; b.textContent = "Update from Play Store"; }
  }
  apply();
  [500, 1500, 4000, 9000, 15000].forEach(function (t) { setTimeout(apply, t); });
  try {
    var c = document.getElementById("updateCard");
    if (c) new MutationObserver(function () { if (isPlay()) hideCard(); }).observe(c, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  } catch (e) {}
})();
