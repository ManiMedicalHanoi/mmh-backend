/**
 * MMH SOCIAL PULSE · BÁO CÁO TRỰC QUAN (file HTML đính kèm email tuần / tháng) · v1.8 · 28/12/2026
 * spRptViz_(R, data, hist, dg) ⇒ 1 file HTML tự chứa: biểu đồ + biểu tượng là SVG vẽ từ số liệu, KHÔNG JavaScript, không tải gì từ mạng
 * ⇒ mở được khi xem trước trong Outlook / iPhone (các nơi này chặn JavaScript), in ra giấy được.
 *   R    = spRptRange_()           data = spRptData_()
 *   hist = ≤ 4 kỳ, cũ ⇒ mới, phần tử cuối = kỳ này, từ spRptHist_ (lượt xem, tương tác kỳ cũ = số đã gửi; null = chưa có):
 *          { nhan, so_bai, luot_xem, tuong_tac, theo_doi_moi, khach_moi, tra_loi_15p, chi_phi, ket_qua }
 */
var SPZ = { NAVY: '#2C4A5E', INK: '#232C36', MUT: '#4F5B68', STEEL: '#5A84A6', LINEB: '#BCD4E6', LINE: '#E0E3E6', PALE: '#D6E2E9', CREAM: '#FFF8EC', CREAML: '#F0D58A', OK: '#2F6F66', BAD: '#97513D', LOGO: 'data:image/png;base64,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' };

