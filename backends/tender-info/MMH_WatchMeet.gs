/* ════════════════════════════════════════════════════════════════════
   MMH_WatchMeet.gs v1.0 (04/12/2026, người dùng yêu cầu) — SỐ LIỆU THẦU CHO HỌP NHÓM CRM (Surgical VN · Dental VN).
   Kỳ họp do người dùng chọn tự do (từ ngày – đến ngày). Nguồn = file "Thông tin thầu MANI" (MMH_WatchBook.gs, từ đầu FY68):
     ① Trúng thầu MANI (mặt hàng MANI / NPP của MMH trúng: SL quy đổi, doanh số MMH ước tính, hiệu lực HĐ ước tính)
     ② NPP của MMH dự thầu (Win / Fail / Pending, lý do, nhà thầu trúng)
     ③ Hãng khác trúng cùng nhóm SP (để tính tỉ lệ số lượng MANI / thị trường)
     ④ Đang mời thầu có hàng MANI
   + ngày đóng (= mở) thầu từ GÓI TÌM THẤY (wtbkPkgs_) + số nhà thầu / hạng giá của NPP ở các gói mở thầu trong kỳ (file tổng Danh sách nhà thầu).
   Lệnh: wMeet {tk, from, to, line: surg|dent} (phiên email công ty) · botMeet {key, …} (khoá bot — chẩn đoán qua workflow Kiểm tra).
   Trả dạng gọn, app CRM tự lọc theo PIC: cols W / N / O / P (xem WTMT.COLS). Đệm 15 phút theo from|to|line (fresh=1 bỏ đệm).
   ════════════════════════════════════════════════════════════════════ */
const WTMT = {
  VER: '1.2', TTL: 900,
  SPEC: { surg: ['Nhãn khoa', 'Ngoại khoa'], dent: ['Nha khoa'] },
  COLS: {
    W: ['b', 'pic', 'grp', 'qty', 'usd', 'appr', 'end', 'live', 'inv', 'prov', 'mani', 'npp', 'spec', 'winner', 'first'],
    N: ['b', 'pic', 'npp', 'lot', 'res', 'usd', 'appr', 'inv', 'prov', 'winner', 'why', 'bid', 'grp', 'close', 'spec'],
    O: ['b', 'pic', 'grp', 'qty', 'appr', 'maker', 'winner', 'spec', 'usd', 'first'],   // 25/12/2026 v1.2: thêm usd (doanh số ước tính) + first (lần đầu thấy) ở CUỐI
    P: ['b', 'pic', 'grp', 'tb', 'close', 'inv', 'prov', 'npp', 'strong', 'spec']
  }
};

function wtmtNum_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  const s = wtS_(v).replace(/\s/g, ''); if (!s || /[a-zà-ỹ]/i.test(s)) return 0;
  const n = +s.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return isFinite(n) ? n : 0;
}
function wtmtRes_(r) { r = wtS_(r); return /^win/i.test(r) ? 'W' : /^fail/i.test(r) ? 'F' : 'P'; }

