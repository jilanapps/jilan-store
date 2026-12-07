/* Jilan Assistant web 2.3.0 — one-tap permissions
   1) "No battery restriction" Fix opens Android's own Allow / Deny popup at once (app 2.2.0+).
      No instruction dialog first. Older app builds open App info directly; the long
      Infinix / Oppo steps are only behind a small "More help" link.
   2) "Full-screen alerts" is shown only when this app build can actually grant it
      (otherwise the row is hidden — it is optional, alarms still ring with a notification).
   3) Once after this update: if battery / mic / notifications / alarms are still missing,
      the clean one-step setup card opens with an "Allow" button. */
(function () {
  "use strict";
  var WEBV = "2.3.0";
  window.JA_WEBV = WEBV;
  function ni() { try { return (N.v2() && N.json("nativeInfo")) || {}; } catch (e) { return {}; } }

  /* ---------- 2) full-screen row only if grantable ---------- */
  var fsRow = null;
  try { fsRow = PERMS.find(function (p) { return p.k === "fullscreen"; }) || null; } catch (e) {}
  function syncFs() {
    if (!fsRow) return;
    var i = PERMS.indexOf(fsRow), ok = ni().fsDecl === true;
    if (ok && i < 0) { var b = PERMS.findIndex(function (p) { return p.k === "battery"; }); PERMS.splice(b + 1, 0, fsRow); }
    if (!ok && i >= 0) PERMS.splice(i, 1);
  }
  syncFs();

  /* ---------- 1) battery: one tap ---------- */
  var HELP = "If alarms are late or hands-free stops:<br>1. <b>Infinix / Tecno (XOS/HiOS):</b> Phone Master → App management / Auto-start → turn ON Jilan Assistant. Settings → Battery → App launch / Power saving → Jilan → <b>Manual</b>: Auto-launch ON, Run in background ON.<br>2. <b>Oppo / Realme:</b> Settings → Battery → Jilan → Allow background activity.<br>3. Lock the app in Recent apps (pull down / lock icon).";
  window.jaBatteryHelp = function () { dialog("More help", HELP, [{ label: "OK", v: true }]); };
  batteryGuide = function () {
    if (ni().batReq === true) { N.call("openSettings", "battery"); return; }   // Android popup: Allow / Deny
    N.call("openSettings", "appinfo");                                            // older app: App info page
    toast(L("Battery → 'No restriction' chunein", "Tap Battery → choose 'No restriction'"), "ok");
  };

  /* "More help" link under the battery row while it is Off */
  var origList = renderPermList;
  renderPermList = function () {
    syncFs();
    origList.apply(this, arguments);
    try {
      var b = document.querySelector('#permList [data-fix="battery"]');
      if (b && !document.getElementById("batHelpLnk")) {
        var a = document.createElement("a");
        a.id = "batHelpLnk"; a.href = "#"; a.textContent = "More help";
        a.style.cssText = "display:block;font-size:12px;color:var(--muted,#888);margin:-4px 0 8px;text-align:right;text-decoration:underline";
        a.onclick = function (e) { e.preventDefault(); window.jaBatteryHelp(); };
        var row = b.closest(".perm"); if (row && row.parentNode) row.parentNode.insertBefore(a, row.nextSibling);
      }
    } catch (e) {}
  };

  /* refresh status when the user comes back from the Android popup / settings */
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    setTimeout(function () { try { refreshPerms(); renderPermList(); renderPermAlert(); renderAlarmStatus(); } catch (e) {} }, 500);
  });

  /* setup card: battery step says "Allow" and opens the popup */
  var origWz = renderWz;
  renderWz = function () { origWz.apply(this, arguments); try { if (wzSteps[wzIx] === "battery") $("wzAllow").textContent = "Allow"; } catch (e) {} };
  try {
    var wa = $("wzAllow"), oldAllow = wa.onclick;
    wa.onclick = function () { if (wzSteps[wzIx] === "battery") { batteryGuide(); setTimeout(wzNext, 600); return; } return oldAllow && oldAllow.apply(this, arguments); };
  } catch (e) {}

  /* ---------- 3) once after update: one clean setup card for what is missing ---------- */
  setTimeout(function () {
    try {
      if (!hasBridge() || !N.v2()) return;
      if (localStorage.getItem("ja_perm230")) return;
      if (!localStorage.getItem("ja_setup_done")) return;   // first-run wizard handles new users
      var p = refreshPerms() || {};
      localStorage.setItem("ja_perm230", "1");
      if (["mic", "notif", "exact", "battery"].some(function (k) { return p[k] === false; })) showWizard(true);
    } catch (e) {}
  }, 2500);

  try { if (document.getElementById("permList")) renderPermList(); } catch (e) {}
})();
