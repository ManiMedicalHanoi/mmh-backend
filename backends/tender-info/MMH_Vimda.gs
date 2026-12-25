/**
 * MMH_Vimda.gs v1.0 — 25/12/2026 (người dùng yêu cầu: "lưu vào back end, cả rules, cài bot tải thông tin luôn")
 * Bot hồ sơ thiết bị y tế trên cổng Bộ Y tế (tools/vimda/bot.py, workflow vimda.yml) ⇒ ghi Google Sheet "Danh mục hàng đăng ký Bộ Y tế" + thư mục tài liệu theo công ty.
 * Quy tắc đầy đủ: docs/ho-so-byt.md. POST JSON { action:'botVm', key:<khoá bot>, op }:
 *   known             ⇒ { ids:[[mã hồ sơ, công ty]], hang:[[tên, nước, số hồ sơ]], loai:[[chuyên khoa, nhóm, loại]], cho:[[mã, có link Drive 0|1]], thang }
 *   file  { nt, name, b64 }  ⇒ lưu PDF vào thư mục công ty (gửi lại cùng tên + cùng cỡ ⇒ trả file cũ) ⇒ { id, url }
 *   add   { rows:[{ cột: giá trị | {t, u} }] } ⇒ thêm dòng cuối tab, bỏ mã đã có (kể cả dòng người dùng đã xoá)
 *   upd   { rows:[{ 'Mã hồ sơ', cột… }] }      ⇒ điền kết quả đọc tài liệu vào dòng có sẵn; ô người dùng đã sửa GIỮ NGUYÊN
 *   log   { text, moi, thang }                 ⇒ 1 dòng Nhật ký cập nhật; thang = 'yyyy-MM' ⇒ đánh dấu tháng đã quét đủ
 *   stat              ⇒ số đếm (chỉ đọc, nhận cả 8 ký tự cuối Script ID)
 *   thu:<ID Sheet>    ⇒ chạy trên bản sao thử (tên file phải bắt đầu bằng "THỬ"); thư mục tài liệu = thư mục chứa file thử
 * KHÔNG bao giờ xoá dòng, không sửa ô người dùng: tab ẩn "_Bản máy ghi" giữ giá trị máy ghi lần trước, ô đang có khác giá trị đó = người dùng đã sửa.
 */
var VM = {
  BOOK: '1iE4hqqzWA3sR_CGD_kuNE4CiiYlrJ4SBxhgaEKnh2O0',   // Script Property VM_BOOK ghi đè
  DM: 'Danh mục hồ sơ', MAY: '_Bản máy ghi', NK: 'Nhật ký cập nhật', TOP: ['Top 20 nhãn khoa', 'Top 20 nha khoa'],
  HDR: 4, ID: 'Mã hồ sơ', NT: 'Nhà thầu', TT: 'Trạng thái', DRIVE: 'Tài liệu trên Drive', CHUA: 'Chưa đọc tài liệu', CHOT: 'Bạn đã kiểm tra',
  UPD_MAY: ['Căn cứ và lưu ý', 'Tài liệu trên Drive']        // cột máy ghi, không cho sửa tay ⇒ upd ghi thẳng
};

function vmAction_(p) {
  const op = wtS_(p.op) || 'stat', ss = vmBook_(p);
  if (op === 'stat') return vmStat_(ss);
  if (p._doc) return { ok: false, code: 'KEY', error: 'Cần khoá bot.' };
  if (op === 'known') return vmKnown_(ss);
  if (op === 'file') return vmFile_(ss, p);
  const lock = LockService.getDocumentLock() || LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, code: 'BUSY' };
  try {
    if (op === 'add') return vmAdd_(ss, p.rows || []);
    if (op === 'upd') return vmUpd_(ss, p.rows || []);
    if (op === 'log') return vmLog_(ss, p);
  } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
  return { ok: false, error: 'Không có lệnh ' + op };
}

function vmBook_(p) {
  if (wtS_(p.thu)) {
    const f = DriveApp.getFileById(wtS_(p.thu));
    if (f.getName().indexOf('THỬ') !== 0) throw new Error('File thử phải có tên bắt đầu bằng "THỬ".');
    return SpreadsheetApp.openById(wtS_(p.thu));
  }
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('VM_BOOK') || VM.BOOK);
}

