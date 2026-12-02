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
