/* ════════════════════════════════════════════════════════════════════
   MMH_WatchParts.gs v1.0 (23/12/2026, người dùng: "đọc dần sang Google Sheet rồi tách dần file khi chuẩn bị đến giới hạn")
   TÁCH FILE TỔNG THÀNH NHIỀU PHẦN. Google Sheet tối đa 20 triệu ô / file (từ 09/2026); file tổng hàng hóa trúng thầu tăng ~8 nghìn dòng × 38 cột mỗi ngày.
   · File CHÍNH (WT_MG_HH…) luôn nhận dòng mới, giữ tab SP liên quan, Từ khoá, Nguồn đã gộp. Khi quá WTPT.AT ô ⇒ phần dòng CŨ NHẤT chuyển sang file
     "<tên> · phần lưu n" (cùng thư mục), danh sách phần ở Script Property <prop>_PARTS = [{id, name, at}] (cũ trước).
   · ĐỌC: wtmVirt_(k, sheet chính) ⇒ một "sheet ảo" ghép các phần + file chính, dùng y như Sheet (getLastRow · getLastColumn · getRange().getValues() · createTextFinder)
     ⇒ mọi nơi đọc cả file tổng không cần biết đã tách. Chưa tách ⇒ trả đúng sheet chính (không đổi gì).
   · TÁCH (wtmSplitStep_): nhân bản cả file (Drive) ⇒ ở bản sao xoá dòng mới + tab khác ⇒ so Khoá từng dòng ⇒ khớp mới xoá dòng cũ ở file chính. Dở dang ⇒ lượt sau làm tiếp
     (Script Property WT_MG_SPLIT); trong lúc tách không gộp dòng mới. Tự chạy 0–4 giờ sáng khi quá AT; chạy tay: botHealth op=split&run=1 (bỏ run = chỉ xem).
   ════════════════════════════════════════════════════════════════════ */
const WTPT = { AT: 14e6, NOW: 18e6, FRAC: 0.65, CHUNK: 60000 };
let WTPT_C = {};

function wtmPartList_(k) { return wtJson_(PropertiesService.getScriptProperties().getProperty(WTM.KIND[k].prop + '_PARTS'), []) || []; }
/** các sheet phần lưu đang mở: [{sh, n}] (n = số dòng dữ liệu) */
function wtmPartSheets_(k) {
  if (WTPT_C[k]) return WTPT_C[k];
  return (WTPT_C[k] = wtmPartList_(k).map(function (p) {
    const sh = SpreadsheetApp.openById(p.id).getSheetByName(WTM.KIND[k].sheet);
    if (!sh) throw new Error('Phần lưu ' + p.name + ' thiếu tab ' + WTM.KIND[k].sheet);
    return { sh: sh, id: p.id };
  }));
}
function wtmVirt_(k, main) {
  const parts = wtmPartSheets_(k); if (!parts.length || !main) return main;
  const segs = parts.map(function (p) { return { sh: p.sh, n: Math.max(0, p.sh.getLastRow() - 1) }; }).concat([{ sh: main, n: Math.max(0, main.getLastRow() - 1) }]);
  let off = 2; segs.forEach(function (s) { s.r0 = off; off += s.n; });
  const total = off - 1, lc = main.getLastColumn();
  const each = function (r, nr, fn) {   // khối dòng ảo [r, r+nr) ⇒ từng đoạn thật
    const end = r + nr;
    if (r <= 1) { fn(main, 1, 1, 1); r = 2; }
    segs.forEach(function (s) { const a = Math.max(r, s.r0), b = Math.min(end, s.r0 + s.n); if (b > a) fn(s.sh, a - s.r0 + 2, b - a, a); });
  };
  const range = function (r, c, nr, nc) {
    nr = nr || 1; nc = nc || 1;
    const read = function (m) { let V = []; each(r, nr, function (sh, rr, n) { const x = sh.getRange(rr, c, n, nc)[m](); V = V.length ? V.concat(x) : x; }); return V; };
    return { getValues: function () { return read('getValues'); }, getDisplayValues: function () { return read('getDisplayValues'); }, getValue: function () { return read('getValues')[0][0]; },
      createTextFinder: function (t) {
        const op = [], F = { findAll: function () {
          const out = [];
          each(r, nr, function (sh, rr, n, v0) {
            let f = sh.getRange(rr, c, n, nc).createTextFinder(t); op.forEach(function (o) { f = f[o[0]](o[1]); });
            f.findAll().forEach(function (x) { const row = x.getRow() - rr + v0; out.push({ getRow: function () { return row; }, getColumn: function () { return x.getColumn(); }, getValue: function () { return x.getValue(); } }); });
          });
          return out;
        }, findNext: function () { return F.findAll()[0] || null; } };
        ['matchCase', 'matchEntireCell', 'matchFormulaText', 'ignoreDiacritics', 'useRegularExpression'].forEach(function (m) { F[m] = function (v) { op.push([m, v]); return F; }; });
        return F;
      } };
  };
  return { getLastRow: function () { return 1 + segs.reduce(function (t, s) { return t + Math.max(0, s.sh.getLastRow() - 1); }, 0); }, getLastColumn: function () { return lc; }, getMaxRows: function () { return total; }, getName: function () { return main.getName(); }, getRange: range, _virt: segs.length };
}
/** gói đã gộp trước đó được gộp lại ⇒ xoá dòng cũ của gói ở các phần lưu */
function wtmDropParts_(k, head, bare) { let n = 0; wtmPartSheets_(k).forEach(function (p) { n += wtmDrop_({ sh: p.sh, head: head }, bare); }); return n; }

