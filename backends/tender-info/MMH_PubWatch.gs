/* ════════════════════════════════════════════════════════════════════
   MMH_PubWatch.gs v1.0 (14/12/2026, người dùng yêu cầu) — THEO DÕI GÓI THẦU CÔNG KHAI (không riêng MMH)
   "Ai cũng có thể bấm theo dõi 1 chủ đầu tư ⇒ hệ thống tự tải hồ sơ + gửi email từng bước (kế hoạch · mời thầu · mở thầu · kết quả)"

   ① 1 file Google Sheet CÔNG KHAI (ai có link đều sửa được, chỉ các ô nhập — phần còn lại khoá) — Script Property PW_BOOK:
      · "Hướng dẫn" · "Đăng ký theo dõi" (Email · Chủ đầu tư = ô chọn có tìm kiếm · Nhóm sản phẩm quan tâm · Nhận tin · Trạng thái do hệ thống ghi)
      · "Danh mục chủ đầu tư" (mọi chủ đầu tư có tin trên Báo Đấu Thầu + số KHLCNT / TBMT / KQ) · "Gói thầu đang theo dõi" · "Kết quả trúng thầu (hàng hóa)".
   ② pwTick (trigger 10 phút): dòng đăng ký mới ⇒ kiểm email + tìm đúng chủ đầu tư (không thấy ⇒ gợi ý tên gần đúng ngay trên dòng)
      ⇒ CHE email trên file công khai (giữ bản đầy đủ ở sheet ẨN "CÔNG KHAI · NGƯỜI THEO DÕI" của file Theo dõi gói thầu — không công khai)
      ⇒ email XÁC NHẬN (link wPubOk) — chưa bấm xác nhận thì không gửi tin (chống đăng ký hộ email người khác).
   ③ Chủ đầu tư có người theo dõi ⇒ sheet ẩn "THEO DÕI · ĐỊA BÀN MMH" nguồn 'cong-khai' ⇒ bot tự tải hồ sơ hằng ngày (wtbAuto_, ưu tiên 0)
      + tiện ích Chrome / Edge trên máy người dùng (VNeGP Agent) tải file đính kèm (HSMT, biên bản…).
   ④ Email sáng (06:40–10:30 mọi ngày): mỗi người 1 email gom mọi chủ đầu tư đang theo dõi, theo 4 bước; gói / bước đã báo không báo lại.
      Có nhóm sản phẩm quan tâm ⇒ gói có chữ khớp (tên gói, danh mục HSMT, hàng hóa trúng) xếp đầu + đoạn "Dán vào Claude để phân tích".
      Gửi bằng hộp thư hệ thống mmh.notify (mmhAutoMail_). Mỗi email có link huỷ theo dõi (wPubOff).
   ⑤ Mã kích hoạt tiện ích (trong email xác nhận) ⇒ tiện ích "Tải hồ sơ thầu" dùng được không cần tài khoản MMH (pwExtWho_, chỉ lệnh tải WTX.ACTIONS).
   Lệnh: wPubSetup · wPubTick · wPubStat · wPubDry (key = 8 ký tự cuối Script ID) · wPubOk / wPubOff (link trong email, trả trang HTML).
   ════════════════════════════════════════════════════════════════════ */
