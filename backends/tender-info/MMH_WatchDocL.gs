/* ════════════════════════════════════════════════════════════════════
   MMH_WatchDocL.gs v1.2 (13/12/2026, người dùng: "gói chưa có kết quả thì trích ra bảng những phần có thể có sản phẩm MANI và số lượng bao nhiêu";
   "giá trúng ghi nhỏ dưới là giảm bao nhiêu % so với giá kế hoạch")
   botMarket op=docl ⇒ mọi gói có dòng danh mục hàng hóa Claude đã xác nhận trong hồ sơ (HSMT, QĐ phê duyệt KHLCNT — wteHitsBy_):
     ix[số gói] = [[nhóm SP, chuyên khoa, mặt hàng, ĐVT, SL, đơn giá kế hoạch, thành tiền, đánh giá cấu hình (ok|no|gen|''), mã MANI đáp ứng, tiêu đề phần / lô, loại tài liệu], …]
     rd = [số gói] đã đọc được chữ của tài liệu có danh mục hàng (KHLCNT, phạm vi cung cấp, yêu cầu kỹ thuật…) mà KHÔNG có hàng nhóm MMH (v1.1, 30/12/2026, người dùng:
          "một số gói bản chất không có dao, chỉ khâu nhưng hệ thống vẫn show ra") ⇒ app ẩn các gói này, gói chưa đọc được để riêng.
   Chỉ đọc. Bộ dựng app Tender Result (tools/kqtt/build3.mjs) gắn vào gói dữ liệu ⇒ app hiện bảng "Phần có thể có hàng MANI" + % giá trúng so giá kế hoạch.
   ════════════════════════════════════════════════════════════════════ */
const WTDL = { VER: '1.2', LINES: 40 };

function wtdlOut_(p) {
  const H = wteHitsBy_(), ix = {}, rd = []; let nPk = 0, nL = 0;
  Object.keys(H).forEach(function (b) {
    const L = [];
    H[b].forEach(function (d) {
      (d.hits || []).forEach(function (h) {
        if (L.length >= WTDL.LINES) return;
        const e = h.ev || null, q = wtqyOf_(h);   // 21/12/2026: ưu tiên SL của danh mục hàng hóa đầy đủ (MMH_WatchQty.gs)
        const qty = (e && +e.q) || q.qty || 0, pu = (e && +e.pu) || q.price || 0, amt = (e && +e.pt) || q.amt || (qty && pu ? qty * pu : 0);
        L.push([wtS_(h.grp).slice(0, 60), (h.spec || [])[0] || '', wtS_(h.item || h.snip).slice(0, 140), wtS_((e && e.u) || q.unit).slice(0, 20), qty, Math.round(pu), Math.round(amt),
          e ? wtS_(e.v) : '', e ? (e.c || []).slice(0, 4).join(', ') : '', wtS_(h.h).slice(0, 90), wtS_(d.kind).slice(0, 40), typeof h.high === 'string' ? h.high : '',   // [11] = mã nhóm SP (bộ dựng app xếp chuyên khoa)
          wtS_(h.snip).slice(0, 420), e && e.o ? wtS_(Array.isArray(e.o) ? e.o.join(', ') : e.o).slice(0, 60) : '', e && e.ql ? wtS_(Array.isArray(e.ql) ? e.ql.join(', ') : e.ql).slice(0, 80) : '', e ? wtS_(e.w).slice(0, 120) : '']);   // v1.2 (30/12/2026): [12] nguyên dòng hồ sơ (thông số) · [13] yêu cầu xuất xứ · [14] yêu cầu chất lượng · [15] lý do đánh giá
      });
    });
    if (L.length) { ix[b] = L; nPk++; nL += L.length; }
    else if (H[b].some(function (d) { const k = d.kind + ' ' + d.name; return d.len >= 600 && /^(Không có từ khoá|Claude: không phải)/.test(d.status) && WTI.KEEP_RE.test(k) && !(d.rev || []).length; }) && !H[b].some(function (d) { return (d.rev || []).length; })) rd.push(b);
  });
  const out = { ok: true, v: WTDL.VER, n: nPk, lines: nL, ix: ix, rd: rd };
  if (wtTrue_(p && p.all)) out.ia = wtiAll_(+p.maxR || 80);   // 14/12/2026: toàn bộ danh mục hàng hóa (MMH_WatchItems.gs)
  return out;
}
