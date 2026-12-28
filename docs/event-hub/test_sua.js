/* Thử Event Hub v3.0 (MKT_EventHubSua.gs): tự nối lại hai sự kiện nối nhầm dòng, mẫu việc có sẵn, đường hỏi mẫu nhanh. Dữ liệu bịa.
   Chạy: node docs/event-hub/test_sua.js */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, 'test_v3.js'), 'utf8');
/* dùng lại thế giới Google giả lập của test_v3 (phần khai báo, không chạy bài thử của nó) */
const cut = src.indexOf('let n = 0; const ok'), M = { exports: {} };
new Function('require', '__dirname', 'process', 'module', src.slice(0, cut) + '\nmodule.exports = { world, FAKE, sheet };')(require, __dirname, { env: {}, exitCode: 0 }, M);
const { world, FAKE } = M.exports;
let n = 0, hong = 0; const ok = (t, f) => { try { f(); n++; } catch (e){ hong++; console.log('✗ ' + t + '\n  ' + (e.message || e).toString().split('\n').slice(0, 4).join('\n  ')); } };
const J = o => JSON.parse(JSON.stringify(o)), w = world(FAKE), C = w.ctx;
const EV = (id, name, off, fn, more) => Object.assign({ id, name, offlineName: off, _fn: fn, start: '2026-10-09', venue: '', city: '', sample: '', mergedTo: '' }, more || {});
const A = '20261009-10 Dental Products_Exhibition_Alpha University_Ho Chi Minh', B = '20261009-10 Dental Products_Exhibition_BETA_Hanoi';

ok('hai triển lãm cùng ngày nối chéo ⇒ trả về đúng dòng', () => { const L = [EV('1', 'Triển lãm Đại học Alpha', B, A), EV('2', 'Triển lãm Đại học Bê Ta', A, B)], r = C.ehCheo_(L);
  assert.strictEqual(r.length, 1); assert.strictEqual(L[0].offlineName, A); assert.strictEqual(L[1].offlineName, B); assert.strictEqual(C.ehCheo_(L).length, 0, 'chạy lại không đổi nữa'); });
ok('đang nối đúng ⇒ không đổi', () => { const L = [EV('1', 'Triển lãm Đại học Alpha', A, A), EV('2', 'Triển lãm Đại học Bê Ta', B, B)]; assert.strictEqual(C.ehCheo_(L).length, 0); });
ok('chỉ một phía khớp ⇒ không đổi', () => { const L = [EV('1', 'Triển lãm Đại học Alpha', B, A), EV('2', 'Sự kiện khác', A, 'khong ro')]; assert.strictEqual(C.ehCheo_(L).length, 0); });
ok('khác ngày, bản mẫu, bản đã gộp ⇒ không đổi', () => { [{ start: '2026-10-10' }, { sample: 'x' }, { mergedTo: '9' }].forEach(m => { const L = [EV('1', 'Triển lãm Đại học Alpha', B, A), EV('2', 'Triển lãm Đại học Bê Ta', A, B, m)]; assert.strictEqual(C.ehCheo_(L).length, 0, JSON.stringify(m)); }); });
ok('hai buổi cùng tên, chỉ khác thành phố ⇒ dựa vào nơi tổ chức', () => { const a = '20270111 Composite_Workshop_Dr. X_Can Tho', b = '20270111 Composite_Workshop_Dr. X_Hai Phong', L = [EV('1', 'Workshop', b, a, { start: '2027-01-11' }), EV('2', 'Workshop', a, b, { start: '2027-01-11' })]; assert.strictEqual(C.ehCheo_(L).length, 1); assert.strictEqual(L[0].offlineName, a); });
ok('ngày có 2 dòng, app có 1 sự kiện ⇒ nhận dòng khớp hơn', () => { const e = EV('1', 'Triển lãm Đại học Alpha', '', A); assert.strictEqual(C.ehHopHon_(e, [{ name: A }], { name: B }), true); assert.strictEqual(C.ehHopHon_(e, [{ name: B }], { name: A }), false); });

