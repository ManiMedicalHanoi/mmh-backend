/* ════════════════════════════════════════════════════════════════════
   MMH_WatchFac.gs v1.1 (04/12/2026: đệm theo chủ đầu tư 3 phút + `pipe` = tiến độ từng gói, MMH_WatchPipe.gs) · v1.0 (29/11/2026, người dùng chốt: Tender Map là app DUY NHẤT của Sales cho thầu + mua sắm) — 1 CƠ SỞ trên Tender Map:
   chủ đầu tư muasamcong (bảng TÊN CHUNG · ĐỐI CHIẾU, MMH_WatchNames.gs) · gói thầu gần đây (đệm wp2: của wtdPkgs_) · hồ sơ đã tải (đệm wt_docs của wtdDocs_)
   · dòng Thông tin thầu MANI của chủ đầu tư đó (① trúng MANI · ② NPP của MMH dự · ④ đang mời thầu có hàng MANI) · người xem đã đăng ký theo dõi chưa.
   Sales không cần mở app Theo dõi gói thầu (app đó còn là công cụ của quản lý / Admin).
   API (phiên email công ty, như mọi lệnh w…):
     wFac   {src: csyt | crm-surgical | crm-dental | crm-eyeless, code, name, prov, alt}
            ⇒ { st: auto|ok|ask|no|none, inv, also, cands (khi ask), n {open, kq, kh, tbmt, all}, cols, pkgs, docs, book {win, npp, open}, watch, app }
     wWatch {inv, on: 1|0}  ⇒ đăng ký / bỏ theo dõi chủ đầu tư cho chính người bấm (đủ 3 loại tin, tự tải hồ sơ) — tin mới vào nút "Nhắc tôi" + email sáng "Cập nhật thầu"
   ════════════════════════════════════════════════════════════════════ */
const WTF = { VER: '1.1', PKG_N: 12, DOC_N: 8, BOOK_TTL: 21600, CK_BOOK: 'wtf_bkb', INV_TTL: 180 };

