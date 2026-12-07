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
 * ============================================================================
 */
var SF = {
  PIN: 'MMH2026', NAME: 'MMH StockFlow · dữ liệu thử', ROOT: 'MMH StockFlow · Hồ sơ đơn hàng (thử)', WF: 'sf-push.yml',
  APP: 'https://manimedicalhanoi.github.io/MMH-FY67-Turnover/stockflow/',  // đặt tạm; chuyển về MMH-StockFlow khi kho đó cấp quyền
  H: ['Id', 'Json', 'Ver', 'Upd'], EH: ['Seq', 'At', 'Json'], FH: ['At', 'Đơn', 'Bước', 'Tên file', 'Link', 'File ID', 'Người tải'],
  PH: ['Endpoint', 'P256dh', 'Auth', 'Who', 'Role', 'At', 'Fail'], MH: ['At', 'To', 'Tiêu đề', 'Người nhận thật', 'Kết quả'],
  TABS: { o: 'ORDERS', t: 'TASKS', s: 'STAFF' }, KEEP_EV: 400, MAIL_DAY: 60,
  MAIL_RE: /@(manimedicalhanoi\.com|mani\.inc)$/i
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
function sfSh_(n) { return sfBook_().getSheetByName(n); }
function sfKey_(p) { return hubNorm(p.key) === ScriptApp.getScriptId().slice(-8); }
function sfPinOk_() { return PropertiesService.getScriptProperties().getProperty('SF_PIN') || SF.PIN; }
function sfPin_(p) { return hubNorm(p.pin) === sfPinOk_() && hubNorm(p.who).length > 0 && hubNorm(p.who).length <= 40; }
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
  return { book: 'https://docs.google.com/spreadsheets/d/' + (P.getProperty('SF_BOOK') || '') + '/edit', folder: 'https://drive.google.com/drive/folders/' + (P.getProperty('SF_ROOT') || '') };
}
function apiSfBoot(p) {
  sfBook_();
  var v = sfVer_();
  if (hubNorm(p.since) && +p.since === v) return { ok: true, same: true, ver: v };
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
  ['k', 'o', 't', 'b', 'st'].forEach(function (k) { if (ev[k] != null) ev[k] = String(ev[k]).slice(0, 400); });
  if (!Array.isArray(ev.to)) ev.to = [];
  ev.to = ev.to.slice(0, 12).map(function (x) { return String(x).slice(0, 40); });
  delete ev.mail;
  sh.appendRow([seq, new Date(), JSON.stringify(ev)]);
  if (last > SF.KEEP_EV + 60) sh.deleteRows(2, last - SF.KEEP_EV);
  return seq;
}
function apiSfSave(p) {
  if (!sfPin_(p)) return { ok: false, code: 'PIN', error: 'Mã thử không đúng.' };
  var rid = hubNorm(p.rid), sc = CacheService.getScriptCache();
  if (rid) { var prev = sc.get('sf:rid:' + rid); if (prev) return sfJ_(prev, { ok: true }); }
  var items = sfJ_(p.items, []); if (!Array.isArray(items) || items.length > 40) return { ok: false, error: 'Dữ liệu không hợp lệ.' };
  var evs = sfJ_(p.evs, []); if (!Array.isArray(evs)) evs = [];
  var who = hubNorm(p.who), role = hubNorm(p.role).slice(0, 20), mailTo = hubNorm(p.mail).toLowerCase();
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
    var seqs = evs.slice(0, 6).map(function (e) { return { seq: sfAddEvent_(sfJ_(JSON.stringify(e), {}), who, role), e: e }; });
    return { ok: true, ver: sfBump_(), items: saved, seqs: seqs };
  });
  if (out.ok) {
    var mails = [];
    (out.seqs || []).forEach(function (x) { if (x.e && x.e.mail) mails.push(sfMail_(mailTo, x.e, who, role)); });
    out.mails = mails;
    delete out.seqs;
    if (evs.length) { try { out.kick = sfKick_(); } catch (e) { out.kick = 'lỗi'; } }
  }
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
  if (!sfPin_(p)) return { ok: false, code: 'PIN', error: 'Mã thử không đúng.' };
  var b64 = String(p.b64 || ''); if (!b64 || b64.length > 14e6) return { ok: false, error: 'File trống hoặc quá lớn (tối đa ~10 MB).' };
  var order = hubNorm(p.order).replace(/[\\\/:*?"<>|]/g, '-').slice(0, 60) || 'Chưa có mã đơn';
  var step = hubNorm(p.step).replace(/[\\\/:*?"<>|]/g, '-').slice(0, 60) || 'Khác';
  var name = hubNorm(p.name).replace(/[\\\/:*?"<>|]/g, '-').slice(0, 140) || ('file_' + Date.now());
  var mime = hubNorm(p.mime) || 'application/octet-stream';
  var blob = Utilities.newBlob(Utilities.base64Decode(b64.replace(/^data:[^,]*,/, '')), mime, name);
  var dir = sfSub_(sfSub_(sfRoot_(), order), step), f = dir.createFile(blob);
  try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  var id = f.getId(), url = f.getUrl();
  sfSh_('FILES').appendRow([new Date(), order, step, name, url, id, hubNorm(p.who)]);
  var od = sfSub_(sfRoot_(), order);
  return { ok: true, file: { id: id, url: url, thumb: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800', name: name, mime: mime, folder: dir.getUrl(), ofolder: od.getUrl() } };
}
/** Kiểm mã thử (màn đăng nhập) + email nhận thư thử có thuộc miền công ty không */
function apiSfLogin(p) {
  if (hubNorm(p.pin) !== sfPinOk_()) return { ok: false, code: 'PIN', error: 'Mã thử không đúng.' };
  var m = hubNorm(p.mail).toLowerCase();
  return { ok: true, mailOk: !m || SF.MAIL_RE.test(m), links: sfLinks_() };
}
function apiSfReset(p) {
  if (!sfPin_(p)) return { ok: false, code: 'PIN', error: 'Mã thử không đúng.' };
  var L = { ORDERS: sfJ_(p.orders, []), TASKS: sfJ_(p.tasks, []), STAFF: sfJ_(p.staff, []) }, who = hubNorm(p.who);
  if (!Array.isArray(L.ORDERS) || L.ORDERS.length > 120) return { ok: false, error: 'Dữ liệu mẫu không hợp lệ.' };
  return hubWithLock(function () {
    var n = 0;
    Object.keys(L).forEach(function (tab) {
      var sh = sfSh_(tab), last = sh.getLastRow(); if (last >= 2) sh.deleteRows(2, last - 1);
      var rows = (L[tab] || []).filter(function (o) { return o && o.id; }).map(function (o) { delete o._ver; return [String(o.id), JSON.stringify(o), 1, new Date()]; });
      if (rows.length) sh.getRange(2, 1, rows.length, 4).setValues(rows);
      n += rows.length;
    });
    var es = sfSh_('EVENTS'), el = es.getLastRow(); if (el >= 2) es.deleteRows(2, el - 1);
    sfAddEvent_({ k: 'reset', t: 'Đã tạo lại dữ liệu mẫu', b: who + ' tạo lại dữ liệu thử.', to: [] }, who, hubNorm(p.role));
    PropertiesService.getScriptProperties().setProperty('SF_PUSH_SEQ', '1');
    return { ok: true, ver: sfBump_(), n: n };
  });
}

/* ---------- Thông báo đẩy (giống RH_XuatHang) ---------- */
function apiSfPush(p) {
  var sub = sfJ_(p.sub, null), ep = sub && String(sub.endpoint || '');
  if (!/^https:\/\//.test(ep) || ep.length > 900) return { ok: false, error: 'Đăng ký thông báo không hợp lệ.' };
  var on = hubNorm(p.op) !== 'off', who = hubNorm(p.who).slice(0, 40), role = hubNorm(p.role).slice(0, 20);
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
  var subs = sfSubs_(), jobs = [];
  evs.forEach(function (e) {
    subs.forEach(function (s) {
      if (sfWants_(s, e)) jobs.push({ ep: s.ep, p256dh: s.p256dh, auth: s.auth, title: e.t || 'MMH StockFlow', body: e.b || '', url: SF.APP + (e.oid ? '#o=' + encodeURIComponent(e.oid) : ''), tag: 'sf-' + (e.oid || e.seq) });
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

var SF_ROUTES = { sfLogin: apiSfLogin, sfBoot: apiSfBoot, sfSave: apiSfSave, sfUpload: apiSfUpload, sfReset: apiSfReset, sfPush: apiSfPush, sfPushJobs: apiSfPushJobs, sfPushGone: apiSfPushGone, sfDiag: apiSfDiag };
function sfRoute_(action, p) {
  var fn = SF_ROUTES[action]; if (!fn) return { ok: false, error: 'Không tìm thấy chức năng: ' + action };
  try { return fn(p); } catch (e) { return { ok: false, error: String(e && e.message || e).slice(0, 200) }; }
}
