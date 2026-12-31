// Thử Nghỉ phép (MMH_Leave.gs) + kiểm ngày trống (MMH_DayGap.gs) + mục Nghỉ phép trong báo cáo tuần — nạp ĐỦ mã của từng backend CRM VN, giả lập Google Sheet.
// Chạy: node tools/crm/leave_test.mjs   (dữ liệu bịa; không gọi mạng). Sheet giả tự đổi chữ "25/12/2026" thành ngày ở ô KHÔNG định dạng '@' (như Sheet thật).
import fs from 'node:fs'; import path from 'node:path'; import { ctx } from './gas_ctx.mjs';
let fail = 0, n = 0;
const ok = (c, t, x) => { n++; if (!c) { fail++; console.log('  ✗ ' + t, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

for (const [dir, me, other] of [['crm-dental', 'Phuong', 'Vinh'], ['crm-surgical', 'Khang', 'Viet Ha'], ['crm-eyeless', 'Khang', 'Viet Ha']]) {
  console.log(dir);
  const { c, book, run } = ctx(dir); run('var _q = 0; Math.random = function(){ return (_q = (_q + 0.0137) % 1); }');   // giờ máy cố định ⇒ mã nghỉ phép trùng nhau khi số ngẫu nhiên trùng (lỗi oan ở CI 26/12/2026)
  Object.assign(c, { ME: { pic: me, level: 'pic', admin: false }, WK: [], TRIPS: [], MAILS: [] });
  run(`tfWho_ = function(){ return ME; }; ss = function(){ return book; }; ssReal_ = ss; readTab = function(k){ return k === 'weekly' ? WK : []; }; stRead_ = function(){ return { keys:[] }; };
       tfTrips = function(){ return { trips:TRIPS }; }; mmhMail_ = function(o){ MAILS.push(o); }; savePdfToDrive_ = function(){ return { ok:true }; }; rplAdd_ = rpMark_ = logAct = function(){}; phcDetect_ = function(){ return { n:0, chains:[] }; }; phcHtml_ = function(){ return ''; };`);
  const J = x => JSON.parse(JSON.stringify(x));
  const lv = (a, p) => { run('_LV = null'); return J(c.lvRoute_(a, p || {})); };
  const gaps = (from, to) => { run('_LV = null'); return J(c.dgGaps_(me, from, to)); };
  // ── chưa có gì: chỉ đọc không tạo sheet
  let r = lv('lvList'); ok(r.ok && !r.items.length && !book.getSheetByName('NGHỈ PHÉP'), 'lvList khi chưa có sheet không tạo sheet', r);
  ok(r.work.includes('2026-12-25') && !r.work.includes('2026-12-26') && !r.work.includes('2027-01-01') && r.work.includes('2027-01-09') && r.boss === false, 'lịch làm việc MMH (T7 26/12 nghỉ, 01/01 nghỉ, T7 09/01 đi làm)', r.work.slice(38, 60));
  ok(gaps('2026-12-28', '2027-01-03').join() === '2026-12-28,2026-12-29,2026-12-30,2026-12-31', 'tuần sau trống 4 ngày làm việc', gaps('2026-12-28', '2027-01-03'));
  // ── thêm
  r = lv('lvSave', { from: '2026-12-29', to: '2027-01-05', note: 'Về quê <b>' }); ok(r.ok && r.item.wd.length === 5 && r.item.pic === me, 'thêm nghỉ 29/12 – 05/01 (5 ngày làm việc)', r);
  const id = r.item.id; ok(lv('lvList').items[0].from === '2026-12-29' && lv('lvList').items[0].to === '2027-01-05', 'đọc lại đúng ngày (05/01 không bị đảo thành 01/05)', lv('lvList').items);
  ok(gaps('2026-12-28', '2027-01-03').join() === '2026-12-28', 'ngày nghỉ được tính là đã có kế hoạch, còn 28/12', gaps('2026-12-28', '2027-01-03'));
  r = lv('lvSave', { from: '2026-12-29', to: '2027-01-05' }); ok(r.ok && r.same, 'gửi lại y hệt ⇒ không thêm dòng trùng', r);
  r = lv('lvSave', { from: '2027-01-04', to: '2027-01-08' }); ok(!r.ok && r.code === 'OVERLAP', 'trùng ngày ⇒ từ chối', r);
  for (const [a, b, t] of [['2026-12-26', '2026-12-27', 'chỉ có T7 nghỉ + CN'], ['2026-12-30', '2026-12-29', 'ngày cuối trước ngày đầu'], ['2026-02-30', '', 'ngày không có thật'], ['', '', 'trống'], ['2027-01-11', '2028-01-11', 'quá dài']]) { r = lv('lvSave', { from: a, to: b }); ok(!r.ok && r.code === 'INPUT', 'từ chối: ' + t, r); }
  // ── quyền
  r = lv('lvSave', { forPic: other, from: '2027-01-11', to: '2027-01-11' }); ok(!r.ok && r.code === 'DENY', 'sales không nhập cho người khác', r);
  c.ME = { pic: 'Tuyen', level: 'hod', admin: false }; r = lv('lvSave', { forPic: other, from: '2027-01-11', to: '2027-01-11' }); ok(r.ok && r.item.pic === other, 'quản lý nhập thay được', r); const id2 = r.item.id;
  ok(lv('lvList').items.length === 2, 'quản lý thấy cả nhóm'); c.ME = { pic: me, level: 'pic' }; ok(lv('lvList').items.length === 1, 'sales chỉ thấy của mình');
  r = lv('lvDel', { id: id2 }); ok(!r.ok && r.code === 'DENY', 'sales không xoá của người khác', r);
  c.ME = { err: 'hết hạn' }; ok(lv('lvList').code === 'AUTH' && lv('lvSave', { from: '2027-01-12' }).code === 'AUTH', 'không có phiên ⇒ từ chối'); c.ME = { pic: me, level: 'pic' };
  // ── sửa
  r = lv('lvSave', { id, was: '2026-12-01|2026-12-02', from: '2026-12-29', to: '2026-12-31' }); ok(!r.ok && r.code === 'STALE', 'đã đổi ở nơi khác ⇒ STALE', r);
  r = lv('lvSave', { id, was: '2026-12-29|2027-01-05', from: '2026-12-28', to: '2026-12-31', note: 'Đổi' }); ok(r.ok && r.item.id === id && lv('lvList').items.length === 1, 'sửa tại chỗ', r);
  ok(!gaps('2026-12-28', '2027-01-03').length, 'nghỉ cả tuần sau ⇒ không còn ngày trống');
  // ── v1.5: có task là đủ, không cần đi địa bàn — việc khác (sub-task), Key task tự đặt chưa có sub; Key cố định của tháng chỉ là nhóm chứa việc
  { const L = k => { c.KS = k; run('var _s0 = stRead_; stRead_ = function(){ return { keys: KS }; }'); const g = J(c.dgGaps_(me, '2027-01-04', '2027-01-10')); run('stRead_ = _s0'); return g.join(); }, K = (keyTask, start, planned, subs, st) => ({ no: '1', keyTask, pic: me, start, planned, revised: '', status: st || 'To Do', subs: subs || [] });
    const all = '2027-01-04,2027-01-05,2027-01-06,2027-01-07,2027-01-08,2027-01-09';
    ok(L([]) === all, 'chưa có việc nào: thiếu cả tuần, gồm thứ Bảy đi làm 09/01', L([])); const fx = 'Báo cáo và kế hoạch T01.2027';
    ok(L([K(fx, '2027-01-01', '2027-01-31', [{ no: '1.1', subTask: 'Làm báo cáo tuần', pic: me, start: '2027-01-09', planned: '2027-01-09', status: 'To Do' }])]) === all.slice(0, -11), 'việc khác "Làm báo cáo tuần" thứ Bảy: đủ ngày đó');
    ok(L([K('Họp công ty', '2027-01-09', '2027-01-09')]) === all.slice(0, -11), 'Key task tự đặt chưa có sub: tính'); ok(L([K('Họp công ty', '2027-01-09', '2027-01-09', [], 'Cancelled')]) === all, 'đã huỷ: không tính');
    ok(L([K(fx, '2027-01-04', '2027-01-08')]) === all, 'Key cố định của tháng, chưa có việc con: không tính'); ok(L([{ ...K('Việc người khác', '2027-01-09', '2027-01-09'), pic: 'Người Khác' }]) === all, 'việc của người khác: không tính'); }
  // ── gửi báo cáo tuần thật qua sendWeeklyReport
  const U = J(c.whoAmI({ pic: me })); const send = (from, to) => { run('_LV = null'); c.MAILS.length = 0; return J(c.sendWeeklyReport(U, { from, to, option: 'team' })); };
  const gate = dir !== 'crm-eyeless'; run('_TEAM = "' + dir.slice(4) + '"');
  c.WK = ['21', '22', '23'].map((d, i) => ({ _row: 7 + i, pic: me, account: 'BV Thử/Hospital/Hà Nội', typeTask: 'Visiting', typeAction: 'Visiting', start: '2026-12-' + d, finish: '2026-12-' + d, status: 'Completed', result: 'x' }));
  r = send('2026-12-21', '2026-12-27'); if (gate) ok(!r.ok && r.code === 'DAY_GAPS' && r.cur.join() === '2026-12-24,2026-12-25' && !r.next.length && /Nghỉ phép/.test(r.error), 'còn 24, 25/12 trống ⇒ chưa gửi, câu báo có nhắc Nghỉ phép', r);
  { const DG0 = J(c.dgApi_({}, { key: String(c.ssReal_().getId()).slice(-8), diag: '1', from: '2026-12-21' })); ok(DG0.ok && DG0.pics > 0 && !('error' in DG0), 'lệnh đếm dayGaps diag=1 không cần PIC', DG0); }
  { run('rrToday_ = function(){ return "2026-12-26"; }; var _dc = dgCheck_; dgCheck_ = function(){ return { n:0, cur:[], next:[] }; }; dgGate_ = dgCheck_; readActivity = function(){ return []; }'); const w0 = c.WK, V = o => { c.WK = [{ ...w0[0], ...o }]; const x = send('2026-12-21', '2026-12-27'); return x.ok ? '' : x.code + ':' + x.upd.map(y => y.why).join(); };
    ok(V({}) === '' && V({ status: 'In Progress' }) === 'NEED_UPDATE:st' && V({ result: '' }) === 'NEED_UPDATE:res' && V({ status: 'Cancel', result: '' }) === '' && V({ account: 'TBD/x', result: '' }) === '' && V({ start: '2026-12-27', finish: '2026-12-27', status: 'Not Started', result: '' }) === '', 'việc tuần này chưa cập nhật ⇒ không gửi');
    run('var _sr = stRead_; stRead_ = function(){ return { keys:[{ keyTask:"K", pic:"' + me + '", subs:[{ no:"1.1", row:9, subTask:"Việc Y", pic:"' + me + '", start:"2026-12-01", planned:"2026-12-31", status:"In Progress", progress:30, result:"a" }] }] }; }'); ok(V({}) === 'NEED_UPDATE:old', 'Công việc khác dở từ trước, tuần này chưa cập nhật ⇒ không gửi');
    run('readActivity = function(){ return [{ time:"2026-12-22 08:00:00", tab:"alltask", action:"update", target:"Việc Y" }]; }'); ok(V({}) === '', 'đã cập nhật trong tuần ⇒ gửi được'); run('stRead_ = _sr; dgCheck_ = _dc; dgGate_ = _dc'); c.WK = w0; if (gate) r = send('2026-12-21', '2026-12-27'); }
  if (!gate) { ok(r.ok, 'Eyeless: tuần này trống ngày vẫn gửi được', r); const L1 = lv('lvList').items[0]; run('var _ld = lvDays_; lvDays_ = function(){ return {}; }'); r = send('2026-12-21', '2026-12-27'); ok(!r.ok && r.code === 'DAY_GAPS' && !r.cur.length && r.next.join() === '2026-12-28,2026-12-29,2026-12-30,2026-12-31', 'Eyeless: tuần sau trống ⇒ chưa gửi', r); run('lvDays_ = _ld'); }
  r = lv('lvSave', { from: '2026-12-24', to: '2026-12-25', note: 'Việc gia đình' }); ok(r.ok, 'thêm nghỉ 24 – 25/12', r);
  r = send('2026-12-21', '2026-12-27'); ok(r.ok && c.MAILS.length === 1, 'đủ ngày nhờ nghỉ phép ⇒ gửi được', r);
  const h = (c.MAILS[0] || {}).htmlBody || '', heads = [...h.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)].map(x => x[1]);
  ok(heads.length === 6 && /^③ This week — Leave/.test(heads[2]) && /^⑥ Next week — Leave/.test(heads[5]), 'email có mục ③ và ⑥ Leave', heads);
  ok(/Thu 24\/12 – Fri 25\/12/.test(h) && /Mon 28\/12 – Thu 31\/12/.test(h) && /Việc gia đình/.test(h), 'email ghi đúng ngày + ghi chú'); ok(c.MAILS[0].attachments[0].html.includes('Next week — Leave'), 'PDF đính kèm có mục Nghỉ phép');
  if (process.env.OUT) fs.writeFileSync(path.join(process.env.OUT, dir + '-email.html'), '<meta charset="utf-8">' + h);
  const pdf = c.rfmtCrm_(c.rptData_({ pic: me }, '2026-12-21', '2026-12-27', [], '2026-12-28', '2027-01-03', [], [], []), true); ok((pdf.match(/week — Leave/g) || []).length === 2 && pdf.includes('⑥ '), 'PDF tải về có 2 mục Nghỉ phép');
  // ── đợt vắt qua 2 tuần: mỗi tuần chỉ ghi phần của tuần đó
  ok(J(c.lvFor_(me, '2026-12-30', '2027-01-03')).map(x => x.from + x.to + x.days).join() === '2026-12-302026-12-312', 'cắt đúng khoảng tuần', J(c.lvFor_(me, '2026-12-30', '2027-01-03')));
  // ── bỏ nghỉ
  r = lv('lvDel', { id, was: '2026-12-28|2026-12-31' }); ok(r.ok && gaps('2026-12-28', '2027-01-03').length === 4, 'bỏ nghỉ ⇒ ngày lại trống', r); r = lv('lvDel', { id }); ok(r.ok && r.gone, 'bỏ 2 lần không lỗi', r);
  ok(book.getSheetByName('NGHỈ PHÉP').getLastRow() === 6, 'không xoá dòng trên Sheet', book.getSheetByName('NGHỈ PHÉP').d.slice(3));
  // ── không có nghỉ phép: email y như cũ (4 mục ①–④)
  lv('lvDel', { id: lv('lvList').items[0].id }); c.WK = ['21', '22', '23', '24', '25', '28', '29', '30', '31'].map((d, i) => ({ ...c.WK[0], _row: 7 + i, start: '2026-12-' + d, finish: '2026-12-' + d }));
  r = send('2026-12-21', '2026-12-27'); const h0 = [...(c.MAILS[0] || { htmlBody: '' }).htmlBody.matchAll(/<h3[^>]*>(.)/g)].map(x => x[1]).join(''); ok(r.ok && h0 === '①②③④', 'không nghỉ phép ⇒ báo cáo giữ 4 mục như cũ', [r, h0]);
  // ── dòng gõ tay trên Sheet (ô ngày kiểu Date)
  const sh = book.getSheetByName('NGHỈ PHÉP'); sh.d[7] = []; sh.d[7][2] = me; sh.d[7][3] = new c.Date(2027, 0, 4); ok(lv('lvList').items.some(x => x.from === '2027-01-04' && x.id === 'R7'), 'nhận dòng gõ tay trên Sheet', lv('lvList').items);
  // ── qua router thật (doGet), chống ghi trùng theo rid
  const go = p => { run('_LV = null'); const t = c.handle({ parameter: { pic: me, callback: 'cb', ...p } }, 'GET').t; return JSON.parse(t.slice(3, -2)); };
  run('ordX_ = crmMigrateMaybe_ = function(){}; if (typeof tmBegin_ === "function") tmBegin_ = function(){ return null; };');
  r = go({ action: 'lvSave', from: '2027-01-12', to: '2027-01-12', rid: 'rid-1' }); const r2 = go({ action: 'lvSave', from: '2027-01-12', to: '2027-01-12', rid: 'rid-1' });
  ok(r.ok && r2.ok && r2.item.id === r.item.id && go({ action: 'lvList' }).items.filter(x => x.from === '2027-01-12').length === 1, 'router nhận lệnh, cùng rid không ghi 2 lần', [r, r2]);
  if (c.vbData_) { r = J(c.vbData_({ key: '12345678' })); ok(r.lv && r.lv.length && !('note' in r.lv[0]), 'dữ liệu cho bot không có lý do nghỉ', r.lv || r); }
}
console.log(fail ? `HỎNG ${fail}/${n}` : `Đạt ${n}/${n}`); process.exit(fail ? 1 : 0);
