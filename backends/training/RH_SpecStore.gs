/* ════════════════════════════════════════════════════════════════════
   RH_SpecStore.gs v1.0 (12/12/2026, HUB v3.81) — KHO THÔNG SỐ KỸ THUẬT ĐỐI THỦ (dao + chỉ khâu nhãn khoa)
   Người dùng yêu cầu: gom thông số, xuất xứ, chứng nhận của MỌI hãng đã trúng thầu (đọc từ trang chính thức của hãng), chia theo bộ tiêu chí
   của file thông số MANI, để biết hãng nào đáp ứng tiêu chí nào; có hãng MỚI trong dữ liệu thầu ⇒ tự mở phiên nghiên cứu và cập nhật kho.
   Kho = 1 Google Sheet "Kho thông số kỹ thuật đối thủ · dao & chỉ khâu nhãn khoa" trong thư mục Drive Market Competition (Script Property TS_BOOK).
   Kho mmh-backend công khai ⇒ KHÔNG ghi kết quả nghiên cứu vào kho git; dữ liệu chỉ nằm ở Sheet này + gói app (hsPut kind=ts).

   Tab: HÃNG (1 dòng / hãng × nhóm: pháp nhân, nước sản xuất, nhà máy, trạng thái nghiên cứu) · CHỨNG NHẬN · THÔNG SỐ (1 dòng / thông số, nguyên văn + nguồn)
        · MÃ (giải mã mã đã trúng) · TÀI LIỆU · TIÊU CHÍ (bộ tiêu chí + giá trị MANI — bộ dựng ghi) · ĐÁP ỨNG (hãng × tiêu chí — bộ dựng ghi, dòng có
        "Sửa tay" được giữ) · NHẬT KÝ.

   action (đi thẳng ở doGet / doPost, tiền tố ts; key = 8 ký tự cuối Script ID):
     tsStatus   {key|tk}                       số dòng từng tab, hãng chờ / đang nghiên cứu, link Sheet
     tsGet      {key}                          mọi bảng dạng mảng (bộ dựng tools/spec/build.mjs đọc)
     tsPutBrand {key, data, by}                ghi / thay 1 hãng × nhóm (JSON theo mẫu docs/spec-store.md). Thông số / chứng nhận không có nguồn URL ⇒ bỏ, trả số đã bỏ
     tsPutTable {key, tab, rows}               bộ dựng ghi lại tab TIÊU CHÍ hoặc ĐÁP ỨNG (JSON mảng dòng)
     tsNew      {key, items}                   danh sách hãng × nhóm đang có trong dữ liệu trúng thầu ⇒ hãng chưa có trong kho: thêm dòng "Chờ nghiên cứu"
                                               + mở phiên Claude (Routine của Market Competition) làm theo docs/spec-store.md
     tsStep     {key, brand, g, step}          phiên báo tiến độ
     tsReq      {key|tk, brand, g}             yêu cầu nghiên cứu (lại) 1 hãng × nhóm ⇒ "Chờ nghiên cứu" + mở phiên (app: nút Cập nhật thông số hãng)
   Lịch: hwWarm ▸ tsTick_ — hãng "Chờ nghiên cứu" chưa mở được phiên ⇒ mở lại (≤ TS.DAY_MAX phiên / ngày); "Đang nghiên cứu" quá 150 phút ⇒ "Quá giờ".
   ════════════════════════════════════════════════════════════════════ */
