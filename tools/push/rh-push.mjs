// Tender Map — thông báo đẩy (Web Push) tin thầu: gói tài khoản đang theo dõi + cập nhật gói NPP của MANI đang tham dự.
// Training Hub (hwWarm ▸ rhpTick_, RH_TenderPush.gs) thấy RH_Notify có dòng mới của app thầu cho người đã bật thông báo ⇒ gọi workflow rh-push.yml ⇒ file này:
// rhPushJobs (key = 8 ký tự cuối Script ID training) ⇒ gửi bằng khoá VAPID vapid.json (dùng chung MMH Survey / MMH Daily; khoá công khai trong Tender-Result ▸ map/app.js)
// ⇒ rhPushDone (đẩy con trỏ + gỡ máy hết hạn 404 / 410). Chạy tay: Actions ▸ "Tender Map — thông báo đẩy" ▸ Run workflow.
import webpush from 'web-push';
import fs from 'node:fs';
const cfg = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const url = cfg.training.url, key = String(cfg.training.scriptId).slice(-8);
const v = JSON.parse(fs.readFileSync(new URL('./vapid.json', import.meta.url), 'utf8'));
webpush.setVapidDetails('https://manimedicalhanoi.github.io/Tender-Result/map/', v.publicKey, v.privateKey);
const r = await fetch(`${url}?action=rhPushJobs&key=${encodeURIComponent(key)}`, { redirect: 'follow' });
const d = await r.json().catch(() => ({ ok: false, error: 'HTTP ' + r.status }));
if (!d.ok) { console.log('Không đọc được danh sách thông báo:', d.error || d.code); process.exit(1); }
const gone = []; let sent = 0, dev = 0;
for (const j of d.jobs || []) {
  const msg = JSON.stringify({ title: j.title, body: j.body, url: j.url, tag: j.tag });
  for (const s of j.subs || []) {
    dev++;
    try { await webpush.sendNotification({ endpoint: s.ep, keys: { p256dh: s.p256dh, auth: s.auth } }, msg, { TTL: 86400, urgency: 'high' }); sent++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) gone.push(s.ep); console.log('Không gửi được tới 1 máy:', e.statusCode || e.message); }
  }
}
await fetch(`${url}?action=rhPushDone&key=${encodeURIComponent(key)}&upto=${d.upto || 0}&sent=${sent}&gone=${encodeURIComponent(JSON.stringify(gone))}`, { redirect: 'follow' });
const out = `${d.rows || 0} tin · ${(d.jobs || []).length} người · gửi ${sent}/${dev} máy · gỡ ${gone.length} máy hết hạn`;
console.log(out);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Tender Map — thông báo đẩy\n${out}\n`);
