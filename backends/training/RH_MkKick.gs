/* ════════════════════════════════════════════════════════════════════
   RH_MkKick.gs v1.0 (02/12/2026, HUB v3.60) — đánh thức lượt DỰNG KHO THỊ TRƯỜNG THẦU mỗi sáng
   Lịch cron 03:17 của workflow "Thị trường thầu — dựng kho" (mmh-backend ▸ market-build.yml) hay trễ nhiều giờ (lịch GitHub; lượt đối chiếu tên hằng đêm
   từng chạy trễ 13 giờ) ⇒ trigger hwWarm (5 phút / lần) gọi mkkTick_: 03:30–08:00 giờ VN, nếu hôm nay CHƯA có lượt market-build nào (đang chờ / đang chạy / xong)
   ⇒ workflow_dispatch (mode=run), ≤ 1 lần / ngày. Token: WT_GH_TOKEN (như RH_WtKick.gs). Lượt cuối: Script Property MKK_LAST.
   ════════════════════════════════════════════════════════════════════ */
var MKK = { WF: 'market-build.yml', FROM: 330, TO: 800 };
function mkkTick_() {
  var P = PropertiesService.getScriptProperties(), now = new Date();
  var day = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), hm = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'Hmm');
  if (hm < MKK.FROM || hm > MKK.TO) return { skip: 'ngoài giờ' };
  if (P.getProperty('MKK_DAY') === day) return { skip: 'đã có lượt hôm nay' };
  if (!wtkTok_()) return { skip: 'chưa có token GitHub (WT_GH_TOKEN)' };
  var out = { at: Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') };
  var r = wtkGh_('get', '/actions/workflows/' + MKK.WF + '/runs?per_page=5');
  if (r.code !== 200) { out.skip = 'không đọc được lượt chạy (' + r.code + ')'; P.setProperty('MKK_LAST', JSON.stringify(out)); return out; }
  var today = (r.json.workflow_runs || []).filter(function (x) { return Utilities.formatDate(new Date(x.created_at), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') === day; });
  if (today.length) { out.skip = 'đã có lượt hôm nay (' + today[0].status + ')'; P.setProperty('MKK_DAY', day); }
  else {
    var d = wtkGh_('post', '/actions/workflows/' + MKK.WF + '/dispatches', { ref: 'main', inputs: { mode: 'run' } });
    out.kick = d.code; if (d.code === 204) P.setProperty('MKK_DAY', day); else out.skip = 'không gọi được workflow (' + d.code + ')';
  }
  P.setProperty('MKK_LAST', JSON.stringify(out));
  return out;
}

/* ════════════════════════════════════════════════════════════════════
   NHỊP LUỒNG THẦU GẦN THỜI GIAN THỰC (23/12/2026, người dùng: "dữ liệu tải về, đẩy lên app, email phải real time")
   Lịch cron GitHub trễ 2–5 giờ (23/12: lượt quét hẹn 06:07 chạy lúc 10:15) ⇒ hwWarm (5 phút / lần) giữ nhịp: workflow nào quá `gap` phút chưa có lượt mới ⇒ gọi.
   Mỗi workflow hỏi GitHub ≤ 1 lần / 10 phút. Tắt: Script Property THK_OFF = 1. Lượt cuối: THK_LAST.
   ════════════════════════════════════════════════════════════════════ */
var THK = { WF: [
  { f: 'tender-sweep.yml', gap: 330, h: [6, 20], inp: { mode: 'run' } },      // quét chủ đầu tư: 3 lượt / ngày
  { f: 'tender-lamro.yml', gap: 330, h: [5, 21], inp: { mode: 'run' } },      // 26/12/2026: yêu cầu làm rõ HSMT của gói còn mời thầu
  { f: 'market-build.yml', gap: 120, h: [7, 21], inp: { mode: 'run' } },      // kho thị trường (hàng hóa trúng thầu) ⇒ tự gọi kqtt-push
  { f: 'kqtt-push.yml', gap: 45, h: [7, 21], inp: { mode: 'run' } },          // gói dữ liệu app Tender Result: mời thầu, biên bản mở thầu, kế hoạch
  { f: 'tender-absent.yml', gap: 30, h: [7, 20], days: [1, 2, 3, 4, 5, 6], inp: { mode: 'live' } }   // email gói đã mở thầu mà NPP không dự
] };
function thkTick_() {
  var P = PropertiesService.getScriptProperties(), sc = CacheService.getScriptCache(), now = new Date();
  if (P.getProperty('THK_OFF') === '1' || !wtkTok_()) return { skip: 'tắt / chưa có token' };
  var h = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'H'), dw = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'u'), out = [];
  THK.WF.forEach(function (w) {
    if (h < w.h[0] || h > w.h[1] || (w.days && w.days.indexOf(dw) < 0)) return;
    var ck = 'thk:' + w.f; if (sc.get(ck)) return; sc.put(ck, '1', 540);
    var r = wtkGh_('get', '/actions/workflows/' + w.f + '/runs?per_page=3'); if (r.code !== 200) { out.push(w.f + ' đọc lỗi ' + r.code); return; }
    var L = (r.json.workflow_runs || []).filter(function (x) { return x.conclusion !== 'cancelled'; }), last = L[0];
    if (last && last.status !== 'completed') return;                                     // đang chạy / đang chờ
    if (last && (now - new Date(last.created_at)) / 6e4 < w.gap) return;
    var d = wtkGh_('post', '/actions/workflows/' + w.f + '/dispatches', { ref: 'main', inputs: w.inp }); out.push(w.f + ' ' + d.code);
  });
  if (out.length) P.setProperty('THK_LAST', JSON.stringify({ at: Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'), did: out }));
  return { did: out };
}
