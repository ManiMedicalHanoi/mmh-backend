// NGHIÊN CỨU CHỈ KHÂU CPT (11/12/2026, người dùng yêu cầu) — CHỈ ĐỌC.
// Workflow "Thầu — xuất dữ liệu chỉ khâu (CPT)": đọc 2 file tổng (hàng hóa trúng thầu: dòng chỉ khâu; nhà thầu tham dự: toàn bộ)
// ⇒ work/*.json ⇒ mã hoá bằng research/cpt/pub.pem ⇒ commit lên nhánh phiên Claude. Không lệnh nào ghi dữ liệu.
import fs from 'node:fs';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const KEY = process.env.WT_BOT_KEY || '';
const U = k => B[k].url || ('https://script.google.com/macros/s/' + B[k].deploymentId + '/exec');
fs.mkdirSync('work', { recursive: true });
const log = [];
const post = async (b, tries = 5) => {
  for (let i = 0; i < tries; i++) {
    const t0 = Date.now();
    try {
      const r = await fetch(U('tender-info'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ key: KEY }, b)), redirect: 'follow' });
      const t = await r.text();
      try { const j = JSON.parse(t); log.push(b.action + ' ' + (b.file || '') + ' off=' + (b.off || 0) + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + 's ' + t.length + 'B'); if (j && j.code === 'BUSY') throw new Error('BUSY'); return j; }
      catch (e) { console.log(b.action, e.message === 'BUSY' ? 'máy chủ bận' : 'không phải JSON: ' + t.slice(0, 200)); }
    } catch (e) { console.log(b.action, 'lỗi mạng', e.message); }
    await new Promise(r => setTimeout(r, 10000 * (i + 1)));
  }
  return { ok: false, error: 'không gọi được' };
};
const save = (name, obj) => { fs.writeFileSync('work/' + name + '.json', JSON.stringify(obj)); console.log('ghi', name, JSON.stringify(obj).length, 'B'); };
const pg = async (b, n) => { const out = { head: null, rows: [], log: [] }; let off = 0, guard = 0;
  for (;;) { const r = await post(Object.assign({ off, n }, b)); if (!r.ok) { out.err = r.error; out.log.push('lỗi off=' + off + ' ' + r.error); break; }
    out.head = out.head || r.head; out.rows.push(...(r.rows || [])); out.log.push('off=' + off + ' read=' + r.read + ' rows=' + (r.rows || []).length + ' last=' + r.last);
    if (!(r.next > 0) || ++guard > 60) break; off = r.next; }
  return out; };
const SUT = 'chỉ|chi khau|suture|nylon|polyamid|polypropyl|polyglact|vicryl|prolene|ethilon|silk|lụa|catgut|polydiox|\\bPDO\\b|\\bPGA\\b|polyglycol|polyester|carelon|trustil|caresorb|teklon|teksilk|caresilk|protisorb|trustigut|\\bCPT\\b';
if (KEY) {
  save('hh_suture', await pg({ action: 'botSheetRead', file: 'hh', re: SUT,
    cols: JSON.stringify(['Khu vực', 'Tỉnh thành', 'Chủ đầu tư', 'Tên gói thầu', 'Số TBMT', 'STT', 'Mã phần/lô', 'Tên phần/lô', 'Nhà thầu trúng thầu', 'Danh mục hàng hóa', 'Ký mã hiệu', 'Nhãn hiệu', 'Hãng sản xuất', 'Mặt hàng dự thầu', 'Đơn vị tính', 'Khối lượng', 'Xuất xứ', 'Cấu hình, tính năng kỹ thuật cơ bản', 'Chủng loại (Models)', 'Đơn giá trúng thầu', 'Thành tiền (đã bao gồm thuế, phí, lệ phí)', 'File nguồn']) }, 15000));
  save('nt_all', await pg({ action: 'botSheetRead', file: 'nt',
    cols: JSON.stringify(['Khu vực', 'Tỉnh thành', 'Chủ đầu tư', 'Tên gói thầu', 'Số TBMT', 'STT', 'Mã phần (lô)', 'Tên phần (lô)', 'Mã định danh', 'Tên nhà thầu', 'Giá dự thầu', 'Kết quả', 'Giá dự thầu sau hiệu chỉnh sai lệch thừa (nếu có), giảm giá (nếu có)', 'Điểm kỹ thuật (nếu có)', 'Giá đánh giá (nếu có)', 'Giá trúng thầu (VND)', 'Lý do không đáp ứng', 'Thời gian thực hiện gói thầu', 'File nguồn']) }, 15000));
} else console.log('Không có WT_BOT_KEY');
fs.writeFileSync('work/log.txt', log.join('\n')); console.log(log.join('\n'));
