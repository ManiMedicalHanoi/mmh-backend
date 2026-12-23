/**
 * RH_Monitor.gs v1.0 (13/12/2026, HUB v3.82) — GIÁM SÁT HỆ THỐNG (người dùng yêu cầu: "theo dõi 24/7 mọi automation:
 * cái nào đang lỗi, cái nào chạy tốt; GitHub Actions lỗi, email gửi sót / hết hạn mức, Claude API, ElevenLabs, cào dữ liệu lỗi…
 * gom theo nhóm lỗi và báo ngay").
 *
 * Bộ quét = workflow "Giám sát hệ thống" (kho mmh-backend ▸ .github/workflows/monitor.yml ▸ tools/monitor/scan.py, 20 phút / lần;
 * hwWarm ▸ monTick_ đánh thức khi lịch GitHub trễ) đọc: mọi workflow GitHub của các kho MMH (lỗi + phân loại lỗi từ log, lâu không chạy,
 * bị GitHub tắt, cảnh báo ẩn trong lượt "thành công": hết credit ElevenLabs, Claude API, hạn mức…), máy chủ Apps Script (trả lời / trang lỗi),
 * Training Hub (trigger 5 phút, hàng chờ email mmh.notify, hạn mức email ngày của mmh.product), luồng thầu (tender-info botHealth),
 * hạn mức Claude của tender-info / social, credit ElevenLabs.
 *
 * API (tiền tố mon, đi thẳng ở doGet / doPost):
 *   monState {key = 8 ký tự cuối Script ID}          ⇒ trạng thái lượt trước (gz) + cài đặt người dùng (tắt báo) + email người nhận
 *   monSnap  {key}                                   ⇒ sức khoẻ nội bộ Training Hub (hwWarm, hàng chờ email, *_LAST, hạn mức email)
 *   monPut   {key, gen, gz, sum, alert}              ⇒ lưu trạng thái mới; alert = {lv, title, text} ⇒ 1 dòng RH_Notify / người nhận (chuông + đẩy)
 *   monData  {tk, since}                             ⇒ tab "Giám sát hệ thống" của app Sổ việc Claude (MMH-Survey ▸ so-viec/#gs, trang MMH-Survey ▸ giam-sat/) — chỉ Admin / MON_VIEWERS
 *   monSave  {tk, op: mute | unmute | note, id, days, text} ⇒ tắt báo 1 mục (n ngày) / ghi chú
 * Người nhận cảnh báo: Script Property MON_TO (tên PIC, cách dấu phẩy) — mặc định Giang. Người xem app: Admin + MON_VIEWERS.
 */
var MON = {
  FILE: 'monitor.gz.b64', GZ: 'mongz_', WF: 'monitor.yml', GAP_MIN: 32, APP: 'Giám sát hệ thống',
  URL: 'https://manimedicalhanoi.github.io/MMH-Survey/so-viec/#gs',   // tab Giám sát trong Sổ việc Claude (trang riêng: MMH-Survey/giam-sat/)
  LAST_KEYS: ['HW_LAST', 'MR_LAST', 'WTK_LAST', 'DK_LAST', 'FK_LAST', 'MKK_LAST', 'RHNM_LAST', 'RHP_LAST', 'TKK_LAST', 'VBK_LAST', 'VBK_LAST_D', 'DYP_LAST', 'CRA_LAST', 'HS_LAST', 'TS_LAST', 'SF_KICK_LAST', 'SF_SHEET_LAST', 'TRK_LAST', 'HB_LAST', 'XH_KICK_LAST', 'MON_KICK']
};

