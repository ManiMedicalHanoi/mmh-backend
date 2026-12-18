/**
 * ============================================================================
 *  RH_ClaimForm.gs — Google Form CCF ("CLAIM FORM _ MANI PRODUCT") ⇒ hồ sơ Claim (18/12/2026, người dùng yêu cầu)
 * ----------------------------------------------------------------------------
 *  Đọc file câu trả lời của Form (Script Property CLAIM_FORM_SHEET, mặc định CLF.SHEET) — CHỈ ĐỌC, không sửa file đó.
 *  Mỗi câu trả lời MỚI ⇒ 1 hồ sơ ở Bước 2 (chờ Product Team Leader phân loại), Kênh "CCF (Google Form)", Nguồn "form",
 *  ảnh / file đính kèm của câu trả lời chép vào thư mục "01 CCF, ảnh, video" của hồ sơ + email / chuông tới PTL.
 *  Cột câu trả lời dò theo TỪ KHOÁ trong tiêu đề (Form thêm / đổi thứ tự câu hỏi vẫn chạy).
 *  Chống trùng: khoá câu trả lời = dấu thời gian + họ tên + SĐT (c.formKey); lần chạy đầu chỉ ghi nhận câu trả lời có sẵn (không tạo hồ sơ).
 *  Chạy: hwWarm ▸ clfTick_ (≤ 1 lần / 10 phút, khi đã dựng hệ thống Claim; tắt: Script Property CLF_OFF = 1).
 *  Lệnh: clmForm {key = 8 ký tự cuối Script ID, op: status | dry | sync | use (sheet=<id file câu trả lời>) | reset}.
 * ============================================================================
 */
var CLF = {
  SHEET: '1RoVxkgVtVCB-M6NvIANb47yAOtGzWCd2MGKNlNBp55A',
  /* [khoá, regex tiêu đề] — thứ tự quan trọng: câu đầu khớp thì nhận */
  MAP: [
    ['ts', /^(timestamp|dấu thời gian)/i],
    ['phone', /sđt|số điện thoại|contact number|phone/i],
    ['name', /họ tên|your name/i],
    ['npp', /công ty|đại lý.*:|company\/dealer|you are from/i],
    ['cust', /khách hàng của|your customer is/i],
    ['date', /ngày .*nhận được|date you received/i],
    ['ptype', /loại sản phẩm|type of product/i],
    ['code', /cụ thể hơn về sản phẩm|specific information about the product|mã sản phẩm/i],
    ['lot', /số lot|số lô|lot number/i],
    ['when', /khi nào|when the customer/i],
    ['iss', /phản hồi cụ thể|specific feedback|hiện tượng/i],
    ['swap', /đổi trả|exchange or return/i],
    ['files', /ảnh|hình|video|tải lên|upload|đính kèm|attach/i],
    ['note', /thông tin bổ sung|additional information/i]
  ],
  PT: [[/chỉ|suture/i, 'Sutures'], [/dao|knife/i, 'Knife'], [/manipler|ghim/i, 'Manipler'], [/kìm|forcep/i, 'Micro Forceps'],
       [/móc|hook/i, 'Trabeculotomy Hook'], [/trâm|file|jizai|endo/i, 'Endo file'], [/khoan|bur/i, 'Burs'], [/composite/i, 'Composite'],
       [/bond|keo dán/i, 'Bond'], [/tẩy trắng|bleach/i, 'Bleaching']],
  EVERY_MIN: 10, MAX_FILES: 10
};

