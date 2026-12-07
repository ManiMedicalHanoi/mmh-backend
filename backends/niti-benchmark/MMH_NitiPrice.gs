/**
 * MMH — Competitor Benchmark: giá bán lẻ trâm NiTi quét từ shop nha khoa VN (07/12/2026, người dùng yêu cầu: "quá ít dữ liệu giá")
 * Nguồn quét (tools/price/scan*.mjs trên GitHub): 49p.vn · sannhakhoa.vn · nhakhoamall.com · dentaluck.com.vn · thienminhdental.com · vietnha.vn.
 * Giá = giá đang bán (sau giảm) / vỉ; nhiều shop ⇒ J = trung bình, từng shop ghi ở cột R.
 * ?action=nbPrice&key=…&op=dry|run — dry: xem dòng nào sẽ đổi; run: sao lưu tab ẩn rồi ghi.
 *   Dòng đã có (khớp cột D + E) ⇒ ghi G, H, I, J, P, Q, R (giữ phần "Tiệt trùng…", "Nhập khẩu…").
 *   Dòng mới (không có tên riêng trong dữ liệu nhập khẩu) ⇒ thêm cuối bảng B, thị phần để trống.
 */
var NBP = { DATE: '2026-12-07',
  /* [Hãng (D), Tên (E), số cây / vỉ, đơn vị, [[shop, giá / vỉ, ghi chú]…]] */
  UPD: [
    ['VDW', 'Reciproc Blue', 4, 'Vỉ', [['49p.vn', 2255700, 'vỉ 4 trâm'], ['sannhakhoa.vn', 2265500, 'vỉ']]],
    ['Dentsply Sirona', 'WaveOne Gold', 3, 'Vỉ', [['dentaluck.com.vn', 1350000, ''], ['sannhakhoa.vn', 1431391, 'hộp 3 cái (shop ghi thêm lựa chọn vỉ 6)']]],
    ['FKG', 'R-Motion', 3, 'Vỉ', [['sannhakhoa.vn', 645000, 'shop ghi vỉ 3 cái']]],
    ['Dentsply Sirona', 'ProTaper Ultimate', 6, 'Vỉ', [['49p.vn', 1751400, 'vỉ 6']]],
    ['Neolix', 'Neoniti A1', 5, 'Vỉ', [['nhakhoamall.com', 1540000, 'vỉ 5'], ['thienminhdental.com', 1280000, 'Neoniti (Neolix)']]],
    ['FKG', 'Race Evo', 1, 'Cây', [['sannhakhoa.vn', 395000, 'bán lẻ từng cây']]],
    ['Micro-Mega', 'One Curve', 6, 'Hộp', [['sannhakhoa.vn', 1966100, 'hộp 6 cây'], ['dentaluck.com.vn', 1800000, '']]],
    ['Meta Biomed', 'Aurum Blue', 4, 'Vỉ', [['49p.vn', 748000, '']]],
    ['ROGIN', 'Super Flexi Files', 6, 'Vỉ', [['vnq10.vn', 299000, 'vỉ 6 (giá cũ trong file Retail price)'], ['sannhakhoa.vn', 289000, 'trâm máy dẻo Rogin vỉ 6'], ['nhakhoamall.com', 299000, 'Rogin Niti vỉ 6']]],
    ['Perfect (Shenzhen Perfect)', 'MG3', 6, 'Vỉ', [['49p.vn', 399000, 'MG3 Blue']]],
    ['Foshan Javo (SX: Dongguan Integrity)', 'S3 Blue', 6, 'Hộp', [['sannhakhoa.vn', 189000, 'File máy dẻo kháng gãy S3 Blue, hộp 6 cái']]],
    ['ROGIN', 'Sup-Taper · Entrance · Primary', 6, 'Vỉ', [['sannhakhoa.vn', 289000, 'Rogin SUP-TAPER vỉ 6 (Primary trẻ em cùng giá, vỉ 4)']]],
    ['Denco (Shenzhen Denco)', 'Pro-Flexi Files', 6, 'Vỉ', [['thienminhdental.com', 250000, 'shop không ghi số cây; vỉ 6 như các trâm cùng loại']]],
    ['VDW', 'VDW.ROTATE', 4, 'Vỉ', [['49p.vn', 1380000, 'vỉ 4 trâm (vỉ 3: 1.035.000)']]],
    ['Dentsply Sirona', 'ProTaper Gold', 6, 'Vỉ', [['sannhakhoa.vn', 1294482, 'vỉ 6 (giá niêm yết 1.320.900)'], ['vietnha.vn', 1300000, 'vỉ 6']]],
    ['Dentsply Sirona', 'ProTaper Universal', 6, 'Vỉ', [['49p.vn', 1387050, 'vỉ 6'], ['sannhakhoa.vn', 1373180, 'hộp 6'], ['dentaluck.com.vn', 1300000, 'Universal assorted SX-F3']]],
    ['Dentsply Sirona', 'ProTaper Next', 3, 'Vỉ', [['49p.vn', 1326150, 'vỉ 3'], ['sannhakhoa.vn', 1326150, 'hộp 3'], ['dentaluck.com.vn', 1300000, 'X1, X2, X3 vỉ 3']]],
    ['Perfect (Shenzhen Perfect)', 'MTF · TG6 · khác', 6, 'Vỉ', [['sannhakhoa.vn', 298750, 'Protaper MTF vỉ 6'], ['sannhakhoa.vn', 396900, 'Protaper Gold TG6 vỉ 6']]],
    ['Micro-Mega', 'One G · One Flare · 2Shape', 6, 'Hộp', [['sannhakhoa.vn', 1232000, '2Shape hộp 6']]],
    ['Coltene', 'HyFlex EDM', 3, 'Hộp', [['sannhakhoa.vn', 1770000, 'HyFlex EDM One, hộp 3']]],
    ['Coltene', 'HyFlex CM', 6, 'Hộp', [['sannhakhoa.vn', 1872000, 'HyFlex CM Pro, hộp 6 (giá niêm yết 2.149.000)']]],
    ['FKG', 'XP-endo Shaper', 3, 'Vỉ', [['sannhakhoa.vn', 2590000, 'vỉ 3 (cây lẻ 1.014.300)']]]
  ],
  /* [Mani, kiểu (C), Hãng, Tên, Nước, số cây, đơn vị, shops] — không có tên riêng trong dữ liệu nhập khẩu */
  ADD: [
    ['JIZAI', 'Rotary · NiTi · tạo đường trượt · chưa xác minh vô trùng', 'Dentsply Sirona', 'ProGlider', 'Thụy Sĩ', 3, 'Vỉ', [['sannhakhoa.vn', 1464556, 'vỉ 3']]],
    ['JIZAI', 'Rotary · NiTi · tạo đường trượt · chưa xác minh vô trùng', 'Dentsply Sirona', 'PathFile', 'Thụy Sĩ', 6, 'Vỉ', [['dentaluck.com.vn', 970000, 'vỉ 6']]],
    ['JIZAI', 'Rotary · NiTi xoắn (R-phase) · chưa xác minh vô trùng', 'Kerr (SybronEndo)', 'TF Adaptive', 'Mỹ', 6, 'Hộp', [['sannhakhoa.vn', 1072000, 'hộp 6']]],
    ['JIZAI', 'Rotary · NiTi · chưa xác minh vô trùng', 'Lusterdent', 'Pliancy (Total Solution · Blue)', 'Đài Loan', 6, 'Vỉ', [['sannhakhoa.vn', 450000, 'Pliancy vỉ'], ['nhakhoamall.com', 550000, 'Pliancy Blue vỉ 6, SX–F3']]],
    ['JIZAI', 'Rotary · NiTi · chưa xác minh vô trùng', 'Lusterdent', 'Protaper Count Down', 'Đài Loan', 6, 'Vỉ', [['sannhakhoa.vn', 450000, 'vỉ 6']]],
    ['JIZAI', 'Rotary · NiTi · chưa xác minh vô trùng', 'SOCO (Coxo)', 'SC-PLUS (Coxo Plus)', 'Trung Quốc', 6, 'Vỉ', [['sannhakhoa.vn', 415000, 'vỉ 6']]],
    ['JIZAI', 'Rotary · NiTi xử lý nhiệt (Blue) · chưa xác minh vô trùng', 'Perfect (Shenzhen Perfect)', 'S-Blue', 'Trung Quốc', 6, 'Vỉ', [['sannhakhoa.vn', 400000, 'vỉ']]],
    ['JIZAI', 'Rotary · NiTi xử lý nhiệt Gold · chưa xác minh vô trùng', 'Perfect (Shenzhen Perfect)', 'ET File Gold', 'Trung Quốc', 6, 'Vỉ', [['sannhakhoa.vn', 465000, 'vỉ']]],
    ['JIZAI', 'Rotary · NiTi · chưa xác minh vô trùng', 'Gavin', 'Rotary File Gavin', 'Trung Quốc', 6, 'Vỉ', [['sannhakhoa.vn', 250000, 'vỉ, 21 mm']]],
    ['JIZAI', 'Rotary · NiTi · chưa xác minh vô trùng', 'AppleDental', 'AppleDental Rotary 25 mm', 'Trung Quốc', 5, 'Vỉ', [['sannhakhoa.vn', 250000, 'vỉ 5 cái']]],
    ['JIZAI', 'Rotary · NiTi · chưa xác minh vô trùng', '(không ghi hãng)', 'SX-F3 (hàng Trung Quốc)', 'Trung Quốc', 6, 'Vỉ', [['dentaluck.com.vn', 290000, 'vỉ 6 (giá niêm yết 350.000)']]],
    ['JIZAI', 'Rotary · NiTi · chưa xác minh vô trùng', 'SANI', 'Blue Storm', 'Trung Quốc', '', 'Vỉ', [['thienminhdental.com', 350000, 'shop không ghi số cây']]]
  ] };

