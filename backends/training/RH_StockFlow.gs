/**
 * ============================================================================
 *  RH_StockFlow.gs — app "MMH StockFlow" (theo dõi xử lý đơn hàng Back office) — BẢN THỬ (07/12/2026, người dùng yêu cầu)
 * ============================================================================
 *  App: ManiMedicalHanoi/MMH-StockFlow (PWA, cài được Android + iOS). Quy trình MMHSOP_002: PO ⇒ kiểm tồn ⇒ Đàm Hà xác nhận
 *  ngày giao (≤ 30 phút) ⇒ NPP chốt · PI ⇒ lấy hàng ⇒ dán tem, đóng gói ⇒ kiểm, đóng thùng ⇒ kế toán xác nhận thanh toán
 *  ⇒ hải quan (đơn xuất khẩu) ⇒ giao hàng + HĐ VAT. App tính trạng thái; máy chủ chỉ lưu, khoá phiên bản, ghi nhật ký, gửi email.
 *
 *  DỮ LIỆU THỬ — không đụng file thật của Đàm Hà / Đàm Việt (order-ha, order-viet):
 *    Google Sheet "MMH StockFlow · dữ liệu thử" (Script Property SF_BOOK) — tab ORDERS · TASKS · STAFF (Id · Json · Ver · Upd),
 *    EVENTS (Seq · At · Json), FILES (nhật ký tài liệu), PUSH (máy bật thông báo), MAIL (nhật ký email thử).
 *    Thư mục Drive "MMH StockFlow · Hồ sơ đơn hàng (thử)" (SF_ROOT) ▸ <mã đơn> ▸ <bước> ▸ ảnh / PDF / email tải lên.
 *  Đăng nhập thử: mã SF.PIN (đổi: Script Property SF_PIN) + chọn vai trên app. Email thử: CHỈ gửi tới email người thử nhập
 *  (miền công ty), qua hàng chờ mmh.notify (mmhAutoMail_), ≤ SF.MAIL_DAY thư / ngày / địa chỉ.
 *
 *  API (GET hoặc POST payload JSON) — đi thẳng ở doGet / doPost (sfRoute_):
 *    sfLogin  {pin, mail} ⇒ {mailOk, links}
 *    sfBoot   {since?}  ⇒ {ver, orders, tasks, staff, events, links}   (since = ver đang có ⇒ {same:true})
 *    sfSave   {pin, who, role, items: [{k:'o'|'t'|'s', obj, base?, del?}], evs?: [{k,o,t,b,to:[…],mail?}], mail?, rid}
 *             ⇒ {ver, items}  (base ≠ phiên bản đang lưu ⇒ code STALE + bản mới, KHÔNG ghi gì)
 *    sfUpload {pin, who, order, step, name, mime, b64} ⇒ {file:{id, url, thumb, name}}
 *    sfReset  {pin, who, orders, tasks, staff} ⇒ thay toàn bộ dữ liệu thử (giữ file Drive)
 *    sfPush   {sub, who, role, op}   ·   sfPushJobs / sfPushGone / sfDiag {key = 8 ký tự cuối Script ID}
 *  Thông báo đẩy: như RH_XuatHang — lệnh ghi có sự kiện ⇒ workflow sf-push.yml (mmh-backend) ⇒ tools/push/sf-push.mjs.
 *
 *  v1.1 (07/12/2026): app chuyển sang kho MMH-StockFlow (SF.APP). Đăng nhập email công ty (`tk`, phiên Training Hub) ⇒ người thật
 *  đóng đúng vai của mình (tab THAM GIA: Pic · Vai · Tên nhân viên kho — Admin phân vai trên app: sfPeople / sfPeopleSave);
 *  Admin đổi vai được (as=1). Mã thử (pin) vẫn dùng được: một người đóng nhiều vai.
 *  Sự kiện có mức lv: 0 = chỉ chuông trong app · 1 = đẩy ra màn hình · 2 = việc cần làm ngay (đẩy, email người thật). Ngoài
 *  7:00–20:00 chỉ đẩy lv 2. sfTick_ (hwWarm 5 phút, T2–T7 7:00–19:00) nhắc / leo thang theo GIỜ LÀM VIỆC 8:15–12:00 · 13:00–17:00:
 *  ngày giao 20 / 30 phút (P2-02), phản hồi NPP 2 / 3 giờ (P2-03), sắp giao chưa thanh toán, giao hôm nay chưa đóng thùng (13:30),
 *  đã giao chưa HĐ VAT (16:00), việc chưa nhận 15 phút, việc lâu hơn 1,5 lần dự kiến, tổng hợp 17:15 cho GĐ / HOD. Xem trước: sfTick&key=&dry=1.
 *
 *  v1.2 (08/12/2026, người dùng rà soát bản thử): theo đúng file "Order Processing Tracking" của Đàm Hà (backend order-ha):
 *    sfMaster {tk|pin} ⇒ danh mục mã hàng (tab Master A:C = mã · tên · nhóm hàng) + định mức phút / cái (E:G = công đoạn · nhóm · phút),
 *    đọc thẳng file (SF.MASTER_ID, đổi: Script Property SF_MASTER_ID), đệm 6 giờ; app tính thời gian = SL × định mức theo nhóm × công đoạn.
 *    Đơn mới lưu o.units = [{k: 'thùng|nhóm', ct, g, qty, m:[lấy, dán tem, kiểm] (phút; 0 = không cần)}]; việc lưu t.units = [[k, phần]].
 *    Nhân viên xác nhận GIỜ LÀM từ–đến (staff.avail[yyyy-mm-dd] = {s:[[từ,đến]…], conf}) trước tối đa 3 ngày làm việc hoặc đầu ngày.
 *    sfTick_ thêm: nhắc xác nhận giờ làm (7:45 nhân viên, 8:30 Đàm Hà), việc chưa bắt đầu sau giờ dự kiến 15 phút (nhân viên) / 30 phút
 *    (Đàm Hà), việc quá giờ dự kiến (nhân viên) / 1,5 lần (Đàm Hà), sự cố chưa xử lý 15 phút (Đàm Hà) / 30 phút (Trưởng phòng),
 *    sự cố chờ NPP 60 phút (Đàm Việt). Thời gian tính theo giờ làm việc, việc chuyển sang ngày mới tính lại từ 8:15.
 *  v1.3 (08/12/2026): EVENTS giữ 20.000 dòng (lịch sử đơn + sự cố); sfHist {oid | n, k} đọc lịch sử. Nhắc trước hạn cho nhân viên: sắp đến giờ
 *    bắt đầu (≤ 5 phút), còn ≤ 10 phút theo định mức (thông báo có nút "Xin thêm 15 phút" — act 'more'). Thông báo của việc mở thẳng việc (#t=).
 *  v1.4 (08/12/2026): mã đăng nhập kho (sc) + nhật ký việc kho — RH_StockFlowKho.gs. Giờ làm nhân viên gửi ⇒ Đàm Hà xác nhận (avail.st wait | ok),
 *    nhắc Đàm Hà khi giờ làm chờ xác nhận quá 30 phút làm việc.
 *  v1.5 (08/12/2026): ghi đơn có cờ o.sheet sang 2 file Sheet thật + đọc lại trạng thái — RH_StockFlowSheet.gs (action sfSheet, sfsSoon_ sau lệnh lưu, sfsTick_ trong hwWarm).
 * ============================================================================
 */