/** tab danh mục: { sh, col:{tên cột: số thứ tự từ 0}, n: số cột, rows: giá trị từ dòng 5, last: dòng cuối có dữ liệu } */
function vmDm_(ss) {
  const sh = ss.getSheetByName(VM.DM), n = sh.getLastColumn(), h = sh.getRange(VM.HDR, 1, 1, n).getValues()[0], col = {};
  h.forEach(function (t, i) { if (t) col[String(t).trim()] = i; });
  [VM.ID, VM.NT, VM.TT, 'Chuyên khoa', 'Nhóm', 'Loại sản phẩm', 'Hãng', 'Nước'].forEach(function (t) { if (!(t in col)) throw new Error('Thiếu cột ' + t); });
  let last = sh.getLastRow(); const rows = last > VM.HDR ? sh.getRange(VM.HDR + 1, 1, last - VM.HDR, n).getValues() : [];
  while (rows.length && rows[rows.length - 1].every(function (x) { return x === ''; })) { rows.pop(); last--; }
  return { sh: sh, col: col, n: n, rows: rows, last: Math.max(last, VM.HDR) };
}

function vmMay_(ss) {
  const sh = ss.getSheetByName(VM.MAY), v = sh.getDataRange().getValues(), at = {};
  for (let i = 1; i < v.length; i++) if (v[i][0] !== '') at[String(v[i][0])] = i + 1;
  let n = 0; v[0].forEach(function (x, i) { if (x !== '') n = i + 1; });
  return { sh: sh, cols: v[0].slice(0, n), v: v, at: at, last: v.length };
}

function vmKnown_(ss) {
  const d = vmDm_(ss), c = d.col, m = vmMay_(ss), ids = [], co = {}, H = {}, L = {}, cho = [];
  d.rows.forEach(function (r) {
    const id = String(r[c[VM.ID]] || '');
    if (id) { ids.push([id, r[c[VM.NT]]]); co[id] = 1; }
    const h = String(r[c['Hãng']] || ''); if (h) { const k = h + '|' + (r[c['Nước']] || ''); H[k] = (H[k] || 0) + 1; }
    if (r[c['Loại sản phẩm']]) L[[r[c['Chuyên khoa']], r[c['Nhóm']], r[c['Loại sản phẩm']]].join('|')] = 1;
    if (id && r[c[VM.TT]] === VM.CHUA && r[c['Chuyên khoa']] !== 'Khác') cho.push([id, r[c[VM.DRIVE]] ? 1 : 0]);
  });
  Object.keys(m.at).forEach(function (id) { if (!co[id]) ids.push([id, '']); });      // dòng người dùng đã xoá: không thêm lại
  return { ok: true, ids: ids, hang: Object.keys(H).map(function (k) { const x = k.split('|'); return [x[0], x[1], H[k]]; }), loai: Object.keys(L).map(function (k) { return k.split('|'); }),
    cho: cho, thang: PropertiesService.getScriptProperties().getProperty('VM_THANG') || '' };
}

/** thư mục tài liệu của công ty: link ở cột "Tài liệu trên Drive" của 2 tab Top 20; chưa có ⇒ thư mục cùng tên cạnh file Sheet, chưa có nữa ⇒ tạo + gắn link */
function vmFolder_(ss, nt) {
  let trong = null;
  const goc = DriveApp.getFileById(ss.getId()).getParents().next(), thu = ss.getName().indexOf('THỬ') === 0;
  for (let i = 0; i < VM.TOP.length; i++) {
    const sh = ss.getSheetByName(VM.TOP[i]); if (!sh) continue;
    const h = sh.getRange(VM.HDR, 1, 1, sh.getLastColumn()).getValues()[0], a = h.indexOf(VM.NT), b = h.indexOf(VM.DRIVE); if (a < 0 || b < 0) continue;
    const v = sh.getRange(VM.HDR + 1, a + 1, Math.max(1, sh.getLastRow() - VM.HDR), 1).getValues();
    for (let r = 0; r < v.length; r++) {
      if (String(v[r][0]).trim() !== nt) continue;
      const o = sh.getRange(VM.HDR + 1 + r, b + 1), u = (o.getRichTextValue() && o.getRichTextValue().getLinkUrl()) || '', m = String(u).match(/folders\/([\w-]+)/);
      if (m && !thu) return DriveApp.getFolderById(m[1]);
      if (!m) trong = trong || o;
    }
  }
  const it = goc.getFoldersByName(nt), f = it.hasNext() ? it.next() : goc.createFolder(nt);
  if (trong) trong.setRichTextValue(vmLink_('Mở thư mục', f.getUrl()));
  return f;
}

function vmLink_(t, u) { return SpreadsheetApp.newRichTextValue().setText(t).setLinkUrl(u).build(); }

