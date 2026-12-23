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
  if (op === 'qtime') return wtqiTime_(p);
  if (op === 'fac') return wtfTime_(p);   // 22/12/2026: đo thời gian mở 1 bệnh viện (MMH_WatchFac.gs)
  if (op === 'qioff') {   // bật / tắt chỉ mục hàng chờ từ xa (v=1 ⇒ quay về cách đọc cả sheet; v trống ⇒ dùng chỉ mục)
    const P = PropertiesService.getScriptProperties();
    if (wtS_(p.v) === '1') P.setProperty('WT_QI_OFF', '1'); else if ('v' in p) P.deleteProperty('WT_QI_OFF');
    try { CacheService.getScriptCache().removeAll([WTQI.KEY, 'wt_q', 'wtx_q']); } catch (e) {}
    return { ok: true, off: P.getProperty('WT_QI_OFF') === '1' };
  }   // 20/12/2026: đo chỉ mục hàng chờ (MMH_WatchQueue.gs), chỉ đọc; lite=1 / full=1 đo thêm đọc nhẹ / đọc cả sheet
  if (op === 'ntfix') return wthNtFix_(p);
  if (op === 'filefix') return wthFileFix_(p);
  if (op === 'untrash') return wtdUntrash_(p);   // 22/12/2026: khôi phục hồ sơ bị bỏ Thùng rác (link email hỏng)
  if (op === 'linkchk') return wtlCheck_(p, false);   // 23/12/2026: link hồ sơ đang trỏ vào Thùng rác (MMH_WatchLinks.gs), chỉ đếm
  if (op === 'linkfix') return wtlCheck_(p, true);
  if (op === 'mergedup') return wtmDupFix_(wtS_(p.k) === 'nt' ? 'nt' : 'hh', wtTrue_(p.run));   // gói bị nhân đôi trong file tổng
  if (op === 'splitfix') return wtmSplitFix_(wtS_(p.k) === 'nt' ? 'nt' : 'hh', wtTrue_(p.run));
  if (op === 'split') return wtmSplitStep_(wtS_(p.k) === 'nt' ? 'nt' : 'hh', { run: wtTrue_(p.run), force: wtTrue_(p.force) });   // MMH_WatchParts.gs: tách file tổng khi gần đầy
  if (op === 'disk') return wtlDisk_(p);   // 23/12/2026: dung lượng Drive + hồ sơ trùng, chỉ đếm
  if (op === 'tbfix') return wthTbFix_(p);
  if (op === 'agfix') return wthAgFix_(p);
  if (op === 'hit') {   // chẩn đoán CHỈ ĐỌC: dòng GÓI TÌM THẤY của các số gói (nos = IB…,PL…)
    const want = wtS_(p.nos).toUpperCase().split(/[ ,;]+/).filter(Boolean).map(wtBare_), H = wtHits_(wtBook_());
    return { ok: true, op: 'hit', hits: H.filter(function (h) { return want.indexOf(wtBare_(h.no)) >= 0; }).slice(0, 30).map(function (h) {
      const I = h.info || {};
      return { key: h.key, type: h.type, no: h.no, status: h.status, found: h.found, done: h.done, last: h.last, tries: h.tries, note: h.note,
        want: I.want || [], pri: I.pri, ag: I.ag, files: (h.files || []).map(function (f) { return [f.sec, f.type, f.name].join(' · '); }),
        agent: (I.agentFiles || []).map(function (a) { return a && typeof a === 'object' ? [a.tab, a.type, a.name, a.done ? 'xong' : 'chờ'].join(' · ') : String(a); }) };
    }) };
  }
  return { ok: false, error: 'op = get | put | to | ntfix | filefix | tbfix | agfix | hit | linkchk | linkfix | disk | split | qtime | fac | qioff' };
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

/* botHealth {op:'filefix', from, run, max} (13/12/2026) — khôi phục file ĐÃ LƯU Drive mà chưa ghi vào danh sách file của gói
   (lỗi trước 13/12: botFile không lấy được khoá ⇒ bỏ ghi). Gói Đã tải có ghi chú "n file" mà danh sách < n ⇒ đọc thư mục gói
   (cùng tên botFile đặt: "<Số> - <Chủ đầu tư>" trong thư mục Kết quả / TBMT / KH / Biên bản mở thầu) ⇒ thêm file còn thiếu. Không run ⇒ chỉ đếm. */
