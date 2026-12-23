// Jilan Chat app-shell service worker (v4.29).
// CACHE-FIRST for the app's own files, so a repeat open does not wait for
// ~38 network checks (that made the app open slowly on mobile data).
// Updates: the browser re-checks THIS file on every open. Every release
// bumps VERSION + WEB, the new worker downloads a complete fresh copy of the
// shell, takes over, and v420.js reloads once — so phones get the new
// version on the next open. If the server still shows an older
// version.json, the install is refused and retried on the next open
// (never a half-old, half-new app).
// Never touches Firestore/Firebase traffic (cross-origin), APK files,
// version.json or this file.
var VERSION = "jc-shell-v4.29.1";
var WEB = "4.29.1";
var SHELL = [
  "./", "index.html", "popguard.js", "style.css", "polish.css", "icon-192.png",
  "firebase-app-compat.js", "firebase-auth-compat.js", "firebase-firestore-compat.js",
  "firebase-config.js", "auth.js", "app.js", "camera.js", "calls.js", "calllog.js", "status.js", "groups.js",
  "block.js", "requests.js", "nearby.js", "fcm.js", "menu.js", "extras.js", "features.js", "screenshare.js",
  "features2.js", "features3.js", "features4.js", "features5.js", "qrcode-gen.js", "profile.js", "emoji.js",
  "status2.js", "v413.js", "v417.js", "v418.js", "v419.js", "v420.js", "v421.js", "v425.js", "v426.js", "v427.js", "v428.js", "v429.js", "v430.js", "themes.css", "call-theme.css", "v420.css", "v425.css", "v426.css", "v427.css"
];
self.addEventListener("install", function (e) {
  e.waitUntil(
    fetch("version.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (v) {
      if (!v || String(v.webVersion) !== WEB) throw new Error("server not updated yet");
      return caches.open(VERSION).then(function (c) {
        return Promise.all(SHELL.map(function (u) {
          return fetch(u, { cache: "reload" }).then(function (r) {
            if (!r || !r.ok) throw new Error("missing " + u);
            return c.put(u, r);
          });
        }));
      });
    }).then(function () { return self.skipWaiting(); })
      .catch(function (err) {
        // Incomplete copy: throw it away so the old version keeps working.
        return caches.delete(VERSION).then(function () { throw err; });
      })
  );
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("jc-shell-") === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // Firebase, Google: untouched
  var scope = new URL(self.registration.scope);
  if (url.pathname.indexOf(scope.pathname) !== 0) return;
  if (/\.apk$|\.aab$|version\.json$|\/sw\.js$/.test(url.pathname)) return; // updates always live
  if (req.headers.get("range")) return;
  var nav = req.mode === "navigate";
  var isShellPage = nav && (url.pathname === scope.pathname || /\/index\.html$/.test(url.pathname));
  e.respondWith(caches.open(VERSION).then(function (c) {
    var key = isShellPage ? "index.html" : req;
    return c.match(key, { ignoreSearch: nav }).then(function (hit) {
      if (hit) return hit;
      // Not in the shell (join.html, emoji data, stickers…): network, then keep a copy.
      return (nav ? fetch(req.url, { credentials: "same-origin" }) : fetch(req)).then(function (res) {
        if (res && res.ok && res.type === "basic" && !nav) c.put(req, res.clone()).catch(function () {});
        return res;
      }).catch(function () {
        return c.match(req, { ignoreSearch: true }).then(function (h2) {
          if (h2) return h2;
          if (nav) return c.match("index.html");
          return Response.error();
        });
      });
    });
  }));
});