function wtfFac_(me, p) {
  // 01/12/2026: Tender Map ▸ Gói thầu ▸ tìm chủ đầu tư ⇒ tên chủ đầu tư muasamcong có sẵn (không cần đối chiếu khách / cơ sở)
  const a = wtS_(p.inv) && !wtS_(p.code) && !wtS_(p.name)
    ? { st: 'ok', inv: wtS_(p.inv).slice(0, 300), also: [], score: 100, how: 'chọn từ danh sách chủ đầu tư', id: '', pk: wnPkgSum_(me, wtS_(p.inv), []) }
    : wnAcct_(me, p);
  const out = { ok: true, v: WTF.VER, st: a.st, inv: '', also: [], score: a.score, how: a.how, id: a.id, app: WT.APP_URL };
  if (a.st === 'ask') out.cands = (a.cands || []).slice(0, 4);
  if (!a.inv) return out;
  out.inv = a.inv; out.also = a.also || [];
  const names = [a.inv].concat(out.also).slice(0, 5), keys = {};
  names.forEach(function (nm) { const k = wtNorm_(nm); if (k) keys[k] = 1; });
  if (a.pk) out.n = a.pk.n;
  // v1.1 (04/12/2026, người dùng: "Không kết nối được máy chủ Theo dõi gói thầu (hết giờ)"): phần theo CHỦ ĐẦU TƯ (gói, hồ sơ, Thông tin thầu MANI, tiến độ gói)
  // đệm 3 phút ⇒ mở lại cơ sở / nhiều người cùng xem không đọc lại; phần "người xem có theo dõi không" vẫn tính riêng từng người.
  const ck = 'wtf3:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, Object.keys(keys).sort().join('|') + '|' + (+p.pkgN || WTF.PKG_N))).slice(0, 22);
  const cache = CacheService.getScriptCache();
  let inv = null; if (!wtTrue_(p.fresh)) { try { const s = wtBigGet_(cache, ck); if (s) inv = JSON.parse(s); } catch (e) {} }
  if (!inv) { inv = wtfInvPart_(me, p, names, keys); try { wtBigPut_(cache, ck, JSON.stringify(inv), WTF.INV_TTL); } catch (e) {} }
  else inv.cached = true;
  Object.keys(inv).forEach(function (k) { out[k] = inv[k]; });
  wtfWatchOf_(me, keys, out);
  return out;
}
/** phần dùng chung theo chủ đầu tư (đệm 3 phút) */
function wtfInvPart_(me, p, names, keys) {
  const out = {};
  // gói thầu (đủ cột, mới nhất trước) — đệm wp2:, không mở file Sheet khi trúng đệm
  let cols = null, L = [];
  names.forEach(function (nm) { const x = wtdPkgs_(me, { inv: nm }); if (!x.ok) return; cols = cols || x.cols; L = L.concat(x.list || []); });
  if (cols) {
    const C = {}; cols.forEach(function (k, i) { C[k] = i; });
    const dOf = function (s) { s = wtS_(s); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return m[0]; m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; };
    const seen = {};
    L = L.filter(function (x) { const k = x[C.type] + ':' + wtS_(x[C.no]); if (seen[k]) return false; seen[k] = 1; return true; })
      .sort(function (x, y) { return dOf(y[C.date]).localeCompare(dOf(x[C.date])); });
    const pick = ['type', 'no', 'name', 'date', 'price', 'win', 'winner', 'form', 'close', 'n'];
    out.cols = pick;
    out.pkgs = L.slice(0, Math.min(80, +p.pkgN || WTF.PKG_N)).map(function (x) { return pick.map(function (k) { const v = x[C[k]]; return k === 'date' || k === 'close' ? (dOf(v) || wtS_(v)) : v; }); });
    out.more = Math.max(0, L.length - Math.min(80, +p.pkgN || WTF.PKG_N));
  }
  // hồ sơ đã tải của các gói thuộc chủ đầu tư này (mọi người tải, không riêng người xem)
  let DA = [];
  try {
    DA = wtdDocsOf_(keys);   // 22/12/2026: chỉ đọc dòng của chủ đầu tư này (trước: đọc cả sheet mỗi khi đệm wt_docs bị xoá)
    out.docs = DA.slice(0, WTF.DOC_N)
      .map(function (r) { return { k: r.k, t: r.t, no: r.no, nm: r.nm, done: r.done, url: r.url, ag: r.ag, f: (r.f || []).slice(0, 12).map(function (f) { return { n: f.n, u: f.u, d: f.d, s: f.s }; }) }; });
  } catch (e) { out.docsErr = String(e.message || e).slice(0, 160); }
  // Thông tin thầu MANI
  let bk = { win: [], npp: [], open: [] };
  try { const B = wtfBookIx_();
    Object.keys(keys).forEach(function (k) { (B.ix[k] || []).forEach(function (r) { bk[r[0]].push(r.slice(1)); }); });
    out.book = { cols: B.cols, win: bk.win.slice(0, 40), npp: bk.npp.slice(0, 40), open: bk.open.slice(0, 20), url: B.url };
  } catch (e) { out.bookErr = String(e.message || e).slice(0, 160); }
  // v1.1: tiến độ từng gói (MMH_WatchPipe.gs) — KH ⇒ HSMT ⇒ mở thầu ⇒ kết quả
  try { if (cols) out.pipe = wtpiPipe_(cols, L, DA, bk); } catch (e) { out.pipeErr = String(e.message || e).slice(0, 160); }
  return out;
}
/** người xem đã theo dõi chủ đầu tư này chưa (không đệm chung — riêng từng người) */
function wtfWatchOf_(me, keys, out) {
  try {
    // v1.1: danh sách theo dõi của người xem đệm 5 phút (xoá khi bấm Theo dõi / Bỏ theo dõi — wtfWatch_) ⇒ không mở file Sheet lớn mỗi lần mở cơ sở
    const c = CacheService.getScriptCache(), ck = 'wtfw:' + me.local;
    let mine = wtJson_(c.get(ck), null);
    if (!mine) { mine = wtWatches_(wtBook_()).filter(function (w) { return w.mail === me.mail || wtLocal_(w.mail) === me.local; })
      .map(function (w) { return { invKey: w.invKey, id: w.id, active: w.active, types: w.types, email: w.email }; });
      try { const s = JSON.stringify(mine); if (s.length < 90000) c.put(ck, s, 300); } catch (e) {} }
    const W = mine.filter(function (w) { return keys[w.invKey]; })[0];
    out.watch = W ? { id: W.id, active: W.active, types: W.types, email: W.email } : null;
    // thao tác vừa bấm còn trong hàng chờ (MMH_WatchPend.gs) ⇒ hiện đúng trạng thái vừa bấm
    Object.keys(keys).forEach(function (k) { const q = wtpOf_('watch', k + '|' + me.local); if (q) out.watch = q.p.on === '0' ? null : { id: '', active: true, types: Object.keys(WT.TYPES), email: true, pending: true }; });
  } catch (e) { out.watch = null; }
  return out;
}

