/**
 * ============================================================================
 *  RH_Claim.gs — v1.2 (19/12/2026 chiều: MMH-SOP-008 bản chốt — 4.1 khiếu nại giao hàng ⇒ MMH Sale Support, 4.2 chất lượng ⇒ PTL) · v1.1 (19/12/2026: 5 bước) · v1.0 (18/12/2026, người dùng yêu cầu) — HỆ THỐNG CLAIM (khiếu nại chất lượng sản phẩm) theo MMH-SOP-008 R7
 * ============================================================================
 *  Dữ liệu: Google Sheet CLAIM DATA (CL.BOOK, giữ link cũ) + thư mục Drive CLAIM DATA (CL.ROOT).
 *    Sheet mới (tự tạo ở clmSetup): CLAIM CASES (1 dòng / hồ sơ, cột cuối "Dữ liệu (JSON)" = bản gốc app đọc) · CLAIM APPROVALS ·
 *    CLAIM LOG · CLAIM FILES · CLAIM MONTHLY. Sheet cũ CUSTOMER FEED BACK giữ nguyên; dữ liệu cũ chép 1 lần sang CLAIM CASES (đã đóng, nguồn "cũ").
 *    Thư mục: 1. Product (MMH-SOP-008 4.2) · 2. RA MMH (RA-SOP-001) · 3. Giao hàng · MMH Sale Support (MMH-SOP-008 4.1) · 4. Báo cáo hàng tháng (nội bộ, không gửi MANI HQ — người dùng 18/12/2026);
 *    mỗi hồ sơ "<No>-<yyyyMM>-<Nhóm SP>-<Khách>" trong <luồng>/<năm> + 5 thư mục con (CL.SUB). Đổi luồng ⇒ thư mục chuyển theo.
 *  Quyền: chỉ Product Team Leader, RA MMH (Operations Team Leader), MMH Sale Support, Head of Department, Director, Admin
 *    (CL.ROLES — đổi: Script Property CLAIM_ROLES = {"ptl":[PIC],"ra":[PIC],"pss":[PIC],"hod":[PIC],"dir":[PIC]}; level hod / director trong RH_Users được xem).
 *  Luồng (MMH-SOP-008 R7, bản 19/12/2026 — 5 bước): 1 Tiếp nhận ⇒ 2 Phân loại (PTL đề xuất; Product ⇒ HoD xác nhận · RA MMH ⇒ RA-SOP-001 ·
 *    khiếu nại giao hàng (giao sai, thừa, thiếu, hư hỏng) ⇒ MMH Sale Support theo MMH-SOP-008 mục 4.1; CC HoD + Director, báo kết quả ⇒ đóng)
 *    ⇒ 3 Điều tra (nội bộ; PTL đề xuất ⇒ HoD + Director duyệt ⇒ MANI HQ điều tra) ⇒ 4 Phương án (HoD + Director duyệt) ⇒ 5 Đóng hồ sơ (HoD duyệt).
 *    wait = ptl | hod | dir | hd (HoD + Director cùng duyệt) | hq | ra | ops | done. Dữ liệu trước v1.1 (6 bước) tự đổi số bước khi đọc (sv = 2).
 *  API (GET hoặc POST payload JSON, phiên email tk) — đi thẳng ở doGet / doPost (clmRoute_):
 *    clmBoot {since}            ⇒ {me, cases (gọn), links, roles, ver}            clmGet {id} ⇒ {case, log, files, approvals}
 *    clmCreate {c, rid}         ⇒ hồ sơ mới (PTL / RA MMH / PSS / Admin)               clmUpload {id, sub, name, mime, b64} ⇒ file vào thư mục con
 *    clmAct {id, op, ver, rid, …} op = classify · investigate · hqupdate · hqdone · propose · respond · report · decide · note · edit · reopen
 *    clmMonth {m} (tk hoặc rhKey) ⇒ tóm tắt tháng cho Key task báo cáo tháng (marketing ▸ MMH_MonthClaim.gs)
 *    clmSetup {key, op: status | run | migrate | migratedry} · clmTick {key, dry} — key = 8 ký tự cuối Script ID
 *  Email: hàng chờ mmh.notify (mmhAutoMail_), kiểu MMH_MailStyle; người duyệt nhận bản có vé tự đăng nhập (&lk=), người CC bản không vé.
 *    Mỗi email kèm 1 dòng RH_Notify (App "Claim") ⇒ chuông "Nhắc tôi" Report Hub / CRM. clmTick_ (hwWarm) 07:00–10:00 T2–T6:
 *    bước quá hạn ⇒ nhắc người đang phải làm, CC HoD (1 lần / hồ sơ / ngày); MANI HQ quá 10 ngày làm việc chưa cập nhật bên khiếu nại ⇒ nhắc PTL.
 * ============================================================================
 */
var CL = {
  BOOK: '1wsz6wCPKekBXaEU-yQm7T-HfnCsEylfCZTwrqlY5Xcg', ROOT: '1cxjMripSspyVtcrOVmUxteJHN-7dgQMO', OLD: 'CUSTOMER FEED BACK',
  APP: 'https://manimedicalhanoi.github.io/MMH-Report/',
  ROLES: { ptl: ['Giang'], ra: ['Dam Ha'], pss: ['Dam Viet'], hod: ['Tuyen'], dir: ['Nguyen Ha'] },
  T: { cases: 'CLAIM CASES', ap: 'CLAIM APPROVALS', log: 'CLAIM LOG', files: 'CLAIM FILES', mon: 'CLAIM MONTHLY' },
  RF: { prod: '1. Product (MMH-SOP-008 4.2)', ra: '2. RA MMH (RA-SOP-001)', ops: '3. Giao hàng · MMH Sale Support (MMH-SOP-008 4.1)', mon: '4. Báo cáo hàng tháng' },
  SUB: ['01 CCF, ảnh, video', '02 Điều tra nội bộ', '03 MANI HQ', '04 Phản hồi bên khiếu nại', '05 Đổi hàng, hủy hàng'],
  STEP: ['', 'Tiếp nhận', 'Phân loại', 'Điều tra (nội bộ / MANI HQ)', 'Phương án xử lý, phản hồi', 'Đóng hồ sơ', 'Đã đóng'], DONE: 6,
  ROUTE: { prod: 'Chất lượng · MMH-SOP-008 (4.2)', ra: 'RA MMH · RA-SOP-001', ops: 'Giao hàng · MMH-SOP-008 (4.1)' },
  WAIT: { ptl: 'Product Team Leader', hod: 'Head of Department', dir: 'Director', hd: 'Head of Department, Director', hq: 'MANI HQ',
          ra: 'RA MMH', ops: 'MMH Sale Support', done: 'Đã đóng' },
  /* hạn (ngày làm việc) khi bước bắt đầu */
  SLA: { s2: 2, s2hod: 1, fwd: 3, s3: 7, s4ap: 2, s4: 25, s5: 2, s5ap: 2, s6: 2, hqUp: 10 },
  MAIL_SRC: 'claim', MAX_B64: 28 * 1024 * 1024
};
/* cột CLAIM CASES — [khoá, tiêu đề, nhóm] */
CL.COLS = [
  ['id', 'Mã CCF', 'TIẾP NHẬN'], ['no', 'No.', ''], ['ym', 'Tháng', ''], ['date', 'Ngày nhận', ''], ['ch', 'Kênh tiếp nhận', ''], ['npp', 'NPP, đại lý', ''], ['by', 'Người lập CCF', ''],
  ['ct', 'Loại khách', 'KHÁCH HÀNG'], ['cust', 'Khách hàng', ''], ['user', 'Người sử dụng, liên hệ', ''],
  ['ptype', 'Nhóm SP', 'SẢN PHẨM'], ['code', 'Mã SP', ''], ['lot', 'Số lô', ''], ['exp', 'Hạn dùng', ''], ['iss', 'Hiện tượng lỗi', ''], ['harm', 'Hậu quả với người bệnh', ''], ['smp', 'Thu hồi được mẫu', ''],
  ['ltype', 'Loại lỗi', 'PHÂN LOẠI'], ['sev', 'Mức độ', ''], ['routeL', 'Luồng xử lý', ''], ['owner', 'Người xử lý', ''],
  ['stepL', 'Bước', 'TIẾN ĐỘ'], ['waitL', 'Chờ', ''], ['due', 'Hạn bước', ''], ['lateD', 'Quá hạn (ngày)', ''], ['hqUp', 'Cập nhật bên khiếu nại gần nhất', ''],
  ['cause', 'Nguyên nhân', 'KẾT QUẢ'], ['hqRes', 'Kết luận MANI HQ', ''], ['prop', 'Phương án', ''], ['swap', 'Đổi hàng (MMHSOP_005)', ''], ['resp', 'Ngày phản hồi', ''], ['closed', 'Ngày đóng', ''],
  ['folderUrl', 'Thư mục', 'HỒ SƠ'], ['nfile', 'Số file', ''], ['src', 'Nguồn', ''], ['upd', 'Cập nhật lúc', ''], ['updBy', 'Người cập nhật', ''], ['json', 'Dữ liệu (JSON)', ''], ['ver', 'Ver', '']
];
CL.H = { ap: ['Thời điểm', 'Mã CCF', 'Bước', 'Nội dung', 'Người duyệt', 'Vai', 'Kết quả', 'Nhận xét'],
         log: ['Thời điểm', 'Mã CCF', 'Bước', 'Hành động', 'Người', 'Email To', 'Email CC', 'Ghi chú'],
         files: ['Thời điểm', 'Mã CCF', 'Loại tài liệu', 'Tên file', 'Link', 'File ID', 'Người tải'],
         mon: ['Tháng', 'Mới', 'Đã đóng', 'Đang mở', 'Quá hạn', 'Theo nhóm SP', 'Theo luồng', 'Tóm tắt', 'Cập nhật lúc'] };