/** đọc 4 tab Thông tin thầu MANI (dạng gọn, mọi chuyên khoa) — đệm 10 phút chung cho mọi kỳ */
function wtmtBase_(fresh) {
  const c = CacheService.getScriptCache(), ck = 'wtmt_base_' + WTMT.VER;
  if (!fresh) { const s = wtBigGet_(c, ck); if (s) { try { return JSON.parse(s); } catch (e) {} } }
  const book = wtbkBook_(), out = { W: [], N: [], O: [], P: [], at: wtNow_() };
  const tab = function (k) { const sh = book.getSheetByName(WTBK.TABS[k]); return sh ? wtbkOld_(sh, WTBK.HEAD[k]).rows : {}; };
  const g = function (o, n) { return o[n] == null ? '' : o[n]; };
  const qtyOf = function (o) { const q = wtmtNum_(g(o, 'SL quy đổi (cái)')); return q || wtmtNum_(g(o, 'Số lượng')); };
  const W = tab('win');
  Object.keys(W).forEach(function (k) { const o = W[k];
    out.W.push([wtmBare_(g(o, 'Số TBMT')), wtS_(g(o, 'PIC phụ trách')), wtS_(g(o, 'Nhóm sản phẩm MMH')), qtyOf(o), wtmtNum_(g(o, 'Doanh số MMH ước tính (USD)')),
      wttDay_(g(o, 'Ngày phê duyệt kết quả')), wttDay_(g(o, 'Hiệu lực HĐ đến (ước tính)')), wtS_(g(o, 'Còn hiệu lực?')) === 'Còn' ? 1 : wtS_(g(o, 'Còn hiệu lực?')) === 'Hết' ? 0 : '',
      wtS_(g(o, 'Chủ đầu tư')).slice(0, 120), wtS_(g(o, 'Tỉnh thành')), wtS_(g(o, 'Hàng MANI?')) === 'Có' ? 1 : 0, wtS_(g(o, 'NPP của MMH')), wtS_(g(o, 'Chuyên khoa')),
      wtS_(g(o, 'Nhà thầu trúng')).slice(0, 160), wtTs_(g(o, 'Lần đầu thấy'))]); });   // 22/12/2026 v1.1: thêm nhà thầu trúng (thư kết quả nha khoa qua đại lý bất kỳ)
  const N = tab('npp');
  Object.keys(N).forEach(function (k) { const o = N[k];
    out.N.push([wtmBare_(g(o, 'Số TBMT')), wtS_(g(o, 'PIC phụ trách')), wtS_(g(o, 'NPP của MMH')), wtS_(g(o, 'Mã phần/lô')), wtmtRes_(g(o, 'Kết quả')),
      wtmtNum_(g(o, 'Doanh số MMH nếu NPP trúng (USD, ước tính)')), wttDay_(g(o, 'Ngày phê duyệt kết quả')), wtS_(g(o, 'Chủ đầu tư')).slice(0, 120), wtS_(g(o, 'Tỉnh thành')),
      wtS_(g(o, 'Nhà thầu trúng phần này')).slice(0, 120), wtS_(g(o, 'Lý do không đáp ứng')).slice(0, 160),
      wtmtNum_(g(o, 'Giá sau hiệu chỉnh / giảm giá (VND)')) || wtmtNum_(g(o, 'Giá dự thầu (VND)')), wtS_(g(o, 'Nhóm sản phẩm MMH')), '', wtS_(g(o, 'Chuyên khoa'))]); });
  const O = tab('oth');
  Object.keys(O).forEach(function (k) { const o = O[k];
    out.O.push([wtmBare_(g(o, 'Số TBMT')), wtS_(g(o, 'PIC phụ trách')), wtS_(g(o, 'Nhóm sản phẩm MMH')), qtyOf(o), wttDay_(g(o, 'Ngày phê duyệt kết quả')),
      (wtS_(g(o, 'Hãng sản xuất')) || wtS_(g(o, 'Nhãn hiệu'))).slice(0, 60), wtS_(g(o, 'Nhà thầu trúng')).slice(0, 80), wtS_(g(o, 'Chuyên khoa')), wtmtNum_(g(o, 'Doanh số MMH ước tính (USD)')), wtTs_(g(o, 'Lần đầu thấy'))]); });
  const Pn = tab('open');
  Object.keys(Pn).forEach(function (k) { const o = Pn[k];
    out.P.push([wtmBare_(g(o, 'Số TBMT')), wtS_(g(o, 'PIC phụ trách')), wtS_(g(o, 'Nhóm sản phẩm MMH')), wttDay_(g(o, 'Ngày đăng TBMT')), wttDay_(g(o, 'Đóng thầu')),
      wtS_(g(o, 'Chủ đầu tư')).slice(0, 120), wtS_(g(o, 'Tỉnh thành')), wtS_(g(o, 'NPP của MMH đã dự')), /Claude/.test(wtS_(g(o, 'Căn cứ'))) ? 1 : 0, wtS_(g(o, 'Chuyên khoa'))]); });
  /* ngày đóng / mở thầu của các gói NPP dự (GÓI TÌM THẤY) */
  try {
    const Pk = wtbkPkgs_(), need = {};
    out.N.forEach(function (r) { need[r[0]] = 1; });
    out.N.forEach(function (r) { const p = Pk[r[0]]; if (p && p.closeIso) r[13] = p.closeIso; });
    out.close = Object.keys(need).length;
  } catch (e) { out.closeErr = String(e.message || e).slice(0, 200); }
  wtBigPut_(c, ck, JSON.stringify(out), 600);
  return out;
}

