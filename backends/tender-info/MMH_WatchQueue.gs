/* ════════════════════════════════════════════════════════════════════
   MMH_WatchQueue.gs v1.0 (20/12/2026, người dùng duyệt rà soát luồng bot thầu) — CHỈ MỤC HÀNG CHỜ TẢI.
   Đo 13–20/12/2026 (395 gói): bot chỉ dùng 40% thời gian để tải, 60% chờ máy chủ phát việc — mỗi lần botNext đọc lại CẢ sheet
   GÓI TÌM THẤY (17.000 dòng, cột Thông tin là JSON nặng) trong khoá ghi chung; lượt quét 30 phút cũng đọc cả sheet (578–801 giây).
   · wtqiBuild_ : chỉ đọc các cột hẹp (khoá · loại · số · chủ đầu tư · ngày · trạng thái · số lần · lần cuối · ghi chú), cột Thông tin chỉ đọc
     cho dòng Chờ tải / Đang tải / Lỗi còn lượt (gộp ≤ 40 khối liền nhau). Dựng NGOÀI khoá, đệm 150 giây (CacheService chia mảnh).
   · wtBotNext_ : lấy việc từ chỉ mục; trước khi giao ĐỌC LẠI đúng các dòng cùng số gói (chỉ mục có thể cũ) ⇒ không giao trùng.
     Trong khoá chỉ còn vài lệnh đọc / ghi theo dòng. Bot xin theo lô (n ≤ 10).
   · botPeek / wPing / botHello đếm từ chỉ mục. wtHitsLite_ / wtHitsKW_ = đọc sheet KHÔNG có cột Thông tin (quét tin, hàng chờ dựng danh mục).
   · Quay về cách cũ (đọc cả sheet): Script Property WT_QI_OFF = 1.
   Ô chỉ mục: [dòng, khoá, loại, số, ngày, trạng thái 0 Chờ · 1 Đang tải · 2 Lỗi, số lần, lần cuối, ưu tiên, ag, giữ cho máy Agent từ lúc, làn info, lỗi "không tìm thấy số"].
   ════════════════════════════════════════════════════════════════════ */
const WTQI = { KEY: 'wt_qi1', FLAG: 'wt_qi_b', TTL: 150, BLOCKS: 40, READS: 60 };

function wtqiAge_(s, now) { return s ? (now - new Date(String(s).replace(' ', 'T') + '+07:00').getTime()) / 6e4 : 1e9; }

/** mọi dòng GÓI TÌM THẤY, KHÔNG đọc cột Thông tin (info = {}) — cho nơi chỉ cần số gói, tên, file, trạng thái */
function wtHitsLite_(ss) {
  const sh = wtSheet_(ss, WT.SH_H, WT.HH), n = sh.getLastRow() - 1, out = [];
  if (n < 1) return out;
  const A = sh.getRange(2, 1, n, 6).getValues(), B = sh.getRange(2, 8, n, WT.HH.length - 7).getValues();
  for (let i = 0; i < n; i++) { if (wtS_(A[i][0])) out.push(wtHitOf_(A[i].concat([''], B[i]), i + 2)); }
  return out;
}
/** chỉ khoá + người theo dõi (lượt quét tin) */
function wtHitsKW_(ss) {
  const sh = wtSheet_(ss, WT.SH_H, WT.HH), n = sh.getLastRow() - 1, out = [];
  if (n < 1) return out;
  const A = sh.getRange(2, 1, n, 1).getValues(), W = sh.getRange(2, 10, n, 1).getValues();
  for (let i = 0; i < n; i++) {
    const k = wtS_(A[i][0]); if (!k) continue;
    out.push({ row: i + 2, key: k, watchers: wtS_(W[i][0]).split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(String) });
  }
  return out;
}