function wthFileFix_(p) {
  const run = wtS_(p.run) === '1', max = Math.min(400, Math.max(1, +p.max || 150));
  const from = wtS_(p.from) || '2026-09-01', ss = wtBook_(), H = wtHits_(ss), pick = [];
  H.forEach(function (h) {
    if (h.status !== WT.ST.DONE || !h.no || String(h.found || '').slice(0, 10) < from) return;
    const n = parseInt((String(h.note || '').match(/^(\d+) file/) || [])[1] || '0', 10);
    if (n > (h.files || []).length && !(h.info || {}).filefix) pick.push(h);
  });
  pick.sort(function (a, b) { return String(b.found || '').localeCompare(String(a.found || '')); });
  const out = { ok: true, op: 'filefix', from: from, found: pick.length, run: run, fixed: 0, added: 0, noFolder: 0, sample: pick.slice(0, 8).map(function (h) { return h.no + ' (' + (h.files || []).length + '/' + h.note + ')'; }) };
  if (!run || !pick.length) return out;
  const dirs = {}, t0 = Date.now(), sh = wtSheet_(ss, WT.SH_H, WT.HH);
  ['kq', 'tbmt', 'kh', 'mo'].forEach(function (k) { try { dirs[k] = wtdDir_(k); } catch (e) {} });
  pick.slice(0, max).forEach(function (h) {
    if (Date.now() - t0 > 230000) { out.more = true; return; }
    const inv = h.investor && h.investor !== '(đang tra)' ? h.investor : 'Tải ngay';
    const nos = [h.no, wtS_((h.info || {}).planNo)].filter(Boolean);
    const have = {}; (h.files || []).forEach(function (f) { have[f.name] = 1; have[f.id] = 1; });
    const add = [];
    Object.keys(dirs).forEach(function (sec) {
      nos.forEach(function (no) {
        const nm = wtS_((no + (inv ? ' - ' + inv : '')).slice(0, 120)).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120);
        const it = dirs[sec].getFoldersByName(nm);
        while (it.hasNext()) {
          const fs = it.next().getFiles();
          while (fs.hasNext()) {
            const f = fs.next(); if (f.isTrashed() || WTD_OLD_RE.test(f.getName()) || have[f.getId()] || have[f.getName()]) continue;
            have[f.getId()] = 1;
            const gs = f.getMimeType() === MimeType.GOOGLE_SHEETS, kind = (f.getName().replace(/\.[a-z0-9]+$/i, '').split(' - ').slice(1).join(' - ') || '').trim();
            add.push({ name: f.getName(), url: gs ? 'https://docs.google.com/spreadsheets/d/' + f.getId() + '/edit' : f.getUrl(), id: f.getId(), size: f.getSize(), kind: kind, sec: sec, gsheet: gs, fix: 1 });
          }
        }
      });
    });
    const cur = sh.getRange(h.row, 1, 1, 12).getValues()[0];
    if (wtS_(cur[0]) !== h.key) return;
    if (!add.length) {   // không thấy file trên Drive ⇒ đánh dấu đã xét (không xét lại mỗi giờ)
      out.noFolder++;
      const inf = wtJson_(cur[6], {}) || {}; inf.filefix = wtNow_(); sh.getRange(h.row, 7).setValue(JSON.stringify(inf));
      return;
    }
    const files = wtJson_(cur[11], []) || [];
    const seen = {}; files.forEach(function (f) { seen[f.id] = 1; seen[f.name] = 1; });
    const nw = add.filter(function (f) { return !seen[f.id] && !seen[f.name]; });
    if (!nw.length) return;
    sh.getRange(h.row, 12).setValue(JSON.stringify(files.concat(nw)));
    out.fixed++; out.added += nw.length;
  });
  if (out.added) try { wtdDocsBust_(); } catch (e) {}
  return out;
}

/* botHealth {op:'tbfix', from, run, max} (13/12/2026) — gói mời thầu Đã tải mà THIẾU file Thông báo mời thầu (gói đã có kết quả: nút "Tải TBMT"
   mở tab xem tài liệu, bot cũ lấy nhầm vỏ HTML ⇒ bỏ) ⇒ tải lại phần TBMT + HSMT (ưu tiên 3), mỗi gói 1 lần. Không run ⇒ chỉ đếm. */
