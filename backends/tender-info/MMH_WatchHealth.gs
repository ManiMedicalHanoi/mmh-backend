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
  if (op === 'ntfix') return wthNtFix_(p);
  if (op === 'hit') {   // chẩn đoán CHỈ ĐỌC: dòng GÓI TÌM THẤY của các số gói (nos = IB…,PL…)
    const want = wtS_(p.nos).toUpperCase().split(/[ ,;]+/).filter(Boolean).map(wtBare_), H = wtHits_(wtBook_());
    return { ok: true, op: 'hit', hits: H.filter(function (h) { return want.indexOf(wtBare_(h.no)) >= 0; }).slice(0, 30).map(function (h) {
      const I = h.info || {};
      return { key: h.key, type: h.type, no: h.no, status: h.status, found: h.found, done: h.done, last: h.last, tries: h.tries, note: h.note,
        want: I.want || [], pri: I.pri, ag: I.ag, files: (h.files || []).map(function (f) { return [f.sec, f.type, f.name].join(' · '); }),
        agent: (I.agentFiles || []).map(function (a) { return a && typeof a === 'object' ? [a.tab, a.type, a.name, a.done ? 'xong' : 'chờ'].join(' · ') : String(a); }) };
    }) };
  }
  return { ok: false, error: 'op = get | put | to | ntfix | hit' };
}
function wthGet_() {
  const s = PropertiesService.getScriptProperties().getProperty('WT_HEALTH');
  return { ok: true, health: s ? wtJson_(s, null) : null };
}

/* botHealth {op:'ntfix', from, run, max} (13/12/2026) — gói CÓ KẾT QUẢ đã tải mà thiếu danh sách nhà thầu (trang Kết quả của gói ít nhà thầu không có nút xuất;
   danh sách nằm ở tab Biên bản mở thầu) ⇒ đặt tải lại CHỈ phần mở thầu (info.want = ['mo'], ưu tiên 3 — sau gói mới). botDone giữ file cũ của gói.
   Không run ⇒ chỉ đếm. from = ngày tìm thấy gói (mặc định đầu năm tài chính). */
function wthNtFix_(p) {
  const run = wtS_(p.run) === '1', max = Math.min(2000, Math.max(1, +p.max || 600));
  const now = new Date(Date.now() + 7 * 3600e3), fy0 = (now.getUTCMonth() >= 8 ? now.getUTCFullYear() : now.getUTCFullYear() - 1) + '-09-01';
  const from = wtS_(p.from) || fy0, ss = wtBook_(), H = wtHits_(ss), pick = [];
  let tried = 0;
  H.forEach(function (h) {
    if (h.type !== 'kqdt' || h.status !== WT.ST.DONE || !h.no) return;
    if (String(h.found || '').slice(0, 10) < from) return;
    const f = JSON.stringify(h.files || []);
    if (/Danh sách nhà thầu|Nhà thầu tham dự/.test(f)) return;
    if ((h.info || {}).ntfix) { tried++; return; }   // đã tải lại 1 lần mà vẫn không có ⇒ không lặp mãi
    pick.push(h);
  });
  pick.sort(function (a, b) { return String(b.found || '').localeCompare(String(a.found || '')); });   // gói mới trước
  const out = { ok: true, op: 'ntfix', from: from, found: pick.length, tried: tried, run: run, set: 0, sample: pick.slice(0, 8).map(function (h) { return h.no; }) };
  if (!run || !pick.length) return out;
  // 13/12/2026: bot giữ khoá ghi gần như liên tục ⇒ chờ khoá tối đa 20 giây, không được thì vẫn ghi KHÔNG KHOÁ — an toàn vì
  // dòng GÓI TÌM THẤY không bao giờ bị xoá / dời, và dòng Xong (DONE) không bot nào nhận; trước khi ghi đọc lại mã + trạng thái đúng dòng đó.
  const lock = LockService.getScriptLock(), held = lock.tryLock(20000);
  out.locked = held;
  try {
    const sh = wtSheet_(ss, WT.SH_H, WT.HH);
    const t0 = Date.now();
    pick.slice(0, max).forEach(function (h) {
      if (Date.now() - t0 > 200000) { out.more = true; return; }   // ≤ 200 giây / lượt
      const cur = sh.getRange(h.row, 1, 1, 11).getValues()[0];
      if (wtS_(cur[0]) !== h.key || wtS_(cur[10]) !== WT.ST.DONE) { out.skip = (out.skip || 0) + 1; return; }   // dòng đổi ⇒ bỏ
      const info = Object.assign({}, h.info || {}); info.want = ['mo']; info.pri = 3; info.ntfix = wtNow_();
      sh.getRange(h.row, 7).setValue(JSON.stringify(info));
      sh.getRange(h.row, 11).setValue(WT.ST.WAIT);
      out.set++;
    });
  } finally { if (held) lock.releaseLock(); }
  return out;
}
