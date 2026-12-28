// Thử chia lại địa bàn Viet Ha / Thang trên CRM Surgical (MMH_TerrFix.gs + Theo dõi thầu): nạp ĐỦ mã crm-surgical, dữ liệu bịa. Chạy: node tools/crm/terr_test.mjs
import { ctx } from './gas_ctx.mjs';
let fail = 0, n = 0; const ok = (c, t, x) => { n++; if (!c) { fail++; console.log('  ✗ ' + t, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } }, J = x => JSON.parse(JSON.stringify(x));
const { c, book, run } = ctx('crm-surgical'); c.DAY = '2026-12-28'; c.ME = { pic: 'Viet Ha', local: 'x', level: 'pic', admin: false, tk: true };
run(`terrDay_=function(){ return DAY; }; fuMe_=function(){ return ME; }; ss=function(){ return book; }; ssReal_=ss; fuTick_=faTick_=function(){}; fuPeople_=function(){ return []; }; bumpVersion=function(){}; sbOn_=function(){ return false; }; faSync_=function(){ return { ok:true }; };`);
const S = (nm, rows) => { const s = book.insertSheet(nm); rows.forEach((r, i) => { s.d[4 + i] = ['', '', ...r]; }); return s; };   // cột B = chỉ số 2 (mảng giả lập đếm từ 1)
const cu = (code, name, type, addr, prov, area, pic) => [code, name, type, addr, prov, area, pic], cb = (code, name, prov, pic) => [code, '', '', name, '', prov, '', pic, 1, 'Bác sĩ Thử'];
const C1 = S('1. CUSTOMER CODE', [cu('A1', 'BỆNH VIỆN MẮT TRUNG ƯƠNG', 'Hospital', '', 'Ha Noi', 'North', 'Viet Ha'), cu('A2', 'BỆNH VIỆN MẮT HÀ NỘI', 'Hospital', '', 'Ha Noi', 'North', 'Viet Ha'), cu('A3', 'BỆNH VIỆN MẮT THỬ', 'Hospital', '', 'Hai Phong', 'North', 'Viet Ha'),
  cu('A4', 'BỆNH VIỆN MẮT NGHỆ AN', 'Hospital', '', 'Nghe An', 'North', 'Viet Ha'), cu('A5', 'BỆNH VIỆN ĐÀ NẴNG', 'Hospital', '', 'Da Nang', 'South', 'Khang'), cu('A6', 'BỆNH VIỆN MẮT', 'Hospital', '', 'Ho Chi Minh', 'South', 'Khang'),
  cu('A7', 'NHÀ PHÂN PHỐI THỬ', 'Distributor', '', 'Hai Phong', 'North', 'Viet Ha'), cu('A8', 'PHÒNG KHÁM LẠ', 'Clinic', '', 'Ha Noi', 'North', 'Viet Ha'), cu('A9', 'BỆNH VIỆN MẮT SÀI GÒN - HÀ NỘI', 'Hospital', '', 'Ha Noi', 'North', 'Khang')]);
const C2 = S('2. CBC', [cb('A1', 'BỆNH VIỆN MẮT TRUNG ƯƠNG', 'Ha Noi', 'Viet Ha'), cb('', 'BVMTW', 'Hanoi', 'Viet Ha'), cb('', 'BV Thử', 'Hai Phong', 'Viet Ha'), cb('A5', 'BỆNH VIỆN ĐÀ NẴNG', 'Da Nang', 'Khang'), cb('A6', 'BỆNH VIỆN MẮT', 'Ho Chi Minh', 'Khang'), cb('A2', 'BỆNH VIỆN MẮT HÀ NỘI', 'Ha Noi', 'Viet Ha')]);
const W = S('6. WEEKLY REPORT', [['1', 'FY68', '202612', '', '', 'Viet Ha', 'BỆNH VIỆN MẮT TRUNG ƯƠNG/Hospital/Ha Noi/North']]), W0 = JSON.stringify(W.d);
const pic1 = () => C1.d.slice(4).map(r => r[8]).join('|'), pic2 = () => C2.d.slice(4).map(r => r[9]).join('|'), a1 = pic1(), a2 = pic2(), api = o => J(run('fuRoute_("fuTerr", ' + JSON.stringify({ key: '12345678', ...o }) + ')'));

ok(!api({ key: 'x' }).ok, 'sai khoá ⇒ từ chối'); let r = api({ op: 'status' }); ok(r.ok && !r.on && r.n === 6, 'xem trước: 4 khách + 2 người liên hệ', r);
ok(!api({ op: 'run' }).ok && pic1() === a1, 'chưa tới ngày ⇒ không đổi'); r = J(run('faSyncApi_({ key:"12345678" })')); ok(!r.terr && pic1() === a1, 'lượt đồng bộ trước 04/01 không đổi gì');
r = api({ op: 'plan' }); const L = book.getSheetByName('_CHIA ĐỊA BÀN'); ok(L.d.length - 2 === 6 && L.d[2][9] === 'Kế hoạch', 'ghi danh sách kế hoạch', L.d);
c.DAY = '2027-01-04'; r = J(run('faSyncApi_({ key:"12345678" })')); ok(r.terr && r.terr.n === 6 && r.terr.left === 0, 'sáng 04/01 tự đổi', r);
ok(pic1() === 'Thang|Viet Ha|Thang|Viet Ha|Thang|Khang|Viet Ha|Viet Ha|Viet Ha', 'PIC danh sách khách', pic1()); ok(pic2() === 'Thang|Viet Ha|Thang|Khang|Khang|Viet Ha', 'PIC người liên hệ; Đà Nẵng của Khang giữ nguyên', pic2());
ok(JSON.stringify(W.d) === W0, 'lịch sử đi địa bàn không đổi'); ok(L.d.slice(2).every(x => x[9] === 'Đã đổi') && L.d.length - 2 === 6, 'sao lưu thay dòng kế hoạch', L.d);
C1.d[4][8] = 'Khang'; r = J(run('faSyncApi_({ key:"12345678" })')); ok(!r.terr && C1.d[4][8] === 'Khang', 'chỉ chạy 1 lần, người dùng sửa tay thì giữ'); C1.d[4][8] = 'Thang';
r = api({ op: 'undo' }); ok(r.ok && r.n === 6 && pic1() === a1 && pic2() === a2, 'hoàn tác', [r, pic1(), pic2()]);

// Theo dõi thầu
const own = (o, d) => { c.DAY = d; return run('fuOwner_(' + JSON.stringify(o) + ')'); }, A = '2027-01-04', B = '2027-01-03', g = [{ code: 'AZ35WS', kind: 'ghim' }];
ok(own({ prov: 'Hải Phòng', hosp: 'x', own: 'Viet Ha', pic: 'Viet Ha' }, B) === 'Viet Ha' && own({ prov: 'Hải Phòng', hosp: 'x', own: 'Viet Ha', pic: 'Viet Ha' }, A) === 'Thang', 'gói cũ ghi Viet Ha ⇒ từ 04/01 về Thang');
ok(own({ prov: 'Đà Nẵng', hosp: 'Bệnh viện Đà Nẵng', itemsJson: JSON.stringify(g), own: 'Viet Ha' }, A) === 'Khang' && own({ prov: 'Đà Nẵng', hosp: 'Bệnh viện Đà Nẵng', itemsJson: '[{"code":"MSL28","kind":"dao"}]' }, A) === 'Thang', 'Đà Nẵng: ghim da Khang, dao Thang');
ok(own({ prov: 'Hà Nội', hosp: 'Cơ sở lạ', own: 'Thang' }, A) === 'Thang' && own({ prov: '', hosp: 'x', own: 'Khang', pic: 'Giang' }, A) === 'Khang', 'không rõ ⇒ theo cột đã ghi');
c.DAY = A; run('faFy_(); faPriceOf_=function(){ return { per:100000, est:0 }; }'); const d = o => J(run('faDerive_(' + JSON.stringify({ man: '', code: '', type: '', qty: 0, dur: 12, start: 0, grp: '', kenh: 'Thầu', stage: '', src: 'KQ', ...o }) + ')'));
r = d({ prov: 'Đà Nẵng', hosp: 'Bệnh viện Đà Nẵng', type: 'GHIM', code: 'AZ35WS', npp: 'Hùng Vĩ' }); ok(r.pic === 'Khang' && r.npp === 'An Tâm', 'dự báo ghim da Đà Nẵng = Khang, An Tâm', [r.pic, r.npp, r.kindName]);
r = d({ prov: 'Đà Nẵng', hosp: 'Bệnh viện Đà Nẵng', type: 'MSL', code: 'MSL28', npp: 'Hùng Vĩ' }); ok(r.pic === 'Thang' && r.npp === 'Hùng Vĩ', 'dao Đà Nẵng = Thang', [r.pic, r.npp]);
r = d({ prov: 'Hà Nội', hosp: 'Bệnh viện Mắt Hà Nội', type: 'MSL', code: 'MSL28', npp: 'Hùng Vĩ' }); ok(r.pic === 'Viet Ha', 'Hà Nội theo tên bệnh viện', r.pic);
ok(run('fuWho_("Giang","Hải Phòng","x","")') === 'Giang' && run('fuWho_("Viet Ha","Hải Phòng","x","")') === 'Thang', 'người theo dõi cũ: chỉ đổi Viet Ha / Thang');
console.log(fail ? fail + ' LỖI / ' + n : 'Đạt ' + n + ' phép thử'); process.exit(fail ? 1 : 0);
