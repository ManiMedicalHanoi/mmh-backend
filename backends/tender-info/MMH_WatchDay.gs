/* ════════════════════════════════════════════════════════════════════
   MMH_WatchDay.gs v1.0 (03/12/2026, người dùng: "email tổng hợp gửi PIC đang rối, bảng sâu quá chi tiết, không tách bạch gói đang ở giai đoạn nào;
   cần theo thứ tự 1 kết quả · 2 gói đang tham dự chưa có kết quả · 3 gói ra kế hoạch · 4 gói ra hồ sơ có dòng sản phẩm mà MANI có mã đáp ứng,
   bố cục gọn như email mở thầu, có doanh số ước tính cho MMH") — DỮ LIỆU CÓ CẤU TRÚC cho email sáng "Cập nhật thầu" (tools/notify/tender_digest.py v2).

   botPicDay {key, days (mặc định 1; thứ Hai 3), pic (tuỳ chọn), skip: {phần trước @ của email: {kq, tb, kh: [số gói đã gửi]}}} ⇒ { people: [{ pic, line, mail, kq, pend, kh, tb }] }
     kq   = tin KẾT QUẢ mới trong cửa sổ ở phạm vi của PIC (wtrScope_: địa bàn · khách CRM · tỉnh / chủ đầu tư theo dõi thêm) có mặt hàng nhóm SP MMH
            trong Danh sách hàng hóa (wtaEvid_) — mỗi mặt hàng: tên, hãng, SL, đơn giá, nhà thầu trúng, MANI? NPP của MMH? + doanh số ước tính (USD, wtpEst_)
     pend = gói NPP của MMH ĐANG dự, chưa có kết quả (Thông tin thầu MANI ② Kết quả = Pending, cột PIC phụ trách) — TOÀN BỘ danh sách hiện tại, không chỉ tin mới
     kh   = tin KẾ HOẠCH LCNT mới có dòng danh mục nhóm SP MMH đọc được trong hồ sơ (QĐ phê duyệt KHLCNT — wteHitsBy_, Claude xác nhận)
     tb   = tin MỜI THẦU mới (hoặc HSMT vừa đọc xong) có dòng danh mục nhóm SP MMH trong HSMT — kèm đoạn trích (để máy GitHub đối chiếu mã MANI đáp ứng)
   Doanh số ước tính = SL × giá bán TB MMH → NPP theo nhóm Mani cấp 2 (MMH_WatchPrice.gs); SL / đơn vị đọc từ dòng HSMT (cột ĐVT + số lượng), không đọc được ⇒ 0.
   Chỉ đọc, không ghi gì. Máy chủ KHÔNG email — GitHub dựng + gửi từ mmh.notify.
   ════════════════════════════════════════════════════════════════════ */
const WTDY = { VER: '1.3', MAX: { kq: 15, pend: 30, kh: 12, tb: 20 }, LINES: 8,
  NOT: /\besd\b|nội soi|noi soi|cầm máu|cam mau|endoscop|cắt đốt|cat dot|dao điện|dao dien|dao mổ điện|siêu âm|sieu am|plasma|laser/i,
  UNIT: /^(cái|cai|chiếc|chiec|sợi|soi|tép|tep|cây|cay|mũi|mui|hộp|hop|vỉ|vi|bộ|bo|gói|goi|túi|tui|tuýp|tuyp|lọ|lo|chai|ống|ong|kit|set|pcs?|ea|xilanh|xi lanh|syringe|cuộn|cuon)$/i };

