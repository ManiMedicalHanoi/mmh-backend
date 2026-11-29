/* ════════════════════════════════════════════════════════════════════
   RH_FuKick.gs — LỊCH CHẠY HỘ cho Theo dõi thầu / Follow up by Account của CRM Surgical (29/11/2026, HUB v3.54)
   Máy chủ CRM Surgical KHÔNG có quyền tạo lịch (script.scriptapp) ⇒ trigger mỗi giờ faSyncTrig và nhắc việc 08:00 fuDaily chưa từng được cài
   (kiểm tra 29/11/2026: Follow up by Account đồng bộ lần cuối 11/11, nhắc việc / email thứ Hai / báo "gói theo dõi có kết quả" chưa chạy lần nào).
   Trigger hwWarm (5 phút / lần, đã chạy ổn định) gọi fkTick_:
     · 07:00–21:59 giờ VN, ≤ 1 lần / 55 phút: crm-surgical ?action=fuFcSync&key=… (đọc file thầu Hùng Vĩ · iCare · KQTT ⇒ Follow up by Account + sổ gói mới + thông báo)
     · 07:00–10:59 (v3.56, trước 08:00), 1 lần / ngày (trừ Chủ nhật): crm-surgical ?action=fuRemind&op=daily&key=… (= fuDaily: nhắc việc RH_Notify, tóm tắt gói mới, email thứ Hai)
     · v3.55: sau mỗi lượt đồng bộ ⇒ crm-surgical + crm-dental ?action=tauRun&key=… (MMH_TenderAuto.gs — Theo dõi thầu / cơ hội thầu tự cập nhật tiến độ từ Thông tin thầu MANI)
   Không thêm quyền mới (Training Hub đã dùng UrlFetchApp). Lượt cuối: Script Property FK_LAST.
   Chạy tay / xem: action fuKick (key = 8 ký tự cuối Script ID, như rhUsersDiag) &op=status|sync|daily.
   ════════════════════════════════════════════════════════════════════ */
var FK = {
  URL: 'https://script.google.com/macros/s/AKfycbxxckrqwkfhE0fszm1XVdpYyEHU_PCKQWMKE_2wBnMTgoJCZ-1nRZ_fhOCPXXsVfEE/exec',   // backends.json ▸ crm-surgical
  KEY: 'Lo5LoauM',                    // 8 ký tự cuối ID Sheet CRM Surgical (faKeyOk_ / fuRemindApi_)
  DENT_URL: 'https://script.google.com/macros/s/AKfycbyzmhECZZfbOZUyXOK5O70ukwTgQ9DHp70MN-HUAL0wMpOptdTTbaGcvMEmcnCrCji6/exec',   // backends.json ▸ crm-dental
  DENT_KEY: 'A0BJJJj0',               // 8 ký tự cuối ID Sheet CRM Dental
  SYNC_GAP_S: 55 * 60
};
function fkCall_(q, url, key) {
  var t0 = Date.now(), r = UrlFetchApp.fetch((url || FK.URL) + '?key=' + (key || FK.KEY) + '&' + q, { muteHttpExceptions: true, followRedirects: true }), j = null;
  try { j = JSON.parse(r.getContentText()); } catch (e) {}
  return { code: r.getResponseCode(), ok: !!(j && j.ok), ms: Date.now() - t0, n: j && j.n, err: j && !j.ok ? String(j.error || '').slice(0, 200) : (j ? '' : String(r.getContentText()).slice(0, 120)),
    notified: j && (j.notified != null ? j.notified : (j.news && j.news.notified)) };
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
    try { out.auto = fkCall_('action=tauRun'); } catch (e) { out.auto = { err: String(e.message || e).slice(0, 200) }; }
    try { out.autoD = fkCall_('action=tauRun', FK.DENT_URL, FK.DENT_KEY); } catch (e) { out.autoD = { err: String(e.message || e).slice(0, 200) }; }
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
  var last = null; try { last = JSON.parse(P.getProperty('FK_LAST') || 'null'); } catch (e) {}
  return { ok: true, last: last, day: P.getProperty('FK_DAY') || '' };
}