function clfSheetId_() { return PropertiesService.getScriptProperties().getProperty('CLAIM_FORM_SHEET') || CLF.SHEET; }
function clfRead_() {
  /* tab Form đang ghi (Sheet.getFormUrl) ⇒ ưu tiên; không có ⇒ tab tên "Form Responses / Câu trả lời" mới nhất ⇒ tab đầu */
  var ss = SpreadsheetApp.openById(clfSheetId_()), S = ss.getSheets(), sh = S[0], tabUrl = '';
  for (var i = S.length - 1; i >= 0; i--) if (/form responses|câu trả lời/i.test(S[i].getName())) { sh = S[i]; break; }
  for (var j = 0; j < S.length; j++) { var u = ''; try { u = S[j].getFormUrl ? S[j].getFormUrl() || '' : ''; } catch (e) {} if (u) { sh = S[j]; tabUrl = u; break; } }
  var last = sh.getLastRow(), lc = Math.max(sh.getLastColumn(), 1);
  var H = sh.getRange(1, 1, 1, lc).getDisplayValues()[0], V = last >= 2 ? sh.getRange(2, 1, last - 1, lc).getValues() : [];
  var col = {};
  H.forEach(function (h, j) {
    h = String(h || '');
    for (var m = 0; m < CLF.MAP.length; m++) {
      var k = CLF.MAP[m][0];
      if (CLF.MAP[m][1].test(h)) { if (col[k] == null) col[k] = j; break; }
    }
  });
  var formUrl = tabUrl; if (!formUrl) try { formUrl = ss.getFormUrl() || ''; } catch (e) {}
  return { ss: ss, sh: sh, H: H, V: V, col: col, formUrl: formUrl };
}
function clfVal_(r, col, k) { return col[k] == null ? '' : r[col[k]]; }
function clfKey_(r, col) {
  var ts = clfVal_(r, col, 'ts'), t = ts instanceof Date ? ts.getTime() : hubNorm(ts);
  return t + '|' + hubKeyV(clfVal_(r, col, 'name')) + '|' + String(clfVal_(r, col, 'phone')).replace(/\D/g, '');
}
function clfPtype_(s) { s = hubNorm(s); for (var i = 0; i < CLF.PT.length; i++) if (CLF.PT[i][0].test(s)) return CLF.PT[i][1]; return 'Khác'; }
function clfCt_(s) { s = hubNorm(s); return /bệnh viện|bv |hospital|trung tâm|ttyt/i.test(s) ? 'Hospital' : /đại lý|dealer|npp|công ty/i.test(s) ? 'Dealer' : /phòng khám|nha khoa|clinic|cá nhân/i.test(s) ? 'Private' : ''; }
/** 1 dòng câu trả lời ⇒ dữ liệu hồ sơ (clClean_) */
function clfCase_(r, col) {
  var g = function (k) { var v = clfVal_(r, col, k); return v instanceof Date ? v : hubNorm(v); };
  var pt = g('ptype'), det = g('code'), when = g('when'), iss = g('iss'), note = g('note'), swap = g('swap');
  var iss2 = [iss, when ? 'Thời điểm gặp sự cố: ' + when : '', swap ? 'Khách yêu cầu đổi trả: ' + swap : '', note ? 'Thông tin bổ sung: ' + note : ''].filter(Boolean).join('\n');
  var ts = g('ts');
  var d = clClean_({ ch: 'CCF (Google Form)', npp: g('npp'), by: g('name'), ct: clfCt_(g('cust')), cust: g('cust') || g('npp'),
    user: [g('name'), g('phone')].filter(Boolean).join(' · '), ptype: clfPtype_(pt + ' ' + det), code: [pt, det].filter(Boolean).join(' · '),
    lot: g('lot'), iss: iss2 || '(chưa ghi hiện tượng)', date: g('date') || (ts instanceof Date ? ts : '') });
  if (!d.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) d.date = ts instanceof Date ? clIso_(ts) : clToday_();
  return d;
}
function clfFileIds_(v) {
  var out = [], re = /(?:id=|\/d\/)([\w-]{20,})/g, m; v = String(v || '');
  while ((m = re.exec(v))) out.push(m[1]);
  return out.slice(0, CLF.MAX_FILES);
}
/** chép file đính kèm của câu trả lời vào "01 CCF, ảnh, video" + ghi CLAIM FILES */
function clfCopyFiles_(c, ids) {
  if (!ids.length || !c.folder) return 0;
  var n = 0, dir; try { dir = clFolder_(DriveApp.getFolderById(c.folder), CL.SUB[0]); } catch (e) { return 0; }
  ids.forEach(function (id) {
    try {
      var f = DriveApp.getFileById(id), cp = f.makeCopy(f.getName(), dir);
      clSh_('files').appendRow([clNowS_(), c.id, CL.SUB[0], cp.getName(), cp.getUrl(), cp.getId(), 'Google Form']); n++;
    } catch (e) { hubLog('WARN', 'clfCopyFiles_', c.id + ' ' + id, String(e)); }
  });
  return n;
}
function clfSeen_() { return clJ_(PropertiesService.getScriptProperties().getProperty('CLF_SEEN') || '', null); }
/** đồng bộ: o.dry = chỉ liệt kê */
function clfSync_(o) {
  o = o || {};
  var P = PropertiesService.getScriptProperties(), R = clfRead_(), seen = clfSeen_(), out = { ok: true, dry: !!o.dry, rows: R.V.length, made: [], skip: 0 };
  if (R.formUrl) P.setProperty('CLF_FORM_URL', R.formUrl);
  if (R.col.ts == null || R.col.iss == null && R.col.ptype == null) return { ok: false, error: 'Không nhận ra cột câu trả lời (cần Dấu thời gian + Phản hồi / Loại sản phẩm).', header: R.H };
  var keys = R.V.map(function (r) { return clfKey_(r, R.col); });
  if (!seen) {   /* lần đầu: ghi nhận câu trả lời có sẵn (đã chép từ CUSTOMER FEED BACK), không tạo hồ sơ */
    out.first = true; out.marked = keys.length;
    if (!o.dry) P.setProperty('CLF_SEEN', JSON.stringify({ at: clNowS_(), since: Date.now(), keys: keys.slice(-400) }));
    return out;
  }
  /* câu trả lời gửi TRƯỚC lần chạy đầu (vd. khi nối lại Form, Google chép lại cả câu trả lời cũ) ⇒ chỉ ghi nhận, không tạo hồ sơ */
  var since = +seen.since || 0;
  var have = {}; (seen.keys || []).forEach(function (k) { have[k] = 1; });
  clAll_().forEach(function (c) { if (c.formKey) have[c.formKey] = 1; });
  R.V.forEach(function (r, i) {
    var k = keys[i]; if (!hubNorm(clfVal_(r, R.col, 'ts')) && !(clfVal_(r, R.col, 'ts') instanceof Date)) return;
    if (have[k]) { out.skip++; return; }
    var tsv = clfVal_(r, R.col, 'ts');
    if (since && tsv instanceof Date && tsv.getTime() < since - 3600000) { have[k] = 1; out.old = (out.old || 0) + 1; return; }
    var d = clfCase_(r, R.col), ids = clfFileIds_(clfVal_(r, R.col, 'files'));
    if (o.dry) { out.made.push({ row: i + 2, cust: d.cust, npp: d.npp, ptype: d.ptype, code: d.code, lot: d.lot, files: ids.length }); return; }
    var c = clCreateCore_(d, 'Google Form', { src: 'form', formKey: k, formRow: i + 2 });
    var nf = clfCopyFiles_(c, ids); if (nf) { c.nfile = (+c.nfile || 0) + nf; clSave_(c, 'Google Form'); }
    clNotify_(c, 'new', clPics_('ptl'), [], 'CCF mới từ Google Form cần phân loại',
      ['Có CCF mới gửi qua Google Form, hệ thống đã cấp mã ' + c.id + '.', 'Đề nghị kiểm tra thông tin và phân loại trong ' + CL.SLA.s2 + ' ngày làm việc.'], 'Google Form');
    have[k] = 1; out.made.push(c.id);
  });
  if (!o.dry) {
    var all = Object.keys(have).filter(function (k) { return keys.indexOf(k) >= 0; });
    P.setProperty('CLF_SEEN', JSON.stringify({ at: clNowS_(), since: since || Date.now(), keys: all.slice(-400) }));
    P.setProperty('CLF_LAST', JSON.stringify({ at: clNowS_(), rows: R.V.length, made: out.made.length }));
  }
  return out;
}
/** hwWarm — mỗi 10 phút; chỉ mở file câu trả lời khi số dòng đổi (đệm 10 phút) */
function clfTick_() {
  var P = PropertiesService.getScriptProperties(), sc = CacheService.getScriptCache();
  if (P.getProperty('CLF_OFF') === '1' || !P.getProperty('CLM_SETUP')) return { skip: 1 };
  if (sc.get('clf:t')) return { skip: 'wait' };
  sc.put('clf:t', '1', CLF.EVERY_MIN * 60);
  try { var r = clfSync_({}); return { rows: r.rows, made: (r.made || []).length, first: r.first ? 1 : 0, err: r.error || '' }; }
  catch (e) { hubLog('WARN', 'clfTick_', '', String(e)); return { err: String(e) }; }
}
function clmForm_(p) {
  var op = hubNorm(p.op) || 'status', P = PropertiesService.getScriptProperties();
  if (op === 'use') { var id = hubNorm(p.sheet); if (!/^[\w-]{25,}$/.test(id)) return { ok: false, error: 'Thiếu sheet=<id file câu trả lời>.' };
    P.setProperty('CLAIM_FORM_SHEET', id); P.deleteProperty('CLF_SEEN'); op = 'status'; }
  if (op === 'reset') { P.deleteProperty('CLF_SEEN'); return { ok: true, reset: true }; }
  if (op === 'sync') return clfSync_({});
  if (op === 'dry') return clfSync_({ dry: true });
  var out = { ok: true, sheet: clfSheetId_(), seen: (clfSeen_() || {}).at || '', last: P.getProperty('CLF_LAST') || '', off: P.getProperty('CLF_OFF') === '1' };
  try {
    var R = clfRead_(); out.title = R.ss.getName(); out.tab = R.sh.getName(); out.rows = R.V.length; out.formUrl = R.formUrl;
    out.cols = {}; for (var k in R.col) out.cols[k] = R.col[k] + ': ' + String(R.H[R.col[k]]).split('\n')[0].slice(0, 60);
    out.miss = CLF.MAP.map(function (m) { return m[0]; }).filter(function (k) { return R.col[k] == null; });
    if (R.V.length) { var lr = R.V[R.V.length - 1], ts = clfVal_(lr, R.col, 'ts'); out.lastAt = ts instanceof Date ? Utilities.formatDate(ts, clTz_(), 'yyyy-MM-dd HH:mm') : String(ts); }
    try { out.updated = Utilities.formatDate(DriveApp.getFileById(out.sheet).getLastUpdated(), clTz_(), 'yyyy-MM-dd HH:mm'); } catch (e) {}
  } catch (e) { out.readErr = String(e); }
  try {   /* các Google Form khác có tên giống (để biết Form đang ghi vào đâu) */
    var it = DriveApp.searchFiles("mimeType = 'application/vnd.google-apps.form' and (title contains 'CLAIM' or title contains 'Claim' or title contains 'CCF' or title contains 'khiếu nại')"), L = [];
    while (it.hasNext() && L.length < 10) { var f = it.next(); L.push(f.getName() + ' · ' + f.getId() + ' · sửa ' + Utilities.formatDate(f.getLastUpdated(), clTz_(), 'yyyy-MM-dd')); }
    out.forms = L;
    var it2 = DriveApp.searchFiles("mimeType = 'application/vnd.google-apps.spreadsheet' and title contains 'CLAIM FORM'"), L2 = [];
    while (it2.hasNext() && L2.length < 10) { var g = it2.next(); L2.push(g.getName() + ' · ' + g.getId() + ' · sửa ' + Utilities.formatDate(g.getLastUpdated(), clTz_(), 'yyyy-MM-dd')); }
    out.sheets = L2;
  } catch (e) { out.searchErr = String(e); }
  return out;
}
