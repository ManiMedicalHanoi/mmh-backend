/* Thử bộ đọc mẫu việc "Master v3" + tạo việc + dời ngày + cổng kiểm soát (MKT_EventHubFormV3.gs) bằng Google Sheet giả lập.
   Chạy: node docs/event-hub/test_v3.js            — dữ liệu bịa trong file này
         V3_JSON=/đường/dẫn/all.json node …        — thêm 1 lượt với dữ liệu thật để ngoài kho ({ "Exhibition": [[…]], … }), KHÔNG chép dữ liệu thật vào kho công khai. */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path'), assert = require('assert');
const B = path.join(__dirname, '../../backends/marketing/');
const H = ['#', 'Task type', 'Task', 'PIC', 'Start', 'End', 'Duration (ngày)', 'Phase', 'Tần suất', 'Result (đầu mục chính cần nộp)', 'Form / mẫu', 'Note'];
const P1 = 'Before event – Plan', P2 = 'Before event – Operation', P3 = 'During event', P4 = 'After event';
const rows = L => [H].concat(L.map((r, i) => [String(i + 1)].concat(r)));
const FAKE = {
  Exhibition: rows([
    ['Overall Planning', 'Họp duyệt kế hoạch tổng thể', 'Thuong', 'D-62', 'D-60', '3', P1, '1 lần', 'Kế hoạch đã duyệt; ghi chú họp', '', ''],
    ['KOL & Partners', '(Nếu có hội thảo vệ tinh) Hợp đồng KOL: soạn, trình ký', 'Thuong', 'D-60', 'D-45', '16', P2, '1 lần', 'Hợp đồng đã ký', 'Mẫu hợp đồng', ''],
    ['Logistics & Venue', 'Đăng ký thẻ nhân sự gian hàng', 'Trang', 'D-21', 'Theo hạn ban tổ chức', '', P2, '1 lần', 'Danh sách', '', ''],
    ['Database & Report', 'Thu lead: thông tin khách', 'Thuong / Minh Trang', 'D', 'D', '1', P3, 'Hằng ngày', 'Số lead', '', ''],
    ['Logistics & Venue', 'Tháo dỡ gian hàng', 'Trang', 'D', 'D', '1', P4, '1 lần', 'Biên bản', '', 'Tính theo ngày bế mạc'],
    ['Database & Report', 'Tổng hợp chi phí thực tế', 'Trang', 'D+1', 'Trong tháng', '', P4, '1 lần', 'Bảng chi phí', '', '']]),
  Seminar: rows([
    ['Overall Planning', 'Lập ngân sách theo quý', 'Trang', 'Đầu quý', 'Đầu quý', '', P1, 'Hằng quý', 'Ngân sách', '', ''],
    ['Overall Planning', 'Phân công nhân sự (bản đầu)', 'Thuong', 'D-55', 'D-50', '6', P1, '1 lần', 'Bảng phân công', '', ''],
    ['Design', 'Thiết kế ấn phẩm nhỏ', 'Duc Anh', 'D-15', 'D-8', '8', P2, '1 lần', 'File in; ảnh duyệt', 'Form https://example.com/form ', ''],
    ['Logistics & Venue', '(Nếu ngoài Hà Nội) Gửi đồ đến địa điểm', 'Trang', 'D-6', 'D-3', '4', P2, '1 lần', 'Phiếu gửi', '', ''],
    ['Logistics & Venue', 'Set up phòng, QR khảo sát, bàn check-in', 'Trang', 'D-1', 'D-1', '1', P2, '1 lần', 'Ảnh set up', '', ''],
    ['Logistics & Venue', 'Check-in: ký xác nhận tham dự', 'Sales team / MKT team', 'D', 'D', '1', P3, '1 lần', 'Danh sách ký', '', ''],
    ['Database & Report', 'Khảo sát sau sự kiện (QR)', 'Minh Trang', 'D', 'D', '1', P3, '1 lần', 'Link kết quả', '', ''],
    ['Communication & Digital', 'MC dẫn chương trình', 'MMH Team', 'D', 'D', '1', P3, '1 lần', '', '', ''],
    ['Database & Report', 'Lập báo cáo sự kiện', 'Thuong', 'D+2', 'D+4', '3', P4, '1 lần', 'Báo cáo', '', '']]),
  Workshop: rows([['Printing & Display', 'In ấn và nghiệm thu', 'Minh Trang', 'D-7', 'D-4', '4', P2, '1 lần', 'Biên bản', '', '']])
};
function sheet(name, data){ const sh = { name, rows: (data || []).map(r => r.slice()), hidden: false, getName: () => name, isSheetHidden: () => sh.hidden,
    getLastRow(){ let m = 0; sh.rows.forEach((r, i) => { if (r && r.some(v => v !== '' && v != null)) m = i + 1; }); return m; },
    getLastColumn(){ return sh.rows.reduce((m, r) => Math.max(m, (r || []).length), 0); },
    getRange(r, c, nr = 1, nc = 1){ const g = () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (sh.rows[r - 1 + i] || [])[c - 1 + j]; return v == null ? '' : v; }));
      const o = { getValues: g, getDisplayValues: () => g().map(x => x.map(String)), getRichTextValues: () => g().map(x => x.map(() => ({ getLinkUrl: () => null, getRuns: () => [] }))),
        setValues(v){ v.forEach((row, i) => { const R = sh.rows[r - 1 + i] || (sh.rows[r - 1 + i] = []); row.forEach((x, j) => { R[c - 1 + j] = x; }); }); return o; },
        setFontWeight: () => o, setBackground: () => o, setFontColor: () => o, clearContent: () => o, getMergedRanges: () => [] }; return o; },
    setFrozenRows(){}, hideSheet(){ sh.hidden = true; }, deleteRow(r){ sh.rows.splice(r - 1, 1); } }; return sh; }
