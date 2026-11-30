/* ════════════════════════════════════════════════════════════════════
   MMH_WatchDentMap.gs v1.0 (30/11/2026, người dùng: "Giang vào Tender Map chỉ thấy nhóm Surgical — cần xem cả dữ liệu nhóm Nha khoa")
   action wDentMap (phiên email) ⇒ Kết quả thầu NHA KHOA cho Tender Map (nhóm Nha khoa), cùng dạng cols + rows của kqttMap:
     nguồn = tab "SP liên quan · Nha khoa" của file tổng "Kết quả trúng thầu - Tổng hợp danh mục hàng hóa" (MMH_WatchSuspect.gs),
     CHỈ dòng khớp quy tắc nhóm sản phẩm MMH (cột "Cùng nhóm SP MMH") hoặc hàng MANI; dòng người dùng đánh giá "Không liên quan" ⇒ bỏ.
     Ngày = ngày tin Kết quả LCNT (sheet ẩn THEO DÕI · GÓI THEO CĐT, loại kqdt), không có ⇒ ngày tin TBMT ⇒ lúc gộp.
   Đệm 6 giờ (CacheService, chia mảnh), khoá = số dòng tab + WT_PKG_SIG + WTQ_LAST ⇒ có dòng mới là đọc lại.
   ════════════════════════════════════════════════════════════════════ */
const WTDM = { VER: '1.0', TTL: 21600, MAX: 30000,
  COLS: ['tbmt', 'buyer', 'prov', 'reg', 'pcode', 'pname', 'mfr', 'brand', 'country', 'unit', 'qty', 'price', 'ktype', 'win', 'lot', 'dec', 'month', 'mani', 'pkg'] };

function wtdmDates_() {
  const sh = wtBook_().getSheetByName(WTD_PKG_SHEET), m = {};
  if (!sh || sh.getLastRow() < 2) return m;
  const V = sh.getRange(2, 2, sh.getLastRow() - 1, 4).getValues();   // Loại · Số · Tên gói · Ngày
  const dOf = function (v) { if (v instanceof Date) return wtrDay_(v); const s = wtS_(v); let x = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (x) return x[0];
    x = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return x ? x[3] + '-' + ('0' + x[2]).slice(-2) + '-' + ('0' + x[1]).slice(-2) : ''; };
  V.forEach(function (r) {
    const t = wtS_(r[0]), no = wtmBare_(r[1]), d = dOf(r[3]); if (!no || !d) return;
    const pri = t === 'kqdt' ? 2 : t === 'tbmt' ? 1 : 0, cur = m[no];
    if (!cur || pri > cur.p || (pri === cur.p && d > cur.d)) m[no] = { d: d, p: pri };
  });
  return m;
}
function wtdmData_() {
  const book = wtmBook_('hh').book, sh = book.getSheetByName(WTQ.TABS.dent), W = WTQ.HEAD.length;
  if (!sh || sh.getLastRow() < 2) return { ok: true, v: WTDM.VER, cols: WTDM.COLS, rows: [], note: 'Chưa có tab ' + WTQ.TABS.dent };
  const P = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache();
  const ck = 'wdm:' + WTDM.VER + ':' + sh.getLastRow() + ':' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,
    (P.getProperty('WT_PKG_SIG') || '') + '|' + (P.getProperty('WTQ_LAST') || ''))).slice(0, 16);
  const hit = wtBigGet_(c, ck); if (hit) return JSON.parse(hit);
  const n = Math.min(sh.getLastRow() - 1, WTDM.MAX), V = sh.getRange(2, 1, n, W).getValues(), D = wtdmDates_(), rows = [];
  const num = function (v) { const x = typeof v === 'number' ? v : Number(String(v).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')); return isFinite(x) ? x : 0; };
  V.forEach(function (r) {
    const grp = wtS_(r[22]), mani = wtS_(r[24]) === 'Có';
    if (!grp && !mani) return;
    if (/^Không liên quan/i.test(wtS_(r[26]))) return;
    const no = wtmBare_(r[4]), d = (D[no] || {}).d || (r[25] instanceof Date ? wtrDay_(r[25]) : wtS_(r[25]).slice(0, 10));
    const code = (grp.split(' · ')[0] || '').trim() || (mani ? 'MANI' : '');
    rows.push([wtS_(r[4]), wtS_(r[2]), wtS_(r[1]), wtS_(r[0]), wtS_(r[10]).slice(0, 80) || wtS_(r[9]).slice(0, 80), wtS_(r[9]).slice(0, 200), wtS_(r[12]).slice(0, 80),
      wtS_(r[11]).slice(0, 80), wtS_(r[13]).slice(0, 40), wtS_(r[14]).slice(0, 20), num(r[15]), num(r[16]), code, wtS_(r[8]).slice(0, 160),
      [wtS_(r[6]), wtS_(r[7])].filter(String).join(' · ').slice(0, 160), d, d ? +d.slice(0, 4) * 100 + +d.slice(5, 7) : 0, mani ? 1 : 0, wtS_(r[3]).slice(0, 200)]);
  });
  const out = { ok: true, v: WTDM.VER, cols: WTDM.COLS, rows: rows, at: wtNow_(), groups: WTQ_GROUPS.filter(function (g) { return g[1] === 'Nha khoa'; }).map(function (g) { return [g[0], g[2]]; }) };
  wtBigPut_(c, ck, JSON.stringify(out), WTDM.TTL);
  return out;
}
function wtdmMap_(me, p) {
  try { return wtdmData_(); } catch (e) { return { ok: false, error: 'Không đọc được kết quả thầu nha khoa (' + (e && e.message || e) + ')' }; }
}