/* biểu tượng vẽ sẵn (kiểu Lucide, lưới 24, nét 1.75) */
var SPZ_IC = {
  bai: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  xem: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  theo: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M19 8v6M16 11h6"/>',
  tin: '<path d="M21 12a8 8 0 0 1-8 8H4l1.8-3.2A8 8 0 1 1 21 12z"/><path d="M9 11h7M9 14.5h4"/>',
  dich: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  tien: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 10v4M18 10v4"/>',
  chuy: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.01"/>',
  gio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  hop: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  loa: '<path d="M3 10v4h4l9 5V5l-9 5zM20 9.5a4 4 0 0 1 0 5"/>',
  bang: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 4v16"/>'
};
function spzIc_(k, s) { s = s || 20; return '<svg class="ic" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SPZ_IC[k] + '</svg>'; }

function spzE_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function spzN_(n) { return n == null ? 'chưa có' : String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function spzD_(x, d) { const p = Math.pow(10, d == null ? 1 : d); return String(Math.round(x * p) / p).replace('.', ','); }
function spzK_(n) { if (n == null) return 'chưa có'; n = Number(n) || 0; return n >= 1e6 ? spzD_(n / 1e6, 1) + ' tr' : n >= 1e5 ? spzN_(n / 1000) + ' k' : spzN_(n); }
/* thay đổi bằng lời: số nhỏ (< 30) ⇒ ghi chênh lệch thật; tăng ≥ 3 lần ⇒ "gấp n lần"; còn lại ⇒ % */
function spzCh_(a, b) {
  if (a == null || b == null) return { t: '', s: 0 };
  const d = a - b, s = d > 0 ? 1 : d < 0 ? -1 : 0;
  if (!s) return { t: 'không đổi', s: 0 };
  if (Math.max(a, b) < 30) return { t: (s > 0 ? 'tăng ' : 'giảm ') + spzN_(Math.abs(d)), s: s };
  if (b >= 1 && a / b >= 3) return { t: 'gấp ' + spzD_(a / b, 1) + ' lần', s: s };
  return { t: b ? (s > 0 ? 'tăng ' : 'giảm ') + spzN_(Math.abs(d) * 100 / b) + '%' : 'mới có', s: s };
}
/* dir: 1 = tăng là tốt · -1 = tăng là xấu · 0 = không đánh giá (vd. chi phí) */
function spzChHtml_(a, b, dir) {
  const c = spzCh_(a, b); if (!c.t) return '';
  const g = !dir || !c.s ? '' : c.s * dir > 0 ? ' ok' : ' bad';
  const ar = c.s ? '<svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" d="' + (c.s > 0 ? 'M5 1l4.5 8h-9z' : 'M5 9L.5 1h9z') + '"/></svg> ' : '';
  return '<b class="ch' + g + '">' + ar + c.t + '</b>';
}
/* tên bài gọn: bỏ emoji, cắt ở ranh giới từ */
function spzT_(s, n) {
  s = String(s || '').replace(/[\uD800-\uDFFF\u2190-\u21FF\u2300-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/g, '').replace(/\s+/g, ' ').trim().replace(/^[|·\-\s]+/, '');
  if (s.length <= n) return s;
  return s.slice(0, n + 1).replace(/\s+\S*$/, '').replace(/[|,.:;“"\-–\s]+$/, '') + '…';
}

/* cột nhỏ theo kỳ: kỳ này đậm, kỳ trước nhạt; ghi số trên mọi cột (không cần trục) */
function spzCols_(vals, labs, f, h) {
  const W = 200, H = h || 74, base = H - 15, top = 14, n = vals.length, sl = W / n, bw = 24, mx = Math.max.apply(null, vals.map(function (v) { return v || 0; }).concat([1]));
  return '<svg class="cols" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + spzE_(labs.map(function (l, i) { return l + ': ' + f(vals[i]); }).join('; ')) + '">' +
    '<line x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '" stroke="' + SPZ.LINE + '"/>' + vals.map(function (v, i) {
      const x = sl * i + (sl - bw) / 2, hh = v ? Math.max(2, (v / mx) * (base - top)) : 0, y = base - hh, r = Math.min(4, hh), me = i === n - 1;
      return '<g><title>' + spzE_(labs[i] + ': ' + f(v)) + '</title><rect x="' + sl * i + '" y="0" width="' + sl + '" height="' + H + '" fill="transparent"/>' +
        (hh ? '<path fill="' + (me ? SPZ.STEEL : SPZ.LINEB) + '" d="M' + x + ' ' + base + 'V' + (y + r) + 'q0 -' + r + ' ' + r + ' -' + r + 'h' + (bw - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + base + 'z"/>' : '') +
        '<text x="' + (x + bw / 2) + '" y="' + (y - 4) + '" class="v' + (me ? ' me' : '') + '">' + f(v) + '</text><text x="' + (x + bw / 2) + '" y="' + (H - 3) + '" class="l' + (me ? ' me' : '') + '">' + spzE_(labs[i]) + '</text></g>';
    }).join('') + '</svg>';
}
/* thanh ngang: rows = [{ t: nhãn html, v, s: chữ số, n: ghi chú, title }] */
function spzBars_(rows, wide) {
  const mx = Math.max.apply(null, rows.map(function (r) { return r.v || 0; }).concat([1]));
  return '<div class="bars' + (wide ? ' wide' : '') + '">' + rows.map(function (r) {
    return '<div class="br" title="' + spzE_(r.title || '') + '"><div class="bt">' + r.t + '</div><div class="bx"><i style="width:' + Math.max(1, r.v / mx * 100).toFixed(1) + '%"></i><b>' + (r.s || spzN_(r.v)) + '</b></div>' + (r.n ? '<div class="bn">' + r.n + '</div>' : '') + '</div>';
  }).join('') + '</div>';
}
function spzTop_(o, n) { return Object.keys(o || {}).map(function (k) { return { t: spzE_(k), v: o[k] }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, n); }

function spRptViz_(R, data, hist, dg) {
  const MO = R.kind === 'month', ky = MO ? 'tháng' : 'tuần', Ky = MO ? 'Tháng' : 'Tuần', B = data.bai, Q = data.quang_cao, M = data.tin_nhan, T = data.trang;
  const cur = hist[hist.length - 1], pre = hist[hist.length - 2] || {}, labs = hist.map(function (h) { return h.nhan; }), ser = function (k) { return hist.map(function (h) { return h[k]; }); };
  const cpr = hist.map(function (h) { return h.ket_qua ? h.chi_phi / h.ket_qua : 0; }), c0 = cpr[cpr.length - 1], c1 = cpr[cpr.length - 2];
  const d10 = function (d) { return d.slice(8, 10) + '/' + d.slice(5, 7); }, y4 = R.to.slice(0, 4);

  const todo = spRptTodo_(data, dg), den = data.trang_thieu ? 'Người theo dõi mới tính đến ngày ' + d10(data.trang_den) + ' ở ' + ky + ' này và cùng số ngày ở các ' + ky + ' trước, vì Meta chưa trả đủ số của ngày cuối kỳ. ' : '';

  const tile = function (ic, lb, k, dir, f, unit) {
    return '<section class="tile"><div class="th">' + spzIc_(ic) + '<span>' + lb + '</span></div><div class="big">' + (f || spzN_)(cur[k]) + (unit ? '<small> ' + unit + '</small>' : '') + '</div>' +
      '<div class="cmp">' + spzChHtml_(cur[k], pre[k], dir) + ' <span>' + Ky + ' trước ' + (f || spzN_)(pre[k]) + '</span></div>' + spzCols_(ser(k), labs, spzK_) + '</section>';
  };
  const h2 = function (ic, t, sub) { return '<h2>' + spzIc_(ic, 22) + '<span>' + t + '</span></h2>' + (sub ? '<p class="sub">' + sub + '</p>' : ''); };

  const none = '<p class="sub">Chưa có số liệu trong ' + ky + '.</p>', barsOr = function (o) { const t = spzTop_(o, 4); return t.length ? spzBars_(t) : none; };
  const posts = B.top.map(function (x) { return { t: '<span class="d">' + spzE_(x.ngay) + '</span> ' + spzE_(spzT_(x.noi_dung, 92)), v: x.luot_xem, title: spzT_(x.noi_dung, 200),
    n: spzE_(x.trang) + ' · tương tác ' + spzD_(x.ty_le_tuong_tac, 1) + '%' + (x.quang_cao ? ' · có quảng cáo' : '') }; });
  const pages = Object.keys(T).map(function (id) { const p = B.theo_trang[id]; return '<tr><td>' + spzE_(T[id].ten) + '</td><td>' + spzN_(p.so_bai[0]) + '</td><td>' + spzN_(p.luot_xem[0]) + '</td><td>' + (p.luot_xem[0] ? spzD_(p.tuong_tac[0] / p.luot_xem[0] * 100, 1) + '%' : 'chưa có') + '</td><td>' + spzN_(T[id].theo_doi) + (T[id].theo_doi_moi[0] ? ' (+' + spzN_(T[id].theo_doi_moi[0]) + ')' : '') + '</td></tr>'; }).join('');
  const camps = Q.chien_dich.map(function (c) { return '<tr><td>' + spzE_(c.ten) + '</td><td>' + spzN_(c.chi_phi) + '</td><td>' + spzN_(c.ket_qua) + '</td><td>' + (c.ket_qua ? spzN_(c.chi_phi / c.ket_qua) : 'chưa có') + '</td><td>' + spzN_(c.tiep_can) + '</td><td>' + (c.mir == null ? 'chưa có' : spzD_(c.mir, 2) + '%') + '</td></tr>'; }).join('');
  const tl = cur.tra_loi_15p;

  const full = [['Bài đăng', 'so_bai'], ['Lượt xem các bài', 'luot_xem'], ['Tương tác với bài', 'tuong_tac'], ['Người theo dõi mới', 'theo_doi_moi'], ['Khách nhắn tin lần đầu', 'khach_moi'], ['Trả lời trong 15 phút (%)', 'tra_loi_15p'], ['Chi phí quảng cáo (đ)', 'chi_phi'], ['Kết quả quảng cáo', 'ket_qua']];
  const ftab = '<table><thead><tr><th>Chỉ số</th>' + labs.slice().reverse().map(function (l) { return '<th>' + (MO ? '' : 'Từ ') + spzE_(l) + '</th>'; }).join('') + '</tr></thead><tbody>' + full.map(function (r) { return '<tr><td>' + r[0] + '</td>' + ser(r[1]).reverse().map(function (v) { return '<td>' + spzN_(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
    '<tr><td>Chi phí mỗi kết quả (đ)</td>' + cpr.slice().reverse().map(function (v) { return '<td>' + (v ? spzN_(v) : 'chưa có') + '</td>'; }).join('') + '</tr></tbody></table>';

  const css = '*{box-sizing:border-box}body{margin:0;background:#fff;color:' + SPZ.INK + ';font:15px/1.5 Aptos,"Segoe UI",Inter,Arial,sans-serif;-webkit-text-size-adjust:100%}' +
    '.w{max-width:1040px;margin:0 auto;padding:22px 24px 34px}.hd{display:flex;justify-content:space-between;align-items:center;gap:16px;border-bottom:1px solid ' + SPZ.LINEB + ';padding-bottom:14px}' +
    'h1{font-size:25px;line-height:1.25;margin:0;color:' + SPZ.NAVY + ';text-transform:uppercase}.hd p{margin:2px 0 0;color:' + SPZ.MUT + '}.hd img{height:30px;flex:none}' +
    '.lead{font-size:18px;line-height:1.5;color:' + SPZ.NAVY + ';margin:18px 0 16px;max-width:none}' +
    '.todo{background:' + SPZ.CREAM + ';border:1px solid ' + SPZ.CREAML + ';border-radius:10px;padding:13px 18px;margin:0 0 20px}.todo h2{font-size:15px;margin:0 0 4px}.todo ul{margin:0;padding-left:19px}.todo li{margin:3px 0}' +
    '.g3{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:14px}.g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:8px 34px}.g2>*{min-width:0;break-inside:avoid}h2,h3,.sub{break-after:avoid}' +
    '.tile{border:1px solid ' + SPZ.LINEB + ';border-radius:10px;padding:14px 16px 10px;break-inside:avoid}.th{display:flex;align-items:center;gap:8px;color:' + SPZ.MUT + ';font-size:14px}.ic{color:' + SPZ.STEEL + ';flex:none}' +
    '.big{font-size:30px;font-weight:700;line-height:1.2;color:' + SPZ.NAVY + ';margin-top:4px}.big small{font-size:15px;font-weight:400;color:' + SPZ.MUT + '}.cmp{font-size:13.5px;color:' + SPZ.MUT + ';margin-bottom:8px}.cmp span{margin-left:6px}.ch{color:' + SPZ.INK + ';white-space:nowrap}.ch.ok{color:' + SPZ.OK + '}.ch.bad{color:' + SPZ.BAD + '}' +
    '.cols{display:block;width:100%;max-width:300px;height:auto}.cols text{font-size:9.5px;text-anchor:middle;fill:' + SPZ.MUT + '}.cols .me{font-weight:700;fill:' + SPZ.NAVY + '}' +
    'h2{display:flex;align-items:center;gap:9px;font-size:18px;line-height:1.3;color:' + SPZ.NAVY + ';margin:32px 0 6px}h3{font-size:14.5px;color:' + SPZ.NAVY + ';margin:14px 0 6px}.sub{color:' + SPZ.MUT + ';margin:0 0 10px;font-size:14px}' +
    '.br{margin:0 0 11px;break-inside:avoid}.bt{font-size:14px;line-height:1.4}.bt .d{color:' + SPZ.MUT + ';font-variant-numeric:tabular-nums}.bx{display:flex;align-items:center;gap:8px;margin-top:3px;padding-right:56px}.bx i{display:block;height:13px;min-width:3px;background:' + SPZ.STEEL + ';border-radius:0 4px 4px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.bx b{font-size:13.5px;margin-right:-56px;white-space:nowrap}.bn{font-size:12.5px;color:' + SPZ.MUT + '}' +
    '.meter{height:14px;background:' + SPZ.PALE + ';border-radius:4px;overflow:hidden;margin:6px 0 6px}.meter i{display:block;height:100%;background:' + SPZ.STEEL + '}' +
    '.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th{background:' + SPZ.PALE + ';color:' + SPZ.NAVY + ';font-size:13px;text-align:right;padding:7px 10px;border-bottom:1px solid ' + SPZ.STEEL + '}td{text-align:right;padding:7px 10px;border-bottom:1px solid ' + SPZ.LINE + ';font-variant-numeric:tabular-nums}th:first-child,td:first-child{text-align:left}td:first-child{font-weight:600}' +
    '.ft{margin-top:26px;border-top:1px solid ' + SPZ.LINEB + ';padding-top:12px;color:' + SPZ.MUT + ';font-size:13px}.ft p{margin:0 0 6px}a{color:#3A72A6}' +
    '@media(max-width:620px){.w{padding:16px 15px 26px}h1{font-size:20px}.lead{font-size:16.5px}.hd img{height:24px}th,td{padding:7px 7px;font-size:13px}td:first-child{min-width:132px}.g3{grid-template-columns:1fr 1fr;gap:10px}.tile{padding:11px 11px 8px}.big{font-size:22px}.cmp span{display:block;margin:0}.cols text{font-size:12px}}@media print{.w{padding:0;max-width:none}.g3{grid-template-columns:repeat(3,1fr)}.tile,.meter i,.meter,.todo,th{-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{size:A4;margin:12mm}}';

  return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MMH Social Pulse · Báo cáo ' + spzE_(R.label) + '</title><style>' + css + '</style></head><body><div class="w">' +
    '<div class="hd"><div><h1>Báo cáo ' + ky + ' ' + (MO ? R.from.slice(5, 7) + '/' + y4 : d10(R.from) + ' - ' + d10(R.to) + '/' + y4) + '</h1><p>MMH Social Pulse · Trang Facebook MANI Dental và MANI Ophthalmic</p></div>' + (SPZ.LOGO ? '<img alt="MANI" src="' + SPZ.LOGO + '">' : '') + '</div>' +
    '<p class="lead">' + spzE_(spRptLead_(R, data, hist)) + '</p>' +
    (todo.length ? '<div class="todo"><h2>' + spzIc_('chuy') + '<span>Cần xử lý</span></h2><ul>' + todo.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>' : '') +
    '<div class="g3">' + tile('bai', 'Bài đăng', 'so_bai', 1) + tile('xem', 'Lượt xem các bài', 'luot_xem', 1) + tile('theo', 'Người theo dõi mới', 'theo_doi_moi', 1) +
      tile('tin', 'Khách nhắn tin lần đầu', 'khach_moi', 1) + tile('tien', 'Chi phí quảng cáo', 'chi_phi', 0, spzN_, 'đ') + tile('dich', 'Kết quả quảng cáo', 'ket_qua', 1) + '</div>' +
    h2('bai', 'Bài đăng', B.top.length + ' bài nhiều lượt xem nhất trong ' + spzN_(B.so_bai[0]) + ' bài của ' + ky + '. Độ dài thanh là số lượt xem.') + (posts.length ? spzBars_(posts, true) : none) +
      '<div class="tw"><table><thead><tr><th>Trang</th><th>Bài đăng</th><th>Lượt xem</th><th>Tỷ lệ tương tác</th><th>Người theo dõi</th></tr></thead><tbody>' + pages + '</tbody></table></div>' +
    h2('tin', 'Tin nhắn khách hàng', spzN_(M.cuoc[0]) + ' cuộc trò chuyện có khách nhắn trong ' + ky + ', ' + ky + ' trước ' + spzN_(M.cuoc[1]) + '. Khách có ý định mua: ' + spzN_(M.quan_tam_mua[0]) + ', ' + ky + ' trước ' + spzN_(M.quan_tam_mua[1]) + '.') + '<div class="g2">' +
      '<div><h3>Sản phẩm được hỏi (số cuộc trò chuyện)</h3>' + barsOr(M.san_pham) + '</div><div><h3>Nội dung khách quan tâm (số cuộc trò chuyện)</h3>' + barsOr(M.khia_canh) + '</div></div>' +
      (tl != null ? '<h3>' + tl + '% cuộc trò chuyện được trả lời lần đầu trong 15 phút' + (pre.tra_loi_15p != null ? ', ' + ky + ' trước ' + pre.tra_loi_15p + '%' : '') + '</h3><div class="meter" role="img" aria-label="' + tl + '%"><i style="width:' + tl + '%"></i></div>' : '') +
    (cur.chi_phi ? h2('loa', 'Quảng cáo') + '<div class="g2"><div><h3>Chi phí mỗi kết quả (đ), càng thấp càng tốt</h3>' + spzCols_(cpr, labs, spzN_, 100) + '</div><div><h3>So với ' + ky + ' trước</h3><p style="margin:0 0 6px">Chi phí mỗi kết quả: ' + (c0 && c1 ? spzChHtml_(c0, c1, -1) : 'chưa đủ số để so') + '.</p><p style="margin:0">MIR (kết quả chia cho người tiếp cận): ' + (Q.mir[0] == null ? 'chưa có' : spzD_(Q.mir[0], 2) + '%') + (Q.mir[1] == null ? '' : ', ' + ky + ' trước ' + spzD_(Q.mir[1], 2) + '%') + '.</p></div></div>' +
      (!camps ? '' : '<div class="tw" style="margin-top:12px"><table><thead><tr><th>Chiến dịch</th><th>Chi phí (đ)</th><th>Kết quả</th><th>Chi phí / kết quả</th><th>Tiếp cận</th><th>MIR</th></tr></thead><tbody>' + camps + '</tbody></table></div>') : '') +
    h2('bang', 'Số liệu ' + hist.length + ' ' + ky + ' gần nhất') + '<div class="tw">' + ftab + '</div>' +
    '<div class="ft"><p>Lượt xem và tương tác với bài của các ' + ky + ' trước là số tại thời điểm gửi báo cáo ' + ky + ' đó, vì hai số này còn tăng sau ngày gửi. ' + den + '</p><p>Xem từng bài, từng cuộc trò chuyện trên ứng dụng <a href="https://manimedicalhanoi.github.io/MMH-Social-Pulse/#v=sum">MMH Social Pulse</a>. Nguồn: Meta.</p></div>' +
    '</div></body></html>';
}
