// Thử MMH_WatchLamRo.gs bằng Sheet + Drive giả (dữ liệu bịa). node tools/msc/test_lamro.mjs
import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto'; import assert from 'node:assert';
const src = f => fs.readFileSync(new URL('../../backends/tender-info/' + f, import.meta.url), 'utf8');
/* ── Sheet giả: ghi chữ có dấu nháy ⇒ bỏ dấu nháy, chữ dạng ngày giờ không có nháy ⇒ thành Date như Sheet thật ── */
const cell = v => typeof v !== 'string' ? v : v[0] === "'" ? v.slice(1) : /^\d{4}-\d\d-\d\d( \d\d:\d\d(:\d\d)?)?$/.test(v) ? new Date(v.replace(' ', 'T') + (v.length === 10 ? 'T00:00:00' : '') + '+07:00') : v;
class Sh { constructor(n) { this.n = n; this.d = []; this.hid = false; }
  getLastRow() { return this.d.length; } isSheetHidden() { return this.hid; } hideSheet() { this.hid = true; } setFrozenRows() {}
  getRange(r, c, h = 1, w = 1) { const S = this; return { getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, k) => { const v = (S.d[r - 1 + i] || [])[c - 1 + k]; return v === undefined ? '' : v; })),
    setValues(V) { V.forEach((row, i) => { const R = S.d[r - 1 + i] || (S.d[r - 1 + i] = []); row.forEach((v, k) => { R[c - 1 + k] = cell(v); }); }); return this; }, setValue(v) { return this.setValues([[v]]); }, setFontWeight() { return this; }, setBackground() { return this; } }; } }
const BOOK = {}, ss = { getSheetByName: n => BOOK[n] || null, insertSheet: n => (BOOK[n] = new Sh(n)), getSheets: () => Object.values(BOOK) };
/* ── Drive giả ── */
let idn = 0; const DOCS = {};
class Fold { constructor(n) { this.n = n; this.f = []; this.s = {}; this.id = 'F' + (++idn); } getUrl() { return 'https://drive/' + this.id; } getId() { return this.id; }
  getFoldersByName(n) { const x = this.s[n]; let k = 0; return { hasNext: () => !!x && !k, next: () => { k = 1; return x; } }; } createFolder(n) { return (this.s[n] = new Fold(n)); }
  getFilesByName(n) { const L = this.f.filter(x => x.title === n); return { hasNext: () => L.length > 0, next: () => L.shift() }; } }
const ROOT = new Fold('TBMT'), ALLF = {}; const mkF = (fo, title, mime, body) => { const o = { id: 'D' + (++idn), title, mime, body, isTrashed: () => false, getMimeType: () => mime, getId() { return this.id; } }; fo.f.push(o); ALLF[o.id] = o; return o; };
const walk = (fo, id) => fo.id === id ? fo : Object.values(fo.s).map(x => walk(x, id)).find(Boolean);
const cache = {}, prop = {};
const G = { console, Logger: { log: m => { throw new Error('Logger: ' + m); } }, JSON, Date, Math, String, Object, Array, RegExp, isFinite, parseInt, isNaN,
  WT: { MAX_FILE: 35e6, SH_H: 'H', HH: Array(17).fill('x'), ST: { DONE: 'Đã tải' } }, wtBook_: () => ss,
  Utilities: { formatDate: (d, tz, f) => { const x = new Date(d.getTime() + 7 * 36e5).toISOString(); return f === 'yyyy-MM-dd' ? x.slice(0, 10) : x.slice(0, 19).replace('T', ' '); },
    DigestAlgorithm: { MD5: 1 }, computeDigest: (a, b) => [...crypto.createHash('md5').update(Buffer.from(b)).digest()].map(v => v > 127 ? v - 256 : v), newBlob: (b, m, n) => ({ b, m, n, getBytes: () => Buffer.from(b) }), base64Decode: s => Buffer.from(s, 'base64') },
  FL: 0, SpreadsheetApp: { flush() { G.FL++; } }, LockService: { getUserLock: () => ({ tryLock: () => { G.FL = 0; return true; }, releaseLock() { assert(G.FL > 0, 'phải flush trước khi nhả khoá'); } }) }, MimeType: { GOOGLE_DOCS: 'gdoc' },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, putAll: o => Object.assign(cache, o), getAll: ks => Object.fromEntries(ks.filter(k => cache[k]).map(k => [k, cache[k]])), removeAll: ks => ks.forEach(k => delete cache[k]) }) },
  PropertiesService: { getScriptProperties: () => ({ setProperty: (k, v) => { prop[k] = v; }, getProperty: k => prop[k] || null }) },
  Drive: { Files: { insert: (m, b) => mkF(walk(ROOT, m.parents[0].id), m.title, 'gdoc', b.b), update: (m, id, b) => { ALLF[id].body = b.b; ALLF[id].up = (ALLF[id].up || 0) + 1; return { id }; } } },
  wtdPkgFolder_: (sec, no, inv) => { const n = no + (inv ? ' - ' + inv : ''); return ROOT.s[n] || ROOT.createFolder(n); }, SUM: [], wtHitsNo_: () => [{ no: 'IB2600000001-00', info: {} }], HITS: [], wtHits_: () => G.HITS,
  wtdSave_: (fo, name, bytes) => { const o = mkF(fo, name, 'bin', bytes); return { id: o.id, url: 'https://file/' + o.id, name }; } };
