/* ════════════════════════════════════════════════════════════════════
   MMH_WatchInc.gs v1.0 (15/12/2026, rà soát Tender Result — người dùng duyệt "lượt dựng chỉ đọc phần mới")
   ĐỌC 2 FILE TỔNG (hàng hóa trúng thầu · nhà thầu tham dự) THEO GÓI cho tools/kqtt/fetch.mjs — CHỈ ĐỌC.
   Trước: mỗi lượt kqtt-push đọc lại cả 262 nghìn dòng hàng hóa + 179 nghìn dòng nhà thầu (~25 lần gọi, ~60 MB, ~4 phút).
   File tổng ghi theo gói (MMH_WatchMerge.gs): mỗi số TBMT 1 khối dòng liền nhau, cột ẩn "Khoá" = số TBMT, sheet ẩn "Nguồn đã gộp" ghi lần gộp từng gói.
   botSheetPkg {key, file: hh|nt, op}:
     op=sig  ⇒ { sig: [[khoá, "lần sửa|số dòng|gộp lúc"]…], nKey: số dòng có Khoá, last }   (đọc sheet "Nguồn đã gộp" + 1 cột Khoá)
     op=rows {nos: [khoá…] ≤ WTIN.MAXP, cols} ⇒ { by: {khoá: [[cột đã chọn]…]}, cnt: {khoá: số dòng có Khoá đó}, head }
       — gom khối dòng gần nhau đọc 1 lần; kiểm lại Khoá từng dòng (file đang được gộp ⇒ dòng dời ⇒ trả `moved`, máy đọc lại đủ).
   Dòng trống mọi cột đã chọn bị bỏ như botSheetRead (cnt vẫn đếm) ⇒ máy đối chiếu Σcnt với nKey.
   ════════════════════════════════════════════════════════════════════ */
const WTIN = { MAXP: 600, MAXR: 30000, GAP: 300 };

function wtiOpen_(file) {
  const K = WTM.KIND[wtS_(file) === 'nt' ? 'nt' : wtS_(file) === 'mo' ? 'mo' : 'hh'];   // mo (21/12/2026) = bảng nhà thầu của biên bản mở thầu
  const id = PropertiesService.getScriptProperties().getProperty(K.prop);
  if (!id) return null;
  const ss = SpreadsheetApp.openById(id), sh0 = ss.getSheetByName(K.sheet);
  if (!sh0) return null;
  const sh = wtmVirt_(wtS_(file) === 'nt' ? 'nt' : wtS_(file) === 'mo' ? 'mo' : 'hh', sh0);   // 23/12/2026: ghép các phần lưu
  const lc = sh.getLastColumn(), last = sh.getLastRow(), head = sh.getRange(1, 1, 1, lc).getValues()[0].map(wtS_);
  const kc = head.lastIndexOf('Khoá') + 1;
  return { K: K, ss: ss, sh: sh, lc: lc, last: last, head: head, kc: kc };
}
/** Khoá của mọi dòng dữ liệu (dòng 2 → cuối) */
function wtiKeys_(O) { return O.last < 2 || !O.kc ? [] : O.sh.getRange(2, O.kc, O.last - 1, 1).getValues().map(function (r) { return wtS_(r[0]); }); }

function wtiSheetPkg_(p) {
  const O = wtiOpen_(p.file);
  if (!O) return { ok: false, error: 'Chưa có file tổng.' };
  if (!O.kc) return { ok: false, error: 'File tổng không có cột Khoá.' };
  const op = wtS_(p.op) || 'sig';
  if (op === 'sig') {
    const src = O.ss.getSheetByName('Nguồn đã gộp'), sig = [];
    if (src && src.getLastRow() > 1) src.getRange(2, 1, src.getLastRow() - 1, 7).getValues().forEach(function (r) {
      const k = wtS_(r[0]); if (!k) return;
      const at = r[6] instanceof Date ? Utilities.formatDate(r[6], 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss') : wtS_(r[6]);
      sig.push([k, wtS_(r[4]) + '|' + wtS_(r[5]) + '|' + at]);
    });
    const keys = wtiKeys_(O); let nKey = 0; keys.forEach(function (k) { if (k) nKey++; });
    return { ok: true, op: 'sig', last: O.last, nKey: nKey, sig: sig };
  }
  if (op !== 'rows') return { ok: false, error: 'op không hợp lệ.' };
  const want = (typeof p.nos === 'string' ? wtJson_(p.nos, []) : (p.nos || [])).map(wtS_).filter(String).slice(0, WTIN.MAXP);
  const cols = typeof p.cols === 'string' ? (wtS_(p.cols).charAt(0) === '[' ? wtJson_(p.cols, []) : wtbList_(p.cols)) : (p.cols || []);
  const ix = cols.length ? cols.map(function (c) { return O.head.indexOf(c); }) : O.head.map(function (_, i) { return i; });
  const W = {}; want.forEach(function (k) { W[k] = 1; });
  const keys = wtiKeys_(O), at = [], cnt = {}, by = {};
  want.forEach(function (k) { cnt[k] = 0; by[k] = []; });
  keys.forEach(function (k, i) { if (W[k]) { at.push(i + 2); cnt[k]++; } });
  // gom dòng cần đọc thành khối (khoảng trống < WTIN.GAP dòng ⇒ đọc chung 1 lần)
  const blocks = []; at.forEach(function (r) { const b = blocks[blocks.length - 1]; if (b && r - b[1] <= WTIN.GAP) b[1] = r; else blocks.push([r, r]); });
  let readN = 0, moved = 0;
  for (let bi = 0; bi < blocks.length; bi++) {
    const r0 = blocks[bi][0], n = blocks[bi][1] - r0 + 1;
    if (readN + n > WTIN.MAXR) return { ok: false, code: 'BIG', error: 'Quá nhiều dòng trong 1 lần đọc — gửi ít gói hơn.' };
    readN += n;
    O.sh.getRange(r0, 1, n, O.lc).getValues().forEach(function (r) {
      const k = wtS_(r[O.kc - 1]); if (!W[k]) return;
      const v = ix.map(function (j) { const x = j >= 0 ? r[j] : ''; return x instanceof Date ? Utilities.formatDate(x, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : x; });
      if (!v.some(function (x) { return x !== '' && x !== null; })) return;
      by[k].push(v);
    });
  }
  // kiểm lại: số dòng đọc được theo Khoá phải khớp lần đếm (file đang gộp ⇒ dời dòng)
  const keys2 = wtiKeys_(O); if (keys2.length !== keys.length) moved = 1;
  return { ok: true, op: 'rows', head: ix.map(function (j) { return j >= 0 ? O.head[j] : ''; }), by: by, cnt: cnt, read: readN, blocks: blocks.length, moved: moved };
}