/** như wtHitsLite_ nhưng `info` đọc KHI CẦN: dòng Chờ tải / Đang tải nạp sẵn theo khối, dòng khác đọc 1 ô lúc dùng (ghi nhớ; gán h.info = … để cập nhật).
    ⚠ Đo trên máy chủ thật 20/12/2026: 1 lệnh đọc cả sheet (wtHits_) ~23 giây lúc vắng, còn hàm này (2 lệnh + tới 40 khối) mất 128 giây khi các trigger khác
    cùng đọc bảng tính ⇒ KHÔNG nhanh hơn. Hiện không nơi nào dùng; giữ lại cho trường hợp chỉ cần info của vài dòng. */
function wtHitsLazy_(ss, pred) {   // pred(h) = dòng cần nạp sẵn cột Thông tin (mặc định: Chờ tải / Đang tải)
  const sh = wtSheet_(ss, WT.SH_H, WT.HH), H = wtHitsLite_(ss), pre = [], G = {};
  pred = pred || function (h) { return h.status === WT.ST.WAIT || h.status === WT.ST.WORK; };
  H.forEach(function (h) { if (pred(h)) pre.push(h.row); });
  let gap = 30, blocks;
  do {
    blocks = [];
    pre.forEach(function (r) { const b = blocks[blocks.length - 1]; if (b && r - b[1] <= gap) b[1] = r; else blocks.push([r, r]); });
    gap *= 2;
  } while (blocks.length > WTQI.BLOCKS);
  blocks.forEach(function (b) { const V = sh.getRange(b[0], 7, b[1] - b[0] + 1, 1).getValues(); for (let k = 0; k < V.length; k++) G[b[0] + k] = V[k][0]; });
  H.forEach(function (h) {
    let v, has = false; const row = h.row;
    if (row in G) { v = wtJson_(wtS_(G[row]), {}) || {}; has = true; }
    Object.defineProperty(h, 'info', { enumerable: true, configurable: true,
      get: function () { if (!has) { v = wtJson_(wtS_(sh.getRange(row, 7).getValue()), {}) || {}; has = true; } return v; },
      set: function (x) { v = x; has = true; } });
  });
  return H;
}