G.WF = Object.fromEntries([1, 2, 3, 4, 5].map(k => ['IB260000000' + k, 1])); G.wtiWf_ = () => G.WF;   // gói đã đọc phạm vi cung cấp
G.wtdSumWrite_ = (h, i, d) => { G.SUM.push(d[0]); return 1; };
vm.createContext(G);
const pick = (f, names) => names.map(n => { const s = src(f), i = s.indexOf('function ' + n + '('); assert(i >= 0, n); let d = 0, j = s.indexOf('{', i); for (; ; j++) { if (s[j] === '{') d++; if (s[j] === '}' && !--d) break; } return s.slice(i, j + 1); }).join('\n');
vm.runInContext(pick('MMH_Watch.gs', ['wtSheet_', 'wtRows_', 'wtNow_', 'wtTs_', 'wtDay_', 'wtJson_', 'wtBigPut_', 'wtBigGet_', 'wtBare_', 'wtSub_']) + '\nfunction wtS_(v) { return v == null ? "" : String(v).trim(); }\n' + pick('MMH_WatchAgent.gs', ['wtaLeft_', 'wtaDaysAgo_', 'wtaAge_']) + '\nconst WTA_NET_RE = /Failed to fetch|BUSY/i, WTA = { MAX_TRY: 4, MAX_NET: 12 };\n' + pick('MMH_WatchPipe.gs', ['wtpiDay_']) + pick('MMH_WatchDocs.gs', ['wtdMd5_', 'wtdLive_']) + '\n' + src('MMH_WatchLamRo.gs'), G);
const day = n => G.wtaDaysAgo_(-n), vn = n => day(n).split('-').reverse().join('/') + ' 09:00';
const J = x => JSON.parse(JSON.stringify(x));
/* 1. danh sách gói đến lượt */
const h = (no, close, o = {}) => ({ type: 'tbmt', no, investor: 'BV Thử ' + no.slice(-1), name: 'Gói ' + no, date: day(-3), info: Object.assign({ close, pri: 1 }, o) });
G.HITS = [h('IB2600000001-00', vn(-1)), h('IB2600000001-01', vn(9), { url: 'https://m/?render=detail&id=1' }), h('IB2600000002-00', vn(4), { pri: 0 }), h('IB2600000003-00', vn(-10)), h('IB2600000004-00', vn(-80)), { type: 'khmt', no: 'PL2600000001', info: {} }, h('IB2600000005-00', '')];
let r = G.lrAction_({ op: 'list' });
assert.deepEqual(J(r.items.map(x => x.no)), ['IB2600000002', 'IB2600000001', 'IB2600000005', 'IB2600000003'], 'thứ tự: còn hạn (đóng sớm trước) rồi đã đóng; quá 45 ngày bỏ');
assert.equal(r.items[1].c, day(9), 'gói gia hạn lấy giờ đóng thầu muộn'); assert.equal(r.items[1].u, 'https://m/?render=detail&id=1'); assert.equal(r.open, 3);
const parts = [0, 1].map(k => J(G.lrAction_({ op: 'list', shard: k, of: 2 }).items.map(x => x.no))); assert.equal(parts[0].length + parts[1].length, 4, 'chia 2 máy không trùng, không sót');
/* 1b. gói chưa đọc phạm vi cung cấp (giá, số lượng từng phần): đóng thầu tới 150 ngày trước vẫn vào danh sách, xếp sau, chỉ đọc phạm vi (lr = 0) */
{ const cu = G.WF, giu = G.HITS; G.WF = { IB2600000001: 1, IB2600000002: 1, IB2600000003: 1, IB2600000005: 1 }; G.HITS = giu.concat([h('IB2600000006-00', vn(-170))]);
  const z = G.lrAction_({ op: 'list' }), y = z.items[z.items.length - 1]; assert.equal(z.items.length, 5); assert.equal(y.no, 'IB2600000004'); assert.equal(y.lr, 0); assert.equal(y.g, 1); assert.equal(z.items[0].g, 0); assert.equal(z.pv, 1); G.WF = cu; G.HITS = giu; }
