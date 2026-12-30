// Thử luật "mỗi người chỉ sửa được việc của mình" ở 5 máy chủ CRM (MMH_Own.gs, 30/12/2026) + lịch sử chăm sóc qua tin nhắn của phiếu mở mới.
// Gọi thật qua doGet trên đủ mã máy chủ, Sheet giả. node tools/crm/own_test.mjs [crm-surgical …]
import fs from 'node:fs'; import { ctx, ROOT } from './gas_ctx.mjs';
let bad = 0, n = 0; const ok = (x, m, d) => { n++; if (!x) { bad++; console.log('  ✗ ' + m + (d === undefined ? '' : ' — ' + JSON.stringify(d).slice(0, 500))); } };
const J = x => JSON.parse(JSON.stringify(x)), pick = process.argv.slice(2), all = ['crm-dental', 'crm-surgical', 'crm-eyeless', 'crm-thai', 'crm-thai-dental'].filter(t => !pick.length || pick.includes(t));
{ const src = ['crm-dental', 'crm-surgical', 'crm-eyeless', 'crm-thai', 'crm-thai-dental'].map(t => fs.readFileSync(ROOT + '/backends/' + t + '/MMH_Own.gs', 'utf8')); ok(src.every(s => s === src[0]), 'MMH_Own.gs giống hệt nhau ở 5 CRM'); }
/* nhóm: PIC A, PIC B cùng nhóm; quản lý: trưởng nhóm / HOD / Giám đốc / Admin */
const G = { 'crm-dental': ['Phuong', 'Vinh', ['Viet', 'Tuyen', 'Nguyen Ha', 'Giang']], 'crm-surgical': ['Viet Ha', 'Khang', ['Giang', 'Tuyen', 'Nguyen Ha']], 'crm-eyeless': ['Trang', 'Sale Khac', ['Tuyen', 'Nguyen Ha', 'Giang']],
  'crm-thai': ['Miew', 'Dao', ['Tuyen', 'Nguyen Ha', 'Giang']], 'crm-thai-dental': ['Man', 'Yong', ['Owen', 'Nguyen Ha', 'Giang']] };
