/* ════════════════════════════════════════════════════════════════════
   MMH_WatchPipe.gs v1.1 (05/12/2026: docs có phần s + trang gói pg) · v1.0 (04/12/2026, người dùng: "tìm 1 bệnh viện phải ra tất cả: tiềm năng, đang cung cấp, gói thầu đang diễn ra theo từng bước,
   lịch sử trúng thầu") — TIẾN ĐỘ TỪNG GÓI THẦU của 1 chủ đầu tư cho Tender Map (chi tiết cơ sở, mọi chế độ).
   Mỗi gói 1 thẻ đi qua 4 bước, thông tin bước sau cộng dồn lên bước trước:
     ① Kế hoạch LCNT  ⇒ số KHLCNT, ngày, giá; mặt hàng đọc được trong QĐ phê duyệt KHLCNT (nếu đã đọc)
     ② Hồ sơ mời thầu ⇒ mặt hàng MANI trong HSMT (dòng Claude xác nhận) + SL + giá kế hoạch + đánh giá cấu hình (pkg_eval.py: mã MANI đáp ứng / lệch / thông số chung)
                         + tình trạng HSMT (chưa tải · cần máy Agent · đã tải chưa đọc · đã đọc)
     ③ Mở thầu        ⇒ NPP của MMH dự (Thông tin thầu MANI ②) + số nhà thầu, hạng giá NPP từng phần (wPipe ▸ file tổng Danh sách nhà thầu)
     ④ Kết quả        ⇒ nhà thầu trúng, giá trúng, NPP trúng / trượt + lý do, mặt hàng MANI trúng, doanh số MMH
   Không mở file Sheet khi trúng đệm: chỉ mục HSMT (wtpi_doc, giữ 6 giờ, dựng lại 30 phút / lần ở wtTickB — 22/12/2026) · đệm wFac theo chủ đầu tư (3 phút).
   API: wFac trả thêm `pipe` (MMH_WatchFac.gs) · wPipe {nos: IB…,IB…} ⇒ nhà thầu / hạng giá từng phần (đệm 30 phút / gói).
   ════════════════════════════════════════════════════════════════════ */
const WTPI = { VER: '1.3', CK_DOC: 'wtpi_doc1', DOC_TTL: 21600, LINES: 12, MONTHS: 18, CK_BID: 'wtpi_bid3:', BID_TTL: 1800,
  HSMT_RE: /hsmt|hồ sơ mời thầu|chương\s*v\b|yêu cầu kỹ thuật|yêu cầu về kỹ thuật|phạm vi cung cấp|danh mục hàng hóa/i };

/** chỉ mục gói ⇒ tài liệu đã đọc chữ + dòng hàng MANI Claude xác nhận (kèm đánh giá cấu hình) — đệm 6 giờ, wtTickB dựng lại 30 phút / lần (fresh = đọc lại ngay) */
function wtpiDocIx_(fresh) {
  const c = CacheService.getScriptCache();
  if (!fresh) try { const s = wtBigGet_(c, WTPI.CK_DOC); if (s) return JSON.parse(s); } catch (e) {}
  const H = wteHitsBy_(), ix = {};
  Object.keys(H).forEach(function (b) {
    const docs = H[b], o = { d: [], L: [] };
    docs.forEach(function (d) {
      o.d.push([wtS_(d.kind).slice(0, 60), wtS_(d.name).slice(0, 120), wtS_(d.status).slice(0, 40), wtS_(d.url), wtS_(d.sec)]);
      (d.hits || []).forEach(function (h) {
        if (o.L.length >= WTPI.LINES) return;
        const e = h.ev || null;
        o.L.push({ g: wtS_(h.grp).slice(0, 60), sp: (h.spec || [])[0] || '', it: wtS_(h.item).slice(0, 90), s: wtS_(h.snip).slice(0, 260), hd: wtS_(h.h).slice(0, 80), k: wtS_(d.kind).slice(0, 40),
          ev: e ? { v: e.v, c: (e.c || []).slice(0, 6), nc: e.nc || (e.c || []).length, b: e.b || [], w: e.w || '', q: e.q || 0, u: e.u || '', pu: e.pu || 0, pt: e.pt || 0, o: e.o || [], ql: e.ql || [] } : null });
      });
    });
    ix[b] = o;
  });
  try { wtBigPut_(c, WTPI.CK_DOC, JSON.stringify(ix), WTPI.DOC_TTL); } catch (e) {}
  return ix;
}
/* 22/12/2026: có đánh giá mới ⇒ KHÔNG xoá đệm (dựng lại mất nhiều giây ngay lúc người dùng mở bệnh viện); wtTickB dựng lại ≤ 30 phút */
function wtpiBust_() {}