/* chỉ mục Thông tin thầu MANI theo chủ đầu tư (khoá wtNorm_), đệm 6 giờ, dựng lại khi file được ghi lại (wtfBookBust_ ở wtbkBuild_) + 30 phút / lần ở wtTickB */
const WTF_BK = {
  win: ['Số TBMT', 'Tên gói thầu', 'Nhóm sản phẩm MMH', 'Danh mục hàng hóa', 'Ký mã hiệu', 'Số lượng', 'Đơn vị tính', 'Đơn giá trúng (VND)', 'Nhà thầu trúng', 'NPP của MMH',
    'Hiệu lực HĐ đến (ước tính)', 'Còn hiệu lực?', 'Trang gói', 'Ngày phê duyệt kết quả', 'SL quy đổi (cái)', 'Doanh số MMH ước tính (USD)', 'Hàng MANI?', 'Hãng sản xuất', 'Nhãn hiệu'],   // 05/12/2026: + hãng ⇒ Tender Map ghi đúng "MANI trúng" / "NPP của MMH trúng (hãng …)"
  npp: ['Số TBMT', 'Tên gói thầu', 'Tên phần/lô', 'NPP của MMH', 'Giá dự thầu (VND)', 'Kết quả', 'Nhà thầu trúng phần này', 'Lý do không đáp ứng', 'Ngày phê duyệt kết quả', 'Trang gói', 'Doanh số MMH nếu NPP trúng (USD, ước tính)'],
  open: ['Số TBMT', 'Tên gói thầu', 'Nhóm sản phẩm MMH', 'Giá gói thầu (VND)', 'Đóng thầu', 'Còn (ngày)', 'Đoạn trích HSMT / tên hàng', 'NPP của MMH đã dự', 'Trang gói']
};
function wtfBookIx_(fresh) {
  const c = CacheService.getScriptCache();
  if (!fresh) try { const s = wtBigGet_(c, WTF.CK_BOOK); if (s) return JSON.parse(s); } catch (e) {}
  const book = wtbkBook_(), ix = {}, out = { cols: WTF_BK, ix: ix, url: book.getUrl(), at: wtNow_() };
  ['win', 'npp', 'open'].forEach(function (k) {
    const sh = book.getSheetByName(WTBK.TABS[k]); if (!sh || sh.getLastRow() < 2) return;
    const W = sh.getLastColumn(), V = sh.getRange(1, 1, sh.getLastRow(), W).getValues(), H = V[0].map(wtS_);
    const ci = H.indexOf('Chủ đầu tư'), pick = WTF_BK[k].map(function (h) { return H.indexOf(h); });
    if (ci < 0) return;
    for (let i = 1; i < V.length; i++) {
      const key = wtNorm_(V[i][ci]); if (!key) continue;
      (ix[key] = ix[key] || []).push([k].concat(pick.map(function (j) { const v = j >= 0 ? V[i][j] : ''; return v instanceof Date ? wtDay_(v) : (typeof v === 'number' ? v : wtS_(v).slice(0, 220)); })));
    }
  });
  try { wtBigPut_(c, WTF.CK_BOOK, JSON.stringify(out), WTF.BOOK_TTL); } catch (e) {}
  return out;
}
function wtfBookBust_() { try { wtfBookIx_(true); } catch (e) { try { CacheService.getScriptCache().remove(WTF.CK_BOOK); } catch (e2) {} } }
/** làm nóng đệm của chi tiết bệnh viện (wtTickB, 22/12/2026) ⇒ người dùng mở bệnh viện không phải chờ dựng */
function wtfWarm_() { wtpiDocIx_(true); wtfBookIx_(true); wnMaps_(); }
/** botHealth op=fac (chỉ đọc): đo thời gian từng phần khi mở 1 bệnh viện (src, code, name, prov) */
function wtfTime_(p) {
  const me = { mail: 'x@x', local: 'x', pic: '' }, out = { ok: true, op: 'fac', ms: {} }, t0 = Date.now();
  const step = function (k, fn) { const t = Date.now(); let r = null; try { r = fn(); } catch (e) { out.ms[k + '_err'] = String(e.message || e).slice(0, 160); } out.ms[k] = Date.now() - t; return r; };
  const a = step('ten', function () { return wnAcct_(me, p); }) || {};
  out.st = a.st; out.inv = a.inv; if (!a.inv) return out;
  const keys = {}; [a.inv].concat(a.also || []).forEach(function (n) { keys[wtNorm_(n)] = 1; });
  const D = step('hoSo', function () { return wtdDocsOf_(keys); }) || []; out.docs = D.length;
  step('chuDaDoc', function () { return wtpiDocIx_(wtTrue_(p.cold)); });
  step('thongTinMani', function () { return wtfBookIx_(wtTrue_(p.cold)); });
  out.ms.tungPhan = Date.now() - t0;
  const r = step('ca_lenh', function () { return wtfFac_(me, Object.assign({}, p, { fresh: 1, pkgN: 40 })); }) || {};
  out.n = r.n; out.kb = Math.round(JSON.stringify(r).length / 1024); out.err = r.pipeErr || r.docsErr || r.bookErr || '';
  out.pipe = (r.pipe || []).slice(0, 12).map(function (x) { return [x.b, x.stage, x.date, (x.docs || []).length, x.rel ? 1 : 0, (x.name || '').slice(0, 60)].join(' | '); });
  return out;
}