var TS = {
  BOOK: 'Kho thông số kỹ thuật đối thủ · dao & chỉ khâu nhãn khoa', MAX_RUN: 2, DAY_MAX: 6, STALE_MIN: 150, CELL: 4000,
  ST: { WAIT: 'Chờ nghiên cứu', RUN: 'Đang nghiên cứu', DONE: 'Đã nghiên cứu', STALE: 'Quá giờ', SKIP: 'Bỏ qua' },
  G: { 'MK-DAO': 'Dao phẫu thuật nhãn khoa', 'MK-CHI': 'Chỉ khâu nhãn khoa', 'NG-MANIPLER': 'Ghim da (kìm đính da)',
       'NK-TRAM-TAY': 'Trâm tay nội nha', 'NK-TRAM-MAY': 'Trâm máy nội nha', 'NK-TRAM-BIT': 'Dụng cụ trám bít ống tủy', 'NK-MUI-KHOAN': 'Mũi khoan nha khoa',
       'NK-COMPOSITE': 'Composite', 'NK-KEO-DAN': 'Keo dán nha khoa', 'NK-TAY-TRANG': 'Tẩy trắng răng', 'NK-CHI': 'Chỉ khâu nha khoa' },
  TABS: {
    'HÃNG': ['Hãng', 'Nhóm', 'Trạng thái', 'Pháp nhân', 'Nước trụ sở', 'Nhà máy (nước · thành phố · vai trò)', 'Chủ sở hữu', 'Quan hệ OEM / nhãn riêng', 'Trang hãng', 'Nguồn (URL)', 'Ghi chú so với MANI', 'Chưa tìm thấy',
             'Số dòng trúng thầu', 'Số lượng trúng', 'Mã đã trúng', 'Tên hàng trong hồ sơ', 'Nhà thầu', 'Cập nhật lúc', 'Người / phiên cập nhật', 'Bước'],
    'CHỨNG NHẬN': ['Hãng', 'Nhóm', 'Loại', 'Trạng thái', 'Chi tiết', 'Nguồn (URL)', 'Mức nguồn', 'Cập nhật lúc'],
    'THÔNG SỐ': ['Hãng', 'Nhóm', 'Dòng sản phẩm', 'Loại', 'Khoá', 'Giá trị (nguyên văn)', 'Diễn giải', 'Nguồn (URL)', 'Mức nguồn', 'Cập nhật lúc'],
    'MÃ': ['Hãng', 'Nhóm', 'Dòng sản phẩm', 'Mã', 'Giải mã', 'Nguồn (URL)'],
    'TÀI LIỆU': ['Hãng', 'Nhóm', 'Loại', 'Tên', 'URL'],
    'TIÊU CHÍ': ['Mã', 'Nhóm', 'Khoá', 'Tên tiêu chí', 'MANI công bố', 'Câu đưa vào thông số kỹ thuật', 'Ngoài file 16/11/2026'],
    'ĐÁP ỨNG': ['Hãng', 'Nhóm', 'Tiêu chí', 'Trạng thái', 'Giá trị', 'Nguồn (URL)', 'Sửa tay (ai · lý do)'],
    'NHẬT KÝ': ['Lúc', 'Việc', 'Hãng', 'Nhóm', 'Chi tiết']
  }
};

