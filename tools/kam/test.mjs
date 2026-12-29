// Thử RH_KeyAcc.gs với dữ liệu GIẢ (tên khách bịa): node tools/kam/test.mjs — chạy ở PR (check.yml)
import assert from 'node:assert/strict';
import { makeCtx } from './sim.mjs';
const d = s => new Date(s + 'T00:00:00+07:00');
const CUST = ['', 'Customer code', 'Account name', 'Account type', 'Address', 'Province', 'Area', 'MMH sales PIC', 'FY', 'Ngày', 'Tháng', 'CBC', 'Đơn', 'Ghi chú'];
const WEEK = ['', 'No.', 'FY', 'Start Month', 'Start date', 'Finish date', 'Sales PIC', 'Check account name', 'Account type (auto)', 'Province (auto)', 'Area (auto)', 'Product group', 'Type task', 'Type action', 'Sales Process', 'Plan', 'Task Result', 'Task Status', 'fb', 'Next', 'Stop', 'Photo link (Drive)'];
const ORD = ['', 'Customer code', 'CBC code', 'Kênh', 'FY', 'Month', 'Day', 'Order No.', 'Account type', 'Account name', 'Address', 'Province', 'Area', 'a', 'b', 'c', 'MMH sales PIC', 'Detail product', 'Product type', 'Quantity', 'Unit price', 'Amount', 'Partner', 'Partner type', 'z', 's', 'g', 'Order Type', 't', 'k', 'ct', 'Duyệt'];
const FAC = ['Mức độ ưu tiên', 'Nhóm khách hàng', 'Bệnh viện', 'Tỉnh thành', 'PIC phụ trách', 'Chuyên khoa', 'Nhóm sản phẩm', 'Nhu cầu ước tính / năm (cái · sợi)', 'Hiệu lực đến (sớm nhất)', 'Còn (tháng)', 'Hãng đang giữ (gói gần nhất)', 'Doanh số MMH đang có (USD / năm)', 'Loại chủ đầu tư', 'Mã bệnh viện', 'Số TBMT gần nhất', 'SL các gói đang hiệu lực (cộng dồn)', 'Trong đó MANI', 'Kế hoạch LCNT / TBMT mới (chưa rõ danh mục)', 'Nhu cầu / năm theo giá MMH (USD)'];
const c = (code, name, type, prov, pic, note = '') => ['', code, name, type, '', prov, 'North', pic, '', '', '', '', '', note];
const w = (pic, acc, day, o = {}) => ['', 1, 'FY68', 202611, d(day), d(day), pic, acc, '', '', '', '', '', o.act || 'Visiting', '', '', '', o.st || 'Completed', '', '', '', o.ph === undefined ? 'https://x/abc' : o.ph];
const o = (code, name, day, amt, ot = '', ap = 'Đã duyệt') => ['', code, '', '', '', '', d(day), 'No.1', '', name, '', '', '', '', '', '', 'Viet', '', 'Jizai', 1, amt, amt, '', '', '', '', '', ot, '', '', '', ap];
const f = (name, prov, sp, g, need, rev, act, mani, id, needV, end = '2027-05-01') => ['1', 'x', name, prov, 'Viet', sp, g, need, d(end), 4, 'MANI', rev, 'Bệnh viện', id, 'IB1', act, mani, '', needV];
const pad = n => [['TIÊU ĐỀ'], ['ghi chú']].slice(0, n);
const dent = [...pad(2), CUST, c('D1', 'BỆNH VIỆN ĐA KHOA SÔNG XANH', 'Hospital', 'Hanoi', 'Viet'), c('D2', 'Nha khoa Mây Trắng', 'Clinic', 'Hanoi', 'Viet'), c('D3', 'Bệnh viện Quốc tế Núi Cao', 'Hospital', 'Hanoi', 'Viet'), c('D4', 'Đại học Y Đồng Lúa', 'University', 'Hanoi', 'Viet'),
  c('D5', 'Cửa hàng Bến Đò', 'Dealer', 'Hanoi', 'Viet'), c('D6', 'Công ty NPP Trăng Non', 'Distributor', 'Hanoi', 'Viet'), c('D7', 'TBD', 'Clinic', 'Hanoi', 'Viet'), c('D8', 'Bệnh viện Sông Xanh cơ sở 2', 'Hospital', 'Hanoi', 'Viet'),
  ...Array.from({ length: 40 }, (_, i) => c('C' + i, 'Nha khoa số ' + (100 + i), 'Clinic', 'Hanoi', 'Viet')), ...Array.from({ length: 70 }, (_, i) => c('P' + i, 'Phòng khám ' + (300 + i), 'Clinic', 'Ho Chi Minh', 'Phuong')), c('V1', 'Bệnh viện Biển Bạc', 'Hospital', 'Da Nang', 'Vinh')];