function monRoute_(action, p) {
  try {
    switch (action) {
      case 'monState': return monState_(p);
      case 'monSnap':  return monSnap_(p);
      case 'monPut':   return monPut_(p);
      case 'monData':  return monData_(p);
      case 'monSave':  return monSave_(p);
    }
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

function monKey_(p) { return hubNorm(p.key) === ScriptApp.getScriptId().slice(-8); }
function monJ_(k, d) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || '') || d; } catch (e) { return d; } }
function monWho_(p) {
  var u = hsWho_(p); if (!u) return { err: { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' } };
  var v = String(PropertiesService.getScriptProperties().getProperty('MON_VIEWERS') || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(String);
  if (!u.admin && String(u.level || '').toLowerCase() !== 'admin' && v.indexOf(String(u.pic || '').toLowerCase()) < 0) return { err: { ok: false, code: 'DENY', error: 'Giám sát hệ thống chỉ dành cho Admin.' } };
  return { u: u };
}
function monPics_() { return String(PropertiesService.getScriptProperties().getProperty('MON_TO') || 'Giang').split(',').map(function (x) { return x.trim(); }).filter(String); }
function monMails_() {
  var pics = monPics_().map(function (x) { return hubKeyV(x); }), out = [];
  (hubReadUsers() || []).forEach(function (u) { if (u.active && u.email && pics.indexOf(hubKeyV(u.name)) >= 0) out.push(u.email); });
  return out;
}
function monFile_() { var it = hsDir_().getFilesByName(MON.FILE); return it.hasNext() ? it.next() : null; }

function monState_(p) {
  if (!monKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var meta = monJ_('MON_META', null), gz = '';
  if (meta) { gz = hsGzGet_(meta.gen, MON.GZ); if (!gz) { var f = monFile_(); if (f) gz = f.getBlob().getDataAsString(); } }
  return { ok: true, gen: meta ? meta.gen : '', at: meta ? meta.at : '', gz: gz, user: monJ_('MON_USER', { mute: {}, note: {} }), to: monMails_() };
}

function monSnap_(p) {
  if (!monKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var P = PropertiesService.getScriptProperties(), last = {};
  MON.LAST_KEYS.forEach(function (k) { var v = P.getProperty(k); if (v) last[k] = String(v).slice(0, 600); });
  var mr = null; try { mr = apiMailRelay({ key: p.key, op: 'status' }); } catch (e) { mr = { ok: false, error: String(e.message || e) }; }
  var q = -1; try { q = MailApp.getRemainingDailyQuota(); } catch (e) {}
  return { ok: true, now: new Date().toISOString(), last: last, mr: mr, mailQuota: q, ver: HUB && HUB.VERSION || '' };
}

function monPut_(p) {
  if (!monKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var gen = String(p.gen || '').replace(/[^\w-]/g, ''), gz = String(p.gz || '');
  if (!gen || !gz) return { ok: false, error: 'Thiếu gen / gz.' };
  var f = monFile_(); if (f) f.setContent(gz); else hsDir_().createFile(MON.FILE, gz, 'text/plain');
  var sum = null; try { sum = typeof p.sum === 'string' ? JSON.parse(p.sum) : p.sum; } catch (e) {}
  PropertiesService.getScriptProperties().setProperty('MON_META', JSON.stringify({ gen: gen, at: hsNow_(), sum: sum }));
  try { hsGzPut_(gen, gz, MON.GZ); } catch (e) {}
  var n = 0, al = null; try { al = typeof p.alert === 'string' ? JSON.parse(p.alert) : p.alert; } catch (e) {}
  if (al && al.title) {
    var sh = rhnSheet_();
    monPics_().forEach(function (to) {
      sh.appendRow(['N' + hubFmt(new Date(), 'yyMMddHHmmss') + Math.floor(Math.random() * 900 + 100), new Date(), to, MON.APP, al.lv === 'ok' ? 'ok' : 'fail',
        String(al.title).slice(0, 200), String(al.text || '').slice(0, 900), MON.URL, 'Hệ thống', '', '', '']);
      n++;
    });
  }
  return { ok: true, gen: gen, size: gz.length, notified: n };
}

function monData_(p) {
  var w = monWho_(p); if (w.err) return w.err;
  var meta = monJ_('MON_META', null), user = monJ_('MON_USER', { mute: {}, note: {} });
  if (!meta) return { ok: true, empty: true, user: user };
  if (p.since && String(p.since) === meta.gen) return { ok: true, same: true, gen: meta.gen, at: meta.at, user: user };
  var gz = hsGzGet_(meta.gen, MON.GZ);
  if (!gz) { var f = monFile_(); if (!f) return { ok: true, empty: true, user: user }; gz = f.getBlob().getDataAsString(); try { hsGzPut_(meta.gen, gz, MON.GZ); } catch (e) {} }
  return { ok: true, gen: meta.gen, at: meta.at, gz: gz, user: user };
}

function monSave_(p) {
  var w = monWho_(p); if (w.err) return w.err;
  var id = String(p.id || '').slice(0, 200); if (!id) return { ok: false, error: 'Thiếu mục.' };
  var lock = LockService.getScriptLock(); if (!lock.tryLock(15000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận, thử lại sau.' };
  try {
    var u = monJ_('MON_USER', { mute: {}, note: {} }); u.mute = u.mute || {}; u.note = u.note || {};
    if (p.op === 'mute') { var d = Math.min(Math.max(+p.days || 7, 1), 365); u.mute[id] = { until: new Date(Date.now() + d * 864e5).toISOString(), by: w.u.pic || '' }; }
    else if (p.op === 'unmute') delete u.mute[id];
    else if (p.op === 'note') { var t = String(p.text || '').slice(0, 500); if (t) u.note[id] = { text: t, by: w.u.pic || '', at: hsNow_() }; else delete u.note[id]; }
    else return { ok: false, error: 'op = mute | unmute | note' };
    PropertiesService.getScriptProperties().setProperty('MON_USER', JSON.stringify(u));
    return { ok: true, user: u };
  } finally { lock.releaseLock(); }
}

/** hwWarm (5 phút): lượt quét cuối > MON.GAP_MIN phút và không có lượt đang chạy / chờ ⇒ gọi workflow monitor.yml (lịch GitHub hay trễ). */
function monTick_() {
  var sc = CacheService.getScriptCache(); if (sc.get('mon:k')) return { skip: 'vừa kiểm' }; sc.put('mon:k', '1', 600);
  var meta = monJ_('MON_META', null), P = PropertiesService.getScriptProperties();
  var lastAt = meta && meta.at ? new Date(meta.at.replace(' ', 'T') + ':00+07:00').getTime() : 0;
  if (lastAt && Date.now() - lastAt < MON.GAP_MIN * 60000) return { skip: 'mới quét' };
  if (typeof wtkTok_ !== 'function' || !wtkTok_()) return { skip: 'chưa có token GitHub' };
  var busy = 0;
  ['in_progress', 'queued'].forEach(function (st) { var g = wtkGh_('get', '/actions/workflows/' + MON.WF + '/runs?per_page=3&status=' + st); if (g.code === 200 && g.json) busy += +g.json.total_count || 0; });
  if (busy) return { skip: 'đang chạy' };
  var d = wtkGh_('post', '/actions/workflows/' + MON.WF + '/dispatches', { ref: 'main' });
  var out = { at: hsNow_(), kick: d.code };
  P.setProperty('MON_KICK', JSON.stringify(out));
  return out;
}