function tsRoute_(action, p) {
  try {
    switch (action) {
      case 'tsStatus':   return tsStatus_(p);
      case 'tsGet':      return tsGet_(p);
      case 'tsPutBrand': return tsPutBrand_(p);
      case 'tsPutTable': return tsPutTable_(p);
      case 'tsNew':      return tsNew_(p);
      case 'tsStep':     return tsStep_(p);
      case 'tsReq':      return tsReq_(p);
    }
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
function tsKey_(p) { return hubNorm(p.key) === ScriptApp.getScriptId().slice(-8); }
function tsS_(v) { return v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); }
function tsNk_(s) { return tsS_(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim(); }
function tsNow_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'); }
function tsUrl_(u) { return /^https?:\/\/[^\s]+\.[^\s]+/i.test(tsS_(u)); }
function tsC_(v) { v = tsS_(v); return v.length > TS.CELL ? v.slice(0, TS.CELL) : v; }

function tsBook_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('TS_BOOK'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(TS.BOOK); P.setProperty('TS_BOOK', ss.getId());
    try { var f = DriveApp.getFileById(ss.getId()), root = (typeof mcRoot_ === 'function') ? mcRoot_() : null; if (root) f.moveTo(root); } catch (e2) {}
  }
  return ss;
}
function tsSheet_(ss, name) {
  var sh = ss.getSheetByName(name), head = TS.TABS[name];
  if (!sh) {
    var first = ss.getSheets()[0];
    sh = (ss.getSheets().length === 1 && first.getLastRow() === 0 && !TS.TABS[first.getName()]) ? first.setName(name) : ss.insertSheet(name);
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#2C4A5E').setFontColor('#FFFFFF').setWrap(true);
    sh.setFrozenRows(1); sh.getRange(1, 1, sh.getMaxRows(), head.length).setNumberFormat('@');
  }
  return sh;
}
function tsRead_(sh) {
  var n = sh.getLastRow(), w = TS.TABS[sh.getName()].length;
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, w).getDisplayValues();
}
/* thay mọi dòng của (hãng, nhóm) trong 1 tab bằng rows mới (ghi lại cả bảng: bảng nhỏ, vài nghìn dòng) */
function tsReplace_(ss, tab, brand, g, rows) {
  var sh = tsSheet_(ss, tab), w = TS.TABS[tab].length, bk = tsNk_(brand);
  var keep = tsRead_(sh).filter(function (r) { return !(tsNk_(r[0]) === bk && r[1] === g); });
  var all = keep.concat(rows.map(function (r) { r = r.map(tsC_); while (r.length < w) r.push(''); return r.slice(0, w); }));
  var last = sh.getLastRow(); if (last > 1) sh.getRange(2, 1, last - 1, w).clearContent();
  if (all.length) { if (sh.getMaxRows() < all.length + 1) sh.insertRowsAfter(sh.getMaxRows(), all.length + 1 - sh.getMaxRows()); sh.getRange(2, 1, all.length, w).setNumberFormat('@').setValues(all); }
  return rows.length;
}
function tsLog_(ss, what, brand, g, detail) { try { tsSheet_(ss, 'NHẬT KÝ').appendRow([tsNow_(), what, brand || '', g || '', tsC_(detail)].map(function (v) { return "'" + v; })); } catch (e) {} }
function tsBust_() { try { CacheService.getScriptCache().remove('ts_status'); } catch (e) {} }

function tsStatus_(p) {
  var u = (typeof mcWho_ === 'function') ? mcWho_(p) : null;
  if (!tsKey_(p) && !u) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' };
  var c = CacheService.getScriptCache(), s = c.get('ts_status'); if (s) return JSON.parse(s);
  var ss = tsBook_(), out = { ok: true, url: ss.getUrl(), tabs: {}, st: {}, wait: [], run: [], last: PropertiesService.getScriptProperties().getProperty('TS_LAST') || '' };
  Object.keys(TS.TABS).forEach(function (t) { out.tabs[t] = Math.max(0, tsSheet_(ss, t).getLastRow() - 1); });
  tsRead_(tsSheet_(ss, 'HÃNG')).forEach(function (r) { out.st[r[2]] = (out.st[r[2]] || 0) + 1; if (r[2] === TS.ST.WAIT) out.wait.push(r[0] + ' · ' + r[1]); if (r[2] === TS.ST.RUN) out.run.push(r[0] + ' · ' + r[1] + ' · ' + r[19]); });
  try { c.put('ts_status', JSON.stringify(out), 60); } catch (e) {}
  return out;
}

