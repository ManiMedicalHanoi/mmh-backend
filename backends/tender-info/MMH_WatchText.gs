/* ════════════════════════════════════════════════════════════════════
   MMH_WatchText.gs v1.1 (23/11/2026, người dùng yêu cầu; 24/11/2026 sửa OCR PDF + xuất chữ Google Docs, tự đọc lại dòng lỗi cũ) — ĐỌC CHỮ TÀI LIỆU THẦU ĐỂ QUÉT TỪ KHOÁ SẢN PHẨM MMH (miễn phí, không AI)
   Tài liệu: chương HSMT (yêu cầu kỹ thuật, phạm vi cung cấp…), Quyết định phê duyệt KHLCNT, Báo cáo đánh giá E-HSDT đã tải về Drive.
   · .docx ⇒ giải nén, đọc word/document.xml (không cần quyền mới)
   · .pdf / .doc ⇒ Google Drive đổi sang Google Docs có nhận dạng chữ (OCR — đọc được cả bản scan) ⇒ xuất chữ ⇒ xoá bản tạm
   · .rar / ảnh / file > WTE.MAX_MB ⇒ ghi trạng thái, không đọc
   Chữ đọc được quét bằng bộ từ khoá + quy tắc của MMH_WatchSuspect.gs ⇒ sheet ẩn "THEO DÕI · TỪ KHOÁ TÀI LIỆU" (1 dòng / file:
   số gói · loại · từ khoá + đoạn trích quanh từ khoá — KHÔNG lưu cả văn bản). Báo cáo sáng (MMH_WatchRoute.gs) đọc sheet này để tô từ khoá.
   Chạy: cuối wtmTick (15 phút) trong thời gian còn lại · action botText {key, op: status|run|one, id} (one = đọc thử 1 file, trả cách đọc + 600 ký tự đầu).
   ⭐ v1.2 (30/11/2026, người dùng: "đảm bảo đọc đúng, đủ, không bị miss"): trước đây chỉ chạy bằng THỜI GIAN CÒN THỪA cuối wtmTick ⇒ gần như không chạy
      (kiểm tra thật 30/11: 1.234 tài liệu chờ, lượt cuối 29/11, tuần 21–27/11 đọc được 0/348 HSMT). Nay: trigger RIÊNG wteTick 10 phút / lần (≤ 4,5 phút / lượt,
      cờ CacheService wte_run chống chạy chồng với wtmTick), tài liệu gói MỜI THẦU còn hạn đọc trước, file lỗi thử lại tối đa 3 lần (cách ≥ 3 giờ, đếm ở cột "Cách đọc").
      botText op=errs ⇒ nhóm lỗi + số tài liệu chờ.
   ⭐ v1.3 (30/11/2026): Drive OCR chỉ xuất ~1.000 ký tự đầu (botTT57 blob) và 85 PDF lỗi xuất chữ ⇒ HSMT dài bị đọc THIẾU. PDF / .doc / .rtf / .odt / .rar / .7z / .zip
      nay do GitHub đọc (tools/msc/doc_text.py, workflow "Thầu — đọc chữ hồ sơ"): pdftotext đủ mọi trang, trang ảnh quét ⇒ OCR Tesseract tiếng Việt, giải nén .rar.
      botText op=xq {n} ⇒ tài liệu cần đọc ngoài (chưa đọc + dòng Lỗi + file nén / lớn + OCR cũ < 1.500 ký tự), giữ chỗ 2 giờ (cache wteX:<id>) ·
      op=xput {id, bare, sec, kind, name, url, text, how | err} ⇒ quét từ khoá + ghi / thay dòng. Apps Script (wteTick) chỉ còn đọc .docx / Google Sheet / Google Docs
      (Script Property WTE_GAS_PDF = 1 ⇒ đọc cả PDF như cũ).
   ⭐ v1.4 (01/12/2026, người dùng: "hệ thống cào text ở bất kỳ đoạn nào rồi xét rule gửi luôn — phải đọc tên hàng / phần lô trước"):
      wteScan_ CHỈ xét DÒNG DANH MỤC HÀNG HÓA (wteRowLike_): dòng bảng (ô cách " | " / tab / cột pdftotext ≥ 3 dấu cách) hoặc dòng bắt đầu bằng STT,
      và có ô ĐƠN VỊ TÍNH (cái, sợi, hộp, vỉ, bộ…) hoặc (dòng bảng có STT + ô số lượng). Đoạn văn (điều kiện hợp đồng, bảo hành, chỉ dẫn nhà thầu…) bị bỏ.
      .docx: mỗi hàng bảng (<w:tr>) gộp thành 1 dòng, ô cách " | " (cùng cách ở tools/msc/doc_text.py). Kết quả quét ghi v:2 trong JSON;
      dòng "Có từ khoá" quét bằng cách cũ (không có v:2) ⇒ wteHitsBy_ ẩn hit (không báo) + đọc lại (từ WTE_RESCAN_FROM, mặc định 45 ngày trước lần chạy đầu).
   ⭐ v1.5 (01/12/2026, người dùng: "chỉ cần đảm bảo chắc chắn gói gửi đi có đúng sản phẩm MMH đang phân phối"): CỔNG CLAUDE (Haiku).
      wteScan_ ghi thêm từng dòng: i (số thứ tự), h (tiêu đề phần / lô gần nhất), p / n (dòng trước / sau), cd (mã nhóm gợi ý) — SCAN_V 3 ⇒ dòng v2 tự đọc lại.
      GitHub (tools/msc/ai_verify.py, chạy sau doc_text.py) lấy op=aiq ⇒ hỏi Claude theo sổ tay tools/msc/ai/so-tay-san-pham-mmh.md ⇒ op=aiput {id, rows:[{i,g,c,it,w}]}.
      wteHitsBy_ CHỈ trả dòng Claude xác nhận (nhóm SP MMH, độ chắc high | medium) — high = mã nhóm Claude chọn; dòng low ⇒ rev (không gửi);
      chưa có kết quả Claude ⇒ không gửi (status "Chờ Claude xác minh"). Script Property WTE_AI_OFF = 1 ⇒ bỏ cổng, chỉ dòng khớp QUY TẮC (không còn dòng chỉ khớp từ khoá).
      Hạn mức: WTE_AI_CAP (USD / tháng, mặc định 35 từ 23/12/2026, trước 18) — đếm ở WTE_AI_USE; vượt ⇒ aiq trả rỗng. op=aisample = các dòng Claude đã xét (cho người dùng đánh dấu đúng / sai).
   ════════════════════════════════════════════════════════════════════ */