function nbpVnd_(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function nbpAvg_(s) { return Math.round(s.reduce(function (a, x) { return a + x[1]; }, 0) / s.length); }
function nbpTxt_(s) {
  return 'Giá bán lẻ (quét shop VN ' + NBP.DATE.split('-').reverse().join('/') + '): ' +
    s.map(function (x) { return x[0] + ' ' + nbpVnd_(x[1]) + ' đ' + (x[2] ? ' (' + x[2] + ')' : ''); }).join('; ') +
    (s.length > 1 ? ' ⇒ cột J = trung bình ' + nbpVnd_(nbpAvg_(s)) + ' đ' : '');
}
function nbpKey_(d, e) { return (String(d) + '|' + String(e)).toLowerCase().replace(/\s+/g, ' ').trim(); }

function nbPrice_(p) {
  var op = p.op || 'dry', ss = nbSs_(), sh = ss.getSheetByName(NB.SHEET);
  var F = 14, L = 113, n = L - F + 1, V = sh.getRange(F, 1, n, 18).getValues();
  var idx = {}, last = F - 1;
  V.forEach(function (r, i) { if (r[3] !== '' || r[4] !== '') { idx[nbpKey_(r[3], r[4])] = i; last = F + i; } });
  var plan = [], miss = [];
  NBP.UPD.forEach(function (u) {
    var i = idx[nbpKey_(u[0], u[1])]; if (i == null) { miss.push(u[0] + ' · ' + u[1]); return; }
    var r = V[i], s = u[4], old = String(r[17] || '');
    old = old.replace(/^Giá bán lẻ[^·]*·\s*/, '').replace(/\s*·\s*https?:\/\/\S+\s*$/, '');
    plan.push({ row: F + i, set: { 7: (u[3] === 'Cây' ? 'Cây lẻ' : u[3] + ' ' + u[2] + ' cây'), 8: u[2], 9: u[3], 10: nbpAvg_(s),
      16: s.map(function (x) { return x[0]; }).filter(function (x, k, a) { return a.indexOf(x) === k; }).join(', '), 17: NBP.DATE,
      18: nbpTxt_(s) + ' · ' + old } });
  });
  var next = last + 1, add = [];
  NBP.ADD.forEach(function (a) {
    var i = idx[nbpKey_(a[2], a[3])], s = a[7];
    var row = [a[0], a[1], a[2], a[3], a[4], a[5] ? a[6] + ' ' + a[5] + ' cây' : a[6], a[5], a[6], nbpAvg_(s), '', '',
      s.map(function (x) { return x[0]; }).filter(function (x, k, aa) { return aa.indexOf(x) === k; }).join(', '), NBP.DATE,
      nbpTxt_(s) + ' · Không có tên riêng trong dữ liệu nhập khẩu 01/2025–05/2026 ⇒ chưa có thị phần · Tiệt trùng: chưa xác minh'];
    if (i != null) add.push({ row: F + i, vals: row }); else { if (next > L) return; add.push({ row: next++, vals: row }); }
  });
  if (op === 'dry') return { ok: true, op: op, last: last, miss: miss,
    upd: plan.map(function (x) { return x.row + ' ' + V[x.row - F][4] + ' ⇒ ' + x.set[8] + ' cây · ' + x.set[10]; }),
    add: add.map(function (x) { return x.row + ' ' + x.vals[3] + ' · ' + x.vals[8]; }) };
  if (op !== 'run') return { ok: false, code: 'OP' };
  if (miss.length && p.force !== '1') return { ok: false, code: 'MISS', miss: miss };
  var name = '_Backup Gia ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd-MM HH.mm');
  var bk = ss.insertSheet(name);
  bk.getRange(1, 1).setValue('Sao lưu A14:R113 trước khi ghi giá bán lẻ quét từ shop VN');
  bk.getRange(2, 1, n, 18).setValues(V); bk.hideSheet();
  plan.forEach(function (x) { Object.keys(x.set).forEach(function (c) { sh.getRange(x.row, Number(c)).setValue(x.set[c]); }); });
  add.forEach(function (x) {
    sh.getRange(x.row, 2, 1, 11).setValues([x.vals.slice(0, 11)]);
    sh.getRange(x.row, 16, 1, 3).setValues([x.vals.slice(11, 14)]);
  });
  sh.getRange(F, 10, n, 1).setNumberFormat('#,##0');
  SpreadsheetApp.flush();
  var chk = sh.getRange(F, 4, n, 16).getDisplayValues().filter(function (r) { return r[0]; })
    .map(function (r) { return r[0] + ' · ' + r[1] + ' | ' + r[6] + ' | ' + r[4] + ' | ' + r[9] + ' | ' + r[15]; });
  return { ok: true, op: op, backup: name, upd: plan.length, add: add.length, rows: chk };
}
