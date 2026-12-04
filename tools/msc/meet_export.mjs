// XUẤT DỮ LIỆU CHO SLIDE HỌP THÁNG · SURGICAL VN (04/12/2026) — CHỈ ĐỌC.
// botMeet (Thông tin thầu MANI ①②③④ + hạng giá), winMap Hùng Vĩ / iCare (FY68), CRM Surgical (visitFeed, list present / monthly / order),
// Follow up by Account (fuFcDiag), Theo dõi thầu (fuRecent). Kết quả work/*.json ⇒ workflow mã hoá bằng research/meet/pub.pem.
import fs from 'node:fs';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const KEY = process.env.WT_BOT_KEY || '';
const U = k => B[k].url || ('https://script.google.com/macros/s/' + B[k].deploymentId + '/exec');
const SK = k => String(B[k].sheetId || '').slice(-8);
fs.mkdirSync('work', { recursive: true });
const get = async (k, q, tries = 3) => {
  const url = U(k) + '?' + new URLSearchParams(q).toString();
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url, { redirect: 'follow' }), t = await r.text();
      try { return JSON.parse(t); } catch (e) { console.log(k, q.action, 'không phải JSON:', t.slice(0, 200)); } }
    catch (e) { console.log(k, q.action, 'lỗi mạng', e.message); }
    await new Promise(r => setTimeout(r, 6000 * (i + 1)));
  }
  return { ok: false, error: 'không gọi được' };
};
const post = async (b, tries = 5) => {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(U('tender-info'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ key: KEY }, b)), redirect: 'follow' });
      const t = await r.text();
      try { const j = JSON.parse(t); if (j && j.code === 'BUSY') throw new Error('BUSY'); return j; }
      catch (e) { console.log(b.action, e.message === 'BUSY' ? 'bận' : 'không phải JSON: ' + t.slice(0, 200)); } }
    catch (e) { console.log(b.action, 'lỗi mạng', e.message); }
    await new Promise(r => setTimeout(r, 10000 * (i + 1)));
  }
  return { ok: false, error: 'không gọi được' };
};
const save = (n, o) => { fs.writeFileSync('work/' + n + '.json', JSON.stringify(o)); console.log('ghi', n, JSON.stringify(o).length, 'B', o && o.ok === false ? o.error : ''); };
const MODE = /dental/i.test(fs.existsSync('research/meet/run.txt') ? fs.readFileSync('research/meet/run.txt', 'utf8') : '') ? 'dental' : 'surgical';
if (MODE === 'dental') {                                                    /* 04/12/2026 (2): nhóm Dental VN */
  save('d_meet_fy', await post({ action: 'botMeet', from: '2026-09-01', to: '2026-12-04', line: 'dent', fresh: 1 }));
  save('d_meet_nov', await post({ action: 'botMeet', from: '2026-11-01', to: '2026-12-04', line: 'dent' }));
  save('d_visit', await get('crm-dental', { action: 'visitFeed', from: '2026-10-01', to: '2026-12-31' }));
  for (const t of ['present', 'order', 'customer', 'monthly']) save('d_list_' + t, await get('crm-dental', { action: 'list', tab: t, fy: 'FY68', limit: '3000' }));
  save('d_na', await get('crm-dental', { action: 'naList' }));
  process.exit(0);
}
save('meet_fy', await post({ action: 'botMeet', from: '2026-09-01', to: '2026-12-04', line: 'surg', fresh: 1 }));
save('meet_nov', await post({ action: 'botMeet', from: '2026-11-01', to: '2026-12-04', line: 'surg' }));
save('hv_win', await get('tender-hungvi', { action: 'winMap', from: '202601', fresh: '1' }));
save('ic_win', await get('tender-icare', { action: 'winMap', from: '202601', fresh: '1' }));
save('visit', await get('crm-surgical', { action: 'visitFeed', from: '2026-10-01', to: '2026-12-31' }));
for (const t of ['present', 'monthly', 'order']) save('list_' + t, await get('crm-surgical', { action: 'list', tab: t, fy: 'FY68' }));
save('fa_diag', await get('crm-surgical', { action: 'fuFcDiag', key: SK('crm-surgical') }));
const fu = []; for (let off = 0; off < 3000; off += 80) { const r = await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'fu', days: '200', off: String(off), n: '80' }); if (!r.ok || !r.fu) { fu.push({ err: r.error }); break; } fu.push(...r.fu.rows); if (off + 80 >= r.fu.total) break; }
save('fu', fu);