/** số nhà thầu + hạng giá của NPP ở từng phần, cho các gói `bs` (file tổng Danh sách nhà thầu) */
function wtmtBidders_(bs, full) {   // full = 1 ⇒ mỗi phần kèm all = mọi nhà thầu [tên, giá] (MMH_WatchAbsent.gs)
  const out = {}; if (!bs.length) return out;
  wtmtBiddersFrom_('nt', bs, out, full);
  // 21/12/2026: gói đã mở thầu, CHƯA có kết quả ⇒ danh sách kết quả (file nt) chưa có ⇒ lấy bảng "Nhà thầu tham dự" của biên bản mở thầu (file mo, MMH_WatchMerge.gs).
  // Bảng mở thầu không có cột Kết quả ⇒ w = -1 (chưa rõ trúng) như quy ước sẵn có.
  const rest = bs.filter(function (b) { return !out[b]; });
  if (rest.length) { try { wtmtBiddersFrom_('mo', rest, out, full); } catch (e) { Logger.log('wtmtBidders_ mo: ' + e.message); } }
  return out;
}
/** "10.396.000 (Cam kết trong đơn dự thầu)" ⇒ 10396000 */
function wtmtSec_(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; const m = /^\s*(\d[\d.,]*)/.exec(wtS_(v)); return m ? +m[1].replace(/\D/g, '') || 0 : 0; }
/** 25/12/2026 (người dùng: "biết giá trị bảo đảm dự thầu thì suy ngược ra giá kế hoạch được"): biên bản mở thầu ghi TỔNG bảo đảm của mỗi nhà thầu cho các phần họ dự
    ⇒ nhà thầu chỉ dự 1 phần cho biết bảo đảm của phần đó, rồi trừ dần ra các phần khác ⇒ lots[lot].bd (đồng). Giá kế hoạch phần = bd ÷ (tổng bảo đảm của gói ÷ giá gói) — wtwPlan_.
    Bảo lãnh ngân hàng có thể cao hơn mức yêu cầu ⇒ lấy giá trị NHỎ NHẤT trong các nhà thầu cùng suy ra 1 phần. Đã thử: IB2600618162 (2,9%) ra 2.099.999.991 đ, giá dự thầu 2.100.000.000 đ. */
function wtmtSecLots_(L, out) {
  const P = {};
  Object.keys(L).forEach(function (lk) { const b = lk.split('|')[0], lot = lk.slice(b.length + 1); L[lk].forEach(function (x) { if (!x.sec) return; const p = P[b] = P[b] || {}, z = p[x.nm] = p[x.nm] || { s: x.sec, l: {} }; z.l[lot] = 1; }); });
  Object.keys(P).forEach(function (b) {
    const g = out[b], N = Object.keys(P[b]).map(function (k) { return { s: P[b][k].s, l: Object.keys(P[b][k].l) }; }), val = {}; if (!g || !g.lots) return;
    for (let i = 0; i < 40; i++) {
      const c = {};
      N.forEach(function (z) { const un = z.l.filter(function (l) { return !(l in val); }); if (un.length !== 1) return;
        const v = z.s - z.l.reduce(function (a, l) { return a + (val[l] || 0); }, 0); if (v > 0 && (!c[un[0]] || v < c[un[0]])) c[un[0]] = v; });
      const k = Object.keys(c); if (!k.length) break; k.forEach(function (l) { val[l] = c[l]; });
    }
    Object.keys(val).forEach(function (l) { if (g.lots[l]) g.lots[l].bd = Math.round(val[l]); });
  });
}
function wtmtBiddersFrom_(kind, bs, out, full) {
  const want = {}; bs.forEach(function (b) { want[b] = 1; });
  const N = wtgOpen_(kind); if (!N || N.last < 2) return out;
  const hd = N.head, col = function (names) { for (let i = 0; i < names.length; i++) { const j = hd.indexOf(names[i]); if (j >= 0) return j; } return -1; };
  const J = { key: col(['Khoá']), no: col(['Số TBMT']), lot: col(['Mã phần (lô)']), name: col(['Tên nhà thầu']), bid: col(['Giá dự thầu']),
    adj: col(['Giá dự thầu sau hiệu chỉnh sai lệch thừa (nếu có), giảm giá (nếu có)', 'Giá dự thầu sau giảm giá']),
    lotN: col(['Tên phần (lô)']), sec: col(['Bảo đảm dự thầu']), kq: col(['Kết quả']), win: col(['Giá trúng thầu (VND)']), why: col(['Lý do không đáp ứng']) };   // 10/12/2026: phần không có nhà thầu trúng
  const kc = J.key >= 0 ? J.key : J.no; if (kc < 0 || J.name < 0) return out;
  const KC = N.sh.getRange(2, kc + 1, N.last - 1, 1).getValues(), idx = [];
  KC.forEach(function (r, i) { if (want[wtmBare_(r[0])]) idx.push(i); });
  if (!idx.length) return out;
  const blocks = []; let s0 = -1, e0 = -1;
  idx.forEach(function (i) { if (s0 >= 0 && i - e0 <= 60) e0 = i; else { if (s0 >= 0) blocks.push([s0, e0]); s0 = i; e0 = i; } });
  if (s0 >= 0) blocks.push([s0, e0]);
  const L = {};
  blocks.forEach(function (bk) {
    N.sh.getRange(2 + bk[0], 1, bk[1] - bk[0] + 1, N.lc).getValues().forEach(function (r) {
      const b = wtmBare_(r[kc]); if (!want[b]) return;
      const lot = J.lot >= 0 ? wtS_(r[J.lot]).toUpperCase() : '', nm = wtS_(r[J.name]); if (!nm) return;
      const pr = (J.adj >= 0 ? wtmtNum_(r[J.adj]) : 0) || (J.bid >= 0 ? wtmtNum_(r[J.bid]) : 0);
      const kqk = J.kq >= 0 ? wtmK_(r[J.kq]) : '', wp = J.win >= 0 ? wtmtNum_(r[J.win]) : 0;
      const won = J.kq < 0 ? -1 : ((/trung/.test(kqk) && !/khong|truot|loai|huy/.test(kqk)) || wp > 0) ? 1 : 0;
      const lk = b + '|' + lot; (L[lk] = L[lk] || []).push({ nm: nm, pr: pr, sec: J.sec >= 0 ? wtmtSec_(r[J.sec]) : 0, npp: wtbkNpp_(nm), won: won, ln: J.lotN >= 0 ? wtS_(r[J.lotN]).slice(0, 120) : '',
        why: J.why >= 0 ? wtS_(r[J.why]).slice(0, 80) : '' });
    });
  });
  Object.keys(L).forEach(function (lk) {
    const a = L[lk], b = lk.split('|')[0], lot = lk.slice(b.length + 1), seen = {};
    const uniq = a.filter(function (x) { const k = x.nm.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; });
    const priced = uniq.filter(function (x) { return x.pr > 0; }).sort(function (x, y) { return x.pr - y.pr; });
    const g = out[b] = out[b] || { n: 0, lots: {}, src: kind }, names = {};
    uniq.forEach(function (x) { names[x.nm.toLowerCase()] = 1; });
    g.lots[lot] = { n: uniq.length, min: priced.length ? priced[0].pr : 0,
      npp: uniq.filter(function (x) { return x.npp; }).map(function (x) { const r = priced.indexOf(x); return [x.npp, r >= 0 ? r + 1 : 0, x.pr]; }),
      top: priced.slice(0, 3).map(function (x) { return [x.nm.slice(0, 60), x.pr]; }),
      /* w = số nhà thầu trúng ở phần (-1 = chưa có cột Kết quả) · nm = tên phần · why = lý do không đáp ứng (khi w = 0) */
      w: uniq.some(function (x) { return x.won < 0; }) ? -1 : uniq.filter(function (x) { return x.won > 0; }).length, nm: (uniq[0] || {}).ln || '',
      why: uniq.filter(function (x) { return x.won === 0 && x.why; }).map(function (x) { return x.why; }).filter(function (w, i, a) { return a.indexOf(w) === i; }).slice(0, 3).join('; ') };
    if (full) g.lots[lot].all = priced.concat(uniq.filter(function (x) { return !(x.pr > 0); })).slice(0, 25).map(function (x) { return [x.nm.slice(0, 90), x.pr, x.won]; });
    g.names = Object.assign(g.names || {}, names);
  });
  if (J.sec >= 0) wtmtSecLots_(L, out);
  Object.keys(out).forEach(function (b) { if (!out[b].names) return; out[b].n = Object.keys(out[b].names).length; delete out[b].names; });
  return out;
}

