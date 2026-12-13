/**
 * ============================================================================
 *  ★ v3.62 (03/12/2026, người dùng yêu cầu) — THÔNG BÁO ĐẨY (Web Push) CỦA TENDER MAP
 * ----------------------------------------------------------------------------
 *  "Cập nhật thông báo ra ngoài màn hình mỗi khi có thông tin về gói thầu tài khoản đang theo dõi, hoặc cập nhật trạng thái
 *   các gói nhà phân phối của MANI đang tham dự."
 *  Nguồn = hộp thông báo chung RH_Notify (RH_Notify.gs) — các app thầu đã ghi sẵn từng dòng cho từng PIC:
 *    Theo dõi gói thầu (tender-info: tin thầu theo địa bàn / chủ đầu tư / tỉnh theo dõi, gói theo dõi đến kết quả, tự theo dõi HĐ hết hạn) ·
 *    Theo dõi thầu (crm-surgical / crm-dental: tự cập nhật tiến độ gói NPP dự thầu, đổi kết quả, nhắc việc) ·
 *    Thông tin thầu MANI (NPP của MMH dự thầu / trúng / trượt, đang mời thầu có hàng MANI).
 *  Bỏ kind `snap` (người dùng tự bấm "Gửi email ngay" — đã có email).
 *  Sheet ẨN RH_PUSH: Endpoint · P256dh · Auth · PIC · Email · At · App · Fail  (1 dòng / máy; 1 PIC nhiều máy).
 *  Con trỏ Script Property RHP_ROW = dòng RH_Notify cuối đã xét (lần đầu = dòng cuối hiện tại ⇒ không dồn tin cũ).
 *  hwWarm ▸ rhpTick_ (5 phút, 06:30–21:30 giờ VN): có dòng mới của app thầu cho PIC đã bật thông báo ⇒ workflow_dispatch
 *  `rh-push.yml` (token WT_GH_TOKEN) ⇒ tools/push/rh-push.mjs: rhPushJobs ⇒ gửi (khoá VAPID tools/push/vapid.json) ⇒ rhPushDone (đẩy con trỏ + gỡ máy hết hạn).
 *  Ngoài giờ ⇒ giữ lại, sáng gửi gộp (mỗi người 1 thông báo "n tin thầu mới").
 *  API:
 *    rhPush      {tk, sub (JSON PushSubscription), op: on|off|status, app} ⇒ {on}      (phiên email công ty)
 *    rhPushJobs  {key}  ⇒ {jobs:[{subs, title, body, url, tag, n}], upto}            (key = 8 ký tự cuối Script ID)
 *    rhPushDone  {key, upto, gone (JSON endpoint[])}
 *    rhPushDiag  {key, op: status|run|reset}
 * ============================================================================
 */
