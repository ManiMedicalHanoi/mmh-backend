// Sổ việc Claude — chỉ để cài được như ứng dụng. Trang luôn lấy bản mới từ mạng (không giữ dữ liệu ở đây).
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => new Response('<meta charset=utf-8><p style="font:16px sans-serif;padding:24px">Chưa có mạng. Mở lại khi có kết nối.</p>', { headers: { 'Content-Type': 'text/html' } }))); });