function tsGet_(p) {
  if (!tsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var ss = tsBook_(), out = { ok: true, at: tsNow_(), head: TS.TABS, tabs: {} };
  ['HÃNG', 'CHỨNG NHẬN', 'THÔNG SỐ', 'MÃ', 'TÀI LIỆU', 'TIÊU CHÍ', 'ĐÁP ỨNG'].forEach(function (t) { out.tabs[t] = tsRead_(tsSheet_(ss, t)); });
  return out;
}

/* ── ghi 1 hãng × nhóm ── */
function tsPutBrand_(p) {
  if (!tsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var d; try { d = JSON.parse(p.data || ''); } catch (e) { return { ok: false, error: 'data không phải JSON.' }; }
  if (Array.isArray(d)) d = d[0];
  var brand = tsS_(d && d.brand), g = tsS_(d && d.group);
  if (!brand || !TS.G[g]) return { ok: false, error: 'Thiếu brand hoặc group (MK-DAO | MK-CHI | NG-MANIPLER | NK-…).' };
  var co = d.company || {}, now = tsNow_(), drop = 0, specs = [], codes = [], certs = [], docs = [];
  (d.lines || []).forEach(function (l) {
    (l.specs || []).forEach(function (s) { if (!tsS_(s.v)) return; if (!tsUrl_(s.src)) { drop++; return; } specs.push([brand, g, tsS_(l.line), tsS_(l.type), tsS_(s.k), tsS_(s.v), tsS_(s.vi), tsS_(s.src), tsS_(s.tier) || 'primary', now]); });
    (l.codes || []).forEach(function (c) { if (tsS_(c.code)) codes.push([brand, g, tsS_(l.line), tsS_(c.code), tsS_(c.desc), tsS_(c.src)]); });
  });
  (d.certs || []).forEach(function (c) {
    var st = tsS_(c.status) || 'unknown'; if (st === 'yes' && !tsUrl_(c.src)) { drop++; st = 'unknown'; }
    certs.push([brand, g, tsS_(c.k), st, tsS_(c.detail), tsS_(c.src), tsS_(c.tier) || 'primary', now]);
  });
  (d.docs || []).forEach(function (x) { if (tsUrl_(x.url)) docs.push([brand, g, 'Tài liệu', tsS_(x.name), tsS_(x.url)]); });
  (d.images || []).forEach(function (x) { if (tsUrl_(x.url)) docs.push([brand, g, 'Hình ảnh', tsS_(x.name), tsS_(x.url)]); });
  if (!specs.length && !certs.length && !tsS_(co.legal)) return { ok: false, code: 'EMPTY', error: 'Không có thông số, chứng nhận hay pháp nhân nào có nguồn URL — chưa ghi.', dropped: drop };
  var lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận, vui lòng thử lại sau ít giây.' };
  try {
    var ss = tsBook_(), sh = tsSheet_(ss, 'HÃNG'), rows = tsRead_(sh), bk = tsNk_(brand), old = null;
    rows.forEach(function (r) { if (tsNk_(r[0]) === bk && r[1] === g) old = r; });
    var sites = (co.sites || []).map(function (s) { return [tsS_(s.country), tsS_(s.city), tsS_(s.role)].filter(String).join(' · '); }).join(' | ');
    var src = [].concat(co.src || []).filter(tsUrl_).join(' | ');
    tsReplace_(ss, 'HÃNG', brand, g, [[brand, g, TS.ST.DONE, tsS_(co.legal), tsS_(co.hq_country), sites, tsS_(co.owner), tsS_(co.oem_note), tsS_(co.website), src, tsS_(d.notes), (d.gaps || []).map(tsS_).join(' | '),
      old ? old[12] : '', old ? old[13] : '', old ? old[14] : '', old ? old[15] : '', old ? old[16] : '', now, tsS_(p.by) || 'phiên nghiên cứu', '']]);
    tsReplace_(ss, 'CHỨNG NHẬN', brand, g, certs); tsReplace_(ss, 'THÔNG SỐ', brand, g, specs); tsReplace_(ss, 'MÃ', brand, g, codes); tsReplace_(ss, 'TÀI LIỆU', brand, g, docs);
    tsLog_(ss, 'Ghi hãng', brand, g, specs.length + ' thông số · ' + certs.length + ' chứng nhận · ' + codes.length + ' mã · bỏ ' + drop + ' mục thiếu nguồn · ' + (tsS_(p.by) || ''));
    PropertiesService.getScriptProperties().setProperty('TS_DIRTY', now); tsBust_();
  } finally { lock.releaseLock(); }
  return { ok: true, brand: brand, group: g, specs: specs.length, certs: certs.length, codes: codes.length, docs: docs.length, dropped: drop };
}

/* ── bộ dựng ghi TIÊU CHÍ / ĐÁP ỨNG ── */
function tsPutTable_(p) {
  if (!tsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var tab = tsS_(p.tab); if (tab !== 'TIÊU CHÍ' && tab !== 'ĐÁP ỨNG') return { ok: false, error: 'tab = TIÊU CHÍ | ĐÁP ỨNG' };
  var rows; try { rows = JSON.parse(p.rows || ''); } catch (e) { return { ok: false, error: 'rows không phải JSON.' }; }
  if (!Array.isArray(rows)) return { ok: false, error: 'rows phải là mảng.' };
  var lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận.' };
  try {
    var ss = tsBook_(), sh = tsSheet_(ss, tab), w = TS.TABS[tab].length, keep = [];
    if (tab === 'ĐÁP ỨNG') {   // dòng người dùng sửa tay (cột cuối có chữ) được giữ, thay dòng cùng khoá của bộ dựng
      var man = {}; tsRead_(sh).forEach(function (r) { if (tsS_(r[6])) { man[tsNk_(r[0]) + '|' + r[1] + '|' + r[2]] = 1; keep.push(r); } });
      rows = rows.filter(function (r) { return !man[tsNk_(r[0]) + '|' + r[1] + '|' + r[2]]; });
    }
    var all = keep.concat(rows.map(function (r) { r = r.map(tsC_); while (r.length < w) r.push(''); return r.slice(0, w); }));
    var last = sh.getLastRow(); if (last > 1) sh.getRange(2, 1, last - 1, w).clearContent();
    if (all.length) { if (sh.getMaxRows() < all.length + 1) sh.insertRowsAfter(sh.getMaxRows(), all.length + 1 - sh.getMaxRows()); sh.getRange(2, 1, all.length, w).setNumberFormat('@').setValues(all); }
    tsBust_();
    return { ok: true, tab: tab, rows: all.length, kept: keep.length };
  } finally { lock.releaseLock(); }
}

/* ── hãng mới trong dữ liệu trúng thầu ⇒ thêm vào kho + mở phiên nghiên cứu ── */
function tsNew_(p) {
  if (!tsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var items; try { items = JSON.parse(p.items || ''); } catch (e) { return { ok: false, error: 'items không phải JSON.' }; }
  if (!Array.isArray(items)) return { ok: false, error: 'items phải là mảng.' };
  var added = [], lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận.' };
  try {
    var ss = tsBook_(), sh = tsSheet_(ss, 'HÃNG'), rows = tsRead_(sh), have = {}, now = tsNow_(), w = TS.TABS['HÃNG'].length, upd = false;
    rows.forEach(function (r, i) { have[tsNk_(r[0]) + '|' + r[1]] = i; });
    items.forEach(function (it) {
      var brand = tsS_(it.brand), g = tsS_(it.g); if (!brand || !TS.G[g] || /^mani\b/i.test(brand) || /chưa rõ hãng/i.test(brand)) return;
      var k = tsNk_(brand) + '|' + g, stat = [String(it.rows || ''), String(it.qty || ''), tsC_([].concat(it.codes || []).join(' · ')), tsC_([].concat(it.names || []).join(' | ')), tsC_([].concat(it.bidders || []).join(' | '))];
      if (have[k] != null) { var r = rows[have[k]]; if (r[12] !== stat[0] || r[13] !== stat[1]) { for (var j = 0; j < 5; j++) r[12 + j] = stat[j]; upd = true; } return; }
      var row = [brand, g, p.seed === '1' ? TS.ST.SKIP : TS.ST.WAIT, '', tsS_(it.origin), '', '', '', '', '', '', ''].concat(stat, [now, 'dữ liệu trúng thầu', '']);
      while (row.length < w) row.push(''); rows.push(row); have[k] = rows.length - 1; added.push(brand + ' · ' + g); upd = true;
    });
    if (upd) { var last = sh.getLastRow(); if (last > 1) sh.getRange(2, 1, last - 1, w).clearContent(); sh.getRange(2, 1, rows.length, w).setNumberFormat('@').setValues(rows.map(function (r) { return r.map(tsC_); })); }
    if (added.length) { tsLog_(ss, 'Hãng mới', '', '', added.join(' | ')); tsBust_(); }
  } finally { lock.releaseLock(); }
  var k = added.length && p.seed !== '1' ? tsKick_() : { started: [] };
  return { ok: true, added: added, started: k.started || [], kick: k };
}

/* mở phiên Claude (Routine của Market Competition) cho các hãng đang "Chờ nghiên cứu" */
function tsKick_() {
  var P = PropertiesService.getScriptProperties(), url = P.getProperty('MC_RT_URL'), tok = P.getProperty('MC_RT_TOKEN'), out = { ok: true, started: [] };
  if (!url || !tok || typeof drFire_ !== 'function') { out.noRoutine = true; return out; }
  var today = tsNow_().slice(0, 10), day = {}; try { day = JSON.parse(P.getProperty('TS_DAY') || '{}'); } catch (e) {}
  if (day.d !== today) day = { d: today, n: 0 };
  var lock = LockService.getScriptLock(); if (!lock.tryLock(15000)) return { ok: false, code: 'BUSY' };
  try {
    var ss = tsBook_(), sh = tsSheet_(ss, 'HÃNG'), rows = tsRead_(sh), run = rows.filter(function (r) { return r[2] === TS.ST.RUN; }).length, now = tsNow_();
    for (var i = 0; i < rows.length && run < TS.MAX_RUN && day.n < TS.DAY_MAX; i++) {
      var r = rows[i]; if (r[2] !== TS.ST.WAIT) continue;
      var text = 'MMH kho thông số kỹ thuật đối thủ — hãng MỚI xuất hiện trong dữ liệu trúng thầu: ' +
        JSON.stringify({ kind: 'spec', brand: r[0], g: r[1], gname: TS.G[r[1]], origin: r[4], rows: r[12], qty: r[13], codes: r[14], names: r[15], bidders: r[16] }) +
        '. Làm đúng theo docs/spec-store.md của kho mmh-backend: đọc trang chính thức của hãng (thông số từng dòng sản phẩm đã trúng, xuất xứ, nhà máy, chứng nhận ISO 13485 / CE / FDA / MHLW), ' +
        'mỗi dữ kiện kèm đường dẫn nguồn, báo tiến độ bằng tsStep, ghi kết quả bằng tsPutBrand. Không hỏi lại người dùng; không tìm thấy thì ghi rõ ở gaps.';
      var fr = drFire_(url, tok, text);
      if (fr.code >= 300) { out.fireErr = fr.code; break; }
      sh.getRange(i + 2, 3).setValue(TS.ST.RUN); sh.getRange(i + 2, 18, 1, 3).setValues([[now, (fr.json && fr.json.claude_code_session_url) || 'phiên nghiên cứu', 'Đã mở phiên nghiên cứu']]);
      out.started.push(r[0] + ' · ' + r[1]); run++; day.n++;
    }
    P.setProperty('TS_DAY', JSON.stringify(day)); if (out.started.length) { tsLog_(ss, 'Mở phiên', '', '', out.started.join(' | ')); tsBust_(); }
  } finally { lock.releaseLock(); }
  P.setProperty('TS_LAST', JSON.stringify({ at: tsNow_(), started: out.started, err: out.fireErr || '' }));
  return out;
}

function tsStep_(p) {
  if (!tsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var ss = tsBook_(), sh = tsSheet_(ss, 'HÃNG'), rows = tsRead_(sh), bk = tsNk_(p.brand), g = tsS_(p.g);
  for (var i = 0; i < rows.length; i++) if (tsNk_(rows[i][0]) === bk && rows[i][1] === g) {
    sh.getRange(i + 2, 18).setValue(tsNow_()); sh.getRange(i + 2, 20).setValue(tsC_(p.step).slice(0, 200));
    if (rows[i][2] === TS.ST.WAIT || rows[i][2] === TS.ST.STALE) sh.getRange(i + 2, 3).setValue(TS.ST.RUN);
    tsBust_(); return { ok: true };
  }
  return { ok: false, code: 'NONE', error: 'Chưa có hãng này trong kho.' };
}

/* yêu cầu nghiên cứu (lại) 1 hãng × nhóm: từ app (phiên email công ty) hoặc khoá */
function tsReq_(p) {
  var u = (typeof mcWho_ === 'function') ? mcWho_(p) : null;
  if (!tsKey_(p) && !u) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' };
  var brand = tsS_(p.brand), g = tsS_(p.g); if (!brand || !TS.G[g]) return { ok: false, error: 'Thiếu brand hoặc g (MK-DAO | MK-CHI | NG-MANIPLER | NK-…).' };
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận, vui lòng thử lại sau ít giây.' };
  try {
    var ss = tsBook_(), sh = tsSheet_(ss, 'HÃNG'), rows = tsRead_(sh), bk = tsNk_(brand), at = -1, w = TS.TABS['HÃNG'].length, now = tsNow_(), who = u ? (u.pic || u.name || 'người dùng') : 'khoá';
    for (var i = 0; i < rows.length; i++) if (tsNk_(rows[i][0]) === bk && rows[i][1] === g) at = i;
    if (at >= 0 && rows[at][2] === TS.ST.RUN) return { ok: true, running: true, step: rows[at][19] };
    if (at < 0) { var row = [brand, g, TS.ST.WAIT]; while (row.length < w) row.push(''); row[17] = now; row[18] = 'yêu cầu · ' + who; sh.appendRow(row.map(function (v) { return "'" + v; })); }
    else { sh.getRange(at + 2, 3).setValue(TS.ST.WAIT); sh.getRange(at + 2, 18, 1, 3).setValues([[now, 'yêu cầu · ' + who, 'Chờ mở phiên nghiên cứu']]); }
    tsLog_(ss, 'Yêu cầu nghiên cứu', brand, g, who); tsBust_();
  } finally { lock.releaseLock(); }
  var k = tsKick_();
  return { ok: true, started: k.started || [], noRoutine: !!k.noRoutine };
}

/* hwWarm: mở lại phiên cho hãng còn chờ, đánh dấu phiên quá giờ (≤ 1 lần / 30 phút, 07:00–22:00) */
function tsTick_() {
  var P = PropertiesService.getScriptProperties(); if (!P.getProperty('TS_BOOK')) return;
  var c = CacheService.getScriptCache(); if (c.get('ts_tick')) return; c.put('ts_tick', '1', 1800);
  var h = +Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'H'); if (h < 7 || h >= 22) return;
  var ss = tsBook_(), sh = tsSheet_(ss, 'HÃNG'), rows = tsRead_(sh), wait = 0, now = new Date().getTime();
  rows.forEach(function (r, i) {
    if (r[2] === TS.ST.WAIT) wait++;
    if (r[2] === TS.ST.RUN) { var t = new Date(String(r[17]).replace(' ', 'T') + ':00+07:00').getTime(); if (t && now - t > TS.STALE_MIN * 60000) { sh.getRange(i + 2, 3).setValue(TS.ST.STALE); sh.getRange(i + 2, 20).setValue('Phiên không báo tiến độ quá ' + TS.STALE_MIN + ' phút'); } }
  });
  if (wait) tsKick_();
}
