/**
 * RH_Worklog.gs — Sổ việc Claude (HUB v3.77, 11/12/2026, người dùng yêu cầu)
 *
 * Mỗi phiên Claude Code mở kho mmh-backend tự ghi tiến độ (tools/worklog/wl.mjs, hook) ⇒ nhánh claude/worklog (ĐÃ MÃ HOÁ —
 * kho công khai) ⇒ workflow của nhánh đó giải mã (secret WL_PRIVATE_KEY) ⇒ wlPut ⇒ app "Sổ việc Claude"
 * (MMH-Survey ▸ so-viec/). Chỉ Admin (role admin) hoặc PIC trong Script Property WL_VIEWERS (cách dấu phẩy) xem được.
 * v1.2 (11/12/2026): quyền Admin = cột Admin của RH_Users (u.admin) — bản đầu kiểm nhầm u.role ⇒ mọi người bị từ chối.
 *
 * API (tiền tố wl, đi thẳng ở doGet / doPost):
 *   wlPut  {key = 8 ký tự cuối Script ID, gen, gz, n}  — workflow gửi gói (gzip base64) ⇒ file Drive "worklog.gz.b64" (thư mục hsDir_)
 *   wlData {tk, since}  ⇒ {gen, at, gz | same, user:{man, st}}
 *   wlSave {tk, op, …}  — phần người dùng sửa trên app (file Drive "worklog-user.json"):
 *          op add  {title, url, acct, ui, note}  ⇒ thêm việc từ chat thường (không có hook) · edit {id, …} · del {id}
 *          op hide | unhide | done | undone {id}  ⇒ ẩn / đánh dấu xong 1 việc (cả việc tự ghi)
 *          op hold {acct, until (ISO)}  ⇒ tài khoản hết lượt tới giờ … (until trống = bỏ)
 *
 * BÀN GIAO TỰ ĐỘNG: mỗi wlPut / wlSave ghi lại file Drive "Sổ việc Claude — bàn giao.md" (thư mục hsDir_, RIÊNG TƯ, chủ mmh.product)
 * = các việc còn dở (≤ 25, cập nhật ≤ 21 ngày): nhánh code, các bước ✓ / ☐, đang làm gì, 3 yêu cầu gần nhất, trả lời cuối của Claude.
 * Phiên Claude mới (tài khoản bất kỳ, cùng kết nối Google Drive) chỉ cần người dùng gõ "tiếp tục" ⇒ CLAUDE.md ▸ "Sổ việc Claude"
 * ⇒ đọc file này qua Google Drive connector ⇒ lấy code từ nhánh cũ ⇒ làm tiếp (wl.mjs from <mã>).
 */
/* ── KHOÁ GIẢI MÃ (v1.1, 11/12/2026): không cần người dùng chép khoá vào GitHub Secrets.
 * Workflow nhánh claude/worklog tự tạo cặp khoá lần đầu ⇒ wlKey op=put cất khoá riêng ở Script Property WL_PRIV ⇒ các lượt sau op=get lấy lại.
 * Chỉ trả / nhận khoá khi chứng minh được là workflow ĐANG CHẠY của chính kho mmh-backend: GITHUB_TOKEN của lượt chạy ghi được 1 commit status
 * (token của PR từ kho fork chỉ có quyền đọc ⇒ bị từ chối) + lượt chạy (run) đang chạy, không từ fork, đúng file workflow worklog, đúng sha. */
