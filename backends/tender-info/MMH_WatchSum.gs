/* ════════════════════════════════════════════════════════════════════
   MMH_WatchSum.gs v1.1 (05/12/2026, người dùng: "xem tổng quan toàn bộ gói thầu theo giai đoạn — bao nhiêu gói đang ở kế hoạch, ra hồ sơ, mở thầu, đã có kết quả;
   luôn có phần số: doanh số chắc chắn · đang tham dự · kỳ vọng Sales · thị trường còn lại — Tender Map và mọi email tổng hợp")
   ① DOANH SỐ 4 TẦNG + THỊ TRƯỜNG CÒN LẠI: bộ dựng kho thị trường (tools/market/build.mjs ▸ mục 9, 6 lượt / ngày) tính rồi gửi botMarket op=revput ⇒ lưu Script Property
      WTS_REV_<i> (chia mảnh ≤ 8.000 ký tự). USD tỷ giá 26.000. lines.surg / lines.dent: tot · pics · week (Sales cập nhật kỳ vọng 7 ngày) · weekPics · gname · unit.
   ② GÓI THẦU THEO GIAI ĐOẠN (từ 01/09 đầu FY — WTBK_FROM), CHỈ gói ĐÃ ĐỌC được dữ liệu có sản phẩm MMH:
      kh = kế hoạch LCNT có dòng danh mục nhóm SP MMH đọc được trong QĐ (Claude xác nhận) · tb = đang mời thầu, HSMT đọc được có hàng MANI (Thông tin thầu MANI ④)
      · mo = đã đóng / mở thầu, chờ kết quả (② NPP của MMH dự Pending + ④ đã quá giờ đóng thầu) · kq = có kết quả (① MANI / NPP trúng · ② NPP trượt · ③ hãng khác trúng).
      Mỗi giai đoạn: số gói, theo PIC, danh sách ≤ 80 gói [số, chủ đầu tư, tỉnh, PIC, ngày, ghi chú].
   Lệnh: wSum {tk, line: surg|dent} (phiên email) · botSum {key, line} (khoá bot — email GitHub) ⇒ { rev, stages }. Đệm giai đoạn 15 phút (fresh=1 bỏ đệm).
   ════════════════════════════════════════════════════════════════════ */
const WTSM = { VER: '1.2', PK: 'WTS_REV_', CHUNK: 8000, TTL: 900, MAXL: 80 };

function wtsRevPut_(p) {
  const data = typeof p.data === 'string' ? p.data : JSON.stringify(p.data || {});
  if (data.length < 20) return { ok: false, error: 'Thiếu dữ liệu.' };
  const P = PropertiesService.getScriptProperties(), n0 = +P.getProperty(WTSM.PK + 'N') || 0, parts = [];
  for (let i = 0; i < data.length; i += WTSM.CHUNK) parts.push(data.slice(i, i + WTSM.CHUNK));
  const o = {}; parts.forEach(function (s, i) { o[WTSM.PK + i] = s; }); o[WTSM.PK + 'N'] = String(parts.length);
  P.setProperties(o);
  for (let i = parts.length; i < n0; i++) P.deleteProperty(WTSM.PK + i);
  try { CacheService.getScriptCache().remove('wts_rev'); } catch (e) {}
  return { ok: true, n: parts.length, len: data.length };
}
function wtsRevGet_() {
  const c = CacheService.getScriptCache(); try { const s = c.get('wts_rev'); if (s) return JSON.parse(s); } catch (e) {}
  const P = PropertiesService.getScriptProperties(), n = +P.getProperty(WTSM.PK + 'N') || 0; if (!n) return null;
  let s = ''; for (let i = 0; i < n; i++) s += P.getProperty(WTSM.PK + i) || '';
  try { const o = JSON.parse(s); try { if (s.length < 95000) c.put('wts_rev', s, 600); } catch (e) {} return o; } catch (e) { return null; }
}

