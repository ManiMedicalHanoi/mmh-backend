// KQTT Hub — LẤY NGUỒN cho build1 / build2 (13/12/2026, người dùng: Tender Result không còn dựng tay — dữ liệu luôn mới).
// node tools/kqtt/fetch.mjs <thư mục ra>   (cần WT_BOT_KEY; chỉ ĐỌC qua tender-info)
// Ra: mathang.json ({values:[head,…]} — tab "Mặt hàng" của kho Thị trường thầu · MMH) · hub/hh.json · hub/nt.json · hub/th.json · pk.json
//   hh = [Khu vực, Tỉnh thành, Chủ đầu tư, Số TBMT, Mã phần/lô, Nhà thầu trúng, Danh mục hàng hóa, Hãng, ĐVT, Khối lượng, Đơn giá]   (file tổng hàng hóa trúng thầu)
//   nt = [Số TBMT, Mã phần, Tên nhà thầu, Giá dự thầu, Kết quả]                                                          (file tổng nhà thầu tham dự)
//   th = [head, …rows] tab "Tổng hợp gói thầu" (Số TBMT · Chuyên khoa · Chủ đầu tư · Tỉnh thành · Khu vực)
//   pk = [{Khoá CĐT, Loại, Số, Tên gói, Ngày, …}] sheet ẩn THEO DÕI · GÓI THEO CĐT (botMarket op=pkcd)
// Thiếu / lỗi 1 nguồn ⇒ thoát mã 2 (workflow dùng lại data.json cũ + cảnh báo), KHÔNG dựng dữ liệu thiếu.
import fs from 'node:fs';
const OUT = process.argv[2] || 'work/kq';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const URL = B['tender-info'].url || ('https://script.google.com/macros/s/' + B['tender-info'].deploymentId + '/exec');
const KEY = process.env.WT_BOT_KEY || '';
if (!KEY) { console.error('Thiếu WT_BOT_KEY'); process.exit(2); }
fs.mkdirSync(OUT + '/hub', { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function post(body, tries = 5) {
  let last = '';
  for (let i = 0; i < tries; i++) {
    const t0 = Date.now();
    try {
      const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ key: KEY }, body)), redirect: 'follow' });
      const t = await r.text();
      try { const j = JSON.parse(t); if (j.ok) { console.log('  ' + body.action + (body.op ? ' ' + body.op : '') + (body.file ? ' ' + body.file : '') + ' off ' + (body.off || 0) + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s · ' + Math.round(t.length / 1024) + ' KB'); return j; } last = j.error || t.slice(0, 200); }
      catch (e) { last = 'không phải JSON: ' + t.slice(0, 160); }
    } catch (e) { last = 'lỗi mạng ' + e.message; }
    console.log('  thử lại (' + (i + 1) + '):', last);
    await sleep(15000 * (i + 1));
  }
  throw new Error(body.action + ' ' + (body.op || body.file || '') + ': ' + last);
}
/* đọc hết 1 nguồn theo trang (botMarket: next = 0 khi hết · botSheetRead: next = -1 khi hết) */
async function pages(body, n) {
  let off = 0, head = null, rows = [], guard = 0;
  for (;;) {
    const j = await post(Object.assign({}, body, { off, n }));
    if (!head) head = j.head || [];
    rows = rows.concat(j.rows || []);
    const nx = j.next;
    if (nx == null || nx <= 0 || nx <= off) break;
    off = nx; if (++guard > 60) throw new Error('quá nhiều trang ' + JSON.stringify(body));
  }
  return { head, rows };
}
const need = (head, names, what) => names.map(n => { const i = head.indexOf(n); if (i < 0) throw new Error(what + ': thiếu cột "' + n + '" (có: ' + head.slice(0, 40).join(' | ') + ')'); return i; });
const S = v => v == null ? '' : v;

