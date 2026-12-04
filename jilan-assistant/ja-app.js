/* ===== Jilan Assistant v2.0 — app logic (UI + native bridge). Pure parsing/astronomy lives in ja-core.js ===== */
"use strict";
const APPV = "2.0", APPVC = 7;
const GEMINI_MODEL = "gemini-3.8-flash"; // if Google retires this model, change only this line
const APK_URL = "https://jilanapps.github.io/jilan-store/jilan-assistant/jilan-assistant.apk";
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
const pad = n => String(n).padStart(2, "0");

/* ---------------- native bridge ---------------- */
const hasBridge = () => typeof window.Assistant !== "undefined" && window.Assistant !== null;
const N = {
  has: hasBridge,
  fn: name => hasBridge() && typeof Assistant[name] === "function",
  v2: () => hasBridge() && typeof Assistant.nativeInfo === "function",
  call(name, ...a) { try { if (N.fn(name)) return Assistant[name](...a); } catch (e) { console.warn(name, e); } return undefined; },
  json(name, ...a) { try { const r = N.call(name, ...a); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
};

/* ---------------- storage (safe + mirrored to native backup) ---------------- */
const J = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
let backupT = null;
function S(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); localStorage.setItem("ja__rev", String(Date.now())); }
  catch (e) { toast("Storage is full — could not save. Delete some old notes or chat.", "err"); return false; }
  scheduleBackup(); return true;
}
function Sraw(k, v) { try { localStorage.setItem(k, v); localStorage.setItem("ja__rev", String(Date.now())); scheduleBackup(); } catch (e) { toast("Could not save setting", "err"); } }
const BACKUP_KEYS = ["ja_lang", "ja_tasks", "ja_rems", "ja_goals", "ja_notes", "ja_city", "ja_home", "ja_gkey", "ja_chat", "ja_spk", "ja_auto", "ja_vlang", "ja_handsfree", "ja_timer", "ja_setup_done", "ja_nz", "ja_snooze", "ja_wx", "ja_geo"];
function scheduleBackup() {
  if (!N.fn("backupPut")) return;
  clearTimeout(backupT);
  backupT = setTimeout(() => {
    const o = { rev: +(localStorage.getItem("ja__rev") || Date.now()), data: {} };
    BACKUP_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v != null) o.data[k] = v; });
    N.call("backupPut", JSON.stringify(o));
  }, 700);
}
function restoreBackupIfNewer() {
  if (!N.fn("backupGet")) return false;
  try {
    const raw = N.call("backupGet"); if (!raw) return false;
    const o = JSON.parse(raw); const local = +(localStorage.getItem("ja__rev") || 0);
    if (!o || !o.data || !(o.rev > local)) return false;
    Object.keys(o.data).forEach(k => { try { localStorage.setItem(k, o.data[k]); } catch (e) {} });
    localStorage.setItem("ja__rev", String(o.rev));
    return true;
  } catch (e) { return false; }
}

/* ---------------- toasts + dialogs ---------------- */
function toast(msg, kind, action) {
  const box = $("toasts"); if (!box) return;
  const d = document.createElement("div"); d.className = "toast " + (kind || "");
  d.innerHTML = "<span>" + esc(msg) + "</span>";
  if (action) { const b = document.createElement("button"); b.textContent = action.label; b.onclick = () => { action.fn(); d.remove(); }; d.appendChild(b); }
  box.appendChild(d); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => d.remove(), action ? 5500 : (kind === "err" || kind === "warn" ? 4200 : 2600));
}
let dlgResolve = null;
function dialog(title, body, buttons, extraHTML) {
  return new Promise(res => {
    if (dlgResolve) dlgResolve(null);
    dlgResolve = res;
    $("dlgT").textContent = title; $("dlgB").innerHTML = body || ""; $("dlgX").innerHTML = extraHTML || "";
    const a = $("dlgA"); a.innerHTML = "";
    buttons.forEach(b => { const x = document.createElement("button"); x.className = "btn sm " + (b.cls || ""); x.textContent = b.label; x.onclick = () => closeDlg(b.v); a.appendChild(x); });
    $("dlg").classList.remove("hidden");
    const inp = $("dlgX").querySelector("input,textarea"); if (inp) setTimeout(() => inp.focus(), 50);
  });
}
function closeDlg(v) { $("dlg").classList.add("hidden"); const r = dlgResolve; dlgResolve = null; if (r) r(v); }
$("dlg").addEventListener("click", e => { if (e.target === $("dlg")) closeDlg(null); });
const confirmDel = (what) => dialog("Delete " + what + "?", "This cannot be undone.", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Delete", cls: "danger", v: true }]);

/* ---------------- language (spoken/text replies) ---------------- */
let LANG = localStorage.getItem("ja_lang") || "ru"; // "ru" = Roman Urdu replies, "en" = English replies
const R = () => LANG === "ru";
const L = (ru, en) => (LANG === "ru" ? ru : en);
function updLangBtn() { $("langBtn").textContent = "Replies: " + (R() ? "Roman Urdu" : "English"); const s = $("replySel"); if (s) s.value = LANG; }
$("langBtn").onclick = () => { LANG = R() ? "en" : "ru"; Sraw("ja_lang", LANG); updLangBtn(); renderAll(); toast("Spoken replies: " + (R() ? "Roman Urdu" : "English"), "ok"); };

/* ---------------- time helpers ---------------- */
const fmtT = ms => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const sameDay = (a, b) => { a = new Date(a); b = new Date(b); return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); };
function fmtWhen(ms) {
  const d = new Date(ms), now = new Date(); const tm = fmtT(ms);
  if (sameDay(d, now)) return "Today " + tm;
  const tm1 = new Date(now); tm1.setDate(tm1.getDate() + 1); if (sameDay(d, tm1)) return "Tomorrow " + tm;
  const y1 = new Date(now); y1.setDate(y1.getDate() - 1); if (sameDay(d, y1)) return "Yesterday " + tm;
  return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + " " + tm;
}
function fmtDur(s) { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? h + " h " + (m ? m + " min" : "") : m ? m + " min" + (x ? " " + x + " s" : "") : x + " s"; }
function fmtClock(s) { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ":" + pad(m) : pad(m)) + ":" + pad(x); }
function speakDur(s) { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); if (R()) return (h ? h + " ghante " : "") + (m ? m + " minute" : (h ? "" : "kuch second")); return (h ? h + " hours " : "") + (m ? m + " minutes" : (h ? "" : "a few seconds")); }
const todayISO = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
function toLocalInput(ms) { const d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); }

/* ---------------- speech output ---------------- */
let orbSpkT = null, listening = false;
function orbState(s) {
  const o = $("orb"); if (!o) return; o.classList.remove("lis", "spk"); const h = $("orbHint");
  if (s === "listen") { o.classList.add("lis"); if (h) h.textContent = "Listening… speak now"; }
  else if (s === "speak") { o.classList.add("spk"); if (h) h.textContent = "Speaking…"; }
  else if (h) h.textContent = "Tap the orb to speak";
}
function orbSpeak(t) { orbState("speak"); clearTimeout(orbSpkT); orbSpkT = setTimeout(() => { if (!listening) orbState("idle"); }, Math.min(9000, 700 + String(t || "").length * 75)); }
function nspeak(t) {
  if (!t) return false; orbSpeak(t); hfMarkSpoke(t);
  try { if (hasBridge()) { Assistant.speak(t); return true; } } catch (e) {}
  try { if ("speechSynthesis" in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(t)); return true; } } catch (e) {}
  return false;
}
function stopSpeak() { N.call("stopSpeak"); try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch (e) {} }
function nnotify(t, b) {
  if (N.fn("notify")) { N.call("notify", t, b); return true; }
  try { if ("Notification" in window && Notification.permission === "granted") { new Notification(t, { body: b }); return true; } } catch (e) {}
  return false;
}

/* ---------------- navigation ---------------- */
const NAV = [["s-home", "🏠", "Home"], ["s-tasks", "✅", "Tasks"], ["s-rems", "⏰", "Remind"], ["s-namaz", "🕌", "Namaz"], ["s-ai", "🤖", "AI"], ["s-notes", "📝", "Notes"], ["s-voice", "🎙️", "Voice"], ["s-more", "🧰", "More"]];
let curTab = "s-home";
function buildNav() {
  const nv = $("nav"); nv.innerHTML = "";
  NAV.forEach(n => { const b = document.createElement("button"); b.dataset.s = n[0]; b.setAttribute("aria-label", n[2]); b.innerHTML = '<span class="e">' + n[1] + '</span><span class="l">' + n[2] + "</span>"; b.onclick = () => go(n[0]); nv.appendChild(b); });
}
function go(target) {
  const [s, sub] = String(target).split(":");
  if (!$(s)) return;
  document.querySelectorAll(".sec").forEach(x => x.classList.remove("on")); $(s).classList.add("on"); curTab = s;
  const navS = s === "s-settings" ? "s-more" : s;
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.s === navS));
  if (s === "s-more") openTool(sub || ""); else if (sub) setSub(s, sub);
  if (s !== "s-more") qiblaStop();
  if (s === "s-home") renderDash();
  if (s === "s-namaz") renderNamaz();
  if (s === "s-settings") renderSettings();
  if (s === "s-rems") { renderRems(); renderAlarmStatus(); }
  window.scrollTo(0, 0);
}
function setSub(sec, sub) {
  const seg = sec === "s-tasks" ? "segTasks" : sec === "s-voice" ? "segVoice" : null; if (!seg) return;
  document.querySelectorAll("#" + seg + " button").forEach(b => { const on = b.dataset.sub === sub; b.classList.toggle("on", on); $("sub-" + b.dataset.sub).classList.toggle("hidden", !on); });
}
["segTasks", "segVoice"].forEach(id => document.querySelectorAll("#" + id + " button").forEach(b => b.onclick = () => setSub(id === "segTasks" ? "s-tasks" : "s-voice", b.dataset.sub)));
document.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) go(g.dataset.go); });