/* 2. ghi: có yêu cầu / không có */
const Q = (id, q, a, af) => ({ id, v: '00', t: 'Làm rõ <kỹ thuật>', q, a, m: [['Yêu cầu về kỹ thuật', 'Câu hỏi ' + id, a ? 'Trả lời ' + id : '']], qf: ['CV hỏi.PDF', 'fq' + id], af: af ? ['CV trả lời.pdf', 'fa' + id] : null, ex: '' });
const it = (no, L) => Object.assign({}, r.items.find(x => x.no === no), { nm: 'Gói ' + no, i: 'BV A', L });
let w = G.lrAction_({ op: 'put', items: J([it('IB2600000001', [Q('CID2', '2026-12-20 10:00', '', 0), Q('CID1', '2026-12-18 09:00', '2026-12-19 08:00', 1)]), it('IB2600000002', [])]) });
assert.equal(w.ok, true); assert.deepEqual(J(w.errs), []); assert.equal(w.n, 2); assert.equal(w.changed, 1);
const S = BOOK['THEO DÕI · LÀM RÕ HSMT']; assert.equal(S.d.length, 3); assert.equal(S.hid, true);
let x = G.lrRows_().by.IB2600000001; assert.equal(x.n, 2); assert.equal(x.a, 1); assert.equal(x.last, '2026-12-20 10:00'); assert.equal(x.close, day(9)); assert.match(x.at, /^\d{4}-\d\d-\d\d \d\d:/);
assert.deepEqual(J(x.files.map(f => f.name)), ['CID1 - 1 Yêu cầu - CV hỏi.pdf', 'CID1 - 2 Trả lời - CV trả lời.pdf', 'CID2 - 1 Yêu cầu - CV hỏi.pdf']);
const dir = ROOT.s['IB2600000001 - BV A'].s['Yêu cầu làm rõ HSMT']; assert.equal(dir.f.length, 1); assert.match(dir.f[0].body, /2 yêu cầu, 1 đã trả lời/); assert.match(dir.f[0].body, /&lt;kỹ thuật&gt;/); assert(dir.f[0].body.indexOf('CID1') < dir.f[0].body.indexOf('CID2'));
assert.equal(G.SUM.length, 1); assert.equal(ROOT.s['IB2600000002 - BV A'], undefined, 'gói không có yêu cầu: không tạo thư mục');
assert.deepEqual(J(G.lrAction_({ op: 'map', nos: 'IB2600000001-01,IB2600000002' }).map), { IB2600000001: [2, 1, '2026-12-20 10:00', x.dir, x.doc] });
/* 3. vừa xem xong ⇒ không đến lượt; ghi lại y hệt ⇒ không đổi gì */
assert.deepEqual(J(G.lrAction_({ op: 'list' }).items.map(y => y.no)), ['IB2600000005', 'IB2600000003']);
w = G.lrAction_({ op: 'put', items: J([it('IB2600000001', [Q('CID1', '2026-12-18 09:00', '2026-12-19 08:00', 1), Q('CID2', '2026-12-20 10:00', '', 0)])]) }); assert.equal(w.changed, 0);
/* 4. giao tệp cho tiện ích, máy khác không nhận trùng, tải xong / lỗi */
const C = G.CacheService.getScriptCache(); assert.equal(G.lrAgentN_(), 3);
let a = G.lrAgentItems_(C, 'máy 1'); assert.equal(a.n, 3); assert.equal(a.items[0].hit, 'lr:IB2600000001'); assert.equal(G.lrAgentItems_(C, 'máy 2').n, 0);
const f = a.items[0].files; let g = G.lrAgentPut_({ hit: 'lr:IB2600000001', orig: f[0].name, b64: Buffer.from('%PDF thử').toString('base64') }); assert.equal(g.ok, true); assert.equal(dir.f.length, 2);
G.lrAgentPut_({ hit: 'lr:IB2600000001', orig: f[1].name, err: 'Agent trả lỗi HTTP 500' }); x = G.lrRows_().by.IB2600000001; assert(x.files[0].done && x.files[0].url); assert.equal(x.files[1].tries, 1); assert.equal(G.lrAgentN_(), 2);
/* 5. chủ đầu tư trả lời thêm ⇒ bản tổng hợp cập nhật tại chỗ (link giữ), tệp đã tải giữ dấu xong */
const doc0 = x.doc; w = G.lrAction_({ op: 'put', items: J([it('IB2600000001', [Q('CID1', '2026-12-18 09:00', '2026-12-19 08:00', 1), Q('CID2', '2026-12-20 10:00', '2026-12-22 15:00', 1)])]) });
x = G.lrRows_().by.IB2600000001; assert.equal(w.changed, 1); assert.equal(x.a, 2); assert.equal(x.doc, doc0); assert.equal(dir.f[0].up, 1); assert(x.files[0].done); assert.equal(x.files.length, 4); assert.equal(G.SUM.length, 1);
/* 6. trang trả về trống ⇒ giữ dữ liệu cũ */
G.lrAction_({ op: 'put', items: J([it('IB2600000001', [])]) }); assert.equal(G.lrRows_().by.IB2600000001.n, 2);
/* 7. đã đóng thầu: xem lại 1 lần sau giờ đóng rồi thôi */
G.HITS = [h('IB2600000003-00', vn(-10))]; assert.equal(G.lrAction_({ op: 'list' }).due, 1); G.lrAction_({ op: 'put', items: J([Object.assign(it('IB2600000001', []), { no: 'IB2600000003', c: day(-10) })]) }); assert.equal(G.lrAction_({ op: 'list' }).due, 0);
/* 7b. vừa đóng thầu, đã xem Làm rõ nhưng CHƯA đọc phạm vi cung cấp ⇒ vẫn giao, chỉ đọc phạm vi (lr = 0) */
{ const w0 = G.WF; G.WF = {}; const q = G.lrAction_({ op: 'list' }); assert.equal(q.due, 1); assert.equal(q.items[0].no, 'IB2600000003'); assert.equal(q.items[0].lr, 0); assert.equal(q.items[0].g, 1); G.WF = w0; assert.equal(G.lrAction_({ op: 'list' }).due, 0); }
/* 7c. gói chỉ có dòng Kết quả (kqdt) đã tải ⇒ chỉ đọc phạm vi cung cấp; chưa tải hoặc đã đọc ⇒ không giao; gói có cả TBMT còn hạn ⇒ vẫn xem Làm rõ như thường */
{ const w0 = G.WF, h0 = G.HITS, k = (no, dt, st) => ({ type: 'kqdt', no, date: dt, investor: 'BV thử', name: 'Mua sắm vật tư', status: st, info: {} });
  G.WF = { IB2600000012: 1 }; G.HITS = [k('IB2600000011-00', day(-20), 'Đã tải'), k('IB2600000012-00', day(-20), 'Đã tải'), k('IB2600000013-00', day(-20), 'Không tải'), k('IB2600000014-00', day(-200), 'Đã tải')];
  let q = G.lrAction_({ op: 'list' }); assert.equal(q.due, 1); assert.equal(q.open, 0); assert.equal(q.items[0].no, 'IB2600000011'); assert.equal(q.items[0].lr, 0);
  G.HITS = [h('IB2600000015-00', vn(3)), k('IB2600000015-00', day(-1), 'Đã tải')]; q = G.lrAction_({ op: 'list' }); assert.equal(q.due, 1); assert.equal(q.items[0].lr, 1); assert.equal(q.open, 1);
  /* chỉ định thầu ngoài mạng: muasamcong chỉ đăng kết quả ⇒ không có phạm vi cung cấp, không giao (31/12/2026) */
  const kn = k('IB2600000016-00', day(-3), 'Đã tải'); kn.info = { url: 'https://muasamcong.mof.gov.vn/x?_render=detail-v2&type=es-bide-contractor-input-result-other&isInternet=0' };
  G.HITS = [kn]; q = G.lrAction_({ op: 'list' }); assert.equal(q.due, 0); assert.equal(q.pv, 0); assert.equal(G.lrAction_({ op: 'list', only: 'IB2600000016' }).due, 1);
  G.WF = w0; G.HITS = h0; }