const PW = {
  VER: '1.0',
  TITLE: 'Theo dõi gói thầu muasamcong — đăng ký nhận tin',
  FROM: 'Theo dõi gói thầu muasamcong',
  TAB: { GUIDE: 'Hướng dẫn', REG: 'Đăng ký theo dõi', INV: 'Danh mục chủ đầu tư', PKG: 'Gói thầu đang theo dõi', GOODS: 'Kết quả trúng thầu (hàng hóa)' },
  REG_HEAD: ['Mã đăng ký (hệ thống ghi)', 'Email nhận tin', 'Chủ đầu tư (gõ vài chữ để tìm)', 'Nhóm sản phẩm quan tâm (cách nhau dấu phẩy)', 'Nhận tin', 'Trạng thái (hệ thống ghi)'],
  RECV: ['Mọi bước', 'Chỉ kết quả trúng thầu'],
  INV_HEAD: ['Chủ đầu tư', 'Tỉnh', 'Số KHLCNT', 'Số TBMT', 'Số kết quả', 'Tin mới nhất'],
  PKG_HEAD: ['Chủ đầu tư', 'Bước', 'Số TBMT / KHLCNT', 'Tên gói thầu', 'Ngày đăng', 'Giá gói thầu (VND)', 'Đóng thầu', 'Hình thức LCNT', 'Nhà thầu trúng', 'Giá trúng (VND)', 'Số nhà thầu dự', 'Tài liệu đã tải', 'Mở trên muasamcong'],
  GOODS_HEAD: ['Tỉnh', 'Chủ đầu tư', 'Tên gói thầu', 'Số TBMT', 'Phần / lô', 'Nhà thầu trúng', 'Danh mục hàng hóa', 'Hãng sản xuất', 'Đơn vị tính', 'Khối lượng', 'Đơn giá trúng (VND)', 'Thành tiền (VND)', 'Cấu hình / thông số (trích)'],
  SUBS: 'CÔNG KHAI · NGƯỜI THEO DÕI',
  SUBS_HEAD: ['Mã', 'Email', 'Chủ đầu tư', 'Khoá CĐT', 'Nhóm sản phẩm', 'Nhận tin', 'Trạng thái', 'Token', 'Tạo lúc', 'Xác nhận lúc', 'Gửi cuối', 'Đã báo (JSON)', 'Dòng trên file công khai'],
  ST: { WAIT: 'Chờ xác nhận email', ON: 'Đang theo dõi', OFF: 'Đã huỷ' },
  SRC: 'cong-khai', MAX_PER_MAIL: 30, MAX_NEW: 60, MAIL_DAY: 150,
  HOUR_FROM: 6.6, HOUR_TO: 10.5, FIRST_DAYS: 30, PKG_MONTHS: 12, GOODS_MAX: 4000,
  MSC: 'https://muasamcong.mof.gov.vn/'
};
function pwP_() { return PropertiesService.getScriptProperties(); }
function pwBook_() { const id = pwP_().getProperty('PW_BOOK'); if (!id) return null; try { return SpreadsheetApp.openById(id); } catch (e) { return null; } }
function pwUrl_() { const id = pwP_().getProperty('PW_BOOK'); return id ? 'https://docs.google.com/spreadsheets/d/' + id + '/edit' : ''; }
// link web app CÔNG KHAI (không dùng ScriptApp.getService().getUrl(): trả dạng /a/<tên miền>/macros/… ⇒ người ngoài công ty bị bắt đăng nhập)
const PW_EXEC = 'https://script.google.com/macros/s/AKfycbwv3R7EACqtt3pQZfMWRQFilC4E0W7td8Z8xWxQW6P7UckqFjWFJSFxcOWBZknHplhQuQ/exec';
function pwExec_() { return pwP_().getProperty('PW_EXEC') || PW_EXEC; }
function pwHour_() { const d = new Date(Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', "yyyy-MM-dd'T'HH:mm:ss")); return d.getHours() + d.getMinutes() / 60; }
function pwMask_(m) { m = wtS_(m).toLowerCase(); const i = m.indexOf('@'); if (i < 1) return m ? '***' : ''; return m.slice(0, Math.min(2, i)) + '***' + m.slice(i); }
function pwMailOk_(m) { return /^[^\s@,;<>"']{1,64}@[a-z0-9.-]+\.[a-z]{2,}$/i.test(wtS_(m)); }
function pwSubsSheet_() { const sh = wtSheet_(wtBook_(), PW.SUBS, PW.SUBS_HEAD); try { if (!sh.isSheetHidden()) sh.hideSheet(); } catch (e) {} return sh; }
function pwSubs_() {
  return wtRows_(pwSubsSheet_(), PW.SUBS_HEAD.length).map(function (r, i) {
    return { row: i + 2, id: wtS_(r[0]), mail: wtS_(r[1]).toLowerCase(), inv: wtS_(r[2]), key: wtS_(r[3]), groups: wtS_(r[4]), recv: wtS_(r[5]) || PW.RECV[0],
      st: wtS_(r[6]), tok: wtS_(r[7]), at: wtTs_(r[8]), okAt: wtTs_(r[9]), last: wtTs_(r[10]), seen: wtJson_(wtS_(r[11]), {}) || {}, prow: +r[12] || 0 };
  }).filter(function (s) { return s.id; });
}
function pwSubPut_(s) {
  const sh = pwSubsSheet_();
  const row = [s.id, s.mail, s.inv, s.key, s.groups, s.recv, s.st, s.tok, s.at, s.okAt || '', s.last || '', JSON.stringify(s.seen || {}).slice(0, 45000), s.prow || ''];
  if (s.row) sh.getRange(s.row, 1, 1, row.length).setValues([row]);
  else { sh.appendRow(row); s.row = sh.getLastRow(); }
}

/* ══════════ ① DỰNG FILE CÔNG KHAI ══════════ */
function pwSetup_(p) {
  const P = pwP_(); let ss = pwBook_(), made = false;
  if (!ss) {
    ss = SpreadsheetApp.create(PW.TITLE);
    P.setProperty('PW_BOOK', ss.getId()); made = true;
    try { const root = DriveApp.getFolderById(P.getProperty('WT_DL_ROOT') || WTD.ROOT); DriveApp.getFileById(ss.getId()).moveTo(root); } catch (e) { Logger.log('pwSetup_ move: ' + e.message); }
  }
  const T = PW.TAB, sheets = {};
  [T.GUIDE, T.REG, T.INV, T.PKG, T.GOODS].forEach(function (n, i) { let sh = ss.getSheetByName(n); if (!sh) sh = ss.insertSheet(n, i); sheets[n] = sh; });
  ss.getSheets().forEach(function (sh) { if (!sheets[sh.getName()] && ss.getSheets().length > 5) { try { ss.deleteSheet(sh); } catch (e) {} } });
  pwGuide_(sheets[T.GUIDE]);
  // Đăng ký theo dõi
  const R = sheets[T.REG];
  R.getRange(1, 1, 1, PW.REG_HEAD.length).setValues([PW.REG_HEAD]).setFontWeight('bold').setBackground('#2C4A5E').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('middle');
  R.setFrozenRows(1); R.setRowHeight(1, 42);
  [150, 230, 380, 260, 170, 360].forEach(function (w, i) { R.setColumnWidth(i + 1, w); });
  if (R.getMaxRows() < 1000) R.insertRowsAfter(R.getMaxRows(), 1000 - R.getMaxRows());
  R.getRange(2, 5, 999, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(PW.RECV, true).setAllowInvalid(false).build());
  R.getRange(2, 2, 999, 1).setNote('').setFontColor('#1C2A35');
  R.getRange(2, 1, 999, 1).setBackground('#F2F7FB').setFontColor('#5A6B78');
  R.getRange(2, 6, 999, 1).setBackground('#F2F7FB').setFontColor('#5A6B78').setWrap(true);
  R.getRange(2, 2, 999, 4).setBackground('#FFFDF3');
  // Danh mục chủ đầu tư (+ ô chọn có tìm kiếm ở cột C)
  const nInv = pwInvFill_(ss, true);
  // 2 tab kết quả
  [[T.PKG, PW.PKG_HEAD], [T.GOODS, PW.GOODS_HEAD]].forEach(function (x) {
    const sh = sheets[x[0]];
    sh.getRange(1, 1, 1, x[1].length).setValues([x[1]]).setFontWeight('bold').setBackground('#2C4A5E').setFontColor('#ffffff').setWrap(true);
    sh.setFrozenRows(1);
  });
  // khoá: mọi tab trừ 4 cột nhập của tab Đăng ký (ai có link sửa được nhưng chỉ ở ô nhập)
  pwProtect_(ss);
  // ai có link: sửa (chỉ ô nhập) — tên miền Workspace chặn chia sẻ ra ngoài ⇒ báo lỗi
  let share = 'ok';
  try { DriveApp.getFileById(ss.getId()).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.EDIT); }
  catch (e) { share = String(e.message || e).slice(0, 200); try { Drive.Permissions.insert({ role: 'writer', type: 'anyone', withLink: true }, ss.getId()); share = 'ok (Drive API)'; } catch (e2) { share += ' · ' + String(e2.message || e2).slice(0, 120); } }
  pwEnsureTrig_(true);
  try { wtSheet_(wtBook_(), PW.SUBS, PW.SUBS_HEAD); pwSubsSheet_(); } catch (e) {}
  return { ok: true, made: made, url: pwUrl_(), id: ss.getId(), investors: nInv, share: share, exec: pwExec_() };
}
function pwGuide_(sh) {
  sh.clear();
  const L = [
    ['THEO DÕI GÓI THẦU TRÊN MUASAMCONG — NHẬN EMAIL TỪNG BƯỚC, TỰ TẢI HỒ SƠ'],
    [''],
    ['Cách đăng ký (2 phút)'],
    ['1. Mở tab "' + PW.TAB.REG + '", chọn dòng trống đầu tiên.'],
    ['2. Cột B: email nhận tin. Cột C: bấm ô ▾ rồi gõ vài chữ tên chủ đầu tư (vd. "mắt trung ương") ⇒ chọn đúng tên trong danh sách. Mỗi dòng 1 chủ đầu tư.'],
    ['3. Cột D (không bắt buộc): nhóm sản phẩm bạn quan tâm, vd. "dao phẫu thuật, chỉ khâu, thủy tinh thể". Gói có chữ khớp được xếp đầu email.'],
    ['4. Cột E: "Mọi bước" (kế hoạch, mời thầu, mở thầu, kết quả) hoặc "Chỉ kết quả trúng thầu".'],
    ['5. Trong 10 phút: hệ thống che email trên dòng (chỉ còn vài chữ đầu) và gửi email xác nhận ⇒ bấm "Xác nhận theo dõi" trong email.'],
    ['   Không tìm thấy chủ đầu tư ⇒ cột F ghi tên gần đúng ⇒ sửa lại cột C theo gợi ý, hệ thống tự kiểm lại.'],
    [''],
    ['Bạn sẽ nhận được gì'],
    ['• Mỗi sáng 1 email (chỉ khi có tin mới): kế hoạch lựa chọn nhà thầu, thông báo mời thầu (giá gói, đóng thầu, hình thức), biên bản mở thầu (nhà thầu + giá dự thầu), kết quả (nhà thầu trúng, giá trúng, hàng hóa).'],
    ['• Tab "' + PW.TAB.PKG + '" và "' + PW.TAB.GOODS + '" của file này: mọi gói thầu + hàng hóa trúng thầu của các chủ đầu tư đang có người theo dõi (cập nhật mỗi ngày).'],
    ['• Đoạn "Dán vào Claude" trong email: dán vào Claude (claude.ai) để phân tích cơ hội theo nhóm sản phẩm của bạn.'],
    [''],
    ['Tự tải hồ sơ bằng máy của bạn (không bắt buộc)'],
    ['• Cài tiện ích Chrome / Edge "Tải hồ sơ thầu" (link trong email xác nhận) ⇒ nhập Mã kích hoạt trong email ⇒ tiện ích tự tải hồ sơ thầu (kể cả file cần VNeGP Client Agent khi máy có Agent).'],
    [''],
    ['Huỷ theo dõi: bấm link "Huỷ theo dõi" cuối mỗi email. Dữ liệu chỉ lấy từ thông tin công khai trên Hệ thống mạng đấu thầu quốc gia (muasamcong.mof.gov.vn).'],
    ['Email của bạn không hiện công khai trên file này (hệ thống che ngay sau khi nhận).']
  ];
  sh.getRange(1, 1, L.length, 1).setValues(L).setWrap(true).setVerticalAlignment('top');
  sh.setColumnWidth(1, 980);
  sh.getRange(1, 1).setFontSize(15).setFontWeight('bold').setFontColor('#2C4A5E');
  [3, 11, 16].forEach(function (r) { sh.getRange(r, 1).setFontWeight('bold').setFontColor('#2C4A5E').setFontSize(12); });
  sh.getRange(1, 1, L.length, 1).setFontFamily('Arial');
}
function pwProtect_(ss) {
  ss.getSheets().forEach(function (sh) {
    sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { try { p.remove(); } catch (e) {} });
    const pr = sh.protect().setDescription('Chỉ hệ thống sửa');
    if (sh.getName() === PW.TAB.REG) pr.setUnprotectedRanges([sh.getRange(2, 2, sh.getMaxRows() - 1, 4)]);
    try { pr.removeEditors(pr.getEditors()); if (pr.canDomainEdit()) pr.setDomainEdit(false); } catch (e) {}
  });
}
/** tab Danh mục chủ đầu tư + ô chọn cột C của tab Đăng ký. Chỉ ghi lại khi danh sách Báo Đấu Thầu đổi (WT_INV_V). */
function pwInvFill_(ss, force) {
  const v = pwP_().getProperty('WT_INV_V') || '';
  if (!force && v && pwP_().getProperty('PW_INV_V') === v) return -1;
  const res = wtdInvestors_({});
  const clean = function (n) { return wtS_(n).replace(/^[^0-9A-Za-zÀ-ỹ]+/, '').replace(/\s+/g, ' ').trim(); };
  const provOk = function (v) { v = wtS_(v); return v && !/^#|^(clinic|hospital|n\/a|null|undefined)$/i.test(v) && !/\d/.test(v) ? v : ''; };
  const seen = {};
  const list = (res.list || []).map(function (r) { return [clean(r[0]), provOk(r[5]), +r[1] || 0, +r[2] || 0, +r[3] || 0, wtS_(r[4]).slice(0, 10)]; })
    .filter(function (r) { const k = wtNorm_(r[0]); if (!k || k.length < 4 || seen[k]) return false; seen[k] = 1; return true; })
    .sort(function (a, b) { return a[0].localeCompare(b[0], 'vi'); });
  const sh = ss.getSheetByName(PW.TAB.INV) || ss.insertSheet(PW.TAB.INV);
  sh.clear();
  sh.getRange(1, 1, 1, PW.INV_HEAD.length).setValues([PW.INV_HEAD]).setFontWeight('bold').setBackground('#2C4A5E').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  if (sh.getMaxRows() < list.length + 2) sh.insertRowsAfter(sh.getMaxRows(), list.length + 2 - sh.getMaxRows());
  if (list.length) sh.getRange(2, 1, list.length, PW.INV_HEAD.length).setValues(list);
  sh.setColumnWidth(1, 520); sh.setColumnWidth(2, 140);
  try { if (sh.getFilter()) sh.getFilter().remove(); sh.getRange(1, 1, Math.max(2, list.length + 1), PW.INV_HEAD.length).createFilter(); } catch (e) {}
  const R = ss.getSheetByName(PW.TAB.REG);
  if (R && list.length) R.getRange(2, 3, R.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInRange(sh.getRange(2, 1, list.length, 1), true).setAllowInvalid(true)
      .setHelpText('Gõ vài chữ tên chủ đầu tư rồi chọn trong danh sách. Tên gõ tay không khớp ⇒ hệ thống gợi ý tên gần đúng ở cột F.').build());
  pwP_().setProperty('PW_INV_V', v || 'x');
  return list.length;
}

/* ══════════ ② XỬ LÝ ĐĂNG KÝ ══════════ */
/** tìm chủ đầu tư: khớp khoá ⇒ tên đó; không ⇒ ≤ 3 tên có mọi chữ của tên gõ (bỏ dấu) */
function pwFind_(q, idx) {
  const k = wtNorm_(q).replace(/\bbv(dk)?\b/g, 'benh vien').replace(/\bttyt\b/g, 'trung tam y te').replace(/\btw\b/g, 'trung uong').replace(/\s+/g, ' ').trim();
  if (!k) return { st: 'none', cands: [] };
  if (idx.by[k]) return { st: 'ok', inv: idx.by[k] };
  const words = k.split(' ').filter(function (w) { return w.length > 1; });
  const c = idx.list.filter(function (x) { return words.every(function (w) { return (' ' + x[1] + ' ').indexOf(' ' + w) >= 0; }); })
    .sort(function (a, b) { return a[1].length - b[1].length; });
  if (c.length === 1) return { st: 'ok', inv: c[0][0] };
  return { st: c.length ? 'many' : 'none', cands: c.slice(0, 3).map(function (x) { return x[0]; }) };
}
function pwInvIdx_() {
  const res = wtdInvestors_({}), by = {}, list = [];
  (res.list || []).forEach(function (r) { const n = wtS_(r[0]); const k = wtNorm_(n); if (!k || by[k]) return; by[k] = n; list.push([n, k]); });
  return { by: by, list: list };
}
function pwTok_() { return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
function pwId_() { return 'PW' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyMMddHHmm') + Math.floor(Math.random() * 900 + 100); }

function pwReg_(out) {
  const ss = pwBook_(); if (!ss) return;
  const R = ss.getSheetByName(PW.TAB.REG); if (!R) return;
  const last = R.getLastRow(); if (last < 2) return;
  const V = R.getRange(2, 1, last - 1, 6).getValues();
  const subs = pwSubs_(), byId = {}; subs.forEach(function (s) { byId[s.id] = s; });
  let idx = null; const now = wtNow_(), writes = [];
  let nNew = 0;
  V.forEach(function (r, i) {
    const row = i + 2, id = wtS_(r[0]), mail = wtS_(r[1]), invQ = wtS_(r[2]), grp = wtS_(r[3]).slice(0, 300), recv = PW.RECV.indexOf(wtS_(r[4])) >= 0 ? wtS_(r[4]) : PW.RECV[0];
    if (!mail && !invQ) return;
    const s = id ? byId[id] : null;
    const isMasked = /\*\*\*/.test(mail);
    if (!s && isMasked) return;                                    // dòng cũ đã che nhưng không còn bản ghi
    if (!s && nNew >= PW.MAX_NEW) return;
    const realMail = s ? s.mail : mail.toLowerCase();
    if (!s && !pwMailOk_(realMail)) { if (wtS_(r[5]) !== 'Email chưa đúng — sửa lại cột B.') writes.push([row, id, mail, 'Email chưa đúng — sửa lại cột B.']); return; }
    idx = idx || pwInvIdx_();
    const f = invQ ? pwFind_(invQ, idx) : { st: 'none', cands: [] };
    let sub = s;
    if (!sub) {
      if (subs.filter(function (x) { return x.mail === realMail && x.st !== PW.ST.OFF; }).length >= PW.MAX_PER_MAIL) { writes.push([row, '', pwMask_(realMail), 'Email này đã theo dõi ' + PW.MAX_PER_MAIL + ' chủ đầu tư — tối đa.']); return; }
      const known = subs.filter(function (x) { return x.mail === realMail && x.st === PW.ST.ON; })[0];   // email đã xác nhận trước ⇒ không hỏi lại
      sub = { id: pwId_(), mail: realMail, inv: '', key: '', groups: grp, recv: recv, st: known ? PW.ST.ON : PW.ST.WAIT, tok: known ? known.tok : pwTok_(), at: now, okAt: known ? now : '', last: '', seen: {}, prow: row };
      subs.push(sub); byId[sub.id] = sub; nNew++; sub._new = 1;
    }
    const sig0 = [sub.inv, sub.groups, sub.recv, sub.prow, sub.st].join('|');
    sub.groups = grp; sub.recv = recv; sub.prow = row;
    let note;
    if (f.st === 'ok') {
      const changed = sub.inv !== f.inv;
      sub.inv = f.inv; sub.key = wtNorm_(f.inv);
      if (sub.st === PW.ST.OFF) note = 'Đã huỷ theo dõi.';
      else if (sub.st === PW.ST.WAIT) note = 'Đã nhận — mở email ' + pwMask_(sub.mail) + ' và bấm "Xác nhận theo dõi".';
      else note = 'Đang theo dõi từ ' + (sub.okAt || now).slice(0, 10) + '.';
      if (changed && !sub._new && sub.st === PW.ST.ON) sub.seen = {};
      sub._ok = 1;
    } else {
      sub.inv = ''; sub.key = '';
      note = f.cands.length ? 'Chưa rõ chủ đầu tư — có phải: ' + f.cands.join(' | ') + ' ? Chọn lại ở cột C.' : 'Không thấy chủ đầu tư "' + invQ.slice(0, 60) + '" — gõ ít chữ hơn rồi chọn trong danh sách ▾.';
    }
    if (sub._new || sig0 !== [sub.inv, sub.groups, sub.recv, sub.prow, sub.st].join('|')) pwSubPut_(sub);
    if (id !== sub.id || mail !== pwMask_(sub.mail) || wtS_(r[5]) !== note) writes.push([row, sub.id, pwMask_(sub.mail), note]);
    if (sub.st === PW.ST.WAIT && sub._ok) pwSendConfirm_(sub, out);   // chỉ gửi 1 lần / đăng ký (PWC_<mã>)
  });
  writes.forEach(function (w) {
    R.getRange(w[0], 1).setValue(w[1]);
    R.getRange(w[0], 2).setValue(w[2]);
    R.getRange(w[0], 6).setValue(w[3]);
  });
  out.reg = { rows: writes.length, added: nNew };
}
function pwConfirmSent_(id) { return !!pwP_().getProperty('PWC_' + id); }
function pwSendConfirm_(s, out) {
  if (pwConfirmSent_(s.id)) return;
  const ex = pwExec_(), ok = ex + '?action=wPubOk&t=' + s.tok + '&i=' + s.id, off = ex + '?action=wPubOff&t=' + s.tok + '&i=' + s.id;
  const html = mstDoc_([
    mstP_('Xin chào,'),
    mstP_('Bạn (hoặc ai đó) vừa đăng ký nhận tin gói thầu của chủ đầu tư <b>' + mstE_(s.inv) + '</b> trên file "' + mstE_(PW.TITLE) + '". Bấm link dưới để xác nhận — chưa xác nhận thì hệ thống không gửi tin.'),
    mstP_(mstA_('Xác nhận theo dõi', ok)),
    mstH_('1. BẠN SẼ NHẬN ĐƯỢC'),
    mstUl_(['Mỗi sáng 1 email (chỉ khi có tin mới) theo 4 bước: kế hoạch lựa chọn nhà thầu · thông báo mời thầu · biên bản mở thầu · kết quả lựa chọn nhà thầu.',
      'Hồ sơ của các gói được hệ thống tự tải về; danh sách gói + hàng hóa trúng thầu xem ở file ' + mstA_('Theo dõi gói thầu', pwUrl_()) + '.',
      'Đoạn "Dán vào Claude" cuối email để phân tích cơ hội theo nhóm sản phẩm của bạn' + (s.groups ? ' (' + mstE_(s.groups) + ')' : '') + '.']),
    mstH_('2. TỰ TẢI HỒ SƠ BẰNG MÁY CỦA BẠN (KHÔNG BẮT BUỘC)'),
    mstKv_([['Mã kích hoạt tiện ích', '<b>' + mstE_(pwExtCode_(s)) + '</b>'], ['Tải tiện ích', mstA_('Tải tiện ích Chrome / Edge', PW_EXT_URL)], ['Cách cài', 'Giải nén ⇒ chrome://extensions ⇒ bật Developer mode ⇒ Load unpacked ⇒ chọn thư mục ⇒ bấm biểu tượng tiện ích ⇒ dán Mã kích hoạt.']]),
    mstP_('Không phải bạn đăng ký? Bỏ qua email này hoặc ' + mstA_('huỷ đăng ký', off) + '.'),
    mstSign_(PW.FROM, 'Email tự động — dữ liệu lấy từ thông tin công khai trên muasamcong.mof.gov.vn.')
  ], 'Xác nhận theo dõi gói thầu');
  try {
    mmhAutoMail_({ to: s.mail, subject: 'Xác nhận theo dõi gói thầu: ' + s.inv.slice(0, 90), htmlBody: html, name: PW.FROM }, 'pubwatch');
    pwP_().setProperty('PWC_' + s.id, wtNow_());
    out.confirm = (out.confirm || 0) + 1;
  } catch (e) { out.mailErr = String(e.message || e).slice(0, 200); }
}
/* tiện ích: mã kích hoạt = mã đăng ký + 10 ký tự token */
const PW_EXT_URL = 'https://manimedicalhanoi.github.io/Tender-Result/theo-doi/MMH_Tai_ho_so_thau.zip';
function pwExtCode_(s) { return s.id + '-' + s.tok.slice(0, 10); }
function pwExtWho_(p) {
  const code = wtS_(p.pwk), m = code.match(/^(PW\d{13})-([a-f0-9]{10})$/i);
  if (!m) return { err: 'Mã kích hoạt không đúng.' };
  const c = CacheService.getScriptCache(), ck = 'pwx_' + code;
  const hit = c.get(ck); if (hit) return JSON.parse(hit);
  const s = pwSubs_().filter(function (x) { return x.id === m[1] && x.tok.slice(0, 10) === m[2].toLowerCase(); })[0];
  if (!s || s.st !== PW.ST.ON) return { err: s ? 'Email chưa xác nhận hoặc đã huỷ theo dõi.' : 'Mã kích hoạt không đúng.' };
  const me = { local: 'khach-' + s.id.slice(-6), mail: s.mail, pic: 'Khách ' + pwMask_(s.mail), level: '', admin: false, boss: false, pub: 1 };
  try { c.put(ck, JSON.stringify(me), 1800); } catch (e) {}
  return me;
}

/* link trong email ⇒ trang HTML */
function pwPage_(a, p) {
  const s = pwSubs_().filter(function (x) { return x.id === wtS_(p.i) && x.tok === wtS_(p.t); })[0];
  let title, body;
  if (s && !wtTrue_(p.go)) {   // máy quét email hay tự mở link ⇒ phải bấm nút mới xác nhận / huỷ
    const u = pwExec_() + '?action=' + a + '&t=' + encodeURIComponent(s.tok) + '&i=' + encodeURIComponent(s.id) + '&go=1';
    const lb = a === 'wPubOk' ? 'Xác nhận theo dõi' : 'Huỷ theo dõi';
    return HtmlService.createHtmlOutput('<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'
      + '<body style="margin:0;font:16px/1.5 Aptos,Arial,sans-serif;color:#1C2A35;background:#F2F7FB"><div style="max-width:560px;margin:48px auto;background:#fff;border:1px solid #BCD4E6;border-radius:12px;padding:28px">'
      + '<div style="font-size:12px;letter-spacing:.06em;color:#5A84A6">THEO DÕI GÓI THẦU MUASAMCONG</div><h1 style="font-size:22px;color:#2C4A5E;margin:6px 0 14px">' + mstE_(s.inv) + '</h1>'
      + '<p>Email: ' + mstE_(pwMask_(s.mail)) + '</p><p><a href="' + mstE_(u) + '" target="_top" style="display:inline-block;background:#2C4A5E;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px">' + lb + '</a></p></div></body></html>').setTitle(lb);
  }
  if (!s) { title = 'Không tìm thấy đăng ký'; body = 'Link không đúng hoặc đăng ký đã bị xoá.'; }
  else if (a === 'wPubOk') {
    const all = pwSubs_().filter(function (x) { return x.mail === s.mail && x.st === PW.ST.WAIT && x.key; });
    all.concat([s]).forEach(function (x) { if (x.st !== PW.ST.ON) { x.st = PW.ST.ON; x.okAt = wtNow_(); pwSubPut_(x); } });
    pwNote_(s.prow, 'Đang theo dõi từ ' + wtNow_().slice(0, 10) + '.');
    try { pwTargets_({}); } catch (e) {}
    title = 'Đã xác nhận theo dõi';
    body = 'Từ sáng mai bạn sẽ nhận email khi <b>' + mstE_(s.inv) + '</b> có tin thầu mới' + (all.length > 1 ? ' (cùng ' + (all.length - 1) + ' chủ đầu tư khác bạn đã đăng ký)' : '') + '. Hệ thống bắt đầu tự tải hồ sơ của chủ đầu tư này.<br><br>Mã kích hoạt tiện ích tải hồ sơ: <b>' + mstE_(pwExtCode_(s)) + '</b>';
  } else {
    s.st = PW.ST.OFF; pwSubPut_(s); pwNote_(s.prow, 'Đã huỷ theo dõi ' + wtNow_().slice(0, 10) + '.');
    try { pwTargets_({}); } catch (e) {}
    title = 'Đã huỷ theo dõi'; body = 'Bạn sẽ không nhận email về <b>' + mstE_(s.inv) + '</b> nữa.';
  }
  const html = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + mstE_(title) + '</title></head>'
    + '<body style="margin:0;font:16px/1.5 Aptos,Arial,sans-serif;color:#1C2A35;background:#F2F7FB"><div style="max-width:560px;margin:48px auto;background:#fff;border:1px solid #BCD4E6;border-radius:12px;padding:28px">'
    + '<div style="font-size:12px;letter-spacing:.06em;color:#5A84A6">THEO DÕI GÓI THẦU MUASAMCONG</div><h1 style="font-size:22px;color:#2C4A5E;margin:6px 0 14px">' + mstE_(title) + '</h1><p>' + body + '</p>'
    + (pwUrl_() ? '<p><a href="' + mstE_(pwUrl_()) + '" style="color:#0563C1">Mở file đăng ký theo dõi</a></p>' : '') + '</div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(title);
}
function pwNote_(row, t) { try { const ss = pwBook_(); if (ss && row) ss.getSheetByName(PW.TAB.REG).getRange(row, 6).setValue(t); } catch (e) {} }

/* ══════════ ③ TỰ TẢI HỒ SƠ ══════════ */
function pwTargets_(out) {
  const names = {}; pwSubs_().forEach(function (s) { if (s.st === PW.ST.ON && s.inv) names[s.inv] = 1; });
  const L = Object.keys(names).sort(), sig = L.join('|');
  if (pwP_().getProperty('PW_TGT_SIG') === sig) { out.targets = { same: L.length }; return; }
  const r = wttSave_(L.length ? { src: PW.SRC, names: L, note: 'Theo dõi công khai (file đăng ký)' } : { src: PW.SRC, clear: 1, names: [] });
  if (r.ok) pwP_().setProperty('PW_TGT_SIG', sig);
  out.targets = { n: L.length, ok: r.ok, err: r.error || '' };
}

/* ══════════ ④ TIN THẦU + EMAIL ══════════ */
const PW_ME = { local: 'cong-khai', mail: '', pic: 'Công khai', level: '', admin: false, boss: false, pub: 1 };
/** tiến độ các gói của 1 chủ đầu tư (dùng chung bộ dựng Tender Map) */
function pwPipe_(inv, cache) {
  const k = wtNorm_(inv); if (cache[k]) return cache[k];
  let o = {}; try { o = wtfInvPart_(PW_ME, { pkgN: 60 }, [inv], (function () { const x = {}; x[k] = 1; return x; })()); } catch (e) { o = { err: String(e.message || e) }; }
  return (cache[k] = o);
}
const PW_STEP = { kh: 'Kế hoạch lựa chọn nhà thầu', tb: 'Thông báo mời thầu', mo: 'Đã đóng / mở thầu', kq: 'Kết quả lựa chọn nhà thầu' };
function pwEvents_(sub, pipe, first) {
  const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  const lim = Utilities.formatDate(new Date(Date.now() - (first ? PW.FIRST_DAYS : 45) * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  const onlyKq = sub.recv === PW.RECV[1];
  return (pipe.pipe || []).filter(function (o) {
    const d = o.stage === 'kq' ? (o.kq || {}).date : o.stage === 'mo' ? (o.tb || {}).close : o.stage === 'tb' ? (o.tb || {}).date : (o.kh || {}).date;
    if (onlyKq && o.stage !== 'kq') return false;
    if (!d || d < lim) return o.stage === 'tb' && (o.tb || {}).close >= today && !sub.seen[o.b + '|tb'];
    return !sub.seen[o.b + '|' + o.stage];
  });
}
function pwGroupsRe_(g) {
  const w = wtS_(g).split(/[,;\n]+/).map(function (x) { return wtNorm_(x); }).filter(function (x) { return x.length > 2; });
  return w.length ? w : null;
}
function pwRel_(o, G) {
  if (!G) return '';
  const txt = wtNorm_([o.name].concat((o.lines || []).map(function (l) { return l.it + ' ' + l.s; })).concat((o.goods || []).map(function (g) { return g; })).join(' '));
  return G.filter(function (w) { return (' ' + txt + ' ').indexOf(' ' + w) >= 0; }).join(', ');
}
function pwD_(d) { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(wtS_(d)); return m ? m[3] + '/' + m[2] + '/' + m[1] : wtS_(d); }
function pwFmt_(n) { n = Math.round(+n || 0); return n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''; }
function pwNo_(o) { return wtS_((o.kq || {}).no || (o.tb || {}).no || (o.kh || {}).no || o.no || o.b); }
function pwPg_(o) { return (o.pg && (o.pg.kqdt || o.pg.tbmt || o.pg.khmt)) || ''; }
function pwBuild_(subs, cache, bids) {
  const ex = pwExec_(), first = !subs.some(function (s) { return s.last; });
  const byStep = { kh: [], tb: [], mo: [], kq: [] }, keys = [], claude = [];
  const G = pwGroupsRe_(subs.map(function (s) { return s.groups; }).join(','));
  subs.forEach(function (s) {
    const P = pwPipe_(s.inv, cache);
    pwEvents_(s, P, !s.last).forEach(function (o) {
      const k = o.b + '|' + o.stage; keys.push([s, k]);
      o.inv = s.inv; o.rel = pwRel_(o, G);
      byStep[o.stage].push(o);
    });
  });
  const n = keys.length; if (!n) return null;
  const sortRel = function (a, b) { return (b.rel ? 1 : 0) - (a.rel ? 1 : 0) || String(b.date || '').localeCompare(String(a.date || '')); };
  const link = function (o) { const u = pwPg_(o); return u ? mstA_(pwNo_(o), u) : mstE_(pwNo_(o)); };
  const name = function (o) { return '<b>' + mstE_(String(o.name || '').slice(0, 160)) + '</b><br><span style="color:#5A6B78">' + mstE_(o.inv) + '</span>' + (o.rel ? '<br>' + mstC_('Khớp: ' + mstE_(o.rel), 'good') : ''); };
  const docs = function (o) { return (o.docs || []).slice(0, 4).map(function (d) { return mstE_(d.n); }).join('<br>') || (o.hs === 'agent' ? 'cần VNeGP Agent' : ''); };
  const B = [mstP_('Xin chào,'), mstP_('Có <b>' + n + ' cập nhật mới</b> của ' + subs.length + ' chủ đầu tư bạn đang theo dõi' + (first ? ' (lần đầu: tình hình ' + PW.FIRST_DAYS + ' ngày gần đây)' : '') + '.')];
  let sec = 0;
  if (byStep.kq.length) {
    B.push(mstH_((++sec) + '. KẾT QUẢ LỰA CHỌN NHÀ THẦU (' + byStep.kq.length + ')'));
    B.push(mstTable_(['Gói thầu', 'Số TBMT', 'Nhà thầu trúng', 'Giá trúng (VND)'], byStep.kq.sort(sortRel).slice(0, 25).map(function (o) {
      const kq = o.kq || {}; return [name(o), link(o) + '<br>' + mstE_(pwD_(kq.date)), mstE_(kq.winner || '—'), pwFmt_(kq.win)]; }), { w: [300, 120, 180, 100] }));
    byStep.kq.forEach(function (o) { claude.push('KẾT QUẢ | ' + o.inv + ' | ' + o.name + ' | ' + pwNo_(o) + ' | trúng: ' + ((o.kq || {}).winner || '') + ' | giá trúng ' + pwFmt_((o.kq || {}).win)); });
  }
  if (byStep.mo.length) {
    B.push(mstH_((++sec) + '. ĐÃ ĐÓNG THẦU · MỞ THẦU (' + byStep.mo.length + ')'));
    B.push(mstTable_(['Gói thầu', 'Số TBMT', 'Nhà thầu tham dự (giá thấp nhất)', 'Giá gói (VND)'], byStep.mo.sort(sortRel).slice(0, 25).map(function (o) {
      const bd = bids[o.b], lots = bd ? Object.keys(bd.lots || {}) : [];
      const t = bd ? bd.n + ' nhà thầu' + (lots.length > 1 ? ' · ' + lots.length + ' phần' : '') + '<br>' + lots.slice(0, 2).map(function (l) { return (bd.lots[l].top || []).slice(0, 3).map(function (x, i) { return (i + 1) + '. ' + mstE_(x[0]) + ' — ' + pwFmt_(x[1]); }).join('<br>'); }).join('<br>') : 'Chưa có biên bản mở thầu';
      return [name(o), link(o) + '<br>đóng ' + mstE_(pwD_((o.tb || {}).close)), t, pwFmt_((o.tb || {}).price || o.price)]; }), { w: [260, 110, 230, 100] }));
    byStep.mo.forEach(function (o) { const bd = bids[o.b]; claude.push('MỞ THẦU | ' + o.inv + ' | ' + o.name + ' | ' + pwNo_(o) + ' | ' + (bd ? bd.n + ' nhà thầu' : 'chưa có biên bản')); });
  }
  if (byStep.tb.length) {
    B.push(mstH_((++sec) + '. THÔNG BÁO MỜI THẦU (' + byStep.tb.length + ')'));
    B.push(mstTable_(['Gói thầu', 'Số TBMT', 'Đóng thầu · hình thức', 'Giá gói (VND)', 'Hồ sơ đã tải'], byStep.tb.sort(sortRel).slice(0, 25).map(function (o) {
      const tb = o.tb || {}; return [name(o), link(o) + '<br>' + mstE_(pwD_(tb.date)), mstE_(pwD_(tb.close)) + '<br>' + mstE_(tb.form || ''), pwFmt_(tb.price), docs(o)]; }), { w: [230, 100, 140, 90, 140] }));
    byStep.tb.forEach(function (o) { const tb = o.tb || {}; claude.push('MỜI THẦU | ' + o.inv + ' | ' + o.name + ' | ' + pwNo_(o) + ' | đóng thầu ' + pwD_(tb.close) + ' | ' + (tb.form || '') + ' | giá gói ' + pwFmt_(tb.price) + ((o.lines || []).length ? ' | danh mục: ' + o.lines.slice(0, 6).map(function (l) { return l.it; }).join('; ') : '')); });
  }
  if (byStep.kh.length) {
    B.push(mstH_((++sec) + '. KẾ HOẠCH LỰA CHỌN NHÀ THẦU (' + byStep.kh.length + ')'));
    B.push(mstTable_(['Kế hoạch / gói', 'Số KHLCNT', 'Giá (VND)'], byStep.kh.sort(sortRel).slice(0, 25).map(function (o) { return [name(o), link(o) + '<br>' + mstE_(pwD_((o.kh || {}).date)), pwFmt_((o.kh || {}).price || o.price)]; }), { w: [430, 150, 120] }));
    byStep.kh.forEach(function (o) { claude.push('KẾ HOẠCH | ' + o.inv + ' | ' + o.name + ' | ' + pwNo_(o) + ' | giá ' + pwFmt_((o.kh || {}).price || o.price)); });
  }
  const grp = subs.map(function (s) { return s.groups; }).filter(String).join(', ');
  B.push(mstH_((++sec) + '. DÁN VÀO CLAUDE ĐỂ PHÂN TÍCH'));
  const prompt = 'Bạn là chuyên viên phân tích đấu thầu thiết bị, vật tư y tế. Nhóm sản phẩm của tôi: ' + (grp || '(điền nhóm sản phẩm)') + '.\n'
    + 'Dưới đây là tin thầu mới (nguồn muasamcong). Với mỗi gói: (1) có liên quan nhóm sản phẩm của tôi không, (2) đang ở bước nào và việc tôi cần làm trước hạn,'
    + ' (3) hình thức lựa chọn nhà thầu và thời gian thực hiện hợp đồng ảnh hưởng gì, (4) nếu đã mở thầu / có kết quả: ai cạnh tranh, giá ra sao, vì sao trúng / trượt. Cuối cùng xếp 5 gói ưu tiên.\n\n'
    + claude.slice(0, 60).join('\n');
  B.push(mstP_('<div style="font-family:Aptos,Arial,sans-serif;font-size:10pt;white-space:pre-wrap;border:1px solid #BFBFBF;background:#F7F7F7;padding:8px">' + mstE_(prompt) + '</div>'));
  B.push(mstP_('Xem đủ danh sách gói + hàng hóa trúng thầu: ' + mstA_('file Theo dõi gói thầu', pwUrl_()) + '. Mở gói trên muasamcong: bấm số TBMT (hoặc gõ số vào ô tìm kiếm ở trang chủ).'));
  B.push(mstP_('<span style="font-size:9pt;color:#7F7F7F">Đang theo dõi: ' + subs.map(function (s) { return mstE_(s.inv) + ' (' + mstA_('huỷ', ex + '?action=wPubOff&t=' + s.tok + '&i=' + s.id) + ')'; }).join(' · ') + '</span>'));
  B.push(mstSign_(PW.FROM, 'Email tự động — dữ liệu lấy từ thông tin công khai trên muasamcong.mof.gov.vn.'));
  return { html: mstDoc_(B, 'Tin thầu mới'), n: n, keys: keys, sub: 'Tin thầu mới: ' + n + ' cập nhật · ' + subs.map(function (s) { return s.inv; }).join(', ').slice(0, 80) };
}
function pwDigest_(out, opt) {
  opt = opt || {};
  const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), P = pwP_();
  if (!opt.force && !opt.dry) {
    if (P.getProperty('PW_DAY') === today) { out.digest = 'đã gửi hôm nay'; return; }
    const h = pwHour_(); if (h < PW.HOUR_FROM || h > PW.HOUR_TO) { out.digest = 'ngoài giờ gửi'; return; }
  }
  const all = pwSubs_().filter(function (s) { return s.st === PW.ST.ON && s.inv && (!opt.mail || s.mail === opt.mail); });
  const byMail = {}; all.forEach(function (s) { (byMail[s.mail] = byMail[s.mail] || []).push(s); });
  const cache = {}, t0 = Date.now(); let sent = 0, skipped = 0; const prev = [];
  // nhà thầu tham dự của các gói đã đóng thầu (1 lần đọc file tổng)
  const nos = {};
  all.forEach(function (s) { (pwPipe_(s.inv, cache).pipe || []).forEach(function (o) { if (o.stage === 'mo' && /^IB/.test(o.b)) nos[o.b] = 1; }); });
  let bids = {}; try { bids = Object.keys(nos).length ? wtmtBidders_(Object.keys(nos).slice(0, 200)) : {}; } catch (e) { out.bidErr = String(e.message || e).slice(0, 120); }
  Object.keys(byMail).forEach(function (m) {
    if (Date.now() - t0 > 240000 || sent >= PW.MAIL_DAY) { skipped++; return; }
    const S = byMail[m], E = pwBuild_(S, cache, bids);
    if (!E) return;
    if (opt.dry) { prev.push({ to: pwMask_(m), n: E.n, html: opt.html ? E.html : undefined, sub: E.sub }); return; }
    try {
      mmhAutoMail_({ to: m, subject: E.sub, htmlBody: E.html, name: PW.FROM }, 'pubwatch');
      const now = wtNow_();
      E.keys.forEach(function (x) { x[0].seen[x[1]] = now.slice(0, 10); });
      S.forEach(function (s) { s.last = now; const ks = Object.keys(s.seen); if (ks.length > 600) ks.sort(function (a, b) { return String(s.seen[a]).localeCompare(String(s.seen[b])); }).slice(0, ks.length - 600).forEach(function (k) { delete s.seen[k]; }); pwSubPut_(s); });
      sent++;
    } catch (e) { out.mailErr = String(e.message || e).slice(0, 200); }
  });
  if (!opt.dry && !opt.mail && !skipped) P.setProperty('PW_DAY', today);
  out.digest = { people: Object.keys(byMail).length, sent: sent, skipped: skipped, preview: opt.dry ? prev : undefined };
}

/* tab "Gói thầu đang theo dõi" + "Kết quả trúng thầu (hàng hóa)" — 1 lần / ngày hoặc khi danh sách theo dõi đổi */
function pwTabs_(out, force) {
  const ss = pwBook_(); if (!ss) return;
  const subs = pwSubs_().filter(function (s) { return s.st === PW.ST.ON && s.inv; });
  const invs = {}; subs.forEach(function (s) { invs[wtNorm_(s.inv)] = s.inv; });
  const sig = Object.keys(invs).sort().join('|') + '#' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  if (!force && pwP_().getProperty('PW_TAB_SIG') === sig) { out.tabs = 'same'; return; }
  const cache = {}, rows = [], lim = Utilities.formatDate(new Date(Date.now() - PW.PKG_MONTHS * 30.5 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  Object.keys(invs).forEach(function (k) {
    (pwPipe_(invs[k], cache).pipe || []).forEach(function (o) {
      const tb = o.tb || {}, kq = o.kq || {}, kh = o.kh || {}, d = kq.date || tb.date || kh.date || o.date || '';
      if (d && d < lim) return;
      rows.push([invs[k], PW_STEP[o.stage] || o.stage, pwNo_(o), wtS_(o.name).slice(0, 300), d, +(tb.price || kh.price || o.price) || '', tb.close || '', tb.form || '', kq.winner || '', +kq.win || '', '', (o.docs || []).length || '', pwPg_(o) || PW.MSC]);
    });
  });
  rows.sort(function (a, b) { return String(b[4]).localeCompare(String(a[4])); });
  const write = function (name, head, R) {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    const last = sh.getLastRow(); if (last > 1) sh.getRange(2, 1, last - 1, Math.max(head.length, sh.getLastColumn())).clearContent();
    if (sh.getMaxRows() < R.length + 2) sh.insertRowsAfter(sh.getMaxRows(), R.length + 2 - sh.getMaxRows());
    if (R.length) sh.getRange(2, 1, R.length, head.length).setValues(R);
  };
  write(PW.TAB.PKG, PW.PKG_HEAD, rows);
  // hàng hóa trúng thầu (file tổng Danh sách hàng hóa — dữ liệu gọn wtgData_)
  let G = [];
  try {
    const D = wtgData_();
    G = (D.rows || []).filter(function (r) { return invs[wtNorm_(r[2])]; }).slice(0, PW.GOODS_MAX)
      .map(function (r) { return [r[1], r[2], wtS_(r[3]).slice(0, 200), r[4], r[5], wtS_(r[6]).slice(0, 160), wtS_(r[7]).slice(0, 200), r[8], r[9], +r[10] || r[10], +r[12] || r[12], +r[13] || r[13], wtS_(r[11]).slice(0, 300)]; });
  } catch (e) { out.goodsErr = String(e.message || e).slice(0, 160); }
  write(PW.TAB.GOODS, PW.GOODS_HEAD, G);
  pwP_().setProperty('PW_TAB_SIG', sig);
  out.tabs = { pkgs: rows.length, goods: G.length };
}

/* ══════════ LỊCH ══════════ */
function pwEnsureTrig_(force) {
  const P = pwP_(); if (!force && P.getProperty('PW_TRIG') === '1') return;
  try { if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'pwTick'; })) ScriptApp.newTrigger('pwTick').timeBased().everyMinutes(10).create(); P.setProperty('PW_TRIG', '1'); }
  catch (e) { Logger.log('pwEnsureTrig_: ' + e.message); }
}
function pwTick() {
  const c = CacheService.getScriptCache(); if (c.get('pw_run')) return; c.put('pw_run', '1', 300);
  const out = { at: wtNow_() }, P = pwP_();
  try {
    if (!pwBook_()) return;
    try { pwReg_(out); } catch (e) { out.regErr = String(e.message || e).slice(0, 200); }
    try { pwTargets_(out); } catch (e) { out.tgtErr = String(e.message || e).slice(0, 200); }
    try { pwInvFill_(pwBook_(), false); } catch (e) { out.invErr = String(e.message || e).slice(0, 200); }
    try { pwTabs_(out, false); } catch (e) { out.tabErr = String(e.message || e).slice(0, 200); }
    try { pwDigest_(out, {}); } catch (e) { out.digErr = String(e.message || e).slice(0, 200); }
  } finally { P.setProperty('PW_LAST', JSON.stringify(out).slice(0, 4000)); c.remove('pw_run'); }
  return out;
}
/* lệnh qua web app (key = 8 ký tự cuối Script ID) */
function pwAction_(a, p) {
  if (a === 'wPubOk' || a === 'wPubOff') return null;   // trang HTML — wtRoute_
  if (!wtauKeyOk_(p.key)) return { ok: false, code: 'KEY', error: 'Khoá không đúng.' };
  if (a === 'wPubSetup') return pwSetup_(p);
  if (a === 'wPubTick') { CacheService.getScriptCache().remove('pw_run'); if (wtTrue_(p.tabs)) pwP_().deleteProperty('PW_TAB_SIG'); return { ok: true, res: pwTick() }; }
  if (a === 'wPubDry') { const out = {}; pwDigest_(out, { dry: 1, html: wtTrue_(p.html), mail: wtS_(p.mail).toLowerCase() }); return { ok: true, res: out }; }
  if (a === 'wPubSend') { const out = {}; pwDigest_(out, { force: 1, mail: wtS_(p.mail).toLowerCase() }); return { ok: true, res: out }; }
  if (a === 'wPubStat') {
    const S = pwSubs_(), st = {}; S.forEach(function (s) { st[s.st] = (st[s.st] || 0) + 1; });
    return { ok: true, v: PW.VER, url: pwUrl_(), exec: pwExec_(), subs: S.length, byStatus: st, investors: Object.keys(S.reduce(function (o, s) { if (s.st === PW.ST.ON) o[s.key] = 1; return o; }, {})).length,
      last: wtJson_(pwP_().getProperty('PW_LAST') || '', null), list: S.slice(-40).map(function (s) { return [s.id, pwMask_(s.mail), s.inv, s.st, s.last]; }) };
  }
  return { ok: false, error: 'Không có lệnh ' + a };
}
