/* ════════ KpiNewMember.gs — v0.1 (25/12/2026) — KPI cho nhân sự mới, chép theo một đồng nghiệp ════════
   ?action=nmKpi&key=<8 ký tự cuối ID file KPI>&op=look&sheet=<tên>[&q=<chữ cần tìm, cách |>][&n=<số dòng quanh>][&cols=<số cột>]
   look = CHỈ ĐỌC cấu trúc: công thức + chữ; SỐ bị che thành "#" (nhật ký GitHub công khai). op=sheets = tên sheet + số dòng / cột. */
function nmKpiApi_(p) {
  if (String(p.key || '') !== 'SI5mBkx0') return { ok: false, error: 'key' };
  var ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(KTD.KEY), op = String(p.op || 'sheets');
  if (op === 'sheets') return { ok: true, sheets: ss.getSheets().map(function (s) { return [s.getName(), s.getLastRow(), s.getLastColumn(), s.isSheetHidden() ? 1 : 0]; }) };
  if (op !== 'look') return { ok: false, error: 'op' };
  var sh = ss.getSheetByName(String(p.sheet || '')); if (!sh) return { ok: false, error: 'sheet' };
  var nc = Math.min(+p.cols || 14, sh.getLastColumn()), nr = Math.min(sh.getLastRow(), 700), rg = sh.getRange(1, 1, nr, nc), V = rg.getValues(), F = rg.getFormulas(), out = [], want = {};
  var q = String(p.q || '').split('|').filter(String), n = +p.n || 0, head = p.head === undefined ? 5 : +p.head, i;
  for (i = 0; i < Math.min(head, nr); i++) want[i] = 1;
  V.forEach(function (r, i) { if (q.length && r.some(function (x) { return q.indexOf(String(x).trim()) >= 0; })) for (var k = Math.max(0, i - n); k <= Math.min(nr - 1, i + n); k++) want[k] = 1; });
  Object.keys(want).map(Number).sort(function (a, b) { return a - b; }).forEach(function (i) {
    var o = {}; V[i].forEach(function (v, j) {
      var f = F[i][j], c = kscColL_(j + 1);
      if (f) o[c] = f.slice(0, 260); else if (v === '' || v === null) return;
      else if (typeof v === 'number') o[c] = '#'; else if (v instanceof Date) o[c] = 'ngày'; else o[c] = /@/.test(String(v)) ? '…@…' : String(v).slice(0, 60);
    });
    out.push([i + 1, o]);
  });
  return { ok: true, sheet: sh.getName(), rows: nr, cols: sh.getLastColumn(), arr: out };
}
