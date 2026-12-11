/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════
 *  RH_MarketComp.gs — KHO NGHIÊN CỨU ĐỐI THỦ "Market Competition" (11/12/2026, HUB v3.78, người dùng yêu cầu; v3.79 12/12/2026: nghiên cứu NHÀ THẦU (Mã nhóm NT) + cổng độ sâu audit ⇒ mã DEPTH)
 *  App Tender Result ▸ Đối thủ: chọn nhóm sản phẩm ⇒ hãng ⇒ hồ sơ cạnh tranh + nút "Cập nhật nghiên cứu".
 *  Nghiên cứu do PHIÊN CLAUDE (Routine, gói thuê bao của người dùng — không gọi API trả phí) làm theo
 *  docs/market-competition.md; máy chủ này chỉ: xếp hàng chờ, mở phiên (/fire), nhận tiến độ, nhận kết quả,
 *  lưu hình ảnh / tài liệu sản phẩm vào Drive, trả kết quả cho app.
 *
 *  Drive "Market Competition" (Script Property MC_ROOT; tự tạo lần đầu, Admin đổi sang thư mục Shared drive bằng mcSetup root=<id>):
 *      <Chuyên khoa> ▸ <Hãng> ▸ <Nhóm sản phẩm> ▸ Hình ảnh · Tài liệu · nghien-cuu <ngày giờ>.json
 *  Sổ "Market Competition · Danh mục nghiên cứu" (MC_BOOK) ▸ tab NGHIÊN CỨU: 1 dòng / nhóm sản phẩm × hãng.
 *
 *  Lệnh (đi thẳng ở doGet / doPost, tiền tố mc):
 *    App (phiên email công ty tk):  mcList · mcReq {g, gname, sp, brand} · mcGet {g, brand} · mcSetup (Admin: rtUrl, rtToken, root)
 *    Phiên nghiên cứu (key = 8 ký tự cuối Script ID):  mcStep {id, step, pct, session} · mcFolder {id} · mcFile {id, kind, name, b64, mime, src}
 *                                                      mcPut {id, data | file = id file JSON trên Drive} · mcFail {id, error} · mcStatus · mcNext
 *  LUẬT: mọi dữ kiện trong kết quả phải có đường dẫn nguồn (src = URL) — mcPut từ chối (code SRC) và trả danh sách mục thiếu.
 *  Chạy cùng lúc tối đa MC.MAX_RUN phiên; phiên không báo tiến độ quá MC.STALE_MIN phút ⇒ "Quá giờ" (mcTick_ trong hwWarm).
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════ */
var MC = {
  ROOT: 'Market Competition', BOOK: 'Market Competition · Danh mục nghiên cứu', TAB: 'NGHIÊN CỨU', MAX_RUN: 2, STALE_MIN: 150,
  SP: { mat: 'Nhãn khoa', rang: 'Nha khoa', ngoai: 'Ngoại khoa', nt: 'Nhà thầu' },
  ST: { WAIT: 'Chờ', RUN: 'Đang chạy', DONE: 'Xong', FAIL: 'Lỗi', STALE: 'Quá giờ' },
  COLS: ['ID', 'Chuyên khoa', 'Mã nhóm', 'Nhóm sản phẩm', 'Hãng', 'Trạng thái', 'Bước', 'Phần trăm', 'Người yêu cầu', 'Yêu cầu lúc', 'Bắt đầu', 'Cập nhật',
         'Xong lúc', 'Thư mục', 'File dữ liệu', 'Tóm tắt', 'Số nguồn', 'Lỗi', 'Phiên'],
  // mục dữ kiện trong kết quả: mỗi phần tử phải có src (URL) hoặc src[] không rỗng
  FACTS: ['profile.dist', 'products', 'compare', 'general', 'losses', 'wins', 'weak', 'suggest', 'timeline', 'images', 'docs'],
  // ★ v3.79 — nghiên cứu NHÀ THẦU (Mã nhóm = NT): hồ sơ công ty về thầu
  NT: 'NT', FACTS_NT: ['profile.people', 'profile.contacts', 'brands', 'groups', 'customers', 'rivals', 'wins', 'losses', 'years', 'timeline', 'news', 'docs', 'images'],
  WHY_MIN: 20, SHEET_ROWS: 400   // số ký tự tối thiểu của 1 lý do bỏ bước (audit.skipped)
};