var SF = {
  PIN: 'MMH2026', NAME: 'MMH StockFlow · dữ liệu thử', ROOT: 'MMH StockFlow · Hồ sơ đơn hàng (thử)', WF: 'sf-push.yml',
  APP: 'https://manimedicalhanoi.github.io/MMH-StockFlow/',   // v1.1 (07/12/2026): kho riêng; link cũ MMH-FY67-Turnover/stockflow/ tự chuyển
  GH: ['Pic', 'Vai', 'Tên nhân viên kho', 'Lúc', 'Người phân'],   // tab THAM GIA — người thật tham gia thử (đăng nhập email công ty)
  VAI: { admin: 1, gd: 1, hod: 1, ql: 1, ss: 1, kt: 1, xnk: 1, nv: 1 }, MAIL_REAL_DAY: 40,
  H: ['Id', 'Json', 'Ver', 'Upd'], EH: ['Seq', 'At', 'Json'], FH: ['At', 'Đơn', 'Bước', 'Tên file', 'Link', 'File ID', 'Người tải'],
  PH: ['Endpoint', 'P256dh', 'Auth', 'Who', 'Role', 'At', 'Fail'], MH: ['At', 'To', 'Tiêu đề', 'Người nhận thật', 'Kết quả'],
  TABS: { o: 'ORDERS', t: 'TASKS', s: 'STAFF' }, KEEP_EV: 20000,   // v1.3: giữ nhật ký lâu (lịch sử đơn, sự cố) MAIL_DAY: 60,
  MAIL_RE: /@(manimedicalhanoi\.com|mani\.inc)$/i,
  MASTER_ID: '17sdhTuhvmdw4IJGqElNqp2iIi5gt03JQj2GEqk4CpM4', MASTER_TAB: 'Master'   // v1.2: file Order Processing Tracking (Đàm Hà)
};
var SF_MEM = {};
function sfBook_() {
  if (SF_MEM.ss) return SF_MEM.ss;
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('SF_BOOK'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(SF.NAME);
    P.setProperty('SF_BOOK', ss.getId());
    var first = ss.getSheets()[0]; first.setName('ORDERS'); first.getRange(1, 1, 1, 4).setValues([SF.H]);
    ['TASKS', 'STAFF'].forEach(function (n) { ss.insertSheet(n).getRange(1, 1, 1, 4).setValues([SF.H]); });
    ss.insertSheet('EVENTS').getRange(1, 1, 1, SF.EH.length).setValues([SF.EH]);
    ss.insertSheet('FILES').getRange(1, 1, 1, SF.FH.length).setValues([SF.FH]);
    ss.insertSheet('PUSH').getRange(1, 1, 1, SF.PH.length).setValues([SF.PH]);
    ss.insertSheet('MAIL').getRange(1, 1, 1, SF.MH.length).setValues([SF.MH]);
    try { DriveApp.getFileById(ss.getId()).moveTo(sfRoot_()); } catch (e) {}
    try { DriveApp.getFileById(ss.getId()).setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  }
  SF_MEM.ss = ss; return ss;
}
function sfRoot_() {
  if (SF_MEM.root) return SF_MEM.root;
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('SF_ROOT'), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) {
    f = DriveApp.createFolder(SF.ROOT);
    P.setProperty('SF_ROOT', f.getId());
    sfShare_(f);
  }
  SF_MEM.root = f; return f;
}
/** Dữ liệu thử ⇒ ai có link trong công ty xem được; miền không cho thì ai có link (ảnh thu nhỏ hiện được trên app) */
function sfShare_(f) {
  try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); return 'anyone'; } catch (e) {}
  try { f.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); return 'domain'; } catch (e) {}
  return 'private';
}
function sfSub_(parent, name) {
  var it = parent.getFoldersByName(name);
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; }
  return parent.createFolder(name);
}
function sfSh_(n) {
  var ss = sfBook_(), sh = ss.getSheetByName(n);
  if (!sh && n === 'THAM GIA') { sh = ss.insertSheet(n); sh.getRange(1, 1, 1, SF.GH.length).setValues([SF.GH]); }
  return sh;
}
function sfKey_(p) { return hubNorm(p.key) === ScriptApp.getScriptId().slice(-8); }
function sfPinOk_() { return PropertiesService.getScriptProperties().getProperty('SF_PIN') || SF.PIN; }
function sfPin_(p) { return hubNorm(p.pin) === sfPinOk_() && hubNorm(p.who).length > 0 && hubNorm(p.who).length <= 40; }
/* ---------- v1.1: đăng nhập email công ty (phiên Training Hub `tk`) — người thật đóng đúng vai của mình ---------- */
function sfPeopleMap_() {
  var sh = sfSh_('THAM GIA'), last = sh.getLastRow(), m = {};
  if (last >= 2) sh.getRange(2, 1, last - 1, 3).getValues().forEach(function (r) { var k = hubNorm(r[0]); if (k && SF.VAI[hubNorm(r[1])]) m[k] = { role: hubNorm(r[1]), staff: hubNorm(r[2]) }; });
  return m;
}
/** Danh tính của lượt gọi: tk ⇒ người thật (vai theo tab THAM GIA; Admin đổi vai được), không tk ⇒ mã thử (một người nhiều vai) */
function sfAuth_(p) {
  if (hubNorm(p.sc)) return sfkAuth_(p);   // v1.4: nhân viên kho / người hỗ trợ vào bằng mã số (RH_StockFlowKho.gs)
  if (hubNorm(p.tk)) {
    var c = rhCheck(p.tk); if (c.err) return { err: c.err, code: 'AUTH' };
    var u = c.u, a = sfPeopleMap_()[u.pic] || null, role = a ? a.role : '', who = a ? (role === 'nv' ? (a.staff || u.pic) : u.pic) : u.pic;
    if (u.admin && hubNorm(p.as) === '1' && SF.VAI[hubNorm(p.role)]) { role = hubNorm(p.role); who = role === 'nv' ? (hubNorm(p.who) || u.pic) : u.pic; }
    if (!role && u.admin) role = 'admin';
    return { real: 1, pic: u.pic, who: who, role: role, admin: !!u.admin, local: u.local, dept: u.dept || '' };
  }
  if (!sfPin_(p)) return { err: 'Mã thử không đúng.', code: 'PIN' };
  return { real: 0, who: hubNorm(p.who), role: hubNorm(p.role).slice(0, 20) };
}
function apiSfPeople(p) {
  var a = sfAuth_(p); if (a.err || !(a.admin || a.role === 'admin')) { if (!sfKey_(p)) return { ok: false, code: 'AUTH', error: 'Chỉ Admin.' }; }
  var m = sfPeopleMap_();
  var users = rhUsers().filter(function (u) { return u.active; }).map(function (u) { var x = m[u.pic] || {}; return { pic: u.pic, dept: u.dept || '', title: u.title || '', role: x.role || '', staff: x.staff || '' }; });
  return { ok: true, people: users };
}
function apiSfPeopleSave(p) {
  var a = sfAuth_(p); if (a.err || !(a.admin || a.role === 'admin')) return { ok: false, code: 'AUTH', error: 'Chỉ Admin phân vai người tham gia thử.' };
  var pic = hubNorm(p.pic), role = hubNorm(p.role), staff = hubNorm(p.staff).slice(0, 40);
  if (!pic) return { ok: false, error: 'Thiếu tên.' };
  if (role && !SF.VAI[role]) return { ok: false, error: 'Vai không hợp lệ.' };
  hubWithLock(function () {
    var sh = sfSh_('THAM GIA'), last = sh.getLastRow(), row = 0;
    if (last >= 2) { var V = sh.getRange(2, 1, last - 1, 1).getValues(); for (var i = 0; i < V.length; i++) if (hubNorm(V[i][0]) === pic) { row = i + 2; break; } }
    if (!role) { if (row) sh.deleteRow(row); return; }
    var vals = [pic, role, role === 'nv' ? (staff || pic) : '', new Date(), a.pic || a.who];
    if (row) sh.getRange(row, 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals);
  });
  sfBump_();
  return apiSfPeople(p);
}
function sfJ_(s, d) { try { return typeof s === 'string' ? JSON.parse(s) : (s || d); } catch (e) { return d; } }
function sfVer_() { return +(PropertiesService.getScriptProperties().getProperty('SF_VER') || 0); }
function sfBump_() { var v = sfVer_() + 1; PropertiesService.getScriptProperties().setProperty('SF_VER', String(v)); CacheService.getScriptCache().remove('sf:boot'); return v; }

