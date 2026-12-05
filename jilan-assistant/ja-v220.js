/* ja-v220.js — 2026-12-05 (Dr Asif's orders)
   1) Remove the red "Silent" button from the screen. The voice command
      "Jilan silent" / "chup" / "bas karo" still works.
   2) Stop the false "Update available" card on app 2.1.5.
      App 2.1.5 (vc14) wrongly reports vc 12 / "2.1.3" from nativeInfo().
      Real 2.1.3 phones still run the native updater (it shows its own banner),
      so for vc<=12 the web card is not needed. We detect 2.1.5 by the native
      updater staying idle, and show the correct version line. */
(function () {
  try {
    var css = document.createElement("style");
    css.textContent = "#jaSilentBtn,#jaSilentBtn.show{display:none!important}";
    document.head.appendChild(css);
    window.jaUpdSilentBtn = function () {};
  } catch (e) {}

  function nInfo() { try { return JSON.parse(window.Assistant.nativeInfo()); } catch (e) { return null; } }
  function realVer() {
    var n = nInfo(); if (!n) return null;
    if (n.vc > 12) return { vc: n.vc, vn: n.vn };
    // vc reported 12: either real 2.1.3 (native updater active) or 2.1.5 (hardcoded label)
    var oldUpd = false;
    try { oldUpd = !!(window.JilanUpdater && window.JilanUpdater.updateAvailable()); } catch (e) {}
    return oldUpd ? { vc: 12, vn: "2.1.3" } : { vc: 14, vn: "2.1.5" };
  }
  function fix() {
    var n = nInfo(); if (!n) return;
    var rv = realVer(); if (!rv) return;
    var card = document.getElementById("updateCard");
    // v2.1.6: hide the web card only on REAL 2.1.3 (its native updater shows its own banner); 2.1.5 phones must see the 2.1.6 update card
    if (card && n.vc <= 12 && rv.vc === 12) { card.classList.add("hidden"); if (card.innerHTML) card.innerHTML = ""; }
    var vl = document.getElementById("verLine");
    if (vl && /app 2\.1\.3/.test(vl.textContent)) vl.textContent = vl.textContent.replace(/web [0-9.]+/, "web 2.2.1").replace("app 2.1.3", "app " + rv.vn);
  }
  // run after the old update check and the native updater's fetch have had time
  [1500, 5000, 9000].forEach(function (t) { setTimeout(fix, t); });
  try { new MutationObserver(function () { setTimeout(fix, 50); }).observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
  try {
    var b = document.getElementById("updBtn");
    if (b) b.addEventListener("click", function () {
      setTimeout(function () {
        var n = nInfo();
        if (n && n.vc <= 12) fix();
      }, 2500);
    });
  } catch (e) {}
})();