var RHP = {
  SH: 'RH_PUSH', HEAD: ['Endpoint', 'P256dh', 'Auth', 'PIC', 'Email', 'At', 'App', 'Fail'],
  WF: 'rh-push.yml', APPS: ['Theo dõi thầu', 'Thông tin thầu MANI', 'Theo dõi gói thầu', 'Giám sát hệ thống'], SKIP: { snap: 1 },
  FROM: '06:30', TO: '21:30', MAP: 'https://manimedicalhanoi.github.io/Tender-Result/map/', MAX_AGE_H: 36
};
function rhpSheet_() { var sh = hubEnsureHeader(hubSheet(RHP.SH, true), RHP.HEAD); try { if (!sh.isSheetHidden()) sh.hideSheet(); } catch (e) {} return sh; }
function rhpKey_(p) { return hubNorm(p.key) === ScriptApp.getScriptId().slice(-8); }
function rhpSubs_() {
  var sh = rhpSheet_(), last = sh.getLastRow(); if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, RHP.HEAD.length).getValues().filter(function (r) { return r[0] && r[1] && r[2] && r[3]; })
    .map(function (r) { return { ep: String(r[0]), p256dh: String(r[1]), auth: String(r[2]), pic: hubNorm(r[3]), app: hubNorm(r[6]) || 'tender' }; });
}
function apiRhPush(p) {
  var me = rhaActor(p); if (!me.verified) return { ok: false, code: 'AUTH', error: 'Đăng nhập email công ty để bật thông báo.' };
  var op = hubNorm(p.op) || 'on', sub = null; try { sub = JSON.parse(p.sub || 'null'); } catch (e) {}
  var ep = sub && String(sub.endpoint || '');
  if (op === 'status') {
    var mine = rhpSubs_().filter(function (s) { return rhaSame(s.pic, me.pic); });
    return { ok: true, n: mine.length, on: !!ep && mine.some(function (s) { return s.ep === ep; }) };
  }
  if (!/^https:\/\//.test(ep) || ep.length > 900) return { ok: false, error: 'Đăng ký thông báo không hợp lệ.' };
  var on = op !== 'off';
  hubWithLock(function () {
    var sh = rhpSheet_(), last = sh.getLastRow(), row = 0;
    if (last >= 2) { var V = sh.getRange(2, 1, last - 1, 1).getValues(); for (var i = 0; i < V.length; i++) if (String(V[i][0]) === ep) { row = i + 2; break; } }
    if (!on) { if (row) sh.deleteRow(row); return; }
    var vals = [ep, String(sub.keys && sub.keys.p256dh || ''), String(sub.keys && sub.keys.auth || ''), me.pic, me.local || '', new Date(), hubNorm(p.app) || 'tender', 0];
    if (row) sh.getRange(row, 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals);
  });
  var P = PropertiesService.getScriptProperties(); if (!P.getProperty('RHP_ROW')) P.setProperty('RHP_ROW', String(rhnSheet_().getLastRow()));
  return { ok: true, on: on };
}
/** dòng RH_Notify mới (sau con trỏ) của app thầu cho PIC đã bật thông báo */
function rhpPending_() {
  var P = PropertiesService.getScriptProperties(), sh = rhnSheet_(), last = sh.getLastRow();
  var ptr = +P.getProperty('RHP_ROW') || 0;
  if (!ptr || ptr > last) { P.setProperty('RHP_ROW', String(last)); return { rows: [], upto: last }; }
  if (last <= ptr) return { rows: [], upto: last };
  var subs = rhpSubs_(), who = {}; subs.forEach(function (s) { who[hubKeyV(s.pic)] = 1; });
  var n = last - ptr, V = sh.getRange(ptr + 1, 1, n, RH_NOTIFY.HEADER.length).getValues(), cut = Date.now() - RHP.MAX_AGE_H * 36e5, rows = [];
  V.forEach(function (r) {
    var app = hubNorm(r[3]), kind = hubNorm(r[4]), to = hubNorm(r[2]);
    if (RHP.APPS.indexOf(app) < 0 || RHP.SKIP[kind] || !to || /^TEST/i.test(to) || !who[hubKeyV(to)] || r[11]) return;
    var at = r[1] instanceof Date ? r[1].getTime() : Date.parse(r[1]); if (at && at < cut) return;
    rows.push({ to: to, app: app, kind: kind, title: hubNorm(r[5]), text: hubNorm(r[6]), url: hubNorm(r[7]) });
  });
  return { rows: rows, upto: last, subs: subs };
}
function rhpClean_(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, n); }
function apiRhPushJobs(p) {
  if (!rhpKey_(p)) return { ok: false, code: 'KEY' };
  var d = rhpPending_(), by = {}, jobs = [];
  d.rows.forEach(function (r) { (by[hubKeyV(r.to)] = by[hubKeyV(r.to)] || { pic: r.to, L: [] }).L.push(r); });
  Object.keys(by).forEach(function (k) {
    var g = by[k], subs = (d.subs || []).filter(function (s) { return hubKeyV(s.pic) === k; }); if (!subs.length) return;
    var L = g.L, one = L.length === 1 ? L[0] : null, first = L[L.length - 1];
    var url = one && /^https?:\/\//.test(one.url) ? one.url : RHP.MAP + '?nt=1';
    var title = one ? rhpClean_(one.title || one.app, 90) : L.length + ' tin thầu mới';
    var body = one ? rhpClean_(one.text, 220) : L.slice(-3).reverse().map(function (x) { return '• ' + rhpClean_(x.title || x.text, 70); }).join('\n') + (L.length > 3 ? '\n… và ' + (L.length - 3) + ' tin khác' : '');
    jobs.push({ pic: g.pic, n: L.length, title: title, body: body || rhpClean_(first.app, 60), url: url, tag: 'mmh-tender-' + (one ? hubKeyV(one.title).slice(0, 40) : 'many'),
      subs: subs.map(function (s) { return { ep: s.ep, p256dh: s.p256dh, auth: s.auth }; }) });
  });
  return { ok: true, jobs: jobs, upto: d.upto, rows: d.rows.length };
}
function apiRhPushDone(p) {
  if (!rhpKey_(p)) return { ok: false, code: 'KEY' };
  var P = PropertiesService.getScriptProperties(), upto = +p.upto || 0, cur = +P.getProperty('RHP_ROW') || 0;
  if (upto > cur) P.setProperty('RHP_ROW', String(upto));
  var gone = []; try { gone = JSON.parse(p.gone || '[]'); } catch (e) {}
  var n = 0;
  if (gone.length) hubWithLock(function () {
    var sh = rhpSheet_(), last = sh.getLastRow(); if (last < 2) return;
    var V = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = V.length - 1; i >= 0; i--) if (gone.indexOf(String(V[i][0])) >= 0) { sh.deleteRow(i + 2); n++; }
  });
  CacheService.getScriptCache().remove('rhp:run');
  P.setProperty('RHP_DONE', JSON.stringify({ at: new Date().toISOString(), upto: upto, sent: +p.sent || 0, gone: n }));
  return { ok: true, row: Math.max(upto, cur), removed: n };
}
function rhpTick_(force) {
  var P = PropertiesService.getScriptProperties(), sc = CacheService.getScriptCache(), now = new Date();
  var hm = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'HH:mm'), out = { at: Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') };
  if (!force && (hm < RHP.FROM || hm > RHP.TO)) return { skip: 'ngoài giờ' };
  if (!force && sc.get('rhp:run')) return { skip: 'đang gửi' };
  try {
    if (!rhpSubs_().length) { P.setProperty('RHP_ROW', String(rhnSheet_().getLastRow())); return { skip: 'chưa máy nào bật thông báo' }; }
    var d = rhpPending_(); out.rows = d.rows.length;
    if (!d.rows.length) { if (d.upto > (+P.getProperty('RHP_ROW') || 0)) P.setProperty('RHP_ROW', String(d.upto)); out.skip = 'không có tin mới'; }
    else if (!wtkTok_()) out.skip = 'chưa có token GitHub (WT_GH_TOKEN)';
    else {
      var g = wtkGh_('post', '/actions/workflows/' + RHP.WF + '/dispatches', { ref: 'main' }); out.kick = g.code;
      if (g.code === 204) sc.put('rhp:run', '1', 600); else out.skip = 'không gọi được workflow (' + g.code + ')';
    }
  } catch (e) { out.skip = 'lỗi: ' + String(e.message || e).slice(0, 160); }
  P.setProperty('RHP_LAST', JSON.stringify(out));
  return out;
}
function apiRhPushDiag(p) {
  if (!rhpKey_(p)) return { ok: false, code: 'KEY' };
  var P = PropertiesService.getScriptProperties(), op = hubNorm(p.op) || 'status';
  if (op === 'reset') P.setProperty('RHP_ROW', String(rhnSheet_().getLastRow()));
  var subs = rhpSubs_(), pics = {}; subs.forEach(function (s) { pics[s.pic] = (pics[s.pic] || 0) + 1; });
  var out = { ok: true, subs: subs.length, pics: pics, row: P.getProperty('RHP_ROW'), notifyLast: rhnSheet_().getLastRow(), last: P.getProperty('RHP_LAST'), done: P.getProperty('RHP_DONE') };
  if (op === 'run') out.run = rhpTick_(true);
  if (op === 'peek') out.jobs = apiRhPushJobs(p).jobs.map(function (j) { return { pic: j.pic, n: j.n, title: j.title, body: j.body, devices: j.subs.length }; });
  return out;
}