function wtdyAction_(p) {
  const days = Math.max(1, Math.min(14, +p.days || 1)), now = new Date();
  const fromDay = wtrDay_(new Date(now.getTime() - (days + 1) * 864e5)), toDay = wtrDay_(now), fromAt = now.getTime() - days * 864e5;
  WTR_T = { _: Date.now() }; WTR_T0 = Date.now();
  const G = wtrGather_(fromDay, toDay, fromAt);
  const T = wtpTable_(false);
  const people = wtrPeople_({ extra: true }).filter(function (x) { return !p.pic || x.pic.toLowerCase() === wtS_(p.pic).toLowerCase(); });
  const PEND = wtdyPendMerge_(wtdyPendExt_(p.pend), wtdyPend_(T));
  const src = wteSrcMap_();
  const out = { ok: true, v: WTDY.VER, from: fromDay, to: toDay, days: days, total: { kh: G.kh.length, tb: G.tb.length, kq: G.kq.length }, people: [] };
  people.forEach(function (pp) {
    const R = { pic: pp.pic, line: pp.line, mail: pp.mail, kq: [], pend: [], kh: [], tb: [] };
    const SK = ((typeof p.skip === 'string' ? wtJson_(p.skip, {}) : p.skip) || {})[wtS_(pp.mail).split('@')[0].toLowerCase()] || {};   // 28/12/2026: số gói người này đã nhận ở các email trước (GitHub đọc hộp Đã gửi) ⇒ bỏ TRƯỚC khi cắt theo MAX
    const inPend = {}; PEND.forEach(function (x) { inPend[wtBare_(x.no)] = 1; });
    ['kq', 'kh', 'tb'].forEach(function (st) {
      const seen = {}; (SK[st] || []).forEach(function (n) { seen[wtBare_(n)] = 1; });
      G[st].forEach(function (it) {
        if (seen[it.bare]) return;
        const sc = wtrScope_(pp, it); if (!sc) return;
        if (st === 'tb') { const od = wtDateOf_(it.open); if (od && od < toDay) return; if (inPend[it.bare]) return; }   // đã đóng thầu / NPP của MMH đã dự (phần 2) ⇒ không vào Hồ sơ mời thầu mới
        const rel = wtrGhim_(pp, it, sc, wtaRel_(it, pp.line, G.B)); if (!rel) return;
        const E = wtaEvid_(rel);
        E.goods = E.goods.filter(function (g) { return !WTDY.NOT.test(wtS_(g.name)); });
        E.doc = E.doc.filter(function (d) { return !WTDY.NOT.test(wtS_(d.item || d.snip)); });
        if (!E.goods.length && !E.doc.length) return;
        if (st === 'kq' && !E.goods.length) return;   // v1.1 (04/12/2026, người dùng: "chưa đọc được gì thì không gửi"): kết quả chỉ vào email khi đã tải + đọc Danh sách hàng hóa
        seen[it.bare] = 1;
        R[st].push(wtdyPkg_(st, it, sc, pp, E, T, src[wtBare_(it.no)] || {}));
      });
      R[st].sort(function (a, b) { return (b.scope === 'cust' ? 1 : 0) - (a.scope === 'cust' ? 1 : 0) || (b.usd || 0) - (a.usd || 0) || String(b.day).localeCompare(String(a.day)); });
      R[st] = R[st].slice(0, WTDY.MAX[st]);
    });
    R.pend = PEND.filter(function (x) { return x.pics.indexOf(pp.pic.toLowerCase()) >= 0; }).slice(0, WTDY.MAX.pend);
    out.people.push(R);
  });
  out.ms = Date.now() - WTR_T0;
  return out;
}