for (const t of all) {
  console.log(t); const [A, B, M] = G[t], th = /thai/.test(t), { c, book, run } = ctx(t); book.getName = () => 'FILE THU'; book.getUrl = () => '';
  /* luật chung */
  const can = (me, pic, p) => run('ownCan_')({ pic: me }, pic, p);
  ok(can(A, A) && can(A.toLowerCase(), A + ' ') && can(A, ''), 'việc của mình, ô PIC trống');
  if (t !== 'crm-eyeless') ok(!can(A, B) && !can(B, A), 'không sửa việc đồng nghiệp');
  M.forEach(m => ok(!can(m, A), m + ' không sửa được việc của ' + A)); ok(can(A, A + ', ' + B) && !can(M[0], A + ', ' + B), 'ô có 2 PIC');
  ok(can(M[0], 'Người Đã Nghỉ') && !can(A, 'Người Đã Nghỉ'), 'PIC đã nghỉ: chỉ quản lý sửa được');
  ok(can(A, A, { by: A }) && !can(A, A, { by: M[0] }), 'lệnh ảnh gửi pic = PIC của task: xét theo by'); ok(!can('', A), 'không rõ ai thì không cho');
  run('props_ = function(){ return PropertiesService.getScriptProperties(); }'); run('_OWN_OFF = true'); ok(can(M[0], A) && !can(A, M[0]) || t === 'crm-eyeless', 'tắt khẩn cấp: quản lý sửa được như trước'); run('_OWN_OFF = null');
  /* lịch sử chăm sóc */
  const acc = 'Công ty TNHH Thử Một', V = [{ pic: A, acc, start: '2026-12-20', status: 'Completed', action: 'Message', result: 'Người gặp: Ms. Thử\n1. Actions Taken: Nhắn tin Messenger: gửi báo giá\n2. Current Situation: Chưa có thêm phản hồi' },
    { pic: A, acc, start: '2026-12-10', status: 'Completed', action: 'Visiting', result: 'x' }, { pic: A, acc, start: '2026-12-28', status: 'Completed', action: 'Telephone', result: 'sau ngày xác nhận' }, { pic: A, acc, start: '2026-12-01', status: 'Cancel', action: 'Message', result: '' }, { pic: B, acc, start: '2026-12-02', status: 'Completed', action: 'Message', result: '' }];
  c.V = V; run('NA_ENV.weekly = function(){ return V; }'); const pr = J(run('naWeeklyProof_')(A, acc, '2026-12-22')), tx = run('naWeeklyText_')(run('naWeeklyProof_')(A, acc, '2026-12-22'));
  ok(pr.n === 2 && pr.last === '2026-12-20', 'tin nhắn được tính, bỏ lượt huỷ, lượt sau ngày xác nhận, lượt của người khác', pr);
  ok(th ? /^2 in the weekly report \(1 message, 1 visit\)\. Last 20\/12\/2026: Nhắn tin Messenger: gửi báo giá$/.test(tx) : /^2 lượt trên báo cáo tuần \(1 tin nhắn, 1 gặp trực tiếp\)\. Gần nhất 20\/12\/2026: Nhắn tin Messenger: gửi báo giá$/.test(tx), 'người duyệt thấy hình thức + nội dung', tx);
  ok(run('naCareKind_')('Online meeting') === (th ? 'online meeting' : 'họp online'), 'họp online không bị nhận là tin nhắn'); ok(/^(Chưa có lượt|No visit)/.test(run('naWeeklyText_')({ n: 0 })), 'chưa có lượt nào');
  run('NA_ENV.weekly = function(){ return V.slice(0, 1); }'); const base = { pic: A, account: acc, npp: 'MHI', orderDate: '2026-12-22', type: 'new_account', files: [{ id: '1', kind: 'dist' }, { id: '2', kind: 'care' }], checklist: { first: 1, month: 1, mail: 1 } };
  run('naEffMiss_ = undefined'); ok(!run('naCheck_')(base).length, 'phiếu chỉ có chăm sóc qua tin nhắn: gửi duyệt được', J(run('naCheck_')(base))); ok(/Tin nhắn với khách|Chat with the customer/.test(run('naKindLabel_')('care')), 'loại chứng từ tin nhắn');
  if (t !== 'crm-dental') { run('naNeedOrder_ = function(){ return false; }; NA_ENV.weekly = function(){ return []; }'); ok(run('naCheck_')(base).length === 1, 'chưa chăm sóc lần nào thì vẫn không gửi được'); }
  /* phiếu mở mới: sửa / gửi / xoá */
  const cs = (o, u) => run('naCanEdit_')({ pic: u }, o); ok(cs({ pic: A, status: 'Draft' }, A) && !cs({ pic: A, status: 'Approved' }, A), 'phiếu: PIC sửa khi chưa duyệt'); M.forEach(m => ok(!cs({ pic: A, status: 'Pending' }, m), 'phiếu: ' + m + ' không sửa được, chỉ duyệt'));
  if (th) { /* ── Thái ── */
    c.H = { pic: A, account: 'X/Clinic/BKK/Central', keyTask: 'k', _row: 9 }; run(`checkRow_ = function(){ return H; }; writeRow_ = function(){ WR++; }; WR = 0; bump_ = function(){}; log_ = function(){}; thsSyncSoon_ = thdSyncSoon_ = function(){}; menNotify_ = function(){ return []; }; wkApplyRule_ = function(){ return ''; }; delRowsSafe_ = function(){ WR++; }; sh_ = function(){ return {}; }; custLog_ = function(){};`);
    const go = (fn, u, p) => { run('WR = 0'); try { run(fn)({ pic: u }, p); return run('WR') ? 'ghi' : 'không'; } catch (e) { return e.message; } }, no = new RegExp('^This belongs to ' + A + '\\. Only ' + A + ' can (edit|delete) it\\.$');
    for (const [fn, p] of [['saveWeekly_', { data: { _row: 9, status: 'Completed' } }], ['saveMonthly_', { data: { _row: 9, plan: 'x' } }], ['savePresentation_', { data: { _row: 9, review: 'x' } }], ['saveADP_', { data: { _row: 9, tactic: 'x' } }], ['deleteRow_', { tab: 'weekly', row: 9 }], ['deleteRow_', { tab: 'monthly', row: 9 }]]) {
      ok(go(fn, A, J(p)) === 'ghi', fn + ' của mình', go(fn, A, J(p))); M.concat(B).forEach(m => { const r = go(fn, m, J(p)); ok(no.test(r), fn + ' ' + m + ' bị chặn', r); }); }
    ok(go('deleteRow_', M[0], { tab: 'cbc', row: 9 }) === 'ghi', 'người liên hệ: quản lý vẫn xoá được'); const at = (u, x) => { try { run('atCanEdit_')({ pic: u }, x); return 1; } catch (e) { return 0; } }; ok(at(A, { pic: A }) && !at(M[0], { pic: A }) && !at(B, { pic: A }), 'việc khác');
    continue; }
  /* ── Việt Nam: gọi qua doGet ── */
  const T = run('TABS'), COL = run('COL'); for (const k in T) { const s = book.getSheetByName(T[k]) || book.insertSheet(T[k]); s.mc = 40; s.mr = 3000; }
  const W = k => book.getSheetByName(T[k]), put = (k, i, o) => { const r = Array(41).fill(''); for (const x in o) if (COL[k][x]) r[COL[k][x]] = o[x]; W(k).d[i] = r; }, D = run('Date'), day = new D('2026-12-21T17:00:00Z');
  run(`readActivity = function(){ return []; }; k68PushQuick_ = function(){ return {}; }; crmMigrateTick_ = undefined; wkHealFlush_ = function(){}; ordNewMail_ = function(){}; DriveApp = { getFolderById:function(){ return { getFoldersByName:function(){ return { hasNext:function(){ return false; } }; }, createFolder:function(){ return this; }, getFiles:function(){ return { hasNext:function(){ return false; } }; }, createFile:function(){ FILES++; return { getId:function(){ return 'F' + FILES; }, setDescription:function(){}, getUrl:function(){ return 'u'; } }; } }; }, getFileById:function(){ return { setTrashed:function(){ TRASH++; }, getLastUpdated:function(){ return new Date(); } }; } }; FILES = 0; TRASH = 0; photoSeq_ = function(){ return 1; }; ensureFolderShared_ = function(){}; Utilities.base64Decode = function(){ return []; }; Utilities.newBlob = function(){ return {}; }; gpsAddress_ = function(){ return ''; }; ensureFormulas_ = function(){}; delRowsSafe_ = function(s, rows){ rows.slice().sort(function(a, b){ return b - a; }).forEach(function(r){ s.deleteRow(r); }); return { lifted:0 }; };`);
  const DR = run('DATA_ROW'), call = q => { run('_VER = null; _RAW = {}; _SH = {}; _LASTCOL = {}; _WKFIX = null; _ST = null; if (typeof AF !== "undefined") { AF.off = null; AF.on = false; }'); const r = run('doGet')({ parameter: Object.fromEntries(Object.entries(q).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)])) }); return JSON.parse(r.t); };
  const seed = () => { ['weekly', 'monthly', 'present', 'adp', 'order'].forEach(k => { W(k).d.length = DR; const o = { no: 1, pic: A, account: 'Khách Thử/Clinic/Ha Noi/North', name: 'Khách Thử', start: day, finish: day, day, status: 'Not Started', plan: 'gốc', result: '', orderNo: 'No.1', ptype: 'JIZAI', qty: 5, price: 10, month: '202612', period: '202612', typeTask: 'x', photo: 'https://drive.google.com/file/d/abcdefghijklmnopqrstuvwxyz12345/view', target: 5, actual: 5 }; put(k, DR, o); put(k, DR + 1, { ...o, no: 2, pic: B, orderNo: 'No.2' }); }); };
  const no = r => r.ok === false && (r.code === 'NOT_OWNER' || r.code === 'PERM') && r.error.includes(A), rv = '- Actual attendees: 5';
  run('presTplMissing_ = function(){ return []; }');
  const E = [['saveWeekly', { data: { _row: DR, plan: 'sửa' } }, 'weekly', 'plan'], ['saveMonthly', { data: { _row: DR, plan: 'sửa' } }, 'monthly', 'plan'], ['savePresentation', { data: { _row: DR, actual: 5, review: 'sửa' } }, 'present', 'review'], ['saveADP', { data: { _row: DR, tactic: 'sửa' } }, 'adp', 'tactic'],
    ['saveOrders', { rows: [{ _row: DR, _no: 'No.1', _nm: 'Khách Thử', orderNo: 'No.1', name: 'Khách Thử', pic: A, qty: 9, price: 10, ptype: 'JIZAI', month: '202612', day: '2026-12-22' }] }, 'order', 'qty']];
  for (const [a, p, k, f] of E) { const v = () => String(W(k).d[DR][COL[k][f]]); for (const m of M.concat(t === 'crm-eyeless' ? [] : [B])) { seed(); const b = v(), r = call({ action: a, push: 0, pic: m, ...p }); ok(no(r) && v() === b, a + ': ' + m + ' bị chặn, Sheet không đổi', [r, b, v()]); }
    seed(); const b = v(), r = call({ action: a, push: 0, pic: A, ...p }); ok(r.ok && v() !== b, a + ': ' + A + ' sửa được', [r, v()]); }
  for (const k of ['weekly', 'monthly', 'present', 'adp']) { for (const m of M) { seed(); const r = call({ action: 'deleteRow', push: 0, tab: k, row: DR, pic: m }); ok(no(r) && W(k).d[DR][COL[k].pic] === A, 'xoá ' + k + ': ' + m + ' bị chặn', r); } seed(); const r = call({ action: 'deleteRow', push: 0, tab: k, row: DR, pic: A }); ok(r.ok && W(k).d[DR][COL[k].pic] === B, 'xoá ' + k + ': ' + A + ' xoá được', r); }
  /* thêm mới cho người khác vẫn được (giao việc) */
  seed(); { const r = call({ action: 'saveWeekly', push: 0, pic: M[0], data: { _row: 0, account: 'Khách Thử/Clinic/Ha Noi/North', pic: A, start: '2026-12-28', plan: 'giao', typeAction: 'Visiting' } }); ok(r.ok, 'quản lý thêm lịch mới cho ' + A, r); }
  /* ảnh: app gửi pic = PIC của task, by = người bấm */
  seed(); let r = call({ action: 'uploadPhoto', push: 0, b64: 'AAAA', row: DR, account: 'Khách Thử/Clinic/Ha Noi/North', date: '2026-12-22', pic: A, by: M[0] }); ok(no(r) && run('FILES') === 0, 'ảnh: ' + M[0] + ' bị chặn, không tạo file', r);
  r = call({ action: 'uploadPhoto', push: 0, b64: 'AAAA', row: DR, account: 'Khách Thử/Clinic/Ha Noi/North', date: '2026-12-22', pic: A, by: A }); ok(r.ok && run('FILES') === 1, 'ảnh: ' + A + ' tải được', r); r = call({ action: 'uploadPhoto', push: 0, b64: 'AAAA', row: DR, account: 'Khách Thử/Clinic/Ha Noi/North', date: '2026-12-22', pic: A }); ok(r.ok, 'ảnh từ app bản cũ vẫn nhận', r);
  run('TRASH = 0'); r = call({ action: 'deletePhoto', push: 0, row: DR, pic: M[0] }); ok(no(r) && run('TRASH') === 0, 'xoá ảnh: ' + M[0] + ' bị chặn', r);
  /* việc khác */
  const at = (u, pic) => { try { run('stCanEdit_')(run('whoAmI')({ pic: u }), pic); return 1; } catch (e) { return 0; } }; ok(at(A, A) && M.every(m => !at(m, A)), 'việc khác: chỉ PIC sửa được');
  /* đơn hàng: xoá */
  const del = (u, appr) => { seed(); if (COL.order.appr) W('order').d[DR][COL.order.appr] = appr || ''; return call({ action: 'deleteOrder', push: 0, pic: u, rows: [{ _row: DR, _no: 'No.1', _nm: 'Khách Thử' }] }); };
  r = del(A); ok(r.ok && r.deleted === 1, 'đơn chưa duyệt: ' + A + ' xoá được', r); M.forEach(m => { const x = del(m); ok(no(x), 'đơn chưa duyệt: ' + m + ' không xoá được', x); });
  run('ordX_ = function(){}; COL.order.appr = COL.order.appr || 36'); r = del('Tuyen', 'Đã duyệt'); ok(r.ok, 'đơn đã duyệt: người duyệt xoá được', r); r = del(A, 'Đã duyệt'); ok(r.code === 'APPROVED', 'đơn đã duyệt: ' + A + ' không xoá được', r);
}
console.log(bad ? '\nSAI ' + bad + '/' + n : '\nĐẠT ' + n + '/' + n); process.exit(bad ? 1 : 0);