function mcRoute_(action, p) {
  try {
    switch (action) {
      case 'mcList':   return mcList_(p);
      case 'mcReq':    return mcReq_(p);
      case 'mcGet':    return mcGet_(p);
      case 'mcSetup':  return mcSetup_(p);
      case 'mcStep':   return mcStep_(p);
      case 'mcFolder': return mcFolderApi_(p);
      case 'mcFile':   return mcFile_(p);
      case 'mcPut':    return mcPut_(p);
      case 'mcFail':   return mcFail_(p);
      case 'mcStatus': return mcStatus_(p);
      case 'mcNext':   return mcKey_(p) ? mcKick_() : { ok: false, code: 'KEY', error: 'Sai khoá.' };
    }
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

function mcKey_(p) { return hubNorm(p.key) === ScriptApp.getScriptId().slice(-8); }
function mcWho_(p) { var r = (typeof dyRhCheck_ === 'function') ? dyRhCheck_(p.tk) : rhCheck(p.tk); return r.err ? null : r.u; }
function mcNow_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'); }
function mcP_() { return PropertiesService.getScriptProperties(); }
function mcS_(v) { return v == null ? '' : String(v).trim(); }
function mcNk_(s) { return mcS_(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim(); }
function mcUrlOk_(u) { return /^https?:\/\/[^\s]+\.[^\s]+/i.test(mcS_(u)); }
function mcSafeName_(s) { return mcS_(s).replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').slice(0, 90) || 'Chưa đặt tên'; }

/* ── Drive ── */
function mcRoot_() {
  var P = mcP_(), id = P.getProperty('MC_ROOT');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var f2 = DriveApp.createFolder(MC.ROOT); P.setProperty('MC_ROOT', f2.getId()); return f2;
}
function mcSub_(parent, name) { var it = parent.getFoldersByName(name); while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; } return parent.createFolder(name); }
function mcDirs_(o) {   // o = dòng nghiên cứu
  var sp = MC.SP[o.sp] || o.sp || 'Khác', brand = mcSub_(mcSub_(mcRoot_(), mcSafeName_(sp)), mcSafeName_(o.brand)), prod = mcSub_(brand, mcSafeName_(o.gname || o.g));
  return { prod: prod, img: mcSub_(prod, 'Hình ảnh'), doc: mcSub_(prod, 'Tài liệu') };
}

/* ── sổ ── */
function mcBook_() {
  var P = mcP_(), id = P.getProperty('MC_BOOK'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) { ss = SpreadsheetApp.create(MC.BOOK); P.setProperty('MC_BOOK', ss.getId()); try { DriveApp.getFileById(ss.getId()).moveTo(mcRoot_()); } catch (e) {} }
  var sh = ss.getSheetByName(MC.TAB);
  if (!sh) { sh = ss.getSheets()[0]; sh.setName(MC.TAB); }
  if (sh.getLastRow() < 1 || mcS_(sh.getRange(1, 1).getValue()) !== MC.COLS[0]) {
    sh.getRange(1, 1, 1, MC.COLS.length).setValues([MC.COLS]).setFontWeight('bold'); sh.setFrozenRows(1);
    sh.getRange(2, 1, Math.max(1, sh.getMaxRows() - 1), MC.COLS.length).setNumberFormat('@');
  }
  return sh;
}
function mcRows_(sh) {
  var n = sh.getLastRow(); if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, MC.COLS.length).getDisplayValues().map(function (r, i) {
    return { row: i + 2, id: r[0], sp: mcSpKey_(r[1]), g: r[2], gname: r[3], brand: r[4], st: r[5], step: r[6], pct: +r[7] || 0, by: r[8], reqAt: r[9], startAt: r[10], upAt: r[11],
             doneAt: r[12], dir: r[13], file: r[14], sum: r[15], nsrc: +r[16] || 0, err: r[17], ses: r[18] };
  }).filter(function (o) { return o.id; });
}
function mcSpKey_(name) { for (var k in MC.SP) if (MC.SP[k] === name) return k; return name; }
function mcSet_(sh, row, o) {   // o: {cột (tên trong MC.COLS): giá trị}
  for (var k in o) { var c = MC.COLS.indexOf(k); if (c >= 0) sh.getRange(row, c + 1).setValue("'" + mcS_(o[k]).slice(0, 4000)).setNumberFormat('@'); }
  try { CacheService.getScriptCache().remove('mc_list'); } catch (e) {}
}
function mcFind_(rows, id) { for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return rows[i]; return null; }
function mcActive_(on) { mcP_().setProperty('MC_ACTIVE', on ? '1' : '0'); }
function mcPub_(o) { return { id: o.id, sp: o.sp, g: o.g, gname: o.gname, brand: o.brand, st: o.st, step: o.step, pct: o.pct, by: o.by, reqAt: o.reqAt, startAt: o.startAt, upAt: o.upAt,
                              doneAt: o.doneAt, dir: o.dir, has: !!o.file, sum: o.sum, nsrc: o.nsrc, err: o.err, ses: o.ses }; }

/* ── app ── */
function mcList_(p) {
  var u = mcWho_(p); if (!u) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' };
  var c = CacheService.getScriptCache(), s = c.get('mc_list'), items;
  if (s) items = JSON.parse(s); else { items = mcRows_(mcBook_()).map(mcPub_); try { c.put('mc_list', JSON.stringify(items), 30); } catch (e) {} }
  var P = mcP_();
  return { ok: true, items: items, rt: !!(P.getProperty('MC_RT_URL') && P.getProperty('MC_RT_TOKEN')), admin: !!u.admin, max: MC.MAX_RUN, now: mcNow_() };
}

function mcReq_(p) {
  var u = mcWho_(p); if (!u) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' };
  var g = mcS_(p.g).slice(0, 40), brand = mcS_(p.brand).slice(0, 80), gname = mcS_(p.gname).slice(0, 80), sp = mcS_(p.sp).slice(0, 12);
  if (!g || !brand) return { ok: false, error: 'Thiếu nhóm sản phẩm hoặc hãng.' };
  if (g !== MC.NT && /^mani\b/i.test(brand)) return { ok: false, error: 'Chỉ nghiên cứu hãng cạnh tranh.' };
  var lock = LockService.getScriptLock(); if (!lock.tryLock(12000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận, vui lòng thử lại sau ít giây.' };
  var item;
  try {
    var sh = mcBook_(), rows = mcRows_(sh), key = g + '|' + mcNk_(brand), o = null;
    for (var i = 0; i < rows.length; i++) if (rows[i].g + '|' + mcNk_(rows[i].brand) === key) { o = rows[i]; break; }
    if (o && (o.st === MC.ST.WAIT || o.st === MC.ST.RUN)) return { ok: true, dup: true, item: mcPub_(o) };
    var by = mcS_(u.pic || u.local).slice(0, 40), now = mcNow_();
    if (o) mcSet_(sh, o.row, { 'Trạng thái': MC.ST.WAIT, 'Bước': 'Trong hàng chờ', 'Phần trăm': 0, 'Người yêu cầu': by, 'Yêu cầu lúc': now, 'Bắt đầu': '', 'Cập nhật': now, 'Lỗi': '', 'Phiên': '' });
    else {
      var id = 'MC' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
      sh.appendRow([id, MC.SP[sp] || sp, g, gname, brand, MC.ST.WAIT, 'Trong hàng chờ', '0', by, now, '', now, '', '', '', '', '', '', ''].map(function (v) { return "'" + v; }));
      sh.getRange(sh.getLastRow(), 1, 1, MC.COLS.length).setNumberFormat('@');
    }
    try { CacheService.getScriptCache().remove('mc_list'); } catch (e) {}
    mcActive_(true);
  } finally { lock.releaseLock(); }
  var k = mcKick_();
  var rows2 = mcRows_(mcBook_()), key2 = g + '|' + mcNk_(brand);
  for (var j = 0; j < rows2.length; j++) if (rows2[j].g + '|' + mcNk_(rows2[j].brand) === key2) item = mcPub_(rows2[j]);
  try { hubLog('INFO', 'mcReq', mcS_(u.pic || u.local) + ' · ' + g + ' · ' + brand, ''); } catch (e) {}
  return { ok: true, item: item, kick: k };
}

function mcGet_(p) {
  var u = mcWho_(p); if (!u) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' };
  var g = mcS_(p.g), bk = mcNk_(p.brand), rows = mcRows_(mcBook_()), o = null;
  for (var i = 0; i < rows.length; i++) if (rows[i].g === g && mcNk_(rows[i].brand) === bk) { o = rows[i]; break; }
  if (!o) return { ok: true, none: true };
  if (!o.file) return { ok: true, item: mcPub_(o), data: null };
  var c = CacheService.getScriptCache(), ck = 'mc_d_' + o.file, s = c.get(ck);
  if (!s) { try { s = DriveApp.getFileById(o.file).getBlob().getDataAsString(); if (s.length < 95000) c.put(ck, s, 1800); } catch (e) { return { ok: true, item: mcPub_(o), data: null, error: 'Không đọc được file kết quả.' }; } }
  var d = null; try { d = JSON.parse(s); } catch (e2) {}
  return { ok: true, item: mcPub_(o), data: d };
}

function mcSetup_(p) {
  var u = mcWho_(p), byKey = mcKey_(p);
  if (!byKey && !(u && u.admin)) return { ok: false, code: 'ADMIN', error: 'Chỉ Admin thiết lập được.' };
  var P = mcP_(), msg = [], url = mcS_(p.rtUrl), tok = mcS_(p.rtToken), root = mcS_(p.root);
  if (url || tok) {
    if (!/^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/[\w-]+\/fire$/.test(url) || !tok) return { ok: false, error: 'Cần đủ Fire URL (api.anthropic.com/…/fire) và token của Routine.' };
    P.setProperty('MC_RT_URL', url); P.setProperty('MC_RT_TOKEN', tok); msg.push('Đã lưu Routine nghiên cứu đối thủ.');
  }
  if (p.rm === 'rt') { P.deleteProperty('MC_RT_URL'); P.deleteProperty('MC_RT_TOKEN'); msg.push('Đã gỡ Routine.'); }
  if (root) { try { var f = DriveApp.getFolderById(root); P.setProperty('MC_ROOT', f.getId()); msg.push('Thư mục gốc: ' + f.getName()); } catch (e) { return { ok: false, error: 'Không mở được thư mục Drive này (tài khoản chạy máy chủ cần quyền sửa).' }; } }
  var r = mcRoot_();
  return { ok: true, msg: msg.join(' '), rt: !!(P.getProperty('MC_RT_URL') && P.getProperty('MC_RT_TOKEN')), root: r.getUrl(), book: mcBook_().getParent().getUrl() };   // token KHÔNG bao giờ trả về
}

/* ── mở phiên nghiên cứu ── */
function mcKick_() {
  var P = mcP_(), url = P.getProperty('MC_RT_URL'), tok = P.getProperty('MC_RT_TOKEN');
  var lock = LockService.getScriptLock(); if (!lock.tryLock(12000)) return { ok: false, code: 'BUSY' };
  var out = { ok: true, started: [], run: 0, wait: 0 };
  try {
    var sh = mcBook_(), rows = mcRows_(sh);
    out.run = rows.filter(function (o) { return o.st === MC.ST.RUN; }).length;
    var q = rows.filter(function (o) { return o.st === MC.ST.WAIT; }).sort(function (a, b) { return a.reqAt < b.reqAt ? -1 : 1; });
    out.wait = q.length;
    if (!url || !tok) { out.noRoutine = true; mcActive_(out.run + out.wait > 0); return out; }
    while (q.length && out.run < MC.MAX_RUN) {
      var o = q.shift(), now = mcNow_();
      var nt = o.g === MC.NT;
      var text = 'MMH Market Competition — ' + (nt ? 'nghiên cứu NHÀ THẦU' : 'nghiên cứu đối thủ') + ' theo yêu cầu từ app Tender Result (' + o.by + '): ' +
        JSON.stringify({ id: o.id, kind: nt ? 'vendor' : 'brand', sp: o.sp, g: o.g, gname: o.gname, brand: o.brand }) +
        '. Làm đúng và ĐỦ theo docs/market-competition.md của kho mmh-backend (' + (nt ? 'mục 7 — nhà thầu' : 'mục 4 — hãng') + '): báo tiến độ từng bước (mcStep), mọi dữ kiện kèm đường dẫn nguồn, ' +
        'lấy dữ liệu nhà thầu tham dự / lý do trượt / hồ sơ gói bằng lệnh botComp, lưu hình ảnh và tài liệu (mcFile), gửi kết quả kèm audit (mcPut). Máy chủ từ chối kết quả thiếu bước (mã DEPTH). ' +
        'Không hỏi lại người dùng; thiếu dữ liệu thì ghi rõ "chưa tìm thấy".';
      var fr = drFire_(url, tok, text);
      if (fr.code >= 300) { mcSet_(sh, o.row, { 'Trạng thái': MC.ST.FAIL, 'Bước': '', 'Cập nhật': now, 'Lỗi': 'Không mở được phiên nghiên cứu (mã ' + fr.code + '). Admin kiểm tra lại Routine.' }); out.fireErr = fr.code; break; }
      mcSet_(sh, o.row, { 'Trạng thái': MC.ST.RUN, 'Bước': 'Đã mở phiên nghiên cứu, đang chuẩn bị', 'Phần trăm': 2, 'Bắt đầu': now, 'Cập nhật': now, 'Phiên': (fr.json && fr.json.claude_code_session_url) || '' });
      out.started.push(o.id); out.run++; out.wait--;
    }
    mcActive_(out.run + out.wait > 0);
  } finally { lock.releaseLock(); }
  return out;
}

/* ── phiên nghiên cứu báo về ── */
function mcJob_(p) {
  if (!mcKey_(p)) return { err: { ok: false, code: 'KEY', error: 'Sai khoá.' } };
  var sh = mcBook_(), o = mcFind_(mcRows_(sh), mcS_(p.id));
  if (!o) return { err: { ok: false, code: 'ID', error: 'Không có yêu cầu nghiên cứu ' + mcS_(p.id) + '.' } };
  return { sh: sh, o: o };
}
function mcStep_(p) {
  var j = mcJob_(p); if (j.err) return j.err;
  var set = { 'Trạng thái': MC.ST.RUN, 'Bước': mcS_(p.step).slice(0, 160), 'Phần trăm': Math.max(0, Math.min(99, +p.pct || 0)), 'Cập nhật': mcNow_() };
  if (!j.o.startAt) set['Bắt đầu'] = set['Cập nhật'];
  if (mcS_(p.session)) set['Phiên'] = mcS_(p.session).slice(0, 300);
  mcSet_(j.sh, j.o.row, set); mcActive_(true);
  return { ok: true, id: j.o.id };
}
function mcFolderApi_(p) {
  var j = mcJob_(p); if (j.err) return j.err;
  var d = mcDirs_(j.o); mcSet_(j.sh, j.o.row, { 'Thư mục': d.prod.getUrl() });
  return { ok: true, prod: { id: d.prod.getId(), url: d.prod.getUrl() }, img: { id: d.img.getId(), url: d.img.getUrl() }, doc: { id: d.doc.getId(), url: d.doc.getUrl() } };
}
function mcFile_(p) {
  var j = mcJob_(p); if (j.err) return j.err;
  var kind = p.kind === 'doc' ? 'doc' : p.kind === 'out' ? 'out' : 'img', src = mcS_(p.src), b64 = mcS_(p.b64);
  if (kind !== 'out' && !mcUrlOk_(src)) return { ok: false, code: 'SRC', error: 'Thiếu đường dẫn nguồn (src) của tệp.' };
  if (!b64) return { ok: false, error: 'Thiếu nội dung tệp (b64).' };
  if (b64.length > 28e6) return { ok: false, error: 'Tệp quá lớn (tối đa khoảng 20 MB).' };
  var d = mcDirs_(j.o), name = mcSafeName_(p.name || (kind === 'doc' ? 'tai-lieu' : kind === 'out' ? 'ket-qua.xlsx' : 'hinh-anh'));
  /* ★ v3.80 — kind=out: tệp KẾT QUẢ do phiên nghiên cứu tự dựng (Excel so sánh đầy đủ, JSON kết quả lớn) ⇒ thư mục của hãng × nhóm, không cần src */
  if (kind === 'out') {
    var oldO = d.prod.getFilesByName(name); while (oldO.hasNext()) { try { oldO.next().setTrashed(true); } catch (e) {} }
    var fo = d.prod.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mcS_(p.mime) || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name));
    var sh0 = false; try { fo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); sh0 = true; } catch (e3) {}
    mcSet_(j.sh, j.o.row, { 'Cập nhật': mcNow_(), 'Thư mục': d.prod.getUrl() });
    return { ok: true, id: fo.getId(), url: 'https://drive.google.com/uc?export=download&id=' + fo.getId(), view: fo.getUrl(), shared: sh0, name: name };
  }
  var dir = kind === 'doc' ? d.doc : d.img;
  var old = dir.getFilesByName(name); while (old.hasNext()) { try { old.next().setTrashed(true); } catch (e) {} }
  var f = dir.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mcS_(p.mime) || (kind === 'doc' ? 'application/pdf' : 'image/jpeg'), name));
  try { f.setDescription('Nguồn: ' + src + (mcS_(p.note) ? ' · ' + mcS_(p.note).slice(0, 300) : '')); } catch (e) {}
  var shared = false; try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); shared = true; } catch (e2) {}
  if (!j.o.dir) mcSet_(j.sh, j.o.row, { 'Thư mục': d.prod.getUrl() });
  mcSet_(j.sh, j.o.row, { 'Cập nhật': mcNow_() });
  return { ok: true, id: f.getId(), url: kind === 'img' ? 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1000' : f.getUrl(), view: f.getUrl(), shared: shared, src: src };
}