/** 1 gói ⇒ dữ liệu gọn cho email */
function wtdyPkg_(st, it, sc, pp, E, T, src) {
  const o = { stage: st, no: it.no, day: it.day, inv: wtS_(it.inv), name: wtS_(it.name).slice(0, 200), prov: it.prov, scope: sc, why: sc === 'cust' ? wtcWhy_(pp, it) : '',
    price: it.price || 0, open: it.open ? wtS_(it.open).slice(0, 16) : '', winner: wtS_(it.winner || '').split(/\s+-\s+/)[0].slice(0, 90), win: it.win || 0,
    grp: E.grp, page: src.page || '', doc: wtaDocUrl_(E) || src.hsmt || '', lines: [], usd: 0, usdMmh: 0 };
  if (st === 'kq' && E.goods.length) {
    // 22/12/2026 (người dùng: ghi rõ mặt hàng trúng, mã, số lượng): hàng MANI / NPP của MMH trúng lên trước
    E.goods.slice().sort(function (a, b) { return (b.mani ? 2 : wtrNpp_(b.win) ? 1 : 0) - (a.mani ? 2 : wtrNpp_(a.win) ? 1 : 0); }).slice(0, 40).forEach(function (g) {
      const e = wtpEst_(T, typeof g.high === 'string' ? g.high : g.grp, g.name, '', g.unit, g.qty, g.brand);
      const npp = wtrNpp_(g.win), mine = !!(g.mani || npp);
      o.usd += e.usd || 0; if (mine) o.usdMmh += e.usd || 0;
      if (o.lines.length < WTDY.LINES) o.lines.push({ t: wtS_(g.name).slice(0, 140), ma: wtS_(g.ma).slice(0, 60), grp: wtS_(g.grp), brand: [wtS_(g.brand), wtS_(g.maker)].filter(String).join(' / ').slice(0, 60),
        qty: wtpNum_(g.qty), unit: wtS_(g.unit), price: wtpNum_(g.price), amt: wtpNum_(g.amt), win: wtS_(g.win).slice(0, 80), mani: !!g.mani, npp: npp, usd: e.usd || 0, pcs: e.pcs || 0 });
    });
    const fh = [].concat.apply([], (it.hits || []).map(function (h) { return h.files || []; })).filter(function (f) { return f && f.url && /hàng hóa|hàng hoá/i.test(wtS_(f.kind) + ' ' + wtS_(f.name)); })[0];
    o.goodsUrl = fh ? fh.url : ''; if (!o.doc) o.doc = o.goodsUrl;
  } else {
    E.doc.slice(0, 40).forEach(function (d) {
      const q = wtqyOf_(d), code = typeof d.high === 'string' ? d.high : '';   // 21/12/2026: SL từ danh mục đầy đủ khi có (MMH_WatchQty.gs)
      const e = wtpEst_(T, code || d.grp, d.item || d.snip, '', q.unit, q.qty, d.snip);
      o.usd += e.usd || 0;
      if (o.lines.length < WTDY.LINES) o.lines.push({ t: wtS_(d.item || d.snip).slice(0, 140), grp: wtS_(d.grp), code: code, snip: wtS_(d.snip).replace(/\s+/g, ' ').slice(0, 400),
        ctx: [wtS_(d.p), wtS_(d.n)].join(' ').replace(/\s+/g, ' ').slice(0, 400), qty: q.qty, unit: q.unit, price: q.price, amt: q.amt, usd: e.usd || 0, pcs: e.pcs || 0, file: wtS_(d.file), url: wtS_(d.url) });
    });
  }
  o.plan = Math.round(o.lines.reduce(function (a, l) { return a + (l.amt || 0); }, 0));
  // thời gian thực hiện hợp đồng (tháng) + ngày phê duyệt KQ — từ trang gói đã tải ⇒ email chia doanh số theo FY
  (it.hits || []).forEach(function (h) {
    const I = h.info || {}, F = I.fields || {}, Kf = I.kqFields || {};
    const g = function (k) { return wtS_(Kf[k] || F[k]); };
    if (!o.dur) o.dur = +wtdMonths_(g('Thời gian thực hiện gói thầu') || g('Thời gian thực hiện hợp đồng') || g('Thời gian thực hiện')) || 0;
    if (!o.appr) o.appr = wtS_(g('Ngày phê duyệt')).slice(0, 16);
  });
  o.usd = Math.round(o.usd); o.usdMmh = Math.round(o.usdMmh);
  return o;
}

/** dòng bảng HSMT / QĐ KHLCNT "12 | Dao … | Cái | 2.400 | 150.000 | 360.000.000" ⇒ { unit, qty, price (đơn giá kế hoạch), amt (thành tiền) }
 *  ô đơn vị ⇒ số đầu tiên sau nó = SL; số sau nữa ≥ 1.000 = đơn giá; số tiếp = thành tiền (≈ SL × đơn giá). Không có ô đơn vị ⇒ chỉ đọc được nếu có đủ SL + đơn giá. */
function wtdyQty_(snip) {
  const c = wtS_(snip).split('|').map(function (x) { return x.trim(); });
  const isN = function (s) { return /^\d[\d.,]*$/.test(s) && wtpNum_(s) > 0; };
  for (let i = 0; i < c.length; i++) {
    if (!WTDY.UNIT.test(c[i])) continue;
    const nums = []; for (let j = i + 1; j < c.length && nums.length < 3; j++) if (isN(c[j])) nums.push(wtpNum_(c[j]));
    let qty = nums[0] || 0, price = 0, amt = 0;
    if (!qty && i > 1 && isN(c[i - 1])) qty = wtpNum_(c[i - 1]);
    if (nums[1] >= 1000) price = nums[1];
    if (nums[2] >= 1000) amt = nums[2];
    if (qty && price && !amt) amt = qty * price;
    if (qty && amt && !price) price = amt / qty;
    // ô thành tiền ≈ SL × đơn giá: nếu lệch quá 5 lần thì không tin đơn giá
    if (qty && price && amt && (amt / (qty * price) > 5 || qty * price / amt > 5)) { price = 0; amt = 0; }
    return { unit: c[i], qty: qty, price: price, amt: amt };
  }
  return { unit: '', qty: 0, price: 0, amt: 0 };
}