/** gói thầu theo giai đoạn (chỉ gói đọc được dữ liệu có SP MMH) */
function wtsStages_(line, fresh) {
  line = line === 'dent' ? 'dent' : 'surg';
  const c = CacheService.getScriptCache(), ck = 'wts_st_' + WTSM.VER + '_' + line;
  if (!fresh) { try { const s = wtBigGet_(c, ck); if (s) return JSON.parse(s); } catch (e) {} }
  const specs = WTMT.SPEC[line], from = wtbkFrom_(), today = wtbkToday_();
  const B = wtmtBase_(!!fresh), D = wtpiDocIx_();
  const ok = function (sp) { return specs.indexOf(sp) >= 0; };
  const K = {}, MO = {}, TB = {}, KH = {};
  const put = function (M, b, o) { if (!b) return; const x = M[b] || (M[b] = { b: b, inv: '', prov: '', pic: '', date: '', note: '', usd: 0, grp: {} });
    ['inv', 'prov', 'pic', 'date'].forEach(function (k) { if (!x[k] && o[k]) x[k] = o[k]; }); if (o.note && x.note.indexOf(o.note) < 0) x.note = (x.note ? x.note + ' · ' : '') + o.note;
    x.usd += o.usd || 0; if (o.grp) x.grp[o.grp] = 1; if (o.st && (!x.st || o.rank > x.rank)) { x.st = o.st; x.rank = o.rank; } return x; };
  /* kết quả */
  (B.W || []).forEach(function (r) { if (!ok(r[12]) || !r[5] || r[5] < from) return;
    put(K, r[0], { inv: r[8], prov: r[9], pic: r[1], date: r[5], usd: r[4], grp: r[2], st: 'win', rank: 3, note: r[11] ? r[11] + ' trúng' : 'MANI trúng' }); });
  (B.N || []).forEach(function (r) { if (!ok(r[14])) return;
    if (r[4] === 'W' && r[6] >= from) put(K, r[0], { inv: r[7], prov: r[8], pic: r[1], date: r[6], grp: r[12], st: 'win', rank: 3, note: r[2] + ' trúng' });
    else if (r[4] === 'F' && r[6] >= from) put(K, r[0], { inv: r[7], prov: r[8], pic: r[1], date: r[6], grp: r[12], st: 'lose', rank: 2, note: r[2] + ' trượt' + (r[9] ? ' · trúng: ' + String(r[9]).slice(0, 40) : '') });
    else if (r[4] === 'P') put(MO, r[0], { inv: r[7], prov: r[8], pic: r[1], date: r[13], usd: r[5], grp: r[12], note: r[2] + ' đang dự' }); });
  (B.O || []).forEach(function (r) { if (!ok(r[7]) || !r[4] || r[4] < from) return;
    put(K, r[0], { pic: r[1], date: r[4], grp: r[2], st: 'oth', rank: 1, note: 'Hãng khác trúng' + (r[5] ? ': ' + String(r[5]).slice(0, 30) : '') }); });
  Object.keys(K).forEach(function (b) { delete MO[b]; });
  /* đang mời thầu (HSMT đọc được) / đã đóng thầu chờ kết quả */
  (B.P || []).forEach(function (r) { if (!ok(r[9]) || K[r[0]]) return;
    if (!(r[8] || D[r[0]])) return;   // chỉ gói HSMT đã đọc (Claude xác nhận)
    const close = String(r[4] || '').slice(0, 10);
    if (close && close < today) put(MO, r[0], { inv: r[5], prov: r[6], pic: r[1], date: close, grp: r[2], note: r[7] ? r[7] + ' đã dự' : 'Đã đóng thầu · NPP của MMH không dự' });
    else if (!MO[r[0]]) put(TB, r[0], { inv: r[5], prov: r[6], pic: r[1], date: close, grp: r[2], note: r[7] ? r[7] + ' đã dự' : '' }); });
  /* kế hoạch LCNT có danh mục nhóm SP MMH đọc được */
  let Pk = null; try { Pk = wtbkPkgs_(); } catch (e) { Pk = {}; }
  Object.keys(D).forEach(function (b) {
    if (!/^PL/i.test(b) || K[b] || MO[b] || TB[b]) return;
    const L = (D[b].L || []).filter(function (l) { return l.sp === line; }); if (!L.length) return;   // 25/12/2026: l.sp = 'dent' | 'surg' (wtqTabOf_), trước so với tên chuyên khoa ⇒ luôn 0 gói
    const g = Pk[b] || {}, h = (g.hs || [])[0] || {}, date = wtbkIso_(h.date) || '';
    if (date && date < from) return;
    put(KH, b, { inv: g.inv || '', prov: g.prov || '', pic: wtbkPic_(line === 'dent' ? 'Nha khoa' : /đính da|ghim|ngoại khoa|kim khâu/i.test(L[0].g) ? 'Ngoại khoa' : 'Nhãn khoa', g.prov || '', g.inv || '', L[0].g), date: date, grp: L[0].g, note: L.slice(0, 2).map(function (l) { return l.it || l.g; }).join('; ').slice(0, 120) });
  });
  const pack = function (M) {
    const L = Object.keys(M).map(function (b) { return M[b]; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    const by = {}; L.forEach(function (x) { by[x.pic || '—'] = (by[x.pic || '—'] || 0) + 1; });
    return { n: L.length, by: by, usd: Math.round(L.reduce(function (a, x) { return a + (x.usd || 0); }, 0)),
      list: L.slice(0, WTSM.MAXL).map(function (x) { return [x.b, String(x.inv).slice(0, 90), x.prov, x.pic, x.date, String(x.note).slice(0, 140), Object.keys(x.grp).join(', ').slice(0, 80), x.st || '', Math.round(x.usd || 0)]; }) };
  };
  const kq = pack(K);
  kq.win = Object.keys(K).filter(function (b) { return K[b].st === 'win'; }).length;
  kq.lose = Object.keys(K).filter(function (b) { return K[b].st === 'lose'; }).length;
  kq.oth = Object.keys(K).filter(function (b) { return K[b].st === 'oth'; }).length;
  const out = { line: line, from: from, at: wtNow_(), cols: ['b', 'inv', 'prov', 'pic', 'date', 'note', 'grp', 'st', 'usd'], kh: pack(KH), tb: pack(TB), mo: pack(MO), kq: kq };
  try { wtBigPut_(c, ck, JSON.stringify(out), WTSM.TTL); } catch (e) {}
  return out;
}

/** 22/12/2026 (người dùng: "thông tin tổng hợp hay gói thầu nào cũng phải trích nguồn, có file Google Sheet dữ liệu"): link từng tab nguồn ⇒ email ghi dòng "Nguồn dữ liệu".
 *  Kho thị trường + Follow up by Account do bộ dựng kho gửi kèm (revput ▸ links); Thông tin thầu MANI + 3 file tổng lấy tại đây. Đệm 6 giờ. */
function wtsLinks_(R) {
  const c = CacheService.getScriptCache(); let o = null;
  try { const s = c.get('wts_lnk1'); if (s) o = JSON.parse(s); } catch (e) {}
  if (!o) {
    o = {}; const P = PropertiesService.getScriptProperties();
    const add = function (id, names) { if (!id) return; try { const b = SpreadsheetApp.openById(id), u = b.getUrl().replace(/[?#].*$/, '');
      Object.keys(names).forEach(function (k) { const sh = b.getSheetByName(names[k]); if (sh) o[k] = u + '#gid=' + sh.getSheetId(); }); } catch (e) {} };
    add(P.getProperty(WTBK.PROP), { 'Thông tin thầu MANI · Trúng thầu MANI': WTBK.TABS.win, 'Thông tin thầu MANI · NPP của MMH dự thầu': WTBK.TABS.npp, 'Thông tin thầu MANI · Hãng khác trúng': WTBK.TABS.oth, 'Thông tin thầu MANI · Đang mời thầu': WTBK.TABS.open });
    ['hh', 'nt', 'mo'].forEach(function (k) { const K = WTM.KIND[k]; add(P.getProperty(K.prop), { hh: { 'Danh sách hàng hóa trúng thầu': K.sheet }, nt: { 'Danh sách nhà thầu tham dự': K.sheet }, mo: { 'Biên bản mở thầu': K.sheet } }[k]); });
    add(P.getProperty('WT_SUM'), { 'Tổng hợp gói thầu': WTT.SUM_SHEET, 'Tài liệu thầu đã tải': 'Tài liệu' });
    try { c.put('wts_lnk1', JSON.stringify(o), 21600); } catch (e) {}
  }
  const out = {}; [o, (R && R.links) || {}].forEach(function (x) { Object.keys(x).forEach(function (k) { out[k] = x[k]; }); });
  return out;
}

function wtsAction_(p) {
  const line = wtS_(p.line) === 'dent' ? 'dent' : 'surg', R = wtsRevGet_();
  let stages = null, err = '';
  if (wtS_(p.stages) !== '0') try { stages = wtsStages_(line, wtTrue_(p.fresh)); } catch (e) { err = String(e.message || e).slice(0, 200); }
  let links = {}; try { links = wtsLinks_(R); } catch (e) {}
  return { ok: true, v: WTSM.VER, links: links, line: line, rev: R && R.lines ? R.lines[line] : null, fy: R ? R.fy : '', revAt: R ? R.at : '', rate: R ? R.rate : 26000, stages: stages, stagesErr: err || undefined };
}
