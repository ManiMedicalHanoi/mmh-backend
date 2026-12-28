/* ════════════════════════════════════════════════════════════════════
   MMH_WatchAuto.gs v1.0 (03/12/2026, người dùng yêu cầu) — TỰ THEO DÕI BỆNH VIỆN CÓ HỢP ĐỒNG SẮP HẾT HIỆU LỰC (≤ 3 tháng)
   "Nếu có gói thầu nào sắp hết hiệu lực từ 3 tháng trở xuống là auto theo dõi bệnh viện này. Theo dõi = ưu tiên tải và gửi email
    các thông tin thầu ở bệnh viện này liên quan vật tư của MMH, nha khoa hoặc nhãn khoa tùy."

   Danh sách do bộ dựng kho thị trường tính (tools/market/build.mjs — hiệu lực hợp đồng theo số thật của trang gói / file NPP / Data xử lý):
     bệnh viện × nhóm sản phẩm có hợp đồng hết hạn trong 3 tháng tới, hoặc đã hết ≤ 6 tháng mà chưa có kết quả gói mới
     (gồm cả bệnh viện đang mời thầu / NPP đang dự / có kế hoạch LCNT mới — theo dõi tới khi có kết quả).
   botMarket {op:'autowatch', items:[{id, inv, names[], prov, pic, line: surg|dent, grp, end, st}], dry}
     ① tên chủ đầu tư ⇒ sheet ẩn "THEO DÕI · ĐỊA BÀN MMH" nguồn 'hd-het-han' (thay toàn bộ) ⇒ tự tải hằng ngày ưu tiên 0 (wtbAuto_);
        bệnh viện MỚI vào danh sách ⇒ đặt tải tồn đọng ngay: Kết quả 6 tháng + TBMT ≤ 45 ngày (bot cloud, ưu tiên 0).
     ② sheet "THEO DÕI · DANH SÁCH": dòng ID "WA…" cho PIC phụ trách (Tự tải hồ sơ = Không — đã tải qua ①, Báo email = Có)
        ⇒ tin thầu có sản phẩm MMH đọc được trong hồ sơ vào chuông + email sáng "Cập nhật thầu" (wtaFeed_, phạm vi 'addon').
        Bệnh viện ra khỏi danh sách (đã có kết quả / hợp đồng mới) ⇒ dòng WA… chuyển Đang theo dõi = Không.
        Người dùng bấm Bỏ theo dõi ⇒ ghi "Người dùng bỏ" ở cột Từ khoá — lượt sau KHÔNG bật lại. Dòng tự bấm (W…) không đụng.
     ③ sheet ẩn "THEO DÕI · TỰ ĐỘNG" = danh sách hiện tại ⇒ wAuto (phiên email) cho Tender Map hiện "Tự theo dõi".
   ════════════════════════════════════════════════════════════════════ */
const WTAU = {
  SH: 'THEO DÕI · TỰ ĐỘNG',
  HEAD: ['Khoá CĐT', 'Chủ đầu tư', 'Tỉnh', 'PIC', 'Nhóm', 'Nhóm sản phẩm', 'Hết hạn', 'Nhóm khách hàng', 'Mã bệnh viện', 'Lần đầu', 'Cập nhật'],
  SRC: 'hd-het-han',
  KQ_MONTHS: 6, TBMT_DAYS: 45,
  STOP: 'Người dùng bỏ'
};
function wtauNow_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function wtauDay_(v) { return v instanceof Date && !isNaN(v) ? Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : wtS_(v).slice(0, 10); }
function wtauKey_(inv) { return wtNorm_(_normalizeInvestor(wtS_(inv))); }
function wtauSheet_(ss) {
  const sh = wtSheet_(ss, WTAU.SH, WTAU.HEAD);
  try { if (!sh.isSheetHidden()) sh.hideSheet(); } catch (e) {}
  return sh;
}