/** ngày yyyy-mm-dd từ chuỗi bất kỳ */
function wtpiDay_(s) {
  s = wtS_(s); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return m[0];
  m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}

/** tiến độ các gói của chủ đầu tư.
 *  L    = mọi dòng gói (cột cols của wtdPkgs_) · D = dòng hồ sơ đã tải (wtdDocs_) của chủ đầu tư · bk = { win, npp, open } (Thông tin thầu MANI, cột WTF_BK) */
function wtpiPipe_(cols, L, D, bk) {
  const C = {}; cols.forEach(function (k, i) { C[k] = i; });
  const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  const from = Utilities.formatDate(new Date(Date.now() - WTPI.MONTHS * 30.5 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  let DOC = {}; try { DOC = wtpiDocIx_(); } catch (e) {}
  const nameOk = (function () { try { return wtbNameFn1_(); } catch (e) { return null; } })();
  const col = function (k) { const o = {}; (WTF_BK[k] || []).forEach(function (h, i) { o[h] = i; }); return o; };
  const NB = col('npp'), WB = col('win'), OB = col('open');
  const by = {}, kh = [];
  L.forEach(function (x) {
    const t = wtS_(x[C.type]), no = wtS_(x[C.no]), b = wtBare_(no), d = wtpiDay_(x[C.date]);
    if (!b) return;
    const close = wtpiDay_(x[C.close]);
    if (d && d < from && !(t === 'tbmt' && close >= today)) return;
    const base = { no: no, name: wtS_(x[C.name]).slice(0, 300), date: d, price: +x[C.price] || 0 };
    if (t === 'khmt') { kh.push(Object.assign({ b: b, stage: 'kh', kh: base }, base)); return; }
    const o = by[b] = by[b] || { b: b, name: base.name, date: d };
    if (t === 'tbmt') o.tb = Object.assign(base, { close: close, form: wtS_(x[C.form]).slice(0, 120) });
    if (t === 'kqdt') o.kq = Object.assign(base, { win: +x[C.win] || 0, winner: wtS_(x[C.winner]).slice(0, 300) });
    if (d > (o.date || '')) o.date = d;
  });
  const docOf = {}; (D || []).forEach(function (r) { const b = wtBare_(r.no); if (b) (docOf[b] = docOf[b] || []).push(r); });
  const bkOf = function (k, idx, b) { return (bk[k] || []).filter(function (r) { return wtBare_(r[idx['Số TBMT']]) === b; }); };
  const fill = function (o) {
    const b = o.b, X = DOC[b] || { d: [], L: [] }, files = [].concat.apply([], (docOf[b] || []).map(function (r) { return r.f || []; }));
    const ag = (docOf[b] || []).reduce(function (a, r) { return a + (+r.ag || 0); }, 0);
    const hsF = files.filter(function (f) { return WTPI.HSMT_RE.test(wtS_(f.d) + ' ' + wtS_(f.n)); });
    const hsD = X.d.filter(function (d) { return WTPI.HSMT_RE.test(d[0] + ' ' + d[1]); });
    o.lines = X.L;
    o.hs = X.L.some(function (l) { return !/kế hoạch|khlcnt/i.test(l.k); }) ? 'read' : hsD.some(function (d) { return !/^(Chờ|Lỗi)/.test(d[2]); }) ? 'read0'
      : hsF.length || hsD.length ? 'unread' : ag ? 'agent' : 'none';
    o.ag = ag;
    /* v1.1 (05/12/2026): s = phần của tài liệu (kh · tbmt · mo · kq) ⇒ Tender Map gắn link đúng tab Kế hoạch / Mời thầu / Mở thầu / Kết quả;
       pg = trang gói trên muasamcong theo loại tin (khmt · tbmt · kqdt) */
    o.docs = files.slice(0, 24).map(function (f) { return { n: wtS_(f.d || f.n).slice(0, 60), u: wtS_(f.u), s: wtS_(f.s) }; });
    o.pg = {}; (docOf[b] || []).forEach(function (r) { if (r.url && r.t && !o.pg[r.t]) o.pg[r.t] = wtS_(r.url); });
    const ev = X.L.map(function (l) { return l.ev; }).filter(Boolean);
    o.ev = { n: ev.length, ok: ev.filter(function (e) { return e.v === 'ok'; }).length, no: ev.filter(function (e) { return e.v === 'no'; }).length, gen: ev.filter(function (e) { return e.v === 'gen'; }).length };
    const N = bkOf('npp', NB, b), W = bkOf('win', WB, b), O = bkOf('open', OB, b);
    o.npp = N.map(function (r) { return { npp: wtS_(r[NB['NPP của MMH']]), lot: wtS_(r[NB['Tên phần/lô']]).slice(0, 160), bid: +r[NB['Giá dự thầu (VND)']] || 0, res: wtS_(r[NB['Kết quả']]),
      winner: wtS_(r[NB['Nhà thầu trúng phần này']]).slice(0, 160), why: wtS_(r[NB['Lý do không đáp ứng']]).slice(0, 200), usd: +r[NB['Doanh số MMH nếu NPP trúng (USD, ước tính)']] || 0 }; });
    o.win = W.map(function (r) { return { grp: wtS_(r[WB['Nhóm sản phẩm MMH']]), code: wtS_(r[WB['Ký mã hiệu']]).slice(0, 40), item: wtS_(r[WB['Danh mục hàng hóa']]).slice(0, 120), qty: +r[WB['Số lượng']] || 0,
      unit: wtS_(r[WB['Đơn vị tính']]), price: +r[WB['Đơn giá trúng (VND)']] || 0, who: wtS_(r[WB['NPP của MMH']] || r[WB['Nhà thầu trúng']]).slice(0, 120), end: wtpiDay_(r[WB['Hiệu lực HĐ đến (ước tính)']]), usd: +r[WB['Doanh số MMH ước tính (USD)']] || 0,
      mani: wtS_(r[WB['Hàng MANI?']]) === 'Có' ? 1 : 0, brand: wtS_(r[WB['Hãng sản xuất']] || r[WB['Nhãn hiệu']]).slice(0, 60), npp: wtS_(r[WB['NPP của MMH']]).slice(0, 40) }; });   /* v1.2: mani / hãng ⇒ app không ghi "MANI trúng" cho hàng hãng khác do NPP của MMH trúng */
    o.open = O.length ? { grp: wtS_(O[0][OB['Nhóm sản phẩm MMH']]), ex: wtS_(O[0][OB['Đoạn trích HSMT / tên hàng']]).slice(0, 240), npp: wtS_(O[0][OB['NPP của MMH đã dự']]) } : null;
    o.rel = !!(o.lines.length || o.npp.length || o.win.length || o.open);
    o.vt = !o.rel && nameOk ? !!nameOk(o.name) : false;
    return o;
  };
  const out = Object.keys(by).map(function (b) {
    const o = by[b];
    o.stage = o.kq ? 'kq' : o.tb && o.tb.close && o.tb.close < today ? 'mo' : 'tb';
    return fill(o);
  }).concat(kh.map(fill));
  const R = { kq: 0, mo: 1, tb: 2, kh: 3 };
  out.sort(function (a, b) { return (b.rel - a.rel) || (R[a.stage] - R[b.stage]) || String(b.date || '').localeCompare(String(a.date || '')); });
  return out.slice(0, 60);
}

/** wPipe {nos} — nhà thầu tham dự + hạng giá NPP từng phần (file tổng Danh sách nhà thầu), đệm 30 phút / gói */
function wtpiBid_(me, p) {
  const nos = wtS_(p.nos).split(/[,;\s]+/).map(wtBare_).filter(function (b) { return /^IB\d{6,}/.test(b); }).filter(function (b, i, a) { return a.indexOf(b) === i; }).slice(0, 12);
  if (!nos.length) return { ok: true, bid: {} };
  const c = CacheService.getScriptCache(), out = {}, miss = [];
  const got = c.getAll(nos.map(function (b) { return WTPI.CK_BID + b; }));
  nos.forEach(function (b) { const s = got[WTPI.CK_BID + b]; if (s != null) { const v = wtJson_(s, null); if (v) out[b] = v; } else miss.push(b); });
  if (miss.length) {
    let B = {}; try { B = wtmtBidders_(miss); } catch (e) { return { ok: true, bid: out, err: String(e.message || e).slice(0, 160) }; }
    const put = {};
    miss.forEach(function (b) { const v = B[b] || { n: 0, lots: {} }; if (B[b]) out[b] = v; put[WTPI.CK_BID + b] = JSON.stringify(v); });
    try { c.putAll(put, WTPI.BID_TTL); } catch (e) {}
  }
  return { ok: true, v: WTPI.VER, bid: out };
}