function sfRows_(tab) {
  var sh = sfSh_(tab), last = sh.getLastRow(); if (last < 2) return { sh: sh, rows: [] };
  var V = sh.getRange(2, 1, last - 1, 3).getValues(), rows = [];
  V.forEach(function (r, i) { if (r[0]) { var o = sfJ_(String(r[1]), null); if (o) { o._ver = +r[2] || 1; rows.push({ row: i + 2, id: String(r[0]), o: o }); } } });
  return { sh: sh, rows: rows };
}
function sfEvents_(n) {
  var sh = sfSh_('EVENTS'), last = sh.getLastRow(); if (last < 2) return [];
  var k = Math.min(n || 80, last - 1), V = sh.getRange(last - k + 1, 1, k, 3).getValues();
  return V.map(function (r) { var e = sfJ_(String(r[2]), {}); e.seq = +r[0]; return e; }).reverse();
}
function sfLinks_() {
  var P = PropertiesService.getScriptProperties();
  return { book: 'https://docs.google.com/spreadsheets/d/' + (P.getProperty('SF_BOOK') || '') + '/edit', folder: 'https://drive.google.com/drive/folders/' + (P.getProperty('SF_ROOT') || ''), log: sfkLogLink_() };
}
function apiSfBoot(p) {
  sfBook_();
  var v = sfVer_();
  if (hubNorm(p.since) && +p.since === v) return { ok: true, same: true, ver: v };
  if (hubNorm(p.sc)) { var KA = sfAuth_(p); if (KA.err) return { ok: false, code: KA.code, error: KA.err }; return sfkBoot_(KA, v); }   // v1.4: phiên mã — chỉ việc của mình
  var sc = CacheService.getScriptCache(), hit = sc.get('sf:boot');
  if (hit) { var h = sfJ_(hit, null); if (h && h.ver === v) return h; }
  var out = { ok: true, ver: v, orders: sfRows_('ORDERS').rows.map(function (x) { return x.o; }), tasks: sfRows_('TASKS').rows.map(function (x) { return x.o; }),
    staff: sfRows_('STAFF').rows.map(function (x) { return x.o; }), events: sfEvents_(80), links: sfLinks_() };
  var s = JSON.stringify(out); if (s.length < 95000) sc.put('sf:boot', s, 600);
  return out;
}
function sfAddEvent_(ev, who, role) {
  var sh = sfSh_('EVENTS'), last = sh.getLastRow();
  var seq = last >= 2 ? (+sh.getRange(last, 1).getValue() || 0) + 1 : 1;
  ev = ev || {}; ev.by = who; ev.role = role; ev.at = Date.now();
  ['k', 'o', 't', 'b', 'st', 'rk'].forEach(function (k) { if (ev[k] != null) ev[k] = String(ev[k]).slice(0, 400); });
  ev.lv = Math.max(0, Math.min(2, ev.lv == null ? 1 : +ev.lv || 0));
  if (!Array.isArray(ev.to)) ev.to = [];
  ev.to = ev.to.slice(0, 12).map(function (x) { return String(x).slice(0, 40); });
  delete ev.mail;
  sh.appendRow([seq, new Date(), JSON.stringify(ev)]);
  if (last > SF.KEEP_EV + 60) sh.deleteRows(2, last - SF.KEEP_EV);
  return seq;
}
function apiSfSave(p) {
  var A = sfAuth_(p); if (A.err) return { ok: false, code: A.code, error: A.err };
  if (A.real && !A.role) return { ok: false, code: 'NOROLE', error: 'Bạn chưa được phân vai trong bản thử. Nhờ Admin (Giang) phân vai.' };
  var rid = hubNorm(p.rid), sc = CacheService.getScriptCache();
  if (rid) { var prev = sc.get('sf:rid:' + rid); if (prev) return sfJ_(prev, { ok: true }); }
  var items = sfJ_(p.items, []); if (!Array.isArray(items) || items.length > 40) return { ok: false, error: 'Dữ liệu không hợp lệ.' };
  var evs = sfJ_(p.evs, []); if (!Array.isArray(evs)) evs = [];
  var who = A.who, role = A.role, mailTo = A.real ? '' : hubNorm(p.mail).toLowerCase();
  for (var i = 0; i < items.length; i++) {
    var it = items[i]; if (!it || !SF.TABS[it.k] || !it.obj || !hubNorm(it.obj.id)) return { ok: false, error: 'Thiếu mã của dữ liệu.' };
    if (JSON.stringify(it.obj).length > 45000) return { ok: false, error: 'Dữ liệu quá lớn.' };
  }
  var out = hubWithLock(function () {
    var D = {}, stale = [];
    items.forEach(function (it) {
      var tab = SF.TABS[it.k]; D[tab] = D[tab] || sfRows_(tab);
      var cur = null; D[tab].rows.forEach(function (x) { if (x.id === String(it.obj.id)) cur = x; });
      it._cur = cur;
      if (cur && it.base != null && it.base !== '' && +it.base !== cur.o._ver) stale.push({ k: it.k, obj: cur.o });
    });
    if (stale.length) return { ok: false, code: 'STALE', error: 'Dữ liệu vừa được người khác cập nhật.', items: stale, ver: sfVer_() };
    if (A.code) { for (var j = 0; j < items.length; j++) { var bad = sfkCheck_(A, items[j]); if (bad) return { ok: false, code: 'DENY', error: bad }; } }
    var prev = {}; items.forEach(function (it) { if (it.k === 't' && it._cur) prev[String(it.obj.id)] = it._cur.o; });
    var saved = [];
    items.forEach(function (it) {
      var tab = SF.TABS[it.k], sh = D[tab].sh, cur = it._cur, o = it.obj;
      if (it.del) { if (cur) { sh.getRange(cur.row, 1, 1, 4).clearContent(); } saved.push({ k: it.k, id: o.id, del: true }); return; }
      var ver = cur ? cur.o._ver + 1 : 1;
      delete o._ver; o.upd = Date.now(); o.updBy = who;
      var js = JSON.stringify(o);
      if (cur) sh.getRange(cur.row, 2, 1, 3).setValues([[js, ver, new Date()]]);
      else { sh.appendRow([String(o.id), js, ver, new Date()]); D[tab] = sfRows_(tab); }
      o._ver = ver; saved.push({ k: it.k, obj: o });
    });
    if (A.code) { try { evs = evs.slice(0, 6).concat(sfkStageEv_(saved, prev)); } catch (e) {} }   // v1.4: máy nhân viên (phiên mã) không thấy cả đơn ⇒ máy chủ báo khâu xong / đến lượt
    var seqs = evs.slice(0, 10).map(function (e) { return { seq: sfAddEvent_(sfJ_(JSON.stringify(e), {}), who, role), e: e }; });
    try { sfkLog_(saved, prev, who); } catch (e) {}   // v1.4: nhật ký việc kho (hoàn thành / báo sự cố)
    return { ok: true, ver: sfBump_(), items: saved, seqs: seqs };
  });
  if (out.ok) {
    var mails = [];
    (out.seqs || []).forEach(function (x) {
      if (!x.e) return;
      if (A.real) { if (+x.e.lv >= 2) mails.push(sfMailReal_(x.e, who, role)); }
      else if (x.e.mail) mails.push(sfMail_(mailTo, x.e, who, role));
    });
    out.mails = mails;
    delete out.seqs;
    if (evs.length) { try { out.kick = sfKick_(); } catch (e) { out.kick = 'lỗi'; } }
  }
  if (out.ok) { try { if (typeof sfsSoon_ === 'function') sfsSoon_(out.items); } catch (e) {} }   // v1.5: ghi sang 2 file Sheet thật (RH_StockFlowSheet.gs)
  if (rid && out.ok) sc.put('sf:rid:' + rid, JSON.stringify(out), 900);
  return out;
}
/** Email thử: chỉ tới địa chỉ người thử nhập (miền công ty); nội dung ghi rõ người nhận thật theo quy trình */
function sfMail_(to, e, who, role) {
  var sh = sfSh_('MAIL'), real = (e.toNames || e.to || []).join(', ');
  if (!to) return 'không có email người thử';
  if (!SF.MAIL_RE.test(to)) { sh.appendRow([new Date(), to, e.t, real, 'bỏ qua: không phải email công ty']); return 'bỏ qua: email không thuộc công ty'; }
  var day = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd'), P = PropertiesService.getScriptProperties(), k = 'SF_MAILN_' + day + '_' + to;
  var n = +(P.getProperty(k) || 0); if (n >= SF.MAIL_DAY) return 'đã đủ ' + SF.MAIL_DAY + ' thư thử hôm nay';
  P.setProperty(k, String(n + 1));
  var subj = '[Thử] ' + String(e.t || 'MMH StockFlow').slice(0, 150);
  var rows = [['Đơn hàng', mstE_(e.o || '—')], ['Bước', mstE_(e.st || '—')], ['Người thực hiện', mstE_(who) + (role ? ' (' + mstE_(e.roleName || role) + ')' : '')], ['Người nhận thật', mstE_(real || '—')]];
  var html = mstDoc_([
    mstP_('Dear ' + mstE_(e.dear || 'anh/chị') + ','),
    mstP_(mstE_(e.b || '')),
    mstKv_(rows),
    (e.lines && e.lines.length) ? mstUl_(e.lines.slice(0, 12).map(function (x) { return mstE_(String(x)); })) : '',
    mstP_('Mở đơn trên app: ' + mstA_('MMH StockFlow', SF.APP + (e.o ? '#o=' + encodeURIComponent(e.oid || e.o) : ''))),
    mstP_('<i>Đây là email của bản thử: hệ thống chỉ gửi tới ' + mstE_(to) + ' thay cho người nhận thật (' + mstE_(real || '—') + ').</i>'),
    mstSign_('Hệ thống MMH StockFlow', 'Email tự động — vui lòng không trả lời trực tiếp email này.')
  ], subj);
  var res = 'đã xếp hàng gửi';
  try { mmhAutoMail_({ to: to, subject: subj, htmlBody: html, name: 'MMH StockFlow' }, 'stockflow'); }
  catch (err) { res = 'lỗi: ' + String(err && err.message || err).slice(0, 120); }
  sh.appendRow([new Date(), to, subj, real, res]);
  return res;
}
function apiSfUpload(p) {
  var A = sfAuth_(p); if (A.err) return { ok: false, code: A.code, error: A.err };
  var b64 = String(p.b64 || ''); if (!b64 || b64.length > 14e6) return { ok: false, error: 'File trống hoặc quá lớn (tối đa ~10 MB).' };
  var order = hubNorm(p.order).replace(/[\\\/:*?"<>|]/g, '-').slice(0, 60) || 'Chưa có mã đơn';
  var step = hubNorm(p.step).replace(/[\\\/:*?"<>|]/g, '-').slice(0, 60) || 'Khác';
  var name = hubNorm(p.name).replace(/[\\\/:*?"<>|]/g, '-').slice(0, 140) || ('file_' + Date.now());
  var mime = hubNorm(p.mime) || 'application/octet-stream';
  var blob = Utilities.newBlob(Utilities.base64Decode(b64.replace(/^data:[^,]*,/, '')), mime, name);
  var dir = sfSub_(sfSub_(sfRoot_(), order), step), f = dir.createFile(blob);
  try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  var id = f.getId(), url = f.getUrl();
  sfSh_('FILES').appendRow([new Date(), order, step, name, url, id, A.who]);
  var od = sfSub_(sfRoot_(), order);
  return { ok: true, file: { id: id, url: url, thumb: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800', name: name, mime: mime, folder: dir.getUrl(), ofolder: od.getUrl() } };
}
/** Kiểm mã thử (màn đăng nhập) + email nhận thư thử có thuộc miền công ty không */
function apiSfLogin(p) {
  if (hubNorm(p.sc)) {   // v1.4: mã đăng nhập kho
    var k = sfAuth_(p); if (k.err) return { ok: false, code: k.code, error: k.err };
    sfkTouch_(k);
    return { ok: true, me: { who: k.who, role: 'nv', type: k.type, code: 1 } };
  }
  if (hubNorm(p.tk)) {
    var a = sfAuth_(p); if (a.err) return { ok: false, code: a.code, error: a.err };
    return { ok: true, me: { pic: a.pic, who: a.who, role: a.role, admin: a.admin, dept: a.dept }, links: sfLinks_() };
  }
  if (hubNorm(p.pin) !== sfPinOk_()) return { ok: false, code: 'PIN', error: 'Mã thử không đúng.' };
  var m = hubNorm(p.mail).toLowerCase();
  return { ok: true, mailOk: !m || SF.MAIL_RE.test(m), links: sfLinks_() };
}
function apiSfReset(p) {
  var A = sfAuth_(p); if (A.err) return { ok: false, code: A.code, error: A.err };
  if (A.real && !(A.admin || A.role === 'admin')) return { ok: false, code: 'AUTH', error: 'Chỉ Admin tạo lại dữ liệu mẫu.' };
  var L = { ORDERS: sfJ_(p.orders, []), TASKS: sfJ_(p.tasks, []), STAFF: sfJ_(p.staff, []) }, who = A.who;
  if (!Array.isArray(L.ORDERS) || L.ORDERS.length > 120) return { ok: false, error: 'Dữ liệu mẫu không hợp lệ.' };
  return hubWithLock(function () {
    var n = 0;
    Object.keys(L).forEach(function (tab) {
      var sh = sfSh_(tab), last = sh.getLastRow(); if (last >= 2) sh.deleteRows(2, last - 1);
      var rows = (L[tab] || []).filter(function (o) { return o && o.id; }).map(function (o) { delete o._ver; return [String(o.id), JSON.stringify(o), 1, new Date()]; });
      if (rows.length) sh.getRange(2, 1, rows.length, 4).setValues(rows);
      n += rows.length;
    });
    try { sfkSeedCodes_(L.STAFF, who); } catch (e) {}   // v1.4: nhân viên mẫu có sẵn mã đăng nhập
    var es = sfSh_('EVENTS'), el = es.getLastRow(); if (el >= 2) es.deleteRows(2, el - 1);
    sfAddEvent_({ k: 'reset', t: 'Đã tạo lại dữ liệu mẫu', b: who + ' tạo lại dữ liệu thử.', to: [] }, who, hubNorm(p.role));
    PropertiesService.getScriptProperties().setProperty('SF_PUSH_SEQ', '1');
    PropertiesService.getScriptProperties().deleteProperty('SF_REM');
    return { ok: true, ver: sfBump_(), n: n };
  });
}

/* ---------- Thông báo đẩy (giống RH_XuatHang) ---------- */
function apiSfPush(p) {
  var sub = sfJ_(p.sub, null), ep = sub && String(sub.endpoint || '');
  if (!/^https:\/\//.test(ep) || ep.length > 900) return { ok: false, error: 'Đăng ký thông báo không hợp lệ.' };
  var on = hubNorm(p.op) !== 'off', who = hubNorm(p.who).slice(0, 40), role = hubNorm(p.role).slice(0, 20);
  if (hubNorm(p.tk) || hubNorm(p.sc)) { var A = sfAuth_(p); if (!A.err) { who = A.who; role = A.role; } }
  hubWithLock(function () {
    var sh = sfSh_('PUSH'), last = sh.getLastRow(), row = 0;
    if (last >= 2) { var V = sh.getRange(2, 1, last - 1, 1).getValues(); for (var i = 0; i < V.length; i++) if (String(V[i][0]) === ep) { row = i + 2; break; } }
    if (!on) { if (row) sh.deleteRow(row); return; }
    var vals = [ep, String(sub.keys && sub.keys.p256dh || ''), String(sub.keys && sub.keys.auth || ''), who, role, new Date(), 0];
    if (row) sh.getRange(row, 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals);
  });
  return { ok: true, on: on };
}
function sfSubs_() {
  var sh = sfSh_('PUSH'), last = sh.getLastRow(); if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, SF.PH.length).getValues().filter(function (r) { return r[0] && r[1] && r[2]; })
    .map(function (r) { return { ep: String(r[0]), p256dh: String(r[1]), auth: String(r[2]), who: String(r[3]), role: String(r[4]) }; });
}
/** Máy nhận: sự kiện ghi người / vai nhận (to). Bản thử một người đóng nhiều vai ⇒ máy đang ở vai nào nhận theo vai đó. */
function sfWants_(s, ev) {
  if (s.who && s.who === ev.by && s.role === ev.role) return false;
  var to = ev.to || [];
  return to.indexOf('*') >= 0 || to.indexOf(s.role) >= 0 || (s.who && to.indexOf(s.who) >= 0);
}
function apiSfPushJobs(p) {
  if (!sfKey_(p)) return { ok: false, code: 'KEY' };
  var sc = CacheService.getScriptCache(); sc.put('sfp:run', '1', 45);
  var P = PropertiesService.getScriptProperties(), from = +(P.getProperty('SF_PUSH_SEQ') || 0);
  var evs = sfEvents_(40).filter(function (e) { return e.seq > from; }).reverse();
  if (!evs.length) return { ok: true, jobs: [], seq: from };
  var subs = sfSubs_(), jobs = [], h = +Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'H');
  var quiet = h < 7 || h >= 20;                      // ngoài giờ: chỉ báo việc cần làm ngay (lv 2)
  evs.forEach(function (e) {
    var lv = e.lv == null ? 1 : +e.lv;
    if (lv < 1 || (quiet && lv < 2)) return;          // lv 0 = chỉ ghi chuông trong app, không đẩy ra màn hình khoá
    subs.forEach(function (s) {
      if (sfWants_(s, e)) jobs.push({ ep: s.ep, p256dh: s.p256dh, auth: s.auth, title: e.t || 'MMH StockFlow', body: e.b || '', act: e.act || '', url: SF.APP + (e.tid && s.role === 'nv' ? '#t=' + encodeURIComponent(e.tid) : e.oid ? '#o=' + encodeURIComponent(e.oid) : ''), tag: 'sf-' + (e.oid || e.seq) + (e.rk ? '-r' : ''), urgent: lv >= 2 ? 1 : 0 });
    });
  });
  var top = evs[evs.length - 1].seq; P.setProperty('SF_PUSH_SEQ', String(top));
  return { ok: true, jobs: jobs.slice(0, 200), seq: top, events: evs.length };
}
function apiSfPushGone(p) {
  if (!sfKey_(p)) return { ok: false, code: 'KEY' };
  var eps = sfJ_(p.eps, []), n = 0;
  hubWithLock(function () {
    var sh = sfSh_('PUSH'), last = sh.getLastRow(); if (last < 2) return;
    var V = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = V.length - 1; i >= 0; i--) if (eps.indexOf(String(V[i][0])) >= 0) { sh.deleteRow(i + 2); n++; }
  });
  return { ok: true, removed: n };
}
function sfKick_() {
  var sc = CacheService.getScriptCache();
  if (sc.get('sfp:run')) return 'đang chạy';
  if (sc.get('sfp:kick')) return 'vừa gọi';
  if (!sfSubs_().length) return 'chưa máy nào bật thông báo';
  if (typeof wtkTok_ !== 'function' || !wtkTok_()) return 'chưa có token';
  sc.put('sfp:kick', '1', 90);
  var d = wtkGh_('post', '/actions/workflows/' + SF.WF + '/dispatches', { ref: 'main' });
  PropertiesService.getScriptProperties().setProperty('SF_KICK_LAST', JSON.stringify({ at: new Date().toISOString(), code: d.code }));
  return d.code;
}
function apiSfDiag(p) {
  if (!sfKey_(p)) return { ok: false, code: 'KEY' };
  var P = PropertiesService.getScriptProperties();
  sfBook_(); sfRoot_();
  var out = { ok: true, links: sfLinks_(), ver: sfVer_(), orders: sfRows_('ORDERS').rows.length, tasks: sfRows_('TASKS').rows.length, staff: sfRows_('STAFF').rows.length,
    subs: sfSubs_().length, pushSeq: P.getProperty('SF_PUSH_SEQ'), kick: P.getProperty('SF_KICK_LAST'), token: !!(typeof wtkTok_ === 'function' && wtkTok_()) };
  if (hubNorm(p.op) === 'share') { out.share = sfShare_(sfRoot_()); }
  if (hubNorm(p.op) === 'mail') { var m = sfSh_('MAIL'), l = m.getLastRow(); out.mail = l >= 2 ? m.getRange(Math.max(2, l - 9), 1, Math.min(10, l - 1), SF.MH.length).getDisplayValues() : []; }
  return out;
}

/* ---------- v1.1: email tới NGƯỜI THẬT đang tham gia thử (đăng nhập email công ty, có vai ở tab THAM GIA) ---------- */
function sfMailReal_(e, who, role) {
  var m = sfPeopleMap_(), to = e.to || [], all = to.indexOf('*') >= 0, users = rhUsers(), out = [];
  var P = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd');
  Object.keys(m).forEach(function (pic) {
    var a = m[pic], name = a.role === 'nv' ? (a.staff || pic) : pic;
    if (name === who) return;
    if (!(all || to.indexOf(a.role) >= 0 || to.indexOf(name) >= 0 || to.indexOf(pic) >= 0)) return;
    var u = null; users.forEach(function (x) { if (x.pic === pic && x.active) u = x; }); if (!u) return;
    var addr = u.local + '@' + HUB.SEND_DOMAIN, k = 'SF_MAILR_' + day + '_' + u.local, n = +(P.getProperty(k) || 0);
    if (n >= SF.MAIL_REAL_DAY) { out.push(pic + ': đủ thư hôm nay'); return; }
    P.setProperty(k, String(n + 1));
    var subj = '[Thử] ' + String(e.t || 'MMH StockFlow').slice(0, 150);
    var rows = [['Đơn hàng', mstE_(e.o || '—')], ['Bước', mstE_(e.st || '—')], ['Người thực hiện', mstE_(who)]];
    var html = mstDoc_([
      mstP_('Dear ' + mstE_(name) + ','),
      mstP_(mstE_(e.b || '')),
      mstKv_(rows),
      (e.lines && e.lines.length) ? mstUl_(e.lines.slice(0, 12).map(function (x) { return mstE_(String(x)); })) : '',
      mstP_('Mở đơn trên app: ' + mstA_('MMH StockFlow', SF.APP + (e.oid ? '#o=' + encodeURIComponent(e.oid) : ''))),
      mstP_('<i>Email của bản thử MMH StockFlow (dữ liệu thử, không phải đơn hàng thật).</i>'),
      mstSign_('Hệ thống MMH StockFlow', 'Email tự động — vui lòng không trả lời trực tiếp email này.')
    ], subj);
    try { mmhAutoMail_({ to: addr, subject: subj, htmlBody: html, name: 'MMH StockFlow' }, 'stockflow'); out.push(pic + ': đã xếp hàng gửi'); }
    catch (err) { out.push(pic + ': lỗi ' + String(err && err.message || err).slice(0, 80)); }
    try { sfSh_('MAIL').appendRow([new Date(), addr, subj, pic, 'người thật']); } catch (x) {}
  });
  return out.length ? out.join(' · ') : 'không có người tham gia nhận';
}

/* ---------- v1.1: giờ làm việc (theo file Order Processing Tracking: 8:15–12:00, 13:00–17:00, nghỉ Chủ nhật) ---------- */
var SFW = { S: 8 * 60 + 15, L1: 12 * 60, L2: 13 * 60, E: 17 * 60, TZ: 7 * 3600e3 };
function sfWorkMins_(a, b) {
  if (!a || !b || b <= a) return 0;
  var tot = 0, d0 = Math.floor((a + SFW.TZ) / 864e5), d1 = Math.floor((b + SFW.TZ) / 864e5);
  for (var d = d0; d <= d1 && d - d0 < 60; d++) {
    var base = d * 864e5 - SFW.TZ, wd = new Date(d * 864e5).getUTCDay(); if (wd === 0) continue;
    [[SFW.S, SFW.L1], [SFW.L2, SFW.E]].forEach(function (w) {
      var s = Math.max(a, base + w[0] * 60000), e = Math.min(b, base + w[1] * 60000); if (e > s) tot += (e - s) / 60000;
    });
  }
  return Math.round(tot);
}
function sfDone_(o, k) {
  var S = o.steps || {};
  if (k === 'pi' && !S.pi) return !!(S.chot && S.chot.done);
  if (k === 'vat' && !S.vat) return !!(S.giao && S.giao.done && (S.giao.files || []).some(function (f) { return f && f.slot === 'vat'; }));
  return !!(S[k] && S[k].done);
}
function sfStageDone_(o, tasks, stage) {
  if (o.units && o.units.length) {   // v1.2: theo đơn vị thùng × nhóm hàng, việc có thể tách phần
    var need = o.units.filter(function (u) { return u.m && +u.m[stage] > 0; }); if (!need.length) return true;
    var got = {}; tasks.forEach(function (t) { if (t.oid === o.id && +t.stage === stage && t.st === 'done') (t.units || []).forEach(function (x) { got[x[0]] = (got[x[0]] || 0) + (+x[1] || 0); }); });
    return need.every(function (u) { return (got[u.k] || 0) >= 0.999; });
  }
  var n = 0; (o.lines || []).forEach(function (l) { n += +l.ct || 0; }); if (!n) return false;
  var dn = {}; tasks.forEach(function (t) { if (t.oid === o.id && +t.stage === stage && t.st === 'done') (t.cartons || []).forEach(function (c) { dn[c] = 1; }); });
  return Object.keys(dn).length >= n;
}
/* v1.2: đầu giờ làm của 1 người trong ngày (khung giờ đã xác nhận, không có ⇒ 8:15) */
function sfDayStart_(s, day) {
  var a = s && s.avail && s.avail[day], m = SFW.S;
  if (a && a.s && a.s.length) { var p = String(a.s[0][0] || '').split(':'); if (p.length === 2) m = +p[0] * 60 + +p[1]; }
  return Date.parse(day + 'T00:00:00Z') - SFW.TZ + m * 60000;
}
/** v1.2: danh mục mã hàng + định mức phút / cái từ file Order Processing Tracking (tab Master) */
function sfMasterRead_() {
  var C = CacheService.getScriptCache();
  var n = +(C.get('sf:mst:n') || 0);
  if (n) { var parts = C.getAll(Array.apply(null, Array(n)).map(function (_, i) { return 'sf:mst:' + i; })), str = '', ok = true;
    for (var i = 0; i < n; i++) { var x = parts['sf:mst:' + i]; if (x == null) { ok = false; break; } str += x; }
    if (ok) { try { return JSON.parse(str); } catch (e) {} } }
  var id = PropertiesService.getScriptProperties().getProperty('SF_MASTER_ID') || SF.MASTER_ID;
  var sh = SpreadsheetApp.openById(id).getSheetByName(SF.MASTER_TAB);
  if (!sh) throw new Error('Không thấy tab "' + SF.MASTER_TAB + '" trong file Order Processing Tracking.');
  var last = sh.getLastRow(), V = last >= 1 ? sh.getRange(1, 1, last, 7).getDisplayValues() : [], codes = [], seen = {}, norms = {}, head = -1;
  V.forEach(function (r, i) {
    var c = String(r[0]).trim(), nm = String(r[1]).trim(), g = String(r[2]).trim();
    if (c && g && c !== '`' && !seen[c]) { seen[c] = 1; codes.push([c, nm, g]); }
    if (String(r[4]).trim() === 'Quy trình') head = i;
    if (head >= 0 && i > head) {
      var st = String(r[4]).trim(), ng = String(r[5]).trim(), m = parseFloat(String(r[6]).replace(',', '.')), k = +st.charAt(0);
      if (ng && k >= 1 && k <= 3 && isFinite(m)) {
        var key = ng; Object.keys(norms).forEach(function (x) { if (x.toLowerCase() === ng.toLowerCase()) key = x; });
        (norms[key] = norms[key] || [null, null, null])[k - 1] = m;
      }
    }
  });
  var out = { codes: codes, norms: norms, at: Date.now(), src: 'Order Processing Tracking ▸ ' + SF.MASTER_TAB };
  var js = JSON.stringify(out), put = {}, k2 = Math.ceil(js.length / 90000);
  for (var j = 0; j < k2; j++) put['sf:mst:' + j] = js.substr(j * 90000, 90000);
  put['sf:mst:n'] = String(k2); try { C.putAll(put, 21600); } catch (e) {}
  return out;
}
function apiSfMaster(p) {
  if (!sfAuth_(p)) return { ok: false, code: 'AUTH', error: 'Cần đăng nhập.' };
  try { var m = sfMasterRead_(); return { ok: true, codes: m.codes, norms: m.norms, at: m.at, src: m.src }; }
  catch (e) { return { ok: false, code: 'NOACCESS', error: 'Chưa đọc được tab Master của file Order Processing Tracking (' + String(e && e.message || e).slice(0, 120) + '). Chia sẻ file cho tài khoản chạy Training Hub.' }; }
}
/** Nhắc việc / leo thang tự động (trigger hwWarm 5 phút; hoặc action sfTick&key=…&dry=1 để xem trước). Mỗi lời nhắc 1 lần (khoá rk). */
function sfTick_(dry) {
  var P = PropertiesService.getScriptProperties(); if (!P.getProperty('SF_BOOK')) return 'chưa có dữ liệu';
  var now = Date.now(), vn = new Date(now + SFW.TZ), H = vn.getUTCHours(), Mi = vn.getUTCMinutes(), wd = vn.getUTCDay();
  var today = vn.toISOString().slice(0, 10), hm = H * 60 + Mi;
  if (!dry && (wd === 0 || H < 7 || H >= 19)) return 'ngoài giờ';
  var rem = sfJ_(P.getProperty('SF_REM'), {}) || {}, evs = [];
  Object.keys(rem).forEach(function (k) { if (now - rem[k] > 10 * 864e5) delete rem[k]; });
  var orders = sfRows_('ORDERS').rows.map(function (x) { return x.o; }).filter(function (o) { return !o.hist; });
  var tasks = sfRows_('TASKS').rows.map(function (x) { return x.o; });
  function add(rk, e) { if (rem[rk]) return; rem[rk] = now; e.rk = rk; evs.push(e); }
  function E(o, k, t, b, to, lv, st) { return { k: k, o: o ? o.code : '', oid: o ? o.id : '', t: t, b: b, to: to, lv: lv, st: st || '' }; }
  orders.forEach(function (o) {
    var S = o.steps || {}, code = o.code + ' · ' + o.npp;
    if (sfDone_(o, 'giao') && sfDone_(o, 'vat')) return;
    // 1) Đàm Hà xác nhận ngày giao ≤ 30 phút làm việc (P2-02)
    if (S.ngay && S.ngay.req && !S.ngay.done) {
      var m = sfWorkMins_(S.ngay.req, now);
      if (m >= 30) add('ng2|' + o.id, E(o, 'remind', 'Quá 30 phút chưa xác nhận ngày giao · ' + o.code, code + ': Đàm Việt xin ngày giao đã ' + m + ' phút làm việc. Cần xác nhận ngay (KPI P2-02).', ['ql', 'hod'], 2, 'Xác nhận ngày giao'));
      else if (m >= 20) add('ng1|' + o.id, E(o, 'remind', 'Còn ' + (30 - m) + ' phút để xác nhận ngày giao · ' + o.code, code + ': hạn 30 phút làm việc (KPI P2-02).', ['ql'], 2, 'Xác nhận ngày giao'));
    }
    // 2) Phản hồi NPP (gửi xác nhận + PI) ≤ 3 giờ làm việc từ lúc nhận PO (P2-03)
    var rcv = +o.rcv || (S.po && S.po.at) || 0;
    if (rcv && !sfDone_(o, 'pi')) {
      var m2 = sfWorkMins_(rcv, now);
      if (m2 >= 180) add('po2|' + o.id, E(o, 'remind', 'Quá 3 giờ chưa phản hồi NPP · ' + o.code, code + ': nhận PO đã ' + Math.floor(m2 / 60) + ' giờ ' + (m2 % 60) + ' phút làm việc, chưa gửi xác nhận + PI (KPI P2-03).', ['ss', 'hod'], 2, 'Gửi xác nhận + PI'));
      else if (m2 >= 120) add('po1|' + o.id, E(o, 'remind', 'Còn ' + (180 - m2) + ' phút để phản hồi NPP · ' + o.code, code + ': hạn 3 giờ làm việc từ lúc nhận PO (KPI P2-03).' + (S.ngay && !S.ngay.done ? ' Đang chờ Đàm Hà xác nhận ngày giao.' : ''), ['ss'], 2, 'Gửi xác nhận + PI'));
    }
    // 3) Sắp tới ngày giao mà chưa xác nhận thanh toán (thanh toán trước khi giao — MMHSOP_002 bước 4)
    if (o.due && sfDone_(o, 'pi') && !sfDone_(o, 'tt') && hm >= 9 * 60) {
      var dd = Math.round((Date.parse(o.due + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 864e5);
      if (dd <= 1) add('pay|' + o.id + '|' + today, E(o, 'remind', (dd < 0 ? 'Quá ngày giao' : dd === 0 ? 'Giao hôm nay' : 'Giao ngày mai') + ' · chưa xác nhận thanh toán · ' + o.code, code + ': kho chỉ xuất được khi Kế toán xác nhận đã nhận tiền. Đàm Việt nhắc NPP nếu chưa chuyển.', ['kt', 'ss'], 2, 'Xác nhận thanh toán'));
    }
    // 4) Giao hôm nay mà kho chưa đóng thùng xong (sau 13:30)
    if (o.due === today && sfDone_(o, 'chot') && !sfStageDone_(o, tasks, 2) && hm >= 13 * 60 + 30)
      add('pack|' + o.id + '|' + today, E(o, 'remind', 'Giao hôm nay, chưa đóng thùng xong · ' + o.code, code + ': kiểm tra người đang làm / giao thêm người.', ['ql'], 2, 'Đóng gói'));
    // 5) Đã giao mà chưa xuất HĐ VAT (cuối ngày giao)
    if (sfDone_(o, 'giao') && !sfDone_(o, 'vat')) {
      var gAt = S.giao.at || 0, gDay = new Date(gAt + SFW.TZ).toISOString().slice(0, 10);
      if (gDay < today || hm >= 16 * 60) add('vat|' + o.id, E(o, 'remind', 'Đã giao, chưa xuất HĐ VAT · ' + o.code, code + ': HĐ VAT xuất trong ngày giao (MMHSOP_002 bước 5).', ['kt'], 2, 'Xuất HĐ VAT'));
    }
  });
  // 7) v1.2: việc kho — chưa nhận, chưa bắt đầu sau giờ dự kiến, quá giờ, sự cố chưa xử lý (thời gian = giờ làm việc)
  var staff = sfRows_('STAFF').rows.map(function (x) { return x.o; }).filter(function (s) { return s.active !== false; });
  var SM = {}; staff.forEach(function (s) { SM[s.name] = s; });
  tasks.forEach(function (t) {
    if (t.st === 'done' || t.st === 'cancel') return;
    if (t.st === 'new' && t.at && sfWorkMins_(t.at, now) >= 15) add('acc|' + t.id, { k: 'remind', o: t.code, oid: t.oid, tid: t.id, t: 'Việc chưa nhận · ' + t.code, b: 'Đàm Hà giao việc đã 15 phút, bạn chưa bấm Nhận.', to: [t.who], lv: 2, st: 'Giao việc' });
    if ((t.st === 'new' || t.st === 'queue') && t.date && t.date <= today) {
      var ps = t.date === today && t.pStart ? +t.pStart : sfDayStart_(SM[t.who], today), lm = sfWorkMins_(ps, now);
      if (lm >= 30) add('late2|' + t.id + '|' + today, { k: 'remind', o: t.code, oid: t.oid, tid: t.id, t: t.who + ' chưa bắt đầu việc · ' + t.code, b: 'Dự kiến bắt đầu từ ' + Utilities.formatDate(new Date(ps), 'Asia/Ho_Chi_Minh', 'HH:mm') + ', đã trễ ' + lm + ' phút. Xem lại lịch phân việc.', to: ['ql'], lv: 1, st: 'Đóng gói' });
      else if (lm >= 15) add('late1|' + t.id + '|' + today, { k: 'remind', o: t.code, oid: t.oid, tid: t.id, t: 'Đến giờ bắt đầu · ' + t.code, b: 'Việc dự kiến bắt đầu lúc ' + Utilities.formatDate(new Date(ps), 'Asia/Ho_Chi_Minh', 'HH:mm') + ', đã trễ ' + lm + ' phút.', to: [t.who], lv: 2, st: 'Đóng gói' });
    }
    // v1.3: sắp tới giờ bắt đầu (≤ 5 phút) · sắp hết giờ định mức (còn ≤ 10 phút) ⇒ chuông + nút "Xin thêm 15 phút" trên thông báo
    if ((t.st === 'new' || t.st === 'queue') && t.date === today && t.pStart && t.pStart - now <= 5 * 60000 && t.pStart - now > -5 * 60000)
      add('start|' + t.id + '|' + t.pStart, { k: 'remind', o: t.code, oid: t.oid, tid: t.id, t: 'Sắp đến giờ bắt đầu · ' + t.code, b: 'Việc tiếp theo bắt đầu lúc ' + Utilities.formatDate(new Date(+t.pStart), 'Asia/Ho_Chi_Minh', 'HH:mm') + '. Mở app bấm Bắt đầu.', to: [t.who], lv: 2, st: 'Đóng gói' });
    if (t.st === 'run' && t.start && t.plan) {
      var left = t.plan - sfWorkMins_(t.start, now) - (+t.prior || 0);
      if (left <= 10 && left > 0) add('soon|' + t.id + '|' + Math.round(t.plan), { k: 'remind', o: t.code, oid: t.oid, tid: t.id, act: 'more', t: 'Còn ' + Math.max(1, Math.round(left)) + ' phút theo định mức · ' + t.code, b: 'Xong thì bấm Hoàn thành. Cần thêm thời gian ⇒ bấm "Xin thêm 15 phút" (Đàm Hà được báo).', to: [t.who], lv: 2, st: 'Đóng gói' });
    }
    if (t.st === 'run' && t.start && t.plan) {
      var rm = sfWorkMins_(t.start, now) + (+t.prior || 0);
      if (rm > Math.max(t.plan * 1.5, t.plan + 10)) add('run|' + t.id, { k: 'remind', o: t.code, oid: t.oid, tid: t.id, t: 'Việc lâu hơn dự kiến · ' + t.code, b: t.who + ' làm đã ' + rm + ' phút / dự kiến ' + Math.round(t.plan) + ' phút. Kiểm tra có vướng gì không.', to: ['ql'], lv: 2, st: 'Đóng gói' });
      else if (rm > t.plan + 5) add('over|' + t.id, { k: 'remind', o: t.code, oid: t.oid, tid: t.id, t: 'Quá giờ dự kiến · ' + t.code, b: 'Bạn đã làm ' + rm + ' phút / dự kiến ' + Math.round(t.plan) + ' phút. Gặp vướng mắc thì bấm Báo sự cố.', to: [t.who], lv: 1, st: 'Đóng gói' });
    }
    var is = t.issue;
    if (t.st === 'issue' && is && is.at) {
      var im = sfWorkMins_(is.at, now);
      if (is.st === 'open' && im >= 30) add('iss2|' + t.id + '|' + is.at, { k: 'remind', o: t.code, oid: t.oid, tid: t.id, t: 'Sự cố chưa xử lý 30 phút · ' + t.code, b: (is.type || '') + ' · ' + t.who + ' đang chờ.', to: ['ql', 'hod'], lv: 2, st: 'Sự cố' });
      else if (is.st === 'open' && im >= 15) add('iss1|' + t.id + '|' + is.at, { k: 'remind', o: t.code, oid: t.oid, tid: t.id, t: 'Sự cố chờ bạn xử lý · ' + t.code, b: (is.type || '') + ' · ' + t.who + ' báo ' + im + ' phút trước.', to: ['ql'], lv: 2, st: 'Sự cố' });
      if (is.st === 'npp' && is.npAt && sfWorkMins_(is.npAt, now) >= 60) add('issn|' + t.id + '|' + is.npAt, { k: 'remind', o: t.code, oid: t.oid, tid: t.id, t: 'Sự cố chờ NPP trả lời · ' + t.code, b: (is.type || '') + ': cần NPP đồng ý trước khi kho làm tiếp.', to: ['ss'], lv: 2, st: 'Sự cố' });
    }
  });
  // 8) v1.2: nhắc xác nhận giờ làm hôm nay (7:45 nhân viên · 8:30 Đàm Hà)
  if (hm >= 7 * 60 + 45) {
    var unc = staff.filter(function (s) { var a = s.avail && s.avail[today]; return s.type !== 'help' && !(a && (a.conf || a.req)); });
    unc.forEach(function (s) { add('hrs|' + s.id + '|' + today, { k: 'remind', t: 'Xác nhận giờ làm hôm nay', b: 'Chọn giờ bắt đầu – kết thúc để Đàm Hà phân việc đúng thời gian trống của bạn.', to: [s.name], lv: 2, st: 'Giờ làm' }); });
    if (hm >= 8 * 60 + 30 && unc.length) add('hrsq|' + today, { k: 'remind', t: unc.length + ' người chưa xác nhận giờ làm hôm nay', b: unc.map(function (s) { return s.name; }).join(', ') + '. Lịch phân việc đang dùng giờ mặc định.', to: ['ql'], lv: 1, st: 'Giờ làm' });
  }
  // 9) v1.4: giờ làm / báo nghỉ nhân viên gửi mà Đàm Hà chưa xác nhận (30 phút làm việc) — nhắc 1 lần / người / ngày khai
  staff.forEach(function (s) {
    Object.keys(s.avail || {}).forEach(function (d) { var a = s.avail[d];
      if (d < today || !a || a.st !== 'wait' || !a.req) return;
      if (sfWorkMins_(+a.req, now) >= 30) add('hrw|' + s.id + '|' + d + '|' + a.req, { k: 'remind', t: 'Chờ bạn xác nhận giờ làm · ' + s.name, b: s.name + ' gửi ' + (a.leave ? 'báo nghỉ' : 'giờ làm') + ' ngày ' + d.slice(8) + '/' + d.slice(5, 7) + '. Mở Quỹ giờ để xác nhận.', to: ['ql'], lv: 1, st: 'Giờ làm' });
    });
  });
  // 6) Tổng hợp cuối ngày cho Giám đốc / Trưởng phòng (17:15)
  if (hm >= 17 * 60 + 15 && !rem['dig|' + today]) {
    var open = 0, late = 0, dToday = 0;
    orders.forEach(function (o) { if (sfDone_(o, 'giao')) { if (new Date((o.steps.giao.at || 0) + SFW.TZ).toISOString().slice(0, 10) === today) dToday++; return; } open++; if (o.due && o.due < today) late++; });
    add('dig|' + today, { k: 'digest', t: 'Tổng hợp xử lý đơn hôm nay', b: 'Đã giao ' + dToday + ' đơn · đang xử lý ' + open + ' · trễ hạn ' + late + '.', to: ['gd', 'hod'], lv: 1, st: 'Tổng hợp ngày' });
  }
  if (dry) return { dry: true, events: evs };
  if (!evs.length) { P.setProperty('SF_REM', JSON.stringify(rem)); return 0; }
  var real = Object.keys(sfPeopleMap_()).length > 0;
  hubWithLock(function () { evs.forEach(function (e) { sfAddEvent_(JSON.parse(JSON.stringify(e)), 'Hệ thống', 'sys'); }); sfBump_(); });
  P.setProperty('SF_REM', JSON.stringify(rem));
  if (real) evs.forEach(function (e) { if (e.lv >= 2) try { sfMailReal_(e, 'Hệ thống', 'sys'); } catch (x) {} });
  try { sfKick_(); } catch (x) {}
  return evs.length;
}
function apiSfTick(p) {
  if (!sfKey_(p)) return { ok: false, code: 'KEY' };
  return { ok: true, r: sfTick_(hubNorm(p.dry) === '1') };
}

/** v1.3: lịch sử — mọi sự kiện của 1 đơn (oid) hoặc N sự kiện gần nhất (≤ 600, lọc kind k) */
function apiSfHist(p) {
  if (!sfAuth_(p)) return { ok: false, code: 'AUTH', error: 'Cần đăng nhập.' };
  var sh = sfSh_('EVENTS'), last = sh.getLastRow(); if (last < 2) return { ok: true, events: [] };
  var A = sfAuth_(p);
  var oid = hubNorm(p.oid), ks = hubNorm(p.k) ? hubNorm(p.k).split(',') : null, n = Math.min(600, +p.n || 300), out = [];
  var V = sh.getRange(2, 1, last - 1, 3).getValues();
  for (var i = V.length - 1; i >= 0 && out.length < (oid ? 2000 : n); i--) {
    var e = sfJ_(String(V[i][2]), null); if (!e) continue;
    if (oid && e.oid !== oid) continue;
    if (ks && ks.indexOf(e.k) < 0) continue;
    if (A.code && e.by !== A.who && (e.to || []).indexOf(A.who) < 0) continue;   // phiên mã: chỉ việc của mình
    e.seq = +V[i][0]; out.push(e);
  }
  return { ok: true, events: out };
}
var SF_ROUTES = { sfSheet: function (p) { return apiSfSheet(p); }, sfCode: function (p) { return apiSfCode(p); }, sfHist: apiSfHist, sfMaster: apiSfMaster, sfPeople: apiSfPeople, sfPeopleSave: apiSfPeopleSave, sfTick: apiSfTick, sfLogin: apiSfLogin, sfBoot: apiSfBoot, sfSave: apiSfSave, sfUpload: apiSfUpload, sfReset: apiSfReset, sfPush: apiSfPush, sfPushJobs: apiSfPushJobs, sfPushGone: apiSfPushGone, sfDiag: apiSfDiag };
function sfRoute_(action, p) {
  var fn = SF_ROUTES[action]; if (!fn) return { ok: false, error: 'Không tìm thấy chức năng: ' + action };
  try { return fn(p); } catch (e) { return { ok: false, error: String(e && e.message || e).slice(0, 200) }; }
}
