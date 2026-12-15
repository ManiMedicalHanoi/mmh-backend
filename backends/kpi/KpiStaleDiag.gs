/* ════════════════ CHẨN ĐOÁN Ô ACTUAL LỆCH NGUỒN — 15/12/2026 ════════════════
   Bối cảnh: từ 08/12/2026 15:34 tab "3. Detail KPI" bị khoá với tài khoản chạy máy chủ ⇒ mọi lượt đồng bộ báo "ghi n ô"
   nhưng Google không lưu. Lệnh này tính lại từng nguồn như lượt đồng bộ thường, KHÔNG ghi vào 3. Detail KPI (cờ KSC_DRY
   trong kscWrite_), liệt kê ô có số tính được khác số đang có ⇒ tab ẩn "_STALE_DIAG" của file KPI (kho công khai ⇒
   không trả số liệu qua web, chỉ trả số đếm).
   ?action=staleDiag&key=<8 ký tự cuối ID file KPI>&src=<danh sách nguồn, cách dấu phẩy; trống = mọi nguồn>[&reset=1]
   nguồn: turnover · training · kbi · mkt · moff · bo · th_surg · th_dent · crm:dental · crm:surgical · crm:eyeless · crm:thai · crm:thaid
   reset=1 ⇒ xoá tab trước khi ghi; không có ⇒ thay dòng của các nguồn vừa chạy. */
var KSC_DRY = null;
function kscStaleDiag_(p) {
  var KEY = '1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0';
  if (String(p.key || '') !== KEY.slice(-8)) return { ok: false, error: 'key' };
  var ss = SpreadsheetApp.openById(KEY), ctx = kscCtx_(ss), L = ctx.L;
  var all = ['turnover', 'training', 'kbi', 'mkt', 'moff', 'bo', 'th_surg', 'th_dent', 'crm:dental', 'crm:surgical', 'crm:eyeless', 'crm:thai', 'crm:thaid'];
  var srcs = String(p.src || '').split(',').map(function (s) { return s.trim(); }).filter(String);
  if (!srcs.length) srcs = all;
  var cName = L.H['detail kpi'], cMem = L.H['members involved'], rows = [], res = {}, t0 = Date.now();
  srcs.forEach(function (src) {
    if (Date.now() - t0 > 270000) { res[src] = 'bỏ qua (hết giờ)'; return; }
    KSC_DRY = [];
    var r;
    try {
      if (src === 'turnover') r = kscTurnover_(ctx, 'diag');
      else if (src === 'training') r = kscTraining_(ctx, 'diag');
      else if (/^crm:/.test(src)) r = kscCrm_(ctx, src.slice(4), 'diag');
      else if (src === 'mkt') r = kscMkt_(ctx, 'diag');
      else if (src === 'kbi') r = kscKbi_(ctx, 'diag');
      else if (src === 'moff') r = kscMoff_(ctx, 'diag');
      else if (src === 'bo') r = kscBo_(ctx, 'diag');
      else if (src === 'th_surg' || src === 'th_dent') r = kscThev_(ctx, src, 'diag');
      else r = { status: 'error', msg: 'nguồn lạ' };
    } catch (e) { r = { status: 'error', msg: String(e && e.message || e) }; }
    var d = KSC_DRY; KSC_DRY = null;
    res[src] = (r && r.status === 'error' ? 'LỖI ' + r.msg : d.length + ' ô lệch');
    d.forEach(function (x) {
      var ri = L.rows[x[1]];
      rows.push([x[0], x[1], ri != null && cName != null ? L.V[ri][cName] : '', ri != null && cMem != null ? L.V[ri][cMem] : '', String(x[2]), x[3], x[4],
                 (typeof x[3] === 'number' && typeof x[4] === 'number') ? x[4] - x[3] : '']);
    });
  });
  var sh = ss.getSheetByName('_STALE_DIAG'), H = ['Nguồn', 'KPI Code', 'Detail KPI', 'Members involved', 'Tháng', 'Đang có trong 3. Detail KPI', 'Máy chủ tính được', 'Chênh'];
  if (!sh) { sh = ss.insertSheet('_STALE_DIAG'); try { sh.hideSheet(); } catch (eH) {} }
  var keep = [];
  if (p.reset !== '1' && sh.getLastRow() >= 2) keep = sh.getRange(2, 1, sh.getLastRow() - 1, H.length).getValues().filter(function (r) { return r[0] && srcs.indexOf(String(r[0])) < 0; });
  sh.clearContents();
  var out = [H].concat(keep, rows);
  sh.getRange(1, 1, out.length, H.length).setValues(out);
  sh.getRange(1, 10).setValue('Chạy lúc ' + Utilities.formatDate(new Date(), KSC.TZ, 'dd/MM/yyyy HH:mm'));
  return { ok: true, sources: res, rows: rows.length, total: out.length - 1, sec: Math.round((Date.now() - t0) / 1000) };
}