/** gói NPP Hùng Vĩ / iCare đang chờ kết quả — GitHub gửi kèm (file thầu NPP ▸ winMap + trạng thái thư mở thầu), máy chủ chia PIC theo địa bàn */
function wtdyPendExt_(raw) {
  const L = Array.isArray(raw) ? raw : (wtJson_(wtS_(raw), []) || []);
  return L.map(function (x) {
    const prov = wtS_(x.prov), pics = wtrSurgTo_(prov, wtS_(x.inv), wtS_(x.name)).map(function (q) { return q.toLowerCase(); });
    return { stage: 'pend', no: wtS_(x.no), inv: wtS_(x.inv), name: wtS_(x.name).slice(0, 200), prov: prov, spec: 'Nhãn khoa', grp: [], pics: pics, npp: [].concat(x.npp || []),
      lots: (x.lots || []).slice(0, WTDY.LINES), bid: +x.bid || 0, usd: +x.usd || 0, dur: +x.dur || 0, first: '', opened: wtS_(x.opened), page: wtS_(x.page), src: 'npp' };
  });
}
function wtdyPendMerge_(a, b) {
  const seen = {}, out = [];
  a.concat(b).forEach(function (x) { const k = wtBare_(x.no); if (!k || seen[k]) return; seen[k] = 1; out.push(x); });
  return out.sort(function (x, y) { return (y.usd || 0) - (x.usd || 0); });
}
/** Thông tin thầu MANI ② — phần NPP của MMH đang dự, chưa có kết quả ⇒ gom theo gói */
function wtdyPend_(T) {
  const out = {};
  try {
    const book = wtbkBook_(), sh = wtbkTab_(book, 'npp'), R = wtbkOld_(sh, WTBK.HEAD.npp).rows;
    Object.keys(R).forEach(function (k) {
      const r = R[k]; if (wtS_(r['Kết quả']) !== 'Pending') return;
      const no = wtS_(r['Số TBMT']); if (!no) return;
      const b = wtBare_(no);
      const P = out[b] = out[b] || { stage: 'pend', no: no, inv: wtS_(r['Chủ đầu tư']), name: wtS_(r['Tên gói thầu']).slice(0, 200), prov: wtS_(r['Tỉnh thành']),
        spec: wtS_(r['Chuyên khoa']), grp: [], pics: [], npp: [], lots: [], bid: 0, usd: 0, first: wtS_(r['Lần đầu thấy']).slice(0, 10), page: wtS_(r['Trang gói']) };
      wtS_(r['PIC phụ trách']).split(/\s*[,;·]\s*/).forEach(function (x0) { wtrToOf_(x0.trim(), wtS_(r['Tỉnh thành']), wtS_(r['Chủ đầu tư']), wtS_(r['Tên gói thầu'])).forEach(function (x) { x = x.toLowerCase(); if (x && P.pics.indexOf(x) < 0) P.pics.push(x); }); });
      const g = wtbkGrpName_(r['Nhóm sản phẩm MMH']); if (g && P.grp.indexOf(g) < 0) P.grp.push(g);
      const n = wtS_(r['NPP của MMH']); if (n && P.npp.indexOf(n) < 0) P.npp.push(n);
      const bid = wtpNum_(r['Giá sau hiệu chỉnh / giảm giá (VND)']) || wtpNum_(r['Giá dự thầu (VND)']);
      P.bid += bid; P.usd += wtpNum_(r['Doanh số MMH nếu NPP trúng (USD, ước tính)']);
      if (P.lots.length < WTDY.LINES) P.lots.push({ lot: [wtS_(r['Mã phần/lô']), wtS_(r['Tên phần/lô'])].filter(String).join(' · ').slice(0, 120), npp: n, bid: bid,
        items: wtS_(r['Mặt hàng nhóm SP MMH trong phần']).slice(0, 200), usd: wtpNum_(r['Doanh số MMH nếu NPP trúng (USD, ước tính)']) });
    });
  } catch (e) { Logger.log('wtdyPend_: ' + e.message); }
  return Object.keys(out).map(function (b) { const x = out[b]; x.bid = Math.round(x.bid); x.usd = Math.round(x.usd); return x; })
    .sort(function (a, b) { return (b.usd || 0) - (a.usd || 0) || String(b.first).localeCompare(String(a.first)); });
}
