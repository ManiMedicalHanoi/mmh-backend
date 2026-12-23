/* ════════════════════════════════════════════════════════════════════
   MMH_WatchMarket.gs v1.0 (02/12/2026, người dùng yêu cầu) — KHO THỊ TRƯỜNG THẦU theo chuyên khoa
   "Thị trường thầu · Ngoại khoa & Nhãn khoa" (dao · chỉ khâu · ghim da · kìm vi phẫu · móc mở vùng bè; trocar tham khảo), cả nước, mọi hãng.
   Bộ DỰNG chạy trên GitHub (tools/market/build.mjs, workflow "Thị trường thầu — dựng kho", hằng đêm): gom KQTT lịch sử (Tender-Result) + kết quả bot tải
   + file thầu NPP Hùng Vĩ / iCare + KQTT dao (Data xử lý) + Thông tin thầu MANI + Theo dõi thầu, KHOÁ bệnh viện theo MÃ ĐỊNH DANH chủ đầu tư muasamcong
   (vn + mã số thuế, không đổi khi đổi tên) ⇒ tính nhóm khách hàng, hiệu lực còn lại, doanh số ⇒ gọi lệnh dưới đây để GHI file Sheet.
   File riêng (không dùng chung khoá ghi ScriptLock của các luồng tải ⇒ không "Máy chủ đang bận").

   Lệnh (khoá bot, POST JSON):
     botMarket {op:'status'}                                   — link file + tab + lần ghi cuối
     botMarket {op:'pkgs', off, n}                            — GÓI TÌM THẤY dạng gọn cho bộ dựng: [số gói, loại, CĐT, tỉnh, ngày tin, ngày phê duyệt KQ,
                                                                 thời gian thực hiện (chữ như trang muasamcong), đóng thầu, mở thầu, chủ đầu tư (trường trang gói)]
     botMarket {op:'bk', tab: win|npp|oth|open, off, n}       — đọc 1 tab của Thông tin thầu MANI (chỉ đọc)
     botMarket {op:'read', book, tab, off, n}                 — đọc 1 tab của file kho (giữ cột "bạn điền" khi dựng lại)
     botMarket {op:'write', book, tab, head, rows, part, last, note}
                                                               — part 0 = xoá tab + ghi tiêu đề; mỗi phần ≤ 4.000 dòng; last=1 ⇒ định dạng, lọc, cố định dòng
     botMarket {op:'dash'}                                    — v1.2: dựng lại tab Dashboard (giữ lựa chọn bộ lọc), bộ dựng gọi cuối mỗi lượt
     botMarket {op:'plan', since, off, n}                    — v1.1: MỌI gói Báo Đấu Thầu (THEO DÕI · GÓI THEO CĐT: KHLCNT · TBMT · KQ) từ ngày since
     botMarket {op:'notify', items:[{key,pic,kind,title,text,url}], dry}
                                                               — v1.1: báo trước (kế hoạch LCNT / mời thầu ở bệnh viện có nhu cầu) + đổi nhóm khách hàng
                                                                 ⇒ RH_Notify ⇒ email sáng mmh.notify; mỗi khoá 1 lần (Script Property WTMK_NTF, giữ 120 ngày)
   book: 'surg' (mặc định) — Nha khoa sẽ thêm 'dent' cùng khung.
   ════════════════════════════════════════════════════════════════════ */
const WTMK = {
  VER: '1.1',
  BOOKS: { surg: { prop: 'WTMK_SURG', name: 'Thị trường thầu · MMH (tổng hợp tự động)' } },   // 03/12/2026: có cả Nha khoa ⇒ đổi tên (file cũ tự đổi tên ở op=dash)
  MAX_ROWS: 4000,
  C: { navy: '#2C4A5E', line: '#BCD4E6' }
};