/* ================= TASKS ================= */
let taskFilter = "pen";
function getTasks() { return J("ja_tasks", []).filter(x => x && x.id); }
function addTask(txt, due) {
  txt = (txt || "").trim(); if (!txt) return false;
  const a = getTasks(); a.unshift({ id: uid(), t: txt.slice(0, 200), done: false, ts: Date.now(), due: due || "" });
  if (!S("ja_tasks", a)) return false; renderTasks(); renderDash(); return true;
}
function dueISO(word) { if (word === "today") return todayISO(); if (word === "tomorrow") { const d = new Date(); d.setDate(d.getDate() + 1); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); } return ""; }
$("taskAdd").onclick = () => {
  const v = $("taskInp").value.trim(); if (!v) { toast("Type a task first", "warn"); $("taskInp").focus(); return; }
  if (addTask(v, $("taskDue").value)) { $("taskInp").value = ""; $("taskDue").value = ""; toast("Task added", "ok"); }
};
$("taskInp").addEventListener("keydown", e => { if (e.key === "Enter") $("taskAdd").click(); });
document.querySelectorAll("#taskChips .chip").forEach(c => c.onclick = () => { document.querySelectorAll("#taskChips .chip").forEach(x => x.classList.remove("on")); c.classList.add("on"); taskFilter = c.dataset.f; renderTasks(); });
function dueTag(x) {
  if (!x.due) return ""; const t = todayISO();
  if (!x.done && x.due < t) return '<span class="tag red">Overdue · ' + esc(x.due) + "</span>";
  if (x.due === t) return '<span class="tag gold">Due today</span>';
  return '<span class="tag">Due ' + esc(x.due) + "</span>";
}
function renderTasks() {
  const a = getTasks(), t = todayISO();
  const list = a.filter(x => taskFilter === "all" || (taskFilter === "pen" ? !x.done : taskFilter === "done" ? x.done : (!x.done && x.due && x.due <= t)));
  list.sort((p, q) => (p.done - q.done) || ((p.due || "9") < (q.due || "9") ? -1 : (p.due || "9") > (q.due || "9") ? 1 : q.ts - p.ts));
  const el = $("taskList"); el.innerHTML = "";
  $("clearDoneRow").classList.toggle("hidden", !a.some(x => x.done));
  if (!list.length) {
    el.innerHTML = '<div class="empty"><span class="e">' + (taskFilter === "done" ? "🗂️" : "🎉") + "</span>" +
      (a.length === 0 ? 'No tasks yet. Add one above or say <b>"task add karo doodh lena hai"</b>.' : taskFilter === "done" ? "No completed tasks yet." : taskFilter === "today" ? "Nothing due today." : "All done — no pending tasks!") + "</div>";
    return;
  }
  list.forEach(x => {
    const d = document.createElement("div"); d.className = "item" + (x.done ? " done" : "");
    d.innerHTML = '<input type="checkbox" class="chk" aria-label="Done" ' + (x.done ? "checked" : "") + '><div class="t"><span>' + esc(x.t) + "</span><small>" + dueTag(x) + "Added " + esc(fmtWhen(x.ts)) + '</small></div><button class="iconbtn del" aria-label="Delete">🗑</button>';
    d.querySelector(".chk").onchange = ev => {
      const a2 = getTasks(); const it = a2.find(z => z.id === x.id); if (!it) return;
      it.done = ev.target.checked; it.doneAt = it.done ? Date.now() : 0; S("ja_tasks", a2); renderTasks(); renderDash();
      toast(it.done ? "Task completed" : "Task marked pending", "ok", it.done ? { label: "Undo", fn: () => { const a3 = getTasks(); const i3 = a3.find(z => z.id === x.id); if (i3) { i3.done = false; S("ja_tasks", a3); renderTasks(); renderDash(); } } } : null);
    };
    d.querySelector(".del").onclick = async () => {
      if (!(await confirmDel("this task"))) return;
      S("ja_tasks", getTasks().filter(z => z.id !== x.id)); renderTasks(); renderDash(); toast("Task deleted", "ok");
    };
    el.appendChild(d);
  });
}
$("clearDone").onclick = async () => {
  const n = getTasks().filter(x => x.done).length; if (!n) return;
  if (!(await dialog("Clear " + n + " completed task" + (n > 1 ? "s" : "") + "?", "They will be removed permanently.", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Clear", cls: "danger", v: true }]))) return;
  S("ja_tasks", getTasks().filter(x => !x.done)); renderTasks(); renderDash(); toast("Completed tasks cleared", "ok");
};

/* ================= GOALS ================= */
function getGoals() { return J("ja_goals", []).filter(x => x && x.id); }
function renderGoals() {
  const a = getGoals(); const el = $("goalList"); el.innerHTML = "";
  if (!a.length) { el.innerHTML = '<div class="empty"><span class="e">🎯</span>No goals yet. Add a goal and move the slider as you make progress.</div>'; return; }
  a.forEach(g => {
    const d = document.createElement("div"); d.className = "card";
    let dl = "";
    if (g.deadline) { const days = Math.ceil((new Date(g.deadline + "T23:59:59") - Date.now()) / 864e5); dl = '<span class="tag ' + (days < 0 ? "red" : days <= 3 ? "gold" : "") + '">' + (days < 0 ? "Deadline passed" : days === 0 ? "Due today" : days + " days left") + "</span>"; }
    if (g.pct >= 100) dl += '<span class="tag grn">Completed</span>';
    d.innerHTML = '<div class="row"><b style="flex:1;word-break:break-word">' + esc(g.t) + '</b><button class="iconbtn del" aria-label="Delete goal">🗑</button></div><div style="margin-top:6px">' + dl + "</div>" +
      '<div class="bar"><i style="width:' + g.pct + '%"></i></div><div class="row" style="margin-top:8px"><input type="range" min="0" max="100" step="5" value="' + g.pct + '" aria-label="Progress"><b class="pv" style="min-width:44px;text-align:right">' + g.pct + "%</b></div>";
    const rng = d.querySelector("input");
    rng.oninput = ev => { d.querySelector(".pv").textContent = ev.target.value + "%"; d.querySelector(".bar i").style.width = ev.target.value + "%"; };
    rng.onchange = ev => { const a2 = getGoals(); const it = a2.find(z => z.id === g.id); if (it) { it.pct = +ev.target.value; S("ja_goals", a2); } renderGoals(); renderDash(); toast(+ev.target.value >= 100 ? "Goal completed — mubarak!" : "Progress saved: " + ev.target.value + "%", "ok"); };
    d.querySelector(".del").onclick = async () => { if (!(await confirmDel("this goal"))) return; S("ja_goals", getGoals().filter(z => z.id !== g.id)); renderGoals(); renderDash(); toast("Goal deleted", "ok"); };
    el.appendChild(d);
  });
}
$("goalAdd").onclick = () => {
  const v = $("goalInp").value.trim(); if (!v) { toast("Type a goal name first", "warn"); return; }
  const a = getGoals(); a.unshift({ id: uid(), t: v, deadline: $("goalDate").value || "", pct: 0 });
  if (S("ja_goals", a)) { $("goalInp").value = ""; $("goalDate").value = ""; renderGoals(); renderDash(); toast("Goal added", "ok"); }
};

/* ================= REMINDERS (native exact alarms when v2 app, JS fallback otherwise) ================= */
function getRems() {
  return J("ja_rems", []).filter(x => x && x.id).map(x => { if (x.done == null) x.done = false; if (x.rep == null) x.rep = ""; return x; });
}
function saveRems(a) { a.sort((x, y) => (x.done - y.done) || x.when - y.when); const ok = S("ja_rems", a); syncNativeRems(); return ok; }
function snoozeMin() { return +(localStorage.getItem("ja_snooze") || 10) || 10; }
let lastSync = null;
function syncNativeRems() {
  if (!N.fn("syncReminders")) return;
  const list = getRems().filter(r => !r.done && (r.rep === "daily" || !r.fired)).map(r => ({ id: r.id, t: r.t, when: r.when, rep: r.rep, done: false }));
  lastSync = N.json("syncReminders", JSON.stringify(list), snoozeMin());
  renderAlarmStatus();
}
function addRem(txt, whenMs, rep) {
  txt = (txt || "").trim(); if (!txt || !whenMs) return false;
  const a = getRems(); a.push({ id: uid(), t: txt.slice(0, 160), when: whenMs, fired: false, done: false, rep: rep || "", ts: Date.now() });
  if (!saveRems(a)) return false; renderRems(); renderDash(); return true;
}
function quickWhen(q) {
  const d = new Date();
  if (q === "10m") return Date.now() + 6e5; if (q === "30m") return Date.now() + 18e5; if (q === "1h") return Date.now() + 36e5;
  if (q === "tonight") { d.setHours(21, 0, 0, 0); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); return d.getTime(); }
  if (q === "tom") { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime(); }
  return null;
}
document.querySelectorAll("#remQuick .chip").forEach(c => c.onclick = () => { const w = quickWhen(c.dataset.q); $("remWhen").value = toLocalInput(w); document.querySelectorAll("#remQuick .chip").forEach(x => x.classList.toggle("on", x === c)); });
$("remAdd").onclick = () => {
  const txt = $("remInp").value.trim(), w = $("remWhen").value;
  if (!txt) { toast("Type what to remind you about", "warn"); $("remInp").focus(); return; }
  if (!w) { toast("Pick a time (or tap a quick chip)", "warn"); return; }
  let ms = new Date(w).getTime(); const rep = $("remRep").value;
  if (ms <= Date.now()) { if (rep === "daily") { while (ms <= Date.now()) ms += 864e5; } else { toast("That time has already passed", "warn"); return; } }
  if (addRem(txt, ms, rep)) { $("remInp").value = ""; $("remWhen").value = ""; $("remRep").value = ""; document.querySelectorAll("#remQuick .chip").forEach(x => x.classList.remove("on")); toast("Reminder set for " + fmtWhen(ms), "ok"); }
};
function remAct(id, act) {
  const a = getRems(); const r = a.find(z => z.id === id); if (!r) return;
  if (act === "done") {
    if (isRep(r.rep)) { r.when = nextRepJS(r.rep, r.when); r.fired = false; toast("Done — next " + fmtWhen(r.when), "ok"); }
    else { r.done = true; r.fired = true; toast("Reminder completed", "ok"); }
  } else if (act === "snooze") { r.when = Date.now() + snoozeMin() * 6e4; r.fired = false; r.done = false; toast("Snoozed " + snoozeMin() + " min", "ok"); }
  saveRems(a); renderRems(); renderDash();
}
function renderRems() {
  const a = getRems(); const el = $("remList"); el.innerHTML = "";
  if (!a.length) { el.innerHTML = '<div class="empty"><span class="e">⏰</span>No reminders. Add one above or say <b>"kal subah 8 baje yaad dilao dawai leni hai"</b>.</div>'; return; }
  const now = Date.now();
  const up = a.filter(r => !r.done && (r.rep === "daily" || !r.fired)), past = a.filter(r => !(!r.done && (r.rep === "daily" || !r.fired)));
  const mk = (r) => {
    const d = document.createElement("div"); const isPast = !up.includes(r); const due = !isPast && r.when <= now;
    d.className = "item" + (isPast ? " done" : "");
    d.innerHTML = '<span class="ic">' + (isPast ? "✅" : due ? "🔔" : "⏰") + '</span><div class="t"><span>' + esc(r.t) + "</span><small>" + (r.rep === "daily" ? '<span class="tag cy">Daily</span>' : "") + (due ? '<span class="tag red">Ringing</span>' : "") + esc(fmtWhen(r.when)) + "</small></div>" +
      (isPast ? "" : '<button class="iconbtn" data-a="done" aria-label="Done">✓</button><button class="iconbtn" data-a="snooze" aria-label="Snooze">💤</button>') + '<button class="iconbtn del" data-a="del" aria-label="Delete">🗑</button>';
    d.querySelectorAll("button").forEach(b => b.onclick = async () => {
      const act = b.dataset.a;
      if (act === "del") { if (!(await confirmDel("this reminder"))) return; saveRems(getRems().filter(z => z.id !== r.id)); renderRems(); renderDash(); toast("Reminder deleted", "ok"); return; }
      remAct(r.id, act);
    });
    return d;
  };
  if (up.length) { up.forEach(r => el.appendChild(mk(r))); }
  else el.innerHTML = '<div class="empty"><span class="e">✨</span>No upcoming reminders.</div>';
  if (past.length) {
    const h = document.createElement("div"); h.className = "row"; h.style.margin = "14px 2px 8px";
    h.innerHTML = '<span class="note" style="flex:1">Completed (' + past.length + ')</span><button class="btn ghost sm">Clear</button>';
    h.querySelector("button").onclick = async () => { if (!(await dialog("Clear completed reminders?", "", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Clear", cls: "danger", v: true }]))) return; saveRems(getRems().filter(z => up.includes(z) || (!z.done && (z.rep === "daily" || !z.fired)))); renderRems(); toast("Cleared", "ok"); };
    el.appendChild(h); past.slice(0, 20).forEach(r => el.appendChild(mk(r)));
  }
}
function alarmMode() {
  if (!hasBridge()) return { cls: "blue", txt: "Browser mode: reminders ring only while this page is open. Install the Android app for background alarms." };
  if (!N.v2()) return { cls: "", txt: "Your app is v1 — reminders ring only while the app is open. Update to v2.0 for lock-screen alarms.", upd: true };
  const p = permCache || {};
  if (p.notif === false) return { cls: "", txt: "Notifications are OFF — reminders cannot ring.", fix: "notif" };
  if (p.exact === false) return { cls: "", txt: "Exact alarms are not allowed — reminders may ring a few minutes late.", fix: "exact" };
  if (p.battery === false) return { cls: "blue", txt: "Background alarms ON. Tip: allow 'No battery restriction' so Infinix/Tecno/Oppo phones don't delay them.", fix: "battery" };
  return null;
}
function renderAlarmStatus() {
  const el = $("alarmStatus"); if (!el) return; const m = alarmMode();
  if (!m) { el.innerHTML = '<div class="note" style="margin:0 2px 10px">🔔 Background alarms are ON — reminders ring even when the app is closed or the phone is locked.</div>'; $("timerMode").textContent = ""; return; }
  el.innerHTML = '<div class="alert ' + m.cls + '"><div class="note" style="color:var(--txt)">' + esc(m.txt) + "</div>" + (m.fix ? '<button class="btn sm gold" style="margin-top:8px" data-fix="' + m.fix + '">Fix now</button>' : "") + (m.upd ? '<a class="btn sm gold" style="display:inline-block;margin-top:8px;text-decoration:none" href="' + APK_URL + '">Update app</a>' : "") + "</div>";
  const b = el.querySelector("[data-fix]"); if (b) b.onclick = () => fixPerm(b.dataset.fix);
  $("timerMode").textContent = N.v2() ? "" : "app must stay open";
}
// JS fallback: only when no v2 native alarms (browser or old APK)
setInterval(() => {
  if (N.fn("syncReminders")) return;
  const now = Date.now(); const a = getRems(); let ch = false;
  a.forEach(r => { if (!r.done && !r.fired && r.when <= now) { r.fired = true; ch = true; ringInApp("rem", r.id, r.t); if (r.rep === "daily") { while (r.when <= now) r.when += 864e5; r.fired = false; } } });
  if (ch) { S("ja_rems", a); renderRems(); renderDash(); }
}, 15000);

/* in-app ringing dialog (also used when user taps the lock-screen notification) */
let ringOpen = null;
function ringInApp(kind, id, text, title) {
  if (ringOpen === kind + id) return; ringOpen = kind + id;
  try { if (navigator.vibrate) navigator.vibrate([400, 200, 400]); } catch (e) {}
  if (!N.v2()) nnotify(kind === "timer" ? "⏱️ Time's up!" : "⏰ Reminder", text);
  nspeak((kind === "timer" ? L("Timer khatam: ", "Timer finished: ") : L("Yaad dihani: ", "Reminder: ")) + text);
  const btns = kind === "rem" ? [{ label: "Dismiss", cls: "ghost", v: "dismiss" }, { label: "Snooze " + snoozeMin() + "m", cls: "ghost", v: "snooze" }, { label: "Done", v: "done" }] : [{ label: "Dismiss", cls: "ghost", v: "dismiss" }, { label: "Snooze " + snoozeMin() + "m", cls: "ghost", v: "snooze" }];
  const isQa = String(id).startsWith("qa-");
  dialog(title || (kind === "timer" ? "⏱️ Time's up!" : "⏰ Reminder"), isQa ? showAyatAlarm() : '<div style="font-size:17px;color:var(--txt);margin:6px 0">' + esc(text) + "</div>", btns).then(v => {
    ringOpen = null; stopSpeak();
    if (!v) v = "dismiss";
    if (N.fn("alarmAction")) N.call("alarmAction", kind, id, v); // native updates its own state + stops the ringing notification
    if (kind === "rem" && String(id).indexOf("-") > 0 && /^(sys|qa|bd|md|ud)-/.test(id)) { if (v === "done" && id.startsWith("md-")) medTaken(id.split("-")[1]); if (v === "snooze") toast("Snoozed " + snoozeMin() + " min", "ok"); return; }
    if (kind === "rem") { if (v === "done" || v === "snooze") remAct(id, v); else { const a = getRems(); const r = a.find(z => z.id === id); if (r && r.rep !== "daily") { r.fired = true; saveRems(a); } renderRems(); } }
    else if (kind === "timer") { if (v === "snooze") { if (!N.fn("alarmAction")) timerStart(snoozeMin() * 60, J("ja_timer", {}).label || "Timer", true); else { S("ja_timer", { end: Date.now() + snoozeMin() * 6e4, label: J("ja_timer", {}).label || "Timer" }); tickTimer(); } toast("Timer snoozed " + snoozeMin() + " min", "ok"); } else { localStorage.removeItem("ja_timer"); tickTimer(); } }
  });
}

/* native → web: actions taken on notifications (Done/Snooze/Dismiss) and fired alarms */
function onNativeEvents() {
  if (!N.fn("takeEvents")) return;
  let ev = []; try { ev = JSON.parse(Assistant.takeEvents() || "[]"); } catch (e) {}
  if (!ev.length) return;
  const a = getRems(); let ch = false;
  ev.forEach(e => {
    if (e.kind === "rem") {
      const r = a.find(z => z.id === e.id); if (!r) { sysEvent(e); return; } ch = true;
      if (e.act === "fired") r.fired = true;
      else if (e.act === "fired-next") { r.when = e.when; r.fired = false; }
      else if (e.act === "snooze") { r.when = e.when; r.fired = false; r.done = false; }
      else if (e.act === "done") { r.done = true; r.fired = true; }
      else if (e.act === "done-today") { while (r.when <= Date.now()) r.when += 864e5; r.fired = false; }
      else if (e.act === "dismiss") { if (r.rep !== "daily") r.fired = true; }
      if ((e.act === "fired" || e.act === "fired-next") && document.visibilityState === "visible" && Date.now() - (e.at || 0) < 60000) ringInApp("rem", r.id, r.t);
    } else if (e.kind === "timer") {
      if (e.act === "snooze") S("ja_timer", { end: e.when, label: J("ja_timer", {}).label || "Timer" });
      else if (e.act === "fired") { const t = J("ja_timer", null); localStorage.removeItem("ja_timer"); if (document.visibilityState === "visible" && Date.now() - (e.at || 0) < 60000) ringInApp("timer", "t", (t && t.label) || "Timer"); }
      else localStorage.removeItem("ja_timer");
      tickTimer();
    }
  });
  if (ch) { S("ja_rems", a); renderRems(); renderDash(); }
}
function onAlarmOpen() {
  const raw = N.call("takeOpenAlarm"); if (!raw) return;
  let o = null; try { o = JSON.parse(raw); } catch (e) { return; }
  onNativeEvents();
  if (o.kind === "rem") {
    const sr = sysRems().find(x => x.id === o.id);
    if (sr) { if (o.id === "sys-dua") { go("s-more:dua"); return; } ringInApp("rem", o.id, sr.t, sr.title); return; }
    const r = getRems().find(z => z.id === o.id); go("s-rems"); if (r && !r.done) ringInApp("rem", r.id, r.t);
  }
  else if (o.kind === "timer") { go("s-rems"); ringInApp("timer", "t", o.title || "Timer"); }
  else if (o.kind === "timerview") go("s-rems");
  else if (o.kind === "prayer") go("s-namaz");
}
function onNativeResume() { onNativeEvents(); refreshPerms(); renderAll(); syncNativeRems(); setTimeout(checkClipForKey, 400); }

/* ================= TIMER ================= */
let timerInt = null;
function timerStart(sec, label, silent) {
  sec = Math.round(sec); if (!(sec > 0 && sec <= 86400)) { toast("Timer must be between 1 second and 24 hours", "warn"); return; }
  label = (label || "").trim() || "Timer";
  S("ja_timer", { end: Date.now() + sec * 1000, label: label });
  if (N.fn("timerStart2")) N.call("timerStart2", sec, label); else N.call("startTimer", sec, label);
  tickTimer(); if (!timerInt) timerInt = setInterval(tickTimer, 1000);
  const msg = L("Timer lag gaya: ", "Timer set: ") + speakDur(sec);
  if (!silent) { toast("Timer started — " + fmtDur(sec), "ok"); nspeak(msg); }
  return msg;
}
function timerCancel(silent) {
  const had = !!J("ja_timer", null);
  localStorage.removeItem("ja_timer"); N.call("cancelTimer"); tickTimer();
  if (!silent) { toast(had ? "Timer cancelled" : "No timer running", had ? "ok" : "warn"); nspeak(had ? L("Timer band kar diya", "Timer cancelled") : L("Koi timer nahi chal raha", "No timer is running")); }
}
function tickTimer() {
  const t = J("ja_timer", null); const run = t && t.end > Date.now() - 1000;
  $("timerRun").classList.toggle("hidden", !run); $("timerSet").classList.toggle("hidden", !!run);
  if (!run) { if (timerInt) { clearInterval(timerInt); timerInt = null; } if (t && !N.fn("timerStart2")) { localStorage.removeItem("ja_timer"); ringInApp("timer", "t", t.label || "Timer"); } return; }
  $("timerLabelOut").textContent = t.label || "Timer"; $("timerOut").textContent = fmtClock((t.end - Date.now()) / 1000);
  if (!timerInt) timerInt = setInterval(tickTimer, 1000);
}
document.querySelectorAll("#timerPresets .chip").forEach(c => c.onclick = () => timerStart(+c.dataset.m * 60, $("timerLbl").value));
$("timerGo").onclick = () => { const m = parseFloat($("timerMin").value); if (!(m > 0)) { toast("Enter minutes (1–1440)", "warn"); $("timerMin").focus(); return; } timerStart(m * 60, $("timerLbl").value); $("timerMin").value = ""; };
$("timerCancel").onclick = async () => { if (await dialog("Cancel the timer?", "", [{ label: "Keep", cls: "ghost", v: false }, { label: "Cancel timer", cls: "danger", v: true }])) timerCancel(false); };
$("qaTimer").onclick = () => { timerStart(300, "5-minute timer"); go("s-rems"); };

/* ================= LOCATION (shared by weather + namaz) ================= */
function cityName() { return (localStorage.getItem("ja_city") || "").trim(); }
function getGeo() { return J("ja_geo", null); } // {q, name, lat, lng, src:"geo"|"table"|"manual", ts}
function tableLookup(q) { const k = (q || "").toLowerCase().replace(/[^a-z ]/g, "").trim(); const c = JA.CITIES[k]; return c ? { q: q, name: q, lat: c[0], lng: c[1], src: "table", ts: Date.now() } : null; }
async function fetchJSON(url, ms) {
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const t = setTimeout(() => { try { ctl && ctl.abort(); } catch (e) {} }, ms || 8000);
  try { const r = await fetch(url, ctl ? { signal: ctl.signal } : {}); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
async function resolveLocation(force) {
  const q = cityName() || "Multan";
  const g = getGeo();
  if (g && g.src === "manual" && !force) return g;
  if (g && !force && (g.q || "").toLowerCase() === q.toLowerCase()) return g;
  const tb = tableLookup(q);
  if (navigator.onLine) {
    try {
      const j = await fetchJSON("https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=" + encodeURIComponent(q), 7000);
      if (j && j.results && j.results.length) {
        const r = j.results[0];
        const o = { q: q, name: r.name + (r.admin1 ? ", " + r.admin1 : "") + (r.country_code ? " (" + r.country_code + ")" : ""), lat: r.latitude, lng: r.longitude, src: "geo", ts: Date.now() };
        S("ja_geo", o); return o;
      }
      if (!tb) return null; // city not found anywhere
    } catch (e) { /* offline / timeout → table */ }
  }
  if (tb) { S("ja_geo", tb); return tb; }
  return g || null;
}
function geoNow() { // synchronous best guess for instant render
  const q = cityName() || "Multan"; const g = getGeo();
  if (g && (g.src === "manual" || (g.q || "").toLowerCase() === q.toLowerCase())) return g;
  return tableLookup(q) || g || { q: "Multan", name: "Multan (default)", lat: 30.1575, lng: 71.5249, src: "table" };
}

/* ================= NAMAZ ================= */
const NZ_DEF = { method: "karachi", asr: "hanafi", adj: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, notify: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true } };
function nzCfg() { const c = J("ja_nz", null) || {}; return { method: c.method || NZ_DEF.method, asr: c.asr || NZ_DEF.asr, adj: Object.assign({}, NZ_DEF.adj, c.adj || {}), notify: Object.assign({}, NZ_DEF.notify, c.notify || {}) }; }
function nzOpts() { const g = geoNow(), c = nzCfg(); return { lat: g.lat, lng: g.lng, method: c.method, asr: c.asr, adj: c.adj }; }
function todayPrayers() { return JA.prayerTimes(new Date(), nzOpts()); }
function nextPrayer() { return JA.nextPrayer(nzOpts(), Date.now()); }
function syncNativePrayers() {
  if (!N.fn("syncPrayers")) return null;
  const c = nzCfg(), o = nzOpts(), list = [], now = Date.now();
  for (let d = 0; d < 14; d++) {
    const day = new Date(); day.setDate(day.getDate() + d);
    const pt = JA.prayerTimes(day, o);
    JA.PRAYERS.forEach(k => { if (c.notify[k] && pt[k].getTime() > now) list.push({ t: pt[k].getTime(), n: JA.PNAME[k] }); });
  }
  return N.json("syncPrayers", JSON.stringify(list));
}
function renderNamaz() {
  const g = geoNow(), c = nzCfg(), pt = todayPrayers(), np = nextPrayer(), now = Date.now();
  $("nzLoc").textContent = "📍 " + (g.name || g.q) + (g.src === "table" && !cityName() ? " — set your city below" : "");
  $("nzDate").textContent = new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const rows = $("nzRows"); rows.innerHTML = "";
  ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].forEach(k => {
    const d = document.createElement("div"); const isNext = np && np.key === k && sameDay(np.at, now); const past = pt[k].getTime() <= now && !isNext;
    d.className = "prow" + (isNext ? " next" : past ? " past" : "");
    const sw = k === "sunrise" ? '<span style="width:44px"></span>' : '<label class="sw" aria-label="Notify ' + JA.PNAME[k] + '"><input type="checkbox" data-k="' + k + '" ' + (c.notify[k] ? "checked" : "") + "><span></span></label>";
    d.innerHTML = '<span class="n">' + (k === "sunrise" ? "🌅 " : "🕌 ") + JA.PNAME[k] + '</span><span class="tm">' + fmtT(pt[k]) + "</span>" + sw;
    rows.appendChild(d);
  });
  rows.querySelectorAll("input[data-k]").forEach(i => i.onchange = () => {
    const cfg = J("ja_nz", {}) || {}; cfg.notify = Object.assign({}, nzCfg().notify, { [i.dataset.k]: i.checked }); S("ja_nz", cfg);
    const r = syncNativePrayers(); renderNzNote(r);
    toast(JA.PNAME[i.dataset.k] + " notification " + (i.checked ? "ON" : "OFF"), "ok");
  });
  renderNzNote(null);
  // settings controls
  const ms = $("nzMethod"); if (!ms.options.length) Object.keys(JA.METHODS).forEach(k => { const o = document.createElement("option"); o.value = k; o.textContent = JA.METHODS[k].name; ms.appendChild(o); });
  ms.value = c.method; $("nzAsr").value = c.asr;
  if (document.activeElement !== $("nzCity")) $("nzCity").value = cityName();
  $("nzCityNote").textContent = g.src === "manual" ? "Using exact coordinates " + (+g.lat).toFixed(4) + ", " + (+g.lng).toFixed(4) : g.src === "geo" ? "Location found online: " + g.name : g.src === "table" ? "Using built-in location for " + (g.q || "Multan") : "";
  const adj = $("nzAdj"); if (!adj.dataset.built) {
    adj.dataset.built = "1";
    ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].forEach(k => { const r = document.createElement("div"); r.className = "row"; r.style.marginBottom = "6px"; r.innerHTML = '<span style="flex:1">' + JA.PNAME[k] + '</span><input type="number" min="-60" max="60" step="1" data-adj="' + k + '" style="flex:0 0 90px" aria-label="' + JA.PNAME[k] + ' minutes"><span class="note" style="width:30px">min</span>'; adj.appendChild(r); });
    adj.querySelectorAll("input").forEach(i => i.onchange = () => { const cfg = J("ja_nz", {}) || {}; cfg.adj = Object.assign({}, nzCfg().adj, { [i.dataset.adj]: Math.max(-60, Math.min(60, Math.round(+i.value || 0))) }); S("ja_nz", cfg); renderNamaz(); syncNativePrayers(); toast(JA.PNAME[i.dataset.adj] + " adjusted", "ok"); });
  }
  adj.querySelectorAll("input").forEach(i => { if (document.activeElement !== i) i.value = c.adj[i.dataset.adj] || 0; });
  tickPrayer();
}
function renderNzNote(r) {
  const el = $("nzNotifyNote"); if (!el) return;
  if (!hasBridge()) { el.textContent = "Prayer notifications work in the Android app."; return; }
  if (!N.v2()) { el.innerHTML = 'Update the app to v2.0 for prayer notifications. <a style="color:var(--gold)" href="' + APK_URL + '">Update</a>'; return; }
  const on = Object.values(nzCfg().notify).filter(Boolean).length;
  el.textContent = on ? "You'll get a notification at each switched-on prayer for the next 14 days (renewed each time you open the app)." : "All prayer notifications are off.";
}
$("nzMethod").onchange = () => { const cfg = J("ja_nz", {}) || {}; cfg.method = $("nzMethod").value; S("ja_nz", cfg); renderNamaz(); syncNativePrayers(); renderDash(); toast("Method: " + JA.METHODS[cfg.method].name, "ok"); };
$("nzAsr").onchange = () => { const cfg = J("ja_nz", {}) || {}; cfg.asr = $("nzAsr").value; S("ja_nz", cfg); renderNamaz(); syncNativePrayers(); renderDash(); toast("Asr: " + (cfg.asr === "hanafi" ? "Hanafi" : "Shafi"), "ok"); };
async function setCity(q, fromSettings) {
  q = (q || "").trim(); if (!q) { toast("Type a city name", "warn"); return false; }
  Sraw("ja_city", q); const g0 = getGeo(); if (g0 && g0.src === "manual") localStorage.removeItem("ja_geo");
  toast("Finding " + q + "…");
  const g = await resolveLocation(true);
  if (!g) { toast("City not found. Check the spelling (e.g. Multan, Lahore).", "err"); return false; }
  renderNamaz(); syncNativePrayers(); renderDash(); loadWeather(true);
  toast("Location set: " + g.name + (g.src === "table" ? " (offline list)" : ""), "ok"); return true;
}
$("nzCitySave").onclick = () => setCity($("nzCity").value);
$("nzCity").addEventListener("keydown", e => { if (e.key === "Enter") $("nzCitySave").click(); });
$("nzLLSave").onclick = () => {
  const la = parseFloat($("nzLat").value), ln = parseFloat($("nzLng").value);
  if (!(la >= -66 && la <= 66) || !(ln >= -180 && ln <= 180)) { toast("Enter a valid latitude (-66..66) and longitude", "warn"); return; }
  S("ja_geo", { q: cityName() || "Custom", name: (cityName() || "Custom location") + " (exact)", lat: la, lng: ln, src: "manual", ts: Date.now() });
  renderNamaz(); syncNativePrayers(); renderDash(); toast("Exact location saved", "ok");
};
function tickPrayer() {
  const np = nextPrayer(); if (!np) return;
  const left = (np.at.getTime() - Date.now()) / 1000;
  const name = JA.PNAME[np.key], when = fmtT(np.at);
  if ($("nzNext")) $("nzNext").textContent = name + " · " + when;
  if ($("nzCount")) $("nzCount").textContent = fmtClock(left);
  if ($("npName")) $("npName").textContent = name;
  if ($("npIn")) $("npIn").textContent = when + " · in " + (left >= 3600 ? Math.floor(left / 3600) + "h " + Math.floor((left % 3600) / 60) + "m" : Math.floor(left / 60) + "m " + pad(Math.floor(left % 60)) + "s");
  if (left <= 1 && curTab === "s-namaz") setTimeout(renderNamaz, 1500);
}
setInterval(tickPrayer, 1000);
$("npTile").onclick = () => go("s-namaz");

/* ================= WEATHER (Open-Meteo, no key; cached for offline) ================= */
const WCODE = { 0: ["Clear sky", "saaf aasman", "☀️"], 1: ["Mostly clear", "halke badal", "🌤️"], 2: ["Partly cloudy", "kuch badal", "⛅"], 3: ["Overcast", "ghane badal", "☁️"], 45: ["Fog", "dhund", "🌫️"], 48: ["Fog", "dhund", "🌫️"], 51: ["Light drizzle", "halki boonda-bandi", "🌦️"], 53: ["Drizzle", "boonda-bandi", "🌦️"], 55: ["Heavy drizzle", "tez boonda-bandi", "🌧️"], 61: ["Light rain", "halki barish", "🌦️"], 63: ["Rain", "barish", "🌧️"], 65: ["Heavy rain", "tez barish", "🌧️"], 71: ["Light snow", "halki barf", "🌨️"], 73: ["Snow", "barf", "🌨️"], 75: ["Heavy snow", "tez barf", "❄️"], 80: ["Rain showers", "barish ke chheente", "🌦️"], 81: ["Showers", "barish", "🌧️"], 82: ["Heavy showers", "tez barish", "⛈️"], 95: ["Thunderstorm", "garaj-chamak", "⛈️"], 96: ["Thunderstorm, hail", "aandhi aur ole", "⛈️"], 99: ["Thunderstorm, hail", "aandhi aur ole", "⛈️"] };
const wdesc = (c, ru) => { const w = WCODE[c] || ["Weather", "mausam", "🌡️"]; return ru ? w[1] : w[0]; };
let wxLoading = null;
function loadWeather(force) {
  const c = J("ja_wx", null), q = cityName() || "Multan";
  if (!force && c && c.q === q && Date.now() - c.ts < 30 * 60000) { renderWxTile(); return Promise.resolve(c); }
  if (wxLoading) return wxLoading;
  if (!c) { $("wxTemp").innerHTML = '<span class="spin"></span>'; $("wxDesc").textContent = "Loading…"; }
  wxLoading = (async () => {
    try {
      if (!navigator.onLine) throw new Error("offline");
      const g = await resolveLocation(false); if (!g) throw new Error("nocity");
      const j = await fetchJSON("https://api.open-meteo.com/v1/forecast?latitude=" + g.lat + "&longitude=" + g.lng + "&current=temperature_2m,weather_code,apparent_temperature,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=auto", 8000);
      const o = { q: q, name: g.name, ts: Date.now(), temp: Math.round(j.current.temperature_2m), feels: Math.round(j.current.apparent_temperature), hum: j.current.relative_humidity_2m, code: j.current.weather_code, max: Math.round(j.daily.temperature_2m_max[0]), min: Math.round(j.daily.temperature_2m_min[0]), rain: j.daily.precipitation_probability_max ? j.daily.precipitation_probability_max[0] : null };
      S("ja_wx", o); return o;
    } catch (e) { const err = String(e && e.message || e); const cc = J("ja_wx", null); if (cc) cc._err = err; return cc && cc.q === q ? cc : { _err: err, q: q }; }
    finally { wxLoading = null; setTimeout(renderWxTile, 0); }
  })();
  return wxLoading;
}
function renderWxTile() {
  const c = J("ja_wx", null), q = cityName() || "Multan";
  if (!c || c.q !== q) { $("wxTemp").textContent = "—"; $("wxDesc").textContent = navigator.onLine ? "Tap to load " + q : "Offline — no weather yet"; return; }
  const age = Math.round((Date.now() - c.ts) / 60000);
  $("wxTemp").textContent = (WCODE[c.code] ? WCODE[c.code][2] + " " : "") + c.temp + "°";
  $("wxDesc").textContent = wdesc(c.code) + " · " + c.min + "°/" + c.max + "° · " + q + (age > 60 ? " · " + (age > 1440 ? Math.round(age / 1440) + "d" : Math.round(age / 60) + "h") + " old" : "");
}
function wxSentence(c, q) {
  if (!c || c.temp == null || c.q !== q) return null;
  const age = Date.now() - c.ts;
  if (R()) return q + " mein abhi " + c.temp + " degree hai, " + wdesc(c.code, true) + ". Aaj zyada se zyada " + c.max + " aur kam se kam " + c.min + " degree." + (c.rain >= 40 ? " Barish ka " + c.rain + " fisad imkaan hai." : "") + (age > 3 * 3600e3 ? " (purani maloomat)" : "");
  return "It is " + c.temp + "° in " + q + ", " + wdesc(c.code).toLowerCase() + ". Today's high " + c.max + "°, low " + c.min + "°." + (c.rain >= 40 ? " " + c.rain + "% chance of rain." : "") + (age > 3 * 3600e3 ? " (older data)" : "");
}
async function tellWeather(out) {
  const q = cityName() || "Multan";
  out && out('<div class="note"><span class="spin"></span> Checking weather for ' + esc(q) + "…</div>");
  const c = await loadWeather(true);
  const s = wxSentence(c, q);
  if (s) { out && out('<div class="card" style="margin:0"><b>' + (WCODE[c.code] ? WCODE[c.code][2] : "🌡️") + " " + esc(q) + '</b><div style="font-size:26px;font-weight:800;margin:4px 0">' + c.temp + '°C</div><div class="note">' + esc(wdesc(c.code)) + " · feels " + c.feels + "° · humidity " + c.hum + "%</div>" + (c._err ? '<div class="note" style="color:var(--org)">Offline — showing last saved weather</div>' : "") + "</div>"); nspeak(s); }
  else { const m = c && c._err === "nocity" ? L("Sheher nahi mila — Settings mein sheher likhein", "City not found — set your city in Settings") : L("Internet nahi — mausam maloom nahi ho saka", "No internet — couldn't get the weather"); out && out('<div class="note">⚠️ ' + esc(m) + "</div>"); nspeak(m); }
}
$("wxTile").onclick = () => { $("wxDesc").innerHTML = '<span class="spin"></span> Updating…'; loadWeather(true).then(c => { renderWxTile(); if (c && c._err) toast(c._err === "offline" ? "Offline — showing last saved weather" : "Could not update weather", "warn"); else toast("Weather updated", "ok"); }); };

/* ================= DASHBOARD + MY DAY ================= */
function greeting() { const h = new Date().getHours(); return h < 12 ? "🌅 Good morning" : h < 17 ? "☀️ Assalam-o-Alaikum" : h < 20 ? "🌇 Good evening" : "🌙 Good night"; }
function todaysRems() { const now = new Date(); return getRems().filter(r => !r.done && sameDay(r.when, now) && (r.rep === "daily" || !r.fired) ); }
function renderDash() {
  $("greet").textContent = greeting() + "!";
  $("dateLine").textContent = new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("stTasks").textContent = getTasks().filter(x => !x.done).length;
  $("stRems").textContent = todaysRems().length;
  $("stGoals").textContent = getGoals().filter(g => g.pct < 100).length;
  renderWxTile(); tickPrayer(); renderPermAlert(); renderDaily();
}
function renderDaily() {
  const now = new Date(), doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
  const h = HADITH[doy % HADITH.length], v = QURAN[doy % QURAN.length];
  $("dailyCard").innerHTML = '<h3>📜 Daily inspiration</h3><div dir="rtl" style="font-size:19px;line-height:2;text-align:right">' + esc(v.a) + '</div><div class="note" style="color:var(--txt);margin:4px 0">"' + esc(v.u) + '"</div><div class="note">📖 ' + esc(v.r) + '</div><div style="height:1px;background:var(--line);margin:12px 0"></div><div class="note" style="color:var(--txt)">"' + esc(h[0]) + '"</div><div class="note">— ' + esc(h[1]) + "</div>";
}
async function buildBrief() {
  const ru = R(), lines = [], now = Date.now();
  lines.push({ i: "👋", t: ru ? "Assalam-o-Alaikum! Aaj " + new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) + " hai." : "Assalam-o-Alaikum! Today is " + new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) + "." });
  // weather (fresh if possible, cached otherwise)
  const q = cityName() || "Multan"; let c = J("ja_wx", null);
  if (navigator.onLine && (!c || c.q !== q || now - c.ts > 30 * 60000)) { try { c = await Promise.race([loadWeather(true), new Promise(r => setTimeout(() => r(J("ja_wx", null)), 6000))]); } catch (e) {} }
  const ws = wxSentence(c, q); lines.push({ i: "🌤️", t: ws || (ru ? "Mausam: internet nahi, is liye maloom nahi ho saka." : "Weather: unavailable (no internet).") });
  // prayers
  const pt = todayPrayers(), np = nextPrayer();
  const rest = JA.PRAYERS.filter(k => pt[k].getTime() > now);
  if (np) lines.push({ i: "🕌", t: (ru ? "Agli namaz " + JA.PNAME[np.key] + " " + fmtT(np.at) + " baje, " + speakDur((np.at - now) / 1000) + " baad." : "Next prayer: " + JA.PNAME[np.key] + " at " + fmtT(np.at) + ", in " + speakDur((np.at - now) / 1000) + ".") + (rest.length > 1 ? (ru ? " Aaj ki baqi namazein: " : " Remaining today: ") + rest.map(k => JA.PNAME[k] + " " + fmtT(pt[k])).join(", ") + "." : "") });
  // tasks
  const tasks = getTasks().filter(x => !x.done), t = todayISO(), over = tasks.filter(x => x.due && x.due < t), dueT = tasks.filter(x => x.due === t);
  if (!tasks.length) lines.push({ i: "✅", t: ru ? "Koi baqi task nahi. Zabardast!" : "No pending tasks. Great!" });
  else lines.push({ i: "✅", t: (ru ? tasks.length + " task baqi hain" : tasks.length + " pending task" + (tasks.length > 1 ? "s" : "")) + (over.length ? (ru ? ", " + over.length + " ki tareekh guzar chuki" : ", " + over.length + " overdue") : "") + (dueT.length ? (ru ? ", " + dueT.length + " aaj ke" : ", " + dueT.length + " due today") : "") + ": " + tasks.slice(0, 4).map(x => x.t).join(", ") + (tasks.length > 4 ? "…" : "") + "." });
  // reminders today
  const rems = todaysRems().filter(r => r.when > now - 60000);
  lines.push({ i: "⏰", t: rems.length ? (ru ? "Aaj ke reminders: " : "Today's reminders: ") + rems.map(r => r.t + " (" + fmtT(r.when) + ")").join(", ") + "." : (ru ? "Aaj koi reminder nahi." : "No more reminders today.") });
  // goals
  const goals = getGoals().filter(g => g.pct < 100);
  if (goals.length) lines.push({ i: "🎯", t: (ru ? "Goals: " : "Goals: ") + goals.slice(0, 3).map(g => g.t + " " + g.pct + "%").join(", ") + "." });
  const tm = J("ja_timer", null); if (tm && tm.end > now) lines.push({ i: "⏱️", t: (ru ? "Timer chal raha hai, " : "A timer is running, ") + speakDur((tm.end - now) / 1000) + (ru ? " baqi." : " left.") });
  return lines;
}
async function tellMyDay(out) {
  const box = $("briefOut"); box.innerHTML = '<div class="sk"></div><div class="sk" style="width:80%"></div><div class="sk" style="width:60%"></div>';
  out && out('<div class="note"><span class="spin"></span> Preparing your day…</div>');
  const lines = await buildBrief();
  const html = lines.map(l => '<div class="row" style="align-items:flex-start;margin-bottom:6px"><span>' + l.i + '</span><span class="note" style="color:var(--txt);flex:1">' + esc(l.t) + "</span></div>").join("");
  box.innerHTML = html; out && out(html);
  nspeak(lines.map(l => l.t).join(" "));
}
$("briefBtn").onclick = () => tellMyDay(null);

/* ================= REPEAT HELPER (daily / yearly) ================= */
function nextRepJS(rep, when, now) {
  now = now || Date.now();
  if (rep === "daily") { while (when <= now) when += 864e5; return when; }
  if (rep === "yearly") { const d = new Date(when); while (d.getTime() <= now) d.setFullYear(d.getFullYear() + 1); return d.getTime(); }
  return when;
}
const isRep = r => r === "daily" || r === "yearly";

/* ================= CONTACTS (fuzzy, Urdu/Roman) ================= */
const UR_NAME = { "ف": "f", "ل": "l", "ا": "a", "ح": "h", "ع": "a", "م": "m", "د": "d", "ب": "b", "پ": "p", "ت": "t", "ٹ": "t", "ث": "s", "ج": "j", "چ": "ch", "خ": "kh", "ڈ": "d", "ذ": "z", "ر": "r", "ڑ": "r", "ز": "z", "ژ": "zh", "س": "s", "ش": "sh", "ص": "s", "ض": "z", "ط": "t", "ظ": "z", "غ": "gh", "ق": "q", "ک": "k", "گ": "g", "ن": "n", "ں": "n", "و": "o", "ہ": "h", "ھ": "h", "ی": "i", "ے": "e", "ئ": "i", "ء": "", "آ": "a", "ة": "h", "ك": "k", "ي": "i" };
function nameKey(n) {
  let x = String(n || "").toLowerCase();
  x = x.replace(/[\u0600-\u06FF]/g, c => UR_NAME[c] != null ? UR_NAME[c] : "");
  x = x.replace(/\b(?:bhai|bhae|bhaijan|bhai jan|sahib|sahab|sb|saab|ji|jee|baji|api|uncle|aunty|dr|mr|mrs)\b/g, " ");
  x = x.replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  // collapse spelling variants: double letters, vowels, common sound swaps
  return x.split(" ").map(w => w.replace(/(.)\1+/g, "$1").replace(/ph/g, "f").replace(/q/g, "k").replace(/[wv]/g, "w").replace(/z/g, "j").replace(/(?!^)[aeiouy]/g, "")).join(" ");
}
function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array(n + 1).fill(0).map((_, i) => i); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
const RELATIONS = { ammi: ["ammi", "ami", "amma", "mother", "mom", "mama", "امی"], abbu: ["abbu", "abu", "abba", "father", "dad", "papa", "ابو"], bhai: ["bhai", "brother"], wife: ["wife", "biwi", "begum", "jaan"] };
function getContacts() { const r = N.json("getContacts"); return Array.isArray(r) ? r : []; }
function findContacts(name) {
  const q = nameKey(name); if (!q) return [];
  const cs = getContacts(); if (!cs.length) return [];
  const raw = String(name).toLowerCase().trim();
  const scored = [];
  cs.forEach(c => {
    const k = nameKey(c.name); if (!k) return;
    let sc = 0;
    if (k === q) sc = 100;
    else if (k.split(" ")[0] === q || k.split(" ").includes(q)) sc = 85;
    else if (k.startsWith(q) || k.includes(" " + q)) sc = 75;
    else if (q.length >= 3 && k.includes(q)) sc = 60;
    else { const fw = k.split(" ")[0]; const d = lev(fw, q); if (q.length >= 3 && d <= (q.length > 5 ? 2 : 1)) sc = 55 - d * 5; }
    for (const rel in RELATIONS) if (RELATIONS[rel].includes(raw) && RELATIONS[rel].some(w => c.name.toLowerCase().includes(w))) sc = Math.max(sc, 90);
    if (sc) scored.push({ name: c.name, phone: c.phone, sc });
  });
  scored.sort((a, b) => b.sc - a.sc);
  if (!scored.length) return [];
  const top = scored[0].sc;
  const seen = {}; // unique name+number
  return scored.filter(x => x.sc >= top - 10).filter(x => { const k = x.name + "|" + x.phone.slice(-10); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 8);
}
function intlNumber(p) {
  let d = String(p || "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) return d.slice(1);
  if (d.startsWith("00")) return d.slice(2);
  if (d.startsWith("03") && d.length === 11) return "92" + d.slice(1);
  if (d.startsWith("3") && d.length === 10) return "92" + d;
  return d;
}
async function pickContact(name) {
  if (!hasBridge()) { toast("Contacts work in the Android app", "warn"); return null; }
  if (N.fn("hasContactsPerm") && !Assistant.hasContactsPerm()) {
    const ok = await dialog("Allow contacts?", "To call or message people by name, Jilan needs to read your contacts. Names stay on your phone.", [{ label: "Not now", cls: "ghost", v: false }, { label: "Allow", v: true }]);
    if (!ok) return null;
    N.call("requestPerm", "contacts"); permWaitKind = "contacts";
    toast("Allow Contacts, then say the command again", "warn"); return null;
  }
  const list = findContacts(name);
  if (!list.length) { const m = L("Contact nahi mila: ", "Contact not found: ") + name; toast(m, "warn"); nspeak(m); return null; }
  if (list.length === 1) return list[0];
  const extra = '<div style="max-height:46vh;overflow:auto;margin-top:8px">' + list.map((c, i) => '<button class="item" style="width:100%;text-align:left;color:var(--txt)" data-i="' + i + '"><span class="ic">👤</span><span class="t"><span>' + esc(c.name) + "</span><small>" + esc(c.phone) + "</small></span></button>").join("") + "</div>";
  nspeak(L("Kaun sa " + name + "? Screen par chunein", "Which " + name + "? Pick on screen"));
  return new Promise(res => {
    let chosen = null;
    dialog("Which contact?", "More than one match for “" + esc(name) + "”.", [{ label: "Cancel", cls: "ghost", v: null }], extra).then(() => res(chosen));
    $("dlgX").querySelectorAll("[data-i]").forEach(b => b.onclick = () => { chosen = list[+b.dataset.i]; closeDlg(null); });
  });
}
let callCountdown = null;
function confirmCountdown(title, seconds) {
  return new Promise(res => {
    let n = seconds;
    const upd = () => { $("dlgB").innerHTML = esc(title) + '<div class="big" style="text-align:center;margin-top:10px">' + n + "</div>"; };
    dialog("Calling…", "", [{ label: "Cancel", cls: "danger", v: false }, { label: "Call now", v: true }]).then(v => { clearInterval(callCountdown); res(v === true || v === "auto"); });
    upd(); clearInterval(callCountdown);
    callCountdown = setInterval(() => { n--; if (n <= 0) { clearInterval(callCountdown); closeDlg("auto"); } else upd(); }, 1000);
  });
}
async function contactAction(kind, name, msg, out) {
  const c = await pickContact(name); if (!c) return false;
  if (kind === "call") {
    nspeak(L(c.name + " ko call kar raha hun", "Calling " + c.name));
    out && out("📞 " + esc(c.name) + " · " + esc(c.phone));
    if (!(await confirmCountdown(c.name + " · " + c.phone, 3))) { toast("Call cancelled", "ok"); return true; }
    N.call("makeCall", c.phone); toast("Calling " + c.name, "ok"); return true;
  }
  if (kind === "wacall" || kind === "wavideo") {
    const rows = N.json("waRows", c.phone) || [];
    const row = rows.find(r => r.video === (kind === "wavideo")) || null;
    if (row && N.call("waCall", row.id, row.video, row.pkg)) { nspeak(L("WhatsApp " + (row.video ? "video" : "") + " call laga raha hun", "Starting WhatsApp " + (row.video ? "video " : "") + "call")); out && out("🟢 WhatsApp " + (row.video ? "video" : "voice") + " call · " + esc(c.name)); return true; }
    N.call("waChat", intlNumber(c.phone), "");
    const m = L(c.name + " ka WhatsApp call option nahi mila — chat khol di, wahan call button dabayein", "No WhatsApp call entry for " + c.name + " — opened the chat; tap the call button there");
    toast(m, "warn"); nspeak(m); out && out("💬 " + esc(m)); return true;
  }
  if (kind === "wamsg") {
    if (N.fn("waChat")) N.call("waChat", intlNumber(c.phone), msg || ""); else N.call("whatsappChat", c.phone, msg || "");
    const m = L("WhatsApp khol diya, message likha hua hai. Send aap khud dabayein.", "WhatsApp opened with your message. Tap Send yourself.");
    nspeak(m); out && out("💬 " + esc(c.name) + ": " + esc(msg || "")); toast("Message prefilled — tap Send in WhatsApp", "ok"); return true;
  }
  if (kind === "sms") {
    N.call("sendSms", c.phone, msg || "");
    const m = L("SMS khol diya. Send aap khud dabayein.", "SMS opened. Tap Send yourself.");
    nspeak(m); out && out("✉️ " + esc(c.name) + ": " + esc(msg || "")); return true;
  }
  return false;
}

/* ================= VOICE INPUT ================= */
let voiceMode = "cmd"; // cmd | task | aichat | dictate
let recog = null, listenTimer = null;
let vLang = localStorage.getItem("ja_vlang") || "ur-PK";
function updVLangBtns() { $("vlangUr").className = "btn sm" + (vLang === "ur-PK" ? "" : " ghost"); $("vlangEn").className = "btn sm" + (vLang === "en-US" ? "" : " ghost"); }
function setVLang(l) {
  vLang = l; Sraw("ja_vlang", l); updVLangBtns(); toast("Voice language: " + (l === "ur-PK" ? "Urdu" : "English"), "ok");
  try { if (hfOn && hfSupported()) { Assistant.handsFreeStop(); setTimeout(() => { try { Assistant.handsFreeStart(l); } catch (e) {} }, 400); } } catch (e) {}
}
$("vlangUr").onclick = () => setVLang("ur-PK"); $("vlangEn").onclick = () => setVLang("en-US");
function vout(html) { const o = $("voiceOut"); if (o) o.innerHTML = html; const b = $("convoOut"); if (b && convo.on) b.innerHTML = html; }
function resetVoiceUI() { listening = false; clearTimeout(listenTimer); listenTimer = null; $("micBig").classList.remove("lis"); if (!convo.on) orbState("idle"); $("micState").textContent = "Tap the mic…"; }
function voiceFail(msg) {
  resetVoiceUI();
  if (convo.on) { convoAfterFail(msg); return; }
  vout('<div class="note">⚠️ ' + esc(msg) + '<br><span style="opacity:.75">Tip: you can also type the command.</span></div>'); toast(msg, "warn");
}
function armListenTimeout(ms) { clearTimeout(listenTimer); listenTimer = setTimeout(() => { try { recog && recog.stop(); } catch (e) {} voiceFail(L("Kuch sunai nahi diya", "Didn't hear anything")); }, ms); }
function startVoice() {
  if (hasBridge()) {
    if (permCache && permCache.mic === false) { askMic(); return; }
    listening = true; $("micBig").classList.add("lis"); orbState("listen"); $("micState").textContent = "Listening… speak";
    try { Assistant.startVoice(vLang); } catch (e) { try { Assistant.startVoice(); } catch (e2) { resetVoiceUI(); return; } }
    armListenTimeout(15000); return;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { vout('<div class="note">⚠️ Voice is not supported in this browser — it works in the Android app. You can type commands below.</div>'); if (convo.on) convoStop(true); return; }
  if (listening) { try { recog.stop(); } catch (e) {} resetVoiceUI(); return; }
  recog = new SR(); recog.lang = vLang; recog.interimResults = true; recog.maxAlternatives = 3;
  recog.onresult = e => { let interim = "", fin = null; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) fin = Array.from(e.results[i]).map(a => a.transcript); else interim += e.results[i][0].transcript; } if (interim) $("micState").textContent = "🗣️ " + interim; if (fin) { clearTimeout(listenTimer); runVoiceAlts(fin); } };
  recog.onerror = e => voiceFail(e.error === "not-allowed" ? "Allow microphone permission" : e.error === "no-speech" ? L("Awaz nahi aayi", "No speech heard") : e.error === "network" ? "Voice needs internet in this browser" : L("Samajh nahi aaya, dobara bolein", "Could not understand, try again"));
  recog.onend = () => { if (listening) voiceFail(L("Ruk gaya — dobara try karein", "Stopped — try again")); };
  listening = true; $("micBig").classList.add("lis"); orbState("listen"); $("micState").textContent = "Listening… speak";
  armListenTimeout(12000); try { recog.start(); } catch (e) { voiceFail("Mic failed to start"); }
}
$("micBig").onclick = () => { voiceMode = "cmd"; startVoice(); };
// native callbacks
let altsAt = 0, altsBest = "", singleAt = 0, singleBest = "";
function onVoiceAlts(json) { let a = []; try { a = JSON.parse(json || "[]"); } catch (e) {} if (Array.isArray(a) && a.length) runVoiceAlts(a); }
function onVoiceResult(txt) { txt = (txt || "").trim(); if (!txt) return; if (Date.now() - altsAt < 2500 && altsBest === txt) return; singleAt = Date.now(); singleBest = txt; runVoiceAlts([txt], true); }
function onVoiceError(c) {
  resetVoiceUI();
  if (c === "unavailable") { const m = "Speech service missing — install/enable Google Speech Services."; vout('<div class="note">🎙️ ' + m + '<br><a class="btn sm" style="display:inline-block;margin-top:8px;text-decoration:none" href="https://play.google.com/store/apps/details?id=com.google.android.tts">Open Play Store</a></div>'); toast(m, "err"); if (convo.on) convoStop(true); return; }
  if (c === "perm") { askMic(); if (convo.on) convoStop(true); return; }
  voiceFail(L("Samajh nahi aaya, dobara bolein", "Could not understand, please try again"));
}
function runVoiceAlts(alts, single) {
  alts = (alts || []).map(a => String(a || "").trim()).filter(Boolean); if (!alts.length) return;
  if (!single) { if (Date.now() - singleAt < 2500 && singleBest === alts[0]) return; altsAt = Date.now(); altsBest = alts[0]; }
  resetVoiceUI();
  const heard = '<div class="note">🎧 Heard: “' + esc(alts[0]) + "”</div>";
  if (voiceMode === "task") { voiceMode = "cmd"; if (addTask(alts[0])) { toast("Task added", "ok"); nspeak(L("Task add ho gaya", "Task added")); } hfArmFinish(); return; }
  if (voiceMode === "dictate") { voiceMode = "cmd"; $("waText").value = ($("waText").value ? $("waText").value + " " : "") + alts[0]; toast("Text added — check and tap Open WhatsApp", "ok"); return; }
  if (voiceMode === "aichat") { voiceMode = "cmd"; $("aiInp").value = alts[0]; go("s-ai"); aiSend(true); hfArmFinish(); return; }
  for (const a of alts) { const it = JA.parseIntent(a, { hfOn: hfOn || convo.on, now: Date.now() }); if (it) { const out = h => vout(heard + '<div style="margin-top:8px">' + h + "</div>"); vout(heard); runIntent(it, a, out); hfArmFinish(); return; } }
  // no local command → AI (with key) or helpful hint
  if (localStorage.getItem("ja_gkey")) {
    vout(heard + '<div class="note" style="margin-top:6px"><span class="spin"></span> Asking AI…</div>');
    if (convo.on) convoAsk(alts[0]); else { $("aiInp").value = alts[0]; go("s-ai"); aiSend(true); }
  } else {
    vout(heard + '<div class="note" style="margin-top:8px">❓ Not a known command. Try: “WhatsApp kholo” • “Ammi ko call karo” • “5 minute ka timer” • “mera din batao”. Add a Gemini key in AI chat to ask anything.</div>');
    nspeak(L("Ye command nahi mili", "Command not recognised")); if (convo.on) convoAfterSpeak();
  }
  hfArmFinish();
}
$("cmdGo").onclick = () => { const v = $("cmdInp").value.trim(); if (!v) return; $("cmdInp").value = ""; voiceMode = "cmd"; runVoiceAlts([v], true); };
$("cmdInp").addEventListener("keydown", e => { if (e.key === "Enter") $("cmdGo").click(); });
$("micTask").onclick = () => { voiceMode = "task"; startVoice(); };

/* ================= INTENT EXECUTOR ================= */
function say(out, icon, msg) { out && out(icon + " " + esc(msg)); nspeak(msg); if (convo.on) convoAfterSpeak(); }
function runIntent(it, raw, out) {
  const k = it.k;
  switch (k) {
    case "hfExit": if (convo.on) convoStop(false, true); else if (hfOn) hfExitNow(); else say(out, "😴", L("Theek hai", "OK")); return true;
    case "endCall": { const ok = N.call("endCall"); if (ok) say(out, "📞", L("Call band kar di", "Call ended")); else { say(out, "📞", L("Pehle Settings mein Call End Service ON karein", "Turn on Call End Service in Settings first")); } return true; }
    case "flashOn": N.call("setFlash", true); say(out, "🔦", L("Light jala di", "Flashlight on")); return true;
    case "flashOff": N.call("setFlash", false); say(out, "🔦", L("Light band kar di", "Flashlight off")); return true;
    case "myDay": go("s-home"); tellMyDay(out).then(() => { if (convo.on) convoAfterSpeak(); }); return true;
    case "timerStart": { const m = timerStart(it.sec, "Timer", true); toast("Timer started — " + fmtDur(it.sec), "ok"); say(out, "⏱️", m); return true; }
    case "timerCancel": timerCancel(true); say(out, "⏱️", L("Timer band kar diya", "Timer cancelled")); return true;
    case "timerStatus": { const t = J("ja_timer", null); say(out, "⏱️", t && t.end > Date.now() ? L("Timer mein " + speakDur((t.end - Date.now()) / 1000) + " baqi hain", speakDur((t.end - Date.now()) / 1000) + " left on the timer") : L("Koi timer nahi chal raha", "No timer is running")); return true; }
    case "timerAsk": go("s-rems"); say(out, "⏱️", L("Kitne minute ka timer? Jaise: 5 minute ka timer lagao", "How long? Say e.g. set a timer for 5 minutes")); return true;
    case "remAdd": {
      let when = it.when; const text = it.text || L("Yaad dihani", "Reminder");
      if (!when) when = Date.now() + 36e5;
      if (addRem(text, when, it.daily ? "daily" : "")) say(out, "⏰", (L("Reminder lag gaya: ", "Reminder set: ") + text + ", " + fmtWhen(when)) + (it.hasTime ? "" : L(" (waqt nahi bataya, 1 ghante baad)", " (no time given — in 1 hour)")));
      return true;
    }
    case "remList": { const r = getRems().filter(x => !x.done && (isRep(x.rep) || !x.fired)); go("s-rems"); say(out, "⏰", r.length ? (L("Aap ke " + r.length + " reminder hain: ", "You have " + r.length + " reminders: ") + r.slice(0, 4).map(x => x.t + " " + fmtWhen(x.when)).join(", ")) : L("Koi reminder nahi", "No reminders")); return true; }
    case "alarm": N.call("setAlarm", it.h, it.m, "Jilan Assistant"); say(out, "⏰", L("Alarm lag gaya: ", "Alarm set: ") + fmtT(it.ms) + (hasBridge() ? "" : " (Android app only)")); return true;
    case "alarmAsk": say(out, "⏰", L("Waqt samajh nahi aaya. Jaise: subah 6 baje alarm lagao", "Didn't get the time. Say e.g. set alarm 6 am")); return true;
    case "taskList": { const a = getTasks().filter(x => !x.done); go("s-tasks"); say(out, "✅", a.length ? L("Aap ke " + a.length + " task baqi hain: ", "You have " + a.length + " pending tasks: ") + a.slice(0, 5).map(x => x.t).join(", ") : L("Koi baqi task nahi", "No pending tasks")); return true; }
    case "taskAdd": addTask(it.text, dueISO(it.due)); say(out, "✅", L("Task add ho gaya: ", "Task added: ") + it.text); return true;
    case "noteAdd": addNote(it.text); say(out, "📝", L("Note save ho gaya: ", "Note saved: ") + it.text); return true;
    case "prayerNext": { const np = nextPrayer(); say(out, "🕌", L("Agli namaz " + JA.PNAME[np.key] + ", " + fmtT(np.at) + " baje, " + speakDur((np.at - Date.now()) / 1000) + " baad", "Next prayer is " + JA.PNAME[np.key] + " at " + fmtT(np.at) + ", in " + speakDur((np.at - Date.now()) / 1000))); return true; }
    case "prayerOne": { const key = JA.PALIAS[it.name] || "dhuhr"; const pt = todayPrayers(); say(out, "🕌", JA.PNAME[key] + L(" aaj " + fmtT(pt[key]) + " baje hai", " today is at " + fmtT(pt[key]))); return true; }
    case "prayerOpen": go("s-namaz"); { const np = nextPrayer(); say(out, "🕌", L("Agli namaz " + JA.PNAME[np.key] + " " + fmtT(np.at) + " baje", "Next prayer " + JA.PNAME[np.key] + " at " + fmtT(np.at))); } return true;
    case "weather": tellWeather(out).then(() => { if (convo.on) convoAfterSpeak(); }); return true;
    case "hadith": tellHadith(out); return true;
    case "quran": tellQuran(out); return true;
    case "battery": { const b = N.json("getBattery"); if (!b || b.pct < 0) say(out, "🔋", L("Battery Android app mein maloom hoti hai", "Battery works in the Android app")); else say(out, "🔋", "Battery " + b.pct + "%" + (b.charging ? L(", charge ho rahi hai", ", charging") : "")); return true; }
    case "date": say(out, "📅", L("Aaj ", "Today is ") + new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })); return true;
    case "time": say(out, "🕐", L("Is waqt " + fmtT(Date.now()) + " hain", "It is " + fmtT(Date.now()))); return true;
    case "volSet": if (N.fn("volumeSet")) N.call("volumeSet", it.pct); else for (let i = 0; i < 3; i++) N.call(it.pct >= 50 ? "volumeUp" : "volumeDown"); say(out, "🔊", L("Volume " + it.pct + " percent", "Volume " + it.pct + "%")); return true;
    case "volUnmute": N.call("volumeUnmute"); say(out, "🔊", L("Awaz wapas on", "Sound on")); return true;
    case "volMute": N.call("volumeMute"); out && out("🔇 " + L("Silent kar diya", "Muted")); toast("Muted", "ok"); if (convo.on) convoAfterSpeak(); return true;
    case "volDown": N.call("volumeDown"); say(out, "🔉", L("Volume kam kar diya", "Volume down")); return true;
    case "volUp": N.call("volumeUp"); say(out, "🔊", L("Volume zyada kar diya", "Volume up")); return true;
    case "whatsapp": contactAction("wamsg", it.target, it.msg, out); return true;
    case "waCall": contactAction(it.video ? "wavideo" : "wacall", it.target, "", out); return true;
    case "sms": contactAction("sms", it.target, it.msg, out); return true;
    case "call": {
      const num = it.target.replace(/[\s\-()]/g, "");
      if (/^\+?\d{6,15}$/.test(num)) { nspeak(L("Call kar raha hun", "Calling") + " " + num); confirmCountdown(num, 3).then(ok => { if (ok) N.call("makeCall", num); }); return true; }
      contactAction("call", it.target, "", out); return true;
    }
    case "waShare": go("s-more:wa"); $("waText").value = it.text; N.call("shareWhatsApp", it.text); say(out, "💬", L("WhatsApp khol raha hun — chat chunein aur Send khud dabayein", "Opening WhatsApp — pick a chat and tap Send yourself")); return true;
    case "openApp": {
      let ok = false;
      if (it.pkg) { ok = hasBridge(); N.call("openApp", it.pkg); }
      else if (it.sys) { ok = hasBridge(); N.call("openSystem", it.sys); }
      else if (it.label) ok = !!N.call("openAppByName", it.label);
      say(out, ok ? "📱" : "❓", ok ? L("Ji, " + it.name + " khol raha hun", "Opening " + it.name) : (hasBridge() ? L(it.name + " app nahi mili", "Couldn't find an app called " + it.name) : "Opening apps works in the Android app")); return true;
    }
    case "openTab": go(it.tab); say(out, "📂", L("Khol diya", "Opened")); return true;
    case "email": N.call("openUrl", "mailto:"); say(out, "📧", L("Email khol raha hun", "Opening email")); return true;
    case "ytSearch": N.call("openUrl", "https://www.youtube.com/results?search_query=" + encodeURIComponent(it.q)); say(out, "▶️", L("YouTube par search: ", "Searching YouTube: ") + it.q); return true;
    case "psSearch": N.call("openUrl", "market://search?q=" + encodeURIComponent(it.q)); say(out, "🛍️", L("Play Store par search: ", "Searching Play Store: ") + it.q); return true;
    case "gSearch": if (hasBridge()) N.call("openUrl", "https://www.google.com/search?q=" + encodeURIComponent(it.q)); else window.open("https://www.google.com/search?q=" + encodeURIComponent(it.q), "_blank"); say(out, "🔍", L("Google par search: ", "Searching Google: ") + it.q); return true;
    case "navHome": { const h = (localStorage.getItem("ja_home") || "").trim(); if (!h) { say(out, "🏠", L("Pehle Settings mein ghar ka pata likhein", "Set your home address in Settings first")); return true; } N.call("navigateTo", h); say(out, "🗺️", L("Ghar ka rasta dikha raha hun", "Navigating home")); return true; }
    case "navTo": N.call("navigateTo", it.q); say(out, "🗺️", L("Rasta: ", "Navigating to ") + it.q); return true;
    case "mapSearch": N.call("openUrl", "geo:0,0?q=" + encodeURIComponent(it.q)); say(out, "🗺️", L("Map par: ", "On the map: ") + it.q); return true;
    case "photo": N.call("takePhoto"); say(out, "📸", L("Camera khol raha hun", "Opening camera")); return true;
    case "currency": doCurrency(it.amt, it.from, it.to, out); return true;
    case "calc": say(out, "🧮", L("Jawab: ", "Answer: ") + it.result); return true;
    case "tasbeeh": go("s-more:tasbeeh"); tsbSet(it.dhikr, it.target); say(out, "📿", it.dhikr ? (it.dhikr + " — " + L("target ", "target ") + (it.target || 33)) : L("Tasbeeh khol di", "Tasbeeh opened")); return true;
    case "qibla": go("s-more:qibla"); say(out, "🕋", L("Qibla " + Math.round(qiblaDeg()) + " degree, shumaal se", "Qibla is " + Math.round(qiblaDeg()) + "° from North")); return true;
    case "expense": addExpense(it.amt, it.cat); say(out, "💸", L("Kharcha likh liya: Rs " + it.amt + " " + it.cat + ". Is mahine kul Rs " + monthTotal().toLocaleString(), "Expense saved: Rs " + it.amt + " " + it.cat + ". This month: Rs " + monthTotal().toLocaleString())); return true;
    case "udhaar": it.person = it.person.replace(/\b\w/g, c => c.toUpperCase()); addUdhaar(it.person, it.amt, it.dir, ""); say(out, "📒", it.dir === "given" ? L(it.person + " ko Rs " + it.amt + " udhaar diya — likh liya", "Saved: lent Rs " + it.amt + " to " + it.person) : L(it.person + " se Rs " + it.amt + " udhaar liya — likh liya", "Saved: borrowed Rs " + it.amt + " from " + it.person)); return true;
  }
  return false;
}
async function doCurrency(amt, from, to, out) {
  out && out('<span class="spin"></span> Checking rate…');
  try { const j = await fetchJSON("https://open.er-api.com/v6/latest/" + from, 8000); const r = j && j.rates && j.rates[to]; if (!r) throw 0; const f = n => n.toLocaleString("en-US", { maximumFractionDigits: 2 }); say(out, "💱", f(amt) + " " + from + " = " + f(amt * r) + " " + to); }
  catch (e) { say(out, "💱", L("Currency rate ke liye internet chahiye", "Internet needed for currency rates")); }
}
function dayIdx(n) { const now = new Date(); return Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5) % n; }
function tellHadith(out) { const h = HADITH[dayIdx(HADITH.length)]; out && out('<div class="card" style="margin:0"><b>📜 Hadith of the day</b><div style="margin:8px 0;line-height:1.8">“' + esc(h[0]) + '”</div><div class="note">— ' + esc(h[1]) + "</div></div>"); nspeak(L("Aaj ki hadees: ", "Today's hadith: ") + h[0]); if (convo.on) convoAfterSpeak(); }
function tellQuran(out) { const v = QURAN[dayIdx(QURAN.length)]; out && out('<div class="card" style="margin:0"><b>📖 Verse of the day</b><div dir="rtl" style="margin:8px 0;line-height:2.1;font-size:1.25em;text-align:right">' + esc(v.a) + '</div><div style="line-height:1.8">“' + esc(v.u) + '”</div><div class="note">📖 ' + esc(v.r) + "</div></div>"); nspeak(L("Aaj ki ayat: ", "Today's verse: ") + v.u); if (convo.on) convoAfterSpeak(); }
$("qaHadith").onclick = () => { go("s-voice:voice"); tellHadith(vout); };
$("qaQuran").onclick = () => { go("s-voice:voice"); tellQuran(vout); };

/* ================= ORB VOICE MODE (continuous conversation, like ChatGPT voice) ================= */
const convo = { on: false, phase: "", fails: 0, hfWas: false, ttsT: null, gen: 0 };
const LEAVE_APP = new Set(["call", "whatsapp", "waCall", "sms", "openApp", "navHome", "navTo", "mapSearch", "photo", "email", "ytSearch", "psSearch", "gSearch", "waShare", "endCall"]);
function orbPhase(p) {
  convo.phase = p; const o = $("orb"); if (!o) return; o.classList.remove("lis", "spk", "thk");
  const h = $("orbHint");
  if (p === "listen") { o.classList.add("lis"); h.textContent = "Listening… (tap to stop)"; }
  else if (p === "think") { o.classList.add("thk"); h.textContent = "Thinking…"; }
  else if (p === "speak") { o.classList.add("spk"); h.textContent = "Speaking… (tap to interrupt)"; }
  else h.textContent = "Tap the orb to talk";
}
function convoStart() {
  if (convo.on) return;
  if (hasBridge() && permCache && permCache.mic === false) { askMic(); return; }
  convo.on = true; convo.fails = 0; convo.gen++;
  convo.hfWas = hfOn;
  if (hfOn && hfSupported()) { try { Assistant.handsFreeStop(); } catch (e) {} } // free the mic for the conversation
  $("convoOut").classList.remove("hidden");
  if (curTab !== "s-home") go("s-home");
  convoListen();
}
function convoListen() { if (!convo.on) return; clearTimeout(convo.ttsT); orbPhase("listen"); voiceMode = "cmd"; listening = false; startVoice(); }
function convoStop(silent, sayBye) {
  if (!convo.on) return;
  convo.on = false; convo.gen++; clearTimeout(convo.ttsT); listening = false; clearTimeout(listenTimer);
  try { recog && recog.abort && recog.abort(); } catch (e) {}
  if (sayBye) nspeak(L("Theek hai, main so jata hun", "OK, going to sleep")); else if (!silent) stopSpeak();
  orbPhase(""); orbState("idle");
  if (convo.hfWas && hfSupported()) setTimeout(() => { try { Assistant.handsFreeStart(vLang); } catch (e) {} }, sayBye ? 2500 : 400);
}
function convoAfterSpeak() { // called after a reply was spoken (or shown)
  if (!convo.on) return; convo.fails = 0; orbPhase("speak");
  const g = convo.gen; clearTimeout(convo.ttsT);
  convo.ttsT = setTimeout(() => { if (convo.on && g === convo.gen) convoListen(); }, Math.min(20000, 1800 + (lastSpokenLen || 20) * 85)); // failsafe if TTS-done never arrives
}
function convoAfterFail(msg) {
  convo.fails++;
  if (convo.fails >= 3) { $("convoOut").innerHTML = '<div class="note">😴 No speech for a while — voice mode stopped. Tap the orb to talk again.</div>'; convoStop(true); return; }
  $("convoOut").innerHTML = '<div class="note">… ' + esc(msg) + "</div>";
  setTimeout(convoListen, 400);
}
let lastSpokenLen = 0;
const _nspeak = nspeak;
nspeak = function (t) { // in voice mode use the TTS channel that reports "done" so we can listen again
  lastSpokenLen = String(t || "").length;
  if (convo.on) {
    orbPhase("speak");
    if (N.fn("speakChat")) { try { Assistant.speakChat(t); return true; } catch (e) {} }
    try { if ("speechSynthesis" in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.onend = () => onTtsDone(); speechSynthesis.speak(u); return true; } } catch (e) {}
  }
  return _nspeak(t);
};
function onTtsDone() {
  try { hfTtsNudge(); } catch (e) {}
  if (convo.on) { clearTimeout(convo.ttsT); setTimeout(convoListen, 350); return; }
  if (autoListen && curTab === "s-ai") { voiceMode = "aichat"; setTimeout(() => { try { startVoice(); } catch (e) {} }, 500); }
}
$("orb").onclick = () => {
  if (!convo.on) { convoStart(); return; }
  if (convo.phase === "speak") { stopSpeak(); convoListen(); return; } // interrupt
  convoStop(false);
};
async function convoAsk(text) {
  const g = convo.gen; orbPhase("think");
  $("convoOut").innerHTML = '<div class="note">🗣️ ' + esc(text) + '</div><div class="note"><span class="spin"></span> Thinking…</div>';
  const r = await aiAsk(text, null);
  if (!convo.on || g !== convo.gen) return;
  $("convoOut").innerHTML = '<div class="note">🗣️ ' + esc(text) + '</div><div style="margin-top:6px;line-height:1.6">' + esc(r.text) + "</div>";
  renderChat();
  nspeak(r.speak || r.text); convoAfterSpeak();
}
function onVoiceLaunch() { if (N.call("takeLaunchVoice") !== false) setTimeout(convoStart, 300); }
function onPendingVoice() { const p = N.call("takePendingVoice"); if (p) { try { const a = JSON.parse(p); go("s-home"); onHandsFreeBegin(); runVoiceAlts(a); } catch (e) {} } }

/* ================= HANDS-FREE (wake word "Jilan" / "Hey Jilan") ================= */
let hfOn = false, hfStateStr = "off", hfCmdPending = false, hfRouteAt = 0, hfSpokeUntil = 0, hfFinishTimer = null, hfLastTyping = 0;
function hfSupported() { return N.fn("handsFreeStart"); }
function hfMarkSpoke(t) { hfSpokeUntil = Math.max(hfSpokeUntil, Date.now() + Math.min(12000, 900 + String(t || "").length * 80)); }
function hfTtsNudge() { if (Date.now() < hfSpokeUntil) hfSpokeUntil = Date.now(); hfArmFinish(); }
function onNspeakDone() { hfTtsNudge(); }
function onHandsFreeBegin() { hfCmdPending = true; hfRouteAt = Date.now(); hfSpokeUntil = 0; hfLastTyping = 0; clearTimeout(hfFinishTimer); }
function hfArmFinish() { if (!hfCmdPending) return; clearTimeout(hfFinishTimer); hfFinishTimer = setTimeout(hfFinishCheck, 350); }
function hfFinishCheck() {
  if (!hfCmdPending) return; const now = Date.now();
  if (document.querySelector("#chat .typing")) { hfLastTyping = now; hfFinishTimer = setTimeout(hfFinishCheck, 450); return; }
  if (hfLastTyping && now - hfLastTyping < 700) { hfFinishTimer = setTimeout(hfFinishCheck, 300); return; }
  if (now < hfSpokeUntil) { hfFinishTimer = setTimeout(hfFinishCheck, Math.min(500, Math.max(60, hfSpokeUntil - now + 50))); return; }
  if (now - hfRouteAt < 800) { hfFinishTimer = setTimeout(hfFinishCheck, 250); return; }
  hfCmdPending = false; N.call("handsFreeResume");
}
function onHandsFreeWake() { orbState("listen"); $("micState").textContent = "Awake — speak!"; _nspeak(L("Ji, boliye?", "Yes?")); }
function onHandsFreeState(s) { hfStateStr = s || "off"; hfOn = !!(s && s !== "off"); Sraw("ja_handsfree", hfOn ? "1" : "0"); if (!hfOn) { hfCmdPending = false; clearTimeout(hfFinishTimer); if (!convo.on) orbState("idle"); } updHfUI(); }
function updHfUI() {
  const b = $("hfToggle"), st = $("hfStatus"); const bgRow = $("hfBgRow");
  if (!hasBridge()) { b.style.display = "none"; st.textContent = "Hands-free works in the Android app."; if (bgRow) bgRow.classList.add("hidden"); return; }
  if (!hfSupported()) { b.style.display = "none"; st.innerHTML = 'Update the app to use hands-free. <a style="color:var(--gold)" href="' + APK_URL + '">Update</a>'; return; }
  b.style.display = ""; b.textContent = hfOn ? "⏹ Turn hands-free OFF" : "▶ Turn hands-free ON"; b.className = "btn full" + (hfOn ? " gold" : "");
  st.textContent = !hfOn ? "Off" : hfStateStr === "command" ? "Awake — say your command" : "Listening for “Jilan”…";
  if (bgRow) { bgRow.classList.toggle("hidden", !N.fn("setBgListen")); const c = $("hfBg"); if (c && N.fn("getBgListen")) c.checked = !!Assistant.getBgListen(); }
}
function initHandsFree() {
  updHfUI(); if (!hfSupported()) return;
  try { const st = Assistant.handsFreeState(); if (st && st !== "off") { onHandsFreeState(st); return; } } catch (e) {}
  if (localStorage.getItem("ja_handsfree") === "1") try { Assistant.handsFreeStart(vLang); } catch (e) {}
}
$("hfToggle").onclick = async () => {
  if (!hfSupported()) { updHfUI(); return; }
  if (permCache && permCache.mic === false) { askMic(); return; }
  try { if (hfOn) { Assistant.handsFreeStop(); toast("Hands-free OFF", "ok"); } else { Assistant.handsFreeStart(vLang); $("hfStatus").textContent = "Starting…"; toast("Hands-free ON — say “Jilan”", "ok"); } } catch (e) { toast("Could not start hands-free", "err"); }
};
function hfExitNow() {
  hfCmdPending = false; clearTimeout(hfFinishTimer); _nspeak(L("Theek hai, main so jata hun", "OK, going to sleep"));
  hfOn = false; hfStateStr = "off"; Sraw("ja_handsfree", "0"); updHfUI();
  setTimeout(() => N.call("handsFreeStop"), 2000);
}

/* ================= QUICK GEMINI KEY SETUP (short card, only when key missing; never blocks) ================= */
const KEY_RE = /AIza[0-9A-Za-z_\-]{35}/;
let keyOffer = null, keyDismissed = false;
function keyCardHTML(where) {
  if (keyOffer) return '<h3>🔑 Key mil gayi — lagayein?</h3><div class="note" style="margin-bottom:8px">A Gemini key was found in your clipboard: <b>' + esc(keyOffer.slice(0, 8)) + "…" + esc(keyOffer.slice(-4)) + '</b></div><div class="row"><button class="btn gold" data-k="use" style="flex:1">✓ Use this key</button><button class="btn ghost sm" data-k="no">Not now</button></div>';
  return '<h3>🔑 Turn on AI chat <span class="rt">' + (where === "home" ? '<button class="iconbtn" data-k="hide" aria-label="Hide">✕</button>' : "optional") + '</span></h3><div class="note" style="margin-bottom:10px">1) Tap <b>Get free key</b> → Create API key → Copy. 2) Come back — Jilan finds it automatically.</div>' +
    '<div class="row"><button class="btn gold" data-k="get" style="flex:1">Get free key ↗</button><button class="btn ghost" data-k="paste">📋 Paste</button></div>' +
    '<div class="row" style="margin-top:8px"><input data-k="inp" placeholder="…or paste key here (AIza…)" autocomplete="off" spellcheck="false"><button class="btn sm" data-k="save">Save</button></div>' +
    '<div class="note" style="margin-top:6px">Free. Stays on this phone, sent only to Google. Everything else works without it.</div>';
}
function renderKeyCards() {
  const has = !!localStorage.getItem(LS_KEY);
  [["aiSetup", "ai"], ["keyCardHome", "home"]].forEach(([id, where]) => {
    const el = $(id); if (!el) return;
    const show = !has && (where === "ai" || keyOffer || !keyDismissed);
    el.classList.toggle("hidden", !show); if (!show) { el.innerHTML = ""; return; }
    el.className = "card" + (keyOffer ? " alert" : ""); el.innerHTML = keyCardHTML(where);
    el.querySelectorAll("[data-k]").forEach(b => {
      const k = b.dataset.k;
      if (k === "get") b.onclick = () => { if (hasBridge()) N.call("openUrl", "https://aistudio.google.com/apikey"); else window.open("https://aistudio.google.com/apikey", "_blank"); toast("Create a key, tap Copy, then come back", "ok"); };
      if (k === "paste") b.onclick = async () => { const t = await readClip(); const m = (t || "").match(KEY_RE); if (m) verifyAndSaveKey(m[0]); else toast(t ? "Clipboard doesn't contain a Gemini key (starts with AIza)" : "Clipboard is empty — copy the key first", "warn"); };
      if (k === "save") b.onclick = () => { const v = el.querySelector('[data-k="inp"]').value.trim(); const m = v.match(KEY_RE); if (!m) { toast("A Gemini key starts with AIza and has 39 characters", "warn"); return; } verifyAndSaveKey(m[0]); };
      if (k === "use") b.onclick = () => verifyAndSaveKey(keyOffer);
      if (k === "no") b.onclick = () => { keyOffer = null; renderKeyCards(); };
      if (k === "hide") b.onclick = () => { keyDismissed = true; Sraw("ja_keyhide", "1"); renderKeyCards(); toast("Hidden — you can add the key any time in AI chat", "ok"); };
    });
  });
}
async function readClip() {
  if (N.fn("readClipboard")) { try { return Assistant.readClipboard() || ""; } catch (e) { return ""; } }
  try { return await navigator.clipboard.readText(); } catch (e) { return ""; }
}
async function checkClipForKey() {
  if (localStorage.getItem(LS_KEY) || keyOffer) return;
  if (!N.fn("readClipboard")) return; // browsers ask permission for clipboard reads — only on button tap there
  const t = await readClip(); const m = (t || "").match(KEY_RE);
  if (m && m[0] !== localStorage.getItem("ja_keyrej")) { keyOffer = m[0]; renderKeyCards(); toast("Key mil gayi — lagayein?", "ok", { label: "Use", fn: () => verifyAndSaveKey(keyOffer) }); }
}
async function verifyAndSaveKey(k) {
  if (!k) return;
  toast("Checking key…");
  let ok = null;
  try { const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=" + encodeURIComponent(k)); ok = r.ok ? true : (r.status === 400 || r.status === 401 || r.status === 403) ? false : null; } catch (e) { ok = null; }
  if (ok === false) { toast("Google says this key is not valid — copy it again", "err"); Sraw("ja_keyrej", k); keyOffer = null; renderKeyCards(); return; }
  Sraw(LS_KEY, k); keyOffer = null; renderKeyCards(); renderChat(); if ($("keyState")) renderSettings();
  toast(ok ? "AI chat is ON — key saved" : "Key saved (couldn't verify — offline?)", "ok");
  if (ok) nspeak(L("AI chat on ho gayi", "AI chat is on"));
}
function onAppFocus() { checkClipForKey(); }

/* ================= AI CHAT (Gemini, user's own key) ================= */
const LS_KEY = "ja_gkey", LS_CHAT = "ja_chat";
const GEMINI_FALLBACK = "gemini-3.5-flash-lite";
let speakerOn = localStorage.getItem("ja_spk") !== "0", autoListen = localStorage.getItem("ja_auto") === "1";
let aiLang = localStorage.getItem("ja_ailang") || "auto", aiImage = null; // {data, mime}
function updToggles() { $("spkBtn").textContent = speakerOn ? "🔊 Voice: ON" : "🔇 Voice: OFF"; $("autoBtn").textContent = autoListen ? "🔁 Auto-listen: ON" : "🔁 Auto-listen: OFF"; document.querySelectorAll("#aiLangChips .chip").forEach(c => c.classList.toggle("on", c.dataset.l === aiLang)); }
function speakReply(t) { if (!speakerOn || !t) return; orbSpeak(t); hfMarkSpoke(t); if (hasBridge() && N.fn("speakChat")) { try { Assistant.speakChat(t); return; } catch (e) {} } try { if ("speechSynthesis" in window) { const u = new SpeechSynthesisUtterance(t); u.onend = () => onTtsDone(); speechSynthesis.cancel(); speechSynthesis.speak(u); } } catch (e) {} }
$("spkBtn").onclick = () => { speakerOn = !speakerOn; Sraw("ja_spk", speakerOn ? "1" : "0"); updToggles(); if (!speakerOn) stopSpeak(); toast("AI voice " + (speakerOn ? "ON" : "OFF"), "ok"); };
$("autoBtn").onclick = () => { autoListen = !autoListen; Sraw("ja_auto", autoListen ? "1" : "0"); updToggles(); toast("Auto-listen " + (autoListen ? "ON" : "OFF"), "ok"); };
document.querySelectorAll("#aiLangChips .chip").forEach(c => c.onclick = () => { aiLang = c.dataset.l; Sraw("ja_ailang", aiLang); updToggles(); toast("AI replies: " + c.textContent, "ok"); });
$("aiMic").onclick = () => { stopSpeak(); voiceMode = "aichat"; startVoice(); };
function sysPrompt() {
  const lang = aiLang === "ur" ? "Always reply in Urdu script." : aiLang === "ru" ? "Always reply in Roman Urdu (Urdu written in English letters)." : aiLang === "en" ? "Always reply in English." : "Reply in the same language/mix the user uses (Urdu, Roman Urdu or English).";
  return "You are Jilan Assistant, a helpful personal assistant on the user's Android phone, made by Jilan Apps Official. " + lang + " Keep answers short, clear and useful (2-5 sentences unless asked for more). Never invent Quran verses, hadith or references; if unsure, say so. You cannot see the user's screen or other apps.";
}
function getChat() { return J(LS_CHAT, []); }
function saveChat(c) { S(LS_CHAT, c.slice(-40)); }
function renderChat() {
  const c = $("chat"); c.innerHTML = ""; const a = getChat();
  if (!a.length) c.innerHTML = '<div class="empty" style="margin:auto 0"><span class="e">🤖</span>Ask anything — or attach a photo, paste text to summarise/translate, or share text/images to Jilan from other apps.</div>';
  a.forEach(m => { const d = document.createElement("div"); d.className = "msg " + (m.r === "u" ? "u" : "a") + (m.err ? " err" : ""); d.textContent = (m.img ? "🖼️ " : "") + m.t; c.appendChild(d); });
  c.scrollTop = c.scrollHeight;
  $("aiState").textContent = navigator.onLine ? (localStorage.getItem(LS_KEY) ? "" : "no key") : "offline";
}
async function geminiCall(contents, model) {
  const key = localStorage.getItem(LS_KEY);
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ system_instruction: { parts: [{ text: sysPrompt() }] }, contents: contents }) });
  let j = null; try { j = await res.json(); } catch (e) {}
  return { status: res.status, ok: res.ok, j: j };
}
/** ask Gemini with session memory; returns {text, speak, err} and stores both turns in chat */
async function aiAsk(text, img) {
  const key = localStorage.getItem(LS_KEY);
  if (!key) { renderKeyCards(); return { text: L("Pehle AI chat mein apni Gemini key lagayein.", "Please add your Gemini key in AI chat first."), err: true }; }
  if (!navigator.onLine) return { text: L("Internet nahi hai — AI ke liye net chahiye. Commands offline chalti hain.", "No internet — AI needs a connection. Commands still work offline."), err: true };
  const ch = getChat(); ch.push({ r: "u", t: text, img: !!img }); saveChat(ch);
  const hist = getChat().slice(-12).map((m, i, arr) => ({ role: m.r === "u" ? "user" : "model", parts: [{ text: m.t }] }));
  if (img) hist[hist.length - 1].parts.unshift({ inline_data: { mime_type: img.mime || "image/jpeg", data: img.data } });
  let r;
  try {
    r = await geminiCall(hist, GEMINI_MODEL);
    if (r.status === 404 || (r.j && r.j.error && /not found|not supported/i.test(r.j.error.message || ""))) r = await geminiCall(hist, GEMINI_FALLBACK);
  } catch (e) { return pushErr(L("🌐 Internet check karein", "🌐 Check your internet")); }
  const det = r.j && r.j.error && r.j.error.message ? " [" + r.status + "] " + r.j.error.message : (r.ok ? "" : " [" + r.status + "]");
  if (r.status === 400 || r.status === 403) { setTimeout(() => renderKeyCards(), 800); return pushErr("⚠️ " + L("Key ghalat lagti hai.", "The key looks invalid.") + det); }
  if (r.status === 429) return pushErr("⏳ " + L("Limit khatam, thori der baad try karein.", "Rate limit reached, try again later.") + det);
  if (!r.ok) return pushErr("⚠️ " + L("Kuch garbar hui.", "Something went wrong.") + det);
  const c0 = r.j && r.j.candidates && r.j.candidates[0];
  const ans = c0 && c0.content && c0.content.parts ? c0.content.parts.map(p => p.text || "").join("").trim() : "";
  const out = ans || L("Jawab nahi mila.", "No answer.");
  const ch2 = getChat(); ch2.push({ r: "a", t: out }); saveChat(ch2);
  return { text: out, speak: out.replace(/[*#_`>]/g, "").slice(0, 900) };
  function pushErr(m) { const c3 = getChat(); c3.push({ r: "a", t: m, err: true }); saveChat(c3); return { text: m, err: true }; }
}
async function aiSend(fromVoice, override) {
  const inp = $("aiInp"); const txt = (override || inp.value).trim();
  if (!txt && !aiImage) { toast("Type a question first", "warn"); return; }
  if (!localStorage.getItem(LS_KEY)) { toast("Add your Gemini key first", "warn"); renderKeyCards(); return; }
  const img = aiImage; aiImage = null; renderAiImg();
  inp.value = ""; renderChatPending(txt || "What is in this photo?", img);
  const r = await aiAsk(txt || L("Is tasveer mein kya hai? Mukhtasar batayein.", "What is in this photo? Describe briefly."), img);
  renderChat();
  if (fromVoice && !r.err) speakReply(r.speak || r.text);
  hfArmFinish();
}
function renderChatPending(t, img) {
  renderChat(); const c = $("chat"); const e = c.querySelector(".empty"); if (e) e.remove();
  const d = document.createElement("div"); d.className = "msg u"; d.textContent = (img ? "🖼️ " : "") + t; c.appendChild(d);
  const tp = document.createElement("div"); tp.className = "typing"; tp.innerHTML = "<span>.</span><span>.</span><span>.</span>"; c.appendChild(tp); c.scrollTop = c.scrollHeight;
}
$("aiSend").onclick = () => aiSend(false);
$("aiInp").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); aiSend(false); } });
$("aiClear").onclick = async () => { if (!(await dialog("Clear chat history?", "The AI will also forget this conversation.", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Clear", cls: "danger", v: true }]))) return; localStorage.removeItem(LS_CHAT); renderChat(); toast("Chat cleared", "ok"); };
$("keyChg").onclick = async () => { if (localStorage.getItem(LS_KEY) && !(await dialog("Remove saved key?", "You can paste a new one after removing.", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Remove", cls: "danger", v: true }]))) return; localStorage.removeItem(LS_KEY); scheduleBackup(); renderKeyCards(); renderChat(); toast("Key removed", "ok"); };
// photo → multimodal
function fileToImage(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader(); fr.onerror = rej;
    fr.onload = () => { const im = new Image(); im.onload = () => { const max = 1280, sc = Math.min(1, max / Math.max(im.width, im.height)); const cv = document.createElement("canvas"); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); const url = cv.toDataURL("image/jpeg", 0.82); res({ data: url.split(",")[1], mime: "image/jpeg", url: url }); }; im.onerror = rej; im.src = fr.result; };
    fr.readAsDataURL(file);
  });
}
function renderAiImg() { const b = $("aiImgBox"); if (!aiImage) { b.classList.add("hidden"); b.innerHTML = ""; return; } b.classList.remove("hidden"); b.innerHTML = '<img src="' + aiImage.url + '" alt="" style="height:64px;border-radius:10px;vertical-align:middle"> <span class="note">Photo attached — ask about it</span> <button class="iconbtn del" id="aiImgX" aria-label="Remove photo">✕</button>'; $("aiImgX").onclick = () => { aiImage = null; renderAiImg(); }; }
["aiCam", "aiGal"].forEach(id => $(id).onchange = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; try { aiImage = await fileToImage(f); renderAiImg(); if (!$("aiInp").value) $("aiInp").placeholder = "Ask about this photo…"; toast("Photo attached", "ok"); } catch (er) { toast("Could not read that image", "err"); } });
$("aiCamBtn").onclick = () => { if (hasBridge() && permCache && permCache.camera === false) N.call("requestPerm", "camera"); $("aiCam").click(); };
$("aiGalBtn").onclick = () => $("aiGal").click();
function textTool(kind) {
  const t = $("aiInp").value.trim(); if (!t) { toast("Paste or type the text first", "warn"); $("aiInp").focus(); return; }
  const p = kind === "sum" ? "Summarize this in 3-5 short bullet points:\n\n" : kind === "ur" ? "Translate to Urdu (Urdu script). Only the translation:\n\n" : kind === "ru" ? "Translate to Roman Urdu. Only the translation:\n\n" : kind === "en" ? "Translate to English. Only the translation:\n\n" : "Write a short polite reply to this message, in the same language:\n\n";
  aiSend(false, p + t);
}
document.querySelectorAll("[data-tt]").forEach(b => b.onclick = () => textTool(b.dataset.tt));
function onShared() {
  const raw = N.call("takeShared"); if (!raw) return; let o; try { o = JSON.parse(raw); } catch (e) { return; }
  go("s-ai");
  if (o.text) $("aiInp").value = o.text;
  if (o.image) { aiImage = { data: o.image.split(",")[1], mime: "image/jpeg", url: o.image }; renderAiImg(); }
  toast(o.image ? "Photo received — ask a question" : "Text received — tap Summarize, Translate or Reply", "ok");
}

/* ================= NOTES ================= */
function getNotes() { return J("ja_notes", []).filter(x => x && x.id); }
function addNote(t) { t = (t || "").trim(); if (!t) return false; const a = getNotes(); a.unshift({ id: uid(), t: t.slice(0, 2000), ts: Date.now() }); if (!S("ja_notes", a)) return false; renderNotes(); return true; }
function renderNotes() {
  const a = getNotes(), q = ($("noteSearch").value || "").toLowerCase().trim(); const el = $("noteList"); el.innerHTML = "";
  $("noteSearch").classList.toggle("hidden", a.length < 4);
  const list = q ? a.filter(n => n.t.toLowerCase().includes(q)) : a;
  if (!list.length) { el.innerHTML = '<div class="empty"><span class="e">📝</span>' + (a.length ? "No notes match your search." : 'No notes yet. Write one above or say <b>"note likho kal bank jana hai"</b>.') + "</div>"; return; }
  list.forEach(n => {
    const d = document.createElement("div"); d.className = "item"; d.style.alignItems = "flex-start";
    d.innerHTML = '<span class="ic">📝</span><div class="t"><span style="white-space:pre-wrap">' + esc(n.t) + "</span><small>" + esc(fmtWhen(n.ts)) + '</small></div><button class="iconbtn" data-a="copy" aria-label="Copy">⧉</button><button class="iconbtn del" data-a="del" aria-label="Delete">🗑</button>';
    d.querySelector('[data-a="copy"]').onclick = () => { try { navigator.clipboard.writeText(n.t).then(() => toast("Copied", "ok"), () => toast("Copy not allowed here", "warn")); } catch (e) { toast("Copy not allowed here", "warn"); } };
    d.querySelector('[data-a="del"]').onclick = async () => { if (!(await confirmDel("this note"))) return; S("ja_notes", getNotes().filter(z => z.id !== n.id)); renderNotes(); toast("Note deleted", "ok"); };
    el.appendChild(d);
  });
}
$("noteAdd").onclick = () => { const v = $("noteInp").value; if (!v.trim()) { toast("Write something first", "warn"); return; } if (addNote(v)) { $("noteInp").value = ""; toast("Note saved", "ok"); } };
$("noteSearch").oninput = renderNotes;

/* =====================================================================
   MORE / TOOLS
   ===================================================================== */
const TOOLS = [["tasbeeh", "📿", "Tasbeeh"], ["qibla", "🕋", "Qibla"], ["expense", "💸", "Kharcha"], ["udhaar", "📒", "Udhaar"], ["dua", "🤲", "Dua & Hadees"], ["qalarm", "⏰", "Quran alarm"], ["bdays", "🎂", "Birthdays"], ["meds", "💊", "Medicine"], ["wa", "💬", "Voice → WhatsApp"], ["backup", "💾", "Backup"], ["guide", "📖", "Guide"], ["settings", "⚙️", "Settings"]];
let curTool = "";
function buildTools() {
  const g = $("toolGrid"); g.innerHTML = "";
  TOOLS.forEach(t => { const b = document.createElement("button"); b.innerHTML = '<span class="e">' + t[1] + "</span>" + t[2]; b.onclick = () => { if (t[0] === "settings") go("s-settings"); else if (t[0] === "guide") go("s-voice:guide"); else openTool(t[0]); }; g.appendChild(b); });
}
function openTool(id) {
  curTool = id || "";
  document.querySelectorAll(".tool").forEach(x => x.classList.toggle("hidden", x.id !== "tool-" + id));
  $("toolHome").classList.toggle("hidden", !!id); $("toolBack").classList.toggle("hidden", !id);
  const t = TOOLS.find(x => x[0] === id); $("toolTitle").textContent = t ? t[1] + " " + t[2] : "🧰 Tools";
  if (id !== "qibla") qiblaStop();
  const R2 = { tasbeeh: renderTsb, qibla: renderQibla, expense: renderExp, udhaar: renderUd, dua: renderDua, qalarm: renderQA, bdays: renderBd, meds: renderMeds, wa: () => {}, backup: renderBackup };
  if (R2[id]) R2[id]();
  window.scrollTo(0, 0);
}
$("toolBack").onclick = () => openTool("");

/* ---------- system reminders generated by tools (synced with user reminders to native alarms) ---------- */
function hm2ms(hm, base) { const [h, m] = String(hm || "09:00").split(":").map(Number); const d = base ? new Date(base) : new Date(); d.setHours(h || 0, m || 0, 0, 0); return d.getTime(); }
function sysRems() {
  const out = [], now = Date.now();
  // morning dua notification
  const dc = J("ja_duacfg", { on: false, time: "07:00" });
  if (dc.on) out.push({ id: "sys-dua", t: "Today's dua & hadith — tap to read", title: "🤲 Daily dua", when: nextRepJS("daily", hm2ms(dc.time), now), rep: "daily" });
  // quran alarms
  J("ja_qalarms", []).forEach(a => { if (!a.on) return; let w = hm2ms(a.time); if (a.rep === "daily") w = nextRepJS("daily", w, now); else if (w <= now) w += 864e5; const v = QURAN[dayIdx(QURAN.length)]; out.push({ id: "qa-" + a.id, t: (a.label ? a.label + " — " : "") + v.u + " (" + v.r + ")", title: "⏰ Wake up — Quran alarm", when: w, rep: a.rep === "daily" ? "daily" : "" }); });
  // birthdays / anniversaries (yearly)
  J("ja_bdays", []).forEach(b => { const [mm, dd] = b.md.split("-").map(Number); const d = new Date(); d.setMonth(mm - 1, dd); const w = nextRepJS("yearly", hm2ms(b.time || "09:00", d.getTime()), now - 864e5 + 1); out.push({ id: "bd-" + b.id, t: (b.type === "anniversary" ? "Today is " + b.name + "'s anniversary" : "Today is " + b.name + "'s birthday") + (b.year ? " (" + (new Date(w).getFullYear() - b.year) + ")" : ""), title: b.type === "anniversary" ? "💍 Anniversary" : "🎂 Birthday", when: w <= now ? nextRepJS("yearly", w, now) : w, rep: "yearly" }); });
  // medicine doses (daily)
  J("ja_meds", []).forEach(m => { if (m.paused) return; (m.times || []).forEach((tm, i) => out.push({ id: "md-" + m.id + "-" + i, t: "Take " + m.name + (m.dose ? " (" + m.dose + ")" : "") + (m.stock != null && m.stock !== "" ? " — " + m.stock + " left" : ""), title: "💊 Medicine time", when: nextRepJS("daily", hm2ms(tm), now), rep: "daily" })); });
  // udhaar due dates (once, 10:00 on the due date)
  J("ja_udhaar", []).forEach(u => { if (u.settled || !u.due) return; const w = new Date(u.due + "T10:00:00").getTime(); if (w > now) out.push({ id: "ud-" + u.id, t: (u.dir === "given" ? u.person + " owes you Rs " : "You owe " + u.person + " Rs ") + u.amt.toLocaleString() + " — due today", title: "📒 Udhaar due", when: w, rep: "" }); });
  return out;
}
const _syncNativeRems = syncNativeRems;
syncNativeRems = function () {
  if (!N.fn("syncReminders")) return;
  const user = getRems().filter(r => !r.done && (isRep(r.rep) || !r.fired)).map(r => ({ id: r.id, t: r.t, when: r.when, rep: r.rep, done: false }));
  lastSync = N.json("syncReminders", JSON.stringify(user.concat(sysRems())), snoozeMin());
  renderAlarmStatus();
};
function sysEvent(e) { // native events for tool reminders
  if (e.id.startsWith("md-") && (e.act === "done" || e.act === "done-today")) { const mid = e.id.split("-")[1]; medTaken(mid, true); }
  if ((e.act === "fired" || e.act === "fired-next") && document.visibilityState === "visible" && Date.now() - (e.at || 0) < 60000) { const s = sysRems().find(x => x.id === e.id); if (s) ringInApp("rem", e.id, s.t, s.title); }
}

/* ---------- 1. Tasbeeh ---------- */
function tsb() { return J("ja_tsb", { dhikr: "Subhan Allah", count: 0, target: 33, total: 0, rounds: 0 }); }
function tsbSet(dhikr, target) { const t = tsb(); if (dhikr) t.dhikr = dhikr; if (target) t.target = target; t.count = 0; S("ja_tsb", t); renderTsb(); }
function vib(ms) { if (N.fn("vibrate")) N.call("vibrate", ms); else try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
function renderTsb() {
  const t = tsb(); $("tsbDhikr").textContent = t.dhikr; $("tsbCount").textContent = t.count; $("tsbTarget").textContent = t.target ? "/ " + t.target : "∞";
  $("tsbStats").textContent = "Today's total: " + t.total + " · Rounds completed: " + t.rounds;
  const pct = t.target ? Math.min(100, t.count / t.target * 100) : 0; $("tsbRing").style.background = "conic-gradient(var(--gold) " + pct + "%, #23284d 0)";
  document.querySelectorAll("#tsbPresets .chip").forEach(c => c.classList.toggle("on", c.dataset.d === t.dhikr));
  document.querySelectorAll("#tsbTargets .chip").forEach(c => c.classList.toggle("on", +c.dataset.t === t.target));
}
$("tsbTap").onclick = () => {
  const t = tsb(); if (t.day !== todayISO()) { t.day = todayISO(); t.total = 0; t.rounds = 0; }
  t.count++; t.total++;
  if (t.target && t.count >= t.target) { t.rounds++; vib(600); toast(t.dhikr + " × " + t.target + " — complete! MashaAllah", "ok"); nspeak(L("Mukammal, " + t.target + " martaba", "Done, " + t.target + " times")); t.count = 0; }
  else vib(25);
  S("ja_tsb", t); renderTsb();
};
document.querySelectorAll("#tsbPresets .chip").forEach(c => c.onclick = () => { tsbSet(c.dataset.d, 0); toast(c.dataset.d, "ok"); });
document.querySelectorAll("#tsbTargets .chip").forEach(c => c.onclick = () => { const t = tsb(); t.target = +c.dataset.t; S("ja_tsb", t); renderTsb(); });
$("tsbReset").onclick = async () => { if (!(await dialog("Reset counter?", "", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Reset", cls: "danger", v: true }]))) return; const t = tsb(); t.count = 0; S("ja_tsb", t); renderTsb(); toast("Counter reset", "ok"); };

/* ---------- 2. Qibla ---------- */
function qiblaDeg(lat, lng) { const g = geoNow(); lat = (lat != null ? lat : g.lat) * Math.PI / 180; lng = (lng != null ? lng : g.lng) * Math.PI / 180; const kl = 21.4225 * Math.PI / 180, kg = 39.8262 * Math.PI / 180; const y = Math.sin(kg - lng), x = Math.cos(lat) * Math.tan(kl) - Math.sin(lat) * Math.cos(kg - lng); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; }
function kmToKaaba() { const g = geoNow(), R = 6371, toR = d => d * Math.PI / 180; const dLat = toR(21.4225 - g.lat), dLng = toR(39.8262 - g.lng); const a = Math.sin(dLat / 2) ** 2 + Math.cos(toR(g.lat)) * Math.cos(toR(21.4225)) * Math.sin(dLng / 2) ** 2; return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))); }
let qiblaOn = false, webCompassH = null, lastHead = null;
function renderQibla() {
  const q = qiblaDeg(), g = geoNow();
  $("qbDeg").textContent = Math.round(q) + "° from North"; $("qbLoc").textContent = "📍 " + (g.name || g.q) + " · " + kmToKaaba().toLocaleString() + " km to the Kaaba";
  $("qbNeedle").style.transform = "rotate(" + q + "deg)"; $("qbDial").style.transform = "rotate(0deg)";
  qiblaStart();
}
function onCompass(deg, acc) {
  lastHead = deg; const q = qiblaDeg();
  $("qbDial").style.transform = "rotate(" + (-deg) + "deg)";
  const diff = ((q - deg + 540) % 360) - 180;
  $("qbHint").innerHTML = Math.abs(diff) < 5 ? '<b style="color:var(--grn)">✓ You are facing the Qibla</b>' : "Turn " + (diff > 0 ? "right ↻ " : "left ↺ ") + Math.abs(Math.round(diff)) + "°";
  if (Math.abs(diff) < 5 && !$("qbHint").dataset.v) { vib(80); $("qbHint").dataset.v = "1"; } else if (Math.abs(diff) >= 8) $("qbHint").dataset.v = "";
  $("qbAcc").textContent = acc <= 1 ? "Compass accuracy is LOW — move the phone in a figure-8 a few times, away from metal and magnets." : "Hold the phone flat. Keep away from metal, magnets and phone covers with magnets.";
}
function qiblaStart() {
  if (qiblaOn) return; qiblaOn = true;
  if (N.fn("compassStart")) { if (!Assistant.compassStart()) { qiblaOn = false; $("qbHint").textContent = "This phone has no compass sensor. Use the angle above: " + Math.round(qiblaDeg()) + "° clockwise from North (e.g. using the sun or a fixed landmark)."; } else $("qbHint").textContent = "Reading compass…"; return; }
  const h = e => { let d = null; if (e.webkitCompassHeading != null) d = e.webkitCompassHeading; else if (e.absolute && e.alpha != null) d = 360 - e.alpha; if (d != null) onCompass(d, 2); };
  webCompassH = h;
  if ("ondeviceorientationabsolute" in window) window.addEventListener("deviceorientationabsolute", h); else window.addEventListener("deviceorientation", h);
  $("qbHint").textContent = "Compass needs the Android app or a phone browser with motion sensors. Angle: " + Math.round(qiblaDeg()) + "° from North.";
}
function qiblaStop() { if (!qiblaOn) return; qiblaOn = false; N.call("compassStop"); if (webCompassH) { window.removeEventListener("deviceorientationabsolute", webCompassH); window.removeEventListener("deviceorientation", webCompassH); webCompassH = null; } }
$("qbGps").onclick = () => {
  if (!hasBridge()) { toast("GPS works in the Android app", "warn"); return; }
  const r = N.json("lastLocation");
  if (r && r.lat) { S("ja_geo", { q: cityName() || "GPS", name: "GPS location", lat: r.lat, lng: r.lng, src: "manual", ts: Date.now() }); renderQibla(); renderNamaz(); syncNativePrayers(); toast("Using GPS location", "ok"); return; }
  N.call("requestPerm", "location"); permWaitKind = "location"; toast("Allow location, then tap again (turn on Location in quick settings)", "warn");
};
function onLocation(lat, lng) { S("ja_geo", { q: cityName() || "GPS", name: "GPS location", lat: lat, lng: lng, src: "manual", ts: Date.now() }); if (curTool === "qibla") renderQibla(); syncNativePrayers(); toast("GPS location found", "ok"); }

/* ---------- 3. Expenses (kharcha) ---------- */
const EXP_CATS = { sabzi: "Groceries", grocery: "Groceries", groceries: "Groceries", ration: "Groceries", doodh: "Groceries", milk: "Groceries", atta: "Groceries", fruit: "Groceries", petrol: "Fuel", fuel: "Fuel", diesel: "Fuel", bijli: "Bills", bill: "Bills", gas: "Bills", internet: "Bills", mobile: "Bills", load: "Bills", balance: "Bills", dawai: "Health", medicine: "Health", doctor: "Health", kiraya: "Rent/Transport", rent: "Rent/Transport", rickshaw: "Rent/Transport", bus: "Rent/Transport", khana: "Food", food: "Food", chai: "Food", hotel: "Food", school: "Education", fees: "Education", fee: "Education", kapre: "Shopping", kapray: "Shopping", shopping: "Shopping" };
function expCatOf(t) { t = (t || "").toLowerCase(); for (const k in EXP_CATS) if (new RegExp("\\b" + k).test(t)) return EXP_CATS[k]; return "Other"; }
function getExp() { return J("ja_exp", []).filter(x => x && x.id); }
function addExpense(amt, note) { amt = +amt; if (!(amt > 0)) return false; const a = getExp(); a.unshift({ id: uid(), amt: amt, note: (note || "").slice(0, 60), cat: expCatOf(note), ts: Date.now() }); S("ja_exp", a); if (curTool === "expense") renderExp(); return true; }
let expMonth = 0; // 0 = this month, -1 = last month …
function monthRange(off) { const d = new Date(); const s = new Date(d.getFullYear(), d.getMonth() + off, 1), e = new Date(d.getFullYear(), d.getMonth() + off + 1, 1); return [s.getTime(), e.getTime(), s]; }
function monthTotal(off) { const [s, e] = monthRange(off || 0); return getExp().filter(x => x.ts >= s && x.ts < e).reduce((p, x) => p + x.amt, 0); }
function renderExp() {
  const [s, e, d0] = monthRange(expMonth); const list = getExp().filter(x => x.ts >= s && x.ts < e);
  const tot = list.reduce((p, x) => p + x.amt, 0);
  $("expMonth").textContent = d0.toLocaleDateString([], { month: "long", year: "numeric" }); $("expTotal").textContent = "Rs " + tot.toLocaleString();
  const prev = monthTotal(expMonth - 1); $("expCmp").textContent = prev ? (tot >= prev ? "▲ " : "▼ ") + "Rs " + Math.abs(tot - prev).toLocaleString() + " vs previous month" : "";
  const cats = {}; list.forEach(x => cats[x.cat] = (cats[x.cat] || 0) + x.amt);
  $("expCats").innerHTML = Object.keys(cats).sort((a, b) => cats[b] - cats[a]).map(c => '<div class="row" style="margin-bottom:6px"><span style="flex:1">' + esc(c) + '</span><b>Rs ' + cats[c].toLocaleString() + '</b></div><div class="bar" style="margin:0 0 10px"><i style="width:' + Math.round(cats[c] / tot * 100) + '%"></i></div>').join("") || "";
  const el = $("expList"); el.innerHTML = "";
  if (!list.length) { el.innerHTML = '<div class="empty"><span class="e">💸</span>No expenses this month. Type above or say <b>"500 sabzi"</b>.</div>'; return; }
  list.forEach(x => { const r = document.createElement("div"); r.className = "item"; r.innerHTML = '<span class="ic">💸</span><div class="t"><span>Rs ' + x.amt.toLocaleString() + " · " + esc(x.note || x.cat) + '</span><small><span class="tag">' + esc(x.cat) + "</span>" + esc(fmtWhen(x.ts)) + '</small></div><button class="iconbtn del" aria-label="Delete">🗑</button>'; r.querySelector(".del").onclick = async () => { if (!(await confirmDel("this expense"))) return; S("ja_exp", getExp().filter(z => z.id !== x.id)); renderExp(); toast("Expense deleted", "ok"); }; el.appendChild(r); });
}
$("expAdd").onclick = () => { const a = parseFloat($("expAmt").value); if (!(a > 0)) { toast("Enter an amount", "warn"); return; } addExpense(a, $("expNote").value.trim()); $("expAmt").value = ""; $("expNote").value = ""; expMonth = 0; renderExp(); toast("Expense saved · this month Rs " + monthTotal().toLocaleString(), "ok"); };
$("expPrev").onclick = () => { expMonth--; renderExp(); }; $("expNext").onclick = () => { if (expMonth < 0) { expMonth++; renderExp(); } };

/* ---------- 4. Udhaar register ---------- */
function getUd() { return J("ja_udhaar", []).filter(x => x && x.id); }
function addUdhaar(person, amt, dir, due, note) { amt = +amt; if (!person || !(amt > 0)) return false; const a = getUd(); a.unshift({ id: uid(), person: person.replace(/\b\w/g, c => c.toUpperCase()).slice(0, 40), amt: amt, dir: dir === "taken" ? "taken" : "given", due: due || "", note: note || "", settled: false, ts: Date.now() }); S("ja_udhaar", a); syncNativeRems(); if (curTool === "udhaar") renderUd(); return true; }
function renderUd() {
  const a = getUd(), open = a.filter(x => !x.settled);
  const g = open.filter(x => x.dir === "given").reduce((p, x) => p + x.amt, 0), t = open.filter(x => x.dir === "taken").reduce((p, x) => p + x.amt, 0);
  $("udGiven").textContent = "Rs " + g.toLocaleString(); $("udTaken").textContent = "Rs " + t.toLocaleString();
  const el = $("udList"); el.innerHTML = "";
  if (!a.length) { el.innerHTML = '<div class="empty"><span class="e">📒</span>No entries. Add above or say <b>"Ali ko 2000 udhaar diya"</b>.</div>'; return; }
  a.sort((p, q) => p.settled - q.settled || q.ts - p.ts).forEach(x => {
    const r = document.createElement("div"); r.className = "item" + (x.settled ? " done" : "");
    const od = !x.settled && x.due && x.due < todayISO();
    r.innerHTML = '<span class="ic">' + (x.dir === "given" ? "➡️" : "⬅️") + '</span><div class="t"><span>' + esc(x.person) + " · Rs " + x.amt.toLocaleString() + "</span><small>" + '<span class="tag ' + (x.dir === "given" ? "grn" : "red") + '">' + (x.dir === "given" ? "They owe you" : "You owe") + "</span>" + (x.due ? '<span class="tag ' + (od ? "red" : "") + '">' + (od ? "Overdue " : "Due ") + esc(x.due) + "</span>" : "") + (x.settled ? '<span class="tag">Settled</span>' : "") + esc(x.note || "") + "</small></div>" + (x.settled ? "" : '<button class="iconbtn" data-a="ok" aria-label="Mark settled">✓</button>') + '<button class="iconbtn del" data-a="del" aria-label="Delete">🗑</button>';
    const ok = r.querySelector('[data-a="ok"]'); if (ok) ok.onclick = async () => { if (!(await dialog("Mark as settled?", esc(x.person) + " · Rs " + x.amt.toLocaleString(), [{ label: "Cancel", cls: "ghost", v: false }, { label: "Settled", v: true }]))) return; const a2 = getUd(); const it = a2.find(z => z.id === x.id); if (it) { it.settled = true; it.settledAt = Date.now(); } S("ja_udhaar", a2); syncNativeRems(); renderUd(); toast("Marked settled", "ok"); };
    r.querySelector('[data-a="del"]').onclick = async () => { if (!(await confirmDel("this entry"))) return; S("ja_udhaar", getUd().filter(z => z.id !== x.id)); syncNativeRems(); renderUd(); toast("Entry deleted", "ok"); };
    el.appendChild(r);
  });
}
$("udAdd").onclick = () => { const p = $("udPerson").value.trim(), a = parseFloat($("udAmt").value); if (!p || !(a > 0)) { toast("Enter name and amount", "warn"); return; } const due = $("udDue").value; addUdhaar(p, a, $("udDir").value, due, $("udNote").value.trim()); ["udPerson", "udAmt", "udDue", "udNote"].forEach(i => $(i).value = ""); toast("Saved" + (due ? " · reminder on " + due : ""), "ok"); };

/* ---------- 5. Daily dua + hadees (verified, referenced only) ---------- */
// Every entry carries its source. Quranic duas cite surah:ayah; hadith duas cite book + number.
const DUAS = [
  { a: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", m: "Our Lord, give us good in this world and good in the Hereafter, and save us from the punishment of the Fire.", r: "Quran 2:201" },
  { a: "رَبِّ زِدْنِي عِلْمًا", m: "My Lord, increase me in knowledge.", r: "Quran 20:114" },
  { a: "رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي", m: "My Lord, open my chest for me and make my task easy for me.", r: "Quran 20:25-26" },
  { a: "رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً ۚ إِنَّكَ أَنتَ الْوَهَّابُ", m: "Our Lord, do not let our hearts deviate after You have guided us, and grant us mercy from Yourself. You are the Bestower.", r: "Quran 3:8" },
  { a: "لَّا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ", m: "There is no god but You, glory be to You; indeed I was among the wrongdoers.", r: "Quran 21:87" },
  { a: "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ", m: "Allah is sufficient for us, and He is the best Disposer of affairs.", r: "Quran 3:173" },
  { a: "رَّبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا", m: "My Lord, have mercy on them (my parents) as they raised me when I was small.", r: "Quran 17:24" },
  { a: "رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا", m: "Our Lord, grant us from our spouses and children comfort to our eyes, and make us leaders of the righteous.", r: "Quran 25:74" },
  { a: "اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ", m: "O Allah, by You we enter the morning and by You we enter the evening, by You we live and by You we die, and to You is the resurrection. (Morning dua)", r: "Sunan Abi Dawud 5068; Jami at-Tirmidhi 3391" },
  { a: "بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ", m: "In the name of Allah, I trust in Allah; there is no power and no strength except with Allah. (Leaving home)", r: "Sunan Abi Dawud 5095; Jami at-Tirmidhi 3426" },
  { a: "الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ", m: "All praise is for Allah who gave us life after causing us to die, and to Him is the return. (On waking)", r: "Sahih al-Bukhari 6324" },
  { a: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا", m: "In Your name, O Allah, I die and I live. (Before sleeping)", r: "Sahih al-Bukhari 6324" },
  { a: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ لَكَ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ", m: "Sayyid al-Istighfar — the best way of asking forgiveness.", r: "Sahih al-Bukhari 6306" }
];
function todaysDua() { return DUAS[dayIdx(DUAS.length)]; }
function renderDua() {
  const d = todaysDua(), h = HADITH[dayIdx(HADITH.length)];
  $("duaCard").innerHTML = '<div class="note">Dua of the day</div><div dir="rtl" style="font-size:21px;line-height:2.1;text-align:right;margin:6px 0">' + esc(d.a) + '</div><div class="note" style="color:var(--txt)">' + esc(d.m) + '</div><div class="note">📖 ' + esc(d.r) + '</div><div style="height:1px;background:var(--line);margin:12px 0"></div><div class="note">Hadith of the day</div><div class="note" style="color:var(--txt);margin:4px 0">“' + esc(h[0]) + '”</div><div class="note">— ' + esc(h[1]) + "</div>";
  const c = J("ja_duacfg", { on: false, time: "07:00" }); $("duaOn").checked = !!c.on; $("duaTime").value = c.time || "07:00";
}
function saveDuaCfg() { S("ja_duacfg", { on: $("duaOn").checked, time: $("duaTime").value || "07:00" }); syncNativeRems(); toast($("duaOn").checked ? "Morning notification at " + ($("duaTime").value || "07:00") : "Morning notification off", "ok"); if ($("duaOn").checked && !N.v2()) toast("Notifications need the v2 Android app", "warn"); }
$("duaOn").onchange = saveDuaCfg; $("duaTime").onchange = () => { if ($("duaOn").checked) saveDuaCfg(); };
$("duaSpeak").onclick = () => { const d = todaysDua(), h = HADITH[dayIdx(HADITH.length)]; nspeak(d.m + ". " + h[0]); };
$("duaShare").onclick = () => { const d = todaysDua(); const t = d.a + "\n\n" + d.m + "\n(" + d.r + ")"; if (N.fn("shareText")) N.call("shareText", t, "Share dua"); else if (navigator.share) navigator.share({ text: t }).catch(() => {}); else { try { navigator.clipboard.writeText(t); toast("Copied", "ok"); } catch (e) {} } };

/* ---------- 6. Quran alarm ---------- */
function renderQA() {
  const a = J("ja_qalarms", []), el = $("qaList"); el.innerHTML = "";
  if (!a.length) el.innerHTML = '<div class="empty"><span class="e">⏰</span>No Quran alarms. The alarm rings with your alarm tone and shows an ayat with its translation.</div>';
  a.forEach(x => { const r = document.createElement("div"); r.className = "item"; r.innerHTML = '<span class="ic">⏰</span><div class="t"><span style="font-size:18px;font-weight:800">' + esc(fmtT(hm2ms(x.time))) + "</span><small>" + (x.rep === "daily" ? "Every day" : "Once") + (x.label ? " · " + esc(x.label) : "") + '</small></div><label class="sw"><input type="checkbox" ' + (x.on ? "checked" : "") + '><span></span></label><button class="iconbtn del" aria-label="Delete">🗑</button>';
    r.querySelector("input").onchange = ev => { const b = J("ja_qalarms", []); const it = b.find(z => z.id === x.id); if (it) it.on = ev.target.checked; S("ja_qalarms", b); syncNativeRems(); toast("Alarm " + (ev.target.checked ? "ON" : "OFF"), "ok"); };
    r.querySelector(".del").onclick = async () => { if (!(await confirmDel("this alarm"))) return; S("ja_qalarms", J("ja_qalarms", []).filter(z => z.id !== x.id)); syncNativeRems(); renderQA(); toast("Alarm deleted", "ok"); };
    el.appendChild(r); });
  const v = QURAN[dayIdx(QURAN.length)]; $("qaPreview").innerHTML = '<div dir="rtl" style="font-size:20px;line-height:2;text-align:right">' + esc(v.a) + '</div><div class="note" style="color:var(--txt)">“' + esc(v.u) + '”</div><div class="note">📖 ' + esc(v.r) + "</div>";
}
$("qaAdd").onclick = () => { const t = $("qaTime").value; if (!t) { toast("Pick a time", "warn"); return; } const a = J("ja_qalarms", []); a.push({ id: uid(), time: t, rep: $("qaRep").value, label: $("qaLabel").value.trim(), on: true }); S("ja_qalarms", a); syncNativeRems(); renderQA(); $("qaLabel").value = ""; toast("Quran alarm set for " + fmtT(hm2ms(t)) + (N.v2() ? "" : " (needs v2 app to ring when closed)"), "ok"); };
function showAyatAlarm() { const v = QURAN[dayIdx(QURAN.length)]; return '<div dir="rtl" style="font-size:22px;line-height:2.1;text-align:right;color:var(--txt);margin:8px 0">' + esc(v.a) + '</div><div style="color:var(--txt)">“' + esc(v.u) + '”</div><div class="note">📖 ' + esc(v.r) + "</div>"; }

/* ---------- 7. Birthdays & anniversaries ---------- */
function renderBd() {
  const a = J("ja_bdays", []), el = $("bdList"); el.innerHTML = "";
  if (!a.length) { el.innerHTML = '<div class="empty"><span class="e">🎂</span>No dates saved. You get a reminder every year at 9 AM on the day.</div>'; return; }
  const now = new Date(); const nextOf = b => { const [m, d] = b.md.split("-").map(Number); let x = new Date(now.getFullYear(), m - 1, d); if (x < new Date(now.getFullYear(), now.getMonth(), now.getDate())) x = new Date(now.getFullYear() + 1, m - 1, d); return x; };
  a.slice().sort((p, q) => nextOf(p) - nextOf(q)).forEach(b => { const nx = nextOf(b), days = Math.round((nx - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    const r = document.createElement("div"); r.className = "item"; r.innerHTML = '<span class="ic">' + (b.type === "anniversary" ? "💍" : "🎂") + '</span><div class="t"><span>' + esc(b.name) + "</span><small>" + nx.toLocaleDateString([], { day: "numeric", month: "long" }) + (b.year ? " · turns " + (nx.getFullYear() - b.year) : "") + ' · <span class="tag ' + (days === 0 ? "gold" : "") + '">' + (days === 0 ? "Today!" : "in " + days + " days") + '</span></small></div><button class="iconbtn del" aria-label="Delete">🗑</button>';
    r.querySelector(".del").onclick = async () => { if (!(await confirmDel("this date"))) return; S("ja_bdays", J("ja_bdays", []).filter(z => z.id !== b.id)); syncNativeRems(); renderBd(); toast("Deleted", "ok"); };
    el.appendChild(r); });
}
$("bdAdd").onclick = () => { const n = $("bdName").value.trim(), d = $("bdDate").value; if (!n || !d) { toast("Enter name and date", "warn"); return; } const [y, m, dd] = d.split("-"); const a = J("ja_bdays", []); a.push({ id: uid(), name: n, md: m + "-" + dd, year: $("bdYear").checked ? +y : 0, type: $("bdType").value, time: "09:00" }); S("ja_bdays", a); syncNativeRems(); renderBd(); $("bdName").value = ""; $("bdDate").value = ""; toast("Saved — yearly reminder on " + new Date(d).toLocaleDateString([], { day: "numeric", month: "long" }), "ok"); };

/* ---------- 8. Medicine ---------- */
function getMeds() { return J("ja_meds", []).filter(x => x && x.id); }
function medTaken(id, fromNotif) {
  const a = getMeds(); const m = a.find(z => z.id === id); if (!m) return;
  if (m.stock !== "" && m.stock != null) { m.stock = Math.max(0, (+m.stock) - (+m.per || 1)); }
  m.lastTaken = Date.now(); S("ja_meds", a); syncNativeRems();
  if (m.stock !== "" && m.stock != null && +m.stock <= (+m.low || 5)) { const msg = "Low stock: " + m.name + " — only " + m.stock + " left. Refill soon."; toast(msg, "warn"); if (fromNotif) nnotify("💊 Low medicine stock", msg); }
  if (curTool === "meds") renderMeds();
}
function renderMeds() {
  const a = getMeds(), el = $("medList"); el.innerHTML = "";
  if (!a.length) { el.innerHTML = '<div class="empty"><span class="e">💊</span>No medicines. Add dose times — you get a ringing reminder with Done/Snooze, and the pill count goes down when you tap Done.</div>'; return; }
  a.forEach(m => { const low = m.stock !== "" && m.stock != null && +m.stock <= (+m.low || 5);
    const r = document.createElement("div"); r.className = "card";
    r.innerHTML = '<div class="row"><b style="flex:1">💊 ' + esc(m.name) + (m.dose ? ' <span class="note">' + esc(m.dose) + "</span>" : "") + '</b><button class="iconbtn del" aria-label="Delete">🗑</button></div><div class="note" style="margin:6px 0">⏰ ' + (m.times || []).map(t => fmtT(hm2ms(t))).join(" · ") + "</div>" +
      (m.stock !== "" && m.stock != null ? '<div class="note">Stock: <b style="color:' + (low ? "var(--red)" : "var(--txt)") + '">' + m.stock + "</b> " + (low ? '<span class="tag red">Low — refill</span>' : "") + "</div>" : "") +
      '<div class="row" style="margin-top:8px"><button class="btn sm" data-a="take">✓ Taken now</button><button class="btn ghost sm" data-a="refill">+ Refill</button><button class="btn ghost sm" data-a="pause">' + (m.paused ? "Resume" : "Pause") + "</button></div>";
    r.querySelector('[data-a="take"]').onclick = () => { medTaken(m.id); toast(m.name + " marked taken", "ok"); };
    r.querySelector('[data-a="refill"]').onclick = async () => {
      const v = await dialog("Add pills", "How many pills did you add for " + esc(m.name) + "?", [{ label: "Cancel", cls: "ghost", v: null }, { label: "Add", v: "ok" }], '<input id="dlgNum" type="number" min="1" inputmode="numeric" style="margin-top:10px" placeholder="e.g. 30">');
      const n = parseInt(($("dlgNum") || {}).value, 10); if (v !== "ok" || !(n > 0)) return;
      const b = getMeds(); const it = b.find(z => z.id === m.id); if (!it) return; it.stock = (+it.stock || 0) + n; S("ja_meds", b); syncNativeRems(); renderMeds(); toast("Stock is now " + it.stock, "ok");
    };
    r.querySelector('[data-a="pause"]').onclick = () => { const b = getMeds(); const it = b.find(z => z.id === m.id); it.paused = !it.paused; S("ja_meds", b); syncNativeRems(); renderMeds(); toast(it.paused ? "Reminders paused" : "Reminders resumed", "ok"); };
    r.querySelector(".del").onclick = async () => { if (!(await confirmDel("this medicine"))) return; S("ja_meds", getMeds().filter(z => z.id !== m.id)); syncNativeRems(); renderMeds(); toast("Medicine deleted", "ok"); };
    el.appendChild(r); });
}
$("medAdd").onclick = () => {
  const n = $("medName").value.trim(); if (!n) { toast("Enter medicine name", "warn"); return; }
  const times = $("medTimes").value.split(/[ ,]+/).map(x => x.trim()).filter(x => /^\d{1,2}:\d{2}$/.test(x)).map(x => { const [h, m] = x.split(":"); return pad(+h) + ":" + m; });
  if (!times.length) { toast("Add at least one dose time, e.g. 08:00, 20:00", "warn"); return; }
  const st = $("medStock").value === "" ? "" : Math.max(0, parseInt($("medStock").value, 10) || 0);
  const a = getMeds(); a.push({ id: uid(), name: n, dose: $("medDose").value.trim(), times: times, stock: st, per: Math.max(1, parseInt($("medPer").value, 10) || 1), low: 5 }); S("ja_meds", a);
  syncNativeRems(); renderMeds(); ["medName", "medDose", "medStock"].forEach(i => $(i).value = ""); toast(n + ": " + times.length + " daily reminder" + (times.length > 1 ? "s" : ""), "ok");
};

/* ---------- 9. Voice → WhatsApp ---------- */
$("waMic").onclick = () => { voiceMode = "dictate"; startVoice(); toast("Speak your message…"); };
$("waSend").onclick = () => {
  const t = $("waText").value.trim(); if (!t) { toast("Type or speak the message first", "warn"); return; }
  const num = $("waNum").value.trim();
  if (num) { if (N.fn("waChat")) N.call("waChat", intlNumber(num), t); else window.open("https://wa.me/" + intlNumber(num) + "?text=" + encodeURIComponent(t), "_blank"); }
  else if (N.fn("shareWhatsApp")) N.call("shareWhatsApp", t); else window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank");
  toast("WhatsApp opened — tap Send yourself", "ok");
};
$("waContact").onclick = async () => { const n = $("waNum").value.trim(); if (!n || /^\+?\d/.test(n)) { toast("Type a contact name in the box first", "warn"); return; } const c = await pickContact(n); if (c) { $("waNum").value = c.phone; toast("Using " + c.name, "ok"); } };

/* ---------- 10. Backup & restore ---------- */
const DATA_KEYS = ["ja_tasks", "ja_rems", "ja_goals", "ja_notes", "ja_city", "ja_home", "ja_lang", "ja_vlang", "ja_spk", "ja_auto", "ja_snooze", "ja_nz", "ja_geo", "ja_tsb", "ja_exp", "ja_udhaar", "ja_duacfg", "ja_qalarms", "ja_bdays", "ja_meds", "ja_chat", "ja_ailang", "ja_autoopen"];
function renderBackup() {
  const c = k => (J(k, []) || []).length;
  $("bkInfo").innerHTML = "Tasks " + c("ja_tasks") + " · Reminders " + c("ja_rems") + " · Goals " + c("ja_goals") + " · Notes " + c("ja_notes") + " · Expenses " + c("ja_exp") + " · Udhaar " + c("ja_udhaar") + " · Medicines " + c("ja_meds") + " · Dates " + c("ja_bdays") + "<br>Your Gemini key is NOT included in the file (for safety).";
}
function exportData() {
  const o = { app: "jilan-assistant", v: 2, exported: new Date().toISOString(), data: {} };
  DATA_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v != null) o.data[k] = v; });
  return JSON.stringify(o);
}
$("bkExport").onclick = () => {
  const name = "jilan-assistant-backup-" + todayISO() + ".json", txt = exportData();
  if (N.fn("saveFile")) { const where = N.call("saveFile", name, txt); if (where) { toast("Saved to " + where, "ok"); $("bkStatus").textContent = "Last backup: " + where; Sraw("ja_lastbk", String(Date.now())); } else toast("Could not save the file", "err"); return; }
  try { const b = new Blob([txt], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast("Backup downloaded", "ok"); } catch (e) { toast("Download not supported here", "err"); }
};
$("bkShare").onclick = () => { const t = exportData(); if (N.fn("shareText")) N.call("shareText", t, "Save backup"); else if (navigator.share) navigator.share({ text: t }).catch(() => {}); else toast("Sharing not supported here", "warn"); };
$("bkImport").onchange = async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
  let o; try { o = JSON.parse(await f.text()); } catch (er) { toast("That file is not a valid backup", "err"); return; }
  if (!o || o.app !== "jilan-assistant" || !o.data) { toast("That file is not a Jilan Assistant backup", "err"); return; }
  const n = k => { try { return (JSON.parse(o.data[k] || "[]") || []).length; } catch (e2) { return 0; } };
  const ok = await dialog("Replace data on this phone?", "Backup from " + esc((o.exported || "").slice(0, 10)) + ": " + n("ja_tasks") + " tasks, " + n("ja_rems") + " reminders, " + n("ja_notes") + " notes, " + n("ja_exp") + " expenses.<br><b>Your current data on this phone will be overwritten.</b>", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Restore", cls: "danger", v: true }]);
  if (!ok) return;
  DATA_KEYS.forEach(k => { if (o.data[k] != null) localStorage.setItem(k, o.data[k]); });
  localStorage.setItem("ja__rev", String(Date.now())); scheduleBackup();
  LANG = localStorage.getItem("ja_lang") || LANG; updLangBtn();
  syncNativeRems(); syncNativePrayers(); renderAll(); toast("Data restored", "ok");
};

/* ================= PERMISSIONS (modular status; guided setup only when needed) ================= */
let permCache = null, permWaitKind = null;
function refreshPerms() { permCache = N.json("permStatus"); return permCache; }
const PERMS = [
  { k: "mic", n: "Microphone", d: "Voice commands and voice mode", fix: () => N.call("requestPerm", "mic"), essential: true },
  { k: "notif", n: "Notifications", d: "Reminders, timers, prayer alerts", fix: () => { if (permCache && permCache.notif === false && N.fn("openSettings")) { N.call("requestPerm", "notif"); setTimeout(() => { refreshPerms(); if (permCache && !permCache.notif) N.call("openSettings", "notif"); }, 1500); } }, essential: true },
  { k: "exact", n: "Alarms & reminders", d: "Ring exactly on time", fix: () => N.call("openSettings", "exact"), essential: true },
  { k: "battery", n: "No battery restriction", d: "Stops Infinix/Tecno/Oppo from killing alarms and hands-free", fix: () => batteryGuide() },
  { k: "fullscreen", n: "Full-screen alerts", d: "Show alarms over the lock screen", fix: () => N.call("openSettings", "fullscreen") },
  { k: "contacts", n: "Contacts", d: "Call / WhatsApp people by name", fix: () => N.call("requestPerm", "contacts") },
  { k: "phone", n: "Phone calls", d: "Start calls by voice", fix: () => N.call("requestPerm", "phone") },
  { k: "camera", n: "Camera", d: "Flashlight and photos for AI", fix: () => N.call("requestPerm", "camera") },
  { k: "a11y", n: "Call End Service", d: "Only for “call band karo”", fix: () => N.call("openSettings", "a11y") },
  { k: "speech", n: "Speech service", d: "Google speech recognition on this phone", fix: () => N.call("openUrl", "https://play.google.com/store/apps/details?id=com.google.android.googlequicksearchbox"), noFix: true }
];
function fixPerm(k) { const p = PERMS.find(x => x.k === k); if (p) { permWaitKind = k; p.fix(); } }
function onPermResult(kind, granted) {
  refreshPerms();
  if (wzActive) { wzNext(); return; }
  if (kind === "mic" && granted && pendingConvo) { pendingConvo = false; setTimeout(convoStart, 300); }
  toast((PERMS.find(p => p.k === kind) || { n: kind }).n + (granted ? " allowed" : " not allowed"), granted ? "ok" : "warn");
  renderSettings(); renderPermAlert(); renderAlarmStatus();
}
let pendingConvo = false;
async function askMic() {
  const ok = await dialog("Microphone needed", "Voice mode needs the microphone. Your voice is processed by your phone's speech service.", [{ label: "Not now", cls: "ghost", v: false }, { label: "Allow", v: true }]);
  if (ok) { pendingConvo = true; N.call("requestPerm", "mic"); }
}
function batteryGuide() {
  N.call("openSettings", "battery");
  dialog("Keep Jilan running", "If alarms are late or hands-free stops:<br>1. Allow <b>Ignore battery optimisation</b> on the screen that opens.<br>2. <b>Infinix / Tecno (XOS/HiOS):</b> Phone Master → App management / Auto-start → turn ON Jilan Assistant. Settings → Battery → App launch / Power saving → Jilan → <b>Manual</b>: Auto-launch ON, Run in background ON.<br>3. <b>Oppo / Realme:</b> Settings → Battery → Jilan → Allow background activity.<br>4. Lock the app in Recent apps (pull down / lock icon).", [{ label: "OK", v: true }]);
}
function renderPermAlert() {
  const el = $("permAlert"); if (!el) return;
  if (!N.v2()) { el.classList.add("hidden"); return; }
  const p = permCache || refreshPerms() || {};
  const miss = PERMS.filter(x => x.essential && p[x.k] === false);
  if (!miss.length) { el.classList.add("hidden"); return; }
  el.className = "alert"; el.innerHTML = '<b>Finish setup</b><div class="note" style="color:var(--txt);margin:4px 0 8px">' + miss.map(m => m.n).join(", ") + " " + (miss.length > 1 ? "are" : "is") + ' not allowed yet — reminders or voice may not work.</div><button class="btn sm gold" id="permFixBtn">Fix now</button>';
  $("permFixBtn").onclick = () => showWizard(true);
}
function renderPermList() {
  const el = $("permList"); if (!el) return;
  if (!hasBridge()) { el.innerHTML = '<div class="note">Permissions are managed in the Android app.</div>'; return; }
  if (!N.v2()) { el.innerHTML = '<div class="note">Update to app v2.0 to see permission status. <a style="color:var(--gold)" href="' + APK_URL + '">Update</a></div>'; return; }
  const p = refreshPerms() || {};
  el.innerHTML = PERMS.map(x => { const v = p[x.k]; return '<div class="perm"><div class="n"><b>' + x.n + "</b><small>" + x.d + '</small></div><span class="st ' + (v === true ? "ok" : v === false ? "no" : "na") + '">' + (v === true ? "On" : v === false ? "Off" : "—") + "</span>" + (v === false && !x.noFix ? '<button class="btn sm" data-fix="' + x.k + '">Fix</button>' : "") + "</div>"; }).join("");
  el.querySelectorAll("[data-fix]").forEach(b => b.onclick = () => fixPerm(b.dataset.fix));
}
$("permRefresh").onclick = () => { renderPermList(); toast("Permission status updated", "ok"); };

/* setup wizard: only shows steps that are actually missing */
let wzSteps = [], wzIx = 0, wzActive = false;
const WZ_INFO = { mic: ["🎙️", "Microphone", "For voice commands and voice mode."], notif: ["🔔", "Notifications", "So reminders, timers and prayer times can alert you."], exact: ["⏰", "Alarms & reminders", "So reminders ring exactly on time, even when the phone sleeps."], contacts: ["👥", "Contacts", "To call or WhatsApp people by name."], phone: ["📞", "Phone", "To place calls when you ask."], battery: ["🔋", "Battery", "So Infinix/Tecno don't stop alarms. Choose “Allow”."], a11y: ["♿", "Call End Service (optional)", "Only needed for “call band karo”. Settings will open — turn on Jilan Assistant."] };
function showWizard(onlyMissing) {
  const p = refreshPerms();
  const order = ["mic", "notif", "exact", "contacts", "phone", "battery", "a11y"];
  wzSteps = p ? order.filter(k => p[k] === false && (onlyMissing ? ["mic", "notif", "exact", "battery"].includes(k) : true)) : ["mic", "contacts", "phone", "notif", "a11y"];
  if (!hasBridge() || !wzSteps.length) { Sraw("ja_setup_done", "1"); if (onlyMissing) toast("Everything needed is already allowed", "ok"); return; }
  wzIx = 0; wzActive = true; renderWz(); $("wizard").classList.remove("hidden");
}
function renderWz() { const k = wzSteps[wzIx], w = WZ_INFO[k]; $("wzProg").textContent = (wzIx + 1) + " / " + wzSteps.length; $("wzIcon").textContent = w[0]; $("wzTitle").textContent = w[1]; $("wzDesc").textContent = w[2]; $("wzAllow").textContent = ["exact", "battery", "a11y"].includes(k) ? "Open settings" : "Allow"; }
function wzNext() { wzIx++; if (wzIx >= wzSteps.length) { wzActive = false; Sraw("ja_setup_done", "1"); $("wizard").classList.add("hidden"); refreshPerms(); renderPermAlert(); renderAlarmStatus(); toast("Setup complete", "ok"); } else renderWz(); }
$("wzAllow").onclick = () => { const k = wzSteps[wzIx]; if (["exact", "battery", "a11y"].includes(k)) { if (k === "battery") N.call("openSettings", "battery"); else fixPerm(k); setTimeout(wzNext, 600); return; } if (k === "notif" && N.fn("requestPerm")) { N.call("requestPerm", "notif"); return; } N.call("requestPerm", k); };
$("wzSkip").onclick = wzNext;

/* ================= SETTINGS ================= */
function renderSettings() {
  if (document.activeElement !== $("cityInp")) $("cityInp").value = cityName();
  if (document.activeElement !== $("homeInp")) $("homeInp").value = localStorage.getItem("ja_home") || "";
  $("snoozeSel").value = String(snoozeMin()); $("replySel").value = LANG;
  $("autoOpen").checked = localStorage.getItem("ja_autoopen") !== "0";
  const on = !!N.call("isCallEndReady"); $("a11yState").textContent = !hasBridge() ? "Android app only." : on ? "✅ ON — “call band karo” will work." : "❌ OFF";
  $("keyState").textContent = localStorage.getItem(LS_KEY) ? "✅ A Gemini key is saved on this phone." : "No key saved — AI chat is off. Commands, reminders and namaz still work.";
  const lb = +(localStorage.getItem("ja_lastbk") || 0);
  $("dataState").innerHTML = "Saved on this phone" + (N.fn("backupPut") ? " (with an automatic in-app copy)" : "") + ". Tasks " + getTasks().length + " · Reminders " + getRems().length + " · Notes " + getNotes().length + ".<br>" + (lb ? "Last file backup: " + fmtWhen(lb) : "No file backup yet — use More → Backup.");
  const nv = N.v2() ? N.json("nativeInfo") : null;
  $("verLine").textContent = "Jilan Assistant · web " + APPV + (hasBridge() ? " · app " + (nv ? nv.vn : "1.x (please update)") : " · browser");
  renderPermList();
}
$("setSave").onclick = async () => {
  const c = $("cityInp").value.trim(), changed = c && c.toLowerCase() !== cityName().toLowerCase();
  Sraw("ja_home", $("homeInp").value.trim()); Sraw("ja_snooze", $("snoozeSel").value); Sraw("ja_autoopen", $("autoOpen").checked ? "1" : "0");
  if ($("replySel").value !== LANG) { LANG = $("replySel").value; Sraw("ja_lang", LANG); updLangBtn(); }
  syncNativeRems();
  if (changed) await setCity(c, true); else toast("Settings saved", "ok");
  renderSettings();
};
$("a11yBtn").onclick = () => { N.call("openAccessibilitySettings"); setTimeout(renderSettings, 2500); };
$("keyManage").onclick = () => { go("s-ai"); renderKeyCards(); };
$("wzRedo").onclick = () => showWizard(false);
$("wipeAll").onclick = async () => {
  const ok = await dialog("Erase ALL data?", "Tasks, reminders, notes, goals, expenses, udhaar, medicines, settings and AI key will be deleted from this phone. Make a backup first if you need it.", [{ label: "Cancel", cls: "ghost", v: false }, { label: "Erase everything", cls: "danger", v: true }]);
  if (!ok) return;
  Object.keys(localStorage).filter(k => k.startsWith("ja")).forEach(k => localStorage.removeItem(k));
  localStorage.setItem("ja__rev", String(Date.now())); localStorage.setItem("ja_setup_done", "1");
  N.call("backupPut", JSON.stringify({ rev: Date.now(), data: {} })); N.call("cancelTimer"); syncNativeRems(); syncNativePrayers();
  renderAll(); toast("All data erased", "ok");
};
$("hfBg").onchange = () => { N.call("setBgListen", $("hfBg").checked); toast($("hfBg").checked ? "Hands-free keeps listening after you leave the app (notification stays)" : "Hands-free stops when the app closes", "ok"); if ($("hfBg").checked) batteryGuide(); };

/* ================= UPDATE CHECK ================= */
async function checkUpdate(manual) {
  const card = $("updateCard");
  const nativeVc = N.v2() ? (N.json("nativeInfo") || {}).vc : (hasBridge() ? 6 : null);
  try {
    const v = await fetchJSON("version.json?t=" + Date.now(), 8000);
    if (nativeVc != null && v && v.versionCode > nativeVc) {
      card.classList.remove("hidden");
      card.innerHTML = '<div class="alert blue"><b>🎉 Update available — v' + esc(v.versionName) + '</b><div class="note" style="color:var(--txt);margin:4px 0 8px">' + (nativeVc < 7 ? "Background alarms, prayer notifications, voice mode, tools and more." : esc(v.notes || "")) + '</div><button class="btn sm gold" id="updGo">Update now</button></div>';
      $("updGo").onclick = () => { if (N.fn("checkUpdate") || (window.JilanUpdater && JilanUpdater.checkUpdate)) { try { JilanUpdater.checkUpdate(); } catch (e) { location.href = APK_URL; } } else location.href = APK_URL; };
    } else { card.classList.add("hidden"); if (manual) toast("You have the latest version", "ok"); }
  } catch (e) { if (manual) toast("Could not check for updates (offline?)", "warn"); }
}
$("updBtn").onclick = () => { if (window.JilanUpdater && JilanUpdater.checkUpdate) { try { JilanUpdater.checkUpdate(); } catch (e) {} } checkUpdate(true); };

/* ================= NETWORK ================= */
function updNet() { $("offBar").classList.toggle("hidden", navigator.onLine); renderChat(); }
window.addEventListener("online", () => { updNet(); loadWeather(false); toast("Back online", "ok"); });
window.addEventListener("offline", () => { updNet(); toast("You are offline — commands still work", "warn"); });

/* ================= RENDER + INIT ================= */
function renderAll() { renderTasks(); renderGoals(); renderRems(); renderNotes(); renderDash(); tickTimer(); if (curTab === "s-namaz") renderNamaz(); if (curTab === "s-settings") renderSettings(); if (curTab === "s-more" && curTool) openTool(curTool); }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { onNativeEvents(); renderDash(); } else { qiblaStop(); } });
const GUIDE = [
  ["🎙️ Voice mode", "Tap the orb once and talk. It listens, answers, then listens again. Tap again or say <i>“so jao”</i> / <i>“bas”</i> to stop.", ""],
  ["📋 My day", "<i>“mera din batao”</i> · <i>“what's my day”</i>", "Weather, prayers, tasks, reminders, goals — read aloud"],
  ["✅ Tasks", "<i>“task add karo doodh lena hai”</i> · <i>“kal ka task bank jana”</i> · <i>“mere tasks dikhao”</i>", ""],
  ["⏰ Reminders", "<i>“kal subah 8 baje yaad dilao dawai leni hai”</i> · <i>“10 minute baad yaad dilao”</i> · <i>“roz raat 10 baje yaad dilao”</i> · <i>“remind me to call Ali at 5 pm”</i>", "Rings even when the app is closed (v2 app)"],
  ["⏱️ Timer / alarm", "<i>“5 minute ka timer lagao”</i> · <i>“timer band karo”</i> · <i>“subah 6 baje alarm lagao”</i>", ""],
  ["🕌 Namaz", "<i>“agli namaz kab hai”</i> · <i>“asr kab hai”</i> · <i>“qibla kidhar hai”</i>", ""],
  ["📞 People", "<i>“Falah ko call karo”</i> · <i>“Falah ko WhatsApp call karo”</i> · <i>“Falah ko WhatsApp video call karo”</i> · <i>“Falah ko WhatsApp msg karo ke main aa raha hoon”</i> · <i>“Falah ko SMS karo”</i>", "Messages are only prefilled — you tap Send"],
  ["📱 Apps", "<i>“WhatsApp kholo”</i> · <i>“JazzCash kholo”</i> · <i>“open calculator”</i>", "Any installed app by name"],
  ["🔍 Search & maps", "<i>“YouTube par naat search karo”</i> · <i>“biryani google karo”</i> · <i>“ghar ka rasta dikhao”</i> · <i>“hospital kahan hai”</i>", ""],
  ["🔊 Phone", "<i>“volume kam karo”</i> · <i>“volume 50 percent”</i> · <i>“light jalao”</i> · <i>“battery kitni hai”</i> · <i>“call band karo”</i>", ""],
  ["📿 Tools", "<i>“subhan allah 33”</i> · <i>“500 sabzi”</i> · <i>“Ali ko 2000 udhaar diya”</i> · <i>“whatsapp par likho main aa raha hun”</i>", ""],
  ["🌤️ Info", "<i>“mausam kaisa hai”</i> · <i>“aaj ki hadees sunao”</i> · <i>“aaj ki ayat”</i> · <i>“100 dollar kitne rupees”</i> · <i>“12 x 8 kitna hota hai”</i>", ""],
  ["🤖 Anything else", "Goes to AI chat if you added a Gemini key. AI can also read a photo, summarise and translate text.", "AI cannot see your screen or other apps"]
];
function renderGuide() { $("guideList").innerHTML = GUIDE.map(g => '<div class="cmd"><b>' + g[0] + '</b><div class="ex">' + g[1] + (g[2] ? "<br>" + esc(g[2]) : "") + "</div></div>").join(""); }

(function init() {
  const restored = restoreBackupIfNewer();
  LANG = localStorage.getItem("ja_lang") || "ru";
  buildNav(); buildTools(); updLangBtn(); updVLangBtns(); updToggles(); renderGuide();
  // migrate v1 reminders: keep everything, add new fields
  const rm = getRems(); if (rm.some(r => r.rep == null || r.done == null)) S("ja_rems", rm);
  refreshPerms();
  renderAll(); renderChat(); updNet(); initHandsFree();
  syncNativeRems(); syncNativePrayers();
  loadWeather(false);
  if (restored) toast("Your data was restored from the app's safe copy", "ok");
  keyDismissed = localStorage.getItem("ja_keyhide") === "1"; renderKeyCards();
  setTimeout(onNativeEvents, 200);
  setTimeout(() => {
    let handled = false;
    if (N.fn("takeOpenAlarm")) { const t0 = curTab; onAlarmOpen(); handled = curTab !== t0 || !$("dlg").classList.contains("hidden"); }
    if (N.fn("takeShared")) { const before = curTab; onShared(); handled = curTab !== before; }
    if (N.fn("takePendingVoice")) onPendingVoice();
    const launchV = N.fn("takeLaunchVoice") ? Assistant.takeLaunchVoice() : false;
    if (!localStorage.getItem("ja_setup_done") && hasBridge()) { showWizard(false); return; }
    if (curTab !== "s-home" || handled) return;
    const auto = localStorage.getItem("ja_autoopen") !== "0";
    if (hasBridge() && (launchV || auto) && !(permCache && permCache.mic === false)) convoStart();
  }, 700);
  setTimeout(() => checkUpdate(false), 3000);
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