var CL_MEM = {};

/* ------------------------------------------------------------------ chung */
function clTz_() { return 'Asia/Ho_Chi_Minh'; }
function clIso_(d) { return Utilities.formatDate(d, clTz_(), 'yyyy-MM-dd'); }
function clNowS_() { return Utilities.formatDate(new Date(), clTz_(), 'yyyy-MM-dd HH:mm'); }
function clToday_() { return clIso_(new Date()); }
function clPd_(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; }
function clDv_(v) {   /* ô ngày trên sheet ⇒ yyyy-mm-dd */
  if (v instanceof Date) return clIso_(v);
  var s = hubNorm(v), m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return s.slice(0, 10);
}
function clWd_(d) { var g = d.getDay(); return g !== 0 && g !== 6; }
function clAddWd_(iso, n) { var d = clPd_(iso) || clPd_(clToday_()); while (n > 0) { d.setDate(d.getDate() + 1); if (clWd_(d)) n--; } return clIso_(d); }
function clLate_(due) {   /* số ngày làm việc đã quá hạn (0 = chưa quá) */
  var d = clPd_(due), t = clPd_(clToday_()); if (!d || d >= t) return 0;
  var n = 0; while (d < t) { d.setDate(d.getDate() + 1); if (clWd_(d)) n++; } return n;
}
function clJ_(s, d) { try { return typeof s === 'string' ? JSON.parse(s) : (s || d); } catch (e) { return d; } }
function clKey_(p) { return hubNorm(p.key) === ScriptApp.getScriptId().slice(-8); }
function clRoles_() {
  var r = JSON.parse(JSON.stringify(CL.ROLES)), x = clJ_(PropertiesService.getScriptProperties().getProperty('CLAIM_ROLES') || '', null);
  if (x) for (var k in x) if (Array.isArray(x[k])) r[k] = x[k];
  return r;
}
function clIn_(list, pic) { var k = hubKeyV(pic); return (list || []).some(function (x) { return hubKeyV(x) === k; }); }

/** danh tính + vai (phiên email tk) */
function clWho_(p) {
  if (!hubNorm(p.tk)) return { err: 'Chưa đăng nhập.', code: 'AUTH' };
  var c = rhCheck(p.tk); if (c.err) return { err: c.err, code: 'AUTH' };
  var u = c.u, R = clRoles_(), lv = String(u.level || '').toLowerCase();
  var me = { pic: u.pic, local: u.local, admin: !!u.admin,
    ptl: clIn_(R.ptl, u.pic), ra: clIn_(R.ra, u.pic), pss: clIn_(R.pss, u.pic), hod: clIn_(R.hod, u.pic), dir: clIn_(R.dir, u.pic) || lv === 'director', hodLv: lv === 'hod' };
  me.can = me.admin || me.ptl || me.ra || me.pss || me.hod || me.dir || me.hodLv;
  if (!me.can) return { err: 'Chức năng Claim chỉ dành cho Product Team Leader, RA MMH, MMH Sale Support, Head of Department, Director.', code: 'PERM' };
  return me;
}

/* ------------------------------------------------------------------ sheet, thư mục */
function clBook_() { if (!CL_MEM.book) CL_MEM.book = SpreadsheetApp.openById(CL.BOOK); return CL_MEM.book; }
function clSh_(k) {
  var name = CL.T[k], ss = clBook_(), sh = ss.getSheetByName(name);
  if (sh) return sh;
  sh = ss.insertSheet(name, ss.getSheets().length);
  if (k === 'cases') clFormatCases_(sh);
  else {
    var H = CL.H[k]; sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold').setBackground('#DCE7F2').setFontColor('#003047');
    sh.setFrozenRows(1); sh.getRange(1, 1, 1, H.length).setWrap(true);
    try { sh.setColumnWidths(1, H.length, 140); } catch (e) {}
  }
  return sh;
}
/* bố cục CLAIM CASES: hàng 1 = tên nhóm, hàng 2 = tiêu đề cột, dữ liệu từ hàng 3; 4 cột đầu cố định */
function clFormatCases_(sh) {
  var n = CL.COLS.length, g = [], h = [], spans = [], start = 1;
  CL.COLS.forEach(function (c, i) { g.push(c[2]); h.push(c[1]); if (c[2] && i) { spans.push([start, i + 1 - start]); start = i + 1; } });
  spans.push([start, n + 1 - start]);
  sh.getRange(1, 1, 1, n).setValues([g]); sh.getRange(2, 1, 1, n).setValues([h]);
  var col = ['#003047', '#2C4A5E', '#5A84A6', '#3A5CAA', '#B54708', '#1E6B3A', '#6B5B2E'];
  spans.forEach(function (s, i) {
    try { sh.getRange(1, s[0], 1, s[1]).merge(); } catch (e) {}
    sh.getRange(1, s[0], 1, s[1]).setBackground(col[i % col.length]).setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
    sh.getRange(2, s[0], 1, s[1]).setBackground('#EEF3F8').setFontColor('#003047');
  });
  sh.getRange(2, 1, 1, n).setFontWeight('bold').setWrap(true).setVerticalAlignment('middle');
  sh.setFrozenRows(2); sh.setFrozenColumns(4);
  try {
    sh.setColumnWidths(1, n, 120); sh.setColumnWidth(9, 200); sh.setColumnWidth(15, 260); sh.setColumnWidth(27, 220); sh.setColumnWidth(29, 240);
    sh.setColumnWidth(n - 1, 60); sh.hideColumns(n - 1, 2);   /* JSON + Ver ẩn */
  } catch (e) {}
  sh.getRange(3, 1, sh.getMaxRows() - 2, n).setVerticalAlignment('top').setWrap(true);
}
function clFolder_(parent, name) { var it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
function clRoot_() { if (!CL_MEM.root) CL_MEM.root = DriveApp.getFolderById(CL.ROOT); return CL_MEM.root; }
function clCaseFolderName_(c) { return (c.no + '-' + c.ym + '-' + (c.ptype || 'SP') + '-' + (c.cust || '')).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120); }
function clMakeFolder_(c) {
  var parent = clFolder_(clFolder_(clRoot_(), CL.RF[c.route] || CL.RF.prod), String(c.ym || '').slice(0, 4) || clToday_().slice(0, 4));
  var f = clFolder_(parent, clCaseFolderName_(c));
  CL.SUB.forEach(function (s) { clFolder_(f, s); });
  c.folder = f.getId(); c.folderUrl = f.getUrl();
}
function clMoveFolder_(c) {
  if (!c.folder || c.legacy) return;
  try {
    var f = DriveApp.getFolderById(c.folder), dest = clFolder_(clFolder_(clRoot_(), CL.RF[c.route] || CL.RF.prod), String(c.ym).slice(0, 4));
    f.moveTo(dest);
  } catch (e) { hubLog('WARN', 'clMoveFolder_', c.id, String(e)); }
}