function wtmkBook_(k) {
  const B = WTMK.BOOKS[k || 'surg']; if (!B) throw new Error('book không hợp lệ');
  const P = PropertiesService.getScriptProperties();
  let id = P.getProperty(B.prop), book = null;
  if (id) { try { if (!DriveApp.getFileById(id).isTrashed()) book = SpreadsheetApp.openById(id); } catch (e) {} }
  if (!book) {
    const root = DriveApp.getFolderById(P.getProperty('WT_DL_ROOT') || WTD.ROOT), it = root.getFilesByName(B.name);
    if (it.hasNext()) book = SpreadsheetApp.openById(it.next().getId());
    else { book = SpreadsheetApp.create(B.name); DriveApp.getFileById(book.getId()).moveTo(root); }
    P.setProperty(B.prop, book.getId());
  }
  return book;
}
function wtmkTab_(book, name) {
  let sh = book.getSheetByName(name);
  if (!sh) {
    const first = book.getSheets()[0];
    if (first && first.getLastRow() === 0 && /^(Sheet|Trang tính)\s*1$/i.test(first.getName())) { sh = first; sh.setName(name); }
    else sh = book.insertSheet(name);
  }
  return sh;
}
function wtmkCell_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : v;
}

function wtmkAction_(p) {
  const op = wtS_(p.op) || 'status', P = PropertiesService.getScriptProperties();
  if (op === 'status') {
    const out = { ok: true, v: WTMK.VER, books: {} };
    Object.keys(WTMK.BOOKS).forEach(function (k) {
      const id = P.getProperty(WTMK.BOOKS[k].prop);
      if (!id) { out.books[k] = { exists: false }; return; }
      try {
        const b = SpreadsheetApp.openById(id);
        out.books[k] = { exists: true, url: b.getUrl(), tabs: b.getSheets().map(function (s) { return [s.getName(), s.getLastRow(), s.getSheetId()]; }), last: wtJson_(P.getProperty('WTMK_LAST_' + k), null) };
      } catch (e) { out.books[k] = { exists: false, error: String(e.message || e) }; }
    });
    return out;
  }
  if (op === 'pkgs') {
    const H = wtHits_(wtBook_()), off = Math.max(0, +p.off || 0), n = Math.min(6000, Math.max(1, +p.n || 4000));
    const fk = function (I, re) {
      const src = [I.kqFields || {}, I.fields || {}, I.moFields || {}];
      for (let i = 0; i < src.length; i++) { const ks = Object.keys(src[i]); for (let j = 0; j < ks.length; j++) if (re.test(ks[j]) && wtS_(src[i][ks[j]])) return wtS_(src[i][ks[j]]).slice(0, 200); }
      return '';
    };
    const rows = H.slice(off, off + n).map(function (h) {
      const I = h.info || {};
      return [wtS_(h.no), h.type, wtS_(h.investor).slice(0, 200), wtS_(I.prov), wtS_(h.date).slice(0, 10), fk(I, /^Ngày phê duyệt/i),
        fk(I, /^Thời gian thực hiện (hợp đồng|gói thầu)/i) || wtS_(I.dur), wtS_(I.close), wtS_(I.open),
        fk(I, /^(Chủ đầu tư|Tên chủ đầu tư|Bên mời thầu)$/i), wtS_(h.status), wtS_(I.winner).slice(0, 200)];
    });
    return { ok: true, total: H.length, off: off, n: rows.length, next: off + rows.length < H.length ? off + rows.length : 0,
      cols: ['no', 'type', 'inv', 'prov', 'date', 'approve', 'dur', 'close', 'open', 'invField', 'status', 'winner'], rows: rows };
  }
  if (op === 'bk') {
    const t = WTBK.TABS[wtS_(p.tab)]; if (!t) return { ok: false, error: 'tab = win | npp | oth | open' };
    const sh = wtbkBook_().getSheetByName(t); if (!sh) return { ok: true, head: [], rows: [], next: 0 };
    return wtmkPage_(sh, p);
  }
  if (op === 'pkcd') {   // 13/12/2026: mọi gói Báo Đấu Thầu (sheet ẩn THEO DÕI · GÓI THEO CĐT, CHỈ ĐỌC, theo trang) ⇒ tools/kqtt/fetch.mjs dựng dữ liệu Tender Result tự động
    const sh = wtBook_().getSheetByName(WTD_PKG_SHEET); if (!sh) return { ok: true, head: [], rows: [], next: 0 };
    return wtmkPage_(sh, p);
  }
  if (op === 'read') {
    const sh = wtmkBook_(wtS_(p.book) || 'surg').getSheetByName(wtS_(p.tab));
    if (!sh) return { ok: true, head: [], rows: [], next: 0 };
    return wtmkPage_(sh, p);
  }
  if (op === 'write') return wtmkWrite_(p);
  if (op === 'lots') {   // 03/12/2026: cấu trúc phần / lô từng gói (file tổng hàng hóa) ⇒ bộ dựng kho biết gói chào từng mặt hàng hay bundle
    const B = wtmBook_('hh'), H = B.head, S0 = wtmVirt_('hh', B.sh), n = S0.getLastRow() - 1;
    if (n < 1) return { ok: true, pk: {} };
    const ix = function (nm) { return H.indexOf(nm); }, cK = ix('Khoá') >= 0 ? ix('Khoá') : ix('Số TBMT'), cL = ix('Mã phần/lô'), cI = ix('Danh mục hàng hóa'), cB = ix('Mặt hàng dự thầu');
    if (cK < 0 || cL < 0) return { ok: false, error: 'file tổng hàng hóa thiếu cột Khoá / Mã phần/lô' };
    const col = function (c) { return c >= 0 ? S0.getRange(2, c + 1, n, 1).getValues() : null; };
    const K = col(cK), L = col(cL), I = col(cI), Bd = col(cB), M = {};
    for (let i = 0; i < n; i++) {
      const b = wtmBare_(K[i][0]); if (!b) continue;
      if (!wtS_(I ? I[i][0] : '') && !wtS_(Bd ? Bd[i][0] : '')) continue;   // dòng tiêu đề lô (không có hàng)
      const lot = wtS_(L[i][0]) || '-', o = M[b] = M[b] || {};
      o[lot] = (o[lot] || 0) + 1;
    }
    const out = {};   // số gói ⇒ [số phần, số dòng hàng, số hàng nhiều nhất / phần, {phần: số hàng} chỉ phần ≥ 2 hàng]
    Object.keys(M).forEach(function (b) { const o = M[b], ks = Object.keys(o), big = {}; let rows = 0, mx = 0;
      ks.forEach(function (k) { rows += o[k]; mx = Math.max(mx, o[k]); if (o[k] > 1) big[k] = o[k]; }); out[b] = [ks.length, rows, mx, big]; });
    return { ok: true, pk: out, n: Object.keys(out).length };
  }
  if (op === 'revput') return wtsRevPut_(p);   // MMH_WatchSum.gs (05/12/2026): doanh số 4 tầng + thị trường còn lại do bộ dựng kho tính
  if (op === 'autowatch') return wtauRun_(p);   // MMH_WatchAuto.gs (03/12/2026): tự theo dõi bệnh viện có hợp đồng hết hạn ≤ 3 tháng
  if (op === 'durq') return wtduQueue_(p);   // MMH_WatchDur.gs (11/12/2026): tải dần gói chưa rõ thời gian thực hiện hợp đồng, ưu tiên thấp nhất
  if (op === 'docl') return wtdlOut_(p);   // MMH_WatchDocL.gs (13/12/2026): dòng danh mục HSMT / QĐ KHLCNT đã xác nhận theo gói ⇒ app Tender Result
  if (op === 'durtab') return wtduTab_(p);   // MMH_WatchDur.gs v1.1 (12/12/2026): tab "Hiệu lực hợp đồng" — thời gian thực hiện đã đọc được của từng số TBMT
  if (op === 'dash') return wmdBuild_(p);   // v1.2 (03/12/2026): tab Dashboard theo bộ lọc (MMH_WatchMarketDash.gs)
  if (op === 'plan') {   // v1.1: MỌI gói Báo Đấu Thầu (KHLCNT · TBMT · KQ) từ ngày `since` — cả gói bot chưa tải ⇒ kho biết bệnh viện vừa có kế hoạch / mời thầu
    const sh = wtBook_().getSheetByName(WTD_PKG_SHEET);
    if (!sh || sh.getLastRow() < 2) return { ok: true, cols: [], rows: [], next: 0 };
    const since = wtS_(p.since) || '2025-06-01', V = sh.getRange(2, 1, sh.getLastRow() - 1, WTD_PKG_HEAD.length).getValues();
    const iso = function (v) { const t = v instanceof Date ? Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : wtS_(v); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); if (m) return m[0];
      m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; };
    const all = [];
    V.forEach(function (r) { const d = iso(r[4]); if (!d || d < since) return; all.push([wtS_(r[1]), wtS_(r[2]), wtS_(r[3]).slice(0, 300), d, wtS_(r[5]), wtS_(r[6]), wtS_(r[7]).slice(0, 200), wtS_(r[8]), wtS_(r[9]), +r[10] || 1, wtS_(r[12]).slice(0, 200), wtS_(r[14])]); });
    const off = Math.max(0, +p.off || 0), n = Math.min(8000, Math.max(1, +p.n || 5000)), rows = all.slice(off, off + n);
    return { ok: true, total: all.length, cols: ['type', 'no', 'name', 'date', 'price', 'win', 'winner', 'form', 'prov', 'nPk', 'inv', 'open'], rows: rows, next: off + rows.length < all.length ? off + rows.length : 0 };
  }
  if (op === 'notify') {   // v1.1: báo trước / đổi trạng thái do bộ dựng kho tính ⇒ RH_Notify (App "Theo dõi gói thầu") ⇒ email sáng mmh.notify. Mỗi khoá chỉ báo 1 lần.
    const items = typeof p.items === 'string' ? wtJson_(p.items, []) : (p.items || []), seen = wtJson_(P.getProperty('WTMK_NTF'), {}) || {}, today = wtNow_().slice(0, 10), rows = [];
    const cut = Utilities.formatDate(new Date(Date.now() - 120 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    Object.keys(seen).forEach(function (k) { if (seen[k] < cut) delete seen[k]; });
    items.forEach(function (it) {   // {key, pic, kind, title, text, url}
      const k = wtS_(it.key); if (!k || seen[k] || !wtS_(it.pic)) return;
      if (!wtTrue_(p.dry)) { rows.push(wtFeedRow_(wtS_(it.pic), wtS_(it.kind) || 'early', it.title, it.text, wtS_(it.url) || WT.APP_URL)); seen[k] = today; }
      else rows.push(k);
    });
    if (!wtTrue_(p.dry)) { wtFeed_(rows); P.setProperty('WTMK_NTF', JSON.stringify(seen)); }
    return { ok: true, sent: rows.length, dry: wtTrue_(p.dry) ? rows : undefined, known: Object.keys(seen).length };
  }
  return { ok: false, error: 'op không hợp lệ' };
}
function wtmkPage_(sh, p) {
  const last = sh.getLastRow(), lc = sh.getLastColumn();
  if (last < 1 || !lc) return { ok: true, head: [], rows: [], next: 0, last: last };
  const hr = Math.max(1, +p.headRow || 1);
  const head = sh.getRange(hr, 1, 1, lc).getValues()[0].map(wtS_);
  const off = Math.max(0, +p.off || 0), n = Math.min(Math.floor(250000 / lc), Math.max(1, +p.n || 5000));
  const r0 = hr + 1 + off, cnt = Math.max(0, Math.min(n, last - r0 + 1));
  const rows = cnt ? sh.getRange(r0, 1, cnt, lc).getValues().map(function (r) { return r.map(wtmkCell_); }) : [];
  return { ok: true, tab: sh.getName(), last: last, head: head, rows: rows, off: off, next: cnt && r0 + cnt <= last ? off + cnt : 0 };
}
function wtmkWrite_(p) {
  const k = wtS_(p.book) || 'surg', book = wtmkBook_(k), name = wtS_(p.tab);
  if (!name) return { ok: false, error: 'thiếu tab' };
  const head = typeof p.head === 'string' ? wtJson_(p.head, []) : (p.head || []);
  const rows = typeof p.rows === 'string' ? wtJson_(p.rows, []) : (p.rows || []);
  const part = +p.part || 0, W = head.length;
  if (!W) return { ok: false, error: 'thiếu tiêu đề' };
  if (rows.length > WTMK.MAX_ROWS) return { ok: false, error: 'mỗi phần ≤ ' + WTMK.MAX_ROWS + ' dòng' };
  const sh = wtmkTab_(book, name);
  if (part === 0) {
    try { if (sh.getFilter()) sh.getFilter().remove(); } catch (e) {}
    sh.clear();
    sh.getRange(1, 1, 1, W).setValues([head]).setFontWeight('bold').setBackground(WTMK.C.navy).setFontColor('#FFFFFF').setWrap(true).setVerticalAlignment('middle');
  }
  const start = Math.max(2, sh.getLastRow() + 1);
  if (rows.length) {
    const data = rows.map(function (r) { const a = (r || []).slice(0, W); while (a.length < W) a.push(''); return a.map(function (c) { return c === null || c === undefined ? '' : c; }); });
    if (sh.getMaxRows() < start + data.length - 1) sh.insertRowsAfter(sh.getMaxRows(), start + data.length - 1 - sh.getMaxRows());
    if (sh.getMaxColumns() < W) sh.insertColumnsAfter(sh.getMaxColumns(), W - sh.getMaxColumns());
    sh.getRange(start, 1, data.length, W).setValues(data);
  }
  if (wtTrue_(p.last)) {
    const n = Math.max(1, sh.getLastRow());
    sh.setFrozenRows(1);
    try { if (+p.freezeCols > 0) sh.setFrozenColumns(+p.freezeCols); } catch (e) {}
    try { if (n > 1) sh.getRange(1, 1, n, W).createFilter(); } catch (e) {}
    try { if (sh.getMaxRows() > n + 50) sh.deleteRows(n + 51, sh.getMaxRows() - n - 50); } catch (e) {}
    (typeof p.fmt === 'string' ? wtJson_(p.fmt, []) : (p.fmt || [])).forEach(function (f) {   // [số cột (1..W), định dạng số]
      try { if (n > 1 && f[0] >= 1 && f[0] <= W) sh.getRange(2, f[0], n - 1, 1).setNumberFormat(String(f[1])); } catch (e) {}
    });
    (typeof p.widths === 'string' ? wtJson_(p.widths, []) : (p.widths || [])).forEach(function (w, i) { try { if (w) sh.setColumnWidth(i + 1, +w); } catch (e) {} });
    if (wtS_(p.note)) sh.getRange(1, 1).setNote(wtS_(p.note));
    const P = PropertiesService.getScriptProperties(), L = wtJson_(P.getProperty('WTMK_LAST_' + k), {}) || {};
    L[name] = { at: wtNow_(), rows: n - 1 };
    P.setProperty('WTMK_LAST_' + k, JSON.stringify(L));
  }
  return { ok: true, tab: name, rows: Math.max(0, sh.getLastRow() - 1), url: book.getUrl() + '#gid=' + sh.getSheetId() };
}
