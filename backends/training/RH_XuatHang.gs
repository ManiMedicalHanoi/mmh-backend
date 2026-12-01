/**
 * ============================================================================
 *  RH_XuatHang.gs — app THỬ "Lịch xuất hàng" của Kho (01/12/2026, người dùng yêu cầu)
 * ============================================================================
 *  App: MMH-FY67-Turnover ▸ xuat-hang/ (PWA, cài được Android + iOS). DỮ LIỆU DEMO — không đụng file Kho thật.
 *  Quy trình theo file "[FY68] Order Processing Tracking (Dam Ha, Hau)": xác nhận lịch giao (≤ 30 phút, P2-02)
 *  ⇒ 1 Lấy hàng ⇒ 2 Dán tem – đóng gói ⇒ 3 Kiểm – đóng thùng ⇒ chờ xuất ⇒ đã giao (P2-01: sớm 110 · đúng 100 · trễ 80).
 *
 *  Lưu: Google Sheet RIÊNG "MMH Xuất hàng · dữ liệu demo" (tự tạo lần đầu, ID ở Script Property XH_BOOK) —
 *  tab ORDERS (id · json · ver · upd) · EVENTS (seq · at · json) · PUSH (máy đăng ký thông báo).
 *  Đăng nhập demo: chọn tên + mã thử XH.PIN (không phải bảo mật thật — app thử).
 *
 *  API (GET hoặc POST payload JSON):
 *    xhBoot   {since?}                 ⇒ {ver, orders, events}  (since = ver đang có ⇒ {same:true})
 *    xhSave   {pin, who, o (JSON), base?, ev? (JSON), rid} ⇒ {ver, order}  (base ≠ ver của đơn ⇒ code STALE + bản mới)
 *    xhReset  {pin, who, orders (JSON[])} ⇒ thay toàn bộ đơn, xoá sự kiện
 *    xhPush   {sub (JSON), who, role, prefs (JSON), op: on|off}
 *    xhPushJobs {key} / xhPushGone {key, eps} / xhDiag {key}   (key = 8 ký tự cuối Script ID)
 *  Thông báo đẩy: lệnh ghi ⇒ workflow_dispatch mmh-backend `xh-push.yml` (token WT_GH_TOKEN, như RH_WtKick)
 *  ⇒ tools/push/xh-push.mjs hỏi xhPushJobs vài giây / lần trong ~5 phút ⇒ Web Push (khoá VAPID tools/push/vapid.json).
 * ============================================================================
 */
var XH = {
  PIN: '2026', NAME: 'MMH Xuất hàng · dữ liệu demo', WF: 'xh-push.yml',
  APP: 'https://manimedicalhanoi.github.io/MMH-FY67-Turnover/xuat-hang/',
  OH: ['Id', 'Json', 'Ver', 'Upd'], EH: ['Seq', 'At', 'Json'], PH: ['Endpoint', 'P256dh', 'Auth', 'Who', 'Role', 'Prefs', 'At', 'Fail'],
  KEEP_EV: 300
};
var XH_MEM = {};
function xhBook_() {
  if (XH_MEM.ss) return XH_MEM.ss;
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('XH_BOOK'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(XH.NAME);
    P.setProperty('XH_BOOK', ss.getId());
    var first = ss.getSheets()[0]; first.setName('ORDERS'); first.getRange(1, 1, 1, XH.OH.length).setValues([XH.OH]);
    ss.insertSheet('EVENTS').getRange(1, 1, 1, XH.EH.length).setValues([XH.EH]);
    ss.insertSheet('PUSH').getRange(1, 1, 1, XH.PH.length).setValues([XH.PH]);
  }
  XH_MEM.ss = ss; return ss;
}
function xhSh_(n) { return xhBook_().getSheetByName(n); }
function xhKey_(p) { return hubNorm(p.key) === ScriptApp.getScriptId().slice(-8); }
function xhPin_(p) { return hubNorm(p.pin) === XH.PIN && hubNorm(p.who).length > 0 && hubNorm(p.who).length <= 30; }
function xhJ_(s, d) { try { return typeof s === 'string' ? JSON.parse(s) : (s || d); } catch (e) { return d; } }
function xhVer_() { return +(PropertiesService.getScriptProperties().getProperty('XH_VER') || 0); }
function xhBump_() { var v = xhVer_() + 1; PropertiesService.getScriptProperties().setProperty('XH_VER', String(v)); CacheService.getScriptCache().remove('xh:boot'); return v; }

