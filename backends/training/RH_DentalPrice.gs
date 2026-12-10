/* ════════════════════════════════════════════════════════════════════
   RH_DentalPrice.gs v1.0 (10/12/2026, HUB v3.73) — đầu đọc dữ liệu GIÁ BÁN LẺ + TÀI LIỆU SẢN PHẨM nha khoa cho mọi app MMH
   Dữ liệu: Google Sheet "MMH · Bảng giá bán lẻ nha khoa — Sàn Nha Khoa · 49P (tự cào)" (DP.SHEET, đổi: Script Property DP_SHEET)
     tab "Bảng giá"                      giá đã gộp (sannhakhoa.vn + 49p.vn; trùng ⇒ 1 dòng, giá cao nhất) — dựng bằng tools/dental/sheet.py
     tab "Tài liệu sản phẩm"             IFU · brochure / catalogue · tài liệu kỹ thuật · SDS của composite / bond / tẩy trắng (tools/dental/docs_sheet.py)
     tab "Tài liệu SP · Trâm & mũi khoan" như trên cho trâm tay / trâm máy / mũi khoan (docs_sheet.py … endo)
   Nguồn cào + phân nhóm: mmh-backend ▸ tools/dental/ + research/dental/ (README), workflow "Giá nha khoa — cào sàn nha khoa · 49p".

   action (đi thẳng ở doGet / doPost, tiền tố dp; cần phiên email công ty tk HOẶC key = 8 ký tự cuối Script ID):
     dpMeta    ⇒ {sheet, url, tabs:[{name, rows, cols}], updated}
     dpPrices  {g1?, g2?, brand?, q?, off?, n?}  ⇒ {cols, rows, total}  (q: tìm không dấu trong tên / hãng / mã; n ≤ 5000, mặc định 2000)
     dpDocs    {set?: mat|endo, g1?, brand?, q?}  ⇒ {cols, rows}  — ô link trả {t, u} (tên tài liệu + URL); link Drive MMH chỉ người trong công ty mở được
   Đệm 30 phút theo giờ sửa file (Drive lastUpdated) ⇒ sửa Sheet / dựng lại tab là app thấy ngay lần đọc kế.
   ════════════════════════════════════════════════════════════════════ */
var DP = { SHEET: '1iQI7f81DHUuw2-6RevnI2p_p5GkrZAIP8BaImLHI574', PRICE: 'Bảng giá', DOCS: { mat: 'Tài liệu sản phẩm', endo: 'Tài liệu SP · Trâm & mũi khoan' }, TTL: 1800 };

