// Thử gộp Management ⇒ Back Office (MMH_MgmtMerge.gs) + việc giao chéo (MMH_CrossTask.gs) — Google Sheet giả, dữ liệu bịa. Chạy: node tools/crm/mgmt_merge_test.mjs
// DUMP=<thư mục có mgmt.json, bo.json, miss.json, req.json, act.json> ⇒ thử bằng dữ liệu xuất riêng (không để trong kho).
import fs from 'node:fs'; import { ctx } from './gas_ctx.mjs';
let bad = 0; const ok = (n, v, x) => { if (!v) { bad++; console.log('❌', n, x === undefined ? '' : JSON.stringify(x)); } else console.log('✅', n); };
const D = process.env.DUMP;
const day = s => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s || ''); return m ? new Date(Date.UTC(+m[3], m[2] - 1, +m[1]) - 7 * 36e5) : (s ?? ''); };
const num = s => /^\d+$/.test(s || '') ? +s : (s ?? ''), pc = s => /%$/.test(s || '') ? parseInt(s, 10) / 100 : (s ?? '');
const conv = r => { r = [...r]; for (const c of [9, 10, 11, 15]) if (r[c]) r[c] = day(r[c]); if (r[3]) r[3] = num(r[3]); if (r[14]) r[14] = pc(r[14]); return r; };
const K = (no, mo, ty, key, pic, st, x = {}) => ['', no, 'FY68', mo, ty, key, '', pic, x.res || '', x.s || '01/12/2026', x.d || '31/12/2026', x.r || '', '', st, x.pct || '', '', ''];
const S = (no, sub, pic, st, x = {}) => { const r = ['', no, '', '', '', '', sub, pic, x.res || '', x.s || '03/12/2026', x.d || '05/12/2026', x.r || '', '', st, x.pct || '', '', '']; if (x.ex) Object.entries(x.ex).forEach(([i, v]) => { r[i] = v; }); return r; };
const HM = ['', 'No.', 'FY', 'Month', 'Type', '▸ Key Task', 'Sub', 'PIC', 'Task result/Link', 'Start date', 'Planned', 'Revised', 'Lead', 'Status', '%', 'Actual', 'Behavior', '', '', '', '', '', '', '', 'Start time', 'End time', 'Giờ làm (từ – đến)'];
const mg = D ? JSON.parse(fs.readFileSync(D + '/mgmt.json')).values : [[], [], HM, [],
  K('1', '202612', 'Back office-HR-GA', 'Nội quy lao động', 'Hoa', 'In Progress', { pct: '40%' }), S('1.1', 'Phản hồi', 'Nguyen Ha', 'Completed', { pct: '100%', res: '03/12' }), S('1.2', '202612', 'Tuyen', 'To Do', { d: '20/12/2026', r: '31/01/2027' }), [],
  K('2', '202612', '', 'Lịch công tác 122026', 'Nguyen Ha', 'To Do').concat(['', '', '', '', '', 'trip-key', '{}']), S('2.1', 'Đi HCM', 'Nguyen Ha', 'To Do', { ex: { 22: 'trip', 23: '{}' } }),
  K('3', '202612', 'Reporting', 'Họp tháng', 'Nguyen Ha', 'In Progress'), S('3.1', 'Họp T12', 'Nguyen Ha', 'To Do', { ex: { 24: '04/12/2026 13:30', 25: '04/12/2026 15:15' } }), S('3.2', 'Họp T1', 'Giang', 'To Do', { ex: { 26: '09:00-10:00' } }),
  K('4', '202612', 'Reporting', 'Key không có sub', 'Dam Ha', 'In Progress')];
