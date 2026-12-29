// Thử lịch sử chăm sóc của case Mở mới (MMH_NaCare.gs): mọi loại hoạt động đều tính. Nạp ĐỦ mã 5 backend CRM, dữ liệu bịa. Chạy: node tools/crm/nacare_test.mjs
import fs from 'node:fs'; import path from 'node:path'; import { ctx, ROOT } from './gas_ctx.mjs';
let fail = 0, n = 0; const ok = (c, t, x) => { n++; if (!c) { fail++; console.log('  ✗ ' + t, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } }, J = x => JSON.parse(JSON.stringify(x));
const DIR = ['crm-dental', 'crm-surgical', 'crm-eyeless', 'crm-thai', 'crm-thai-dental'], read = d => fs.readFileSync(path.join(ROOT, 'backends', d, 'MMH_NaCare.gs'), 'utf8');
ok(DIR.every(d => read(d) === read(DIR[0])), 'file giống hệt ở 5 backend');
const w = (acc, action, start, status = 'Completed', pic = 'An') => ({ pic, acc, start, status, action, result: 'x' });
const W = [w('A', 'Telephone', '2026-12-10'), w('B', 'Email', '2026-12-10'), w('C', 'Message', '2026-12-10'), w('D', 'Visiting', '2026-12-10'), w('E', 'Telephone', '2026-12-22'), w('F', 'Telephone', '2026-12-10', 'Cancel'),
  w('G', 'Telephone', '2026-12-10', 'Completed', 'Binh'), w('H', 'Telephone', '2026-12-01'), w('H', 'Visiting', '2026-12-05'), w('H', 'Telephone', '2026-12-20'), w('I', '', '2026-12-10')];
for (const d of DIR) {
  const { c, run } = ctx(d), th = /thai/.test(d); c.W = W;
  run('NA_ENV.weekly=function(){ return W; }; NA_ENV.ss=function(){ return book; }; naReadAll_=function(){ return "ABCDEFGHI".split("").map(function(a){ return { pic:"An", account:a, orderDate:"2026-12-20", status:"Pending" }; }); };');
  const P = a => J(run(`naWeeklyProof_("An","${a}","2026-12-20")`)), T = a => run(`naWeeklyText_(naWeeklyProof_("An","${a}","2026-12-20"))`), none = /chưa có|no visit/i;   // biểu thức app dùng
  for (const [a, k] of [['A', 'Telephone'], ['B', 'Email'], ['C', 'Message'], ['D', 'Visiting']]) ok(P(a).n === 1 && P(a).by[k] === 1 && T(a).includes(k + ' 1') && !none.test(T(a)), d + ': ' + k + ' được tính', [P(a), T(a)]);
  ok(P('I').n === 1 && !none.test(T('I')), d + ': chưa ghi loại vẫn tính', P('I'));
  ok(P('H').n === 3 && P('H').last === '2026-12-20' && /Telephone 2, Visiting 1/.test(T('H')), d + ': đếm từng loại, đúng ngày ghi nhận vẫn tính', T('H'));
  for (const a of ['E', 'F', 'G', 'Z']) ok(P(a).n === 0 && none.test(T(a)), d + ': ' + a + ' không tính', [P(a), T(a)]);
  ok(P('E').after === 1 && /2026-12-20/.test(T('E')), d + ': ghi sau ngày ⇒ nói rõ', T('E'));
  ok(th === /activit/.test(T('H')), d + ': đúng ngôn ngữ', T('H'));
  const M = a => J(run(`naCheck_({pic:"An",account:"${a}",npp:"N",orderDate:"2026-12-20",type:"new_account",files:[{kind:"dist"}],checklist:{first:1,month:1,mail:1},eff:{ctx:"x",act:"x",ksh:"x",ksf:"x",rows:[{qty:1}]}})`)), need = d !== 'crm-dental';
  if (d === 'crm-dental') run('NA_ENV.needOrder=function(){ return true; }'); else run('NA_ENV.needOrder=function(){ return false; }');
  ok(M('A').length === 0 && M('B').length === 0 && M('C').length === 0, d + ': chỉ gọi điện / email / nhắn tin vẫn gửi được', M('A'));
  ok(M('E').length === (need ? 1 : 0) && (!need || /2026-12-20/.test(M('E')[0])) && M('Z').length === (need ? 1 : 0), d + ': thiếu lịch sử thì báo đúng lý do', M('E'));
  const g = J(run('naCareDiag_({key:"12345678"})')); ok(g.ok && g.case_.Pending.case_ === 9 && g.case_.Pending.coLichSu === 6 && g.case_.Pending.chiLoaiKhacVisiting === 4 && g.case_.Pending.chiSauNgay === 1 && g.case_.Pending.chiDongNghiep === 1 && g.case_.Pending.khongCo === 1, d + ': chẩn đoán', g);
  ok(!J(run('naCareDiag_({key:"x"})')).ok, d + ': sai khoá ⇒ từ chối');
}
console.log(fail ? `✗ ${fail}/${n} mục hỏng` : `✓ ${n} mục đạt`); process.exit(fail ? 1 : 0);
