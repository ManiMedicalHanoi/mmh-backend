/* MMH_WatchDur.gs v1.3 (15/12/2026: không xin khoá khi không có gì để thêm, bận ⇒ hàng chờ — xem wtduQueue_) · v1.2 (12/12/2026, người dùng yêu cầu) — ĐỌC DẦN THỜI GIAN THỰC HIỆN HỢP ĐỒNG của MỌI gói đã có kết quả mà chưa rõ thời hạn
   (v1.0 11/12/2026: chỉ gói có hàng MANI). Dùng để chia giá trị trúng thầu ra TRUNG BÌNH 1 NĂM (dung lượng thị trường, quy mô chủ đầu tư, doanh số nhà thầu):
   gói 24 tháng ⇒ mỗi năm một nửa; chưa có số thật thì app vẫn tạm tính 12 tháng.
   botMarket {op:'durq', nos:[số TBMT…], cap, run} — gọi từ tools/kqtt/build3.mjs (workflow kqtt-push, mỗi lượt).
   botMarket {op:'durtab'} — ghi tab "Hiệu lực hợp đồng" của file Thị trường thầu · MMH (mỗi số TBMT 1 dòng: thời gian theo hồ sơ + số tháng + nguồn).
   KHÔNG mâu thuẫn với các luồng tự động đang chạy:
   · bot CHỈ ĐỌC trang gói (Thông báo mời thầu + Kết quả lựa chọn nhà thầu), KHÔNG tải file nào (info.want = ['info'] ⇒ bot.mjs bỏ mọi tài liệu);
   · ưu tiên THẤP NHẤT (info.pri = WTDU.PRI, sau mọi mức 0 · 1 · 3) ⇒ bot chỉ lấy khi không còn việc khác;
   · mỗi lần chỉ giữ tối đa `cap` dòng của luồng này đang Chờ tải;
   · số đang chờ / đang tải, số luồng này đã đọc 1 lần (khoá n:<số>), số ĐÃ CÓ thời gian ⇒ bỏ qua; gói đã tải theo luồng khác mà hồ sơ chưa có thời gian
     ⇒ thêm 1 dòng n:<số> để đọc lại trang (không đổi dòng cũ);
   · không ghi người theo dõi ⇒ không sinh thông báo / email.
   v1.2: đếm dòng đang chờ ngay trong lượt đọc sổ (v1.1 hỏi từng ô dưới khoá chung ⇒ vài trăm dòng là quá giờ + bot báo "máy chủ bận");
   trả `st` = kết quả luồng này (đọc được · không thấy thời gian · lỗi · đang chờ) + mẫu nhãn trường của gói không thấy thời gian (để chỉnh bộ đọc). */