/* mẫu việc có sẵn */
C.ehBook_(); C.SpreadsheetApp.getActiveSpreadsheet = () => null; C.ss = () => w.BOOKS.HUB;   /* file Report Hub không có sheet Event form_Task */
let F; ok('không có link SOP, không có sheet cũ ⇒ vẫn có mẫu, đủ 3 loại sự kiện', () => { F = J(C.ehFormTpl_(true)); assert(F.ok && F.ban, F.error); ['EXHIBITION', 'SEMINAR', 'WORKSHOP'].forEach(k => assert(F.forms[k].phases.reduce((s, p) => s + p.tasks.length, 0) >= 25, k)); assert(!/Giám đốc duyệt/.test(JSON.stringify(F))); });
ok('mỗi việc mẫu có mã riêng, có vai trò, có hạn tính từ ngày sự kiện', () => { const T = [].concat(...F.forms.SEMINAR.phases.map(p => p.tasks)); assert.strictEqual(new Set(T.map(t => t.key)).size, T.length); assert(T.every(t => t.role && t.e != null)); });
ok('tạo việc: giao đúng người theo vai trò, đúng hạn, có hạng mục cha', () => { const e = { id: 'E1', type: 'Hội thảo', start: '2027-03-10', end: '2027-03-10', Owner: 'Thuong', Digital: 'Minh Trang', Design: 'Duc Anh', Trade: 'Trang', Sales: 'Vinh' }, keys = F.forms.SEMINAR.phases.flatMap(p => p.tasks).map(t => ({ key: t.key }));
  const T = J(C.ehFormTasks_(e, keys, { pic: 'Giang' }, [])), con = T.filter(t => t.parentId), cha = T.filter(t => !t.parentId); assert.strictEqual(con.length, keys.length); assert(con.every(t => cha.some(c => c.id === t.parentId && c.group === t.group)));
  const kv = con.find(t => /^Key visual/.test(t.title)); assert.strictEqual(kv.pic, 'Duc Anh'); assert.strictEqual(kv.due, '2027-02-17'); assert.strictEqual(kv.createdBy, 'Giang');
  assert.strictEqual(C.ehFormTasks_(e, keys, { pic: 'Giang' }, T).length, 0, 'chọn lại không nhân đôi'); });
ok('đổi người, đổi hạn khi chọn ⇒ giữ đúng', () => { const e = { id: 'E2', type: 'Workshop', start: '2027-03-10', end: '2027-03-11', Owner: 'Thuong' }, t = F.forms.WORKSHOP.phases[0].tasks[0], x = J(C.ehFormTasks_(e, [{ key: t.key, pic: 'Trang', due: '2027-02-01' }], { pic: 'Giang' }, [])).find(q => q.parentId); assert.strictEqual(x.pic, 'Trang'); assert.strictEqual(x.due, '2027-02-01'); assert.strictEqual(x.dueManual, 'x'); });

/* đường hỏi mẫu: nhân viên thường, đã có đệm ⇒ không mở sổ nào */
ok('đã đọc sẵn ⇒ trả mẫu mà không mở file nào', () => { C.ehFormApi_({ tk: 'mt' }); let mo = 0; const g = C.SpreadsheetApp.openById; C.SpreadsheetApp.openById = id => { mo++; return g(id); }; const r = J(C.ehFormApi_({ tk: 'mt' })); C.SpreadsheetApp.openById = g; assert(r.ok && r.forms.SEMINAR); assert.strictEqual(mo, 0, 'mở ' + mo + ' lần'); });
ok('có link SOP ⇒ dùng SOP, không dùng mẫu có sẵn', () => { const r = J(C.ehFormApi_({ op: 'src', url: 'https://docs.google.com/spreadsheets/d/SRC_FAKE_FILE_ID_0123456789/edit', tk: 'ql' })); assert(r.ok, r.error); const x = J(C.ehFormApi_({ tk: 'mt' })); assert.strictEqual(x.v3, 3); assert(!x.ban); });
ok('đọc nền làm mới bản đang dùng', () => { let mo = 0; const g = C.SpreadsheetApp.openById; C.SpreadsheetApp.openById = id => { mo++; return g(id); }; C.ehMauTick_(); const a = mo; C.ehMauTick_(); C.SpreadsheetApp.openById = g; assert(a > 0); assert.strictEqual(mo, a, 'trong 30 phút không đọc lại'); });
ok('chưa đăng nhập ⇒ từ chối', () => { C.tfWho_ = (o => p => p.tk ? o(p) : { err: 'Cần đăng nhập' })(C.tfWho_); assert.strictEqual(C.ehFormApi_({}).code, 'AUTH'); });
console.log(hong ? 'CÒN LỖI ' + hong + '/' + (n + hong) : 'ĐẠT ' + n + ' phép kiểm'); process.exitCode = hong ? 1 : 0;