function xhOrders_() {
  var sh = xhSh_('ORDERS'), last = sh.getLastRow(); if (last < 2) return { sh: sh, rows: [] };
  var V = sh.getRange(2, 1, last - 1, 3).getValues(), rows = [];
  V.forEach(function (r, i) { if (r[0]) { var o = xhJ_(String(r[1]), null); if (o) { o._ver = +r[2] || 1; rows.push({ row: i + 2, id: String(r[0]), o: o }); } } });
  return { sh: sh, rows: rows };
}
function xhEvents_(n) {
  var sh = xhSh_('EVENTS'), last = sh.getLastRow(); if (last < 2) return [];
  var k = Math.min(n || 60, last - 1), V = sh.getRange(last - k + 1, 1, k, 3).getValues();
  return V.map(function (r) { var e = xhJ_(String(r[2]), {}); e.seq = +r[0]; return e; }).reverse();
}
function apiXhBoot(p) {
  var v = xhVer_();
  if (hubNorm(p.since) && +p.since === v) return { ok: true, same: true, ver: v };
  var sc = CacheService.getScriptCache(), hit = sc.get('xh:boot');
  if (hit) { var h = xhJ_(hit, null); if (h && h.ver === v) return h; }
  var out = { ok: true, ver: v, orders: xhOrders_().rows.map(function (x) { return x.o; }), events: xhEvents_(60), pin: XH.PIN.length };
  var s = JSON.stringify(out); if (s.length < 95000) sc.put('xh:boot', s, 600);
  return out;
}
function xhAddEvent_(ev, who) {
  var sh = xhSh_('EVENTS'), last = sh.getLastRow();
  var seq = last >= 2 ? (+sh.getRange(last, 1).getValue() || 0) + 1 : 1;
  ev = ev || {}; ev.by = who; ev.at = Date.now();
  ['k', 'o', 't', 'b', 'ic', 'c'].forEach(function (k) { if (ev[k] != null) ev[k] = String(ev[k]).slice(0, 300); });
  sh.appendRow([seq, new Date(), JSON.stringify(ev)]);
  if (last > XH.KEEP_EV + 50) sh.deleteRows(2, last - XH.KEEP_EV);
  return seq;
}
function apiXhSave(p) {
  if (!xhPin_(p)) return { ok: false, code: 'PIN', error: 'Mã thử không đúng.' };
  var rid = hubNorm(p.rid), sc = CacheService.getScriptCache();
  if (rid) { var prev = sc.get('xh:rid:' + rid); if (prev) return xhJ_(prev, { ok: true }); }
  var o = xhJ_(p.o, null); if (!o || !hubNorm(o.id)) return { ok: false, error: 'Thiếu dữ liệu đơn.' };
  var s = JSON.stringify(o); if (s.length > 40000) return { ok: false, error: 'Đơn quá lớn.' };
  var who = hubNorm(p.who), out;
  out = hubWithLock(function () {
    var D = xhOrders_(), cur = null;
    D.rows.forEach(function (x) { if (x.id === String(o.id)) cur = x; });
    if (cur && hubNorm(p.base) && +p.base !== cur.o._ver) return { ok: false, code: 'STALE', error: 'Đơn vừa được người khác cập nhật.', order: cur.o };
    var ver = cur ? cur.o._ver + 1 : 1;
    delete o._ver; o.upd = Date.now(); o.by = who;
    var js = JSON.stringify(o);
    if (cur) D.sh.getRange(cur.row, 2, 1, 3).setValues([[js, ver, new Date()]]);
    else D.sh.appendRow([String(o.id), js, ver, new Date()]);
    var ev = xhJ_(p.ev, null), seq = 0;
    if (ev) seq = xhAddEvent_(ev, who);
    var v = xhBump_();
    o._ver = ver;
    return { ok: true, ver: v, order: o, seq: seq };
  });
  if (out.ok && out.seq) { try { out.kick = xhKick_(); } catch (e) { out.kick = 'lỗi'; } }
  if (rid && out.ok) sc.put('xh:rid:' + rid, JSON.stringify(out), 600);
  return out;
}
function apiXhReset(p) {
  if (!xhPin_(p)) return { ok: false, code: 'PIN', error: 'Mã thử không đúng.' };
  var list = xhJ_(p.orders, []); if (!Array.isArray(list) || !list.length || list.length > 60) return { ok: false, error: 'Danh sách đơn mẫu không hợp lệ.' };
  var who = hubNorm(p.who);
  return hubWithLock(function () {
    var sh = xhSh_('ORDERS'), last = sh.getLastRow(); if (last >= 2) sh.deleteRows(2, last - 1);
    var rows = list.filter(function (o) { return o && o.id; }).map(function (o) { delete o._ver; return [String(o.id), JSON.stringify(o), 1, new Date()]; });
    if (rows.length) sh.getRange(2, 1, rows.length, 4).setValues(rows);
    var es = xhSh_('EVENTS'), el = es.getLastRow(); if (el >= 2) es.deleteRows(2, el - 1);
    PropertiesService.getScriptProperties().setProperty('XH_PUSH_SEQ', '0');
    xhAddEvent_({ k: 'all', t: 'Đã tạo lại dữ liệu mẫu', b: who + ' tạo lại ' + rows.length + ' đơn mẫu.', ic: 'XH' }, who);
    PropertiesService.getScriptProperties().setProperty('XH_PUSH_SEQ', '1');
    return { ok: true, ver: xhBump_(), n: rows.length };
  });
}