const bo = D ? JSON.parse(fs.readFileSync(D + '/bo.json')).values : [[], [], [], [], ['', 'No.', 'FY'], [], K('1', '202612', 'Legal', 'Hồ sơ thầu', 'Hau', 'In Progress'), S('1.1', 'Bản dịch', 'Hau', 'To Do'), S('1.2', 'Báo giá', 'Giang', 'To Do'), S('1.3', 'Cũ', 'Giang', 'Completed', { d: '05/01/2026' })];
const { c, book: BO, run } = ctx('backoffice');
const mk = (b, nm, rows, f = x => x) => { const s = b.insertSheet(nm); rows.forEach((r, i) => { s.d[i + 1] = ['', ...f(r || [])]; }); s.mr = Math.max(1000, rows.length + 400); return s; };
const MGB = { sh: [], nm: 'MMH TASK TRACKER', getSheetByName(x) { return this.sh.find(s => s.nm === x) || null; }, insertSheet: BO.insertSheet, getSpreadsheetTimeZone: () => 'Asia/Saigon', getName() { return this.nm; }, rename(x) { this.nm = x; }, getId: () => 'MG' };
BO.getSpreadsheetTimeZone = () => 'Asia/Saigon';
const W = mk(BO, 'WEEKY new', bo, conv); mk(BO, 'MONTH', []); mk(BO, 'Master', []);
const T = mk(MGB, 'TASK TRACKER', mg, conv); T.mc = 27;
const MH = ['Key', 'First seen', 'No', 'Task', 'Key task', 'PIC', 'Due', 'Last seen', 'Days late', 'Done at', 'Không trừ KBI (lý do)'], RH = ['ID', 'At', 'No', 'Task', 'Key task', 'PIC', 'Requester', 'Old due', 'New due', 'Reason', 'Approver', 'Status', 'Decided by', 'Decided at', 'Note', 'Row'], AH = ['Timestamp', 'PIC', 'Type', 'Detail', 'KeyTask', 'SubNo'];
const rd = f => JSON.parse(fs.readFileSync(D + '/' + f)).values;
mk(MGB, '_DEADLINE_MISS', D ? rd('miss.json') : [MH, ['9.2|202612|2026-12-20', '2026-12-21', '9.2', '202612', 'Nội quy lao động', 'Tuyen', '2026-12-20', '2026-12-28', 8, '', ''], ['7.7|Đã xoá|2026-12-04', '2026-12-05', '7.7', 'Đã xoá', 'Key cũ', 'Hoa', '2026-12-04', '2026-12-05', 1, '', 'miễn']]);
mk(MGB, '_DEADLINE_REQUESTS', D ? rd('req.json') : [RH, ['DL1', '12/19/2026 22:30:52', '9.2', '202612', 'Nội quy lao động', 'Tuyen', 'Tuyen', '2026-12-20', '2027-01-31', 'x', 'Nguyen Ha', 'Approved', 'Nguyen Ha', '', '', 9]]);
mk(MGB, 'ActivityLog', D ? rd('act.json') : [AH, ['2026-07-10T05:00:00.000Z', 'Nguyen Ha', 'add', 'tạo Key Task mới', 'Họp tháng', '8'], ['2026-12-20T05:00:00.000Z', 'Nguyen Ha', 'add', 'thêm sub-task "Họp T1"', '', '8.2']]);
const A = mk(BO, 'ActivityLog', [AH, ['2026-07-13T07:00:00.000Z', 'Giang', 'add', 'tạo Key Task mới', 'Hồ sơ thầu', '1'], ['2026-12-21T07:00:00.000Z', 'Hau', 'update', 'x', '', '1.1']]);
/* bổ sung cho Sheet giả: công thức số No. tự đếm ở cột B, chữ có dấu nháy, ISO ⇒ ngày, rich text, chép định dạng */
const P = Object.getPrototypeOf(W.getRange(1, 1)), gv = P.getValues, sv = P.setValues; const V = f => function () { return Array.from({ length: this.h }, (_, i) => Array.from({ length: this.w }, (_, j) => f(this, this.r + i, this.c + j))); };
const nos = {}; const renum = () => { let k = 0, s = 0; for (let r = 7; r <= W.getLastRow() + 2; r++) { const x = W.d[r] || []; if (x[6]) { k++; s = 0; nos[r] = k; } else if (x[7]) { s++; nos[r] = k + '.' + s; } else nos[r] = ''; } };
P.getValues = function () { const v = gv.call(this); if (this.s === W && this.c <= 2 && this.c + this.w > 2) { renum(); v.forEach((r, i) => { if (this.r + i >= 7) r[2 - this.c] = nos[this.r + i] ?? ''; }); } return v; };
P.setValues = function (v) { const at = (r, c) => (this.s.f[r] || [])[c] === '@'; return sv.call(this, v.map((r, i) => r.map((x, j) => { if (typeof x !== 'string') return x; if (x[0] === "'") return x.slice(1); const m = !at(this.r + i, this.c + j) && /^(\d{4})-(\d\d)-(\d\d)$/.exec(x); return m && this.s === W ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3]) - 7 * 36e5) : x; }))); };
P.getDisplayValues = V((o, r, c) => String((o.s.d[r] || [])[c] ?? '')); P.getFormulas = V((o, r, c) => o.s === W && r === 7 && c === 2 ? '=ARRAYFORMULA(MAP(' : ''); P.getFormulasR1C1 = V((o, r, c) => o.s === W && r >= 7 && [3, 13, 17].includes(c) ? '=R[0]C' + c : '');
P.setFormulasR1C1 = function (v) { this.s.fx = this.s.fx || {}; v.forEach((r, i) => { this.s.fx[(this.r + i) + ':' + this.c] = r[0]; }); return this; };
P.getRichTextValues = V((o, r) => ({ t: 1, getRuns: () => [{ getLinkUrl: () => /^http/.test((o.s.d[r] || [])[9] || '') ? 'u' : null }] })); let rich = 0; P.setRichTextValue = function () { rich++; return this; };
P.copyTo = P.setNote = P.copyFormatToRange = function () { return this; }; P.getDataValidation = () => null; P.getDataValidations = V(() => null);
const SP = Object.getPrototypeOf(W); Object.assign(SP, { setName(x) { this.nm = x; }, hideSheet() {}, protect: () => ({ setDescription() { return this; }, setWarningOnly() { return this; } }), clear() { this.d = []; this.f = []; }, getSheetId: () => 1 });
c.SpreadsheetApp.openById = id => { if (id === '1bcclUW00gFGHiAu8A5y2PiiEhvv66dEbI0URS9L4OVQ') return MGB; return BO; };
run('ss = function(){ return book; }; rhxTripSync = function(){ return { message:"giả" }; };');
const key = 't_z8yspA', call = o => { c.__p = o; return run('mgMove_(__p)'); };
ok('sai khoá bị từ chối', call({ key: 'x', op: 'run' }).ok === false);
const dry = call({ key, op: 'dry' }), before = JSON.stringify(W.d); ok('dry không ghi gì', dry.ok && JSON.stringify(W.d) === before, dry);
const r = call({ key, op: 'run' }); console.log(JSON.stringify(r)); ok('run xong, không cảnh báo', r.ok && !r.warn.length, r);
const keys = run('readWeeklyRaw()'), oldRows = mg.slice(4).filter(x => x && (x[5] || x[6]) && !/^trip/.test(x[22] || ''));
ok('đủ số dòng', r.rows === oldRows.length && dry.info.rows === r.rows, [r.rows, oldRows.length]);
const flat = keys.flatMap(k => [k, ...k.subs]).slice(-oldRows.length); ok('đúng thứ tự, tên, PIC, trạng thái', flat.every((x, i) => String(x.no.includes('.') ? x.subTask : x.keyTask).trim() === String(oldRows[i][5] || oldRows[i][6]).trim() && x.pic.trim() === (oldRows[i][7] || '').trim() && x.status === (oldRows[i][13] || '')));
const iso = s => { const m = /^(\d+)\/(\d+)\/(\d+)$/.exec(s || ''); return m ? `${m[3]}-${m[2].padStart(2, 0)}-${m[1].padStart(2, 0)}` : ''; };
ok('ngày không đảo', flat.every((x, i) => x.start === iso(oldRows[i][9]) && x.planned === iso(oldRows[i][10]) && x.revised === iso(oldRows[i][11])), flat.filter((x, i) => x.start !== iso(oldRows[i][9])).slice(0, 3));
ok('chạy lần 2 không chép thêm', call({ key, op: 'run' }).already === true && run('readWeeklyRaw()').length === keys.length);
ok('file cũ đổi tên, KPI không đọc lại sổ cũ', /ĐÃ GỘP/.test(MGB.nm) && !MGB.getSheetByName('_DEADLINE_MISS') && !MGB.getSheetByName('TASK TRACKER'));
const miss = BO.getSheetByName('_DEADLINE_MISS'); ok('sổ miss chép đủ', miss.getLastRow() === (D ? rd('miss.json').length : 3), miss.getLastRow());
const act = A.d.slice(2).map(x => x[1]); ok('nhật ký theo đúng thứ tự thời gian', act.every((x, i) => !i || act[i - 1] <= x));
if (!D) {
  const n = flat.map(x => x.no); ok('số No. nối tiếp', n.join() === '2,2.1,2.2,3,3.1,3.2,4', n);
  ok('loại việc đổi đúng tên', flat[0].type === 'HR-GA'); ok('chữ "03/12", "202612" giữ nguyên là chữ', flat[1].result === '03/12' && flat[2].subTask === '202612');
  ok('giờ làm', flat[4].tm === '13:30-15:15' && flat[5].tm === '09:00-10:00', [flat[4].tm, flat[5].tm]);
  ok('miss: việc còn ⇒ số mới, việc đã xoá ⇒ M + số cũ, giữ lý do miễn', miss.d[2][1] === '2.2|202612|2026-12-20' && miss.d[3][3] === 'M7.7' && miss.d[3][11] === 'miễn', miss.d.slice(2));
  ok('gia hạn khớp số với sổ miss', BO.getSheetByName('_DEADLINE_REQUESTS').d[2][3] === '2.2'); ok('người tạo việc (nhật ký) trỏ số mới', A.d.some(x => x && x[6] === '3.2' && x[2] === 'Nguyen Ha'));
  ok('bảng số cũ ⇒ mới', run('mgMap_()').map['3.2'] === '3.2' && run('mgMap_()').map['1.2'] === '2.2');
  c.CacheService.getScriptCache().removeAll(); run('_DV=null');
  const x = (c.__p = { home: 'marketing' }, run('_DV=null; crossTasks_(__p)')); ok('Sales & Marketing thấy đúng việc của mình ở Back Office', x.keyTasks.map(k => k.no + ':' + k.subs.map(s => s.no).join('/')).join(' ') === '1:1.2 2:2.2 3:3.2', x.keyTasks.map(k => [k.no, k.subs.map(s => s.no)]));
  ok('kèm tổng số sub-task của key', x.keyTasks[0].fxN === 3); c.__p = { home: 'marketing', since: x.v }; ok('không đổi ⇒ same', run('crossTasks_(__p)').same === true); c.__p = { home: 'backoffice' }; ok('không tự hỏi chính mình', run('crossTasks_(__p)').ok === false);
}
const M = ctx('management'); M.run('ss=function(){ return book; }'); const rq = o => JSON.parse(M.run(`handle({parameter:${JSON.stringify(o)}},'GET')`).t);
ok('máy chủ Management cũ không nhận ghi nữa', rq({ action: 'updateSub', no: '1.1', pic: 'Hoa' }).ok === false && /Back Office/.test(rq({ action: 'boot', pic: 'Hoa' }).error)); ok('email quá hạn không đếm Management', rq({ action: 'tkfData', key: 'x' }).items.length === 0);
console.log(bad ? `\n${bad} lỗi` : '\nĐạt hết'); process.exitCode = bad ? 1 : 0;
