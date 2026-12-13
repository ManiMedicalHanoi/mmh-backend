/* MMH_WatchHealth.gs v1.0 (13/12/2026, người dùng: "đảm bảo các luồng cào, tải, lọc, xuất data không bị lỗi hay miss thông tin")
   SỨC KHOẺ LUỒNG THẦU — workflow "Thầu — kiểm tra sức khoẻ" (tools/health/check.mjs, mỗi giờ) tự đo: workflow lỗi liên tiếp / quá lâu chưa chạy,
   lượt quét tin thầu lỗi / cũ, hàng chờ tải, nguồn Báo Đấu Thầu trống, gói địa bàn chưa vào hàng tải, dữ liệu Tender Result cũ…
   ⇒ botHealth {op:'put', state} lưu Script Property WT_HEALTH (≤ 9 KB) · botHealth {op:'get'} / wHealth (phiên email) = đọc.
   Cảnh báo email (mmh.notify) + chuông do chính workflow gửi khi có vấn đề MỚI (mỗi vấn đề 1 lần / ngày, khoá trong state.sent). */
function wthAction_(p) {
  const op = wtS_(p.op) || 'get';
  if (op === 'get') return wthGet_();
  if (op === 'put') {
    const st = typeof p.state === 'string' ? wtJson_(p.state, null) : p.state;
    if (!st || typeof st !== 'object') return { ok: false, error: 'thiếu state' };
    let s = JSON.stringify(st);
    if (s.length > 8800) { st.checks = (st.checks || []).filter(function (c) { return c.lv !== 'ok'; }); s = JSON.stringify(st).slice(0, 8800); }
    PropertiesService.getScriptProperties().setProperty('WT_HEALTH', s);
    return { ok: true, saved: s.length };
  }
  if (op === 'to') {   // người nhận cảnh báo: Script Property WT_HEALTH_TO (tên PIC, cách dấu phẩy) — mặc định Admin Giang
    const pics = (PropertiesService.getScriptProperties().getProperty('WT_HEALTH_TO') || 'Giang').split(',').map(function (x) { return x.trim(); }).filter(String);
    return { ok: true, to: pics.map(function (x) { return wtrMailOf_(x); }).filter(String) };
  }
  return { ok: false, error: 'op = get | put | to' };
}
function wthGet_() {
  const s = PropertiesService.getScriptProperties().getProperty('WT_HEALTH');
  return { ok: true, health: s ? wtJson_(s, null) : null };
}