const WTE_UNIT = '(?:cái|chiếc|sợi|tép|hộp|hộp\\/\\d+\\s*\\S+|vỉ|bộ|gói|ống|lọ|chai|tuýp|tube|mũi|cây|túi|cuộn|tấm|kit|test|lít|ml|đôi|thanh|viên|cặp|liều|kg|vial|pcs|box|set|ea|đơn vị|cái\\/hộp|sợi\\/hộp)';
const WTE_UNIT_CELL = new RegExp('(?:(?:^|\\||\\t| {2,})\\s*|\\d\\s*)' + WTE_UNIT + '(?=\\s*(?:$|\\||\\t| {2,}|\\d|[,;)]))', 'i');
const WTE_UNIT_QTY = new RegExp('\\s' + WTE_UNIT + '\\s+\\d', 'i');
const WTE_UNIT_HEAD = new RegExp('^\\s*' + WTE_UNIT + '(?:\\s+|\\s*\\|\\s*)\\d', 'i');
const WTE_PROSE = /nhà thầu (?:phải|có trách nhiệm|cam kết)|hợp đồng|bảo hành|bảo đảm dự thầu|theo quy định|điều khoản|hồ sơ dự thầu|E-HSDT|thời gian giao hàng|địa điểm giao/i;
/** dòng giống DÒNG DANH MỤC HÀNG HÓA (v1.4) — raw = dòng gốc chưa gộp khoảng trắng, n1 = dòng kế */
function wteRowLike_(raw, n1) {
  const s = String(raw || ''), t = s.replace(/\s+/g, ' ').trim();
  if (t.length < 4) return false;
  const cells = (s.match(/\s\|\s|\t/g) || []).length, cols = (s.match(/\S {3,}\S/g) || []).length;
  const tab = cells >= 2 || cols >= 2, stt = /^\s*\d{1,4}[.)]?(?:\s|\||$)/.test(s);
  if (!tab && !stt) return false;
  if (!tab && t.length > 320) return false;
  if (WTE_PROSE.test(t) && !WTE_UNIT_CELL.test(s)) return false;
  if (WTE_UNIT_CELL.test(s)) return true;
  if (stt && WTE_UNIT_QTY.test(' ' + t)) return true;
  if (stt && n1 && String(n1).trim().length < 60 && WTE_UNIT_HEAD.test(String(n1))) return true;   // OCR: đơn vị + SL rơi xuống dòng kế
  return tab && stt && !WTE_PROSE.test(t);   // bảng yêu cầu kỹ thuật: STT | Tên hàng | Thông số (không có cột đơn vị)
}
const WTE = {
  VER: '1.8', SCAN_V: 3, EXT: /\.(pdf|doc|rtf|odt|rar|7z|zip)$/i, OCR_SHORT: 1500, TRY_MAX: 3, TRY_GAP_H: 3,
  SH: 'THEO DÕI · TỪ KHOÁ TÀI LIỆU',
  HEAD: ['File ID', 'Số gói', 'Phần', 'Loại tài liệu', 'Tên file', 'Đọc lúc', 'Trạng thái', 'Số ký tự', 'Từ khoá (JSON)', 'Link', 'Cách đọc'],
  DOC_RE: /hồ sơ mời thầu|hsmt|yêu cầu.{0,12}kỹ thuật|chương\s*v\b|phạm vi cung cấp|danh mục hàng|quyết định phê duyệt khlcnt|kế hoạch lựa chọn|báo cáo đánh giá|biên bản mở thầu/i,
  MAX_MB: 15,
  MAX_HITS: 60, CELL: 45000,
  SNIP: 170
};
function wteSheet_(ss) {
  const sh = wtSheet_(ss || wtBook_(), WTE.SH, WTE.HEAD);
  try { if (!sh.isSheetHidden()) sh.hideSheet(); } catch (e) {}
  return sh;
}
/** xml docx ⇒ chữ */
function wteDocx_(blob) {
  const parts = Utilities.unzip(blob.setContentType('application/zip'));
  const doc = parts.filter(function (b) { return b.getName() === 'word/document.xml'; })[0];
  if (!doc) throw new Error('docx không có word/document.xml');
  return wteTableRows_(doc.getDataAsString('UTF-8')).replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>|<\/w:tc>/g, ' \t ').replace(/<w:br\/>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}
