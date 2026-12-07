/* Jilan Assistant web 2.2.9
   1) Name "Jilan" heard as Jalal / Jilal / Jeelan / Gilan / Gillian / جلال / जीलान ... at the start of a voice
      command is read as "Jilan" (not when followed by ko/ki/ka/se — then it is a person called Jalal).
   2) Contacts: all voice alternatives are used. When a name is close to more than one contact
      (Bilal vs Bilawal), the on-screen picker ALWAYS shows both — never a silent guess.
   3) Background voices: very short / low-confidence fragments are not acted on — the user is asked to speak again.
      (Speaker identification is not possible; the APK update also stops listening ~1 s after you finish.) */
(function () {
  "use strict";
  var WEBV = "2.3.0";
  window.JA_WEBV = WEBV;

  /* ---------- 1) wake-name aliases ---------- */
  var ALIAS = "jalal|jallal|jilal|jillal|jelal|jeelan|jeelaan|jilaan|jilan|jillan|jelan|jailan|gilan|gillan|gillian|gilaan|jalan|zilan|zeelan|jila|jeela|جلال|جیلان|جلان|جیلاں|جِلان|जलाल|जीलान|जिलान|ज़ीलान|जीलाँ";
  var PRE = "hey|hi|ok|okay|acha|achha|ji|suno|sunno|ہے|سنو|ہائے|हे|सुनो";
  var RE = new RegExp("^(\\s*(?:(?:" + PRE + ")[\\s,،]+)?)(?:" + ALIAS + ")(?=[\\s,،.۔!?؟:]|$)(?![\\s,،]+(?:ko|ki|ka|ke|se|sy|kay|kou|کو|کی|کا|کے|سے|को|की|का|के|से)(?:[\\s,،.۔!?؟]|$))", "i");
  function fixWake(t) {
    t = String(t == null ? "" : t);
    var m = t.match(RE);
    if (!m) return t;
    var rest = t.slice(m[0].length);
    return m[1] + "Jilan" + rest;
  }
  window.jaFixWake = fixWake;

  /* ---------- 3) fragment filter + remember alternatives ---------- */
  window.__jaAlts = { t: 0, a: [] };
  var lastConf = null, confAt = 0;
  window.onVoiceConf = function (json) { try { lastConf = JSON.parse(json); confAt = Date.now(); } catch (e) {} };
  function tooWeak(alts) {
    var top = String(alts[0] || "").replace(/[^\p{L}\p{N}]+/gu, "");
    if (top.length <= 1) return true;
    if (lastConf && Date.now() - confAt < 3000 && Array.isArray(lastConf) && lastConf.length) {
      var c = +lastConf[0];
      if (c >= 0 && c < 0.25 && top.length <= 4) return true;
    }
    return false;
  }
  function wrapVoice() {
    if (typeof runVoiceAlts !== "function" || runVoiceAlts.__v229) return;
    var o = runVoiceAlts;
    var n = function (alts, single) {
      try {
        alts = (alts || []).map(function (a) { return fixWake(String(a || "").trim()); }).filter(Boolean);
        if (alts.length) {
          window.__jaAlts = { t: Date.now(), a: alts.slice(0, 5) };
          if (tooWeak(alts)) {
            try { resetVoiceUI(); } catch (e) {}
            var msg = (typeof L === "function") ? L("Saaf sunai nahi diya — dobara bolein", "Didn't catch that clearly — please say it again") : "Please say it again";
            try { if (typeof voiceFail === "function") { voiceFail(msg); return; } } catch (e) {}
            return;
          }
        }
      } catch (e) {}
      return o.call(this, alts, single);
    };
    n.__v229 = 1;
    runVoiceAlts = n; window.runVoiceAlts = n;
  }

  /* ---------- 2) contacts: close names -> picker ---------- */
  function lev(a, b) { var m = a.length, nn = b.length; if (!m) return nn; if (!nn) return m; var p = []; for (var j = 0; j <= nn; j++) p[j] = j; for (var i = 1; i <= m; i++) { var c = [i]; for (var k = 1; k <= nn; k++) c[k] = Math.min(p[k] + 1, c[k - 1] + 1, p[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); p = c; } return p[nn]; }
  function roman(x) {
    var s = String(x || "").toLowerCase();
    try { if (typeof UR_NAME !== "undefined") s = s.replace(/[\u0600-\u06FF]/g, function (c) { return UR_NAME[c] != null ? UR_NAME[c] : ""; }); } catch (e) {}
    return s.replace(/\b(?:bhai|bhae|bhaijan|sahib|sahab|sb|saab|ji|jee|baji|api|uncle|aunty|dr|mr|mrs)\b/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  }
  function first(x) { return roman(x).split(" ")[0] || ""; }
  function close(q, w) {
    if (!q || !w || q === w) return q === w && !!q;
    if (q.length < 3 || w.length < 3) return false;
    if (q[0] !== w[0]) return false;
    var d = lev(q, w);
    if (d <= 1) return true;
    if (d <= 3 && q.slice(0, 3) === w.slice(0, 3) && Math.min(q.length, w.length) >= 4) return true; // bilal / bilawal
    return false;
  }
  function wrapFind() {
    if (typeof findContacts !== "function" || findContacts.__v229) return;
    var o = findContacts;
    var n = function (name) {
      var base = [];
      try { base = o.apply(this, arguments) || []; } catch (e) { base = []; }
      var cs = [];
      try { cs = getContacts() || []; } catch (e) { cs = []; }
      if (!cs.length) return base;
      var q = first(name);
      var words = {};
      var ra = window.__jaAlts;
      if (ra && Date.now() - ra.t < 30000) ra.a.forEach(function (a) { roman(a).split(" ").forEach(function (w) { if (w.length >= 3) words[w] = 1; }); });
      var out = base.slice(), seen = {};
      base.forEach(function (c) { seen[c.name + "|" + String(c.phone).slice(-10)] = 1; });
      cs.forEach(function (c) {
        var f = first(c.name); if (!f) return;
        var key = c.name + "|" + String(c.phone || "").slice(-10);
        if (seen[key]) return;
        var sc = 0;
        if (close(q, f)) sc = f === q ? 100 : (f.length >= q.length ? 70 : 65);
        else if (words[f] && (close(q, f) || q.slice(0, 2) === f.slice(0, 2))) sc = 72; // heard in another alternative
        if (sc) { seen[key] = 1; out.push({ name: c.name, phone: c.phone, sc: sc }); }
      });
      if (out.length <= 1) return out;
      // best first: exact first name, then a name that appeared in the top alternative, then longer names
      var top = ra && Date.now() - ra.t < 30000 ? roman(ra.a[0] || "") : "";
      out.forEach(function (c) { var f = first(c.name); c._r = (f === q ? 3 : 0) + (top && (" " + top + " ").indexOf(" " + f + " ") >= 0 ? 2 : 0) + f.length / 100; });
      out.sort(function (a, b) { return b._r - a._r; });
      return out.slice(0, 8).map(function (c) { return { name: c.name, phone: c.phone, sc: c.sc }; });
    };
    n.__v229 = 1;
    findContacts = n; window.findContacts = n;
  }

  function ver() { try { var vl = document.getElementById("verLine"); if (vl) { var t = vl.textContent, nn = t.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web " + WEBV); if (nn !== t) vl.textContent = nn; } } catch (e) {} }
  function boot() { wrapVoice(); wrapFind(); ver(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  setTimeout(boot, 900); setTimeout(boot, 2500);
})();