function wtmtAction_(p) {
  const t0 = Date.now(), line = wtS_(p.line) === 'dent' ? 'dent' : 'surg', specs = WTMT.SPEC[line];
  let from = wttDay_(p.from), to = wttDay_(p.to);
  if (!from || !to) return { ok: false, error: 'Thiếu khoảng ngày (from / to).' };
  if (to < from) { const x = from; from = to; to = x; }
  const c = CacheService.getScriptCache(), ck = 'wtmt_' + WTMT.VER + '_' + line + '_' + from + '_' + to, fresh = wtTrue_(p.fresh);
  if (!fresh) { const s = wtBigGet_(c, ck); if (s) { try { const o = JSON.parse(s); o.cached = true; return o; } catch (e) {} } }
  const B = wtmtBase_(fresh);
  const keep = function (A, iSpec) { return (A || []).filter(function (r) { return specs.indexOf(r[iSpec]) >= 0; }); };
  const res = { ok: true, v: WTMT.VER, line: line, from: from, to: to, fy: wtbkFrom_(), at: B.at, cols: WTMT.COLS,
    W: keep(B.W, 12), N: keep(B.N, 14), O: keep(B.O, 7), P: keep(B.P, 9) };
  /* gói NPP dự mà ngày mở thầu trong kỳ ⇒ số nhà thầu + hạng giá */
  const opened = {}; res.N.forEach(function (r) { if (r[13] && r[13] >= from && r[13] <= to) opened[r[0]] = 1; });
  try { res.bid = wtmtBidders_(Object.keys(opened).slice(0, 60)); } catch (e) { res.bidErr = String(e.message || e).slice(0, 200); res.bid = {}; }
  try { const u = JSON.parse(PropertiesService.getScriptProperties().getProperty('WTBK_URL') || '{}'); res.url = u; } catch (e) {}
  res.ms = Date.now() - t0;
  wtBigPut_(c, ck, JSON.stringify(res), WTMT.TTL);
  return res;
}