function wtqiBuild_(ss) {
  const t0 = Date.now(), sh = wtSheet_(ss, WT.SH_H, WT.HH), n = sh.getLastRow() - 1, I = { at: t0, rows: Math.max(0, n), e: [] };
  if (n < 1) return I;
  const A = sh.getRange(2, 1, n, 4).getValues(), D = sh.getRange(2, 8, n, 1).getValues(), K = sh.getRange(2, 11, n, 1).getValues(), M = sh.getRange(2, 13, n, 3).getValues();
  const ST = {}; ST[WT.ST.WAIT] = 0; ST[WT.ST.WORK] = 1; ST[WT.ST.ERR] = 2;
  const cand = [], nf = {};
  for (let i = 0; i < n; i++) {
    const st = ST[wtS_(K[i][0])];
    if (st === undefined || !wtS_(A[i][0]) || !wtS_(A[i][2])) continue;
    nf[i] = /Không tìm thấy số/.test(wtS_(M[i][2])) ? 1 : 0;
    if (st === 2 && (parseInt(M[i][0], 10) || 0) >= (nf[i] ? 2 : WT.MAX_TRY)) continue;   // Lỗi đã hết lượt thử
    cand.push(i);
  }
  // cột Thông tin (JSON) chỉ đọc cho dòng ứng viên — gộp thành ≤ WTQI.BLOCKS khối liền nhau
  const G = {}; let gap = 30, blocks;
  do {
    blocks = [];
    cand.forEach(function (i) { const b = blocks[blocks.length - 1]; if (b && i - b[1] <= gap) b[1] = i; else blocks.push([i, i]); });
    gap *= 2;
  } while (blocks.length > WTQI.BLOCKS);
  blocks.forEach(function (b) { const V = sh.getRange(b[0] + 2, 7, b[1] - b[0] + 1, 1).getValues(); for (let k = 0; k < V.length; k++) G[b[0] + k] = V[k][0]; });
  cand.forEach(function (i) {
    const info = wtJson_(wtS_(G[i]), {}) || {}, w = info.want || [], rq = info.agentReq;
    const pri = typeof info.pri === 'number' ? info.pri : ((/mắt/i.test(String(A[i][3] || '').normalize('NFC')) || info.bulk) ? 0 : 1);
    I.e.push([i + 2, wtS_(A[i][0]), wtS_(A[i][1]), wtS_(A[i][2]), wtDay_(D[i][0]), ST[wtS_(K[i][0])], parseInt(M[i][0], 10) || 0, wtTs_(M[i][1]), pri,
      info.ag ? 1 : 0, rq && !rq.done ? wtS_(rq.at) : '', w.length === 1 && w[0] === 'info' ? 1 : 0, nf[i]]);
  });
  I.blocks = blocks.length; I.ms = Date.now() - t0;
  return I;
}
function wtqiCached_() {
  const s = wtBigGet_(CacheService.getScriptCache(), WTQI.KEY), I = s ? wtJson_(s, null) : null;
  return I && I.e && Date.now() - I.at < WTQI.TTL * 1000 ? I : null;
}
function wtqiSave_(I) {
  const c = CacheService.getScriptCache(), s = JSON.stringify(I), n = Math.ceil(s.length / 90000), o = {};
  for (let i = 0; i < n; i++) o[WTQI.KEY + '_' + i] = s.slice(i * 90000, (i + 1) * 90000);
  o[WTQI.KEY] = String(n);
  try { c.putAll(o, 600); } catch (e) { try { c.remove(WTQI.KEY); } catch (x) {} }   // ghi hỏng ⇒ bỏ bản cũ (lượt sau dựng lại)
}
/** dòng đủ điều kiện — cùng luật wtBotEligible_ */
function wtqiElig_(e, cloud, now) {
  if (cloud && e[9]) return false;
  if (e[5] === 0) return !(e[10] && wtqiAge_(e[10], now) < WTA.HOLD_MIN);
  if (e[5] === 1) return wtqiAge_(e[7], now) > WT.LEASE_MIN;
  return e[6] < (e[12] ? 2 : WT.MAX_TRY) && wtqiAge_(e[7], now) > 60;
}
/** dòng bot lấy được ngay: đủ điều kiện, đúng làn, số gói không có dòng "Đang tải" còn hạn giữ chỗ — cùng luật wtBotTakeable_ + wtBotLane_ */
function wtqiPick_(I, cloud, lane, now) {
  const info = wtS_(lane) === 'info', ok = function (e) { return wtqiElig_(e, cloud, now) && (!info || e[11]); }, taken = {};
  I.e.forEach(function (e) { if (e[5] === 1 && !ok(e)) taken[wtBare_(e[3])] = 1; });
  return I.e.filter(function (e) { return ok(e) && !taken[wtBare_(e[3])]; });
}
/** chỉ mục để ĐẾM (botPeek, wPing, botHello): bản đệm, không có / báo hết việc mà đã cũ ⇒ dựng lại */
function wtqiFor_(ss, cloud, lane) {
  let I = wtqiCached_();
  if (I && !wtqiPick_(I, cloud, lane, Date.now()).length && Date.now() - I.at > 40000) I = null;
  if (!I) { I = wtqiBuild_(ss || wtBook_()); if (!wtqiCached_()) wtqiSave_(I); }
  return I;
}
function wtqiPeek_(cloud, lane) {
  if (PropertiesService.getScriptProperties().getProperty('WT_QI_OFF') === '1') return wtBotLane_(wtBotTakeable_(wtHits_(wtBook_()), cloud), lane).length;
  return wtqiPick_(wtqiFor_(null, cloud, lane), cloud, lane, Date.now()).length;
}
/** wPing: số gói Chờ tải (bot GitHub) · Đang tải · chờ máy có Agent */
function wtqiCounts_() {
  const q = { wait: 0, work: 0, agWait: 0 };
  wtqiFor_(null, true, '').e.forEach(function (e) { if (e[5] === 0) { if (e[9]) q.agWait++; else q.wait++; } else if (e[5] === 1) q.work++; });
  return q;
}

