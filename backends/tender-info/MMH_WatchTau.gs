/* ════════════════════════════════════════════════════════════════════
   MMH_WatchTau.gs v1.0 (05/12/2026, người dùng: "trạng thái tất cả các gói thầu (cùng số TBMT) phải luôn thay đổi theo thông tin đã tải về thực tế,
   không chỉ gói mà NPP của MMH đang dự") — TIẾN ĐỘ THỰC TẾ của gói thầu theo số TBMT, cho Theo dõi thầu (crm-surgical) / cơ hội thầu (crm-dental) tự cập nhật.
   Nguồn = hồ sơ bot đã tải (sheet GÓI TÌM THẤY: trang gói, biên bản mở thầu + Excel "Nhà thầu tham dự", kết quả) + dữ liệu Báo Đấu Thầu (tab TBMT / KQ)
     + file tổng "Danh sách nhà thầu" (trúng / không trúng + lý do từng phần).
   Bước của gói: tb (đã có TBMT, chưa đóng thầu) · closed (đã đóng thầu, chưa có biên bản) · mo (đã có danh sách nhà thầu tham dự) · kq (đã có kết quả) · none (chưa có gì).
   Phần còn thiếu ⇒ tự đặt tải (wtrPkgQueue_: gói chưa có ⇒ thêm dòng tìm theo số; đã đóng thầu chưa có biên bản ⇒ tải phần mở thầu; có KQ chưa có danh sách nhà thầu ⇒ tải nt / hh),
     1 lần / 6 giờ / gói (khoá đệm của wtrPkgQueue_).
   Gọi: Training Hub (RH_FuKick, mỗi giờ) ⇒ crm `tauRun op=nos` (số TBMT đang theo dõi) ⇒ botTau {key = 8 ký tự cuối Script ID tender-info, nos} ⇒ crm `tauRun` (POST, ext = kết quả).
   v1.1 (05/12/2026, chạy thử thật 24 gói): hạng giá NPP tính trên TOÀN BỘ danh sách nhà thầu (≤ 600 dòng — gói 180 nhà thầu trước chỉ xét 40 dòng đầu ⇒ báo nhầm "không tham dự");
     chỉ đọc dữ liệu Báo Đấu Thầu khi có số chưa từng tải; mỗi lượt mở ≤ 12 file "Nhà thầu tham dự" (đệm 6 giờ).
   Đệm kết quả 30 phút theo danh sách số: Training Hub gọi quá giờ (lần đầu) ⇒ máy chủ vẫn tính xong, lượt gọi lại 4 phút sau lấy bản đã lưu.
   v1.2 (05/12/2026, xem trước thật): bảng nhà thầu nhiều phần không đọc được cột phần ⇒ không xếp hạng (trước ra "hạng 23/600"), giá NPP gộp theo nhà thầu.
   Chẩn đoán (khoá bot): botTau op=nf = gói tải lỗi "Không tìm thấy số …" (theo hình thức LCNT, số mẫu) · op=stat&nos=IB…,IB… = xem tình trạng (không đặt tải: q=0).
   ════════════════════════════════════════════════════════════════════ */
const WTSTA = { VER: '1.3', MAX: 150, BID_OPEN: 12, BID_MAX: 600, CK: 'wtau3:', TTL: 1800, CK_BID: 'wtau_b2:' };

function wtauKeyOk_(k) { let id = ''; try { id = ScriptApp.getScriptId(); } catch (e) {} return !!id && !!wtS_(k) && wtS_(k) === id.slice(-8); }

function wtauAction_(p) {
  const op = wtS_(p.op) || 'stat';
  if (op === 'nf') return wtauNotFound_(p);
  return wtauStat_(p);
}

/** gói tải lỗi vì ô tìm kiếm muasamcong không trả kết quả ⇒ theo hình thức LCNT + loại tin, kèm số mẫu (để dò cách tìm) */
function wtauNotFound_(p) {
  const H = wtHits_(wtBook_()), re = /Không tìm thấy số|Tìm lại/, out = { ok: true, n: 0, byForm: {}, byType: {}, sample: {} }, lim = +p.n || 8;
  H.forEach(function (h) {
    if (h.status !== WT.ST.ERR || !re.test(h.note)) return;
    const f = wtS_((h.info || {}).form) || '(không rõ)', k = f + ' · ' + h.type;
    out.n++; out.byForm[f] = (out.byForm[f] || 0) + 1; out.byType[h.type] = (out.byType[h.type] || 0) + 1;
    const s = out.sample[k] = out.sample[k] || [];
    if (s.length < lim) s.push([h.no, wtS_(h.investor).slice(0, 50), wtS_(h.name).slice(0, 70), h.date, h.last, h.tries]);
  });
  return out;
}

