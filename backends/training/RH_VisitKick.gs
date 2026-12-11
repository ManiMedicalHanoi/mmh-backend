/* ════════════════════════════════════════════════════════════════════
   RH_VisitKick.gs v1.0 (11/12/2026, HUB v3.75) — đánh thức BOT TỔNG HỢP ĐI ĐỊA BÀN lúc 16:00 thứ Bảy
   Lịch cron 16:00 thứ Bảy của workflow "Đi địa bàn — bot tổng hợp tuần / tháng" (mmh-backend ▸ visit-bot.yml) hay trễ (lịch GitHub)
   ⇒ trigger hwWarm (5 phút / lần) gọi vbkTick_: thứ Bảy 16:00–20:30 giờ VN, nếu hôm nay CHƯA có lượt visit-bot nào (chờ / đang chạy / xong)
   ⇒ workflow_dispatch (mode=auto), ≤ 1 lần / ngày. Bot tự bỏ qua kỳ đã gửi (đọc nhật ký) ⇒ cron + lượt đánh thức không gửi trùng.
   Token: WT_GH_TOKEN (như RH_MkKick.gs). Lượt cuối: Script Property VBK_LAST. Tắt: VBK_OFF = 1.
   ════════════════════════════════════════════════════════════════════ */
var VBK = { WF: 'visit-bot.yml', FROM: 1600, TO: 2030, DOW: 6 };
function vbkTick_() {
  var P = PropertiesService.getScriptProperties(), now = new Date();
  if (P.getProperty('VBK_OFF') === '1') return { skip: 'tắt' };
  var day = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), hm = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'Hmm');
  var dow = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'u');
  if (dow !== VBK.DOW || hm < VBK.FROM || hm > VBK.TO) return { skip: 'ngoài giờ' };
  if (P.getProperty('VBK_DAY') === day) return { skip: 'đã có lượt hôm nay' };
  if (!wtkTok_()) return { skip: 'chưa có token GitHub (WT_GH_TOKEN)' };
  var out = { at: Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') };
  var r = wtkGh_('get', '/actions/workflows/' + VBK.WF + '/runs?per_page=5');
  if (r.code !== 200) { out.skip = 'không đọc được lượt chạy (' + r.code + ')'; P.setProperty('VBK_LAST', JSON.stringify(out)); return out; }
  var today = (r.json.workflow_runs || []).filter(function (x) { return Utilities.formatDate(new Date(x.created_at), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') === day; });
  if (today.length) { out.skip = 'đã có lượt hôm nay (' + today[0].status + ')'; P.setProperty('VBK_DAY', day); }
  else {
    var d = wtkGh_('post', '/actions/workflows/' + VBK.WF + '/dispatches', { ref: 'main', inputs: { mode: 'auto' } });
    out.kick = d.code; if (d.code === 204) P.setProperty('VBK_DAY', day); else out.skip = 'không gọi được workflow (' + d.code + ')';
  }
  P.setProperty('VBK_LAST', JSON.stringify(out));
  return out;
}
