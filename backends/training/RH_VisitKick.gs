/* ════════════════════════════════════════════════════════════════════
   RH_VisitKick.gs v1.2 (23/12/2026, HUB v3.89) — đánh thức BOT ĐI ĐỊA BÀN khi lịch GitHub trễ
   v1.0 (11/12/2026, HUB v3.75): bot tổng hợp tuần / tháng (mmh-backend ▸ visit-bot.yml) — thứ Bảy 16:00–20:30 giờ VN.
   v1.1 (18/12/2026): thêm thứ Sáu 07:00–10:30 — bản chuẩn bị HỌP NHÓM (bot tự chọn kỳ "họp" khi chạy thứ Sáu).
   v1.2 (23/12/2026, người dùng yêu cầu): BÁO CÁO HOẠT ĐỘNG NGÀY (visit-daily.yml) — thứ Hai → thứ Bảy 07:30–10:30 giờ VN.
     Bot ngày tự bỏ qua ngày nghỉ theo lịch MMH và ngày đã gửi ⇒ lượt đánh thức thừa không gửi trùng.
   Mỗi workflow: nếu hôm nay CHƯA có lượt nào (chờ / đang chạy / xong) ⇒ workflow_dispatch (mode=auto), ≤ 1 lần / ngày.
   trigger hwWarm (5 phút / lần) gọi vbkTick_. Token: WT_GH_TOKEN (như RH_MkKick.gs).
   Lượt cuối: Script Property VBK_LAST (bot tuần) · VBK_LAST_D (bot ngày). Tắt: VBK_OFF = 1 (cả 2) · VBK_OFF_D = 1 (chỉ bot ngày).
   ════════════════════════════════════════════════════════════════════ */
var VBK = {
  JOBS: [
    { WF: 'visit-bot.yml', WIN: [[6, 1600, 2030], [5, 700, 1030]], DAY: 'VBK_DAY', LAST: 'VBK_LAST', OFF: 'VBK_OFF' },
    { WF: 'visit-daily.yml', WIN: [[1, 730, 1030], [2, 730, 1030], [3, 730, 1030], [4, 730, 1030], [5, 730, 1030], [6, 730, 1030]],
      DAY: 'VBK_DAY_D', LAST: 'VBK_LAST_D', OFF: 'VBK_OFF_D' }
  ]
};
function vbkTick_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('VBK_OFF') === '1') return { skip: 'tắt' };
  var out = {};
  VBK.JOBS.forEach(function (j) { try { out[j.WF] = vbkJob_(P, j); } catch (e) { out[j.WF] = { err: String(e && e.message || e) }; } });
  return out;
}
function vbkJob_(P, j) {
  var now = new Date();
  if (P.getProperty(j.OFF) === '1') return { skip: 'tắt' };
  var day = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), hm = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'Hmm');
  var dow = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'u');
  if (!j.WIN.some(function (w) { return dow === w[0] && hm >= w[1] && hm <= w[2]; })) return { skip: 'ngoài giờ' };
  if (P.getProperty(j.DAY) === day) return { skip: 'đã có lượt hôm nay' };
  if (!wtkTok_()) return { skip: 'chưa có token GitHub (WT_GH_TOKEN)' };
  var out = { at: Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') };
  var r = wtkGh_('get', '/actions/workflows/' + j.WF + '/runs?per_page=5');
  if (r.code !== 200) { out.skip = 'không đọc được lượt chạy (' + r.code + ')'; P.setProperty(j.LAST, JSON.stringify(out)); return out; }
  var today = (r.json.workflow_runs || []).filter(function (x) { return Utilities.formatDate(new Date(x.created_at), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') === day; });
  if (today.length) { out.skip = 'đã có lượt hôm nay (' + today[0].status + ')'; P.setProperty(j.DAY, day); }
  else {
    var d = wtkGh_('post', '/actions/workflows/' + j.WF + '/dispatches', { ref: 'main', inputs: { mode: 'auto' } });
    out.kick = d.code; if (d.code === 204) P.setProperty(j.DAY, day); else out.skip = 'không gọi được workflow (' + d.code + ')';
  }
  P.setProperty(j.LAST, JSON.stringify(out));
  return out;
}
