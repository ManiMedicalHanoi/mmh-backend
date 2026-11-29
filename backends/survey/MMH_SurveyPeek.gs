/**
 * MMH_SurveyPeek.gs v1.0 (29/11/2026) — ĐỌC (chỉ đọc) một Google Form CÔNG KHAI bằng link trả lời (forms.gle / …/viewform),
 * kể cả form của tài khoản khác mà máy chủ không có quyền sửa (formDump cần quyền sửa).
 * Người dùng yêu cầu 29/11/2026: dựng lại khảo sát Google Form của sự kiện bằng hệ thống khảo sát MMH (phiên Claude không mở được forms.gle).
 *
 *   ?action=formPeek&key=…&url=<forms.gle/… | docs.google.com/forms/d/e/…/viewform>[&off=0&n=15]
 *     ⇒ {ok, url, title, name, desc, total, items:[{i, id, t, q, h, r, c, o, lo, hi, ll, hl, rows, cols, go}]}
 *     t = radio|checkbox|list|text|paragraph|scale|grid|checkgrid|header|page|date|time|rating|image|video
 *     c = lựa chọn ("Giá trị ⇒ #<id phần>" | "⇒ submit"); page.go = phần này xong đi đâu.
 * Đọc dữ liệu FB_PUBLIC_LOAD_DATA_ của trang viewform (UrlFetch, quyền script.external_request đã có). Đệm 10 phút theo link.
 */
var SVP = { VER: '1.0', TYPES: { 0: 'text', 1: 'paragraph', 2: 'radio', 3: 'list', 4: 'checkbox', 5: 'scale', 6: 'header', 7: 'grid', 8: 'page', 9: 'date', 10: 'time', 11: 'image', 12: 'video', 18: 'rating' } };

function svPeekLoad_(url) {
  url = String(url || '').trim();
  if (!/^https:\/\/(forms\.gle|docs\.google\.com\/forms)\//.test(url)) throw new Error('Link phải là forms.gle/… hoặc docs.google.com/forms/…');
  var ck = 'svp:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, url)), cache = CacheService.getScriptCache();
  var hit = cache.get(ck); if (hit) return JSON.parse(hit);
  var u = url, r = null;
  for (var k = 0; k < 6; k++) {
    r = UrlFetchApp.fetch(u, { followRedirects: false, muteHttpExceptions: true });
    var c = r.getResponseCode(), h = r.getHeaders(), loc = h.Location || h.location;
    if (c >= 300 && c < 400 && loc) { u = /^https?:/.test(loc) ? loc : 'https://docs.google.com' + loc; continue; }
    break;
  }
  if (!r || r.getResponseCode() !== 200) throw new Error('Không mở được form (HTTP ' + (r ? r.getResponseCode() : '?') + ')');
  var html = r.getContentText('UTF-8'), m = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*([\s\S]*?);\s*<\/script>/);
  if (!m) throw new Error(/accounts\.google\.com|ServiceLogin/.test(u + html.slice(0, 3000)) ? 'Form yêu cầu đăng nhập (chỉ trong tổ chức) — không đọc công khai được' : 'Không thấy dữ liệu form trên trang');
  var d = JSON.parse(m[1]), f = d[1] || [];
  var out = { url: u.split('?')[0], title: f[8] || d[3] || '', name: d[3] || '', desc: f[0] || '', items: [] };
  (f[1] || []).forEach(function (it, i) { out.items.push(svPeekItem_(it, i)); });
  try { cache.put(ck, JSON.stringify(out), 600); } catch (x) {}
  return out;
}

function svPeekNav_(g) {  // điều hướng của lựa chọn / phần: số id phần, -2 = tiếp theo (mặc định), -3 = gửi form
  if (g == null || g === '' || g === -2) return '';
  if (g === -3) return ' ⇒ submit';
  return ' ⇒ #' + g;
}

function svPeekItem_(it, i) {
  var tc = it[3], t = SVP.TYPES[tc] || ('type' + tc), o = { i: i, id: it[0], t: t, q: it[1] || '' };
  if (it[2]) o.h = it[2];
  var a = it[4] || [], a0 = a[0] || [];
  if (a0[2] === 1) o.r = 1;
  if (t === 'radio' || t === 'checkbox' || t === 'list') {
    o.c = []; (a0[1] || []).forEach(function (op) { if (op[4] === 1) o.o = 1; else o.c.push(String(op[0]) + svPeekNav_(op[2])); });
  } else if (t === 'scale') {
    var v = (a0[1] || []).map(function (x) { return x[0]; }); o.lo = v[0]; o.hi = v[v.length - 1];
    if (a0[3]) { o.ll = a0[3][0] || ''; o.hl = a0[3][1] || ''; }
  } else if (t === 'rating') {
    o.hi = (a0[1] || []).length || '';
  } else if (t === 'grid') {
    o.rows = a.map(function (row) { return (row[3] || [])[0] || ''; });
    o.cols = (a0[1] || []).map(function (x) { return x[0]; });
    if ((a0[11] || [])[0] === 1) o.t = 'checkgrid';
    if (a.some(function (row) { return row[2] === 1; })) o.r = 1;
  } else if (t === 'page') {
    if (it[5] != null) { var g = svPeekNav_(it[5]); if (g) o.go = g.replace(' ⇒ ', ''); }
  }
  return o;
}

function svPeek_(p, body) {
  body = body || {};
  var url = body.url || p.url, d = svPeekLoad_(url);
  var off = Math.max(0, Number(body.off != null ? body.off : p.off) || 0), n = Math.max(1, Math.min(200, Number(body.n || p.n) || 15));
  var out = { ok: true, v: SVP.VER, total: d.items.length, off: off, n: n, items: d.items.slice(off, off + n) };
  if (off === 0) { out.url = d.url; out.title = d.title; out.name = d.name; out.desc = d.desc; }
  return out;
}
