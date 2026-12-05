/* ════════════════════════════════════════════════════════════════════
   RH_FuKick.gs — LỊCH CHẠY HỘ cho Theo dõi thầu / Follow up by Account của CRM Surgical (29/11/2026, HUB v3.54)
   Máy chủ CRM Surgical KHÔNG có quyền tạo lịch (script.scriptapp) ⇒ trigger mỗi giờ faSyncTrig và nhắc việc 08:00 fuDaily chưa từng được cài
   (kiểm tra 29/11/2026: Follow up by Account đồng bộ lần cuối 11/11, nhắc việc / email thứ Hai / báo "gói theo dõi có kết quả" chưa chạy lần nào).
   Trigger hwWarm (5 phút / lần, đã chạy ổn định) gọi fkTick_:
     · 07:00–21:59 giờ VN, ≤ 1 lần / 55 phút: crm-surgical ?action=fuFcSync&key=… (đọc file thầu Hùng Vĩ · iCare · KQTT ⇒ Follow up by Account + sổ gói mới + thông báo)
     · 07:00–10:59 (v3.56, trước 08:00), 1 lần / ngày (trừ Chủ nhật): crm-surgical ?action=fuRemind&op=daily&key=… (= fuDaily: nhắc việc RH_Notify, tóm tắt gói mới, email thứ Hai)
     · v3.55: sau mỗi lượt đồng bộ ⇒ crm-surgical + crm-dental ?action=tauRun&key=… (MMH_TenderAuto.gs — Theo dõi thầu / cơ hội thầu tự cập nhật tiến độ từ Thông tin thầu MANI)
     · v3.64 (05/12/2026): tauRun 3 bước — crm ?action=tauRun&op=nos (số TBMT đang theo dõi) ⇒ tender-info botTau (tiến độ THẬT từ hồ sơ đã tải, tự đặt tải phần thiếu)
       ⇒ POST crm tauRun {ext} ⇒ mọi gói có số TBMT đổi bước theo đóng thầu / mở thầu / kết quả, không chỉ gói NPP của MMH đang dự (fkTauAll_).
   Không thêm quyền mới (Training Hub đã dùng UrlFetchApp). Lượt cuối: Script Property FK_LAST.
   Chạy tay / xem: action fuKick (key = 8 ký tự cuối Script ID, như rhUsersDiag) &op=status|sync|daily|tau (&dry=1 = xem trước, không ghi).
   ════════════════════════════════════════════════════════════════════ */
