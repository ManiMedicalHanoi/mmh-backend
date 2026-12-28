// XUẤT DỮ LIỆU ĐI ĐỊA BÀN cho bản tổng hợp AI tuần / tháng (11/12/2026) — CHỈ ĐỌC.
// Workflow "Đi địa bàn — xuất dữ liệu tổng hợp" gọi các lệnh ĐỌC của crm-dental / crm-surgical (visitFeed, customerIndex, list present/order,
// fuRecent = cập nhật Tender Map của Sales) + tender-info botMarket read (kho Thị trường thầu: Bệnh viện × sản phẩm, mức ưu tiên)
// ⇒ work/*.json ⇒ workflow MÃ HOÁ bằng research/visit/pub.pem rồi commit lên nhánh phiên Claude. Không lệnh nào ghi dữ liệu.
import fs from 'node:fs';
import { withSvc } from '../lib/svc.mjs';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const BB = B.backends || B;
const KEY = process.env.WT_BOT_KEY || '';
const CFGV = JSON.parse(fs.readFileSync('tools/visit/config.json', 'utf8'));
const U = k => BB[k].url || ('https://script.google.com/macros/s/' + BB[k].deploymentId + '/exec');
const SK = k => String(BB[k].sheetId || '').slice(-8);
const RUN = fs.existsSync('research/visit/run.txt') ? fs.readFileSync('research/visit/run.txt', 'utf8') : '';
const arg = (k, d) => { const m = RUN.match(new RegExp('^' + k + '\\s*=\\s*(.+)$', 'm')); return m ? m[1].trim() : d; };
const FROM = process.env.VB_FROM || arg('from', '2026-09-01'), TO = process.env.VB_TO || arg('to', new Date().toISOString().slice(0, 10));   // bot.py truyền VB_FROM / VB_TO
fs.mkdirSync('work', { recursive: true });
const log = [];
const get = async (k, q, tries = 3) => {
  const url = U(k) + '?' + new URLSearchParams(await withSvc(k, q)).toString();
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
  /* 23/12/2026 — báo cáo hoạt động ngày (daily.py): Công việc khác (ALL TASK) có ngày trong khoảng VB_AT_FROM → VB_AT_TO */
  const AT = process.env.VB_AT_FROM ? { at: '1', from: process.env.VB_AT_FROM, to: process.env.VB_AT_TO || TO } : {};
  save(t + '_vb', await get(k, Object.assign({ action: 'vbData', key: SK(k) }, AT)));
  /* 18/12/2026: lịch công tác (file Business Trip) — kế hoạch tuần tới của bản tổng hợp họp nhóm sáng thứ Sáu */
  save(t + '_trips', await get(k, { action: 'tfTrips', pics: JSON.stringify(CFGV.teams[t].pics) }));
  /* 23/12/2026 — ngày làm việc chưa có task (MMH_DayGap.gs, lịch MMH) của từng PIC trong VB_GAPS_FROM → VB_GAPS_TO */
  if (process.env.VB_GAPS_FROM) {
    const g = {};
    for (const pic of CFGV.teams[t].pics) g[pic] = await get(k, { action: 'dayGaps', key: SK(k), pic, from: process.env.VB_GAPS_FROM, to: process.env.VB_GAPS_TO || TO });
    save(t + '_gaps', g);
  }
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
fs.writeFileSync('work/log.txt', log.join('\n'));
console.log(log.join('\n'));