function wthTbFix_(p) {
  const run = wtS_(p.run) === '1', max = Math.min(2000, Math.max(1, +p.max || 300));
  const from = wtS_(p.from) || '2026-09-01', ss = wtBook_(), H = wtHits_(ss), pick = [];
  let tried = 0;
  H.forEach(function (h) {
    if (h.type !== 'tbmt' || h.status !== WT.ST.DONE || !h.no || String(h.found || '').slice(0, 10) < from) return;
    if ((h.files || []).some(function (f) { return /Thông báo mời thầu/i.test(f.name + ' ' + (f.kind || '')); })) return;
    if ((h.info || {}).tbfix) { tried++; return; }
    pick.push(h);
  });
  pick.sort(function (a, b) { return String(b.found || '').localeCompare(String(a.found || '')); });
  const out = { ok: true, op: 'tbfix', from: from, found: pick.length, tried: tried, run: run, set: 0, sample: pick.slice(0, 8).map(function (h) { return h.no; }) };
  if (!run || !pick.length) return out;
  const lock = LockService.getScriptLock(), held = lock.tryLock(20000), sh = wtSheet_(ss, WT.SH_H, WT.HH), t0 = Date.now();
  out.locked = held;
  try {
    pick.slice(0, max).forEach(function (h) {
      if (Date.now() - t0 > 200000) { out.more = true; return; }
      const cur = sh.getRange(h.row, 1, 1, 11).getValues()[0];
      if (wtS_(cur[0]) !== h.key || wtS_(cur[10]) !== WT.ST.DONE) return;
      const info = Object.assign({}, h.info || {}); info.want = ['tbmt', 'hsmt']; info.pri = 3; info.tbfix = wtNow_(); delete info.ag;   // PDF TBMT bot GitHub tải được (HSMT cần Agent vẫn ghi tên để máy Agent tải)
      sh.getRange(h.row, 7).setValue(JSON.stringify(info));
      sh.getRange(h.row, 11).setValue(WT.ST.WAIT);
      out.set++;
    });
  } finally { if (held) lock.releaseLock(); }
  return out;
}

/* botHealth {op:'agfix', run} (13/12/2026) — file "cần Agent" máy Agent ĐÃ tải mà gửi lên lỗi vì máy chủ bận ⇒ trước đây bị tính 1 lần thử, 4 lần là bỏ hẳn.
   Đặt lại số lần thử của các file có lỗi cuối là "đang bận" để máy Agent tải lại. Không run ⇒ chỉ đếm. */
function wthAgFix_(p) {
  const run = wtS_(p.run) === '1', ss = wtBook_(), H = wtHits_(ss), sh = wtSheet_(ss, WT.SH_H, WT.HH);
  const out = { ok: true, op: 'agfix', run: run, pkgs: 0, files: 0, wasOut: 0, set: 0 }, t0 = Date.now();
  const lock = LockService.getScriptLock(), held = run && lock.tryLock(30000);
  try {
  H.forEach(function (h) {
    if (Date.now() - t0 > 240000) { out.more = true; return; }
    const A = (h.info || {}).agentFiles || [];
    let n = 0, wasOut = 0;
    A.forEach(function (a) { if (a && typeof a === 'object' && !a.done && /đang bận|BUSY/i.test(wtS_(a.lastErr))) { n++; if (!wtaLeft_(a)) wasOut++; } });
    if (!n) return;
    out.pkgs++; out.files += n; out.wasOut += wasOut;
    if (!run) return;
    const cur = sh.getRange(h.row, 1, 1, 7).getValues()[0];
    if (wtS_(cur[0]) !== h.key) return;
    const info = wtJson_(cur[6], {}) || {};
    info.agentFiles = (info.agentFiles || []).map(function (a) {
      if (!(a && typeof a === 'object' && !a.done && /đang bận|BUSY/i.test(wtS_(a.lastErr)))) return a;
      return Object.assign({}, a, { tries: +a.netTries || 0, net: 0, lastErr: 'đặt lại 13/12 (máy chủ bận)' });
    });
    sh.getRange(h.row, 7).setValue(JSON.stringify(info));
    out.set++;
  });
  } finally { if (held) lock.releaseLock(); }
  return out;
}