function dpRoute_(action, p) {
  try {
    if (!dpAuth_(p)) return { ok: false, code: 'AUTH', error: 'Cần đăng nhập email công ty.' };
    switch (action) {
      case 'dpMeta':   return dpMeta_();
      case 'dpPrices': return dpPrices_(p);
      case 'dpDocs':   return dpDocs_(p);
    }
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
function dpAuth_(p) {
  if (p.key && hubNorm(p.key) === ScriptApp.getScriptId().slice(-8)) return true;
  if (!p.tk) return false;
  var r = (typeof dyRhCheck_ === 'function') ? dyRhCheck_(p.tk) : rhCheck(p.tk); return !r.err;
}
function dpId_() { return PropertiesService.getScriptProperties().getProperty('DP_SHEET') || DP.SHEET; }
function dpVer_() { try { return String(DriveApp.getFileById(dpId_()).getLastUpdated().getTime()); } catch (e) { return 'x'; } }
function dpNa_(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(); }

/** đọc 1 tab ⇒ {cols, rows}; ô =HYPERLINK("url","nhãn") ⇒ {t, u}; đệm theo phiên bản file (chia mảnh ≤ 90 KB) */
function dpTab_(name) {
  var ver = dpVer_(), ck = 'dp_' + Utilities.base64EncodeWebSafe(name).slice(0, 40) + '_' + ver, C = CacheService.getScriptCache();
  try { var hd = C.get(ck); if (hd) { var n = +hd, s = ''; var got = C.getAll(Array.apply(null, Array(n)).map(function (_, i) { return ck + '_' + i; }));
    for (var i = 0; i < n; i++) { if (got[ck + '_' + i] == null) { s = null; break; } s += got[ck + '_' + i]; } if (s) return JSON.parse(s); } } catch (e) {}
  var sh = SpreadsheetApp.openById(dpId_()).getSheetByName(name);
  if (!sh) return { cols: [], rows: [], missing: true };
  var rg = sh.getDataRange(), v = rg.getDisplayValues(), f = rg.getFormulas(), cols = v[0], rows = [];
  for (var r = 1; r < v.length; r++) {
    if (!v[r].join('')) continue;
    rows.push(v[r].map(function (x, c) {
      var m = /^=HYPERLINK\("([^"]+)"\s*[,;]\s*"([^"]*)"\)/i.exec(f[r][c] || '');
      return m ? { t: m[2], u: m[1] } : x;
    }));
  }
  var out = { cols: cols, rows: rows };
  try { var js = JSON.stringify(out), parts = [], o = {}; for (var k = 0; k < js.length; k += 90000) parts.push(js.slice(k, k + 90000));
    if (parts.length <= 80) { parts.forEach(function (x, i) { o[ck + '_' + i] = x; }); o[ck] = String(parts.length); C.putAll(o, DP.TTL); } } catch (e) {}
  return out;
}
function dpFilter_(t, p, colMap) {
  var ci = function (nm) { return t.cols.indexOf(nm); }, q = dpNa_(p.q || ''), rows = t.rows;
  [['g1', colMap.g1], ['g2', colMap.g2], ['brand', colMap.brand]].forEach(function (x) {
    var i = ci(x[1]); if (p[x[0]] && i >= 0) { var w = dpNa_(p[x[0]]); rows = rows.filter(function (r) { return dpNa_(r[i]) === w; }); } });
  if (q) { var qi = (colMap.q || []).map(ci).filter(function (i) { return i >= 0; });
    rows = rows.filter(function (r) { return qi.some(function (i) { return dpNa_(typeof r[i] === 'object' ? r[i].t : r[i]).indexOf(q) >= 0; }); }); }
  return rows;
}
function dpMeta_() {
  var ss = SpreadsheetApp.openById(dpId_());
  return { ok: true, sheet: dpId_(), url: ss.getUrl(), updated: Utilities.formatDate(DriveApp.getFileById(dpId_()).getLastUpdated(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'),
           tabs: ss.getSheets().map(function (s) { return { name: s.getName(), rows: Math.max(0, s.getLastRow() - 1), cols: s.getLastColumn() }; }) };
}
function dpPrices_(p) {
  var t = dpTab_(DP.PRICE); if (t.missing) return { ok: false, error: 'Không thấy tab ' + DP.PRICE };
  var rows = dpFilter_(t, p, { g1: 'Nhóm SP MMH', g2: 'Nhóm con', brand: 'Hãng', q: ['Tên sản phẩm', 'Hãng', 'Mã SP / SKU', 'Phân loại'] });
  var off = Math.max(0, +p.off || 0), n = Math.min(5000, +p.n || 2000);
  return { ok: true, cols: t.cols, total: rows.length, off: off, rows: rows.slice(off, off + n) };
}
function dpDocs_(p) {
  var name = DP.DOCS[p.set || 'mat'] || DP.DOCS.mat, t = dpTab_(name); if (t.missing) return { ok: false, error: 'Không thấy tab ' + name };
  var rows = dpFilter_(t, p, { g1: 'Nhóm SP MMH', g2: 'Nhóm con', brand: 'Hãng', q: ['Dòng sản phẩm (tên trên sàn)', 'Hãng'] });
  return { ok: true, tab: name, cols: t.cols, total: rows.length, rows: rows };
}