/** ngày + giờ "dd/MM/yyyy HH:mm" ⇒ ms (giờ VN); không rõ giờ ⇒ cuối ngày */
function wtauMs_(s) {
  s = wtS_(s);
  let m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(s);
  if (m) return new Date(m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) + 'T' + (m[4] ? ('0' + m[4]).slice(-2) + ':' + m[5] : '23:59') + ':00+07:00').getTime();
  m = /(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2}))?/.exec(s);
  if (m) return new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T' + (m[4] ? m[4] + ':' + m[5] : '23:59') + ':00+07:00').getTime();
  return 0;
}

/** botTau {nos, q} ⇒ { stat: { IB…: {st, inv, name, prov, price, close, url, n, bids, npp, winner, win, kqd, lose, q} } } */
function wtauStat_(p) {
  const raw = Array.isArray(p.nos) ? p.nos : wtS_(p.nos).split(/[,;\s]+/);
  const nos = raw.map(function (x) { return wtBare_(String(x || '').toUpperCase()); }).filter(function (b, i, a) { return /^IB\d{8,12}$/.test(b) && a.indexOf(b) === i; }).slice(0, WTSTA.MAX);
  if (!nos.length) return { ok: true, v: WTSTA.VER, stat: {} };
  const queue = wtS_(p.q) !== '0', c = CacheService.getScriptCache();
  const ck = WTSTA.CK + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, nos.join(','))).slice(0, 22) + (queue ? '' : ':0');
  if (wtS_(p.fresh) !== '1') { try { const s = c.get(ck); if (s) return Object.assign(JSON.parse(s), { cached: true }); } catch (e) {} }
  const t0 = Date.now(), ss = wtBook_(), H = wtHits_(ss), want = {};
  nos.forEach(function (b) { want[b] = 1; });
  const hitsOf = {}; H.forEach(function (h) { const b = wtBare_(h.no); if (want[b]) (hitsOf[b] = hitsOf[b] || []).push(h); });
  const rowOf = function (L) { const o = {}; (L || []).forEach(function (r) { const b = wtBare_(r.no); if (want[b] && !o[b]) o[b] = r; }); return o; };
  /* v1.1: dữ liệu Báo Đấu Thầu (đọc chậm) chỉ khi có số chưa từng tải hồ sơ */
  const data = nos.some(function (b) { return !hitsOf[b]; }) ? wtLoad_(ss) : { tbmt: [], kqdt: [] };
  const TB = rowOf(data.tbmt), KQ = rowOf(data.kqdt);
  const now = Date.now(), stat = {}, kqNos = {};
  let opened = 0;
  nos.forEach(function (b) {
    const hs = hitsOf[b] || [], I = Object.assign.apply(null, [{}].concat(hs.map(function (h) { return h.info || {}; })));
    const F = I.fields || {}, KF = I.kqFields || {}, MF = I.moFields || {}, tb = TB[b] || {}, kq = KQ[b] || {};
    const close = wtS_(F['Thời điểm đóng thầu'] || I.close || tb.open), closeMs = wtauMs_(close);
    const winner = wtS_(KF['Nhà thầu trúng thầu'] || KF['Tên nhà thầu trúng thầu'] || I.winner || kq.winner);
    const win = wtrNum_(KF['Giá trúng thầu'] || I.win || kq.win);
    const kqd = wtS_(KF['Ngày phê duyệt'] || KF['Ngày đăng tải'] || kq.date);
    const hasKq = !!(winner || win || KQ[b] || Object.keys(KF).length);
    /* nhà thầu tham dự: Excel "Nhà thầu tham dự" của biên bản mở thầu (đệm 6 giờ khi có; ≤ BID_OPEN file / lượt) */
    let bid = null;
    const bk = WTSTA.CK_BID + b, bs = c.get(bk);
    if (bs) bid = wtJson_(bs, null);
    else if (closeMs && closeMs < now && opened < WTSTA.BID_OPEN && hs.some(function (h) { return (h.files || []).some(function (f) { return /nhà thầu tham dự/i.test(wtS_(f.kind) + ' ' + wtS_(f.name)); }); })) {
      opened++;
      try { const r = wtrBidders_(hs); if (r && r.list && r.list.length) { bid = { list: r.list.slice(0, WTSTA.BID_MAX).map(function (x) { return [x.name.slice(0, 90), x.after || x.bid || 0, wtS_(x.lot).slice(0, 40)]; }), url: r.url || '' }; const bj = JSON.stringify(bid); if (bj.length < 95000) c.put(bk, bj, 21600); } } catch (e) {}
    }
    const nT = parseInt(String(MF['Tổng số nhà thầu tham dự'] || '').replace(/\D/g, ''), 10) || (bid ? bid.list.length : 0);
    if (hasKq) kqNos[b] = 1;
    const o = { st: hasKq ? 'kq' : (bid || nT) ? 'mo' : closeMs && closeMs < now ? 'closed' : (hs.length || TB[b]) ? 'tb' : 'none',
      inv: wtS_(I.investor || (hs[0] || {}).investor || tb.inv || kq.inv).slice(0, 200), name: wtS_(I.bidName || tb.name || kq.name || (hs[0] || {}).name).slice(0, 300),
      prov: wtS_(I.prov || tb.prov || kq.prov).slice(0, 60), price: wtrNum_(F['Giá gói thầu'] || I.price || tb.price || kq.price), close: close.slice(0, 20),
      url: wtS_(I.url).slice(0, 300), form: wtS_(F['Hình thức lựa chọn nhà thầu'] || I.form || tb.form || kq.form).slice(0, 120), n: nT,
      winner: winner.slice(0, 300), win: win, kqd: kqd.slice(0, 20), bids: [], npp: [], lose: 0, nw: [] };
    /* hạng giá trong từng phần (biên bản mở thầu) */
    if (bid) {
      const byLot = {}; bid.list.forEach(function (x) { (byLot[x[2] || '*'] = byLot[x[2] || '*'] || []).push(x); });
      Object.keys(byLot).forEach(function (lot) {
        const L = byLot[lot].slice().sort(function (a, c2) { return (a[1] || 9e15) - (c2[1] || 9e15); });
        /* v1.2: chỉ xếp hạng khi mỗi nhà thầu 1 dòng (biết phần, hoặc gói 1 phần); bảng nhiều phần mà không đọc được cột phần ⇒ không xếp hạng, gộp giá theo nhà thầu */
        const names = {}; L.forEach(function (x) { names[wtmK_(x[0])] = 1; });
        const ranked = Object.keys(names).length === L.length, seenN = {};
        L.forEach(function (x, i) {
          const npp = wtrNpp_(x[0]), lt = lot === '*' ? '' : lot;
          if (o.bids.length < 12 && ranked) o.bids.push([x[0].slice(0, 80), x[1], lt, x[1] ? i + 1 : 0, L.length]);
          if (!npp) return;
          if (ranked) { o.npp.push({ npp: npp, lot: lt, bid: x[1], rank: x[1] ? i + 1 : 0, of: L.length, res: '' }); return; }
          const k = npp + '|' + lt;
          if (seenN[k]) { seenN[k].bid += x[1] || 0; return; }
          seenN[k] = { npp: npp, lot: lt, bid: x[1] || 0, rank: 0, of: 0, res: '' }; o.npp.push(seenN[k]);
        });
      });
    }
    o.nl = bid ? bid.list.length : 0;   // số dòng danh sách nhà thầu đọc được (CRM chỉ kết luận "không tham dự" khi > 0)
    if (bid && nT > bid.list.length) o.part = 1;   // danh sách nhà thầu đọc được chưa đủ ⇒ CRM không kết luận "không tham dự"
    o._hs = hs;
    stat[b] = o;
  });
  /* kết quả từng nhà thầu (file tổng Danh sách nhà thầu): trúng / không trúng + lý do */
  let L = {}; try { if (Object.keys(kqNos).length) L = wtrLose_(kqNos); } catch (e) {}
  Object.keys(L).forEach(function (b) {
    const o = stat[b]; if (!o) return;
    const seen = {};
    Object.keys(L[b]).forEach(function (lk) {
      if (/^n:/.test(lk)) return;
      L[b][lk].forEach(function (e) {
        const k = lk + '|' + wtmK_(e[0]); if (seen[k]) return; seen[k] = 1; o.lose++;
        const npp = wtrNpp_(e[0]); if (!npp) return;
        const lot = lk === '*' ? '' : lk.toUpperCase();
        const cur = o.npp.filter(function (x) { return x.npp === npp && (!x.lot || !lot || wtmK_(x.lot) === wtmK_(lot)); })[0];
        const res = e[3] ? 'Win' : 'Fail', why = wtS_(e[2]).slice(0, 200);
        if (cur) { cur.res = res; cur.why = why; if (!cur.lot) cur.lot = lot; }
        else o.npp.push({ npp: npp, lot: lot, bid: e[1] || 0, rank: 0, of: 0, res: res, why: why });
      });
    });
  });
  /* v1.3 (10/12/2026, người dùng: Sở Y tế Quảng Ngãi IB2600565515 — phần Thủy tinh thể có 3 dòng dao, nhà thầu duy nhất không đạt kỹ thuật):
     phần (lô) mà mọi nhà thầu đều "Không trúng thầu" ⇒ nw = [{lot, name, n, why}] ⇒ CRM / Tender Map ghi "không có nhà thầu trúng — chờ thầu lại, tiếp tục theo dõi" */
  Object.keys(L).forEach(function (b) {
    const o = stat[b]; if (!o) return;
    o.nw = wtauNoWin_(L[b]);
  });
  /* gói kết quả: nhà thầu trúng là NPP của MMH mà danh sách chưa ghi ⇒ Win */
  Object.keys(stat).forEach(function (b) {
    const o = stat[b];
    if (o.st === 'kq' && o.winner) {
      const nw = wtrNpp_(o.winner);
      if (nw && !o.npp.some(function (x) { return x.npp === nw && x.res === 'Win'; })) {
        const cur = o.npp.filter(function (x) { return x.npp === nw && !x.res; })[0];
        if (cur) cur.res = 'Win'; else o.npp.push({ npp: nw, lot: '', bid: o.win || 0, rank: 0, of: 0, res: 'Win', why: '' });
      }
    }
  });
  /* phần còn thiếu ⇒ đặt tải */
  const queued = [];
  if (queue) {
    nos.forEach(function (b) {
      const o = stat[b], hs = o._hs, hasF = function (re) { return hs.some(function (h) { return (h.files || []).some(function (f) { return re.test(wtS_(f.kind) + ' ' + wtS_(f.name)); }); }); };
      const miss = [];
      if (!hs.length) miss.push('tbmt');
      if (o.st === 'closed' && !hasF(/nhà thầu tham dự/i)) miss.push('mo');
      if (o.st === 'closed' || o.st === 'mo') { const ms = wtauMs_(o.close); if (ms && now - ms > 3 * 864e5) miss.push('kq'); }
      if (o.st === 'kq' && !o.lose && !hasF(/danh sách nhà thầu/i)) miss.push('nt');
      if (o.st === 'kq' && !hasF(/danh sách hàng hóa/i)) miss.push('hh');
      if (!miss.length) return;
      try { const r = wtrPkgQueue_({ b: b, hs: hs, missing: miss, needKh: false, plan: '' }, { mail: '', pic: 'Theo dõi thầu' }); if (r && r.length) { o.q = miss.join(','); queued.push(b); } } catch (e) {}
    });
  }
  Object.keys(stat).forEach(function (b) { delete stat[b]._hs; });
  const res = { ok: true, v: WTSTA.VER, stat: stat, n: nos.length, queued: queued.length, opened: opened, ms: Date.now() - t0 };
  try { const s = JSON.stringify(res); if (s.length < 95000) c.put(ck, s, WTSTA.TTL); } catch (e) {}
  return res;
}

/** phần (lô) không có nhà thầu trúng: P = wtrLose_(…)[b] ⇒ [{lot, name, n, why}] (gói không chia phần: lot '') */
function wtauNoWin_(P) {
  const out = [];
  Object.keys(P || {}).forEach(function (lk) {
    if (/^n:/.test(lk)) return;
    const E = P[lk] || []; if (!E.length || E.some(function (e) { return e[3]; })) return;
    const seen = {}, why = [];
    E.forEach(function (e) { const w = wtS_(e[2]); if (w && !seen[w]) { seen[w] = 1; why.push(w.slice(0, 80)); } });
    out.push({ lot: lk === '*' ? '' : lk.toUpperCase(), name: wtS_((E[0] || [])[4]), n: E.length, why: why.slice(0, 3).join('; ') });
  });
  return out.slice(0, 8);
}