function vmFile_(ss, p) {
  const nt = wtS_(p.nt), name = wtS_(p.name).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 180);
  if (!nt || !name || !p.b64) return { ok: false, error: 'Thiếu nt / name / b64.' };
  const b = Utilities.base64Decode(p.b64); if (b.length > 35 * 1024 * 1024) return { ok: false, error: 'File quá 35 MB.' };
  const dir = vmFolder_(ss, nt), it = dir.getFilesByName(name);
  while (it.hasNext()) { const f = it.next(); if (f.getSize() === b.length) return { ok: true, id: f.getId(), url: 'https://drive.google.com/file/d/' + f.getId() + '/view', cu: 1 }; }
  const f = dir.createFile(Utilities.newBlob(b, 'application/pdf', name));
  return { ok: true, id: f.getId(), url: 'https://drive.google.com/file/d/' + f.getId() + '/view' };
}

function vmVal_(x) {      // 'dd/MM/yyyy' ⇒ số ngày của Sheet (ghi Date bị đảo ngày và tháng ở file vùng VN — CLAUDE.md 17/11/2026)
  if (x === null || x === undefined) return '';
  if (typeof x === 'object') return x.t || '';
  const m = String(x).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? Math.round((Date.UTC(+m[3], +m[2] - 1, +m[1]) - Date.UTC(1899, 11, 30)) / 864e5) : typeof x === 'string' && /^[=+]/.test(x) ? "'" + x : x;
}

function vmAdd_(ss, rows) {
  const d = vmDm_(ss), c = d.col, m = vmMay_(ss), co = {};
  d.rows.forEach(function (r) { co[String(r[c[VM.ID]])] = 1; }); Object.keys(m.at).forEach(function (id) { co[id] = 1; });
  const moi = rows.filter(function (r) { const id = String(r[VM.ID] || ''); if (!id || co[id]) return false; co[id] = 1; return true; });
  if (!moi.length) return { ok: true, n: 0, bo: rows.length };
  const lech = Object.keys(moi[0]).filter(function (t) { return !(t in c); }); if (lech.length) return { ok: false, error: 'Sheet không có cột: ' + lech.join(', ') };
  const from = d.last + 1, k = moi.length, sh = d.sh; if (sh.getMaxRows() < from + k - 1) sh.insertRowsAfter(sh.getMaxRows(), from + k - 1 - sh.getMaxRows());
  const rg = sh.getRange(from, 1, k, d.n), mau = sh.getRange(VM.HDR + 1, 1, 1, d.n);
  // định dạng lấy theo dòng đầu bảng. Không dùng copyTo: lỗi khi người dùng đang lọc ẩn dòng
  const lap = function (g) { const x = mau[g]()[0]; return moi.map(function () { return x; }); };
  rg.setFontFamilies(lap('getFontFamilies')).setFontSizes(lap('getFontSizes')).setFontColors(lap('getFontColors')).setFontWeights(lap('getFontWeights')).setBackgrounds(lap('getBackgrounds'))
    .setHorizontalAlignments(lap('getHorizontalAlignments')).setVerticalAlignments(lap('getVerticalAlignments')).setWraps(lap('getWraps')).setNumberFormats(lap('getNumberFormats'))
    .setDataValidations(lap('getDataValidations')).setBorder(null, null, true, null, null, true, '#E0E3E6', SpreadsheetApp.BorderStyle.SOLID);
  rg.setValues(moi.map(function (r) { const v = new Array(d.n).fill(''); Object.keys(r).forEach(function (t) { v[c[t]] = t === VM.ID ? "'" + r[t] : vmVal_(r[t]); }); return v; }));
  moi.forEach(function (r, i) { Object.keys(r).forEach(function (t) { const x = r[t]; if (x && typeof x === 'object' && x.u) sh.getRange(from + i, c[t] + 1).setRichTextValue(vmLink_(x.t, x.u)).setFontColor('#1F5F99'); }); });
  m.sh.insertRowsAfter(m.sh.getMaxRows(), Math.max(0, m.last + k - m.sh.getMaxRows()) || 1);
  m.sh.getRange(m.last + 1, 1, k, m.cols.length).setValues(moi.map(function (r) { return m.cols.map(function (t, i) { return i ? vmVal_(r[t]) : "'" + r[VM.ID]; }); }));
  const loi = vmNoi_(sh, from + k - 1, c);
  return { ok: true, n: k, bo: rows.length - k, from: from, loi: loi || undefined };
}