var WLK = { REPO: 'ManiMedicalHanoi/mmh-backend', WF: /worklog\.yml$/ };
function wlGh_(method, path, tok, body) {
  var o = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'User-Agent': 'mmh-training-hub' } };
  if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch('https://api.github.com/' + path, o), t = r.getContentText();
  try { return { code: r.getResponseCode(), j: JSON.parse(t) }; } catch (e) { return { code: r.getResponseCode(), j: null }; }
}
function wlKeyAuth_(p) {
  var tok = String(p.tok || ''), run = String(p.run || '').replace(/\D/g, ''), sha = String(p.sha || '').replace(/[^0-9a-f]/g, '');
  if (!tok || !run || sha.length !== 40) return 'Thiếu tok / run / sha.';
  var r = wlGh_('get', 'repos/' + WLK.REPO + '/actions/runs/' + run, tok), R = r.j || {};
  if (r.code !== 200) return 'Không đọc được lượt chạy (' + r.code + ').';
  if (!R.head_repository || R.head_repository.full_name !== WLK.REPO) return 'Lượt chạy không thuộc kho mmh-backend.';
  if (R.status === 'completed' || R.head_sha !== sha || !WLK.WF.test(String(R.path || '')) || ['push', 'workflow_dispatch'].indexOf(R.event) < 0) return 'Lượt chạy không hợp lệ.';
  var s = wlGh_('post', 'repos/' + WLK.REPO + '/statuses/' + sha, tok, { state: 'success', context: 'so-viec-claude', description: 'Sổ việc Claude: lấy khoá giải mã' });
  if (s.code !== 201) return 'Token không có quyền ghi (' + s.code + ').';
  return '';
}
function wlKey_(p) {
  var err = wlKeyAuth_(p); if (err) return { ok: false, code: 'DENY', error: err };
  var P = PropertiesService.getScriptProperties(), cur = P.getProperty('WL_PRIV') || '';
  if (p.op === 'put') {
    var pem = String(p.pem || '');
    if (!/^-----BEGIN PRIVATE KEY-----[\s\S]+-----END PRIVATE KEY-----\s*$/.test(pem)) return { ok: false, error: 'Khoá không hợp lệ.' };
    if (cur && String(p.rotate) !== '1') return { ok: false, code: 'HAVE', error: 'Đã có khoá.' };
    P.setProperty('WL_PRIV', pem); return { ok: true, saved: true };
  }
  return cur ? { ok: true, pem: cur } : { ok: true, none: true };
}

var WL = { FILE: 'worklog.gz.b64', USER: 'worklog-user.json', GZ: 'wlgz_', HAND: 'Sổ việc Claude — bàn giao.md', HAND_DAYS: 21, HAND_MAX: 25 };