/** v1.4: mỗi hàng bảng (<w:tr>) thành 1 dòng, ô cách " | " (đoạn trong ô cách dấu cách) */
function wteTableRows_(x) {
  return String(x).replace(/<w:tr[ >][\s\S]*?<\/w:tr>/g, function (tr) {
    return tr.replace(/<\/w:p>/g, ' ').replace(/<\/w:tc>/g, ' | ').replace(/<w:tab\/>/g, ' ').replace(/<w:br\/>/g, ' ').replace(/<[^>]+>/g, '') + '\n';
  });
}
/** chuỗi UTF-8 bị đọc thành Latin-1 ⇒ chữ đúng */
function wteMoji_(s) {
  const b = [];
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 255) return s; b.push(c > 127 ? c - 256 : c); }
  return Utilities.newBlob(b).getDataAsString('UTF-8');
}
/** Google Docs ⇒ chữ (thử lần lượt các cách Apps Script cho phép, không thêm quyền) */
function wteExport_(id) {
  const tries = [
    ['markdown', function () { return DriveApp.getFileById(id).getAs('text/markdown').getDataAsString('UTF-8'); }],   // 24/11/2026: Google Docs ⇒ Markdown (getAs cho phép, không cần quyền mới); export-media chỉ trả ~1.000 ký tự đầu
    ['export-media', function () {   // 24/11/2026: thiếu alt=media ⇒ "Export requires alt=media"; có alt=media thì Drive v2 trả chữ trong lỗi "Response Code: 200. Message: <chữ>" (UTF-8 đọc thành Latin-1)
      try { const r = Drive.Files.export(id, 'text/plain', { alt: 'media' }); return typeof r === 'string' ? r : (r && r.getDataAsString ? r.getDataAsString('UTF-8') : ''); }
      catch (e) { const m = String((e && e.message) || e).match(/Response Code: 200\. Message: ([\s\S]*)$/); if (m) return wteMoji_(m[1]); throw e; }
    }],
    ['export', function () { const r = Drive.Files.export(id, 'text/plain'); return typeof r === 'string' ? r : (r && r.getDataAsString ? r.getDataAsString('UTF-8') : ''); }],
    ['getAs', function () { return DriveApp.getFileById(id).getAs('text/plain').getDataAsString('UTF-8'); }]
  ];
  const errs = [];
  for (let i = 0; i < tries.length; i++) {
    try { const t = tries[i][1](); if (t && t.trim()) return { text: t, how: tries[i][0] }; errs.push(tries[i][0] + ': trống'); }
    catch (e) { errs.push(tries[i][0] + ': ' + String(e.message || e).slice(0, 120)); }
  }
  throw new Error(errs.join(' | '));
}
/** 1 file Drive ⇒ { text, how } */
function wteRead_(fileId) {
  const f = DriveApp.getFileById(fileId), name = f.getName(), mt = f.getMimeType(), size = f.getSize();
  if (/\.(rar|7z)$/i.test(name)) return { skip: 'file nén .rar — chưa đọc được' };
  if (mt === MimeType.GOOGLE_SHEETS) return { text: SpreadsheetApp.openById(fileId).getSheets().map(function (s) { return s.getDataRange().getDisplayValues().map(function (r) { return r.join(' \t '); }).join('\n'); }).join('\n'), how: 'sheet' };
  if (mt === MimeType.GOOGLE_DOCS) return wteExport_(fileId);
  if (size > WTE.MAX_MB * 1048576) return { skip: 'file lớn ' + Math.round(size / 1048576) + ' MB' };
  const blob = f.getBlob();
  if (/\.docx$/i.test(name) || mt === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return { text: wteDocx_(blob), how: 'docx' };
  if (/\.zip$/i.test(name)) {
    const out = [];
    Utilities.unzip(blob.setContentType('application/zip')).forEach(function (b) { if (/\.docx$/i.test(b.getName())) { try { out.push(wteDocx_(b)); } catch (e) {} } });
    if (out.length) return { text: out.join('\n'), how: 'zip-docx' };
    return { skip: 'zip không có .docx' };
  }
  if (!/\.(pdf|doc|rtf|odt)$/i.test(name) && !/pdf|msword/.test(mt)) return { skip: 'loại file ' + mt };
  // 24/11/2026: ghi mimeType Google Docs vào tài nguyên + ocr ⇒ "OCR is not supported for files of type application/vnd.google-apps.document" (mọi PDF đều lỗi).
  // Đúng cách Drive v2: KHÔNG ghi mimeType đích, blob mang đúng loại gốc, convert + ocr ⇒ Google Docs; OCR lỗi ⇒ thử đổi không OCR.
  const isPdf = /\.pdf$/i.test(name) || /pdf/.test(mt);
  if (isPdf) blob.setContentType('application/pdf');
  let tmp;
  try { tmp = Drive.Files.insert({ title: '_mmh_doc_text_' + name }, blob, isPdf ? { convert: true, ocr: true, ocrLanguage: 'vi' } : { convert: true }); }
  catch (e1) { tmp = Drive.Files.insert({ title: '_mmh_doc_text_' + name }, blob, { convert: true }); }
  try { const r = wteExport_(tmp.id); r.how = 'ocr+' + r.how; return r; }
  finally { try { Drive.Files.remove(tmp.id); } catch (e) { try { DriveApp.getFileById(tmp.id).setTrashed(true); } catch (x) {} } }
}
/** chữ ⇒ [{i, kw, spec:'dent'|'surg', high, grp, snip, h, p, n, cd}] — quét từng dòng (tên hàng + thông số thường nằm cùng dòng / ô) */
const WTE_HEAD_RE = /^\s*(?:phần|lô|chương|mục|bảng|danh mục|phụ lục|yêu cầu (?:về )?kỹ thuật|phạm vi cung cấp)\b|(?:^|\|)\s*(?:phần|lô)\s*(?:số\s*)?\d+/i;
function wteScan_(text) {
  if (!WTQ_KW) { try { wtqKwLoad_(wtmBook_('hh').book); } catch (e) { WTQ_KW = wtqKwCompile_(WTQ_KWDEF); } }
  const G = wtqGroups_(), out = [], seen = {}, cnt = { dent: 0, surg: 0 };
  const raw = String(text || '').replace(/\r/g, '').split('\n').filter(function (x) { return x.trim().length > 2; });
  const one = function (x, n) { return String(x || '').replace(/\s+/g, ' ').trim().slice(0, n); };
  let head = '';
  raw.forEach(function (r0, i) {
    const isRow = wteRowLike_(r0, raw[i + 1]);
    if (WTE_HEAD_RE.test(r0) && one(r0, 400).length < 220) head = one(r0, 180);   // v1.5: tiêu đề phần / lô gần nhất (ngữ cảnh cho Claude)
    if (!isRow) return;   // v1.4: chỉ dòng danh mục hàng hóa
    const ln = r0.replace(/\s+/g, ' ').trim();
    const kh = wtqKwHits_(WTQ_KW, ln);
    const rh = wtqClassify_(ln.slice(0, 200), ln);
    if (!kh.length && !rh.length) return;
    const specs = {};
    rh.forEach(function (c) { const t = wtqTabOf_((G[c] || {}).spec || ''); if (t) specs[t] = 1; });
    if (!rh.length) kh.forEach(function (k) { k.spec.forEach(function (s) { const t = wtqTabOf_(s); if (t) specs[t] = 1; }); });
    Object.keys(specs).forEach(function (t) { cnt[t]++; });
    if (out.length >= 400) return;   // 25/12/2026: gom hết rồi mới chọn (dòng khớp quy tắc trước) — trước đây dừng ở 30 dòng đầu nên mất hàng nằm cuối danh mục dài
    let snip = ln; if (snip.length < 60 && raw[i + 1] && !wteRowLike_(raw[i + 1], raw[i + 2])) snip += ' ' + one(raw[i + 1], 400);   // v1.5: không gộp dòng hàng kế tiếp
    snip = snip.slice(0, WTE.SNIP * 2);
    const k = snip.slice(0, 80); if (seen[k]) return; seen[k] = 1;
    // v1.5: mã nhóm gợi ý (quy tắc trước, rồi nhóm của từ khoá) + tên nhóm (trước đây dòng chỉ khớp từ khoá ghi "MK-CHI; NK-CHI" vào grp)
    const cd = rh.slice();
    kh.forEach(function (x) { String(x.groups || '').split(/[;,]/).map(function (c) { return c.trim(); }).forEach(function (c) { if (G[c] && cd.indexOf(c) < 0) cd.push(c); }); });
    out.push({ i: out.length, kw: kh.map(function (x) { return x.kw; }).join(' · '), spec: Object.keys(specs), high: rh.length ? rh[0] : '',
      grp: cd.length ? cd.map(function (c) { return (G[c] || {}).name || c; }).join(' / ') : '', cd: cd, snip: snip,
      h: head && head !== one(r0, 180) ? head : '', p: i > 0 ? one(raw[i - 1], 160) : '', n: one(raw[i + 1], 160), row: 1 });
  });
  out.sort(function (a, b) { return (b.high ? 1 : 0) - (a.high ? 1 : 0) || a.i - b.i; });
  return { hits: out.slice(0, WTE.MAX_HITS), cnt: cnt, v: WTE.SCAN_V };
}
/** v1.5: JSON ô "Từ khoá (JSON)" luôn hợp lệ (ô Sheet ≤ 50.000 ký tự) — bớt ngữ cảnh rồi bớt dòng cuối, KHÔNG cắt chuỗi giữa chừng */
function wteJson_(o) {
  let s = JSON.stringify(o); if (s.length <= WTE.CELL) return s;
  (o.h || []).forEach(function (x) { x.p = String(x.p || '').slice(0, 60); x.n = String(x.n || '').slice(0, 60); });
  s = JSON.stringify(o);
  while (s.length > WTE.CELL && (o.h || []).length > 1) { o.h.pop(); s = JSON.stringify(o); }
  return s.length > WTE.CELL ? JSON.stringify({ h: [], c: o.c, v: o.v, cut: 1 }) : s;
}
/** v1.4 (01/12/2026, người dùng: "bấm phải ra hồ sơ mời thầu, không phải app"): số gói ⇒ link NGUỒN cho email
    { page: trang gói muasamcong, hsmt: file HSMT / chương yêu cầu kỹ thuật (Drive), files: [{n, u}] } — đọc GÓI TÌM THẤY 1 lần / lượt */
let WTE_SRC = null;
function wteSrcMap_(H) {
  if (WTE_SRC && !H) return WTE_SRC;
  const out = {};
  (H || wtHits_(wtBook_())).forEach(function (h) {
    const b = wtBare_(h.no); if (!b) return;
    const o = out[b] = out[b] || { page: '', hsmt: '', files: [] };
    if (!o.page && h.info && h.info.url) o.page = wtS_(h.info.url);
    (h.files || []).forEach(function (f) {
      if (!f || !f.url) return;
      const t = wtS_(f.kind) + ' ' + wtS_(f.name);
      if (!o.hsmt && /hsmt|hồ sơ mời thầu|chương\s*v\b|yêu cầu.{0,12}kỹ thuật|phạm vi cung cấp|danh mục hàng/i.test(t)) o.hsmt = wtS_(f.url);
      if (o.files.length < 8 && !o.files.some(function (x) { return x.u === f.url; })) o.files.push({ n: (wtS_(f.kind) || wtS_(f.name)).slice(0, 60), u: wtS_(f.url) });
    });
  });
  WTE_SRC = out; return out;
}
/** v1.4: dòng quét bằng cách cũ (cả văn bản) cần đọc lại? — chỉ dòng "Có từ khoá" chưa có v:2, đọc từ mốc WTE_RESCAN_FROM */
function wteRescanFrom_() {
  const P = PropertiesService.getScriptProperties(); let f = P.getProperty('WTE_RESCAN_FROM');
  if (!f) { f = Utilities.formatDate(new Date(Date.now() - 45 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); P.setProperty('WTE_RESCAN_FROM', f); }
  return f;
}
function wteOld_(r, from) {
  if (wtS_(r[6]) !== 'Có từ khoá') return false;
  const j = wtJson_(wtS_(r[8]), null); if (j && +j.v >= WTE.SCAN_V) return false;
  return !from || wtTs_(r[5]).slice(0, 10) >= from;
}
/** tài liệu cần đọc (chưa có trong sheet), mới tải trước */
function wteTodo_(H, done) {
  const todo = [];
  H.forEach(function (h) {
    (h.files || []).forEach(function (f) {
      if (!f || !f.id || done[f.id] || f.gsheet) return;
      const t = wtS_(f.kind) + ' ' + wtS_(f.name);
      if (!WTE.DOC_RE.test(t)) return;
      todo.push({ id: f.id, bare: wtBare_(h.no), sec: wtS_(f.sec) || h.type, kind: wtS_(f.kind), name: wtS_(f.name), url: wtS_(f.url), at: wtTs_(h.done || h.found || ''),
        tb: (wtS_(f.sec) || h.type) === 'tbmt' && /hsmt|hồ sơ mời thầu|chương|yêu cầu|phạm vi|danh mục/i.test(wtS_(f.kind) + ' ' + wtS_(f.name)) });
    });
  });
  // v1.2: tài liệu của gói MỜI THẦU (HSMT) trước, rồi mới nhất trước
  todo.sort(function (a, b) { return (a.tb ? 0 : 1) - (b.tb ? 0 : 1) || String(b.at).localeCompare(String(a.at)); });
  return todo;
}
/** trigger riêng (v1.2) — cài ở wtEnsureTrig_ */
function wteTick() { try { wteRun_({ budget: 270000 }); } catch (e) { Logger.log('wteTick: ' + e.message); } }
function wteRun_(opt) {
  opt = opt || {};
  const C = CacheService.getScriptCache();
  if (C.get('wte_run') && !opt.force) return { busy: true };
  C.put('wte_run', '1', Math.ceil(((opt.budget || 90000) + 60000) / 1000));
  try { return wteRunDo_(opt); } finally { C.remove('wte_run'); }
}
function wteRunDo_(opt) {
  const t0 = Date.now(), budget = opt.budget || 90000, ss = wtBook_(), sh = wteSheet_(ss);
  const V = wtRows_(sh, WTE.HEAD.length), done = {}, redo = {}, tries = {}, gap = WTE.TRY_GAP_H * 3600e3;
  // 24/11/2026: dòng lỗi do bug OCR / export cũ ⇒ đọc lại, ghi đè đúng dòng đó
  // v1.2: mọi dòng "Lỗi" ⇒ thử lại (≤ TRY_MAX lần, cách ≥ TRY_GAP_H giờ), số lần ở cột "Cách đọc" ("thử n")
  const rsf = wteRescanFrom_();
  V.forEach(function (r, i) {
    const id = wtS_(r[0]); if (!id) return;
    if (wteOld_(r, rsf) && !WTE.EXT.test(wtS_(r[4]))) { redo[id] = i + 2; return; }   // v1.4: quét lại theo dòng danh mục
    const st = wtS_(r[6]), how = wtS_(r[10]), n = +((/thử (\d+)/.exec(how) || [])[1] || 0) || (/^Lỗi/.test(st) ? 1 : 0);
    const at = Date.parse(wtTs_(r[5]).replace(' ', 'T') + '+07:00') || 0;
    if (/^Lỗi: .*(OCR is not supported|alt=media|Response Code: 200)/.test(st) || /export-media/.test(how)) redo[id] = i + 2;
    else if (/^Lỗi/.test(st) && n < WTE.TRY_MAX && Date.now() - at > gap) { redo[id] = i + 2; tries[id] = n; }
    else done[id] = 1;
  });
  const gasPdf = PropertiesService.getScriptProperties().getProperty('WTE_GAS_PDF') === '1', CC = CacheService.getScriptCache();
  const todo = wteTodo_(wtHitsLite_(ss), done).filter(function (d) { return (gasPdf || !WTE.EXT.test(d.name)) && !CC.get('wteX:' + d.id); });
  const res = { todo: todo.length, read: 0, skip: 0, err: 0, hits: 0, retry: Object.keys(tries).length };
  const add = [];
  for (let i = 0; i < todo.length; i++) {
    if (Date.now() - t0 > budget) break;
    const d = todo[i];
    let row;
    try {
      const r = wteRead_(d.id);
      if (r.skip) { row = [d.id, d.bare, d.sec, d.kind, d.name, wtNow_(), r.skip, 0, '', d.url, '']; res.skip++; }
      else {
        const s = wteScan_(r.text);
        row = [d.id, d.bare, d.sec, d.kind, d.name, wtNow_(), s.hits.length ? 'Có từ khoá' : 'Không có từ khoá', r.text.length, wteJson_({ h: s.hits, c: s.cnt, v: s.v }), d.url, r.how];
        res.read++; if (s.hits.length) res.hits++;
      }
    } catch (e) { row = [d.id, d.bare, d.sec, d.kind, d.name, wtNow_(), 'Lỗi: ' + String(e.message || e).slice(0, 200), 0, '', d.url, 'thử ' + ((tries[d.id] || 0) + 1)]; res.err++; }
    if (redo[d.id]) { sh.getRange(redo[d.id], 1, 1, WTE.HEAD.length).setValues([row]); continue; }
    add.push(row);
    if (add.length >= 5) { sh.getRange(sh.getLastRow() + 1, 1, add.length, WTE.HEAD.length).setValues(add); add.length = 0; }
  }
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, WTE.HEAD.length).setValues(add);
  res.ms = Date.now() - t0;
  PropertiesService.getScriptProperties().setProperty('WTE_LAST', JSON.stringify(Object.assign({ at: wtNow_() }, res)));
  return res;
}
/** số gói ⇒ [{file, kind, sec, url, hits:[…], rev:[…], cnt}] (đọc sheet 1 lần / lượt)
    v1.5: hits = CHỈ dòng Claude xác nhận đúng sản phẩm nhóm MMH (high | medium); rev = dòng Claude chưa chắc (không gửi) */
function wteHitsBy_() {
  const out = {}, G = wtqGroups_(), off = PropertiesService.getScriptProperties().getProperty('WTE_AI_OFF') === '1';
  wtRows_(wteSheet_(), WTE.HEAD.length).forEach(function (r) {
    const b = wtS_(r[1]); if (!b) return;
    const j = wtJson_(wtS_(r[8]), null);
    const all = j && (j.h || []).length ? j.h : [];
    const old = !!(all.length && !(+j.v >= WTE.SCAN_V));   // quét bằng cách cũ ⇒ chờ đọc lại
    let st = wtS_(r[6]), hits = [], rev = [];
    if (old) st = 'Chờ đọc lại (dòng danh mục)';
    else if (all.length && j.ai && !j.ai.err) {
      const V = {}, EVX = {}; (j.ai.r || []).forEach(function (x) { V[x.i] = x; });
      ((j.ev && j.ev.r) || []).forEach(function (e) { EVX[e.i] = e; });
      all.forEach(function (h) {
        const x = V[h.i]; if (!x || !G[x.g]) return;
        const NO = WTQS.NOT[x.g]; if (NO && NO[0].test(wtqFold_(x.it))) return;   // 25/12/2026: cùng danh sách loại trừ với kết quả trúng thầu (vd. kẹp rốn ≠ kìm vi phẫu)
        const t = wtqTabOf_(G[x.g].spec || '');
        const o = Object.assign({}, h, { high: x.g, grp: G[x.g].name, spec: t ? [t] : [], item: wtS_(x.it), why: wtS_(x.w), conf: x.c });
        if (EVX[h.i]) o.ev = EVX[h.i];   // v1.6: đánh giá cấu hình / mã MANI đáp ứng (tools/msc/pkg_eval.py)
        (x.c === 'high' || x.c === 'medium' ? hits : rev).push(o);
      });
      st = hits.length ? 'Claude xác nhận' : rev.length ? 'Claude chưa chắc' : 'Claude: không phải SP MMH';
    } else if (all.length && j.ai && j.ai.err) { rev = all; st = 'Claude lỗi: ' + wtS_(j.ai.err).slice(0, 60); }
    else if (all.length) {
      if (off) hits = all.filter(function (h) { return h.high; });   // bỏ cổng Claude: chỉ dòng khớp QUY TẮC, không dòng chỉ trùng từ khoá
      else { rev = all; st = 'Chờ Claude xác minh'; }
    }
    const cnt = { dent: 0, surg: 0 }; hits.forEach(function (h) { (h.spec || []).forEach(function (t) { cnt[t] = (cnt[t] || 0) + 1; }); });
    (out[b] = out[b] || []).push({ id: wtS_(r[0]), sec: wtS_(r[2]), kind: wtS_(r[3]), name: wtS_(r[4]), at: wtTs_(r[5]), aiAt: j && j.ai ? wtS_(j.ai.at) : '', status: st, len: +r[7] || 0, url: wtS_(r[9]), hits: hits, rev: rev, cnt: cnt });
  });
  // 21/12/2026: số lượng / đơn giá của từng dòng lấy từ danh mục hàng hóa đầy đủ khi có; dòng mơ hồ ⇒ không in số lượng (MMH_WatchQty.gs)
  if (PropertiesService.getScriptProperties().getProperty('WTQY_OFF') !== '1') { try { wtqyApply_(out); } catch (e) { Logger.log('wtqyApply_: ' + e.message); } }
  return out;
}

/* ══════════ v1.5 — CỔNG CLAUDE ══════════ */
function wteAiUse_(add) {
  const P = PropertiesService.getScriptProperties(), m = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM');
  let u = wtJson_(P.getProperty('WTE_AI_USE'), null); if (!u || u.m !== m) u = { m: m, usd: 0, docs: 0, rows: 0, in: 0, out: 0 };
  if (add) { const L = LockService.getScriptLock(); try { L.waitLock(8000); } catch (e) {} u = wtJson_(P.getProperty('WTE_AI_USE'), null); if (!u || u.m !== m) u = { m: m, usd: 0, docs: 0, rows: 0, in: 0, out: 0 }; ['usd', 'docs', 'rows', 'in', 'out'].forEach(function (k) { u[k] = Math.round(((+u[k] || 0) + (+add[k] || 0)) * 1e6) / 1e6; }); P.setProperty('WTE_AI_USE', JSON.stringify(u)); try { L.releaseLock(); } catch (e) {} }
  u.cap = +(P.getProperty('WTE_AI_CAP') || 35);
  return u;
}
/** gói ⇒ { name, inv } (GÓI TÌM THẤY) */
function wtePkgMeta_(ss) {
  const M = {};
  wtHitsLite_(ss).forEach(function (h) { const b = wtBare_(h.no); if (!b) return; const o = M[b] = M[b] || { name: '', inv: '' }; if (!o.name && h.name) o.name = wtS_(h.name).slice(0, 220); if (!o.inv && h.investor) o.inv = wtS_(h.investor).slice(0, 120); });
  return M;
}
/** hàng chờ Claude: dòng có ứng viên (v3), chưa có kết quả Claude — HSMT gói mời thầu trước, mới đọc trước */
function wteAiq_(p) {
  if (wtTrue_(p.peek)) return wteAiqDo_(p);
  const L = LockService.getScriptLock();   // nhiều luồng song song gọi cùng lúc ⇒ giữ chỗ dưới khoá, không trùng tài liệu
  if (!L.tryLock(20000)) return { ok: true, v: WTE.VER, total: 0, busy: true, items: [] };
  try { return wteAiqDo_(p); } finally { L.releaseLock(); }
}
function wteAiqDo_(p) {
  const n = Math.max(1, Math.min(60, +p.n || 20)), ss = wtBook_(), C = CacheService.getScriptCache(), use = wteAiUse_();
  const L = [], V = wtRows_(wteSheet_(ss), WTE.HEAD.length), aiOk = {}, inQ = {};
  V.forEach(function (r) { const j0 = wtJson_(wtS_(r[8]), null); if (j0 && j0.ai && !j0.ai.err) aiOk[wtS_(r[0])] = 1; });   // v1.7: 1 bản trùng mã đã có kết quả Claude ⇒ không gửi lại
  V.forEach(function (r) {
    const id = wtS_(r[0]); if (!id || aiOk[id] || inQ[id]) return;
    const j = wtJson_(wtS_(r[8]), null); if (!j || !(+j.v >= WTE.SCAN_V) || !(j.h || []).length || (j.ai && !(j.ai.err && (+j.ai.t || 1) < 3))) return;   // kết quả lỗi ⇒ thử lại ≤ 3 lần
    if (!wtTrue_(p.peek) && C.get('wteA:' + id)) return;
    inQ[id] = 1;
    L.push({ id: id, bare: wtS_(r[1]), sec: wtS_(r[2]), kind: wtS_(r[3]), name: wtS_(r[4]), at: wtTs_(r[5]), tb: wtS_(r[2]) === 'tbmt', j: j });
  });
  L.sort(function (a, b) { return (a.tb ? 0 : 1) - (b.tb ? 0 : 1) || String(b.at).localeCompare(String(a.at)); });
  const over = use.usd >= use.cap;
  if (wtTrue_(p.peek) || over) return { ok: true, v: WTE.VER, total: L.length, over: over, use: use, items: [] };
  const M = wtePkgMeta_(ss), G = wtqGroups_();
  const out = L.slice(0, n).map(function (d) {
    C.put('wteA:' + d.id, '1', 3600);
    const m = M[d.bare] || {};
    return { id: d.id, bare: d.bare, sec: d.sec, kind: d.kind, name: d.name, pkg: m.name || '', inv: m.inv || '',
      rows: d.j.h.map(function (h) { return { i: h.i, line: h.snip, head: h.h || '', prev: h.p || '', next: h.n || '', hint: (h.cd || (h.high ? [h.high] : [])).filter(function (c) { return G[c]; }) }; }) };
  });
  return { ok: true, v: WTE.VER, total: L.length, use: use, items: out };
}
/** kết quả Claude ⇒ ghi vào JSON của dòng + cột "Đọc lúc" = giờ xác minh (tin thầu theo địa bàn báo đúng lúc) */
function wteAiput_(p) {
  const id = wtS_(p.id); if (!id) return { ok: false, error: 'thiếu id' };
  const sh = wteSheet_(), nos = wteRowNos_(sh, id);
  if (!nos.length) return { ok: false, error: 'không thấy dòng ' + id };
  const R = sh.getRange(nos[0], 1, 1, WTE.HEAD.length), r = R.getValues()[0], j = wtJson_(wtS_(r[8]), null);
  if (!j) return { ok: false, error: 'dòng không có JSON' };
  const G = wtqGroups_(), ok = {}; (j.h || []).forEach(function (h) { ok[h.i] = 1; });
  const rows = wtJson_(typeof p.rows === 'string' ? p.rows : JSON.stringify(p.rows || []), []);
  const t0 = j.ai && j.ai.err ? (+j.ai.t || 1) : 0;
  j.ai = { at: wtNow_(), m: wtS_(p.model).slice(0, 40) };
  if (wtS_(p.err)) j.ai.t = t0 + 1;
  if (wtS_(p.err)) j.ai.err = wtS_(p.err).slice(0, 200);
  else j.ai.r = rows.filter(function (x) { return x && ok[x.i]; }).map(function (x) {
    const g = G[wtS_(x.g)] ? wtS_(x.g) : 'NONE', c = /^(high|medium|low)$/.test(wtS_(x.c)) ? wtS_(x.c) : 'low';
    return { i: +x.i, g: g, c: c, it: wtS_(x.it).slice(0, 90), w: wtS_(x.w).slice(0, 140) };
  });
  r[8] = wteJson_(j); r[5] = wtNow_();
  const yes = (j.ai.r || []).filter(function (x) { return x.g !== 'NONE' && (x.c === 'high' || x.c === 'medium'); }).length;
  r[6] = j.ai.err ? 'Có từ khoá' : yes ? 'Có từ khoá' : r[6];   // giữ "Có từ khoá" (dòng có ứng viên); trạng thái Claude đọc từ JSON
  nos.forEach(function (n) { sh.getRange(n, 1, 1, WTE.HEAD.length).setValues([r]); });   // v1.7: cả dòng trùng mã
  CacheService.getScriptCache().remove('wteA:' + id);
  const use = wteAiUse_({ usd: +p.usd || 0, docs: 1, rows: (j.ai.r || []).length, in: +p.tin || 0, out: +p.tout || 0 });
  return { ok: true, id: id, yes: yes, n: (j.ai.r || []).length, use: use };
}
/* ══════════ v1.6 (04/12/2026, người dùng: "HSMT ⇒ đánh giá cấu hình mở hay đóng, MANI có thể tham dự hay không") ══════════
   tools/msc/pkg_eval.py (GitHub, chạy sau bước Claude của workflow "Thầu — đọc chữ hồ sơ"): dòng Claude xác nhận là SP MMH ⇒ đối chiếu thông số trong dòng HSMT
   với catalogue MANI (cùng hàm mani_match của tools/npp/npp_report.py) ⇒ j.ev = { at, v, r: [{ i, t: loại, c: [mã], b: [thông số đã đối chiếu], w: lý do, v: ok|no|gen,
   q: SL, u: đơn vị, pu: đơn giá kế hoạch, pt: thành tiền, o: [xuất xứ], ql: [chất lượng] }] }. wteHitsBy_ gắn hit.ev. */
const WTE_EV_V = 1;
function wteEvq_(p) {
  const n = Math.max(1, Math.min(80, +p.n || 40)), out = [], M = wtePkgMeta_(wtBook_()), C = CacheService.getScriptCache();
  let total = 0;
  wtRows_(wteSheet_(), WTE.HEAD.length).forEach(function (r) {
    const id = wtS_(r[0]), j = wtJson_(wtS_(r[8]), null); if (!id || !j || !j.ai || !j.ai.r || j.ai.err) return;
    if (j.ev && +j.ev.v >= WTE_EV_V && wtS_(j.ev.at) >= wtS_(j.ai.at)) return;
    const H = {}; (j.h || []).forEach(function (h) { H[h.i] = h; });
    const rows = j.ai.r.filter(function (x) { return x.g !== 'NONE' && (x.c === 'high' || x.c === 'medium') && H[x.i]; });
    if (!rows.length) return;
    total++;
    if (out.length >= n || (!wtTrue_(p.peek) && C.get('wteE:' + id))) return;
    if (!wtTrue_(p.peek)) C.put('wteE:' + id, '1', 1800);
    const m = M[wtS_(r[1])] || {};
    out.push({ id: id, bare: wtS_(r[1]), sec: wtS_(r[2]), kind: wtS_(r[3]), name: wtS_(r[4]), pkg: m.name || '', inv: m.inv || '',
      rows: rows.map(function (x) { const h = H[x.i]; return { i: x.i, g: x.g, it: x.it, line: h.snip || '', head: h.h || '', next: h.n || '' }; }) });
  });
  return { ok: true, total: total, items: wtTrue_(p.peek) ? [] : out };
}
function wteEvput_(p) {
  const id = wtS_(p.id); if (!id) return { ok: false, error: 'thiếu id' };
  const sh = wteSheet_(), nos = wteRowNos_(sh, id);
  if (!nos.length) return { ok: false, error: 'không thấy dòng ' + id };
  const R = sh.getRange(nos[0], 9), j = wtJson_(wtS_(R.getValue()), null);
  if (!j) return { ok: false, error: 'dòng không có JSON' };
  const rows = wtJson_(typeof p.rows === 'string' ? p.rows : JSON.stringify(p.rows || []), []);
  const ok = {}; (j.h || []).forEach(function (h) { ok[h.i] = 1; });
  const A = function (a, n, k) { return (Array.isArray(a) ? a : []).slice(0, n).map(function (x) { return wtS_(x).slice(0, k); }); };
  j.ev = { at: wtNow_(), v: WTE_EV_V, r: rows.filter(function (x) { return x && ok[x.i]; }).map(function (x) {
    return { i: +x.i, t: wtS_(x.t).slice(0, 8), c: A(x.c, 8, 24), nc: +x.nc || 0, b: A(x.b, 8, 40), w: wtS_(x.w).slice(0, 120), v: /^(ok|no|gen)$/.test(wtS_(x.v)) ? wtS_(x.v) : 'gen',
      q: +x.q || 0, u: wtS_(x.u).slice(0, 10), pu: +x.pu || 0, pt: +x.pt || 0, o: A(x.o, 4, 30), ql: A(x.ql, 5, 40) };
  }) };
  const jv = wteJson_(j); nos.forEach(function (n) { sh.getRange(n, 9).setValue(jv); });   // v1.7: cả dòng trùng mã
  CacheService.getScriptCache().remove('wteE:' + id);
  try { wtpiBust_(); } catch (e) {}
  return { ok: true, id: id, n: j.ev.r.length };
}
/** các dòng Claude đã xét (mới trước) — để người dùng đánh dấu đúng / sai */
function wteAiSample_(p) {
  const n = Math.max(1, Math.min(8000, +p.n || 150)), from = wtS_(p.from), ss = wtBook_(), M = wtePkgMeta_(ss), G = wtqGroups_(), out = [];
  wtRows_(wteSheet_(ss), WTE.HEAD.length).forEach(function (r) {
    const j = wtJson_(wtS_(r[8]), null); if (!j || !j.ai || !j.ai.r) return;
    if (from && String(j.ai.at).slice(0, 10) < from) return;
    const H = {}; (j.h || []).forEach(function (h) { H[h.i] = h; });
    const m = M[wtS_(r[1])] || {};
    j.ai.r.forEach(function (x) { const h = H[x.i] || {}; out.push({ at: j.ai.at, bare: wtS_(r[1]), pkg: m.name || '', inv: m.inv || '', file: wtS_(r[4]), url: wtS_(r[9]),
      line: h.snip || '', head: h.h || '', hint: (h.cd || []).join(', '), g: x.g, grp: (G[x.g] || {}).name || 'Không phải SP MMH', c: x.c, it: x.it, w: x.w }); });
  });
  out.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  return { ok: true, v: WTE.VER, use: wteAiUse_(), total: out.length, items: out.slice(0, n) };
}
function wteAction_(p) {
  const op = wtS_(p.op) || 'status';
  if (op === 'status') {
    const st = {}; wtRows_(wteSheet_(), WTE.HEAD.length).forEach(function (r) { const k = wtS_(r[6]).split(':')[0]; st[k] = (st[k] || 0) + 1; });
    return { ok: true, v: WTE.VER, last: wtJson_(PropertiesService.getScriptProperties().getProperty('WTE_LAST'), null), status: st, ai: wteAiUse_() };
  }
  if (op === 'run') return Object.assign({ ok: true }, wteRun_({ budget: Math.min(240000, (+p.sec || 120) * 1000) }));
  if (op === 'xq') return wteXq_(p);
  if (op === 'xput') return wteXput_(p);
  if (op === 'aiq') return wteAiq_(p);
  if (op === 'aiput') return wteAiput_(p);
  if (op === 'aisample') return wteAiSample_(p);
  if (op === 'evq') return wteEvq_(p);       // v1.6 (04/12/2026): dòng HSMT Claude đã xác nhận, chưa đánh giá cấu hình / mã MANI
  if (op === 'evput') return wteEvput_(p);
  { const it = wtiAction_(p, op); if (it) return it; }   // MMH_WatchItems.gs (14/12/2026): toàn bộ danh mục hàng hóa KHLCNT / HSMT
  if (op === 'errs') {   // v1.2: nhóm lỗi + tài liệu chờ đọc
    const V = wtRows_(wteSheet_(), WTE.HEAD.length), g = {}, done = {};
    V.forEach(function (r) { done[wtS_(r[0])] = 1; const st = wtS_(r[6]); if (!/^Lỗi/.test(st)) return; const k = st.replace(/[0-9a-zA-Z_-]{20,}/g, '…').slice(0, 110); (g[k] = g[k] || { n: 0, ex: [] }).n++; if (g[k].ex.length < 2) g[k].ex.push([wtS_(r[1]), wtS_(r[4]).slice(0, 80), wtS_(r[10])]); });
    const todo = wteTodo_(wtHitsLite_(wtBook_()), done);
    let trig = 0; try { trig = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'wteTick'; }).length; } catch (e) {}
    return { ok: true, v: WTE.VER, trig: trig, todo: todo.length, todoTb: todo.filter(function (x) { return x.tb; }).length, errs: Object.keys(g).map(function (k) { return [g[k].n, k, g[k].ex]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 15) };
  }
  if (op === 'one') {   // đọc thử 1 file, không ghi
    let id = wtS_(p.id);
    if (!id) { const t = wteTodo_(wtHitsLite_(wtBook_()), {}).filter(function (x) { return !p.ext || new RegExp('\\.' + wtS_(p.ext) + '$', 'i').test(x.name); })[0]; if (!t) return { ok: false, error: 'không có tài liệu' }; id = t.id; }
    const t0 = Date.now();
    try {
      const r = wteRead_(id);
      if (r.skip) return { ok: true, id: id, skip: r.skip };
      const s = wteScan_(r.text);
      return { ok: true, id: id, name: DriveApp.getFileById(id).getName(), how: r.how, chars: r.text.length, head: r.text.slice(0, 600), hits: s.hits.slice(0, 5), cnt: s.cnt, ms: Date.now() - t0 };
    } catch (e) { return { ok: false, id: id, error: String(e.message || e), ms: Date.now() - t0 }; }
  }
  return { ok: false, error: 'op = status | run | one | xq | xput | aiq | aiput | evq | evput | errs | itq | itput | itwant | itstat | itget' };
}