function book(id, name, sheets){ return { getId: () => id, getUrl: () => 'https://docs/' + id, getName: () => name, getSheets: () => sheets, getSheetByName: n => sheets.find(s => s.name === n) || null,
    insertSheet(n){ const s = sheet(n); sheets.push(s); return s; }, deleteSheet(s){ sheets.splice(sheets.indexOf(s), 1); } }; }
const SRC = 'SRC_FAKE_FILE_ID_0123456789', RealDate = Date, NOW = new Date('2026-12-24T10:00:00+07:00');
function world(data){
  const master = v => ['Exhibition', 'Seminar', 'Workshop'].map(n => sheet('Master v' + v + ' - ' + n, data[n]));
  const srcSheets = master(3), users = [['Email', 'Pic', 'Level', 'Admin', 'Active']].concat(['Thuong', 'Trang', 'Minh Trang', 'Duc Anh', 'Giang', 'Tuyen', 'Vinh'].map(n => ['x', n, '', '', '']));
  const BOOKS = { HUB: book('HUB', 'Hub', [sheet('Sheet1')]), [SRC]: book(SRC, 'SOP', srcSheets), MASTER: book('MASTER', 'M', [sheet('RH_Users', users)]) };
  const props = { EH_BOOK: 'HUB', EH_FILES: 'F' }, cache = {};
  class D2 extends RealDate { constructor(...a){ super(...(a.length ? a : [NOW.getTime()])); } static now(){ return NOW.getTime(); } }
  const pad = x => String(x).padStart(2, '0');
  const ctx = { console, Date: D2, SpreadsheetApp: { openById(id){ if (!BOOKS[id]) throw new Error('không mở được'); return BOOKS[id]; }, flush(){} }, DriveApp: {}, ScriptApp: {},
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => k in props ? props[k] : null, setProperty(k, v){ props[k] = v; }, deleteProperty(k){ delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] == null ? null : cache[k], put(k, v){ assert(Buffer.byteLength(v) < 100000, 'đệm > 100 KB'); cache[k] = v; }, putAll(o){ for (const k in o) this.put(k, o[k]); }, getAll: a => { const o = {}; a.forEach(k => { if (cache[k] != null) o[k] = cache[k]; }); return o; }, remove(k){ delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock(){} }) }, Logger: { log(){} },
    Utilities: { getUuid: () => crypto.randomUUID(), formatDate: (d, z, f) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + (/HH/.test(f) ? 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':00' : '') },
    TF: { MASTER_ID: 'MASTER' }, RPL_CAL: { VN: {} } };
  vm.createContext(ctx);
  ['Event_Sync.gs', 'MKT_EventHub.gs'].concat(fs.readdirSync(B).filter(f => /^MKT_EventHub.+\.gs$/.test(f))).forEach(f => vm.runInContext(fs.readFileSync(B + f, 'utf8'), ctx, { filename: f }));
  ctx.tfWho_ = p => p.tk === 'ql' ? { pic: 'Giang', level: 'admin', admin: true, local: 'g' } : p.tk === 'mt' ? { pic: 'Minh Trang', level: 'staff', admin: false, local: 'mt' } : p.tk === 'nv' ? { pic: 'Trang', level: 'staff', admin: false, local: 't' } : { err: 'Cần đăng nhập' };
  ctx.ehPlanFill_ = () => {}; ctx.ridGet = () => null; ctx.ridPut = () => {};
  return { ctx, props, cache, BOOKS, srcSheets, master, run: c => vm.runInContext(c, ctx) };
}
const J = o => JSON.parse(JSON.stringify(o));
let n = 0; const ok = (name, fn) => { try { fn(); n++; } catch (e){ console.log('✗ ' + name + '\n  ' + (e.message || e)); process.exitCode = 1; } };