function wlRoute_(action, p) {
  try {
    switch (action) {
      case 'wlPut':  return wlPut_(p);
      case 'wlData': return wlData_(p);
      case 'wlSave': return wlSave_(p);
      case 'wlKey':  return wlKey_(p);
    }
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

function wlWho_(p) {
  var u = hsWho_(p); if (!u) return { err: { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' } };
  var v = String(PropertiesService.getScriptProperties().getProperty('WL_VIEWERS') || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(String);
  if (!u.admin && String(u.level || '').toLowerCase() !== 'admin' && v.indexOf(String(u.pic || '').toLowerCase()) < 0) return { err: { ok: false, code: 'DENY', error: 'Sổ việc Claude chỉ dành cho Admin.' } };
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
  var h = ''; try { h = wlHandoff_(gz, wlUser_()); } catch (e) { h = 'lỗi: ' + e.message; }
  return { ok: true, gen: gen, size: gz.length, hand: h };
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
    wlUserSave_(o);
    try { var f = wlFile_(WL.FILE); if (f) wlHandoff_(f.getBlob().getDataAsString(), o); } catch (e) {}
    return { ok: true, user: o };
  } finally { lock.releaseLock(); }
}

/* ── file bàn giao (Markdown) cho phiên Claude kế tiếp ── */
function wlUngz_(gz) { return JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(gz), 'application/x-gzip')).getDataAsString('UTF-8')); }
function wlT_(iso) { var d = new Date(iso); return isNaN(d) ? '' : Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm'); }
var WL_UI = { mobile: 'app điện thoại', web: 'web', desktop: 'app Desktop', cli: 'terminal', ide: 'VS Code / JetBrains', chat: 'chat thường' };
function wlHandoff_(gz, user) {
  var D = wlUngz_(gz), st = (user && user.st) || {}, cut = Date.now() - WL.HAND_DAYS * 864e5, next = {};
  (D.items || []).forEach(function (x) { if (x.from) next[x.from] = x.key; });
  var open = (D.items || []).filter(function (x) {
    var u = st[x.key] || {}; return !u.h && !u.d && x.status !== 'done' && !next[x.key] && Date.parse(x.updated) > cut;
  }).slice(0, WL.HAND_MAX);
  var L = ['# Sổ việc Claude — bàn giao (tự động)', '',
    'Cập nhật: ' + wlT_(new Date().toISOString()) + ' · ' + open.length + ' việc còn dở. File do hệ thống ghi (Training Hub ▸ RH_Worklog.gs), KHÔNG sửa tay.', '',
    'Cách dùng (cho Claude): người dùng gõ "tiếp tục" hoặc "tiếp tục việc <tên>" ⇒ chọn việc khớp (không nêu tên ⇒ việc mới nhất; nhiều việc gần giống ⇒ hỏi lại bằng danh sách tên) ⇒',
    '`git fetch origin <nhánh> && git merge --no-edit FETCH_HEAD` vào nhánh của phiên mới ⇒ `node tools/worklog/wl.mjs from <mã>` + `title` + `plan` (chép từ dưới, giữ dấu ✓) ⇒ làm tiếp bước chưa xong.', ''];
  open.forEach(function (x, i) {
    L.push('## ' + (i + 1) + '. ' + (x.title || x.name || x.first || 'Việc chưa đặt tên'));
    L.push('- Mã: `' + x.key + '` · Tài khoản: ' + (x.acct || '?') + ' · Giao diện: ' + (WL_UI[x.ui] || x.ui || '?') + ' · Bắt đầu: ' + wlT_(x.started) + ' · Cập nhật: ' + wlT_(x.updated));
    L.push('- Tình trạng: ' + ({ wait: 'chờ người dùng trả lời / quyết', block: 'đang vướng', doing: 'đang làm' }[x.status] || 'đang làm') + (x.live === 'run' ? ' · lượt cuối CHƯA kết thúc (có thể hết lượt dùng giữa chừng)' : ''));
    if (x.url) L.push('- Đoạn chat cũ: ' + x.url + (x.name && x.title && x.name !== x.title ? ' (tên đoạn chat: ' + x.name + ')' : ''));
    if (x.resume) L.push('- Mở lại trên máy cũ: `' + x.resume + '`');
    (x.repos || []).forEach(function (r) {
      var bits = [];
      if (r.unpushed) bits.push('⚠ ' + r.unpushed + ' commit CHƯA đẩy'); if (r.dirty) bits.push('⚠ ' + r.dirty + ' file chưa lưu (mất nếu phiên cũ đã đóng)');
      if (r.pr) bits.push('PR #' + r.pr + ' ' + ({ merged: 'đã gộp', open: 'đang mở', closed: 'đã đóng' }[r.pr_st] || r.pr_st || ''));
      if (r.deploy) bits.push('Deploy ' + ({ success: 'xanh', failure: 'ĐỎ', running: 'đang chạy' }[r.deploy] || r.deploy));
      if (!bits.length && r.branch && r.branch !== 'main') bits.push('đã đẩy, chưa gộp');
      L.push('- Code: ' + r.name + ' · nhánh `' + (r.branch || '?') + '` · ' + bits.join(' · ') + (r.msg ? ' · commit cuối: ' + r.msg : ''));
      if ((r.areas || []).length) L.push('  - Phần đã sửa: ' + r.areas.join(', '));
    });
    if ((x.plan || []).length) { L.push('- Các bước:'); x.plan.forEach(function (p, k) { L.push('  ' + (p.d ? '✓' : '☐') + ' ' + (k + 1) + '. ' + p.t); }); }
    if (x.step) L.push('- Đang làm: ' + x.step);
    if ((x.asks || []).length) { L.push('- Yêu cầu gần nhất của người dùng:'); x.asks.forEach(function (a) { L.push('  > ' + String(a.t).replace(/\n/g, ' ')); }); }
    if (x.reply) L.push('- Trả lời cuối của Claude:\n  > ' + String(x.reply).replace(/\n+/g, '\n  > '));
    L.push('');
  });
  ((user && user.man) || []).filter(function (m) { var u = st[m.key] || {}; return !u.h && !u.d; }).slice(0, 10).forEach(function (m) {
    L.push('## (Chat thường) ' + m.title); L.push('- Mã: `' + m.key + '` · Tài khoản: ' + (m.acct || '?') + ' · Cập nhật: ' + wlT_(m.updated) + (m.url ? ' · ' + m.url : ''));
    if (m.step) L.push('- Ghi chú: ' + m.step); L.push('');
  });
  var txt = L.join('\n'), f = wlFile_(WL.HAND);
  if (f) f.setContent(txt); else f = hsDir_().createFile(WL.HAND, txt, 'text/markdown');
  PropertiesService.getScriptProperties().setProperty('WL_HAND', JSON.stringify({ id: f.getId(), at: hsNow_(), n: open.length }));
  return f.getId();
}