const t0 = Date.now(), stat = {};
try {
  // ① kho Thị trường thầu · MMH ▸ Mặt hàng
  console.log('① Mặt hàng (kho Thị trường thầu · MMH)');
  const mh = await pages({ action: 'botMarket', op: 'read', book: 'surg', tab: 'Mặt hàng' }, 6000);
  if (mh.rows.length < 1000) throw new Error('tab Mặt hàng chỉ có ' + mh.rows.length + ' dòng');
  fs.writeFileSync(OUT + '/mathang.json', JSON.stringify({ values: [mh.head].concat(mh.rows) }));
  stat.mathang = mh.rows.length;

  // ② file tổng hàng hóa trúng thầu
  console.log('② Hàng hóa trúng thầu (file tổng)');
  const HHC = ['Khu vực', 'Tỉnh thành', 'Chủ đầu tư', 'Số TBMT', 'Mã phần/lô', 'Nhà thầu trúng thầu', 'Danh mục hàng hóa', 'Hãng sản xuất', 'Nhãn hiệu', 'Đơn vị tính', 'Khối lượng', 'Đơn giá trúng thầu'];
  const hh = await pages({ action: 'botSheetRead', file: 'hh', cols: JSON.stringify(HHC) }, 20000);
  const ih = need(hh.head, HHC, 'file tổng hàng hóa');
  const hhRows = hh.rows.map(r => { const g = k => S(r[ih[HHC.indexOf(k)]]);
    return [g('Khu vực'), g('Tỉnh thành'), g('Chủ đầu tư'), g('Số TBMT'), g('Mã phần/lô'), g('Nhà thầu trúng thầu'), g('Danh mục hàng hóa'), g('Hãng sản xuất') || g('Nhãn hiệu'), g('Đơn vị tính'), g('Khối lượng'), g('Đơn giá trúng thầu')]; });
  if (hhRows.length < 10000) throw new Error('file tổng hàng hóa chỉ có ' + hhRows.length + ' dòng');
  fs.writeFileSync(OUT + '/hub/hh.json', JSON.stringify(hhRows));
  stat.hh = hhRows.length;

  // ③ file tổng nhà thầu tham dự
  console.log('③ Nhà thầu tham dự (file tổng)');
  const NTC = ['Số TBMT', 'Mã phần (lô)', 'Tên nhà thầu', 'Giá dự thầu', 'Kết quả'];
  const nt = await pages({ action: 'botSheetRead', file: 'nt', cols: JSON.stringify(NTC) }, 20000);
  const it = need(nt.head, NTC, 'file tổng nhà thầu');
  const ntRows = nt.rows.map(r => it.map(i => S(r[i])));
  if (ntRows.length < 5000) throw new Error('file tổng nhà thầu chỉ có ' + ntRows.length + ' dòng');
  fs.writeFileSync(OUT + '/hub/nt.json', JSON.stringify(ntRows));
  stat.nt = ntRows.length;

  // ④ Tổng hợp gói thầu (chuyên khoa theo hồ sơ)
  console.log('④ Tổng hợp gói thầu');
  const THC = ['Số TBMT', 'Chuyên khoa', 'Chủ đầu tư', 'Tỉnh thành', 'Khu vực'];
  const th = await pages({ action: 'botSheetRead', file: 'sum', cols: JSON.stringify(THC) }, 20000);
  const iT = THC.map(n => th.head.indexOf(n));
  fs.writeFileSync(OUT + '/hub/th.json', JSON.stringify([THC].concat(th.rows.map(r => iT.map(i => i >= 0 ? S(r[i]) : '')))));
  stat.th = th.rows.length;

  // ⑤ mọi gói Báo Đấu Thầu (THEO DÕI · GÓI THEO CĐT)
  console.log('⑤ Gói theo chủ đầu tư (Báo Đấu Thầu)');
  const pk = await pages({ action: 'botMarket', op: 'pkcd' }, 15000);
  need(pk.head, ['Loại', 'Số', 'Tên gói', 'Ngày', 'Chủ đầu tư'], 'GÓI THEO CĐT');
  if (pk.rows.length < 5000) throw new Error('GÓI THEO CĐT chỉ có ' + pk.rows.length + ' dòng');
  fs.writeFileSync(OUT + '/pk.json', JSON.stringify(pk.rows.map(r => Object.fromEntries(pk.head.map((h, i) => [h, S(r[i])])))));
  stat.pk = pk.rows.length;
} catch (e) {
  console.error('✗ LẤY NGUỒN LỖI:', e.message);
  fs.writeFileSync(OUT + '/fetch-error.txt', e.message);
  process.exit(2);
}
stat.sec = Math.round((Date.now() - t0) / 1000);
fs.writeFileSync(OUT + '/fetch-stat.json', JSON.stringify(stat));
console.log('Lấy nguồn xong:', JSON.stringify(stat));
