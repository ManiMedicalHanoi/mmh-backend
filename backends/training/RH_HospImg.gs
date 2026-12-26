/* ════════════════════════════════════════════════════════════════════
   RH_HospImg.gs v1.1 (26/12/2026, HUB v3.93, người dùng yêu cầu) — KHO ẢNH BỆNH VIỆN CÔNG LẬP trên Drive, gắn theo mã + tên cơ sở (danh mục csyt của Tender Map / Working Map / Bản đồ bệnh viện)
   Thư mục "Ảnh bệnh viện công lập" ▸ <Tỉnh hiện nay> ▸ "<Tên cơ sở> · <mã>.jpg" (ảnh chính), "… · 2.jpg", "… · 3.jpg"
   + Google Sheet "Danh mục ảnh bệnh viện công lập" ngay trong thư mục: 1 dòng / cơ sở (kể cả cơ sở chưa có ảnh), nguồn ảnh, mức chắc chắn.
   Ảnh lấy từ web công khai (tools/bvanh/, workflow bv-anh.yml), luôn ghi trang nguồn, dùng nội bộ. Thư mục: ai có link xem được (app hiện ảnh bằng drive.google.com/thumbnail?id=…).
   Cột "Ảnh bạn chọn (dán link Drive)": người dùng dán link ảnh khác ⇒ app dùng ảnh đó, bot không ghi đè.

   action (tiền tố hs, đi qua hsRoute_):
     hsImgPut  {key, items: JSON [{id, n, al, p, o, t, lv, ch, bien, ly, a: [{b64, pg, src, loai}]}], force}   bot gửi (≤ ~5 cơ sở / lần; POST)
               mp: 1 = ẢNH MÔ PHỎNG dựng bằng máy (tools/bvanh/mo_phong/) cho cơ sở chưa có ảnh thật: không bao giờ thay ảnh thật; có ảnh thật thì ảnh mô phỏng tự được thay.
     hsImgTake {key, dir}   nạp ảnh từ 1 thư mục Drive (tên tệp "<mã cơ sở>.jpg", "<mã cơ sở> 2.jpg") — dùng cho ảnh Sales chụp khi đi địa bàn trên CRM
     hsImgMap  {key | tk}   ⇒ {ok, map: {mã: [idẢnh1, idẢnh2, …]}, mp: {mã: 1 = đang là ảnh mô phỏng}, names: {tên đã bỏ dấu: mã}, n, have (ảnh thật), mpn}   app + bot đọc (đệm 30 phút)
     hsImgStat {key | tk}   ⇒ số cơ sở, số có ảnh, link thư mục + Sheet
   ════════════════════════════════════════════════════════════════════ */
var HI = { DIR: 'Ảnh bệnh viện công lập', BOOK: 'Danh mục ảnh bệnh viện công lập', TAB: 'Danh mục',
  COLS: ['Mã cơ sở', 'Tên cơ sở', 'Tên khác', 'Tỉnh hiện nay', 'Tỉnh cũ', 'Loại', 'Tuyến', 'Xem nhanh', 'Ảnh chính', 'Ảnh 2', 'Ảnh 3', 'Mức chắc chắn', 'Chữ trên biển tên', 'Trang nguồn', 'Ghi chú của bot', 'Cập nhật', 'Ảnh bạn chọn (dán link Drive)', 'Ghi chú của bạn'],
  TYPE: { bv: 'Bệnh viện', ttyt: 'Trung tâm y tế', pkkv: 'Phòng khám đa khoa khu vực', dv: 'Đơn vị mua sắm', khac: 'Cơ sở khác' }, SURE: { 3: 'Đọc được biển tên', 2: 'Theo trang nguồn', 1: 'Cần xem lại', 4: 'Ảnh Sales chụp khi đi địa bàn' }, MP: 'Ảnh mô phỏng' };