/* đăng ký / bỏ theo dõi 1 chủ đầu tư — hoặc 1 TỈNH (p.prov, 30/11/2026) — cho chính người bấm.
   v1.1 (30/11/2026): khoá chung bận > 8 giây ⇒ xếp hàng chờ (MMH_WatchPend.gs), trả kết quả ngay — không còn báo "Máy chủ đang bận". */
function wtfWatchKey_(p) {
  const prov = wtS_(p.prov).slice(0, 80);
  if (prov) return { prov: prov, inv: 'Tỉnh: ' + prov, key: 'tinh:' + wtrPk_(prov) };
  const inv = wtS_(p.inv).slice(0, 300);
  return inv ? { inv: _normalizeInvestor(inv), key: wtNorm_(_normalizeInvestor(inv)) } : null;
}
function wtfWatch_(me, p) {
  const K = wtfWatchKey_(p), on = wtS_(p.on) !== '0';
  if (!K) return { ok: false, error: 'Chưa có tên chủ đầu tư / tỉnh.' };
  try { CacheService.getScriptCache().remove('wtfw:' + me.local); } catch (e) {}
  const q = { inv: K.prov ? '' : K.inv, prov: K.prov || '', alias: wtS_(p.alias).slice(0, 300), on: on ? '1' : '0' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(WTP_Q.WAIT_MS)) {
    wtpPut_('watch', K.key + '|' + me.local, me, q);
    return { ok: true, pending: true, watch: on ? { id: '', active: true, types: Object.keys(WT.TYPES), email: true, prov: K.prov || '' } : null };
  }
  let r;
  try { try { wtpApplyLocked_(); } catch (e) {} r = wtfWatchDo_(me, q); } finally { lock.releaseLock(); }
  let scan = null;
  if (r.made && !K.prov) { try { scan = wtScan_({ only: r.id }); } catch (e) { scan = { error: String(e.message || e).slice(0, 160) }; } }
  if (!on) return { ok: true, watch: null };
  return { ok: true, watch: { id: r.id, active: true, types: Object.keys(WT.TYPES), email: true, prov: K.prov || '' }, scan: scan ? { added: scan.added, error: scan.error } : null };
}
/** ghi Sheet THEO DÕI · DANH SÁCH — người gọi ĐANG GIỮ ScriptLock. Tỉnh: Từ khoá = tên tỉnh + tên tỉnh cũ (để khớp tin ghi tên tỉnh cũ), không tự tải hồ sơ */
function wtfWatchDo_(me, q) {
  const K = wtfWatchKey_(q), on = wtS_(q.on) !== '0';
  if (!K) return { id: '', made: false };
  const ss = wtBook_(), sh = wtSheet_(ss, WT.SH_W, WT.HW), now = wtNow_();
  const cur = wtWatches_(ss).filter(function (x) { return x.invKey === K.key && (x.mail === me.mail || wtLocal_(x.mail) === me.local); })[0];
  // 03/12/2026: dòng hệ thống tự theo dõi (WA…, MMH_WatchAuto.gs) ⇒ không xoá, ghi "Người dùng bỏ" để lượt tự động sau không bật lại
  if (!on) { if (cur) { if (/^WA/.test(cur.id)) sh.getRange(cur.row, 7, 1, 6).setValues([[WTAU.STOP + ' ' + now.slice(0, 10), 'Không', 'Có', 'Không', cur.at, now]]); else sh.deleteRow(cur.row); } return { id: '', made: false }; }
  const kw = K.prov ? [K.prov].concat(wtS_(q.alias).split(/[;,]/).map(function (x) { return x.trim(); }).filter(String)).filter(function (x, i, a) { return a.indexOf(x) === i; }).join('; ') : '';
  if (cur) {
    if (!cur.active) sh.getRange(cur.row, 10, 1, 3).setValues([['Có', cur.at, now]]);
    if (/^WA/.test(cur.id) && cur.keywords.some(function (x) { return x.indexOf(WTAU.STOP) === 0; })) sh.getRange(cur.row, 7).setValue('Tự động · người dùng bật lại');
    if (K.prov && kw) sh.getRange(cur.row, 7).setValue(kw);
    return { id: cur.id, made: false };
  }
  const id = 'W' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  sh.appendRow([id, me.mail, me.pic, K.inv, K.key, Object.keys(WT.TYPES).join(','), kw, K.prov ? 'Không' : 'Có', 'Có', 'Có', now, now, K.prov ? now : '']);
  return { id: id, made: true };
}
