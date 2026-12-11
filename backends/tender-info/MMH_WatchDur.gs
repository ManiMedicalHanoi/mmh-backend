/* MMH_WatchDur.gs v1.0 (11/12/2026, người dùng yêu cầu) — TẢI DẦN các gói đã có kết quả mà CHƯA RÕ THỜI GIAN THỰC HIỆN HỢP ĐỒNG
   (Tender Result ▸ Hợp đồng đang cung cấp đang tạm tính 12 tháng cho các gói này; có số thật thì thay — số thật quyết định hợp đồng còn hiệu lực
   hay không ⇒ mức ưu tiên địa bàn).
   botMarket {op:'durq', nos:[số TBMT…], cap, run} — gọi từ tools/kqtt/build3.mjs (workflow kqtt-push, 1 lượt / tối).
   KHÔNG mâu thuẫn với các luồng tự động đang chạy:
   · chỉ THÊM dòng cho số chưa hề có trong GÓI TÌM THẤY; số đã có (đang chờ, đang tải, đã tải, lỗi, không tải) ⇒ bỏ qua, không đổi trạng thái / thứ tự;
   · ưu tiên THẤP NHẤT (info.pri = WTDU.PRI, sau mọi mức 0 · 1 · 3) ⇒ bot chỉ lấy khi không còn việc khác;
   · mỗi lần chỉ giữ tối đa `cap` dòng của luồng này đang Chờ tải; chỉ tải phần Thông báo mời thầu (trang gói có "Thời gian thực hiện");
   · không ghi người theo dõi ⇒ không sinh thông báo / email. */
const WTDU = { PRI: 5, CAP: 25, TAG: 'thời hạn hợp đồng' };
function wtduQueue_(p) {
  const raw = Array.isArray(p.nos) ? p.nos : String(p.nos || '').split(/[,\s]+/), seen = {}, nos = [];
  raw.forEach(function (x) { const b = wtBare_(x); if (b && /^IB\d{8,}/i.test(b) && !seen[b]) { seen[b] = 1; nos.push(b); } });
  const cap = Math.max(1, Math.min(80, +p.cap || WTDU.CAP)), run = wtS_(p.run) === '1';
  const out = { ok: true, op: 'durq', run: run, asked: nos.length, waiting: 0, added: [], have: 0, cap: cap };
  const lock = LockService.getScriptLock(); if (!lock.tryLock(8000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận' };
  try {
    const ss = wtBook_(), sh = wtSheet_(ss, WT.SH_H, WT.HH), last = sh.getLastRow(), now = wtNow_();
    if (last >= 2) sh.getRange(2, 17, last - 1, 1).createTextFinder(WTDU.TAG).matchEntireCell(true).findAll().forEach(function (c) {
      if (wtS_(sh.getRange(c.getRow(), 11).getValue()) === WT.ST.WAIT) out.waiting++; });
    let room = cap - out.waiting;
    for (let i = 0; i < nos.length && room > 0 && out.added.length < cap; i++) {
      if (wtHitsNo_(ss, nos[i]).length) { out.have++; continue; }
      if (run) sh.appendRow(['n:' + nos[i], 'tbmt', nos[i], '(đang tra)', '', nos[i], wtInfoWant_({ quick: 1, by: 'Thời hạn hợp đồng', pri: WTDU.PRI }, ['tbmt']), '', now, '', WT.ST.WAIT, '[]', 0, '', '', '', WTDU.TAG]);
      out.added.push(nos[i]); room--;
    }
  } finally { lock.releaseLock(); }
  return out;
}