/** ⚠️ deleteRows trên dòng đang bị BỘ LỌC của người dùng ẩn KHÔNG xoá gì, KHÔNG báo lỗi (23/12/2026: lần cắt đầu chỉ mất 174 / 183.025 dòng) ⇒ gỡ bộ lọc trước, trả hàm đặt lại */
function wtmUnfilter_(sh) {
  const f = sh.getFilter ? sh.getFilter() : null; if (!f) return function () {};
  const rg = f.getRange(), c0 = rg.getColumn(), nc = rg.getNumColumns(), crit = {};
  for (let c = c0; c < c0 + nc; c++) { try { const k = f.getColumnFilterCriteria(c); if (k) crit[c] = k.copy().build(); } catch (e) {} }
  f.remove(); SpreadsheetApp.flush();
  return function () { try { const nf = sh.getRange(1, c0, Math.max(2, sh.getLastRow()), nc).createFilter(); Object.keys(crit).forEach(function (c) { try { nf.setColumnFilterCriteria(+c, crit[c]); } catch (e) {} }); } catch (e) { Logger.log('đặt lại bộ lọc: ' + e.message); } };
}
/** xoá n dòng từ hàng r, đọc lại để chắc đã mất đúng n dòng */
function wtmDelRows_(sh, r, n) {
  const a = sh.getMaxRows(); sh.deleteRows(r, n); SpreadsheetApp.flush();
  if (sh.getMaxRows() !== a - n) throw new Error('Xoá dòng không đủ: cần ' + n + ', mất ' + (a - sh.getMaxRows()));
}
/** sửa lần cắt dở: file chính còn dòng đã có ở phần lưu cuối ⇒ xoá đúng đoạn đầu trùng (đối chiếu Khoá: đoạn đầu phải là dãy con của phần lưu, sau đoạn đó không còn khoá trùng) */
function wtmSplitFix_(k, run) {
  const sc = CacheService.getScriptCache(); if (run) { if (sc.get('wtm:run')) return { ok: true, skip: 'đang gộp' }; sc.put('wtm:run', '1', 350); }
  try { return wtmSplitFixDo_(k, run); } finally { if (run) sc.remove('wtm:run'); }
}
function wtmSplitFixDo_(k, run) {
  const B = wtmBook_(k), ps = wtmPartSheets_(k); if (!ps.length) return { ok: false, error: 'chưa có phần lưu' };
  const A = ps[ps.length - 1].sh, KA = wtmKeyCol_(A, B.head, 2, A.getLastRow() - 1), n = B.sh.getLastRow() - 1, KM = wtmKeyCol_(B.sh, B.head, 2, n), set = {};
  KA.forEach(function (x) { set[x] = 1; });
  let L = 0; while (L < n && set[KM[L]]) L++;
  let j = 0, i = 0; for (; i < L; i++) { while (j < KA.length && KA[j] !== KM[i]) j++; if (j >= KA.length) break; j++; }
  let after = 0; for (let q = L; q < n; q++) if (set[KM[q]]) after++;
  // gói nằm ở ≥ 2 đoạn rời nhau (sau đoạn trùng) = từng bị nhân đôi khi gộp lại
  const seg = {}; [KA, KM.slice(L)].forEach(function (a) { for (let q = 0; q < a.length; q++) if (a[q] && (!q || a[q] !== a[q - 1])) seg[a[q]] = (seg[a[q]] || 0) + 1; });
  const multi = Object.keys(seg).filter(function (x) { return seg[x] > 1; });
  const out = { multi: multi.length, multiEx: multi.slice(0, 12), pkgs: Object.keys(seg).length, ok: i === L, part: KA.length, main: n, dup: L, subseq: i === L, after: after };
  if (!run || i !== L || !L) return out;
  const back = wtmUnfilter_(B.sh); try { let left = L; while (left > 0) { const d = Math.min(left, WTPT.CHUNK); wtmDelRows_(B.sh, 2, d); left -= d; } } finally { back(); }
  PropertiesService.getScriptProperties().setProperty('WTQ_DIRTY', '1');
  out.mainAfter = B.sh.getLastRow() - 1; out.all = out.mainAfter + KA.length; out.cells = wtmCells_(B.book); return out;
}