function wtauRun_(p) {
  const items = (typeof p.items === 'string' ? wtJson_(p.items, []) : (p.items || [])).filter(function (x) { return x && wtS_(x.inv); });
  const dry = wtTrue_(p.dry);
  // gom theo chủ đầu tư (1 bệnh viện có thể nhiều nhóm SP, nhiều PIC — vd. nha khoa + nhãn khoa)
  const BY = {};
  items.forEach(function (x) {
    const k = wtauKey_(x.inv); if (!k) return;
    const o = BY[k] = BY[k] || { key: k, inv: _normalizeInvestor(wtS_(x.inv)), names: {}, prov: wtS_(x.prov), pics: {}, lines: {}, grps: {}, end: '', st: {}, id: wtS_(x.id) };
    [x.inv].concat(x.names || []).forEach(function (n) { n = wtS_(n).normalize('NFC').replace(/\s+/g, ' ').trim(); if (n) o.names[n] = 1; });
    wtrToOf_(wtS_(x.pic), wtS_(x.prov), wtS_(x.inv), '').forEach(function (q) { o.pics[q] = 1; });
    if (wtS_(x.line)) o.lines[wtS_(x.line)] = 1;
    if (wtS_(x.grp)) o.grps[wtS_(x.grp)] = 1;
    if (wtS_(x.st)) o.st[wtS_(x.st)] = 1;
    const e = wtS_(x.end); if (e && (!o.end || e < o.end)) o.end = e;
  });
  const L = Object.keys(BY).map(function (k) { return BY[k]; });
  const ss = wtBook_(), shA = wtauSheet_(ss), old = {};
  wtRows_(shA, WTAU.HEAD.length).forEach(function (r) { if (wtS_(r[0])) old[wtS_(r[0])] = { first: wtauDay_(r[9]) }; });
  const fresh = L.filter(function (o) { return !old[o.key]; });
  const out = { ok: true, n: L.length, added: fresh.length, removed: Object.keys(old).filter(function (k) { return !BY[k]; }).length, dry: dry,
    sample: L.slice(0, 15).map(function (o) { return [o.inv, o.prov, Object.keys(o.pics).join(', '), Object.keys(o.grps).join(', '), o.end].join(' · '); }) };
  if (dry) return out;

  // ① địa bàn MMH (tự tải hằng ngày ưu tiên 0)
  const names = []; L.forEach(function (o) { Object.keys(o.names).forEach(function (n) { names.push(n); }); });
  try { out.targets = wttSave_(names.length ? { src: WTAU.SRC, names: names, note: 'Hợp đồng hết hạn ≤ 3 tháng (tự động, kho thị trường thầu)' } : { src: WTAU.SRC, clear: 1, names: [] }); }
  catch (e) { out.targetsErr = String(e.message || e).slice(0, 200); }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) { out.ok = false; out.code = 'BUSY'; out.error = 'Máy chủ đang bận — lượt sau ghi tiếp.'; return out; }
  try {
    // ③ danh sách hiện tại
    const now = wtNow_(), today = wtauNow_();
    const rows = L.map(function (o) {
      return [o.key, o.inv, o.prov, Object.keys(o.pics).join(', '), Object.keys(o.lines).join(', '), Object.keys(o.grps).join(', '), o.end,
        Object.keys(o.st).join(', '), o.id, (old[o.key] && old[o.key].first) || today, now];
    });
    const last = shA.getLastRow();
    if (last > 1) shA.getRange(2, 1, last - 1, WTAU.HEAD.length).clearContent();
    if (rows.length) shA.getRange(2, 1, rows.length, WTAU.HEAD.length).setValues(rows);

    // ② dòng theo dõi WA… cho PIC
    const people = {}; try { wtrPeople_().forEach(function (x) { if (x.mail) people[x.pic.toLowerCase()] = x; }); } catch (e) { out.peopleErr = String(e.message || e).slice(0, 160); }
    const shW = wtSheet_(ss, WT.SH_W, WT.HW), W = wtWatches_(ss), want = {};
    L.forEach(function (o) { Object.keys(o.pics).forEach(function (pic) { const m = people[pic.toLowerCase()]; if (m) want[m.mail + '|' + o.key] = { o: o, pic: m.pic || pic, mail: m.mail }; }); });
    let add = 0, on = 0, off = 0;
    const have = {};
    W.forEach(function (w) {
      const k = w.mail + '|' + w.invKey;
      if (want[k]) have[k] = 1;
      if (!/^WA/.test(w.id)) return;   // dòng người dùng tự bấm: không đụng
      const stop = w.keywords.some(function (x) { return x.indexOf(WTAU.STOP) === 0; });
      if (want[k] && !w.active && !stop) { shW.getRange(w.row, 10).setValue('Có'); shW.getRange(w.row, 12).setValue(now); on++; }
      else if (!want[k] && w.active) { shW.getRange(w.row, 10).setValue('Không'); shW.getRange(w.row, 12).setValue(now); off++; }
    });
    const app = [];
    Object.keys(want).forEach(function (k) {
      if (have[k]) return;
      const x = want[k], o = x.o;
      const kw = 'Tự động: hợp đồng hết hạn ' + (o.end ? o.end.split('-').reverse().join('/') : '') + ' · ' + Object.keys(o.grps).slice(0, 4).join(', ');
      app.push(['WA' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), x.mail, x.pic, o.inv, o.key, Object.keys(WT.TYPES).join(','), kw.slice(0, 300), 'Không', 'Có', 'Có', now, now, now]);
    });
    if (app.length) { shW.getRange(shW.getLastRow() + 1, 1, app.length, WT.HW.length).setValues(app); add = app.length; }
    out.watch = { add: add, on: on, off: off };

    // ① tải tồn đọng cho bệnh viện MỚI vào danh sách
    if (fresh.length) {
      try {
        const keys = {}; fresh.forEach(function (o) { Object.keys(o.names).forEach(function (n) { const k = wtNorm_(n); if (k) keys[k] = 1; }); keys[o.key] = 1; });
        const tz = 'Asia/Ho_Chi_Minh', from = Utilities.formatDate(new Date(Date.now() - WTAU.KQ_MONTHS * 30.44 * 864e5), tz, 'yyyy-MM-dd');
        const fromT = Utilities.formatDate(new Date(Date.now() - WTAU.TBMT_DAYS * 864e5), tz, 'yyyy-MM-dd');
        const data = wtLoad_(ss), T = wttTargets_(true), mine = function (r) { return keys[wtNorm_(r.inv)] || keys[wtauKey_(r.inv)]; };
        const Q = { kqdt: wttPick_(data, 'kqdt', from, today, T).filter(mine), tbmt: wttPick_(data, 'tbmt', fromT, today, T).filter(mine) };
        out.backlog = { kqdt: Q.kqdt.length, tbmt: Q.tbmt.length };
        if (Q.kqdt.length || Q.tbmt.length) out.backlog.res = wttQueue_(ss, Q);
      } catch (e) { out.backlogErr = String(e.message || e).slice(0, 200); }
    }
  } finally { lock.releaseLock(); }
  try { CacheService.getScriptCache().remove('wtau_l'); } catch (e) {}
  return out;
}

/** wAuto (phiên email) — bệnh viện đang được hệ thống tự theo dõi (Tender Map: nhãn "Tự theo dõi"). Đệm 10 phút. */
function wtauList_(me) {
  const c = CacheService.getScriptCache(), hit = c.get('wtau_l');
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  const sh = wtauSheet_(wtBook_());
  const rows = wtRows_(sh, WTAU.HEAD.length).filter(function (r) { return wtS_(r[0]); })
    .map(function (r) { return [wtS_(r[1]), wtS_(r[2]), wtS_(r[3]), wtS_(r[4]), wtS_(r[5]), wtauDay_(r[6]), wtS_(r[7]), wtauDay_(r[9])]; });
  const out = { ok: true, cols: ['inv', 'prov', 'pic', 'line', 'grp', 'end', 'st', 'first'], rows: rows, rule: 'Hợp đồng hết hạn trong 3 tháng tới (hoặc đã hết ≤ 6 tháng, chưa có kết quả gói mới)' };
  try { const s = JSON.stringify(out); if (s.length < 95000) c.put('wtau_l', s, 600); } catch (e) {}
  return out;
}