function suite(data, real){
  const w = world(data), { ctx, props } = w;
  const form = p => J(ctx.ehFormApi_(p)), save = (op, d, tk = 'ql') => { const r = J(ctx.ehSave_({ tk, op, data: d })); return r; };
  ok('nhân viên không đổi được nguồn', () => assert.equal(form({ tk: 'nv', op: 'src', url: 'https://docs.google.com/spreadsheets/d/' + SRC + '/edit' }).code, 'PERM'));
  ok('gọi bằng khoá không đổi được nguồn', () => assert.equal(form({ key: ctx.ehKey_(), op: 'src', url: 'https://docs.google.com/spreadsheets/d/' + SRC + '/edit' }).code, 'PERM'));
  ok('link sai ⇒ báo rõ, không lưu', () => { assert.equal(form({ tk: 'ql', op: 'src', url: 'https://docs.google.com/spreadsheets/d/KHONG_CO_FILE_NAY_0123456/edit' }).ok, false); assert.equal(props.EH_FORM_SRC, undefined); });
  ok('đặt nguồn v3', () => { const r = form({ tk: 'ql', op: 'src', url: 'https://docs.google.com/spreadsheets/d/' + SRC + '/edit?gid=1' }); assert(r.ok, r.error); assert.equal(r.v3, 3); assert.equal(JSON.parse(props.EH_FORM_SRC).v, 3); assert(r.srcUrl); });
  ok('nhân viên đọc mẫu: không thấy link nguồn', () => { const r = form({ tk: 'nv' }); assert(r.ok); assert.equal(r.srcUrl, undefined); });
  ok('gọi bằng khoá: chỉ số đếm', () => { const s = JSON.stringify(form({ key: ctx.ehKey_() })); assert(!/title|Thuong|http/.test(s)); });
  const F = form({ tk: 'ql' }).forms;
  ok('đọc đủ mọi dòng', () => ['Exhibition', 'Seminar', 'Workshop'].forEach(k => assert.equal(F[k.toUpperCase()].phases.reduce((a, p) => a + p.tasks.length, 0), data[k].length - 1)));
  ok('mọi việc nhận ra loại + khoá không trùng', () => Object.keys(F).forEach(k => { const T = F[k].phases.flatMap(p => p.tasks); assert(T.every(t => /^(plan|kol|comm|design|print|logi|data)$/.test(t.type))); assert.equal(new Set(T.map(t => t.key)).size, T.length); }));
  const E = (id, type, start, end, x) => { ctx.ehAppend_(ctx.ehBook_(), 'EVENTS', ctx.EH.COLS.EVENTS, [Object.assign({ id, name: 'Sự kiện ' + id, type, start, end, follow: 'Có', src: 'APP', Owner: 'Thuong', Design: 'Duc Anh', Trade: 'Trang', Digital: 'Minh Trang', Sales: 'Vinh' }, x)]); };
  const all = k => F[k].phases.flatMap(p => p.tasks).map(t => ({ key: t.key })), find = (T, re) => T.find(t => t.parentId && re.test(t.title));
  E('X1', 'Triển lãm', '2027-03-10', '2027-03-12');
  let T = save('event.pick', { eventId: 'X1', picks: all('EXHIBITION') });
  ok('tạo việc triển lãm', () => { assert(T.ok, T.error); assert.equal(T.tasks.filter(t => t.parentId).length, data.Exhibition.length - 1); assert(T.tasks.filter(t => t.parentId).every(t => t.type && t.role)); });
  T = T.tasks;
  ok('việc trong sự kiện nhiều ngày: khai mạc → bế mạc', () => { const t = find(T, /^Thu lead/); assert.deepEqual([t.startAt, t.due, t.unit], ['2027-03-10', '2027-03-12', 'Ngày cuối']); });
  ok('tháo dỡ (D, sau sự kiện) = ngày bế mạc', () => { const t = find(T, /^Tháo dỡ/); assert.deepEqual([t.startAt, t.due], ['2027-03-12', '2027-03-12']); });
  ok('"Trong tháng" = cuối tháng', () => assert.equal(find(T, /chi phí( phát sinh)? thực tế/).due, '2027-03-31'));
  ok('hạn bằng chữ ⇒ trống + gợi ý', () => { const t = find(T, /thẻ nhân sự/); assert.equal(t.due, ''); assert(/ban tổ chức/.test(t.hint)); assert.equal(t.startAt, '2027-02-17'); });
  ok('"Thuong / Minh Trang" ⇒ Thuong, cùng làm Minh Trang', () => { const t = find(T, /^Thu lead/); assert.deepEqual([t.pic, t.pic2], ['Thuong', 'Minh Trang']); });
  ok('người cùng làm cập nhật được, người khác thì không', () => { const t = find(T, /^Thu lead/); assert(save('task.update', { id: t.id, status: 'Đang làm' }, 'mt').ok); assert.equal(save('task.update', { id: t.id, status: 'Chưa làm' }, 'nv').code, 'PERM'); });
  ok('tên việc bỏ "(Nếu …)"', () => assert(T.every(t => !/^\(nếu/i.test(t.title))));
  ok('chọn lại ⇒ không tạo trùng', () => assert.equal(save('event.pick', { eventId: 'X1', picks: all('EXHIBITION') }).code, 'STALE'));
  ok('dời ngày ⇒ hạn + ngày bắt đầu dời', () => { const r = save('event.update', { id: 'X1', start: '2027-04-10', end: '2027-04-13' }); assert(r.ok, r.error); const a = find(r.tasks, /^Thu lead/), b = find(r.tasks, /^Tháo dỡ/), c = find(r.tasks, /thẻ nhân sự/), d = find(r.tasks, /chi phí( phát sinh)? thực tế/);
    assert.deepEqual([a.startAt, a.due, b.startAt, b.due, c.startAt, c.due, d.due], ['2027-04-10', '2027-04-13', '2027-04-13', '2027-04-13', '2027-03-20', '', '2027-04-30']); });
  ok('dời ngày: không còn việc nào lệch khi đồng bộ lại', () => { const ss = ctx.ehBook_(), ev = ctx.ehRead_(ss, 'EVENTS')[0]; assert.equal(ctx.ehRead_(ss, 'TASKS').filter(t => ctx.ehRedate_(ev, t)).length, 0); });

  E('S1', 'Hội thảo', '2027-01-11', '2027-01-11', { city: 'Cần Thơ' });
  const picks = all('SEMINAR'), design = F.SEMINAR.phases.flatMap(p => p.tasks).find(t => t.type === 'design'), q = F.SEMINAR.phases.flatMap(p => p.tasks).find(t => /ngân sách/.test(t.title));
  picks.find(p => p.key === design.key).pic = 'Trang'; picks.find(p => p.key === q.key).due = '2027-01-05';
  let S = save('event.pick', { eventId: 'S1', picks, late: 'nen' });
  ok('tạo việc hội thảo + dồn hạn', () => { assert(S.ok, S.error); const L = S.tasks.filter(t => t.parentId); assert(L.every(t => !t.due || t.due >= '2026-12-24'), 'còn hạn đã qua'); assert(L.some(t => t.dueManual === 'nén')); assert(S.event.latePlan); });
  S = S.tasks;
  ok('đổi PIC khi chọn', () => { const t = S.find(x => x.title === design.title); assert.equal(t.pic, 'Trang'); assert.equal(t.pic2, ''); assert.equal(t.role, 'Design'); });
  ok('hạn đặt tay', () => { const t = S.find(x => x.title === q.title); assert.deepEqual([t.due, t.dueManual, t.freq], ['2027-01-05', 'x', 'Hằng quý']); });
  ok('Sales team ⇒ Sales của sự kiện', () => { const t = find(S, /^Check-in/); assert.equal(t.pic, 'Vinh'); assert.equal(t.pic2, 'Sales team / MKT team'); });
  ok('MMH Team ⇒ chưa giao', () => { const t = find(S, /^MC dẫn/); assert.deepEqual([t.pic, t.pic2], ['', 'MMH Team']); });
  ok('form tách tên | link', () => { const t = S.find(x => / \| https?:/.test(x.form)); assert(t && t.type === 'design'); });
  ok('Xong cần kết quả; tick đủ đầu mục thì được', () => { const t = S.find(x => x.title === design.title), k = t.deliver.split(';').length;
    assert.equal(save('task.update', { id: t.id, status: 'Xong' }).code, 'PROOF'); if (k > 1) assert.equal(save('task.update', { id: t.id, got: 'x0', status: 'Xong' }).code, 'PROOF');
    const r = save('task.update', { id: t.id, got: Array.from({ length: k }, (_, i) => 'x' + i).join(' '), status: 'Xong' }); assert(r.ok, r.error); assert.equal(r.task.status, 'Xong'); });
  ok('cổng G4: việc set up "QR khảo sát, check-in" không tính là check-in', () => { const ss = ctx.ehBook_(), ev = ctx.ehRead_(ss, 'EVENTS')[1]; const mark = re => { const t = ctx.ehRead_(ss, 'TASKS').find(x => x.eventId === 'S1' && re.test(x.title)); assert(save('task.update', { id: t.id, result: 'ok', status: 'Xong' }).ok); };
    const g4 = () => J(ctx.ehgGates_(ev, ctx.ehRead_(ss, 'TASKS'), null, [], '2026-12-24')).find(g => g.k === 'G4').crit; mark(/^Check-in/); mark(/^Khảo sát sau/); const c = g4(); assert.deepEqual(c.slice(0, 2).map(x => x.ok), [true, true]); });
  ok('cổng G1 / G5 nhận tên việc v3', () => { const ss = ctx.ehBook_(), ev = ctx.ehRead_(ss, 'EVENTS')[1], G = J(ctx.ehgGates_(ev, ctx.ehRead_(ss, 'TASKS'), null, [], '2026-12-24')); assert(G[0].crit.some(c => /^Phân công nhân sự/.test(c.t))); assert(G[4].crit.some(c => c.t === 'Báo cáo sự kiện')); });
  ok('có bản v4 ⇒ báo, KHÔNG tự đổi', () => { w.master(4).forEach(s => w.srcSheets.push(s)); const r = form({ tk: 'ql', force: '1' }); assert.equal(r.v3, 3); assert.equal(r.newer, 4); assert.equal(form({ tk: 'ql', op: 'src', v: '4' }).v3, 4); assert.equal(form({ tk: 'ql' }).v3, 4); assert.equal(form({ tk: 'ql', op: 'src', v: '3' }).v3, 3); });
  ok('mất quyền đọc file ⇒ dùng bản đọc gần nhất, có ghi chú', () => { const b = w.BOOKS[SRC]; delete w.BOOKS[SRC]; const r = form({ tk: 'ql', force: '1' }); assert(r.ok && r.stale); w.BOOKS[SRC] = b; });
  ok('bỏ nguồn ⇒ về mẫu cũ', () => { assert(form({ tk: 'ql', op: 'src', url: '' }).off); assert.equal(props.EH_FORM_SRC, undefined); });
  if (real) console.log('  dữ liệu thật:', Object.keys(F).map(k => k + ' ' + F[k].phases.map(p => p.tasks.length).join('/')).join(' · '), '· cỡ JSON', JSON.stringify(F).length);
}
/* chưa đặt nguồn v3 ⇒ mẫu cũ "Event form_Task" chạy như trước */
(function(){
  const w = world(FAKE), { ctx } = w;
  const old = sheet('Event form_Task', [['', 'SEMINAR', '', '', '', '', 'WORKSHOP'], ['#', 'Task', 'PIC', 'Ngày bắt đầu', 'Ngày kết thúc', '#', 'Task', 'PIC', 'Ngày bắt đầu', 'Ngày kết thúc'],
    ['I', 'TRƯỚC SỰ KIỆN', '', '', '', 'I', 'TRƯỚC', '', '', ''], ['1', 'Chốt KOL', 'Thuong', 'D – 60', 'D – 45', '1', 'Hàng thực hành', 'Trang', 'D – 21', 'D – 7'], ['III', 'SAU SỰ KIỆN', '', '', '', '', '', '', '', ''], ['1', 'Báo cáo sự kiện', 'Thuong', 'D + 3', 'D + 7', '', '', '', '', '']]);
  const rh = book('RH', 'RH', [old]); ctx.ss = () => rh;
  ctx.ehAppend_(ctx.ehBook_(), 'EVENTS', ctx.EH.COLS.EVENTS, [{ id: 'O1', name: 'Cũ', type: 'Hội thảo', start: '2027-03-10', end: '2027-03-11', Owner: 'Thuong', follow: 'Có', src: 'APP' }]);
  const F = J(ctx.ehFormApi_({ tk: 'nv' })), picks = F.forms.SEMINAR.phases.flatMap(p => p.tasks).map(t => ({ key: t.key, pic: t.pic }));
  let r = J(ctx.ehSave_({ tk: 'ql', op: 'event.pick', data: { eventId: 'O1', picks } }));
  ok('mẫu cũ: tạo việc', () => { assert(r.ok, r.error); assert.deepEqual(r.tasks.map(t => [t.phase, t.title, t.startAt || '', t.due, t.type || '']), [['I · TRƯỚC SỰ KIỆN', 'TRƯỚC SỰ KIỆN', '', '', ''], ['I · TRƯỚC SỰ KIỆN', 'Chốt KOL', '2027-01-09', '2027-01-24', ''], ['III · SAU SỰ KIỆN', 'SAU SỰ KIỆN', '', '', ''], ['III · SAU SỰ KIỆN', 'Báo cáo sự kiện', '2027-03-14', '2027-03-18', '']]); });
  r = J(ctx.ehSave_({ tk: 'ql', op: 'event.update', data: { id: 'O1', start: '2027-03-12', end: '2027-03-13' } }));
  ok('mẫu cũ: dời ngày ⇒ hạn + ngày bắt đầu dời', () => assert.deepEqual(r.tasks.map(t => [t.startAt, t.due]), [['2027-01-11', '2027-01-26'], ['2027-03-16', '2027-03-20']]));
})();
suite(FAKE); console.log('dữ liệu bịa: ' + n + ' bước đạt');
if (process.env.V3_JSON){ n = 0; suite(JSON.parse(fs.readFileSync(process.env.V3_JSON, 'utf8')), true); console.log('dữ liệu thật: ' + n + ' bước đạt'); }
