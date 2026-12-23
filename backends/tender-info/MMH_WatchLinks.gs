/* ══════════ MMH_WatchLinks.gs v1.0 (23/12/2026) — LINK HỒ SƠ THẦU KHÔNG TRỎ VÀO THÙNG RÁC ══════════
   Người dùng (kèm ảnh "Tệp nằm trong thùng rác của chủ sở hữu"): "cứ bị ntn nhỉ ?".
   Nguyên nhân: 1 gói có thể nằm ở nhiều dòng GÓI TÌM THẤY (mời thầu · kết quả · tải ngay) + sheet chữ đọc từ hồ sơ + danh mục hàng hóa, mỗi nơi giữ mã file RIÊNG.
   Trước 22/12/2026 mỗi lần tải lại tạo file MỚI và bỏ file cũ vào Thùng rác ⇒ chỉ dòng vừa tải có mã mới, các nơi khác vẫn trỏ file đã xoá. Nay:
     · wtdSave_ (MMH_WatchDocs.gs): tải lại ⇒ ghi đè vào CHÍNH file cũ, mã file + link giữ nguyên
     · wtdOldClean_: không bao giờ bỏ Thùng rác file còn được dữ liệu trỏ tới (wtlRefs_)
     · wtlHeal_ (wtTickB, 1 lần / ngày): file đang được trỏ tới mà nằm trong Thùng rác ⇒ khôi phục
   Lệnh: botHealth op=linkchk (chỉ đếm; nos=IB… xem 1 gói) · op=linkfix (khôi phục ngay) */
const WTL_ID = /(?:\/d\/|[?&]id=|"id":")([-\w]{25,})/g;

/** mọi mã file Drive mà dữ liệu thầu đang trỏ tới ⇒ { mã: 'nơi · nơi' }. Đọc lỗi 1 nơi ⇒ ném lỗi (người gọi KHÔNG được dọn file khi thiếu danh sách) */
function wtlRefs_(bare) {
  const ss = wtBook_(), R = {};
  const add = function (id, src) { if (!id) return; const s = R[id]; if (!s) R[id] = src; else if (s.indexOf(src) < 0) R[id] = s + ' · ' + src; };
  const scan = function (txt, src) { let m; WTL_ID.lastIndex = 0; while ((m = WTL_ID.exec(txt))) add(m[1], src); };
  const cols = function (sh, no, list, src) {   // no = cột số gói (lọc khi hỏi 1 gói)
    const n = sh.getLastRow() - 1; if (n < 1) return;
    const N = bare ? sh.getRange(2, no, n, 1).getValues() : null;
    list.forEach(function (c) { sh.getRange(2, c, n, 1).getValues().forEach(function (r, i) {
      if (N && bare.indexOf(wtBare_(wtS_(N[i][0]))) < 0) return; const t = String(r[0] || ''); if (!t) return;
      if (/^[-\w]{25,}$/.test(t)) add(t, src); else scan(t, src); }); });
  };
  cols(wtSheet_(ss, WT.SH_H, WT.HH), 3, [7, 12], 'gói tìm thấy');
  cols(wteSheet_(ss), 2, [1, 10], 'chữ hồ sơ');
  cols(wtiSheet_(ss), 2, [1, 12], 'danh mục hàng');
  if (!bare) {
    const sh = wtdSumSheet_(wtdSumBook_()), n = sh.getLastRow() - 1;
    if (n > 0) sh.getRange(2, 12, n, 1).getRichTextValues().forEach(function (r) { const u = r[0] && r[0].getLinkUrl(); if (u) scan(u, 'sheet tổng hợp'); });
  }
  return R;
}
/** hồ sơ thầu nằm trong Thùng rác (≤ 30 ngày) ⇒ [{id, title, size}] */
function wtlTrash_(t0, budget) {
  const since = new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 19), out = []; let tok = null;
  do {
    const r = Drive.Files.list({ q: "trashed = true and 'me' in owners and modifiedDate > '" + since + "'", maxResults: 500, pageToken: tok, fields: 'nextPageToken,items(id,title,mimeType,quotaBytesUsed)' });
    (r.items || []).forEach(function (f) { if (/^(IB|PL|DC|CI)\d{8,}[-\d]* - /.test(f.title) && !/folder$/.test(f.mimeType)) out.push({ id: f.id, title: f.title, size: +f.quotaBytesUsed || 0 }); });
    tok = r.nextPageToken;
  } while (tok && Date.now() - t0 < budget);
  out.more = !!tok; return out;
}
function wtlCheck_(p, run) {
  const t0 = Date.now(), nos = wtS_(p && p.nos).toUpperCase().split(/[ ,;]+/).filter(Boolean).map(wtBare_);
  const R = wtlRefs_(nos.length ? nos : null), t1 = Date.now(), T = wtlTrash_(t0, 150000), by = {}, dead = T.filter(function (f) { return R[f.id]; });
  dead.forEach(function (f) { by[R[f.id]] = (by[R[f.id]] || 0) + 1; });
  const out = { ok: true, refs: Object.keys(R).length, trash: T.length, trashMB: Math.round(T.reduce(function (s, f) { return s + f.size; }, 0) / 1048576), more: T.more, dead: dead.length, by: by,
    sample: dead.slice(0, nos.length ? 20 : 5).map(function (f) { return f.title.slice(0, 80) + ' · ' + f.id.slice(0, 8); }), msRef: t1 - t0, ms: Date.now() - t0 };
  if (!run) return out;
  out.fixed = 0; out.err = 0;
  for (let i = 0; i < dead.length; i++) {
    if (Date.now() - t0 > (p && p.budget || 270000)) { out.left = dead.length - i; break; }
    try { Drive.Files.untrash(dead[i].id); out.fixed++; } catch (e) { out.err++; out.lastErr = String(e.message || e).slice(0, 160); }
  }
  out.ms = Date.now() - t0; return out;
}
/** wtTickB: 1 lần / ngày */
function wtlHeal_() {
  const r0_ = function () { return +Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'H') > 5; };   // chỉ 0–5h sáng: đọc nhiều sheet, không làm chậm danh sách của app ban ngày
  const P = PropertiesService.getScriptProperties(), today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  if (P.getProperty('WTL_DAY') === today) return { ok: true, skip: today };
  if (r0_()) return { ok: true, skip: 'ngoài giờ' };
  P.setProperty('WTL_DAY', today); const r = wtlCheck_({ budget: 150000 }, true);
  P.setProperty('WTL_LAST', JSON.stringify({ at: wtNow_(), dead: r.dead, fixed: r.fixed, err: r.err, left: r.left || 0 })); return r;
}
/** nội dung file đã đổi mà mã file giữ nguyên ⇒ chữ hồ sơ + danh mục hàng phải đọc lại (2 sheet này nhớ theo mã file) */
function wtlReread_(id) {
  const ss = wtBook_(), old = '2026-01-01 00:00';
  [[wteSheet_(ss), 'Lỗi: hồ sơ có bản mới, chờ đọc lại', 11], [wtiSheet_(ss), 'Lỗi lần 0: hồ sơ có bản mới, chờ dựng lại', 0]].forEach(function (x) {
    wteRowNos_(x[0], id).forEach(function (n) { x[0].getRange(n, 6, 1, 2).setValues([[old, x[1]]]); if (x[2]) x[0].getRange(n, x[2]).setValue(''); });
  });
}
/** botHealth op=disk (23/12/2026, người dùng hỏi "khôi phục file vậy có dễ tràn ổ không") — CHỈ ĐỌC: hạn mức Drive của tài khoản, dung lượng hồ sơ thầu,
    bản trùng y hệt (cùng md5), mức tăng 7 ngày. Chỉ trả số đếm, không trả tên / link file. */