r = G.lrAction_({}); assert.equal(r.has, 1); assert.equal(r.files, 4); assert.equal(r.filesDone, 1);
/* 8. phạm vi cung cấp của gói chào giá trực tuyến rút gọn (30/12/2026): giá gói ở detail, hàng hóa kèm hãng, mã, xuất xứ, thông số ở lcnt_tbmcgtt_hsmt */
{ const { luat, docGoi, dongMayChu, tuChaoGia } = await import('./phamvi.mjs'); luat(new URL('../../backends/tender-info', import.meta.url).pathname);
  const bang = T => ({ bidoInvBiddingDTO: [{ formCode: 'BD.DT.02.1957', formValue: JSON.stringify({ Table: T }) }] }), hang = (o) => Object.assign({ id: 1, pos: 1, children: [], parent: 0, isGroup: 0, manufactureYear: 'Không yêu cầu' }, o);
  const d = tuChaoGia({ reofferNo: 'IB2699999999', planNo: 'PL2699999999', priceInit: 5000000, bidDetail: { bidPrice: 5000000 } });
  let g = docGoi(d, bang([hang({ name: 'Dao mổ phaco 2.2mm', uom: 'Cái', qty: 50, code: 'ABC22', brand: 'Hãng Thử', goodsOrigin: 'Nhật Bản', specification: 'Lưỡi dao thép không gỉ, vát kép, 2.2 mm' })])), r = dongMayChu(g, { inv: 'Bệnh viện Mắt thử', name: 'Mua sắm dao mổ' }, 250).rows[0];
  assert.equal(g.price, 5000000); assert.equal(g.plan, 'PL2699999999'); assert.equal(r.price, 100000); assert.equal(r.g, 'MK-DAO'); assert.match(r.spec, /2\.2 mm/); assert.match(r.spec, /Hãng Thử, ABC22/); assert.equal(r.origin, 'Nhật Bản');
  g = docGoi(d, bang([hang({ name: 'Dao mổ phaco 2.2mm', uom: 'Cái', qty: 50, code: 'Không có', brand: 'Không yêu cầu' }), hang({ id: 2, pos: 2, name: 'Khăn trải', uom: 'Cái', qty: 10 })]));
  r = dongMayChu(g, {}, 250).rows; assert.equal(r.length, 2); assert.equal(r[0].price, 0); assert(!/Hãng/.test(r[0].spec));   // 2 mặt hàng chung 1 giá gói ⇒ không chia đơn giá
  g = docGoi(d, bang([{ id: 2699000001, lotNo: 'PP2699000001', lotName: 'Dao mổ phaco 2.8mm', lotPrice: 3000000 }, hang({ id: 77, tempParent: 2699000001, name: 'Dao mổ phaco 2.8mm', uom: 'Cái', qty: 20 }), { id: 2699000002, lotNo: 'PP2699000002', lotName: 'Dịch nhầy', lotPrice: 2000000 }, hang({ id: 78, tempParent: 2699000002, name: 'Dịch nhầy phẫu thuật', uom: 'Ống', qty: 10 })]));
  r = dongMayChu(g, {}, 250).rows; assert.equal(g.lots.length, 2); assert.equal(r[0].price, 150000); assert.equal(r[0].lot, 'PP2699000001');   // chia phần: giá phần ÷ số lượng
  assert.equal(tuChaoGia({}), null); assert.equal(tuChaoGia(null), null); }
console.log('Yêu cầu làm rõ HSMT: mọi phép thử đạt.');