/** Lấy tối đa n việc (n ≤ 10) từ chỉ mục — thay bản đọc cả sheet (wtBotNextFull_ trong MMH_Watch.gs) */
function wtBotNextQi_(p) {
  wtBotSeen_(p.bot);
  const t0 = Date.now(), n = Math.min(10, Math.max(1, parseInt(p.n, 10) || 3)), ss = wtBook_(), cloud = !p._ext, lane = wtS_(p.lane), C = CacheService.getScriptCache();
  let I = wtqiCached_(), built = 0;
  if (I && !wtqiPick_(I, cloud, lane, t0).length && t0 - I.at > 40000) I = null;   // chỉ mục báo hết việc mà đã cũ ⇒ dựng lại (gói mới vào hàng chờ)
  if (!I) {
    if (C.get(WTQI.FLAG)) return { ok: true, jobs: [], busy: true, why: 'đang dựng chỉ mục' };
    C.put(WTQI.FLAG, '1', 120);
    try { I = wtqiBuild_(ss); built = 1; } finally { C.remove(WTQI.FLAG); }
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { if (built && !wtqiCached_()) wtqiSave_(I); return { ok: true, jobs: [], busy: true }; }
  try {
    const J = wtqiCached_(); if (J && J.at >= I.at) I = J;   // bản mới nhất (luồng khác vừa giao việc)
    const now = Date.now(), nowS = wtNow_(), sh = wtSheet_(ss, WT.SH_H, WT.HH), jobs = [], used = {}, dead = {};
    const E = wtqiPick_(I, cloud, lane, now).sort(function (a, b) { return a[8] - b[8] || String(b[4]).localeCompare(String(a[4])); });
    const stN = function (s) { return s === WT.ST.WAIT ? 0 : s === WT.ST.WORK ? 1 : s === WT.ST.ERR ? 2 : -1; };
    let reads = 0, cut = false;
    for (let i = 0; i < E.length && jobs.length < n; i++) {
      const b = wtBare_(E[i][3]);
      if (used[b]) continue;
      used[b] = 1;
      if (reads >= WTQI.READS) { cut = true; break; }   // chỉ mục lệch nhiều so với sheet ⇒ dừng, lượt sau dựng lại
      // đọc lại ĐÚNG các dòng cùng số gói (TBMT + Kết quả): chỉ mục có thể cũ tới 150 giây
      const grp = I.e.filter(function (x) { return wtBare_(x[3]) === b; }), sib = [];
      let hold = false;
      grp.forEach(function (x) {
        const h = wtHitOf_(sh.getRange(x[0], 1, 1, WT.HH.length).getValues()[0], x[0]); reads++;
        const s = h.key === x[1] ? stN(h.status) : -1;
        if (s < 0) { dead[x[0]] = 1; return; }   // dòng đã xong / đổi ⇒ bỏ khỏi chỉ mục
        x[5] = s; x[6] = h.tries; x[7] = h.last;
        if (wtBotLane_(wtBotEligible_([h], cloud), lane).length) sib.push({ x: x, h: h });
        else if (s === 1) hold = true;                          // đang có luồng khác tải số này
      });
      if (hold || !sib.length) continue;
      const prim = (sib.filter(function (o) { return o.x === E[i]; })[0] || sib[0]).h;
      const ws = sib.map(function (o) { return (o.h.info || {}).want || []; }), want = ws.some(function (w) { return !w.length; }) ? [] : [].concat.apply([], ws).filter(function (v, k, a) { return a.indexOf(v) === k; });
      sib.forEach(function (o) {
        sh.getRange(o.h.row, 11).setValue(WT.ST.WORK);
        sh.getRange(o.h.row, 13, 1, 2).setValues([[o.h.tries + 1, nowS]]);
        o.x[5] = 1; o.x[6] = o.h.tries + 1; o.x[7] = nowS;
      });
      // 13/12/2026 (người dùng: "chỉ cần SỐ quyết định phê duyệt, không cần file"): không giao tải file QĐ / báo cáo đánh giá (qd)
      let want2 = (want.length ? want : WT_WANT_ALL).filter(function (v) { return v !== 'qd'; });
      if (!want2.length) want2 = ['info0'];
      const info = Object.assign({}, prim.info); info.want = want2;
      jobs.push({ key: prim.key, type: prim.type, no: prim.no, investor: prim.investor, name: prim.name, info: info, date: prim.date, sib: sib.map(function (o) { return o.h.key; }) });
    }
    if (jobs.length) SpreadsheetApp.flush();   // ghi "Đang tải" xuống Sheet TRƯỚC khi nhả khoá
    I.e = I.e.filter(function (x) { return !dead[x[0]]; });
    if (cut) { try { C.remove(WTQI.KEY); } catch (e) {} } else wtqiSave_(I);
    const out = { ok: true, jobs: jobs, ms: Date.now() - t0, qi: Math.round((now - I.at) / 1000), built: built, left: Math.max(0, E.length - jobs.length) };
    if (!jobs.length && cut) out.busy = true;
    return out;
  } finally { lock.releaseLock(); }
}

/** bot trả lại gói đã nhận mà chưa kịp làm (hết giờ lượt chạy) ⇒ về "Chờ tải", không tính 1 lần thử. p.hit = các khoá, cách dấu phẩy */
function wtBotRelease_(p) {
  const ss = wtBook_(), sh = wtSheet_(ss, WT.SH_H, WT.HH), lock = LockService.getScriptLock(), held = lock.tryLock(20000);
  let n = 0;
  try {
    wtS_(p.hit).split(',').map(function (k) { return k.trim(); }).filter(String).slice(0, 40).forEach(function (k) {
      const h = wtHitOne_(ss, k);
      if (!h || h.status !== WT.ST.WORK) return;
      sh.getRange(h.row, 11).setValue(WT.ST.WAIT);
      sh.getRange(h.row, 13).setValue(Math.max(0, h.tries - 1));
      n++;
    });
    if (n) { try { CacheService.getScriptCache().remove(WTQI.KEY); } catch (e) {} }
  } finally { if (held) lock.releaseLock(); }
  return { ok: true, released: n };
}

/** botHealth op=qtime (chỉ đọc): đo thời gian dựng chỉ mục so với đọc nhẹ / đọc cả sheet */
function wtqiTime_(p) {
  const ss = wtBook_(), out = { ok: true, v: '1.0' };
  let t = Date.now(); const I = wtqiBuild_(ss);
  out.index = { ms: Date.now() - t, rows: I.rows, entries: I.e.length, blocks: I.blocks, chars: JSON.stringify(I).length };
  const now = Date.now();
  out.pick = { cloud: wtqiPick_(I, true, '', now).length, info: wtqiPick_(I, true, 'info', now).length, ext: wtqiPick_(I, false, '', now).length };
  out.st = { wait: 0, work: 0, err: 0 }; I.e.forEach(function (e) { out.st[['wait', 'work', 'err'][e[5]]]++; });
  out.workOld = I.e.filter(function (e) { return e[5] === 1 && wtqiAge_(e[7], now) > WT.LEASE_MIN; }).length;
  if (wtTrue_(p.lite)) { t = Date.now(); out.lite = { n: wtHitsLite_(ss).length, ms: Date.now() - t }; }
  if (wtTrue_(p.full)) { t = Date.now(); const H = wtHits_(ss); out.full = { n: H.length, ms: Date.now() - t };
    out.same = { cloud: wtBotLane_(wtBotTakeable_(H, true), '').length, info: wtBotLane_(wtBotTakeable_(H, true), 'info').length, ext: wtBotLane_(wtBotTakeable_(H, false), '').length }; }
  out.cached = !!wtqiCached_();
  return out;
}