/* ------------------------------------------------------------------ đọc / ghi hồ sơ */
function clRowOf_(c) {
  var lateD = c.wait === 'done' ? '' : clLate_(c.due);
  var v = { routeL: CL.ROUTE[c.route] || '', stepL: CL.STEP[c.wait === 'done' ? CL.DONE : c.step] || '', waitL: CL.WAIT[c.wait] || '', lateD: lateD || '',
            harm: c.harm ? 'Có' : (c.harm === false ? 'Không' : ''), swap: c.swap || '', nfile: c.nfile || 0, json: '', ver: c.ver || 1 };
  var o = {}; for (var k in c) if (k.charAt(0) !== '_') o[k] = c[k];
  v.json = JSON.stringify(o);
  return CL.COLS.map(function (col) {
    var k = col[0], x = v.hasOwnProperty(k) ? v[k] : c[k];
    if (k === 'date' || k === 'due' || k === 'resp' || k === 'closed' || k === 'hqUp') return x ? "'" + x : '';
    return x == null ? '' : x;
  });
}
function clAll_() {
  if (CL_MEM.all) return CL_MEM.all;
  var sh = clSh_('cases'), last = sh.getLastRow(), n = CL.COLS.length, out = [];
  if (last >= 3) {
    var V = sh.getRange(3, 1, last - 2, n).getValues();
    V.forEach(function (r, i) {
      if (!hubNorm(r[0])) return;
      var c = clJ_(String(r[n - 2] || ''), null);
      if (!c) { c = {}; CL.COLS.forEach(function (col, j) { c[col[0]] = r[j]; }); delete c.json; c.legacy = 1; c.wait = 'done'; c.step = CL.DONE; }
      c.id = hubNorm(r[0]); c.ver = +r[n - 1] || c.ver || 1; c._row = i + 3;
      clStepV2_(c);
      out.push(c);
    });
  }
  CL_MEM.all = out; return out;
}
/** v1.1: số bước cũ (6 bước: 4 MANI HQ · 5 Phương án · 6 Đóng · 7 Đã đóng) ⇒ 5 bước (MANI HQ thuộc Bước 3). Lưu lại khi hồ sơ được ghi. */
function clStepV2_(c) {
  if (c.sv === 2) return c;
  var st = +c.step || 0; if (st >= 4) c.step = st - 1;
  if (c.wait === 'done') c.step = CL.DONE;
  c.sv = 2; return c;
}
function clFind_(id) { id = hubNorm(id); var L = clAll_(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
function clSave_(c, by) {
  c.upd = clNowS_(); c.updBy = by || ''; c.ver = (+c.ver || 0) + 1;
  var sh = clSh_('cases'), row = c._row;
  if (!row) { row = Math.max(sh.getLastRow() + 1, 3); c._row = row; CL_MEM.all = null; }
  sh.getRange(row, 1, 1, CL.COLS.length).setValues([clRowOf_(c)]);
  CacheService.getScriptCache().remove('clm:boot');
  PropertiesService.getScriptProperties().setProperty('CLM_VER', String(Date.now()));
}
function clLog_(c, act, by, to, cc, note) {
  clSh_('log').appendRow([clNowS_(), c.id, CL.STEP[c.wait === 'done' ? CL.DONE : c.step] || '', act, by || '', (to || []).join(', '), (cc || []).join(', '), note || '']);
}
function clLight_(c) {
  return { id: c.id, no: c.no, ym: c.ym, date: c.date, npp: c.npp, ct: c.ct, cust: c.cust, ptype: c.ptype, code: c.code, lot: c.lot, iss: c.iss,
           sev: c.sev || '', route: c.route || 'prod', step: c.step, wait: c.wait, due: c.due || '', late: c.wait === 'done' ? 0 : clLate_(c.due),
           hqLate: c.wait === 'hq' && c.hqUp ? clLate_(clAddWd_(c.hqUp, CL.SLA.hqUp)) : 0, ap: c.ap || {}, closed: c.closed || '', legacy: c.legacy ? 1 : 0,
           prop: c.prop || '', cause: c.cause || '', folderUrl: c.folderUrl || '', nfile: c.nfile || 0, ver: c.ver };
}

/* ------------------------------------------------------------------ người nhận, email, chuông */
function clUser_(pic) { var k = hubKeyV(pic), L = rhUsers(); for (var i = 0; i < L.length; i++) if (hubKeyV(L[i].pic) === k) return L[i]; return null; }
function clEmail_(pic) { var u = clUser_(pic); return u && u.active ? u.local + '@' + HUB.SEND_DOMAIN : ''; }
function clPics_(kind) {   /* vai ⇒ danh sách PIC */
  var R = clRoles_();
  if (kind === 'hd') return (R.hod || []).concat(R.dir || []);
  return (R[kind === 'ops' ? 'pss' : kind] || []).slice();
}
function clTicket_(pic) {
  try {
    if (typeof tmOn_ === 'function' && tmOn_()) return '';
    var u = clUser_(pic); if (!u || !u.active) return '';
    var now = Date.now(), data = rhB64(JSON.stringify({ k: 'lk', e: u.local, s: u.session || 1, i: now, x: now + 7 * 86400000 }));
    return data + '.' + rhB64(Utilities.computeHmacSha256Signature(data, rhSecret() + '|lk'));
  } catch (e) { return ''; }
}
function clUrl_(c, lk) { return CL.APP + '#claim=' + encodeURIComponent(c.id) + (lk ? '&lk=' + lk : ''); }
/** Gửi email + chuông. to / cc = danh sách PIC; người To nhận vé tự đăng nhập. */
function clNotify_(c, kind, to, cc, subj, lines, by) {
  to = (to || []).filter(Boolean); cc = (cc || []).filter(function (x) { return x && !clIn_(to, x); });
  var subject = '[MMH Claim] ' + subj + ' – ' + c.id + ' · ' + (c.cust || '');
  var kv = [['Mã hồ sơ', mstE_(c.id)], ['Khách hàng', mstE_((c.ct ? c.ct + ' · ' : '') + (c.cust || ''))], ['NPP, đại lý', mstE_(c.npp || '')],
            ['Sản phẩm', mstE_((c.ptype || '') + ' · ' + (c.code || '') + (c.lot ? ' · lô ' + c.lot : ''))], ['Hiện tượng lỗi', mstE_(c.iss || '')],
            ['Mức độ', mstE_(c.sev || 'Chưa phân loại')], ['Luồng xử lý', mstE_(CL.ROUTE[c.route] || '')],
            ['Bước hiện tại', mstE_((CL.STEP[c.wait === 'done' ? CL.DONE : c.step] || '') + (c.wait !== 'done' ? ' · chờ ' + (CL.WAIT[c.wait] || '') + ' · hạn ' + (c.due || '') : ''))]];
  var mk = function (names, url) {
    return mstDoc_([mstP_('Dear ' + mstE_(names) + ','), mstP_(lines.map(mstE_).join('<br>')), mstH_('THÔNG TIN HỒ SƠ'), mstKv_(kv),
      mstP_('Mở hồ sơ trên Report Hub: ' + mstA_('Claim ' + c.id, url) + (c.folderUrl ? ' · ' + mstA_('Thư mục hồ sơ', c.folderUrl) : '')),
      mstSign_('Hệ thống Claim MMH')], subject);
  };
  var sent = [];
  mmhAutoRun_(CL.MAIL_SRC, function () {
    to.forEach(function (pic) {
      var em = clEmail_(pic); if (!em) return;
      mmhMail_({ to: em, subject: subject, htmlBody: mk(pic, clUrl_(c, clTicket_(pic))), name: 'MMH Claim' });
      sent.push(pic);
    });
    var ccE = cc.map(clEmail_).filter(Boolean);
    if (ccE.length) mmhMail_({ to: ccE.join(','), subject: subject, htmlBody: mk(cc.join(', '), clUrl_(c)), name: 'MMH Claim' });
  });
  try {
    var sh = rhnSheet_(), now = new Date();
    to.concat(cc).forEach(function (pic, i) {
      sh.appendRow(['CL' + Date.now().toString(36) + i, now, pic, 'Claim', kind, subj + ' · ' + c.id, (c.cust || '') + ' · ' + (c.ptype || '') + ' ' + (c.code || ''),
                    clUrl_(c), by || 'Hệ thống', c.id, '', '']);
    });
  } catch (e) { hubLog('WARN', 'clNotify_', c.id, String(e)); }
  clLog_(c, 'Email: ' + subj, by, to, cc, '');
  return sent;
}

/* ------------------------------------------------------------------ API */
function clmRoute_(action, p) {
  try {
    if (action === 'clmSetup') return clmSetup_(p);
    if (action === 'clmTick') { if (!clKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' }; return clmTick_({ dry: hubNorm(p.dry) === '1', force: true }); }
    if (action === 'clmMonth') return clmMonth_(p);
    if (action === 'clmForm') { if (!clKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' }; return clmForm_(p); }
    var me = clWho_(p); if (me.err) return { ok: false, code: me.code, error: me.err };
    if (action === 'clmBoot') return clmBoot_(p, me);
    if (action === 'clmGet') return clmGet_(p, me);
    if (action === 'clmCreate') return clRid_(p, function () { return clmCreate_(p, me); });
    if (action === 'clmAct') return clRid_(p, function () { return clmAct_(p, me); });
    if (action === 'clmUpload') return clmUpload_(p, me);
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) {
    hubLog('ERROR', action, String(e && e.message || e), String(e && e.stack || ''));
    return { ok: false, code: 'ERR', error: 'Lỗi máy chủ Claim: ' + (e && e.message || e) };
  }
}
function clRid_(p, fn) {
  var rid = hubNorm(p.rid), sc = CacheService.getScriptCache();
  if (rid) { var hit = sc.get('clm:rid:' + rid); if (hit) return clJ_(hit, { ok: true }); }
  var out = fn();
  if (rid && out && out.ok) try { sc.put('clm:rid:' + rid, JSON.stringify({ ok: true, case: out.case, dup: 1 }), 21600); } catch (e) {}
  return out;
}
function clMeOut_(me) {
  var R = clRoles_();
  return { pic: me.pic, admin: me.admin, ptl: me.ptl, ra: me.ra, pss: me.pss, hod: me.hod, dir: me.dir, hodLv: me.hodLv, roles: R };
}
function clmBoot_(p, me) {
  var ver = PropertiesService.getScriptProperties().getProperty('CLM_VER') || '0';
  if (hubNorm(p.since) && hubNorm(p.since) === ver) return { ok: true, same: true, ver: ver, me: clMeOut_(me) };
  var sc = CacheService.getScriptCache(), hit = sc.get('clm:boot'), cases = null;
  if (hit) { var h = clJ_(hit, null); if (h && h.ver === ver && h.day === clToday_()) cases = h.cases; }
  if (!cases) {
    cases = clAll_().map(clLight_);
    try { sc.put('clm:boot', JSON.stringify({ ver: ver, day: clToday_(), cases: cases }), 1800); } catch (e) {}
  }
  return { ok: true, ver: ver, me: clMeOut_(me), cases: cases, today: clToday_(), step: CL.STEP, route: CL.ROUTE, wait: CL.WAIT, sub: CL.SUB,
           links: { book: 'https://docs.google.com/spreadsheets/d/' + CL.BOOK + '/edit', folder: 'https://drive.google.com/drive/folders/' + CL.ROOT,
             form: PropertiesService.getScriptProperties().getProperty('CLF_FORM_URL') || '' } };
}
function clRowsOf_(k, id) {
  var sh = clSh_(k), last = sh.getLastRow(); if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, CL.H[k].length).getDisplayValues().filter(function (r) { return r[1] === id; });
}
function clmGet_(p, me) {
  var c = clFind_(p.id); if (!c) return { ok: false, code: 'NOTFOUND', error: 'Không thấy hồ sơ ' + hubNorm(p.id) + '.' };
  var o = {}; for (var k in c) if (k.charAt(0) !== '_') o[k] = c[k];
  o.late = c.wait === 'done' ? 0 : clLate_(c.due);
  return { ok: true, case: o, log: clRowsOf_('log', c.id).map(function (r) { return { at: r[0], step: r[2], act: r[3], by: r[4], to: r[5], cc: r[6], note: r[7] }; }),
           files: clRowsOf_('files', c.id).map(function (r) { return { at: r[0], kind: r[2], name: r[3], url: r[4], by: r[6] }; }),
           approvals: clRowsOf_('ap', c.id).map(function (r) { return { at: r[0], step: r[2], point: r[3], by: r[4], role: r[5], res: r[6], note: r[7] }; }) };
}
var CL_TXT = { ch: 120, npp: 60, by: 60, ct: 40, cust: 160, user: 200, ptype: 60, code: 80, lot: 120, exp: 40, iss: 1500, smp: 20, ltype: 80 };
function clClean_(x) {
  var o = {}; for (var k in CL_TXT) if (x[k] != null) o[k] = hubNorm(x[k]).slice(0, CL_TXT[k]);
  if (x.harm != null) o.harm = x.harm === true || x.harm === 1 || x.harm === '1' || x.harm === 'Có';
  if (x.date) o.date = clDv_(x.date);
  return o;
}
function clmCreate_(p, me) {
  if (!(me.ptl || me.ra || me.pss || me.admin)) return { ok: false, code: 'PERM', error: 'Chỉ Product Team Leader, RA MMH, MMH Sale Support tạo hồ sơ.' };
  var x = clJ_(p.c, {}) || {}, d = clClean_(x);
  if (!d.cust || !d.ptype || !d.iss) return { ok: false, code: 'INPUT', error: 'Cần khách hàng, nhóm sản phẩm và hiện tượng lỗi.' };
  var c = clCreateCore_(d, me.pic, { src: 'app' });
  if (!me.ptl) clNotify_(c, 'new', clPics_('ptl'), [], 'Hồ sơ khiếu nại mới cần phân loại', ['Có hồ sơ khiếu nại chất lượng mới, đề nghị phân loại trong ' + CL.SLA.s2 + ' ngày làm việc.'], me.pic);
  return { ok: true, case: clLight_(c), folderUrl: c.folderUrl || '' };
}
/** tạo 1 hồ sơ mới (Bước 2 · chờ PTL phân loại) — dùng cho app và Google Form CCF (RH_ClaimForm.gs) */
function clCreateCore_(d, by, extra) {
  var c;
  hubWithLock(function () {
    CL_MEM.all = null;
    var all = clAll_(), no = all.reduce(function (m, z) { return Math.max(m, +z.no || 0); }, 0) + 1;
    var date = d.date || clToday_();
    c = { sv: 2, no: no, ym: date.slice(0, 4) + date.slice(5, 7), date: date, route: 'prod', step: 2, wait: 'ptl', due: clAddWd_(clToday_(), CL.SLA.s2), ap: {}, nfile: 0, src: 'app', created: clNowS_(), createdBy: by };
    for (var k in d) c[k] = d[k];
    if (extra) for (var e in extra) c[e] = extra[e];
    c.id = 'CCF-' + date.slice(0, 4) + '-' + ('00' + no).slice(-3);
    if (c.harm) c.sev = 'Cao';
    clSave_(c, by);
  });
  try { clMakeFolder_(c); clSave_(c, by); } catch (e) { hubLog('WARN', 'clMakeFolder_', c.id, String(e)); }
  clLog_(c, 'Tiếp nhận, cấp mã ' + c.id, by, [], [], c.ch || '');
  return c;
}

function clCanAct_(c, me) {
  var w = c.wait;
  if (w === 'ptl' || w === 'hq') return me.ptl || me.admin;
  if (w === 'ra') return me.ra || me.admin;
  if (w === 'ops') return me.pss || me.admin;
  /* điểm phê duyệt: chỉ Head of Department / Director thật (Admin không tự duyệt thay) */
  if (w === 'hod') return me.hod;
  if (w === 'dir') return me.dir;
  if (w === 'hd') return (me.hod && !(c.ap || {}).hod) || (me.dir && !(c.ap || {}).dir);
  return false;
}
function clGo_(c, step, wait, days, extra) { c.step = step; c.wait = wait; c.due = clAddWd_(clToday_(), days); if (extra) for (var k in extra) c[k] = extra[k]; }
function clApRec_(c, point, me, role, res, note) { clSh_('ap').appendRow([clNowS_(), c.id, CL.STEP[c.step] || '', point, me.pic, role, res, note || '']); }

function clmAct_(p, me) {
  var op = hubNorm(p.op), out = null, note = hubNorm(p.note).slice(0, 2000);
  hubWithLock(function () {
    CL_MEM.all = null;
    var c = clFind_(p.id); if (!c) { out = { ok: false, code: 'NOTFOUND', error: 'Không thấy hồ sơ.' }; return; }
    if (hubNorm(p.ver) && +p.ver !== +c.ver) { out = { ok: false, code: 'STALE', error: 'Hồ sơ vừa được người khác cập nhật. Đã tải lại bản mới.', case: clLight_(c) }; return; }
    if (op === 'note') { clLog_(c, 'Ghi chú', me.pic, [], [], note); clSave_(c, me.pic); out = { ok: true, case: clLight_(c) }; return; }
    if (op === 'edit') {
      if (!(me.ptl || me.admin)) { out = { ok: false, code: 'PERM', error: 'Chỉ Product Team Leader sửa thông tin.' }; return; }
      var d = clClean_(clJ_(p.c, {}) || {}); for (var k in d) c[k] = d[k];
      clLog_(c, 'Sửa thông tin', me.pic, [], [], Object.keys(d).join(', ')); clSave_(c, me.pic); out = { ok: true, case: clLight_(c) }; return;
    }
    if (op === 'reopen') {
      if (!(me.ptl || me.admin) || c.wait !== 'done' || c.legacy) { out = { ok: false, code: 'PERM', error: 'Không mở lại được hồ sơ này.' }; return; }
      clGo_(c, 4, 'ptl', CL.SLA.s5, { closed: '', sent: false }); clLog_(c, 'Mở lại hồ sơ', me.pic, [], [], note); clSave_(c, me.pic); out = { ok: true, case: clLight_(c) }; return;
    }
    if (c.wait === 'done') { out = { ok: false, code: 'DONE', error: 'Hồ sơ đã đóng.' }; return; }
    if (!clCanAct_(c, me)) { out = { ok: false, code: 'PERM', error: 'Bước này đang chờ ' + (CL.WAIT[c.wait] || '') + '.' }; return; }
    out = clDo_(c, op, p, me, note);
    if (out && out.ok) { clSave_(c, me.pic); out.case = clLight_(c); }
  });
  if (out && out.ok && out._mail) { var m = out._mail; delete out._mail; (Array.isArray(m) ? m : [m]).forEach(function (x) { clNotify_(x.c, x.kind, x.to, x.cc, x.subj, x.lines, me.pic); }); }
  if (out && out.ok && out._move) { delete out._move; clMoveFolder_(clFind_(p.id) || {}); }
  return out || { ok: false, error: 'Không xử lý được.' };
}
/** chuyển trạng thái — chạy trong khoá; email gửi sau khi nhả khoá (_mail) */
function clDo_(c, op, p, me, note) {
  var S = CL.SLA, hodC = clPics_('hod'), dirC = clPics_('dir'), ptlC = clPics_('ptl'), raC = clPics_('ra'), pssC = clPics_('ops');
  var M = function (kind, to, cc, subj, lines) { return { c: c, kind: kind, to: to, cc: cc, subj: subj, lines: lines }; };
  if (op === 'classify' && c.step === 2 && c.wait === 'ptl') {
    var sev = hubNorm(p.sev), route = hubNorm(p.route) || 'prod';
    if (['Cao', 'Trung bình', 'Thấp'].indexOf(sev) < 0 || !CL.ROUTE[route]) return { ok: false, code: 'INPUT', error: 'Chọn mức độ và luồng xử lý.' };
    c.sev = sev; c.ltype = hubNorm(p.ltype).slice(0, 80) || c.ltype || ''; var old = c.route; c.route = route;
    if (route === 'prod') {
      clGo_(c, 2, 'hod', S.s2hod); clLog_(c, 'Đề xuất phân loại: ' + sev + (c.ltype ? ' · ' + c.ltype : ''), me.pic, [], [], note);
      return { ok: true, _mail: M('review', hodC, ptlC, 'Xin xác nhận phân loại', ['Product Team Leader đề xuất phân loại khiếu nại: mức độ nghiêm trọng ' + sev + (c.ltype ? ', loại lỗi ' + c.ltype : '') + '.', note ? 'Ghi chú: ' + note : '', 'Đề nghị xác nhận trong ' + S.s2hod + ' ngày làm việc.'].filter(Boolean)) };
    }
    var sop = route === 'ra' ? 'RA-SOP-001' : 'MMH-SOP-008 mục 4.1';
    var ownC = route === 'ra' ? raC : pssC; c.owner = (ownC[0] || ''); clGo_(c, 2, route, S.fwd);
    clLog_(c, 'Chuyển ' + CL.WAIT[route] + ' (' + sop + ')', me.pic, [], [], note);
    return { ok: true, _move: old !== route, _mail: M('assign', ownC, hodC.concat(dirC, ptlC), 'Chuyển xử lý theo ' + sop,
      ['Product Team Leader chuyển hồ sơ khiếu nại để xử lý theo ' + sop + (route === 'ra' ? ' (sự cố nghiêm trọng ảnh hưởng đến sức khỏe).' : ' (lỗi phát sinh tại MMH hoặc trên hàng tồn kho của nhà phân phối).'),
       note ? 'Ghi chú: ' + note : '', 'Sau khi xử lý, đề nghị báo kết quả trên Report Hub ▸ Claim để Product Team Leader lưu thông tin.'].filter(Boolean)) };
  }
  if (op === 'decide') {
    var ok = hubNorm(p.res) !== 'reject';
    if (!ok && !note) return { ok: false, code: 'INPUT', error: 'Nhập nhận xét khi trả lại.' };
    var role = (me.hod && !(c.wait === 'hd' && (c.ap || {}).hod)) ? 'Head of Department' : 'Director';
    var point = c.step === 2 ? 'Phân loại' : c.step === 3 ? 'Chuyển MANI HQ điều tra' : c.step === 4 ? 'Phương án xử lý' : c.step === 5 ? 'Đóng hồ sơ' : 'Phê duyệt';
    clApRec_(c, point, me, role, ok ? 'Đồng ý' : 'Trả lại', note);
    if (!ok) {
      clGo_(c, c.step, 'ptl', 1, { ap: {}, sent: false });
      clLog_(c, point + ': trả lại', me.pic, [], [], note);
      return { ok: true, _mail: M('return', ptlC, hodC.filter(function (x) { return !clIn_([me.pic], x); }), point + ': yêu cầu chỉnh sửa', [role + ' trả lại với nhận xét: ' + note + '.']) };
    }
    if (c.wait === 'hd') {
      c.ap = c.ap || {}; if (me.hod && !c.ap.hod) c.ap.hod = 1; else if (me.dir) c.ap.dir = 1;
      clLog_(c, point + ': ' + role + ' đồng ý', me.pic, [], [], note);
      if (!(c.ap.hod && c.ap.dir)) return { ok: true };
      c.ap = {};
      if (c.step === 3) { clGo_(c, 3, 'hq', S.s4, { hqUsed: 1, hqUp: clToday_(), hqReqDue: clAddWd_(clToday_(), S.s4ap) });
        return { ok: true, _mail: M('approved', ptlC, hodC.concat(dirC), 'Đã duyệt chuyển MANI HQ điều tra', ['Head of Department và Director đã phê duyệt chuyển MANI HQ điều tra.', 'Product Team Leader gửi đề nghị điều tra, hồ sơ cho MANI HQ trong ' + S.s4ap + ' ngày làm việc; cập nhật bên khiếu nại 10 ngày làm việc / lần.']) }; }
      clGo_(c, 4, 'ptl', S.s5, { sent: true });
      return { ok: true, _mail: M('approved', ptlC, hodC.concat(dirC), 'Phương án xử lý đã được phê duyệt', ['Phương án: ' + (c.prop || '') + '.', 'Product Team Leader thông báo kết quả cho bên khiếu nại' + (c.swap ? '; đổi hàng theo MMHSOP_005 (đề xuất xin mẫu).' : '.')]) };
    }
    if (c.step === 2) { clGo_(c, 3, 'ptl', S.s3); clLog_(c, 'Head of Department xác nhận phân loại', me.pic, [], [], note);
      return { ok: true, _mail: M('approved', ptlC, [], 'Phân loại đã được xác nhận', ['Head of Department đã xác nhận phân loại (' + (c.sev || '') + '). Chuyển Bước 3 Điều tra.']) }; }
    if (c.step === 5) { c.wait = 'done'; c.step = CL.DONE; c.closed = clToday_(); clLog_(c, 'Head of Department phê duyệt đóng hồ sơ', me.pic, [], [], note);
      return { ok: true, _mail: M('closed', ptlC, hodC.concat(dirC), 'Hồ sơ đã đóng', ['Hồ sơ khiếu nại đã được phê duyệt đóng. Product Team Leader lưu hồ sơ trong 07 ngày làm việc.']) }; }
    return { ok: false, error: 'Bước này không có phê duyệt.' };
  }
  if (op === 'investigate' && c.step === 3 && c.wait === 'ptl') {
    var k = hubNorm(p.cause), txt = note;
    if (k === 'hq') { c.cause = txt || 'Nghi lỗi sản xuất hoặc chưa xác định được nguyên nhân'; clGo_(c, 3, 'hd', S.s4ap, { ap: {} }); clLog_(c, 'Đề nghị chuyển MANI HQ điều tra', me.pic, [], [], txt);
      return { ok: true, _mail: M('review', hodC.concat(dirC), ptlC, 'Xin duyệt chuyển MANI HQ điều tra', ['Kết quả điều tra nội bộ: ' + c.cause + '.', 'Product Team Leader đánh giá và đề xuất thông báo MANI HQ điều tra (MMH-SOP-008 mục 4.2.5; gửi CCF, ảnh/video, kết quả điều tra; mẫu vật lý chỉ gửi khi MANI HQ yêu cầu). Đề nghị Head of Department và Director phê duyệt.']) }; }
    if (k === 'ops' || k === 'ra') { var o2 = c.route; c.route = k; c.cause = txt || (k === 'ops' ? 'Do lưu kho, đóng gói, giao nhận tại MMH' : 'Sự cố nghiêm trọng ảnh hưởng đến sức khỏe'); c.owner = ((k === 'ra' ? raC : pssC)[0] || ''); clGo_(c, 2, k, S.fwd);
      var sop2 = k === 'ra' ? 'RA-SOP-001' : 'MMH-SOP-008 mục 4.1'; clLog_(c, 'Chuyển ' + CL.WAIT[k] + ' (' + sop2 + ')', me.pic, [], [], txt);
      return { ok: true, _move: o2 !== k, _mail: M('assign', k === 'ra' ? raC : pssC, hodC.concat(dirC, ptlC), 'Chuyển xử lý theo ' + sop2, ['Điều tra nội bộ xác định: ' + c.cause + '.', 'Đề nghị xử lý theo ' + sop2 + ' và báo kết quả trên Report Hub ▸ Claim.']) }; }
    if (k === 'nosample' && !txt) return { ok: false, error: 'Ghi kết luận và lý do không thông báo MANI HQ.' };
    c.cause = txt || 'Do người sử dụng, bảo quản'; clGo_(c, 4, 'ptl', S.s5, { sent: false });
    clLog_(c, 'Kết luận điều tra nội bộ', me.pic, [], [], c.cause); return { ok: true };
  }
  if (op === 'hqupdate' && c.wait === 'hq') { c.hqUp = clToday_(); clLog_(c, 'Cập nhật tiến độ cho bên khiếu nại', me.pic, [], [], note); return { ok: true }; }
  if (op === 'hqsent' && c.wait === 'hq') { c.hqSent = clToday_(); clLog_(c, 'Đã gửi đề nghị điều tra cho MANI HQ', me.pic, [], [], note); return { ok: true }; }
  if (op === 'hqdone' && c.wait === 'hq') { c.hqRes = note || 'Kết luận chính thức của MANI HQ (file trong thư mục 03 MANI HQ)'; c.cause = c.hqRes; clGo_(c, 4, 'ptl', S.s5, { sent: false });
    clLog_(c, 'Nhận kết luận chính thức của MANI HQ', me.pic, [], [], note);
    if (/thu hồi|tạm dừng|cảnh báo nguy cơ/i.test(note)) return { ok: true, _mail: M('alert', hodC.concat(dirC), ptlC, 'Kết luận MANI HQ có nội dung tạm dừng / thu hồi', ['Kết luận MANI HQ: ' + note + '.', 'Theo mục 4.2.3 MMH-SOP-008: chuyển RA MMH xử lý theo RA-SOP-001.']) };
    return { ok: true }; }
  if (op === 'propose' && c.step === 4 && c.wait === 'ptl' && !c.sent) {
    if (!note) return { ok: false, code: 'INPUT', error: 'Nhập phương án xử lý.' };
    c.prop = note; c.swap = hubNorm(p.swap) === '1' ? 'Có' : ''; clGo_(c, 4, 'hd', S.s5ap, { ap: {} }); clLog_(c, 'Đề xuất phương án', me.pic, [], [], note);
    return { ok: true, _mail: M('review', hodC.concat(dirC), ptlC, 'Xin phê duyệt phương án xử lý', ['Nguyên nhân: ' + (c.cause || '') + '.', 'Phương án đề xuất: ' + note + (c.swap ? ' (có đổi hàng theo MMHSOP_005).' : '.'), 'Đề nghị phê duyệt trong ' + S.s5ap + ' ngày làm việc.']) };
  }
  if (op === 'respond' && c.step === 4 && c.wait === 'ptl' && c.sent) {
    c.resp = clToday_(); c.feedback = note; clGo_(c, 5, 'hod', S.s6); clLog_(c, 'Đã thông báo kết quả cho bên khiếu nại; đề xuất đóng hồ sơ', me.pic, [], [], note);
    return { ok: true, _mail: M('review', hodC, ptlC.concat(dirC), 'Xin phê duyệt đóng hồ sơ', ['Đã thông báo kết quả, phương án cho bên khiếu nại ngày ' + c.resp + '.', note ? 'Phản hồi của bên khiếu nại: ' + note : '', 'Đề nghị phê duyệt đóng hồ sơ trong ' + S.s6 + ' ngày làm việc.'].filter(Boolean)) };
  }
  if (op === 'report' && (c.wait === 'ra' || c.wait === 'ops')) {
    if (!note) return { ok: false, code: 'INPUT', error: 'Nhập kết quả xử lý.' };
    c.prop = note; c.wait = 'done'; c.step = CL.DONE; c.closed = clToday_(); clLog_(c, 'Báo kết quả cho Product Team Leader', me.pic, [], [], note);
    return { ok: true, _mail: M('done', ptlC, hodC.concat(dirC), 'Kết quả xử lý theo ' + (c.route === 'ra' ? 'RA-SOP-001' : 'MMH-SOP-008 mục 4.1'), ['Kết quả: ' + note + '.', 'Product Team Leader lưu thông tin khiếu nại.']) };
  }
  return { ok: false, code: 'STEP', error: 'Thao tác không hợp lệ ở bước hiện tại.' };
}

function clmUpload_(p, me) {
  var c = clFind_(p.id); if (!c) return { ok: false, code: 'NOTFOUND', error: 'Không thấy hồ sơ.' };
  if (!(me.ptl || me.ra || me.pss || me.admin)) return { ok: false, code: 'PERM', error: 'Chỉ Product Team Leader, RA MMH, MMH Sale Support tải file.' };
  var b64 = String(p.b64 || ''); if (!b64 || b64.length > CL.MAX_B64) return { ok: false, error: 'File trống hoặc quá 20 MB.' };
  var sub = Math.max(0, Math.min(CL.SUB.length - 1, +p.sub || 0)), name = hubNorm(p.name).slice(0, 150) || 'file';
  if (!c.folder) { clMakeFolder_(c); }
  var dir = clFolder_(DriveApp.getFolderById(c.folder), CL.SUB[sub]);
  var f = dir.createFile(Utilities.newBlob(Utilities.base64Decode(b64.replace(/^data:[^,]*,/, '')), hubNorm(p.mime) || 'application/octet-stream', name));
  clSh_('files').appendRow([clNowS_(), c.id, CL.SUB[sub], name, f.getUrl(), f.getId(), me.pic]);
  hubWithLock(function () { CL_MEM.all = null; var x = clFind_(c.id); x.nfile = (+x.nfile || 0) + 1; if (!x.folder) { x.folder = c.folder; x.folderUrl = c.folderUrl; } clSave_(x, me.pic); });
  return { ok: true, file: { name: name, url: f.getUrl(), kind: CL.SUB[sub] } };
}

/* ------------------------------------------------------------------ tóm tắt tháng (Key task báo cáo tháng) */
function clmMonth_(p) {
  if (!clKey_(p)) { if (hubNorm(p.tk)) { var me = clWho_(p); if (me.err) return { ok: false, code: me.code, error: me.err }; } else hubRhKeyOk(p); }
  var m = hubNorm(p.m).replace(/\D/g, '').slice(0, 6) || clToday_().replace(/-/g, '').slice(0, 6);
  var d = clMonthData_(m);
  if (hubNorm(p.save) === '1') clMonthSave_(d);
  return d;
}
function clMonthData_(m) {
  var all = clAll_().filter(function (c) { return !c.legacy || c.ym === m; }), mm = m.slice(0, 4) + '-' + m.slice(4, 6);
  var neu = all.filter(function (c) { return c.ym === m; }), closed = all.filter(function (c) { return String(c.closed || '').slice(0, 7) === mm; });
  var open = all.filter(function (c) { return c.wait !== 'done' && String(c.ym) <= m; }), late = open.filter(function (c) { return clLate_(c.due) > 0; });
  var by = {}, rt = { prod: 0, ra: 0, ops: 0 }; neu.forEach(function (c) { by[c.ptype || 'Khác'] = (by[c.ptype || 'Khác'] || 0) + 1; rt[c.route || 'prod']++; });
  var rows = all.filter(function (c) { return c.ym === m || String(c.closed || '').slice(0, 7) === mm || (c.wait !== 'done' && String(c.ym) <= m); })
    .sort(function (a, b) { return (+a.no || 0) - (+b.no || 0); });
  var stt = function (c) { return c.wait === 'done' ? 'Đã đóng ' + clDmy_(c.closed) : (CL.STEP[c.step] || '') + ' · chờ ' + (CL.WAIT[c.wait] || '') + (clLate_(c.due) ? ' · quá hạn ' + clLate_(c.due) + ' ngày' : ''); };
  var label = m.slice(4, 6) + '/' + m.slice(0, 4), byS = Object.keys(by).map(function (k) { return k + ' ' + by[k]; }).join(', ');
  var L = [];
  L.push('Tháng ' + label + ': tiếp nhận ' + neu.length + ' khiếu nại mới' + (byS ? ' (' + byS + ')' : '') + '; đã đóng ' + closed.length + ' hồ sơ; đang xử lý ' + open.length + ' hồ sơ' + (late.length ? ', trong đó ' + late.length + ' hồ sơ quá hạn' : '') + '.');
  if (neu.length) L.push('Phân luồng hồ sơ mới: Product (MMH-SOP-008) ' + rt.prod + ' · RA MMH (RA-SOP-001) ' + rt.ra + ' · Giao hàng · MMH Sale Support (MMH-SOP-008 4.1) ' + rt.ops + '.');
  var hq = open.filter(function (c) { return c.wait === 'hq'; }); if (hq.length) L.push('Chờ MANI HQ kết luận: ' + hq.map(function (c) { return c.id; }).join(', ') + '.');
  L.push('');
  rows.forEach(function (c, i) { L.push((i + 1) + '. ' + c.id + ' · ' + (c.cust || '') + ' · ' + (c.ptype || '') + ' ' + (c.code || '') + ': ' + (c.iss || '') + (c.sev ? ' [' + c.sev + ']' : '') + ' ⇒ ' + stt(c) + (c.prop ? ' · ' + c.prop : (c.cause ? ' · ' + c.cause : ''))); });
  var nx = open.map(function (c) { return c.id + ': ' + (c.wait === 'hq' ? 'theo dõi kết luận MANI HQ, cập nhật bên khiếu nại 10 ngày làm việc / lần' : 'hoàn thành ' + String(CL.STEP[c.step] || '').toLowerCase()); });
  if (nx.length) { L.push(''); L.push('Kế hoạch tháng sau:'); nx.forEach(function (s) { L.push('- ' + s); }); }
  return { ok: true, m: m, counts: { total: rows.length, neu: neu.length, closed: closed.length, open: open.length, late: late.length, route: rt, by: by },
           text: L.join('\n'), rows: rows.map(clLight_) };
}
function clDmy_(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] : ''; }
function clMonthSave_(d) {
  var sh = clSh_('mon'), last = sh.getLastRow(), row = 0;
  if (last >= 2) sh.getRange(2, 1, last - 1, 1).getDisplayValues().forEach(function (r, i) { if (r[0] === d.m) row = i + 2; });
  var vals = ["'" + d.m, d.counts.neu, d.counts.closed, d.counts.open, d.counts.late, JSON.stringify(d.counts.by), JSON.stringify(d.counts.route), d.text, clNowS_()];
  if (row) sh.getRange(row, 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals);
}

/* ------------------------------------------------------------------ nhắc quá hạn (hwWarm) */
/** 18/12/2026: báo cáo tháng là nội bộ (không gửi MANI HQ) ⇒ đổi tên thư mục cũ 1 lần (Script Property CLM_RF2). */
function clRfFix_() {
  var P = PropertiesService.getScriptProperties(); if (P.getProperty('CLM_RF2')) return;
  try { var it = clRoot_().getFoldersByName('4. Báo cáo hàng tháng MANI HQ'); while (it.hasNext()) it.next().setName(CL.RF.mon); P.setProperty('CLM_RF2', clNowS_()); } catch (e) {}
}
/** 19/12/2026: MMH-SOP-008 bản chốt ⇒ đổi tên thư mục 1 + 3 (tên của v1.0 / v1.1) 1 lần (Script Property CLM_RF4). */
function clRfFix3_() {
  var P = PropertiesService.getScriptProperties(); if (P.getProperty('CLM_RF4')) return;
  try {
    var root = clRoot_();
    [['3. Operations (MMHSOP_002)', CL.RF.ops], ['3. Purchasing & Sales Support (MMHSOP_002)', CL.RF.ops], ['1. Product (MMHSOP_008)', CL.RF.prod]].forEach(function (x) {
      var it = root.getFoldersByName(x[0]); while (it.hasNext()) it.next().setName(x[1]);
    });
    P.setProperty('CLM_RF4', clNowS_());
  } catch (e) {}
}
function clmTick_(o) {
  if (PropertiesService.getScriptProperties().getProperty('CLM_SETUP')) { clRfFix_(); clRfFix3_(); }
  o = o || {};
  var P = PropertiesService.getScriptProperties(), now = new Date(), day = clIso_(now), h = +Utilities.formatDate(now, clTz_(), 'H');
  if (!o.force) {
    if (P.getProperty('CLM_OFF') === '1' || !clWd_(clPd_(day)) || h < 7 || h >= 10 || P.getProperty('CLM_TICK_DAY') === day) return { skip: 1 };
    if (!P.getProperty('CLM_SETUP')) return { skip: 'setup' };
    P.setProperty('CLM_TICK_DAY', day);
  }
  var list = clAll_().filter(function (c) { return !c.legacy && c.wait !== 'done'; }), out = { ok: true, dry: !!o.dry, late: [], hq: [] };
  var hodC = clPics_('hod');
  list.forEach(function (c) {
    var n = clLate_(c.due);
    if (n > 0) {
      var to = c.wait === 'hd' ? [].concat(!(c.ap || {}).hod ? clPics_('hod') : [], !(c.ap || {}).dir ? clPics_('dir') : []) : c.wait === 'hq' ? clPics_('ptl') : clPics_(c.wait);
      out.late.push(c.id + ' · ' + (CL.STEP[c.step] || '') + ' · chờ ' + (CL.WAIT[c.wait] || '') + ' · ' + n + ' ngày');
      if (!o.dry) clNotify_(c, 'remind', to, hodC.filter(function (x) { return !clIn_(to, x); }), 'Quá hạn ' + n + ' ngày làm việc ở bước ' + (CL.STEP[c.step] || ''),
        ['Hồ sơ khiếu nại đã quá hạn ' + n + ' ngày làm việc ở bước ' + (CL.STEP[c.step] || '') + ' (hạn ' + c.due + ').', 'Đề nghị xử lý hoặc cập nhật tình hình trên Report Hub ▸ Claim.'], 'Hệ thống');
    }
    if (c.wait === 'hq' && c.hqUp && clLate_(clAddWd_(c.hqUp, CL.SLA.hqUp)) > 0) {
      out.hq.push(c.id);
      if (!o.dry) clNotify_(c, 'remind', clPics_('ptl'), [], 'Cập nhật tiến độ cho bên khiếu nại', ['Đã quá 10 ngày làm việc chưa cập nhật tiến độ điều tra cho bên khiếu nại (lần cuối ' + c.hqUp + ').'], 'Hệ thống');
    }
  });
  if (!o.dry) P.setProperty('CLM_TICK_LAST', JSON.stringify({ at: clNowS_(), late: out.late.length, hq: out.hq.length }));
  return out;
}

/* ------------------------------------------------------------------ dựng sheet / thư mục, chép dữ liệu cũ */
function clmSetup_(p) {
  if (!clKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var op = hubNorm(p.op) || 'status', P = PropertiesService.getScriptProperties(), out = { ok: true, op: op };
  var ss = clBook_(); out.book = ss.getName(); out.sheets = ss.getSheets().map(function (s) { return s.getName(); });
  try { out.root = clRoot_().getName(); } catch (e) { out.rootErr = String(e); }
  out.setup = P.getProperty('CLM_SETUP') || ''; out.tick = P.getProperty('CLM_TICK_LAST') || '';
  if (op === 'status') { out.cases = ss.getSheetByName(CL.T.cases) ? clAll_().length : 0; out.roles = clRoles_();
    out.users = rhUsers().filter(function (u) { return u.active; }).map(function (u) { return u.pic + ' · ' + u.level + (u.admin ? ' · admin' : '') + ' · ' + (u.dept || ''); }); return out; }
  if (out.setup || op === 'run') { clRfFix_(); clRfFix3_(); }
  if (op === 'run') {
    ['cases', 'ap', 'log', 'files', 'mon'].forEach(function (k) { clSh_(k); });
    var root = clRoot_(); Object.keys(CL.RF).forEach(function (k) { clFolder_(root, CL.RF[k]); });
    P.setProperty('CLM_SETUP', clNowS_()); out.made = true;
  }
  if (op === 'run' || op === 'migrate' || op === 'migratedry') out.migrate = clMigrate_(op === 'migratedry');
  return out;
}
/** CUSTOMER FEED BACK (hàng 5 trở đi: B No. · C NPP · D Tháng · E Ngày · F Loại · G Tên · H Liên hệ · I Nhóm SP · J Mã · K Lô · L Ảnh · M Lỗi · N PIC ·
 *  O Đổi hàng · P Report/Email · Q Ngày report · R Report · S Note · T Feedback · U Tên thư mục · V Link thư mục) ⇒ CLAIM CASES (đã đóng, nguồn "cũ") */
function clMigrate_(dry) {
  var ss = clBook_(), old = ss.getSheetByName(CL.OLD); if (!old) return { error: 'Không thấy sheet ' + CL.OLD };
  var last = old.getLastRow(); if (last < 5) return { n: 0 };
  var rg = old.getRange(5, 2, last - 4, 21), V = rg.getValues(), RT = rg.getRichTextValues();
  var have = {}; clAll_().forEach(function (c) { if (c.legacy) have[+c.no] = 1; });
  var add = [];
  V.forEach(function (r, i) {
    var no = parseInt(r[0], 10); if (!no || have[no] || !hubNorm(r[5]) && !hubNorm(r[11])) return;
    var date = clDv_(r[3]), ym = String(r[2] || '').replace(/\D/g, '').slice(0, 6) || (date ? date.slice(0, 4) + date.slice(5, 7) : '');
    var link = ''; try { link = RT[i][20] && RT[i][20].getLinkUrl() || RT[i][19] && RT[i][19].getLinkUrl() || ''; } catch (e) {}
    var c = { id: 'CCF-' + (ym.slice(0, 4) || '0000') + '-' + ('00' + no).slice(-3), no: no, ym: ym, date: date, ch: 'CCF (Google Form)', npp: hubNorm(r[1]), by: hubNorm(r[12]),
      ct: hubNorm(r[4]), cust: hubNorm(r[5]), user: hubNorm(r[6]), ptype: hubNorm(r[7]), code: hubNorm(r[8]), lot: hubNorm(r[9]), iss: hubNorm(r[11]),
      route: 'prod', step: CL.DONE, wait: 'done', sv: 2, swap: /yes|có/i.test(hubNorm(r[13])) ? 'Có' : '', prop: hubNorm(r[13]) ? 'Đổi hàng: ' + hubNorm(r[13]) : '',
      cause: hubNorm(r[16]) || hubNorm(r[14]).split('\n')[0], feedback: hubNorm(r[18]), closed: clDv_(r[15]), resp: clDv_(r[15]),
      folderUrl: link, src: 'cũ (CUSTOMER FEED BACK hàng ' + (i + 5) + ')', legacy: 1, owner: hubNorm(r[12]) };
    add.push(c);
  });
  if (dry) return { n: add.length, sample: add.slice(0, 3).map(function (c) { return c.id + ' · ' + c.cust + ' · ' + c.ptype; }) };
  hubWithLock(function () { CL_MEM.all = null; clAll_(); add.forEach(function (c) { clSave_(c, 'Chép từ CUSTOMER FEED BACK'); }); });
  return { n: add.length };
}
