// XUẤT DỮ LIỆU ĐI ĐỊA BÀN cho bản tổng hợp AI tuần / tháng (11/12/2026) — CHỈ ĐỌC.
// Workflow "Đi địa bàn — xuất dữ liệu tổng hợp" gọi các lệnh ĐỌC của crm-dental / crm-surgical (visitFeed, customerIndex, list present/order,
// fuRecent = cập nhật Tender Map của Sales) + tender-info botMarket read (kho Thị trường thầu: Bệnh viện × sản phẩm, mức ưu tiên)
// ⇒ work/*.json ⇒ workflow MÃ HOÁ bằng research/visit/pub.pem rồi commit lên nhánh phiên Claude. Không lệnh nào ghi dữ liệu.
import fs from 'node:fs';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const BB = B.backends || B;
const KEY = process.env.WT_BOT_KEY || '';
const U = k => BB[k].url || ('https://script.google.com/macros/s/' + BB[k].deploymentId + '/exec');
const SK = k => String(BB[k].sheetId || '').slice(-8);
const RUN = fs.existsSync('research/visit/run.txt') ? fs.readFileSync('research/visit/run.txt', 'utf8') : '';
const arg = (k, d) => { const m = RUN.match(new RegExp('^' + k + '\\s*=\\s*(.+)$', 'm')); return m ? m[1].trim() : d; };
const FROM = process.env.VB_FROM || arg('from', '2026-09-01'), TO = process.env.VB_TO || arg('to', new Date().toISOString().slice(0, 10));   // bot.py truyền VB_FROM / VB_TO
fs.mkdirSync('work', { recursive: true });
const log = [];
const get = async (k, q, tries = 3) => {
  const url = U(k) + '?' + new URLSearchParams(q).toString();
  for (let i = 0; i < tries; i++) {
    const t0 = Date.now();
    try {
      const r = await fetch(url, { redirect: 'follow' }), t = await r.text();
      try { const j = JSON.parse(t); log.push(k + ' ' + q.action + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + 's ' + t.length + 'B'); return j; }
      catch (e) { console.log(k, q.action, 'không phải JSON:', t.slice(0, 200)); }
    } catch (e) { console.log(k, q.action, 'lỗi mạng', e.message); }
    await new Promise(r => setTimeout(r, 6000 * (i + 1)));
  }
  return { ok: false, error: 'không gọi được' };
};
const post = async (b, tries = 4) => {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(U('tender-info'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ key: KEY }, b)), redirect: 'follow' });
      const t = await r.text();
      try { const j = JSON.parse(t); if (j && j.code === 'BUSY') throw new Error('BUSY'); log.push('tender-info ' + b.action + ' ' + (b.op || '') + ' ' + t.length + 'B'); return j; }
      catch (e) { console.log(b.action, b.op || '', e.message === 'BUSY' ? 'máy chủ bận' : 'không phải JSON: ' + t.slice(0, 200)); }
    } catch (e) { console.log(b.action, 'lỗi mạng', e.message); }
    await new Promise(r => setTimeout(r, 10000 * (i + 1)));
  }
  return { ok: false, error: 'không gọi được' };
};
const save = (name, obj) => { fs.writeFileSync('work/' + name + '.json', JSON.stringify(obj)); console.log('ghi', name, JSON.stringify(obj).length, 'B'); };

for (const [t, k] of [['dent', 'crm-dental'], ['surg', 'crm-surgical']]) {
  save(t + '_visit', await get(k, { action: 'visitFeed', from: FROM, to: TO, pic: '' }));
  save(t + '_cust', await get(k, { action: 'customerIndex' }));
  save(t + '_present', await get(k, { action: 'list', tab: 'present', pic: '' }));
  save(t + '_order', await get(k, { action: 'list', tab: 'order', pic: '' }));
  save(t + '_cbc', await get(k, { action: 'list', tab: 'cbc', pic: '' }));
  save(t + '_vb', await get(k, { action: 'vbData', key: SK(k) }));
}
// Tender Map: cập nhật của Sales (Theo dõi thầu, Surgical)
const fu = [];
for (let off = 0; off < 3000; off += 80) {
  const r = await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'fu', days: '120', off: String(off), n: '80' });
  if (!r.ok) { fu.push({ err: r.error }); break; }
  const got = (r.fu && r.fu.rows) || r.rows || []; if (!fu.length && r.cols) fu.push({ cols: r.cols }); fu.push(...got); if (got.length < 80) break;
}
save('surg_fu', fu);
// Kho Thị trường thầu (Bệnh viện × sản phẩm: nhóm khách hàng, mức ưu tiên, hiệu lực HĐ)
if (KEY) {
  for (const [nm, tab] of [['mk_fac', 'Bệnh viện × sản phẩm'], ['mk_ids', 'Mã bệnh viện']]) {
    const out = { head: null, rows: [] }; let off = 0;
    for (let g = 0; g < 20; g++) {
      const r = await post({ action: 'botMarket', op: 'read', tab, off, n: 4000 });
      if (!r.ok) { out.err = r.error; break; }
      out.head = out.head || r.head; out.rows.push(...(r.rows || []));
      if (!(r.next > 0)) break; off = r.next;
    }
    save(nm, out);
  }
}
// Thầu cho báo cáo (11/12/2026): số liệu Thông tin thầu MANI (botMeet, chỉ đọc) theo kỳ meet = yyyy-mm-dd..yyyy-mm-dd
if (KEY && arg('meet', '')) {
  const [mf, mt] = arg('meet', '').split('..');
  for (const line of ['surg', 'dent']) save(line + '_meet', await post({ action: 'botMeet', from: mf, to: mt || mf, line, fresh: 1 }));
}
fs.writeFileSync('work/log.txt', log.join('\n'));
console.log(log.join('\n'));