/* kiểm tra: mọi dữ kiện có nguồn */
function mcHasSrc_(x) { if (!x || typeof x !== 'object') return false; var s = x.src; if (Array.isArray(s)) return s.length > 0 && s.every(mcUrlOk_); return mcUrlOk_(s); }
function mcCheck_(d, nt) {
  var miss = [], n = 0, urls = {};
  var take = function (x) { var s = x && x.src; (Array.isArray(s) ? s : [s]).forEach(function (u) { if (mcUrlOk_(u)) urls[mcS_(u)] = 1; }); };
  var walk = function (arr, path) { if (!Array.isArray(arr)) return; arr.forEach(function (x, i) { n++; if (!mcHasSrc_(x)) { if (miss.length < 40) miss.push(path + '[' + i + ']'); } else take(x);
    if (x && Array.isArray(x.specs)) walk(x.specs, path + '[' + i + '].specs'); if (x && Array.isArray(x.rows)) walk(x.rows, path + '[' + i + '].rows'); }); };
  (nt ? MC.FACTS_NT : MC.FACTS).forEach(function (k) { var v = d, ps = k.split('.'); for (var i = 0; i < ps.length && v; i++) v = v[ps[i]]; walk(v, k); });
  if (d.profile && typeof d.profile === 'object') { n++; if (!mcHasSrc_(d.profile)) miss.push('profile'); else take(d.profile); }
  return { n: n, miss: miss, urls: Object.keys(urls).length };
}
/* ★ v3.79 — cổng ĐỘ SÂU: kết quả phải kèm audit (đã làm những bước nào, bao nhiêu). Bước bỏ qua phải có lý do ≥ MC.WHY_MIN ký tự trong audit.skipped. */
function mcDepth_(d, nt) {
  var a = d.audit, miss = [], num = function (k) { return a && typeof a[k] === 'number' && isFinite(a[k]) ? a[k] : null; };
  if (!a || typeof a !== 'object') return ['audit (xem mẫu trong docs/market-competition.md)'];
  var sk = (a.skipped && typeof a.skipped === 'object') ? a.skipped : {}, why = function (k) { return mcS_(sk[k]).length >= MC.WHY_MIN; };
  var need = function (k, min, label) { var v = num(k); if (v === null) { miss.push('audit.' + k + ' (' + label + ') chưa có số'); return; } if (v < min && !why(k)) miss.push('audit.' + k + ' = ' + v + ' (' + label + ', cần ≥ ' + min + ' hoặc ghi lý do ở audit.skipped.' + k + ')'); };
  var len = function (k) { return Array.isArray(d[k]) ? d[k].length : 0; };
  if (nt) {
    need('bid_lots', 1, 'số phần nhà thầu đã dự, lấy bằng botComp op=vendor'); need('lots_read', 3, 'số gói đã xem chi tiết đối thủ cùng dự bằng botComp op=lots'); need('web_pages', 2, 'số trang web đã mở đọc về công ty');
    if ((num('win_lots') || 0) > 0 && !len('wins')) miss.push('wins trống dù audit.win_lots > 0');
    if ((num('lose_lots') || 0) > 0 && !len('losses') && !why('losses')) miss.push('losses trống dù audit.lose_lots > 0');
    if (!len('groups') && !why('groups')) miss.push('groups (tỉ trọng theo nhóm hàng) trống');
    if (mcOutN_(d) < 1 && !why('files')) miss.push('files (file Excel hồ sơ nhà thầu, lưu bằng mcFile kind=out) chưa có');
  } else {
    need('kqtt_rows', 1, 'số dòng hàng hóa trúng thầu của hãng đã đọc'); need('site_pages', 3, 'số trang website hãng / FDA / catalogue đã MỞ ĐỌC nguyên văn');
    need('bid_lots', 1, 'số phần nhà phân phối của hãng đã dự, lấy bằng botComp op=vendor'); need('hsmt_docs', 1, 'số tài liệu HSMT / báo cáo đánh giá đã đọc chữ');
    need('images', 1, 'số hình ảnh sản phẩm đã lưu bằng mcFile'); need('docs', 1, 'số catalogue / IFU đã lưu bằng mcFile');
    if (!mcS_(a.mani_src)) miss.push('audit.mani_src (thông số MANI lấy từ đâu: library | wiki)');
    if (!len('compare') && !why('compare')) miss.push('compare (so sánh theo mã) trống');
    if (mcOutN_(d) < 1 && !why('files')) miss.push('files (file Excel so sánh đầy đủ theo bước 8 của kỹ năng mmh-competitor-compare, lưu bằng mcFile kind=out) chưa có');
    if (len('sheets') < 6 && !why('sheets')) miss.push('sheets (các bảng chi tiết = các tab của file Excel, để app hiển thị) mới có ' + len('sheets') + ', cần ≥ 6');
    if ((num('lose_lots') || 0) > 0 && !len('losses') && !why('losses')) miss.push('losses trống dù audit.lose_lots > 0');
  }
  return miss;
}
function mcOutN_(d) { return (Array.isArray(d.files) ? d.files : []).filter(function (x) { return x && /^https:\/\/drive\.google\.com\//.test(mcS_(x.url)); }).length; }
/* bảng chi tiết: gọn lại để app tải nhanh (file Excel giữ đủ dòng) */
function mcSheets_(d) {
  if (!Array.isArray(d.sheets)) return;
  d.sheets = d.sheets.slice(0, 16).filter(function (t) { return t && Array.isArray(t.head) && Array.isArray(t.rows); }).map(function (t) {
    var n = t.rows.length, cut = function (v) { return (typeof v === 'number' && isFinite(v)) ? v : mcS_(v).slice(0, 600); };
    return { name: mcS_(t.name).slice(0, 60), title: mcS_(t.title).slice(0, 160), note: mcS_(t.note).slice(0, 400), head: t.head.slice(0, 20).map(function (v) { return mcS_(v).slice(0, 80); }),
             rows: t.rows.slice(0, MC.SHEET_ROWS).map(function (r) { return (Array.isArray(r) ? r : [r]).slice(0, 20).map(cut); }), total: n };
  });
}
function mcPut_(p) {
  var j = mcJob_(p); if (j.err) return j.err;
  var raw = mcS_(p.data);
  if (!raw && mcS_(p.file)) { try { raw = DriveApp.getFileById(mcS_(p.file)).getBlob().getDataAsString(); } catch (e0) { return { ok: false, code: 'FILE', error: 'Không đọc được file kết quả trên Drive (tài khoản chạy máy chủ cần quyền xem).' }; } }   // dự phòng: phiên nghiên cứu không gọi thẳng được máy chủ ⇒ tạo file JSON trong thư mục sản phẩm rồi báo id
  var d; try { d = JSON.parse(raw); } catch (e) { return { ok: false, code: 'JSON', error: 'Kết quả không phải JSON hợp lệ.' }; }
  if (!d || typeof d !== 'object' || !mcS_(d.summary)) return { ok: false, code: 'SHAPE', error: 'Thiếu summary. Xem mẫu trong docs/market-competition.md.' };
  var nt = j.o.g === MC.NT, ck = mcCheck_(d, nt);
  if (!ck.n) return { ok: false, code: 'SHAPE', error: 'Kết quả chưa có dữ kiện nào (products, compare, losses…).' };
  if (ck.miss.length) return { ok: false, code: 'SRC', error: 'Có ' + ck.miss.length + ' mục thiếu đường dẫn nguồn (src phải là URL). Bổ sung rồi gửi lại.', missing: ck.miss };
  var dm = mcDepth_(d, nt);
  if (dm.length) return { ok: false, code: 'DEPTH', error: 'Nghiên cứu chưa đủ bước (' + dm.length + ' mục). Làm tiếp các bước còn thiếu rồi gửi lại; bước không làm được phải ghi lý do cụ thể ở audit.skipped.', missing: dm };
  mcSheets_(d);
  d.kind = nt ? 'vendor' : 'brand';
  d.v = d.v || 1; d.id = j.o.id; d.g = j.o.g; d.gname = j.o.gname; d.brand = j.o.brand; d.sp = j.o.sp; d.at = mcNow_();
  var dirs = mcDirs_(j.o), f = dirs.prod.createFile('nghien-cuu ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd-HHmm') + '.json', JSON.stringify(d), 'application/json');
  mcSet_(j.sh, j.o.row, { 'Trạng thái': MC.ST.DONE, 'Bước': 'Hoàn thành', 'Phần trăm': 100, 'Cập nhật': d.at, 'Xong lúc': d.at, 'Thư mục': dirs.prod.getUrl(), 'File dữ liệu': f.getId(),
                          'Tóm tắt': mcS_(d.summary).slice(0, 600), 'Số nguồn': ck.urls, 'Lỗi': '' });
  if (j.o.file) { try { CacheService.getScriptCache().remove('mc_d_' + j.o.file); } catch (e) {} }
  try { if (j.o.by) rhnSheet_().appendRow(['N' + hubFmt(new Date(), 'yyMMddHHmmss') + Math.floor(Math.random() * 900 + 100), new Date(), j.o.by, 'Tender Result', 'research',
    'Đã xong nghiên cứu ' + j.o.brand + ' · ' + (j.o.gname || j.o.g), mcS_(d.summary).slice(0, 300), 'https://manimedicalhanoi.github.io/Tender-Result/kqtt/#' + (nt ? 'nt=' + encodeURIComponent(j.o.brand) : 'cp=' + encodeURIComponent(j.o.g + '|' + j.o.brand)), 'Hệ thống', '', j.o.id, '']); } catch (e) {}
  var k = mcKick_();
  return { ok: true, id: j.o.id, facts: ck.n, sources: ck.urls, file: f.getUrl(), next: k.started };
}
function mcFail_(p) {
  var j = mcJob_(p); if (j.err) return j.err;
  mcSet_(j.sh, j.o.row, { 'Trạng thái': MC.ST.FAIL, 'Cập nhật': mcNow_(), 'Lỗi': mcS_(p.error).slice(0, 500) || 'Phiên nghiên cứu báo lỗi.' });
  var k = mcKick_(); return { ok: true, id: j.o.id, next: k.started };
}
function mcStatus_(p) {
  if (!mcKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var P = mcP_(), rows = mcRows_(mcBook_());
  return { ok: true, rt: !!(P.getProperty('MC_RT_URL') && P.getProperty('MC_RT_TOKEN')), root: mcRoot_().getUrl(), active: P.getProperty('MC_ACTIVE') || '0',
           items: rows.map(function (o) { return [o.id, o.g, o.brand, o.st, o.pct, o.step, o.upAt, o.nsrc, o.err].join(' | '); }) };
}

/* ── hwWarm 5 phút / lần: phiên treo ⇒ Quá giờ; còn chỗ ⇒ mở yêu cầu đang chờ ── */
function mcTick_() {
  if (mcP_().getProperty('MC_ACTIVE') !== '1') return 'nghỉ';
  var sh = mcBook_(), rows = mcRows_(sh), now = new Date().getTime(), stale = 0;
  rows.forEach(function (o) { if (o.st !== MC.ST.RUN) return;
    var t = new Date(String(o.upAt || o.startAt).replace(' ', 'T') + ':00+07:00').getTime();
    if (t && now - t > MC.STALE_MIN * 60000) { mcSet_(sh, o.row, { 'Trạng thái': MC.ST.STALE, 'Lỗi': 'Phiên nghiên cứu không báo tiến độ quá ' + MC.STALE_MIN + ' phút. Bấm Cập nhật nghiên cứu để chạy lại.' }); stale++; } });
  var k = mcKick_();
  return 'quá giờ ' + stale + ' · đang chạy ' + (k.run || 0) + ' · chờ ' + (k.wait || 0) + (k.noRoutine ? ' · chưa có Routine' : '');
}