/* ══════════ v1.3 — ĐỌC NGOÀI (GitHub) ══════════ */
function wteXq_(p) {
  const n = Math.max(1, Math.min(200, +p.n || 40)), ss = wtBook_(), V = wtRows_(wteSheet_(ss), WTE.HEAD.length), done = {}, again = [], rsf = wteRescanFrom_();
  const okId = {}, inQ = {};   // v1.7: mã có ÍT NHẤT 1 dòng đã xong ⇒ bỏ mọi dòng trùng cũ; mỗi mã vào hàng 1 lần
  const isRedo = function (r) { const st = wtS_(r[6]), how = wtS_(r[10]), chars = +r[7] || 0;
    const re2 = wteOld_(r, rsf) && WTE.EXT.test(wtS_(r[4]));
    // v1.8 (20/12/2026): tệp lỗi đã thử đủ WTE.TRY_MAX lần (cột Cách đọc "thử n", đếm chung máy chủ + GitHub) ⇒ thôi, không đọc lại mỗi lượt
    const err = /^Lỗi/.test(st) && +((/thử (\d+)/.exec(how) || [])[1] || 0) < WTE.TRY_MAX;
    const redo = re2 || err || /file nén|file lớn|zip không có/.test(st) || (/^ocr\+/.test(how) && chars < WTE.OCR_SHORT);
    return redo && (re2 || !/^github/.test(how)); };
  V.forEach(function (r) { const id = wtS_(r[0]); if (id && !isRedo(r)) okId[id] = 1; });
  V.forEach(function (r) {
    const id = wtS_(r[0]); if (!id) return;
    if (okId[id] || inQ[id]) { done[id] = 1; return; }
    const st = wtS_(r[6]), how = wtS_(r[10]), chars = +r[7] || 0;
    const re2 = wteOld_(r, rsf) && WTE.EXT.test(wtS_(r[4]));   // v1.4: quét lại theo dòng danh mục
    if (isRedo(r) && (inQ[id] = 1)) again.push({ id: id, bare: wtS_(r[1]), sec: wtS_(r[2]), kind: wtS_(r[3]), name: wtS_(r[4]), url: wtS_(r[9]), at: wtTs_(r[5]), redo: st.slice(0, 60), tb: wtS_(r[2]) === 'tbmt' && /hsmt|hồ sơ mời thầu|chương|yêu cầu|phạm vi|danh mục/i.test(wtS_(r[3]) + ' ' + wtS_(r[4])) });
    else done[id] = 1;
  });
  again.forEach(function (x) { done[x.id] = 1; });
  const C = CacheService.getScriptCache();
  const fresh = wteTodo_(wtHitsLite_(ss), done).filter(function (d) { return WTE.EXT.test(d.name); });
  const L = fresh.concat(again).filter(function (d) { return !C.get('wteX:' + d.id); });
  L.sort(function (a, b) { return (a.tb ? 0 : 1) - (b.tb ? 0 : 1) || String(b.at).localeCompare(String(a.at)); });
  if (wtTrue_(p.peek)) return { ok: true, v: WTE.VER, total: L.length, fresh: fresh.length, again: again.length, items: [] };   // chỉ đếm, không giữ chỗ
  const out = L.slice(0, n);
  out.forEach(function (d) { C.put('wteX:' + d.id, '1', 7200); });
  return { ok: true, v: WTE.VER, total: L.length, fresh: fresh.length, again: again.length, items: out };
}
/** v1.7 (18/12/2026): MỌI dòng cùng mã tài liệu (sheet có dòng trùng do wteTick + GitHub cùng ghi 1 file) — ghi kết quả vào tất cả.
    Trước đây chỉ dòng đầu (findNext) ⇒ dòng trùng giữ trạng thái cũ ⇒ vào hàng đọc lại / hàng Claude MÃI (22 biên bản đọc lại mỗi vòng). */