/* ---------- Thông báo đẩy ---------- */
function apiXhPush(p) {
  var sub = xhJ_(p.sub, null), ep = sub && String(sub.endpoint || '');
  if (!/^https:\/\//.test(ep) || ep.length > 900) return { ok: false, error: 'Đăng ký thông báo không hợp lệ.' };
  var on = hubNorm(p.op) !== 'off', who = hubNorm(p.who).slice(0, 30), role = hubNorm(p.role).slice(0, 10);
  var prefs = JSON.stringify(xhJ_(p.prefs, {})).slice(0, 300);
  hubWithLock(function () {
    var sh = xhSh_('PUSH'), last = sh.getLastRow(), row = 0;
    if (last >= 2) { var V = sh.getRange(2, 1, last - 1, 1).getValues(); for (var i = 0; i < V.length; i++) if (String(V[i][0]) === ep) { row = i + 2; break; } }
    if (!on) { if (row) sh.deleteRow(row); return; }
    var vals = [ep, String(sub.keys && sub.keys.p256dh || ''), String(sub.keys && sub.keys.auth || ''), who, role, prefs, new Date(), 0];
    if (row) sh.getRange(row, 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals);
  });
  return { ok: true, on: on };
}
function xhSubs_() {
  var sh = xhSh_('PUSH'), last = sh.getLastRow(); if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, XH.PH.length).getValues().filter(function (r) { return r[0] && r[1] && r[2]; })
    .map(function (r) { return { ep: String(r[0]), p256dh: String(r[1]), auth: String(r[2]), who: String(r[3]), role: String(r[4]), prefs: xhJ_(String(r[5] || '{}'), {}) }; });
}
/** Ai nhận: giống app (wants) — đơn mới ⇒ kho + trưởng nhóm; chuyển khâu ⇒ kho, trưởng nhóm, Sales Support; sự cố ⇒ mọi người; "all" ⇒ người bật Mọi cập nhật */
function xhWants_(s, ev) {
  if (s.who && s.who === ev.by) return false;
  var f = s.prefs || {}, r = s.role;
  if (f.all) return true;
  if (ev.k === 'new') return f['new'] !== 0 && (r === 'kho' || r === 'lead');
  if (ev.k === 'arrive') return f.arrive !== 0 && (r === 'kho' || r === 'lead' || r === 'ss');
  if (ev.k === 'issue') return f.issue !== 0;
  return false;
}
function apiXhPushJobs(p) {
  if (!xhKey_(p)) return { ok: false, code: 'KEY' };
  var sc = CacheService.getScriptCache(); sc.put('xhp:run', '1', 45);
  var P = PropertiesService.getScriptProperties(), from = +(P.getProperty('XH_PUSH_SEQ') || 0);
  var evs = xhEvents_(40).filter(function (e) { return e.seq > from; }).reverse();
  if (!evs.length) return { ok: true, jobs: [], seq: from };
  var subs = xhSubs_(), jobs = [];
  evs.forEach(function (e) {
    subs.forEach(function (s) {
      if (xhWants_(s, e)) jobs.push({ ep: s.ep, p256dh: s.p256dh, auth: s.auth, title: e.t || 'Lịch xuất hàng', body: e.b || '', url: XH.APP + (e.o ? '#o=' + encodeURIComponent(e.o) : ''), tag: 'xh-' + (e.o || e.seq) });
    });
  });
  var top = evs[evs.length - 1].seq; P.setProperty('XH_PUSH_SEQ', String(top));
  return { ok: true, jobs: jobs.slice(0, 200), seq: top, events: evs.length };
}
function apiXhPushGone(p) {
  if (!xhKey_(p)) return { ok: false, code: 'KEY' };
  var eps = xhJ_(p.eps, []), n = 0;
  hubWithLock(function () {
    var sh = xhSh_('PUSH'), last = sh.getLastRow(); if (last < 2) return;
    var V = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = V.length - 1; i >= 0; i--) if (eps.indexOf(String(V[i][0])) >= 0) { sh.deleteRow(i + 2); n++; }
  });
  return { ok: true, removed: n };
}
/** Gọi workflow gửi thông báo — bỏ qua khi workflow đang chạy (xhp:run) hoặc vừa gọi (xhp:kick 90 giây) */
function xhKick_() {
  var sc = CacheService.getScriptCache();
  if (sc.get('xhp:run')) return 'đang chạy';
  if (sc.get('xhp:kick')) return 'vừa gọi';
  if (!xhSubs_().length) return 'chưa máy nào bật thông báo';
  if (typeof wtkTok_ !== 'function' || !wtkTok_()) return 'chưa có token';
  sc.put('xhp:kick', '1', 90);
  var d = wtkGh_('post', '/actions/workflows/' + XH.WF + '/dispatches', { ref: 'main' });
  PropertiesService.getScriptProperties().setProperty('XH_KICK_LAST', JSON.stringify({ at: new Date().toISOString(), code: d.code }));
  return d.code;
}
function apiXhDiag(p) {
  if (!xhKey_(p)) return { ok: false, code: 'KEY' };
  var P = PropertiesService.getScriptProperties();
  var out = { ok: true, book: P.getProperty('XH_BOOK'), ver: xhVer_(), orders: xhOrders_().rows.length, subs: xhSubs_().length,
    pushSeq: P.getProperty('XH_PUSH_SEQ'), kick: P.getProperty('XH_KICK_LAST'), token: !!(typeof wtkTok_ === 'function' && wtkTok_()) };
  if (hubNorm(p.op) === 'kick') { CacheService.getScriptCache().remove('xhp:kick'); out.kicked = xhKick_(); }
  return out;
}

var XH_ROUTES = { xhBoot: apiXhBoot, xhSave: apiXhSave, xhReset: apiXhReset, xhPush: apiXhPush, xhPushJobs: apiXhPushJobs, xhPushGone: apiXhPushGone, xhDiag: apiXhDiag };
function xhRoute_(action, p) {
  var fn = XH_ROUTES[action]; if (!fn) return { ok: false, error: 'Không tìm thấy chức năng: ' + action };
  try { return fn(p); } catch (e) { return { ok: false, error: String(e && e.message || e).slice(0, 200) }; }
}
