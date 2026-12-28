// Vé dịch vụ cho bot gọi máy chủ CRM (28/12/2026): máy chủ CRM đang ĐẾM lệnh không kèm đăng nhập (MMH_Access.gs) ⇒ bot gửi kèm vé `svc`
// do tender-info ▸ botSvc cấp (khoá WT_BOT_KEY, hạn 3 giờ). Không lấy được vé ⇒ trả {} và bot vẫn chạy như cũ. KHÔNG in vé ra nhật ký (kho công khai).
import fs from 'node:fs';
let memo = null;
export async function svc() {
  if (memo) return memo;
  const KEY = process.env.WT_BOT_KEY || '';
  if (!KEY) return (memo = {});
  try {
    const J = JSON.parse(fs.readFileSync('backends.json', 'utf8')), B = (J.backends || J)['tender-info'];
    const u = B.url || ('https://script.google.com/macros/s/' + B.deploymentId + '/exec');
    const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'botSvc', key: KEY }), redirect: 'follow', signal: AbortSignal.timeout(60000) });
    const j = await r.json();
    if (j && j.ok && j.svc) return (memo = { svc: j.svc });
    console.log('Vé dịch vụ: máy chủ chưa cấp', (j && (j.code || j.error)) || '');
  } catch (e) { console.log('Vé dịch vụ: không lấy được —', e.message); }
  return (memo = {});
}
// thêm vé vào tham số của lệnh gọi máy chủ CRM; máy chủ khác giữ nguyên
export async function withSvc(k, q) { return /^crm-/.test(k) ? Object.assign({}, q, await svc()) : q; }
