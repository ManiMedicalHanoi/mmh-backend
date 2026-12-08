/* Bản đồ bệnh viện — service worker. Tệp có ?v= lấy bản đã lưu (đổi tệp ⇒ tăng ?v= trong index.html); trang chính lấy mạng trước.
   Không lưu Apps Script / ảnh website bệnh viện. Gỡ khẩn cấp: thay nội dung tệp bằng self.registration.unregister(). */
var V = "hs-1.4.1";
self.addEventListener("install", function (e) { self.skipWaiting(); e.waitUntil(caches.open(V).then(function (c) { return c.addAll(["./", "app.css?v=1.4.1.1", "app.js?v=1.4.1.1", "mmh-motion.css?v=1.4.1.1", "mmh-motion.js?v=1.4.1.1", "geo-vn.js?v=1.4.1.1", "csyt-vn.js?v=1.4.1.1", "icons/icon-192.png"]).catch(function () {}); })); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.search.indexOf("v=") >= 0 || /\/icons\//.test(u.pathname)) { e.respondWith(caches.match(e.request).then(function (r) { return r || fetch(e.request).then(function (n) { var c = n.clone(); caches.open(V).then(function (x) { x.put(e.request, c); }); return n; }); })); return; }
  e.respondWith(fetch(e.request).then(function (n) { var c = n.clone(); caches.open(V).then(function (x) { x.put(e.request, c); }); return n; }).catch(function () { return caches.match(e.request); }));
});
