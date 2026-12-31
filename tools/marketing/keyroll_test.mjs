// Thử luật Key task đã Completed ở Report Hub Marketing (31/12/2026): bài đăng / việc sự kiện tự chèn (Sync key E: · H:) không kéo key về To Do;
// chọn Completed ngay trên dòng Key task ở Google Sheet được giữ. node tools/marketing/keyroll_test.mjs
import { ctx } from '../crm/gas_ctx.mjs';
let bad = 0, n = 0; const ok = (x, m, d) => { n++; if (!x) { bad++; console.log('  ✗ ' + m + (d === undefined ? '' : ' — ' + JSON.stringify(d))); } };
const { c, book, run } = ctx('marketing'), sh = book.insertSheet('Weekly new'); sh.mc = 30; c.SH = sh;
Object.getPrototypeOf(sh).getName = function () { return this.nm; };
book.getSpreadsheetTimeZone = () => 'Asia/Ho_Chi_Minh';
run('shWeekly = function(){ return SH; }; touchVersion = function(){}; logActivity = function(){}; canEditPic = function(){ return true; }; dataVersion = function(){ return { v:"x" }; }; cGetBig = function(){ return null; };');
const D = run('Date'), R0 = run('WEEKLY_DATA_ROW'), day = s => new D(s + 'T00:00:00+07:00');
/* [No, Key, Sub, PIC, Start, Planned, Status, %, Sync key] */
const put = L => { sh.d.length = 0; L.forEach((r, i) => { const x = Array(24).fill(''); [x[2], x[6], x[7], x[8]] = r; x[10] = day(r[4]); x[11] = day(r[5]); x[14] = r[6]; x[15] = r[7]; x[21] = r[8] || ''; sh.d[R0 + i] = x; }); };
const st = i => [sh.d[R0 + i][14], sh.d[R0 + i][15]], KEY = s => ['58', 'Tết thử', 'Bài thử', 'PIC A', '2026-12-24', '2026-12-28', s, s === 'Completed' ? 1 : 0.25], EV = s => ['58.1', '', 'Bài đăng thử', 'PIC B', '2027-01-01', '2027-01-01', s || 'To Do', 0, 'E:abc'], OWN = s => ['58.2', '', 'Việc của mình', 'PIC A', '2026-12-24', '2026-12-28', s, s === 'Completed' ? 1 : 0];
const edit = (i, v, old) => { sh.d[R0 + i][14] = v; const rg = sh.getRange(R0 + i, 14); Object.assign(rg, { getSheet: () => sh, getColumn: () => 14, getNumColumns: () => 1, getRow: () => R0 + i, getNumRows: () => 1 }); c.E = { range: rg, value: v, oldValue: old }; run('onChangeTouch(E)'); };
const roll = no => { c.NO = no; return run('syncKeyRollup(SH, NO)'); };
put([KEY('In Progress'), EV()]); edit(0, 'Completed', 'In Progress'); ok(st(0)[0] === 'Completed' && st(0)[1] === 1, 'chọn Completed trên Sheet: giữ, % = 100', st(0));
roll('58'); ok(st(0)[0] === 'Completed', 'đồng bộ bài đăng chạy lại: vẫn giữ', st(0)); run('typeof autoStartDueTasks === "function" && autoStartDueTasks()'); ok(st(0)[0] === 'Completed', 'lượt tự bắt đầu việc tới hạn: vẫn giữ', st(0));
sh.d[R0 + 1][14] = 'Completed'; sh.d[R0 + 1][15] = 1; roll('58.1'); ok(st(0)[0] === 'Completed' && st(0)[1] === 1, 'bài đăng xong: key vẫn xong', st(0));
put([KEY('Completed'), EV(), OWN('Completed')]); roll('58'); ok(st(0)[0] === 'Completed' && st(0)[1] === 1, 'việc của mình xong hết, chỉ còn bài đăng: giữ', st(0));
put([KEY('Completed'), EV(), OWN('To Do')]); roll('58.2'); ok(st(0)[0] === 'To Do', 'còn việc thường chưa xong: tính lại như cũ', st(0));
put([KEY('To Do'), EV()]); roll('58'); ok(st(0)[0] === 'To Do', 'key chưa chọn xong thì không tự thành xong', st(0));
put([KEY('To Do'), EV('Completed'), OWN('Completed')]); roll('58'); ok(st(0)[0] === 'Completed', 'mọi sub xong: key tự xong', st(0));
put([KEY('Cancelled'), EV()]); roll('58'); ok(st(0)[0] === 'Cancelled', 'key đã huỷ giữ nguyên', st(0));
put([KEY('In Progress'), OWN('To Do')]); edit(0, 'Completed', 'In Progress'); ok(st(0)[0] === 'Completed', 'chọn trên dòng key: giữ lựa chọn', st(0));
put([KEY('To Do'), OWN('To Do')]); edit(1, 'Completed', 'To Do'); ok(st(0)[0] === 'Completed', 'chọn trên dòng sub: key tính lại', st(0));
c.P = { no: '58', status: 'Completed' }; put([KEY('In Progress'), OWN('To Do'), EV()]); run('resolveRow = function(){ return WEEKLY_DATA_ROW; }'); run('updateStatusQuick({ pic:"PIC A" }, P)'); ok(st(0)[0] === 'Completed' && st(0)[1] === 1, 'đổi trạng thái nhanh trên dòng key', st(0));
console.log(bad ? 'SAI ' + bad + '/' + n : 'ĐẠT ' + n + '/' + n); process.exit(bad ? 1 : 0);