const WTDU = { PRI: 5, CAP: 25, MAX: 800, TAG: 'thời hạn hợp đồng', TAB: 'Hiệu lực hợp đồng' };
/* thời gian thực hiện trong thông tin của 1 dòng GÓI TÌM THẤY: ưu tiên trang Kết quả ("Thời gian thực hiện hợp đồng") rồi trang TBMT ("… gói thầu") */
function wtduDur_(I) {
  I = I || {};
  const src = [[I.kqFields || {}, 'Kết quả lựa chọn nhà thầu'], [I.fields || {}, 'Thông báo mời thầu'], [I.moFields || {}, 'Biên bản mở thầu']];
  for (let i = 0; i < src.length; i++) {
    const ks = Object.keys(src[i][0]);
    for (let j = 0; j < ks.length; j++) if (/^Thời gian thực hiện (hợp đồng|gói thầu)/i.test(ks[j]) && wtS_(src[i][0][ks[j]])) return { s: wtS_(src[i][0][ks[j]]).slice(0, 200), from: src[i][1] };
  }
  return wtS_(I.dur) ? { s: wtS_(I.dur), from: 'Hồ sơ đã tải' } : null;
}
function wtduQueue_(p) {
  const raw = Array.isArray(p.nos) ? p.nos : String(p.nos || '').split(/[,\s]+/), seen = {}, nos = [];
  raw.forEach(function (x) { const b = wtBare_(x); if (b && /^IB\d{8,}/i.test(b) && !seen[b]) { seen[b] = 1; nos.push(b); } });
  const cap = Math.max(1, Math.min(WTDU.MAX, +p.cap || WTDU.CAP)), run = wtS_(p.run) === '1';
  const out = { ok: true, op: 'durq', run: run, asked: nos.length, waiting: 0, added: [], have: 0, busy: 0, tried: 0, cap: cap, st: { read: 0, nodur: 0, err: 0, work: 0 }, nodur: [] };
  /* đọc cả sổ 1 lần NGOÀI khoá (v1.0 dò từng số bằng TextFinder ⇒ vài trăm số là quá giờ) */
  const ss = wtBook_(), M = {};
  wtHits_(ss).forEach(function (h) {
    const b = wtBare_(h.no); if (!b) return; const o = M[b] || (M[b] = { dur: 0, busy: 0, tried: 0 });
    if (wtduDur_(h.info)) o.dur = 1;
    if (h.status === WT.ST.WAIT || h.status === WT.ST.WORK) o.busy = 1;
    if (h.key === 'n:' + b || h.src === WTDU.TAG) o.tried = 1;
    if (h.src !== WTDU.TAG) return;
    if (h.status === WT.ST.WAIT) { out.waiting++; return; }
    if (h.status === WT.ST.WORK) { out.st.work++; return; }
    if (h.status === WT.ST.ERR) { out.st.err++; return; }
    if (wtduDur_(h.info)) { out.st.read++; return; }
    out.st.nodur++;
    if (out.nodur.length < 6) { const I = h.info || {}; out.nodur.push({ no: b, st: h.status, kq: Object.keys(I.kqFields || {}).slice(0, 40), tb: Object.keys(I.fields || {}).slice(0, 40), note: wtS_(h.note || I.err || '').slice(0, 120), nm: wtS_(h.name).slice(0, 60) }); }
  });
  /* v1.3 (15/12/2026, rà soát: build3 báo "Xếp đọc thời hạn hợp đồng: không gọi được" 3/6 lượt — bot giữ khoá chung liên tục, 5 lần × 25 giây đều bận,
     kể cả khi hàng chờ đã đầy và không có gì để thêm): dựng danh sách NGOÀI khoá; không có gì để thêm ⇒ không xin khoá;
     xin khoá ≤ 8 giây, bận ⇒ XẾP HÀNG (Script Property WTPQ|dur|q — MMH_WatchPend.gs ▸ wtpApplyLocked_ ghi ở lượt kế có khoá: wtTick / wtmTick / wtbkTick). */
  let pend0 = []; try { pend0 = (JSON.parse(PropertiesService.getScriptProperties().getProperty(wtpKey_('dur', 'q')) || '{}').p || {}).nos || []; } catch (e) {}
  const inPend = {}; pend0.forEach(function (n) { inPend[n] = 1; }); out.waiting += pend0.length;   // số đang trong hàng chờ ghi cũng tính là đang chờ
  let room = cap - out.waiting; const pick = [];
  for (let i = 0; i < nos.length && room > 0; i++) {
    const o = M[nos[i]];
    if (inPend[nos[i]]) { out.busy++; continue; }
    if (o && o.dur) { out.have++; continue; }
    if (o && o.busy) { out.busy++; continue; }
    if (o && o.tried) { out.tried++; continue; }
    pick.push(nos[i]); room--;
  }
  out.added = pick.slice();
  if (!run || !pick.length) return out;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) { out.pending = wtduPend_(pick); return out; }
  try { out.wrote = wtduAddLocked_(pick, ss); } finally { lock.releaseLock(); }
  return out;
}
/** 1 dòng GÓI TÌM THẤY "chỉ đọc trang gói" cho 1 số TBMT */
function wtduRow_(no, now) {
  const r = ['n:' + no, 'tbmt', no, '(đang tra)', '', no, wtInfoWant_({ quick: 1, by: 'Thời hạn hợp đồng', pri: WTDU.PRI }, ['info']), '', now, '', WT.ST.WAIT, '[]', 0, '', '', '', WTDU.TAG];
  while (r.length < WT.HH.length) r.push('');
  return r.slice(0, WT.HH.length);
}
/** ghi thêm dòng — NGƯỜI GỌI ĐANG GIỮ ScriptLock; bỏ số đã có dòng n:<số> (lượt trước / hàng chờ ghi rồi) */
function wtduAddLocked_(nos, ss) {
  ss = ss || wtBook_();
  const sh = wtSheet_(ss, WT.SH_H, WT.HH), last = sh.getLastRow(), have = {}, now = wtNow_();
  if (last > 0) sh.getRange(1, 1, last, 1).getValues().forEach(function (r) { have[wtS_(r[0])] = 1; });
  const add = []; (nos || []).forEach(function (no) { if (!have['n:' + no]) { have['n:' + no] = 1; add.push(wtduRow_(no, now)); } });
  if (!add.length) return 0;
  const at = last + 1, W = WT.HH.length;
  if (sh.getMaxRows() < at + add.length - 1) sh.insertRowsAfter(sh.getMaxRows(), at + add.length - 1 - sh.getMaxRows());
  sh.getRange(at, 1, add.length, W).setValues(add);
  return add.length;
}
/** khoá bận ⇒ gộp vào hàng chờ chung (≤ 450 số / ô Script Property ~9 KB) */
function wtduPend_(nos) {
  const P = PropertiesService.getScriptProperties(), k = wtpKey_('dur', 'q');
  let old = []; try { old = (JSON.parse(P.getProperty(k) || '{}').p || {}).nos || []; } catch (e) {}
  const seen = {}, all = []; old.concat(nos).forEach(function (n) { if (n && !seen[n]) { seen[n] = 1; all.push(n); } });
  P.setProperty(k, JSON.stringify({ me: {}, p: { nos: all.slice(0, 450) }, at: wtNow_() }));
  return all.length;
}
/* tab "Hiệu lực hợp đồng" (file Thị trường thầu · MMH): mọi số TBMT đã đọc được thời gian thực hiện — ghi lại cả tab mỗi lần gọi (không cần khoá chung: file riêng) */
function wtduTab_(p) {
  const H = wtHits_(wtBook_()), M = {}, order = [];
  const fk = function (I, re) { const src = [I.kqFields || {}, I.fields || {}]; for (let i = 0; i < src.length; i++) { const ks = Object.keys(src[i]); for (let j = 0; j < ks.length; j++) if (re.test(ks[j]) && wtS_(src[i][ks[j]])) return wtS_(src[i][ks[j]]).slice(0, 200); } return ''; };
  H.forEach(function (h) {
    const b = wtBare_(h.no); if (!b || !/^IB\d{8,}/i.test(b)) return;
    const I = h.info || {}, d = wtduDur_(I); if (!d) return;
    const mo = wtdMonths_(d.s), fromKq = d.from === 'Kết quả lựa chọn nhà thầu';
    const cur = M[b]; if (cur && (cur.kq || !fromKq)) return;   // đã có bản từ trang Kết quả ⇒ giữ
    if (!cur) order.push(b);
    M[b] = { kq: fromKq, row: [b, wtS_(h.investor) === '(đang tra)' ? fk(I, /^(Chủ đầu tư|Tên chủ đầu tư|Bên mời thầu)$/i) || wtS_(I.investor) : wtS_(h.investor), wtS_(I.prov),
      fk(I, /^Ngày phê duyệt/i).slice(0, 10), d.s, mo === '' ? '' : Math.round(mo * 10) / 10, d.from, wtS_(I.winner).slice(0, 200), wtS_(I.url), wtS_(h.done || h.last).slice(0, 16)] };
  });
  const head = ['Số TBMT', 'Chủ đầu tư', 'Tỉnh, thành', 'Ngày phê duyệt kết quả', 'Thời gian thực hiện (theo hồ sơ)', 'Số tháng', 'Đọc từ', 'Nhà thầu trúng', 'Trang gói trên muasamcong', 'Đọc lúc'];
  const rows = order.map(function (b) { return M[b].row; }).sort(function (a, b) { return a[0] < b[0] ? 1 : -1; });
  if (wtS_(p.dry) === '1') return { ok: true, op: 'durtab', dry: true, n: rows.length, sample: rows.slice(0, 5) };
  const book = wtmkBook_('surg'), sh = wtmkTab_(book, WTDU.TAB), W = head.length;
  try { if (sh.getFilter()) sh.getFilter().remove(); } catch (e) {}
  sh.clearContents();
  if (sh.getMaxColumns() < W) sh.insertColumnsAfter(sh.getMaxColumns(), W - sh.getMaxColumns());
  if (sh.getMaxRows() < rows.length + 1) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 1 - sh.getMaxRows());
  sh.getRange(1, 1, 1, W).setValues([head]).setFontWeight('bold').setBackground(WTMK.C.navy).setFontColor('#FFFFFF').setWrap(true).setVerticalAlignment('middle');
  if (rows.length) {
    sh.getRange(2, 1, rows.length, 5).setNumberFormat('@');
    sh.getRange(2, 1, rows.length, W).setValues(rows);
  }
  sh.setFrozenRows(1);
  try { sh.getRange(1, 1, Math.max(2, rows.length + 1), W).createFilter(); } catch (e) {}
  return { ok: true, op: 'durtab', n: rows.length, tab: WTDU.TAB, url: book.getUrl() + '#gid=' + sh.getSheetId() };
}