const surg = [...pad(2), CUST, c('S1', 'BỆNH VIỆN MẮT ĐỒI THÔNG', 'Hospital', 'Ha Noi', 'Viet Ha', 'Private/Public: Public'), c('S2', 'BỆNH VIỆN MẮT HOA SEN', '', 'Ha Noi', 'Viet Ha', 'Private/Public: Private'), c('S3', 'BỆNH VIỆN MẮT CÁT TRẮNG', 'Hospital', 'Ho Chi Minh', 'Khang')];
const SET = [['QUIZ', ''], ['CÀI ĐẶT', ''], ['Trạng thái (Mở / Đóng)', 'Mở'], ['Số giây câu 1', 10], ['Số giây câu 2', 10], ['Số giây câu 3', 10], ['Link quiz', 'https://x/kam/?k=khoaquizgia01'], ['Link màn chiếu', 'https://x/kam/?k=khoaquizgia01&v=tv']];
const X = makeCtx({ now: '2026-12-22T10:00:00+07:00', books: { '1aDNxU4zgH5Jl96eTqtsbc53A61Feu3tkb5ecm20yD4A': { 'HƯỚNG DẪN & CÀI ĐẶT': SET },
  '13aLqhO4H7he4LeHWNCdwNRhGXcIzieuNtFcA0BJJJj0': { '1. CUSTOMER CODE': dent, '3. SALE ORDER': [...pad(2), ORD, o('D2', 'Nha khoa Mây Trắng', '2026-10-05', 26000000), o('D1', 'x', '2026-10-05', 26000000, '1. Đơn từ trúng thầu'), o('D5', 'x', '2025-10-05', 9e9), o('D5', 'x', '2026-10-05', 9e9, '', 'Từ chối'), o('D6', 'x', '2026-10-05', 9e9)],
    '6. WEEKLY REPORT': [...pad(2), WEEK, w('Viet', 'Nha khoa Mây Trắng/Clinic/Hanoi/North', '2026-10-01'), w('Viet', 'Nha khoa Mây Trắng/Clinic/Hanoi/North', '2026-11-01'), w('Viet', 'BỆNH VIỆN ĐA KHOA SÔNG XANH/Hospital/Hanoi/North', '2026-11-02'),
      w('Viet', 'Nha khoa Mây Trắng/Clinic/Hanoi/North', '2026-08-31'), w('Viet', 'Nha khoa Mây Trắng/Clinic/Hanoi/North', '2026-12-30'), w('Viet', 'Nha khoa Mây Trắng/Clinic/Hanoi/North', '2026-11-03', { ph: '' }), w('Viet', 'Nha khoa Mây Trắng/Clinic/Hanoi/North', '2026-11-03', { st: 'Not Started' }), w('Viet', 'Nha khoa Mây Trắng/Clinic/Hanoi/North', '2026-11-03', { act: 'Message' }), w('Viet', 'TBD/Clinic/Hanoi/North', '2026-11-03')] },
  '16ke8ZRvmbG6TUte-oDLFSGzKbW9_PA98EJnLo5LoauM': { '1. CUSTOMER CODE': surg, '3. SALE ORDER': [...pad(2), ORD], '6. WEEKLY REPORT': [...pad(2), WEEK, w('Viet Ha', 'BỆNH VIỆN MẮT HOA SEN///', '2026-11-02')] },
  '14zTCHbzld_d1nCshYJnMERFbx1myk20Rx148oOV6Txo': { 'Mã bệnh viện': [['Mã bệnh viện (muasamcong)', 'Tên mới nhất', 'Tỉnh thành', 'Số cách viết', 'Các cách viết · nguồn', 'Mã khách CRM Surgical'], ['vn01', 'Bệnh viện Đa khoa Sông Xanh', 'Hà Nội', 1, 'BVĐK Sông Xanh · KQTT', ''], ['vn02', 'Trung tâm Nhãn khoa Đồi Thông', 'Hà Nội', 1, '', 'S1, S9']],
    'Bệnh viện × sản phẩm': [FAC, f('Bệnh viện Đa khoa Sông Xanh', 'Hà Nội', 'Nha khoa', 'Trâm nội nha cầm tay', 1000, 300, 1000, 900, 'vn01', 400), f('Bệnh viện Đa khoa Sông Xanh', 'Hà Nội', 'Nhãn khoa', 'Dao nhãn khoa', 5000, 9999, 5000, 5000, 'vn01', 9999), f('Trung tâm Nhãn khoa Đồi Thông', 'Hà Nội', 'Nhãn khoa', 'Dao nhãn khoa', 2000, 700, 2000, 2000, 'vn02', 700),
      f('Trung tâm Nhãn khoa Đồi Thông', 'Hà Nội', 'Ngoại khoa', 'Ghim da', 50, 100, 50, 50, 'vn02', 100), f('Bệnh viện Rừng Xa', 'Nghệ An', 'Nha khoa', 'Composite (MMG)', 70, 0, 0, 0, 'vn03', 600)],
    'Mặt hàng': [['Chuyên khoa', 'Hàng MANI?', 'Giá trị / năm (USD)', 'Doanh số MMH / năm (USD)'], ['Nha khoa', 'MANI', 1000, 500], ['Nha khoa', '', 1000, 900], ['Nhãn khoa', 'MANI', 1000, 900]] } } });