function wtlDisk_(p) {
  const t0 = Date.now(), out = { ok: true }, seen = {}, by = {}, now = Date.now();
  try { const a = Drive.About.get(); out.quota = { type: a.quotaType, totalGB: wtlGB_(a.quotaBytesTotal), usedGB: wtlGB_(a.quotaBytesUsed), trashGB: wtlGB_(a.quotaBytesUsedInTrash), allGB: wtlGB_(a.quotaBytesUsedAggregate) }; } catch (e) { out.quotaErr = String(e.message || e).slice(0, 160); }
  const S = { n: 0, b: 0, dupN: 0, dupB: 0, w7n: 0, w7b: 0, sheets: 0 }; let tok = null;
  do {
    const r = Drive.Files.list({ q: "trashed = false and 'me' in owners and (title contains 'IB' or title contains 'PL' or title contains 'DC') and mimeType != 'application/vnd.google-apps.folder'",
      maxResults: 1000, pageToken: tok, fields: 'nextPageToken,items(title,mimeType,quotaBytesUsed,md5Checksum,createdDate)' });
    (r.items || []).forEach(function (f) {
      if (!/^(IB|PL|DC|CI)\d{8,}[-\d]* - /.test(f.title)) return;
      const b = +f.quotaBytesUsed || 0, k = (/\.([a-z0-9]{2,5})$/i.exec(f.title) || ['', /spreadsheet/.test(f.mimeType) ? 'gsheet' : 'khác'])[1].toLowerCase();
      S.n++; S.b += b; if (/spreadsheet/.test(f.mimeType)) S.sheets++;
      (by[k] = by[k] || [0, 0]); by[k][0]++; by[k][1] += b;
      if (now - new Date(f.createdDate).getTime() < 7 * 864e5) { S.w7n++; S.w7b += b; }
      if (f.md5Checksum) { if (seen[f.md5Checksum]) { S.dupN++; S.dupB += b; } else seen[f.md5Checksum] = 1; }
    });
    tok = r.nextPageToken;
  } while (tok && Date.now() - t0 < 240000);
  out.files = { n: S.n, gb: wtlGB_(S.b), gsheet: S.sheets, dup: S.dupN, dupGB: wtlGB_(S.dupB), new7: S.w7n, new7GB: wtlGB_(S.w7b), more: !!tok };
  out.by = Object.keys(by).sort(function (a, b) { return by[b][1] - by[a][1]; }).slice(0, 8).map(function (k) { return k + ' ' + by[k][0] + ' file ' + wtlGB_(by[k][1]) + ' GB'; });
  out.ms = Date.now() - t0; return out;
}
function wtlGB_(b) { return Math.round((+b || 0) / 1073741824 * 100) / 100; }
