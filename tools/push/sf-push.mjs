// MMH StockFlow (app MMH-StockFlow, bản thử) — gửi thông báo đẩy khi đơn đổi trạng thái.
// Training Hub (RH_StockFlow.gs ▸ sfKick_) gọi workflow sf-push.yml sau mỗi lệnh ghi có sự kiện ⇒ file này hỏi sfPushJobs
// mỗi ~6 giây; còn sự kiện mới thì chạy tiếp, im lặng 3 phút (tối đa 12 phút) thì dừng. Khoá VAPID dùng chung tools/push/vapid.json.
import webpush from 'web-push';
import fs from 'node:fs';
const cfg = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const url = cfg.training.url, key = String(cfg.training.scriptId).slice(-8);
const v = JSON.parse(fs.readFileSync(new URL('./vapid.json', import.meta.url), 'utf8'));
webpush.setVapidDetails('https://manimedicalhanoi.github.io/MMH-StockFlow/', v.publicKey, v.privateKey);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(); let last = Date.now(), sent = 0, fail = 0, rounds = 0;
const gone = new Set();
while (Date.now() - t0 < 12 * 60e3 && Date.now() - last < 3 * 60e3) {
  rounds++;
  let d = null;
  try { const r = await fetch(`${url}?action=sfPushJobs&key=${encodeURIComponent(key)}`, { redirect: 'follow' }); d = await r.json(); }
  catch (e) { console.log('Không đọc được hàng chờ:', e.message); }
  if (d && d.ok && d.jobs && d.jobs.length) {
    last = Date.now();
    for (const j of d.jobs) {
      if (gone.has(j.ep)) continue;
      try { await webpush.sendNotification({ endpoint: j.ep, keys: { p256dh: j.p256dh, auth: j.auth } }, JSON.stringify({ title: j.title, body: j.body, url: j.url, tag: j.tag, urgent: j.urgent || 0, act: j.act || '' }), { TTL: 3600, urgency: j.urgent ? 'high' : 'normal' }); sent++; }
      catch (e) { fail++; if (e.statusCode === 404 || e.statusCode === 410) gone.add(j.ep); console.log('Không gửi được tới 1 máy:', e.statusCode || e.message); }
    }
  } else if (d && !d.ok) { console.log('Lỗi máy chủ:', d.error || d.code); break; }
  await sleep(6000);
}
if (gone.size) await fetch(`${url}?action=sfPushGone&key=${encodeURIComponent(key)}&eps=${encodeURIComponent(JSON.stringify([...gone]))}`, { redirect: 'follow' });
const out = `MMH StockFlow · ${rounds} lượt hỏi · đã gửi ${sent} thông báo · lỗi ${fail} · gỡ ${gone.size} máy hết hạn`;
console.log(out);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${out}\n`);