function wteRowNos_(sh, id) {
  return sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).createTextFinder(id).matchEntireCell(true).findAll()
    .map(function (c) { return c.getRow(); }).filter(function (n) { return n > 1; });
}
function wteXput_(p) {
  const id = wtS_(p.id); if (!id) return { ok: false, error: 'thiếu id' };
  const text = String(p.text || ''), how = 'github:' + (wtS_(p.how) || 'text');
  let row;
  if (wtS_(p.err)) row = [id, wtS_(p.bare), wtS_(p.sec), wtS_(p.kind), wtS_(p.name), wtNow_(), 'Lỗi: ' + wtS_(p.err).slice(0, 200), 0, '', wtS_(p.url), how];   // số lần thử ghi thêm bên dưới
  else {
    const s = wteScan_(text);
    row = [id, wtS_(p.bare), wtS_(p.sec), wtS_(p.kind), wtS_(p.name), wtNow_(), s.hits.length ? 'Có từ khoá' : 'Không có từ khoá', text.length, wteJson_({ h: s.hits, c: s.cnt, v: s.v }), wtS_(p.url), how];
  }
  const sh = wteSheet_();
  const nos = wteRowNos_(sh, id);
  if (wtS_(p.err)) {   // v1.8: giữ số lần đã thử (máy chủ ghi "thử n") để tệp không đọc được dừng sau WTE.TRY_MAX lần
    const prev = nos.length ? wtS_(sh.getRange(nos[0], 11).getValue()) : '';
    row[10] = how + ' · thử ' + ((+((/thử (\d+)/.exec(prev) || [])[1] || 0) || 0) + 1);
  }
  if (nos.length) nos.forEach(function (n) { sh.getRange(n, 1, 1, WTE.HEAD.length).setValues([row]); }); else sh.appendRow(row);
  CacheService.getScriptCache().remove('wteX:' + id);
  return { ok: true, id: id, status: row[6], chars: row[7] };
}