var FK = {
  URL: 'https://script.google.com/macros/s/AKfycbxxckrqwkfhE0fszm1XVdpYyEHU_PCKQWMKE_2wBnMTgoJCZ-1nRZ_fhOCPXXsVfEE/exec',   // backends.json ▸ crm-surgical
  KEY: 'Lo5LoauM',                    // 8 ký tự cuối ID Sheet CRM Surgical (faKeyOk_ / fuRemindApi_)
  DENT_URL: 'https://script.google.com/macros/s/AKfycbyzmhECZZfbOZUyXOK5O70ukwTgQ9DHp70MN-HUAL0wMpOptdTTbaGcvMEmcnCrCji6/exec',   // backends.json ▸ crm-dental
  DENT_KEY: 'A0BJJJj0',               // 8 ký tự cuối ID Sheet CRM Dental
  SYNC_GAP_S: 55 * 60,
  TI_URL: 'https://script.google.com/macros/s/AKfycbwv3R7EACqtt3pQZfMWRQFilC4E0W7td8Z8xWxQW6P7UckqFjWFJSFxcOWBZknHplhQuQ/exec',   // backends.json ▸ tender-info
  TI_KEY: 'sYMGxxLF'                        // 8 ký tự cuối Script ID tender-info (MMH_WatchTau.gs ▸ wtauKeyOk_)
};
function fkCall_(q, url, key) {
  var t0 = Date.now(), r = UrlFetchApp.fetch((url || FK.URL) + '?key=' + (key || FK.KEY) + '&' + q, { muteHttpExceptions: true, followRedirects: true }), j = null;
  try { j = JSON.parse(r.getContentText()); } catch (e) {}
  return { code: r.getResponseCode(), ok: !!(j && j.ok), ms: Date.now() - t0, n: j && j.n, err: j && !j.ok ? String(j.error || '').slice(0, 200) : (j ? '' : String(r.getContentText()).slice(0, 120)),
    notified: j && (j.notified != null ? j.notified : (j.news && j.news.notified)) };
}
/** v3.64 — tauRun có dữ liệu đã tải: nos ⇒ tender-info botTau ⇒ POST tauRun {ext}. tender-info lỗi ⇒ vẫn chạy tauRun như cũ (không ext). */
function fkPost_(url, body) {
  var t0 = Date.now(), r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true, followRedirects: true }), j = null;
  try { j = JSON.parse(r.getContentText()); } catch (e) {}
  return { code: r.getResponseCode(), j: j, ms: Date.now() - t0, raw: j ? '' : String(r.getContentText()).slice(0, 120) };
}
function fkNos_(url, key) {
  var n = UrlFetchApp.fetch(url + '?key=' + key + '&action=tauRun&op=nos', { muteHttpExceptions: true, followRedirects: true }), nj = null;
  try { nj = JSON.parse(n.getContentText()); } catch (e) {}
  return nj && nj.ok && nj.nos ? nj.nos : null;
}
/** 1 lượt hỏi tender-info cho cả 2 CRM (đọc dữ liệu Báo Đấu Thầu 1 lần), rồi mỗi CRM nhận phần số TBMT của mình */
function fkTauAll_(dry) {
  var T = [{ k: 'auto', url: FK.URL, key: FK.KEY }, { k: 'autoD', url: FK.DENT_URL, key: FK.DENT_KEY }], all = [], stat = null, info = {}, out = {};
  T.forEach(function (t) { try { t.nos = fkNos_(t.url, t.key); } catch (e) { t.nos = null; t.err = String(e.message || e).slice(0, 120); } (t.nos || []).forEach(function (b) { if (all.indexOf(b) < 0) all.push(b); }); });
  if (all.length) {
    try {
      var r = fkPost_(FK.TI_URL, { action: 'botTau', key: FK.TI_KEY, nos: all });
      if (r.j && r.j.ok) { stat = r.j.stat || {}; info = { n: all.length, queued: r.j.queued || 0, opened: r.j.opened || 0, ms: r.ms, cached: !!r.j.cached }; }
      else info = { err: (r.j && r.j.error) || r.raw || ('HTTP ' + r.code) };
    } catch (e) { info = { err: String(e.message || e).slice(0, 160) }; }
  }
  out.ti = info;
  T.forEach(function (t) {
    var o = { nos: (t.nos || []).length };
    try {
      if (stat && t.nos) {
        var ext = {}; t.nos.forEach(function (b) { if (stat[b]) ext[b] = stat[b]; });
        var r = fkPost_(t.url, { action: 'tauRun', key: t.key, ext: ext, dry: dry ? '1' : '' });
        if (dry && r.j) { out[t.k] = { nos: o.nos, ext: Object.keys(ext).length, res: r.j }; return; }
        if (r.j) { o.ok = !!r.j.ok; o.ext = Object.keys(ext).length; o.events = (r.j.events || []).length; o.created = (r.j.create || []).length; o.notified = r.j.notified; o.ms = r.ms; if (!r.j.ok) o.err = String(r.j.error || '').slice(0, 200); out[t.k] = o; return; }
      }
      out[t.k] = Object.assign(fkCall_('action=tauRun', t.url, t.key), o);   // tender-info lỗi ⇒ chạy như cũ (chỉ Thông tin thầu MANI)
    } catch (e) { out[t.k] = Object.assign(o, { err: String(e.message || e).slice(0, 200) }); }
  });
  return out;
}
function fkTick_(force) {
  var P = PropertiesService.getScriptProperties(), sc = CacheService.getScriptCache(), now = new Date();
  var h = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'H'), day = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var dow = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'u');   // 1 = thứ Hai … 7 = Chủ nhật
  var out = { at: Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') }, did = false;
  if (force === 'sync' || (!force && h >= 7 && h < 22 && !sc.get('fk:sync'))) {
    sc.put('fk:sync', '1', FK.SYNC_GAP_S);
    try { out.sync = fkCall_('action=fuFcSync'); } catch (e) { out.sync = { err: String(e.message || e).slice(0, 200) }; }
    // v3.55 (29/11/2026) — Theo dõi thầu tự cập nhật tiến độ từ Thông tin thầu MANI (MMH_TenderAuto.gs): Surgical (gói Theo dõi thầu) + Dental (cơ hội thầu)
    try { var ta = fkTauAll_(); out.auto = ta.auto; out.autoD = ta.autoD; out.ti = ta.ti;
      /* tender-info quá giờ (lần đầu đọc nhiều file): máy chủ vẫn tính xong + lưu đệm 30 phút ⇒ 4–30 phút sau gọi lại 1 lần, lấy bản đã lưu */
      if (ta.ti && ta.ti.err) { sc.put('fk:tauRe', '1', 1800); sc.put('fk:tauWait', '1', 240); }
    } catch (e) { out.auto = { err: String(e.message || e).slice(0, 200) }; }
    did = true;
  } else if (!force && sc.get('fk:tauRe') && !sc.get('fk:tauWait')) {
    sc.remove('fk:tauRe');
    try { var tb = fkTauAll_(); out.auto = tb.auto; out.autoD = tb.autoD; out.ti = tb.ti; out.retry = 1; } catch (e) { out.auto = { err: String(e.message || e).slice(0, 200) }; }
    did = true;
  }
  if (force === 'daily' || (!force && h >= 7 && h < 11 && dow !== 7 && P.getProperty('FK_DAY') !== day)) {
    P.setProperty('FK_DAY', day);
    try { out.daily = fkCall_('action=fuRemind&op=daily'); } catch (e) { out.daily = { err: String(e.message || e).slice(0, 200) }; }
    did = true;
  }
  if (did) try { P.setProperty('FK_LAST', JSON.stringify(out).slice(0, 4000)); } catch (e) {}
  return did ? out : null;
}
/** action fuKick (key = 8 ký tự cuối Script ID Training Hub) — op=status (mặc định) · sync · daily (chạy ngay) */
function apiFuKick(p) { return fkAction_(p); }
function fkAction_(p) {
  var id = ''; try { id = ScriptApp.getScriptId(); } catch (e) {}
  if (!p || !id || String(p.key || '') !== id.slice(-8)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var op = String(p.op || 'status'), P = PropertiesService.getScriptProperties();
  if (op === 'sync' || op === 'daily') return { ok: true, run: fkTick_(op) };
  if (op === 'tau') return { ok: true, tau: fkTauAll_(String(p.dry || '') === '1') };   // v3.64 — chạy riêng bước tự cập nhật tiến độ (dry=1: xem trước, không ghi)
  var last = null; try { last = JSON.parse(P.getProperty('FK_LAST') || 'null'); } catch (e) {}
  return { ok: true, last: last, day: P.getProperty('FK_DAY') || '' };
}