const L = X.run('kaBuild_()'); assert.equal(L.acc, 47 + 70 + 1 + 3); assert.equal(L.fy, 'FY68');
const k = X.props.KA_KEY, ss = X.book('1aDNxU4zgH5Jl96eTqtsbc53A61Feu3tkb5ecm20yD4A'), A = () => { const v = ss.getSheetByName('ĐỊA BÀN').getDataRange().getValues(), h = v[0]; return Object.fromEntries(v.slice(1).map(r => [r[2], Object.fromEntries(h.map((x, i) => [x, r[i]]))])); };
let a = A();
assert.equal(a.D7, undefined, 'TBD không tính'); assert.equal(a.D1['Nhóm khách hàng'], 'Bệnh viện công lập'); assert.equal(a.D3['Nhóm khách hàng'], 'Bệnh viện tư nhân'); assert.equal(a.D4['Nhóm khách hàng'], 'Trường Đại học'); assert.equal(a.D5['Nhóm khách hàng'], 'Đại lý'); assert.equal(a.S2['Nhóm khách hàng'], 'Bệnh viện tư nhân');
assert.equal(a.D2['Lượt đi địa bàn FY'], 2, 'chỉ Visiting · Completed · có ảnh · trong FY · đến hôm nay');
assert.equal(a.D1['Doanh số từ thầu / năm (USD)'], 300, 'Dental chỉ tính hàng nha khoa'); assert.equal(a.D1['Doanh số từ đơn hàng 12 tháng (USD)'], 0, 'đơn từ trúng thầu không cộng 2 lần');
assert.equal(a.D2['Doanh số MMH 1 năm (USD)'], 500, 'đơn 26 triệu = 1.000 USD × tỉ lệ 50%'); assert.equal(a.D2['Hạng doanh số'], 1); assert.equal(a.D1['Hạng doanh số'], 2); assert.equal(a.D5['Doanh số MMH 1 năm (USD)'], 0, 'đơn cũ / từ chối bỏ'); assert.equal(a.D6['Hạng doanh số'], '', 'NPP không xếp hạng');
assert.equal(a.S1['Doanh số từ thầu / năm (USD)'], 700, 'Surgical nối theo mã CRM, chỉ hàng nhãn khoa');
assert.ok(ss.getSheetByName('BỆNH VIỆN CHƯA CÓ TRÊN CRM').getDataRange().getValues().some(r => r[2] === 'Bệnh viện Rừng Xa'));
/* sửa tay được giữ khi dựng lại */
{ const sh = ss.getSheetByName('ĐỊA BÀN'), v = sh.getDataRange().getValues(), h = v[0], i = v.findIndex(r => r[2] === 'D8'), j = v.findIndex(r => r[2] === 'D3'); sh.getRange(i + 1, h.indexOf('Gộp vào mã KH (sửa tay)') + 1).setValue('D1'); sh.getRange(j + 1, h.indexOf('Nhóm khách hàng (sửa tay)') + 1).setValue('Bệnh viện công lập'); }
X.run('kaBuild_()'); a = A(); assert.equal(a.D8['Gộp vào mã KH'], 'D1'); assert.equal(a.D3['Nhóm khách hàng'], 'Bệnh viện công lập'); assert.equal(a.D3['Nhóm khách hàng (sửa tay)'], 'Bệnh viện công lập');
/* quiz */
assert.equal(k, 'khoaquizgia01', 'giữ khoá của mã QR đã gửi');
assert.equal(X.call('kaMeta', { k: 'sai' }).code, 'KEY'); assert.equal(X.call('kaStart', { pic: 'Viet' }).code, 'KEY');
const m = X.call('kaMeta', { k }); assert.deepEqual(m.sec, [10, 10, 10]);
const s = X.call('kaStart', { k, pic: 'Viet' }); assert.equal(s.tiles.length, 12); assert.ok(!s.acc.some(x => x[0] === 'D6' || x[0] === 'D8')); assert.ok(s.tiles.includes('D1') && s.tiles.includes('D2')); assert.ok(!JSON.stringify(s).includes('300'), 'không gửi doanh số trước khi trả lời');
const r = X.call('kaDone', { k, pic: 'Viet', a1: '100-200', a2: 'cl', a3: ['D1', 'D2', 'D4', 'D5'], ms: [1000, 2000, 9000], rid: 'r1' }).r;
assert.equal(r.q1.total, 47); assert.equal(r.q1.ok, 1); assert.equal(r.q2.byVisit, 'Phòng khám'); assert.equal(r.q2.ok, 0); assert.equal(r.q2.byRev, 'Phòng khám'); assert.equal(r.q3.picks.length, 3); assert.equal(r.q3.hit, 2); assert.equal(r.q3.topV, 3); assert.deepEqual(r.q3.top.map(e => e.c), ['D2', 'D1']);
X.call('kaDone', { k, pic: 'Viet', a1: '100-200', a2: 'cl', a3: ['D1'], rid: 'r1' }); X.call('kaDone', { k, pic: 'Phuong', a1: '', a2: '', a3: [], rid: 'r2', thu: '1' });
assert.equal(ss.getSheetByName('KẾT QUẢ QUIZ').getLastRow(), 2, 'gửi lại cùng lượt / chạy thử không ghi thêm');
const e = X.call('kaDone', { k, pic: 'Vinh', a1: '', a2: '', a3: [], rid: 'r3' }).r; assert.equal(e.q1.total, 1); assert.equal(e.q2.byVisit, ''); assert.equal(e.q3.hit, 0);
const bd = X.call('kaBoard', { k }); assert.deepEqual(bd.rows.map(x => x.pic), ['Viet', 'Vinh']); assert.equal(bd.rows[0].hit, 2); assert.equal(bd.rows[0].a1, '100-200');
/* khoảng đáp án câu 1: liền nhau, mốc đầu / cuối đúng khoảng */
assert.deepEqual(m.bands, ['100-200', '200-500', '500-800', '>800']);
for (const [n, b] of [[1, 0], [200, 0], [201, 1], [500, 1], [501, 2], [800, 2], [801, 3], [5000, 3]]) { const q = X.run(`JSON.stringify(kaJudge_({ pic: 'Viet', grp: [['Phòng khám', ${n}, 0, 0, 0]], ent: [] }, { a1: '${m.bands[b]}', a2: '', a3: [] }).q1)`); assert.equal(JSON.parse(q).ok, 1, n + ' địa bàn'); }
/* câu 4 (29/12/2026): lưu lựa chọn ở 2 cột cuối; sheet cũ 17 cột tự thêm tiêu đề; trang cũ không gửi a4 vẫn ghi được */
{ const sh = ss.getSheetByName('KẾT QUẢ QUIZ'), H = sh.d[0].slice(); assert.deepEqual(H.slice(16), ['Mã lượt', 'Câu 4 · chọn', 'Câu 4 · giây trả lời']); assert.equal(sh.d[1][17], '', 'trang cũ'); sh.d = [H.slice(0, 17), sh.d[1].slice(0, 17)];
  const g = (rid, o) => { X.call('kaDone', { k, pic: 'Vinh', a1: '', a2: '', a3: [], rid, ...o }); return sh.d[sh.getLastRow() - 1]; };
  let q = g('r4', { a4: 'Giám đốc', ms4: 2440 }); assert.deepEqual(sh.d[0], H); assert.deepEqual(q.slice(16), ['r4', 'Giám đốc', 2.4]); assert.equal(sh.d[1].length, 17, 'dòng cũ giữ nguyên');
  q = g('r5', { a4: '', ms4: 10000 }); assert.deepEqual(q.slice(16), ['r5', '(hết giờ)', 10]); q = g('r6', { a4: '=IMPORTXML("x")', ms4: 1 }); assert.equal(q[17], '(hết giờ)', 'chỉ nhận 3 lựa chọn'); delete X.cache.ka_board; assert.equal(X.call('kaBoard', { k }).rows.length, 2); }