/** gói bị nhân đôi khi gộp lại (dòng cũ bị bộ lọc ẩn nên không xoá được): so số dòng thật với sheet Nguồn đã gộp; nhiều đoạn rời mà đoạn CUỐI đủ số dòng ⇒ xoá các đoạn trước */
function wtmDupFix_(k, run) {
  const sc = CacheService.getScriptCache(); if (run) { if (sc.get('wtm:run')) return { ok: true, skip: 'đang gộp' }; sc.put('wtm:run', '1', 350); }
  try {
    const B = wtmBook_(k), SH = wtmPartSheets_(k).map(function (x) { return x.sh; }).concat([B.sh]), exp = {}, blk = {}; let rows = 0;
    wtRows_(B.src, 8).forEach(function (r) { const b = wtS_(r[0]); if (b && b.indexOf('dup:') !== 0) exp[b] = +r[5] || 0; });
    SH.forEach(function (sh, si) { const a = wtmKeyCol_(sh, B.head, 2, sh.getLastRow() - 1); rows += a.length;
      for (let q = 0; q < a.length;) { let e = q; while (e + 1 < a.length && a[e + 1] === a[q]) e++; if (a[q]) (blk[a[q]] = blk[a[q]] || []).push([si, q + 2, e - q + 1]); q = e + 1; } });
    const out = { ok: true, k: k, rows: rows, pkgs: Object.keys(blk).length, wrong: 0, fixPkgs: 0, fixRows: 0, other: [] }, del = [];
    Object.keys(blk).forEach(function (b) {
      const L = blk[b], t = L.reduce(function (x, y) { return x + y[2]; }, 0); if (!(b in exp) || t === exp[b]) return;
      out.wrong++;
      if (L.length > 1 && L[L.length - 1][2] === exp[b]) { out.fixPkgs++; L.slice(0, -1).forEach(function (x) { del.push(x); out.fixRows += x[2]; }); }
      else if (out.other.length < 15) out.other.push(b + ':' + t + '/' + exp[b] + ' (' + L.length + ' đoạn)');
    });
    if (!run || !del.length) return out;
    SH.forEach(function (sh, si) { const D = del.filter(function (x) { return x[0] === si; }).sort(function (x, y) { return y[1] - x[1]; }); if (!D.length) return;
      const back = wtmUnfilter_(sh); try { D.forEach(function (x) { wtmDelRows_(sh, x[1], x[2]); }); } finally { back(); } });
    PropertiesService.getScriptProperties().setProperty('WTQ_DIRTY', '1');
    out.rowsAfter = SH.reduce(function (t, sh) { return t + sh.getLastRow() - 1; }, 0); return out;
  } finally { if (run) sc.remove('wtm:run'); }
}

function wtmCells_(book) { return book.getSheets().reduce(function (t, s) { return t + s.getMaxRows() * s.getMaxColumns(); }, 0); }
function wtmKeyCol_(sh, head, r, n) { return n > 0 ? sh.getRange(r, head.length, n, 1).getValues().map(function (x) { return wtS_(x[0]); }) : []; }
function wtmHash_(a) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, a.join('\n'), Utilities.Charset.UTF_8)); }

