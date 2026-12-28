// Thử đổi tên khách theo file chia địa bàn (MMH_NameFix.gs): nạp ĐỦ mã crm-surgical, dữ liệu bịa. Chạy: node tools/crm/ten_test.mjs
import { ctx } from './gas_ctx.mjs';
let fail = 0, n = 0; const ok = (c, t, x) => { n++; if (!c) { fail++; console.log('  ✗ ' + t, x === undefined ? '' : JSON.stringify(x).slice(0, 900)); } }, J = x => JSON.parse(JSON.stringify(x));
const { c, book, run } = ctx('crm-surgical'); c.DAY = '2026-12-28';
run(`terrDay_=function(){ return DAY; }; ss=function(){ return book; }; ssReal_=ss; bumpVersion=function(){}; sbOn_=function(){ return false; }; terrAuto_=function(){ return null; }; faSync_=function(){ return { ok:true }; };`);
const S = (nm, rows, hd) => { const s = book.insertSheet(nm); if (hd) s.d[3] = ['', '', ...hd]; rows.forEach((r, i) => { s.d[4 + i] = ['', '', ...r]; }); return s; };   // cột B = chỉ số 2
const V = J(run('NMF.L')), V0 = V.find(x => x[0] === 'NHN-HO0140'), V1 = V.find(x => x[0] === 'NHN-HO0137'), V2 = V.find(x => x[0] === 'NBG-OT0239');
const cu = (code, name, prov, pic) => [code, name, 'Hospital', 'địa chỉ', prov, 'North', pic];
const C1 = S('1. CUSTOMER CODE', [...V.map(x => cu(x[0], x[2], x[1], 'Viet Ha')), cu('Z1', 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC', 'Hue', 'Viet Ha'), cu('Z2', 'BỆNH VIỆN VIỆT ĐỨC 2', 'Ha Noi', 'Viet Ha')]);
const C2 = S('2. CBC', [['NHN-HO0140', '', '', 'Bệnh viện  Việt Đức', '', 'Ha Noi', '', 'Viet Ha', 1, 'Bác sĩ Thử'], ['Z1', '', '', 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC', '', 'Hue', '', 'Viet Ha', 1, 'Bác sĩ Thử']]);
const wk = (no, pic, acc) => [no, 'FY68', '202612', '2026-12-01', '2026-12-01', pic, acc];
const W = S('6. WEEKLY REPORT', [wk(1, 'Viet Ha', 'BỆNH VIỆN VIỆT ĐỨC/Hospital/Ha Noi/North'), wk(2, 'Khang', 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC/Hospital/Hue/North'), wk(3, 'Khang', 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC/Hospital/Ha Noi/North'), wk(4, 'Viet Ha', 'MMH'), wk(5, 'Viet Ha', '')]);
const P = S('7. PRODUCT PRESENTATION', [[1, 'BỆNH VIỆN ĐA KHOA TỈNH BẮC GIANG//Bac Giang/North', 'Viet Ha']]), A = S('8. ADP', [[1, 'BỆNH VIỆN VIỆT ĐỨC/Hospital/Ha Noi/North', 'Viet Ha']]);
const N = S('16. NEW ACCOUNT & SKU', [['NA1', 'Viet Ha', 'BỆNH VIỆN MẮT TỈNH HƯNG YÊN', 'Hung Yen']], ['Case ID', 'PIC', 'Account name', 'Province']); S('3. SALE ORDER', []);
const snap = () => JSON.stringify([C1.d, C2.d, W.d, P.d, A.d, N.d]), s0 = snap(), api = o => J(run('fuRoute_("fuTen", ' + JSON.stringify({ key: '12345678', ...o }) + ')'));

ok(V.length === 27 && new Set(V.map(x => x[2])).size === 27 && V.every(x => x[3] && !x[3].includes('/')), 'đủ 27 tên, tên mới không có dấu "/"');
ok(!api({ key: 'x' }).ok, 'sai khoá ⇒ từ chối'); let r = api({ op: 'status' }); ok(r.ok && r.n === 27 + 1 + 2 + 1 + 1 + 1 && r.miss === 0 && !r.done, 'xem trước đúng số dòng', r);
r = api({ op: 'plan' }); ok(snap() === s0, 'xem trước không đổi dữ liệu'); const L = book.getSheetByName('_ĐỔI TÊN KHÁCH'); ok(L.d.length - 2 === 33 && L.d[2][8] === 'Kế hoạch', 'ghi danh sách kế hoạch', L.d.length);
ok(run('nmfIn_({action:"saveWeekly",_acc:"BỆNH VIỆN VIỆT ĐỨC/Hospital/Ha Noi/North"})') === 0, 'chưa đổi thì lệnh từ app giữ nguyên tên cũ');
r = api({ op: 'run' }); ok(r.ok && r.n === 33 && r.left === 0, 'đổi hết, không còn dòng sót', r);
ok(V.every((x, i) => C1.d[4 + i][3] === x[3] && C1.d[4 + i][2] === x[0] && C1.d[4 + i][8] === 'Viet Ha'), 'CUSTOMER CODE: tên mới, mã và PIC giữ nguyên');
ok(C1.d[31][3] === 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC' && C1.d[32][3] === 'BỆNH VIỆN VIỆT ĐỨC 2' && C2.d[5][5] === 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC', 'khách khác tỉnh cùng tên / tên gần giống không bị đổi');
ok(C2.d[4][5] === V0[3] && W.d[4][8] === V0[3] + '/Hospital/Ha Noi/North' && W.d[4][7] === 'Viet Ha' && W.d[5][8] === 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC/Hospital/Hue/North' && W.d[6][8] === V1[3] + '/Hospital/Ha Noi/North' && W.d[6][7] === 'Khang' && W.d[7][8] === 'MMH', 'CBC + lịch sử đi địa bàn theo tên mới, PIC người đi giữ nguyên', W.d.slice(4));
ok(P.d[4][3] === V2[3] + '//Bac Giang/North' && A.d[4][3] === V0[3] + '/Hospital/Ha Noi/North' && N.d[4][4] === 'Bệnh viện Mắt Hưng Yên', 'thuyết trình, ADP, mở mới', [P.d[4], A.d[4], N.d[4]]);
ok(L.d.slice(2).every(x => x[8] === 'Đã đổi') && L.d.length - 2 === 33, 'sao lưu thay dòng kế hoạch');
r = api({ op: 'run' }); ok(r.n === 0 && L.d.length - 2 === 33, 'chạy lại không đổi gì', r);
// máy còn mở bản cũ
const q = o => J(run('(function(){ var p=' + JSON.stringify(o) + '; nmfIn_(p); return p; })()'));
r = q({ action: 'saveWeekly', _acc: 'BỆNH VIỆN VIỆT ĐỨC/Hospital/Ha Noi/North', data: { account: 'BỆNH VIỆN VIỆT ĐỨC/Hospital/Ha Noi/North', plan: 'BỆNH VIỆN VIỆT ĐỨC' } });
ok(r._acc.startsWith(V0[3]) && r.data.account.startsWith(V0[3]) && r.data.plan === 'BỆNH VIỆN VIỆT ĐỨC', 'lệnh gửi tên cũ ⇒ tên mới, chữ trong kế hoạch giữ nguyên', r);
r = q({ action: 'saveWeekly', data: JSON.stringify({ account: 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC/Hospital/Ha Noi/North' }) }); ok(JSON.parse(r.data).account.startsWith(V1[3]), 'data dạng chữ JSON cũng đổi', r);
r = q({ action: 'saveCustomer', data: { name: 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC', province: 'Hue' } }); ok(r.data.name === 'BỆNH VIỆN ĐẠI HỌC Y DƯỢC', 'khách mới khác tỉnh cùng tên ⇒ không đổi', r);
W.d[9] = ['', '', ...wk(6, 'Thang', 'BỆNH VIỆN VIỆT ĐỨC/Hospital/Ha Noi/North')]; r = J(run('faSyncApi_({ key:"12345678" })')); ok(r.ten && r.ten.n === 1 && W.d[9][8].startsWith(V0[3]), 'dòng gõ tay tên cũ tự sửa ở lượt mỗi giờ', r);
c.DAY = '2027-02-01'; W.d[10] = ['', '', ...wk(7, 'Thang', 'BỆNH VIỆN VIỆT ĐỨC/Hospital/Ha Noi/North')]; r = J(run('faSyncApi_({ key:"12345678" })')); ok(!r.ten && W.d[10][8].startsWith('BỆNH VIỆN VIỆT ĐỨC/'), 'hết hạn tự sửa sau 31/01/2027', r); W.d.length = 10; c.DAY = '2026-12-28';
ok(JSON.stringify(J(run('nmfAlt_("NBG-OT0239", ' + JSON.stringify(V2[3]) + ')'))) === JSON.stringify([V2[2], 'Bệnh viện Đa khoa Bắc Ninh số 1', 'Bệnh viện Đa khoa tỉnh Bắc Giang']), 'tên phụ gồm tên cũ và tên trước sáp nhập', J(run('nmfAlt_("NBG-OT0239", ' + JSON.stringify(V2[3]) + ')')));
W.d.length = 9; r = api({ op: 'undo' }); ok(r.ok && r.n === 33, 'trả lại', r); ok(snap() === s0, 'dữ liệu về đúng như trước');
console.log(fail ? fail + ' LỖI / ' + n : 'Đạt ' + n + ' phép thử'); process.exit(fail ? 1 : 0);