/** nới bộ lọc + định dạng có điều kiện xuống tới dòng cuối (giữ điều kiện lọc đang đặt) */
function vmNoi_(sh, last, c) {
  try {
    const f = sh.getFilter();
    if (f && f.getRange().getLastRow() < last) {
      const g = f.getRange(), K = {}; for (let j = 1; j <= g.getNumColumns(); j++) { const x = f.getColumnFilterCriteria(g.getColumn() + j - 1); if (x) K[g.getColumn() + j - 1] = x.copy(); }
      f.remove(); const n = sh.getRange(g.getRow(), g.getColumn(), last - g.getRow() + 1, g.getNumColumns()).createFilter();
      Object.keys(K).forEach(function (j) { n.setColumnFilterCriteria(+j, K[j]); });
    }
    const R = sh.getConditionalFormatRules(); let doi = false;
    const S = R.map(function (r) {
      const g = r.getRanges(); if (!g.some(function (x) { return x.getRow() === VM.HDR + 1 && x.getLastRow() < last; })) return r;
      doi = true; return r.copy().setRanges(g.map(function (x) { return x.getRow() === VM.HDR + 1 ? sh.getRange(x.getRow(), x.getColumn(), last - VM.HDR, x.getNumColumns()) : x; })).build();
    });
    if (doi) sh.setConditionalFormatRules(S);
    return '';
  } catch (e) { return String(e.message || e); }
}

function vmUpd_(ss, rows) {
  const d = vmDm_(ss), c = d.col, m = vmMay_(ss), at = {}; let n = 0, giu = 0, o = 0;
  d.rows.forEach(function (r, i) { const id = String(r[c[VM.ID]] || ''); if (id) at[id] = i; });
  const nz = function (x) { return x === null || x === undefined ? '' : typeof x === 'string' ? x.trim() : x; };
  rows.forEach(function (r) {
    const id = String(r[VM.ID] || ''), i = at[id]; if (i === undefined || !m.at[id]) return;
    const cu = d.rows[i], mr = m.at[id], mv = m.v[mr - 1]; if (cu[c[VM.TT]] === VM.CHOT) { giu++; return; }
    n++;
    Object.keys(r).forEach(function (t) {
      if (t === VM.ID || !(t in c)) return;
      const j = m.cols.indexOf(t), x = r[t], cell = d.sh.getRange(VM.HDR + 1 + i, c[t] + 1);
      if (j < 0) { if (VM.UPD_MAY.indexOf(t) < 0) return; if (x && x.u) cell.setRichTextValue(vmLink_(x.t, x.u)).setFontColor('#1F5F99'); else cell.setValue(vmVal_(x)); return; }
      const nay = nz(cu[c[t]]), may = nz(mv[j]);
      if (nay !== may && nay !== nz(x)) { giu++; return; }       // người dùng đã sửa ô này
      if (nay !== nz(x)) { cell.setValue(vmVal_(x)); o++; }
      m.sh.getRange(mr, j + 1).setValue(vmVal_(x));
    });
  });
  return { ok: true, n: n, o: o, giu: giu };
}

function vmLog_(ss, p) {
  const sh = ss.getSheetByName(VM.NK), v = sh.getRange(1, 1, sh.getLastRow(), 1).getValues(), s = vmStat_(ss); let r = v.length;
  while (r > VM.HDR && v[r - 1][0] === '') r--;
  const g = sh.getRange(r + 1, 1, 1, 6), mau = r > VM.HDR ? sh.getRange(r, 1, 1, 6) : null;
  g.setValues([[vmVal_(Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy')), wtS_(p.text), s.dong, Number(p.moi) || 0, s.daDoc, Number(p.giu) || 0]]);
  if (mau) g.setFontFamilies(mau.getFontFamilies()).setFontSizes(mau.getFontSizes()).setNumberFormats(mau.getNumberFormats()).setHorizontalAlignments(mau.getHorizontalAlignments()).setVerticalAlignments(mau.getVerticalAlignments()).setWraps(mau.getWraps());
  if (/^\d{4}-\d{2}$/.test(wtS_(p.thang)) && !wtS_(p.thu)) PropertiesService.getScriptProperties().setProperty('VM_THANG', wtS_(p.thang));
  return { ok: true, row: r + 1, stat: s };
}

function vmStat_(ss) {
  const d = vmDm_(ss), c = d.col, m = vmMay_(ss), o = { ok: true, ten: ss.getName(), dong: 0, coMa: 0, daDoc: 0, chuaDoc: 0, khac: 0, coDrive: 0, may: Object.keys(m.at).length };
  d.rows.forEach(function (r) {
    if (!r[c[VM.NT]]) return; o.dong++; if (r[c[VM.ID]]) o.coMa++; if (r[c[VM.DRIVE]]) o.coDrive++;
    if (r[c['Chuyên khoa']] === 'Khác') o.khac++; else if (r[c[VM.TT]] === VM.CHUA) o.chuaDoc++; else o.daDoc++;
  });
  o.thang = PropertiesService.getScriptProperties().getProperty('VM_THANG') || ''; return o;
}