/* Thang dùng chung địa bàn Viet Ha tới khi CRM có dòng của Thang; Trang (Eyeless) chỉ làm câu 4 */
{ const sh = ss.getSheetByName('KẾT QUẢ QUIZ'), g = pic => X.call('kaStart', { k, pic }), r = X.call('kaDone', { k, pic: 'Thang', a1: '100-200', a2: 'tn', a3: ['S1'], a4: 'Giám đốc', rid: 'r7' }).r;
  assert.deepEqual(g('Thang').acc, g('Viet Ha').acc); assert.equal(g('Thang').pic, 'Thang'); assert.deepEqual([r.pic, r.own, r.q1.total, r.q3.hit], ['Thang', 'Viet Ha', 2, 1]); assert.equal(X.call('kaDone', { k, pic: 'Viet Ha', a1: '', a2: '', a3: [], rid: 'x', thu: '1' }).r.own, '');
  assert.deepEqual(m.teams.map(t => [t.pics.join(), t.solo]), [['Viet,Vinh,Phuong', 0], ['Viet Ha,Thang,Khang', 0], ['Trang', 1]]); assert.deepEqual(g('Trang').acc, []);
  const q = X.call('kaDone', { k, pic: 'Trang', a1: '', a2: '', a3: [], a4: 'Tùy từng địa bàn', ms4: 3000, rid: 'r8' }).r, row = sh.d[sh.getLastRow() - 1]; assert.equal(q.solo, 1); assert.equal(q.team, 'Eyeless Sales'); assert.equal(row[2], 'Trang'); assert.deepEqual(row.slice(3, 16).join(''), ''); assert.deepEqual(row.slice(16), ['r8', 'Tùy từng địa bàn', 3]);
  delete X.cache.ka_board; const b = X.call('kaBoard', { k }); assert.equal(b.n, 7); assert.deepEqual(b.rows.filter(x => x.solo).map(x => [x.pic, x.a4]), [['Trang', 'Tùy từng địa bàn']]); assert.equal(X.call('kaDone', { k, pic: 'Ai đó', rid: 'r9' }).code, 'PIC'); }