/** 1 bước tách; trả trạng thái. st = {k, step: wait | copy | trim | cut, m: số dòng chuyển, n0: số dòng lúc đầu, id}
 *  23/12/2026 (lần tách thật đầu tiên bị huỷ vì 1 lượt gộp ghi thêm dòng giữa chừng): đặt WT_MG_SPLIT TRƯỚC (chặn lượt gộp mới) ⇒ chờ lượt gộp đang chạy xong (bước wait)
 *  ⇒ mới đếm dòng, nhân bản. Mỗi lúc chỉ 1 lượt tách (khoá wtm:split) — lịch 15 phút và lệnh chạy tay không chồng nhau. */
function wtmSplitStep_(k, opt) {
  opt = opt || {};
  if (!opt.run) return wtmSplitDo_(k, opt);
  const sc = CacheService.getScriptCache(), lk = LockService.getScriptLock();
  if (!lk.tryLock(20000)) return { ok: true, skip: 'máy chủ bận' };
  let own = false; try { own = !sc.get('wtm:split'); if (own) sc.put('wtm:split', '1', 400); } finally { lk.releaseLock(); }
  if (!own) return { ok: true, skip: 'đang có lượt tách khác' };
  try { return wtmSplitDo_(k, opt); } finally { sc.remove('wtm:split'); }
}
function wtmSplitDo_(k, opt) {
  const P = PropertiesService.getScriptProperties(), sc = CacheService.getScriptCache(), t0 = Date.now();
  let st = wtJson_(P.getProperty('WT_MG_SPLIT'), null);
  if (st) k = st.k;
  if (opt.run && opt.force && !st) { st = { k: k, step: 'wait', at: wtNow_(), ts: Date.now() }; P.setProperty('WT_MG_SPLIT', JSON.stringify(st)); }
  const B = wtmBook_(k), n = B.sh.getLastRow() - 1, cells = wtmCells_(B.book);
  const info = { ok: true, k: k, cells: cells, rows: n, parts: wtmPartList_(k).length, at: WTPT.AT, step: st ? st.step : '' };
  if (!opt.run) return info;
  if (!st) {
    if (cells < WTPT.AT) return Object.assign(info, { skip: 'chưa tới ngưỡng' });
    st = { k: k, step: 'wait', at: wtNow_(), ts: Date.now() }; P.setProperty('WT_MG_SPLIT', JSON.stringify(st)); info.step = 'wait';
  }
  if (st.step === 'wait') {
    // lượt gộp bắt đầu trước khi đặt cờ dừng ở ≤ 6 phút (giới hạn Google) ⇒ chờ cờ wtm:run hết VÀ đủ 6,5 phút
    if (sc.get('wtm:run') || Date.now() - st.ts < 390000) return Object.assign(info, { wait: Math.max(0, Math.round((390000 - (Date.now() - st.ts)) / 1000)) });
    let m = Math.floor(n * WTPT.FRAC); const K = wtmKeyCol_(B.sh, B.head, m + 1, 3000);   // khoá các dòng m+1… (dòng dữ liệu thứ m nằm ở hàng m+1)
    let j = 1; while (j < K.length && K[j] === K[0]) j++;                                      // cắt ở ranh giới gói
    m = m + j - 1;
    if (m < 1000 || m >= n) { P.deleteProperty('WT_MG_SPLIT'); return Object.assign(info, { skip: 'quá ít dòng' }); }
    st = { k: k, step: 'copy', m: m, n0: n, at: wtNow_() }; P.setProperty('WT_MG_SPLIT', JSON.stringify(st));
  }
  const save = function () { P.setProperty('WT_MG_SPLIT', JSON.stringify(st)); info.step = st.step; };
  if (st.step === 'copy') {
    const root = DriveApp.getFolderById(P.getProperty('WT_DL_ROOT') || WTD.ROOT);
    const name = WTM.KIND[k].name + ' · phần lưu ' + (wtmPartList_(k).length + 1);
    if (!st.id) { const f = DriveApp.getFileById(B.book.getId()).makeCopy(name, root); st.id = f.getId(); st.name = name; }
    st.step = 'trim'; save(); if (Date.now() - t0 > 150000) return Object.assign(info, { ms: Date.now() - t0 });
  }
  if (st.step === 'trim') {
    const C = SpreadsheetApp.openById(st.id), cs = C.getSheetByName(WTM.KIND[k].sheet);
    C.getSheets().forEach(function (s) { if (s.getSheetId() !== cs.getSheetId()) C.deleteSheet(s); });
    if (cs.getFilter && cs.getFilter()) cs.getFilter().remove();
    while (cs.getMaxRows() > st.m + 1 && Date.now() - t0 < 270000) { const extra = cs.getMaxRows() - st.m - 1, d = Math.min(extra, WTPT.CHUNK); wtmDelRows_(cs, cs.getMaxRows() - d + 1, d); }
    if (cs.getMaxRows() > st.m + 1) return Object.assign(info, { ms: Date.now() - t0 });
    // đối chiếu Khoá từng dòng: bản lưu = đúng m dòng đầu của file chính
    const a = wtmHash_(wtmKeyCol_(cs, B.head, 2, st.m)), b = wtmHash_(wtmKeyCol_(B.sh, B.head, 2, st.m));
    if (a !== b || B.sh.getLastRow() - 1 !== st.n0) { try { DriveApp.getFileById(st.id).setTrashed(true); } catch (e) {} P.deleteProperty('WT_MG_SPLIT'); return Object.assign(info, { ok: false, rowsNow: B.sh.getLastRow() - 1, n0: st.n0, sameKeys: a === b, error: 'Bản lưu không khớp file chính ⇒ huỷ lần tách, dữ liệu giữ nguyên.' }); }
    st.step = 'cut'; save(); if (Date.now() - t0 > 150000) return Object.assign(info, { ms: Date.now() - t0 });
  }
  if (st.step === 'cut') {
    let left = st.m - (st.n0 - (B.sh.getLastRow() - 1));   // mọi lượt gộp đang bị chặn ⇒ số dòng chỉ giảm do chính bước này
    const back = wtmUnfilter_(B.sh);
    try { while (left > 0 && Date.now() - t0 < 240000) { const d = Math.min(left, WTPT.CHUNK); wtmDelRows_(B.sh, 2, d); left -= d; } } finally { back(); }
    if (left > 0) return Object.assign(info, { left: left, ms: Date.now() - t0 });
    const before = wtmPartSheets_(k).reduce(function (t, x) { return t + Math.max(0, x.sh.getLastRow() - 1); }, 0), L = wtmPartList_(k); L.push({ id: st.id, name: st.name, at: wtNow_(), n: st.m });
    P.setProperty(WTM.KIND[k].prop + '_PARTS', JSON.stringify(L)); P.deleteProperty('WT_MG_SPLIT'); WTPT_C = {};
    P.setProperty('WTQ_DIRTY', '1');
    const v = wtmVirt_(k, B.sh);
    return Object.assign(info, { step: 'xong', parts: L.length, rowsMain: B.sh.getLastRow() - 1, rowsAll: v.getLastRow() - 1, same: v.getLastRow() - 1 === st.n0 + before, cells: wtmCells_(B.book), ms: Date.now() - t0 });
  }
  return Object.assign(info, { ms: Date.now() - t0 });
}
/** đầu wtmTick: đang tách dở ⇒ làm tiếp; quá ngưỡng ⇒ bắt đầu (đêm, hoặc ngay khi quá NOW). true = lượt này dành cho việc tách */
function wtmSplitTick_() {
  const P = PropertiesService.getScriptProperties(), h = +Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'H');
  if (P.getProperty('WT_MG_SPLIT')) { const r = wtmSplitStep_('', { run: 1 }); P.setProperty('WT_MG_SPLIT_LAST', JSON.stringify(r)); return true; }
  const day = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') + (h < 4 ? 'a' : 'b');
  if (P.getProperty('WT_MG_CELLS_AT') === day) return false;
  P.setProperty('WT_MG_CELLS_AT', day);
  for (const k of ['hh', 'nt']) { const i = wtmSplitStep_(k, {}); if (i.cells > WTPT.NOW || (i.cells > WTPT.AT && h < 4)) { const r = wtmSplitStep_(k, { run: 1 }); P.setProperty('WT_MG_SPLIT_LAST', JSON.stringify(r)); return true; } }
  return false;
}
