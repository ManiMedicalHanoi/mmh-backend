/**
 * RH_Worklog.gs — Sổ việc Claude (HUB v3.77, 11/12/2026, người dùng yêu cầu)
 *
 * Mỗi phiên Claude Code mở kho mmh-backend tự ghi tiến độ (tools/worklog/wl.mjs, hook) ⇒ nhánh claude/worklog (ĐÃ MÃ HOÁ —
 * kho công khai) ⇒ workflow của nhánh đó giải mã (secret WL_PRIVATE_KEY) ⇒ wlPut ⇒ app "Sổ việc Claude"
 * (territory-data-portal ▸ so-viec/). Chỉ Admin (role admin) hoặc PIC trong Script Property WL_VIEWERS (cách dấu phẩy) xem được.
 *
 * API (tiền tố wl, đi thẳng ở doGet / doPost):
 *   wlPut  {key = 8 ký tự cuối Script ID, gen, gz, n}  — workflow gửi gói (gzip base64) ⇒ file Drive "worklog.gz.b64" (thư mục hsDir_)
 *   wlData {tk, since}  ⇒ {gen, at, gz | same, user:{man, st}}
 *   wlSave {tk, op, …}  — phần người dùng sửa trên app (file Drive "worklog-user.json"):
 *          op add  {title, url, acct, ui, note}  ⇒ thêm việc từ chat thường (không có hook) · edit {id, …} · del {id}
 *          op hide | unhide | done | undone {id}  ⇒ ẩn / đánh dấu xong 1 việc (cả việc tự ghi)
 *          op hold {acct, until (ISO)}  ⇒ tài khoản hết lượt tới giờ … (until trống = bỏ)
 */
var WL = { FILE: 'worklog.gz.b64', USER: 'worklog-user.json', GZ: 'wlgz_' };

function wlRoute_(action, p) {
  try {
    switch (action) {
      case 'wlPut':  return wlPut_(p);
      case 'wlData': return wlData_(p);
      case 'wlSave': return wlSave_(p);
    }
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

function wlWho_(p) {
  var u = hsWho_(p); if (!u) return { err: { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' } };
  var v = String(PropertiesService.getScriptProperties().getProperty('WL_VIEWERS') || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(String);
  if (u.role !== 'admin' && v.indexOf(String(u.pic || '').toLowerCase()) < 0) return { err: { ok: false, code: 'DENY', error: 'Sổ việc Claude chỉ dành cho Admin.' } };
  return { u: u };
}
function wlFile_(name) { var it = hsDir_().getFilesByName(name); return it.hasNext() ? it.next() : null; }
function wlUser_() { var f = wlFile_(WL.USER); try { return f ? JSON.parse(f.getBlob().getDataAsString()) : { man: [], st: {}, hold: {} }; } catch (e) { return { man: [], st: {}, hold: {} }; } }
function wlUserSave_(o) { o.ver = Date.now(); var s = JSON.stringify(o), f = wlFile_(WL.USER); if (f) f.setContent(s); else hsDir_().createFile(WL.USER, s, 'application/json'); return o; }

function wlPut_(p) {
  if (!hsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var gen = String(p.gen || '').replace(/[^\w-]/g, ''), gz = String(p.gz || '');
  if (!gen || !gz) return { ok: false, error: 'Thiếu gen / gz.' };
  var f = wlFile_(WL.FILE); if (f) f.setContent(gz); else hsDir_().createFile(WL.FILE, gz, 'text/plain');
  PropertiesService.getScriptProperties().setProperty('WL_META', JSON.stringify({ gen: gen, at: hsNow_(), n: +p.n || 0 }));
  try { hsGzPut_(gen, gz, WL.GZ); } catch (e) {}
  return { ok: true, gen: gen, size: gz.length };
}

function wlData_(p) {
  var w = wlWho_(p); if (w.err) return w.err;
  var meta = hsJ_('WL_META', null), user = wlUser_();
  if (!meta) return { ok: true, empty: true, user: user };
  if (p.since && String(p.since) === meta.gen) return { ok: true, same: true, gen: meta.gen, at: meta.at, user: user };
  var gz = hsGzGet_(meta.gen, WL.GZ);
  if (!gz) { var f = wlFile_(WL.FILE); if (!f) return { ok: true, empty: true, user: user }; gz = f.getBlob().getDataAsString(); hsGzPut_(meta.gen, gz, WL.GZ); }
  return { ok: true, gen: meta.gen, at: meta.at, gz: gz, user: user };
}

function wlSave_(p) {
  var w = wlWho_(p); if (w.err) return w.err;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(15000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận, thử lại sau ít giây.' };
  try {
    var o = wlUser_(), op = String(p.op || ''), id = String(p.id || '').slice(0, 80), now = new Date().toISOString();
    o.man = o.man || []; o.st = o.st || {}; o.hold = o.hold || {};
    var cl = function (v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').slice(0, n); };
    if (op === 'add' || op === 'edit') {
      var url = cl(p.url, 300); if (url && !/^https:\/\/claude\.ai\//.test(url)) return { ok: false, error: 'Link phải là link claude.ai.' };
      var it = op === 'edit' ? o.man.filter(function (x) { return x.key === id; })[0] : null;
      if (op === 'edit' && !it) return { ok: false, error: 'Không tìm thấy việc.' };
      if (!it) { it = { key: 'man_' + Utilities.getUuid().slice(0, 8), started: now, man: 1, by: w.u.pic || '' }; o.man.unshift(it); }
      it.title = cl(p.title, 120) || it.title || 'Việc chưa đặt tên'; it.url = url || it.url || ''; it.acct = cl(p.acct, 60).toLowerCase() || it.acct || '';
      it.ui = cl(p.ui, 20) || it.ui || 'chat'; it.step = cl(p.note, 300); it.updated = now;
      if (o.man.length > 300) o.man = o.man.slice(0, 300);
    } else if (op === 'del') { o.man = o.man.filter(function (x) { return x.key !== id; }); delete o.st[id]; }
    else if (/^(hide|unhide|done|undone)$/.test(op)) {
      var s = o.st[id] || {};
      if (op === 'hide') s.h = now; if (op === 'unhide') delete s.h; if (op === 'done') s.d = now; if (op === 'undone') delete s.d;
      if (s.h || s.d) o.st[id] = s; else delete o.st[id];
    } else if (op === 'hold') {
      var a = cl(p.acct, 60).toLowerCase(); if (!a) return { ok: false, error: 'Thiếu tài khoản.' };
      if (p.until) o.hold[a] = { until: cl(p.until, 40), at: now }; else delete o.hold[a];
    } else return { ok: false, error: 'Thao tác không hợp lệ.' };
    return { ok: true, user: wlUserSave_(o) };
  } finally { lock.releaseLock(); }
}