/* đóng quiz trên Sheet */
{ const sh = ss.getSheetByName('HƯỚNG DẪN & CÀI ĐẶT'); sh.getRange(3, 2).setValue('Đóng'); sh.getRange(6, 2).setValue(20); delete X.cache.ka_set; assert.equal(X.call('kaMeta', { k }).code, 'CLOSED'); sh.getRange(3, 2).setValue('Mở'); delete X.cache.ka_set; assert.deepEqual(X.call('kaMeta', { k }).sec, [10, 10, 20]); X.run('kaBuild_()'); assert.deepEqual(X.call('kaMeta', { k }).sec, [10, 10, 20], 'cài đặt giữ khi dựng lại'); }
/* chẩn đoán không lộ khoá QR, tên khách */
for (const op of ['status', 'build', 'test']) { const t = JSON.stringify(X.call('kaDiag', { key: 'TESTKEY1', op })); assert.ok(!t.includes(k) && !/Sông Xanh|Mây Trắng/.test(t), op); } assert.equal(X.call('kaDiag', { key: 'x' }).code, 'KEY');
/* nguồn hỏng ⇒ không ghi đè dữ liệu đang có */
X.book('14zTCHbzld_d1nCshYJnMERFbx1myk20Rx148oOV6Txo').getSheetByName('Bệnh viện × sản phẩm').d.length = 1; assert.throws(() => X.run('kaBuild_()'), /giữ bản cũ/); assert.equal(Object.keys(A()).length, 121);
console.log('RH_KeyAcc: đạt mọi bài thử');