function hiAuth_(p) { return hsKey_(p) || !!(p.tk && hsWho_(p)); }
function hiRoot_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('HI_DIR');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var d = DriveApp.createFolder(HI.DIR); P.setProperty('HI_DIR', d.getId());
  try { d.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e2) {}
  return d;
}
function hiSheet_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('HI_BOOK'), ss = null;
  if (id) { try { if (!DriveApp.getFileById(id).isTrashed()) ss = SpreadsheetApp.openById(id); } catch (e) { throw new Error('Không mở được bảng danh mục ảnh, thử lại sau: ' + e.message); } }
  if (!ss) { ss = SpreadsheetApp.create(HI.BOOK); DriveApp.getFileById(ss.getId()).moveTo(hiRoot_()); P.setProperty('HI_BOOK', ss.getId()); ss.setSpreadsheetLocale('en_US'); ss.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh'); }   // en_US ⇒ công thức luôn dùng dấu phẩy
  var sh = ss.getSheetByName(HI.TAB);
  if (!sh) {
    sh = ss.getSheets()[0]; sh.setName(HI.TAB); var n = HI.COLS.length;
    sh.getRange(1, 1, 1, n).setValues([HI.COLS]).setFontWeight('bold').setBackground('#D6E2E9').setFontColor('#2C4A5E').setWrap(true).setVerticalAlignment('middle');
    sh.setFrozenRows(1); sh.setFrozenColumns(2); [120, 260, 200, 120, 120, 120, 90, 150, 90, 70, 70, 130, 220, 260, 220, 120, 220, 220].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
    sh.getRange(1, 17, 1, 2).setBackground('#FBE9B7');
  }
  return sh;
}
function hiSub_(root, name, C) { if (C[name]) return C[name]; var it = root.getFoldersByName(name); C[name] = it.hasNext() ? it.next() : root.createFolder(name); return C[name]; }
function hiFid_(s) { var m = String(s || '').match(/[-\w]{25,}/); return m ? m[0] : ''; }
function hiClean_(s) { return String(s || '').replace(/[\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140); }
function hiFold_(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

function hsImgPut_(p) {
  if (!hsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var L = typeof p.items === 'string' ? JSON.parse(p.items) : (p.items || []); if (!L.length) return { ok: false, error: 'Không có dữ liệu.' };
  var lock = LockService.getScriptLock(), root = hiRoot_(), C = {}, rows = [], out = [], at = hsNow_();
  // tạo file trước (lâu), giữ khoá chỉ lúc ghi bảng
  var sh = hiSheet_(), n = Math.max(0, sh.getLastRow() - 1), old = n ? sh.getRange(2, 1, n, HI.COLS.length).getFormulas() : [], val = n ? sh.getRange(2, 1, n, HI.COLS.length).getValues() : [], ix = {};
  val.forEach(function (r, i) { ix[String(r[0])] = i; });
  L.forEach(function (x) {
    var id = String(x.id || '').replace(/[^\w-]/g, ''); if (!id) return;
    var i = ix[id], had = i != null && String(old[i][8] || val[i][8] || '') !== '', hmp = had && String(val[i][11]) === HI.MP;
    if (had && (x.mp ? !hmp || !+p.force : !hmp && !+p.force)) { out.push({ id: id, skip: 1 }); return; }
    var dir = hiSub_(root, hiClean_(x.p) || 'Chưa rõ tỉnh', C), base = hiClean_(x.n) + ' · ' + id, ids = [];
    if (had && !(x.a || []).length && hmp) { out.push({ id: id, skip: 1 }); return; }   // không có ảnh thật mới ⇒ giữ ảnh mô phỏng
    if (had) [8, 9, 10].forEach(function (c) { var f = hiFid_(old[i][c]); if (f) try { DriveApp.getFileById(f).setTrashed(true); } catch (e) {} });
    (x.a || []).slice(0, 3).forEach(function (a, k) {
      var f = dir.createFile(Utilities.newBlob(Utilities.base64Decode(a.b64), 'image/jpeg', base + (x.mp ? ' · mô phỏng' : k ? ' · ' + (k + 1) : '') + '.jpg')); f.setDescription(x.mp ? 'Ảnh mô phỏng dựng bằng máy, không phải ảnh thật của cơ sở.' : 'Nguồn: ' + String(a.pg || a.src || '').slice(0, 500)); ids.push(f.getId()); });
    var link = function (k) { return ids[k] ? '=HYPERLINK("https://drive.google.com/file/d/' + ids[k] + '/view","Mở ảnh")' : ''; };
    var q = function (s) { s = String(s || ''); return /^[=+\-@]/.test(s) ? "'" + s : s; };
    rows.push({ id: id, r: [id, q(x.n), q(x.al), q(x.p), q(x.o), HI.TYPE[x.t] || '', q(x.lv), ids[0] ? '=IMAGE("https://drive.google.com/thumbnail?id=' + ids[0] + '&sz=w300")' : '', link(0), link(1), link(2), ids[0] ? (x.mp ? HI.MP : HI.SURE[x.ch] || '') : 'Chưa có ảnh', q(String(x.bien || '').slice(0, 200)), q(((x.a || [])[0] || {}).pg || ''), q(String(x.ly || '').slice(0, 200)), "'" + at] });
    out.push({ id: id, n: ids.length });
  });
  if (rows.length) {
    lock.waitLock(60000);
    try {
      n = Math.max(0, sh.getLastRow() - 1); var now = n ? sh.getRange(2, 1, n, 1).getValues() : [], at2 = {}, add = []; now.forEach(function (r, i) { at2[String(r[0])] = i + 2; });
      rows.forEach(function (o) { if (at2[o.id]) sh.getRange(at2[o.id], 1, 1, o.r.length).setValues([o.r]); else add.push(o.r); });
      if (add.length) sh.getRange(n + 2, 1, add.length, add[0].length).setValues(add);
      SpreadsheetApp.flush();
    } finally { lock.releaseLock(); }
    try { CacheService.getScriptCache().remove('hi_map'); } catch (e3) {}
  }
  return { ok: true, items: out };
}
function hiMap_() {
  var c = CacheService.getScriptCache(), g = c.get('hi_map'); if (g) { try { return JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(g), 'application/x-gzip')).getDataAsString()); } catch (e) {} }
  if (!PropertiesService.getScriptProperties().getProperty('HI_BOOK')) return { map: {}, mp: {}, names: {}, n: 0, have: 0, mpn: 0 };
  var sh = hiSheet_(), n = Math.max(0, sh.getLastRow() - 1), o = { map: {}, mp: {}, names: {}, n: n, have: 0, mpn: 0 }; if (!n) return o;
  var rg = sh.getRange(2, 1, n, HI.COLS.length), V = rg.getValues(), F = rg.getFormulas(), dup = {};
  V.forEach(function (r, i) {
    var id = String(r[0] || ''); if (!id) return; var own = hiFid_(r[16]), a = [8, 9, 10].map(function (k) { return hiFid_(F[i][k]); }).filter(String); if (own) a.unshift(own);
    if (a.length) { o.map[id] = a; if (!own && String(r[11]) === HI.MP) { o.mp[id] = 1; o.mpn++; } else o.have++; }
    [r[1]].concat(String(r[2] || '').split(/[;|]/)).forEach(function (t) { var k = hiFold_(t); if (k.length < 9) return; var kp = k + '|' + hiFold_(r[3]); o.names[kp] = id; if (o.names[k] && o.names[k] !== id) dup[k] = 1; else o.names[k] = id; });
  });
  Object.keys(dup).forEach(function (k) { delete o.names[k]; });   // tên trùng ở 2 tỉnh ⇒ chỉ tra bằng tên + tỉnh
  try { var z = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(o), 'application/json')).getBytes()); if (z.length < 99000) c.put('hi_map', z, 1800); } catch (e2) {}
  return o;
}
function hsImgMap_(p) { if (!hiAuth_(p)) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' }; var o = hiMap_(); o.ok = true; return o; }
function hsImgStat_(p) {
  if (!hiAuth_(p)) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' };
  var P = PropertiesService.getScriptProperties(), o = hiMap_(), d = P.getProperty('HI_DIR'), b = P.getProperty('HI_BOOK');
  return { ok: true, n: o.n, have: o.have, mpn: o.mpn, folder: d ? 'https://drive.google.com/drive/folders/' + d : '', sheet: b ? 'https://docs.google.com/spreadsheets/d/' + b + '/edit' : '' };
}
/* nạp ảnh từ 1 thư mục Drive mà tài khoản chạy máy chủ mở được: tên tệp bắt đầu bằng mã cơ sở. Tên, tỉnh lấy từ dòng đã có trong bảng danh mục. */
function hsImgTake_(p) {
  if (!hsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var it = DriveApp.getFolderById(hiFid_(p.dir)).getFiles(), G = {}, sh = hiSheet_(), n = Math.max(0, sh.getLastRow() - 1), V = n ? sh.getRange(2, 1, n, 7).getValues() : [], ix = {}, L = [], la = [], T = {};
  V.forEach(function (r) { ix[String(r[0])] = r; }); Object.keys(HI.TYPE).forEach(function (k) { T[HI.TYPE[k]] = k; });
  while (it.hasNext()) { var f = it.next(), m = f.getName().match(/^([A-Za-z0-9_-]+)(?: (\d))?\.jpe?g$/i); if (!m || !ix[m[1]]) { la.push(1); continue; } (G[m[1]] = G[m[1]] || []).push([+m[2] || 1, f]); }
  Object.keys(G).forEach(function (id) { var r = ix[id]; L.push({ id: id, n: r[1], al: r[2], p: r[3], o: r[4], t: T[r[5]] || '', lv: r[6], ch: 4, bien: '', ly: 'Ảnh đi địa bàn trên CRM',
    a: G[id].sort(function (a, b) { return a[0] - b[0]; }).slice(0, 3).map(function (z) { return { b64: Utilities.base64Encode(z[1].getBlob().getBytes()), pg: 'Ảnh Sales chụp khi đi địa bàn (CRM)' }; }) }); });
  if (!L.length) return { ok: true, items: [], la: la.length }; var o = hsImgPut_({ key: p.key, items: L, force: p.force }); o.la = la.length; o.n = L.length; o.items = o.items.filter(function (x) { return !x.skip; }).length; return o;
}
