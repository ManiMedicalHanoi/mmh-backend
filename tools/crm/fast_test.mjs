// Thử MMH_Fast.gs trên đủ mã máy chủ CRM VN: kết quả phải Y HỆT cách đọc thẳng Sheet, kể cả khi vừa lưu, vừa sửa tay trên Sheet, 2 người lưu cùng lúc.
// Mỗi lần gọi = 1 lượt chạy mới của Google (biến toàn cục đặt lại). node tools/crm/fast_test.mjs [crm-eyeless …]
import crypto from 'node:crypto'; import zlib from 'node:zlib'; import fs from 'node:fs';
import { ctx, ROOT } from './gas_ctx.mjs';
let bad = 0; const ok = (x, m, d) => { console.log((x ? '  ✓ ' : '  ✗ ') + m + (x || d === undefined ? '' : ' — ' + JSON.stringify(d).slice(0, 400))); if (!x) bad++; };
const list = process.argv.slice(2).length ? process.argv.slice(2) : ['crm-eyeless', 'crm-surgical', 'crm-dental'].filter(t => fs.existsSync(ROOT + '/backends/' + t + '/MMH_Fast.gs'));
for (const t of list) {
  console.log(t);
  const { c, book, run } = ctx(t); book.getName = () => 'FILE THU'; book.getUrl = () => '';
  /* bộ nhớ đệm như Google: mỗi khoá tối đa 100 KB, khoá có hạn */
  const m = new Map(); let clock = run('Date.now()'), reads = 0, big = 0; const size = v => Buffer.byteLength(String(v), 'utf8');
  const chk = v => { if (size(v) > 102400) { big++; throw new Error('Argument too large: value'); } };
  const C = { get: k => { const x = m.get(k); return x && x[1] > clock ? x[0] : null; }, put: (k, v, s) => { chk(v); m.set(k, [String(v), clock + (s || 600) * 1000]); }, remove: k => m.delete(k), removeAll: a => a.forEach(k => m.delete(k)),
    getAll: a => Object.fromEntries(a.map(k => [k, C.get(k)]).filter(x => x[1] != null)), putAll: (o, s) => { for (const k in o) chk(o[k]); for (const k in o) C.put(k, o[k], s); } };
  c.CacheService = { getScriptCache: () => C }; run('Date').now = () => clock;
  const blob = b => { b = Buffer.isBuffer(b) ? b : typeof b === 'string' ? Buffer.from(b, 'utf8') : Buffer.from(b); return { getBytes: () => b, getDataAsString: () => b.toString('utf8') }; };
  Object.assign(c.Utilities, { newBlob: blob, gzip: b => blob(zlib.gzipSync(b.getBytes())), ungzip: b => blob(zlib.gunzipSync(b.getBytes())), base64Encode: b => Buffer.from(b).toString('base64'), base64Decode: s => Buffer.from(s, 'base64'),
    base64DecodeWebSafe: s => Buffer.from(s, 'base64url'), computeDigest: (a, s) => crypto.createHash('md5').update(s, 'utf8').digest(), DigestAlgorithm: { MD5: 1, SHA_256: 2 }, Charset: { UTF_8: 1 } });
  let saved = 1000; c.DriveApp = { getFileById: () => ({ getLastUpdated: () => new Date(saved) }) };
  /* dữ liệu giả: 6.000 lượt thăm, chữ Việt dài như thật */
  const T = run('TABS'), COL = run('COL'), D = run('Date');
  const fill = (k, n, f) => { const s = book.insertSheet(T[k]), w = Math.max(...Object.values(COL[k])); s.mc = 40; s.mr = 20000; for (let i = 0; i < n; i++) { const o = f(i), r = Array(w + 1).fill(''); for (const x in o) r[COL[k][x]] = o[x]; s.d[4 + i] = r; } return s; };
  for (const k in T) if (!['weekly', 'order', 'customer', 'cbc', 'present'].includes(k)) book.insertSheet(T[k]).mc = 40;
  const day = i => new D(D.UTC(2026, 9 + i % 3, 1 + i % 27) - 7 * 36e5);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647).toString(36);
  const W = fill('weekly', 6000, i => ({ no: i + 1, fy: 'FY68', month: '20261' + i % 3, start: day(i), finish: day(i), pic: ['Khang', 'Viet Ha'][i % 2], account: 'Bệnh viện Thử số ' + (i % 300) + '/Hospital/Hà Nội/Miền Bắc', type: 'Hospital', province: 'Hà Nội', area: 'Miền Bắc',
    typeTask: 'Visiting', typeAction: 'Visiting', plan: 'Kế hoạch gặp trưởng khoa ' + rnd(), result: 'Đã trao đổi về nhu cầu sử dụng, bác sĩ phản hồi tốt ' + rnd() + rnd(), status: 'Completed', feedback: 'Quan tâm', nextAction: 'Gửi mẫu ' + rnd() }));
  const O = fill('order', 400, i => ({ no: 'No.' + (i + 1), account: 'Bệnh viện Thử số ' + (i % 300) + '/Hospital/Hà Nội/Miền Bắc', pic: 'Khang', fy: 'FY68', month: '202611', day: day(i) }));
  fill('customer', 300, i => ({ no: i + 1, name: 'Bệnh viện Thử số ' + i, code: 'KH' + i, pic: 'Khang' })); fill('cbc', 200, i => ({ no: i + 1 })); fill('present', 20, i => ({ no: i + 1, day: day(i) }));
  const R = c.eval ? 0 : 0; run(`readActivity = function(){ return []; }; k68PushQuick_ = function(){ __push = (typeof __push === 'number' ? __push : 0) + 1; return {}; }; __push = 0; boot = function(){ return { ok:true }; };`);
  const RG = Object.getPrototypeOf(W.getRange(1, 1, 1, 1)), gv = RG.getValues; RG.getValues = function () { if (this.h > 50) reads++; return gv.call(this); };
  const fresh = () => run('_VER = null; _RAW = {}; _SH = {}; _LASTCOL = {}; _ORDX = false; _WKFIX = null; AF.off = null; AF.on = false;');
  const call = q => { fresh(); reads = 0; const r = run('doGet')({ parameter: q }); return JSON.parse(r.t); };
  const strip = o => { const x = { ...o }; ['_cache', '_ver', 'ver', 'vers', 'cachedAt', 'activity'].forEach(k => delete x[k]); return JSON.stringify(x); };
  const slow = q => { const p = run('props_()'); p.setProperty('AF_OFF', '1'); const keep = new Map(m); m.clear(); const r = call(q); m.clear(); keep.forEach((v, k) => m.set(k, v)); p.deleteProperty('AF_OFF'); return r; };
  const Q = [{ action: 'visitFeed', from: '2026-10-01', to: '2026-12-31', pic: '' }, { action: 'visitFeed', from: '2026-11-01', to: '2026-11-30', pic: 'Khang' }, { action: 'list', tab: 'order', pic: '' }, { action: 'list', tab: 'weekly', fy: 'FY68', pic: 'Khang', limit: '5000' },
    { action: 'multi', tabs: 'order,weekly', fy: 'FY68', pic: 'Khang' }, { action: 'customerIndex' }, { action: 'bundle', pic: 'Khang', fy: 'FY68' }, { action: 'dashboard', pic: '', fy: 'FY68' }, { action: 'customerDetail', name: 'Bệnh viện Thử số 7', code: 'KH7' }];
  const same = tag => { let n = 0; for (const q of Q) { const a = call(q), b = slow(q); if (strip(a) === strip(b) && a.ok) n++; else ok(false, tag + ' · ' + q.action + ' khác cách cũ', [strip(a).slice(0, 120), strip(b).slice(0, 120)]); } ok(n === Q.length, tag + ': ' + n + '/' + Q.length + ' lệnh giống hệt đọc thẳng Sheet'); };
  slow({ action: 'bundle', fy: 'FY68' });                              /* các bước tự thêm danh mục chỉ chạy 1 lần (vd. tên nhân sự mới) — máy thật đã chạy xong */
  { let n = 0; const U = run('Utilities'), f0 = U.formatDate, S0 = run('Session'), t0 = S0.getScriptTimeZone; U.formatDate = (...x) => { n++; return f0(...x); }; S0.getScriptTimeZone = () => { n++; return t0(); };
    run('_DAYM = {}; _TZM = "";'); m.clear(); call(Q[0]); ok(n < 400, 'danh sách 6.000 lượt thăm: ' + n + ' lần hỏi Google để đổi ngày (trước: hơn 24.000)'); U.formatDate = f0; S0.getScriptTimeZone = t0; m.clear(); }
  same('lần đầu, chưa có bản lưu');
  same('lần hai, từ bản lưu');
  call(Q[0]); ok(reads === 0, 'lần hai không đọc Sheet', reads);
  const V = call(Q[0]); ok(V.rows && V.rows.length > 3000 && /^2026-1\d-\d\d/.test(V.rows[0].start || ''), 'ngày vẫn đúng dạng sau khi lưu tạm', V.rows && V.rows[0]);
  { const a = C.get('RAW|weekly|H'); ok(a && JSON.parse(a).n >= 1, 'bản đọc tab lớn được cất (' + (a && JSON.parse(a).n) + ' khúc)'); }
  /* version */
  let v = call({ action: 'version', nt: '1' }); ok(v.ok && v.due === 1 && reads === 0, 'app mới hỏi phiên bản: không đọc Sheet, được giao lượt chạy riêng', [v, reads]);
  v = call({ action: 'version', nt: '1' }); ok(!v.due, 'máy thứ hai trong cùng phút không bị giao thêm');
  v = call({ action: 'version' }); ok(v.ok && reads > 0, 'app cũ, chưa ai chạy lượt riêng: vẫn dò Sheet như trước', reads);
  let k = call({ action: 'acTick' }); ok(k.ok && !k.changed.length && k.warm.length >= 5, 'lượt riêng lần đầu cất đủ 5 tab, không báo đổi nhầm', k);
  k = call({ action: 'acTick' }); ok(k.skip === 'done', 'gọi lại ngay thì bỏ qua', k);
  clock += 4e5; k = call({ action: 'acTick' }); ok(k.ok && !k.changed.length && reads === 0, 'Sheet không đổi: không đọc lại', [k, reads]);
  v = call({ action: 'version' }); ok(v.ok && reads === 0, 'app cũ cũng nhanh khi đã có máy chạy lượt riêng', reads);
  /* sửa tay 1 ô */
  const v0 = call({ action: 'version', nt: '1' }).vers; W.d[10][COL.weekly.result] = 'Sửa tay trên Sheet'; saved += 5000; clock += 4e5;
  k = call({ action: 'acTick' }); const v1 = call({ action: 'version', nt: '1' }).vers; ok(k.changed.join() === 'weekly' && v1.weekly !== v0.weekly && v1.order === v0.order, 'sửa tay 1 ô: nhận ra, chỉ đổi phiên bản tab đó', [k, v0, v1]);
  ok(run('__push') === 1, 'sửa tay thì đẩy lại KPI'); same('sau khi sửa tay');
  /* lưu qua máy chủ */
  const save = (tab, f) => { fresh(); run('verAll_()'); f(); run('bumpVersion(bumpTabsFor_("' + tab + '"))'); saved += 5000; clock += 3000; };
  save('weekly', () => { W.d[11][COL.weekly.result] = 'Lưu từ app'; }); same('ngay sau khi lưu từ app');
  clock += 4e5; k = call({ action: 'acTick' }); ok(!k.changed.length, 'lưu từ app không bị tính là sửa tay', k);
  /* 2 người lưu cùng lúc */
  { const a = call({ action: 'version', nt: '1' }).vers; fresh(); run('verAll_()'); const memo = run('_VER'); clock += 10; run('_VER = null; bumpVersion(["order","customer"])'); clock += 10; c.__memo = JSON.parse(JSON.stringify(a)); run('_VER = __memo; bumpVersion(["weekly"])'); const b = call({ action: 'version', nt: '1' }).vers;
    ok(b.order !== a.order && b.weekly !== a.weekly, '2 người lưu cùng lúc: cả 2 tab đều đổi phiên bản', [a, b]); }
  /* người đọc cất nhầm nội dung cũ dưới phiên bản mới (Sheet tính lại chậm) ⇒ lượt riêng tự sửa */
  call(Q[0]); W.d[12][COL.weekly.result] = 'Công thức tính lại xong sau khi đã cất'; saved += 5000; clock += 4e5; k = call({ action: 'acTick' }); ok(k.changed.join() === 'weekly', 'bản cất lệch với Sheet: lượt riêng phát hiện', k); same('sau khi tự sửa');
  /* nội dung tự đổi liên tục */
  let nb = 0; for (let i = 0; i < 12; i++) { O.d[9][COL.order.month] = '2026' + i; saved += 5000; clock += 4e5; nb += call({ action: 'acTick' }).changed.length; } ok(nb <= 7, 'ô tự đổi mỗi phút: không bắt mọi máy tải lại mãi (' + nb + '/12)');
  /* bản cất hỏng */
  { fresh(); const h = JSON.parse(C.get('RAW|weekly|H')); const kk = 'RAW|weekly|' + h.g + '|0'; const o = C.get(kk); C.put(kk, o.slice(0, 500) + 'AAAA' + o.slice(504), 999); [...m.keys()].filter(x => x.startsWith('D4|')).forEach(x => m.delete(x)); same('bản cất bị hỏng'); }
  /* lệnh ghi không dùng bản cất */
  { fresh(); run('afRoute_("saveWeekly", {})'); reads = 0; run('rawValues("weekly")'); ok(reads === 1, 'lệnh ghi luôn đọc thẳng Sheet', reads); }
  /* lưu task đã có: chỉ đọc đúng dòng đó, kết quả và nội dung ghi giống hệt cách đọc cả tab */
  { const acc = i => W.d[i][COL.weekly.account], no = i => W.d[i][COL.weekly.no]; let n = 0, max = 0;
    const cases = [[20, { status: 'Completed', result: 'Đã gặp', feedback: 'Quan tâm', nextAction: 'Gửi mẫu' }], [21, { plan: 'Đổi kế hoạch' }], [22, { status: 'Completed', result: '' }], [23, { start: '2027-03-01', finish: '2027-03-01', status: 'Completed', result: 'x', feedback: 'y', nextAction: 'z' }], [24, { status: 'Planned' }]];
    W.d[24][COL.weekly.start] = ''; W.d[24][COL.weekly.finish] = '';
    for (const [r, d] of cases) { const q = off => { const keep = W.d[r].slice(); run('props_()')[off ? 'setProperty' : 'deleteProperty']('AF_OFF', '1'); const o = call({ action: 'saveWeekly', push: '0', pic: 'Khang', data: JSON.stringify({ _row: r, _no: String(no(r)), _acc: acc(r), account: acc(r), pic: W.d[r][COL.weekly.pic], ...d }) }), after = JSON.stringify(W.d[r]); W.d[r] = keep; run('props_()').deleteProperty('AF_OFF'); return [JSON.stringify(o), after, reads]; };
      const A = q(0), B = q(1); if (A[0] === B[0] && A[1] === B[1]) n++; else ok(false, 'lưu dòng ' + r, [A, B]); max = Math.max(max, A[2]); if (r === 20) ok(JSON.parse(A[0]).ok && B[2] > A[2], 'lưu 1 task: đọc ' + A[2] + ' lần cả cột / tab (trước: ' + B[2] + ')', A[0]); }
    ok(n === cases.length, 'lưu task: ' + n + '/' + cases.length + ' trường hợp giống hệt cách cũ'); }
  ok([...m.keys()].length < 200, 'số khoá trong bộ nhớ tạm: ' + m.size); ok(big === 0, 'không khoá nào vượt 100 KB', big);
}
console.log(bad ? '\nSAI ' + bad : '\nĐẠT'); process.exit(bad ? 1 : 0);
