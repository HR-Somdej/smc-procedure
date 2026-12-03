/* SMC-Procedure — sw.js : ติดตั้งเป็นแอปได้ + เปิดหน้าได้เร็ว · ไม่แตะคำขอไป Apps Script · ลองเน็ตก่อน เน็ตล่มใช้สำเนาในเครื่อง */
var CACHE = 'smcp-2569-12-02.3';
var CORE = ['./', 'index.html', 'style.css', 'app.js', 'datepicker.js', 'filters.js', 'people.js', 'pages-dash.js', 'pages-record.js', 'pages-rounds.js', 'pages-reports.js', 'pages-me.js', 'pages-settings.js', 'export.js', 'docs.js', 'help.js', 'config.js', 'lib-xlsx.js', 'lib-jszip.js', 'icon-192.png', 'logo.jpg', 'manifest.webmanifest'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE).catch(function () { }); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('smcp-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || /version\.json/.test(u.pathname)) return;
  e.respondWith(fetch(r).then(function (res) { if (res && res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, cp); }); } return res; }).catch(function () { return caches.match(r, { ignoreSearch: true }); }));
});
