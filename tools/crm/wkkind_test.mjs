// Thử MMH_WkKind.gs (loại việc con, cột riêng cuối sheet WEEKLY) với mã đầy đủ của marketing + backoffice, Sheet giả, dữ liệu bịa. Chạy: node tools/crm/wkkind_test.mjs
import fs from 'node:fs'; import { ctx, ROOT } from './gas_ctx.mjs';
let bad = 0; const ok = (n, v, x) => { if (!v) { bad++; console.log('❌', n, x === undefined ? '' : JSON.stringify(x)); } else console.log('✅', n); };
ok('hai bản giống hệt nhau', fs.readFileSync(ROOT + '/backends/marketing/MMH_WkKind.gs', 'utf8') === fs.readFileSync(ROOT + '/backends/backoffice/MMH_WkKind.gs', 'utf8'));
for (const dir of ['marketing', 'backoffice']) {
  const { c, book, run } = ctx(dir); book.getSpreadsheetTimeZone = () => 'Asia/Ho_Chi_Minh';
  const W = book.insertSheet('W'), hr = run('WEEKLY_HEADER_ROW'), r0 = run('WEEKLY_DATA_ROW'); W.mc = 27; W.getLastColumn = function () { let m = 0; this.d.forEach(r => (r || []).forEach((x, i) => { if (x !== '' && x != null) m = Math.max(m, i); })); return m; };
  const P = Object.getPrototypeOf(W.getRange(1, 1)); P.setNote = P.copyFormatToRange = P.copyTo = function () { return this; }; P.getFormulas = P.getFormulasR1C1 = function () { return Array.from({ length: this.h }, () => Array(this.w).fill('')); }; P.getFormula = () => '';
  const row = (no, key, sub, pic, st) => { const r = []; r[2] = no; r[5] = sub ? '' : 'Marketing-Event'; r[6] = key; r[7] = sub; r[8] = pic; r[14] = st; r[15] = 0; return r; };
  W.d[hr] = []; W.d[hr][2] = 'No.'; W.d[hr][27] = 'Giờ làm (từ – đến)';
  W.d[r0] = row('1', 'Sự kiện thử', '', 'A', 'To Do'); W.d[r0 + 1] = row('1.1', '', 'Thiết kế standee', 'A', 'To Do'); W.d[r0 + 2] = row('1.2', '', 'Gửi đồ', 'B', 'To Do');
  run('shWeekly = function(){ return book.getSheetByName("W"); }; resolveRow = function(sh, p){ return rowByNo(sh, p.no); };');
  const rd = () => run('readWeeklyRaw()'), after = (a, p, o) => { c.__a = [a, p, o]; run('wkkAfter_(__a[0], __a[1], __a[2])'); return o; };
  ok(dir + ': chưa ai chọn loại ⇒ không thêm cột, không có wk', rd()[0].subs.every(s => s.wk === undefined) && !W.d[hr][28]);
  after('updateSub', { no: '1.1', status: 'In Progress' }, { ok: true }); ok(dir + ': lệnh không kèm loại ⇒ không tạo cột', !W.d[hr][28]);
  const o = after('updateSub', { no: '1.1', wk: 'Thiết kế' }, { ok: true }); ok(dir + ': tạo cột sau cột cuối, không đè cột giờ làm', W.d[hr][28] === 'Loại việc con' && W.d[hr][27] === 'Giờ làm (từ – đến)' && o.wk === 'Thiết kế', W.d[hr]);
  after('addSub', { parentNo: '1', updates: JSON.stringify({ wk: '=Đơn  hàng' }) }, { ok: true, row: r0 + 2, task: {} }); const L = rd()[0];
  ok(dir + ': đọc lại đúng loại từng việc, cột Type giữ trống', L.subs[0].wk === 'Thiết kế' && L.subs[1].wk === 'Đơn hàng' && !W.d[r0 + 1][5] && L.type === 'Marketing-Event', L.subs.map(s => s.wk));
  after('updateSub', { no: '1.1', wk: '' }, { ok: true }); ok(dir + ': xoá loại', rd()[0].subs[0].wk === undefined);
  after('updateSub', { no: '1.2', wk: 'Quà tặng' }, { ok: false }); ok(dir + ': lệnh chính lỗi ⇒ không ghi', rd()[0].subs[1].wk === 'Đơn hàng');
  W.d[hr].splice(27, 0, 'Cột chèn thêm'); W.d.forEach((r, i) => { if (i >= r0 && r) r.splice(27, 0, ''); }); ok(dir + ': chèn cột bên cạnh ⇒ tự tìm lại', rd()[0].subs[1].wk === 'Đơn hàng');
  c.__s = [r0 + 2, r0 + 1]; run('wkkCopy_(shWeekly(), __s[0], __s[1])'); ok(dir + ': chuyển việc con giữ loại', rd()[0].subs[0].wk === 'Đơn hàng');
}
console.log(bad ? bad + ' lỗi' : 'Đạt hết'); process.exit(bad ? 1 : 0);
