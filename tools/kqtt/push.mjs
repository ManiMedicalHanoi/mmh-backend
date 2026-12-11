// KQTT Hub — gửi gói dữ liệu Tender Result 2.0 lên Training Hub (hsPut kind=kq) ⇒ app đọc hsData kind=kq sau khi đăng nhập email công ty.
// node tools/kqtt/push.mjs <data2.json>   (KQTT_DRY=1 ⇒ chỉ in kích thước, không gửi)
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BK = JSON.parse(fs.readFileSync(path.join(ROOT, 'backends.json'), 'utf8'));
const json = fs.readFileSync(process.argv[2], 'utf8'), D = JSON.parse(json);
const gen = new Date(Date.now() + 7 * 3600e3).toISOString().replace(/[-:T]/g, '').slice(0, 12);
const gz = zlib.gzipSync(Buffer.from(json), { level: 9 }).toString('base64');
const stat = { rows: D.rows.length, packs: (D.packs || []).length, kb: Math.round(gz.length / 1024), built: D.built };
console.log('KQTT Hub:', JSON.stringify(stat));
if (process.env.KQTT_DRY) process.exit(0);
const TH = BK.training, URL_ = TH.url, KEY = TH.scriptId.slice(-8);
const SZ = 2400000, parts = []; for (let i = 0; i < gz.length; i += SZ) parts.push(gz.slice(i, i + SZ));
for (let i = 0; i < parts.length; i++) {
  const body = new URLSearchParams({ action: 'hsPut', payload: JSON.stringify({ key: KEY, kind: 'kq', gen, i, n: parts.length, part: parts[i], stat: JSON.stringify(stat) }) });
  let ok = false;
  for (let t = 0; t < 4 && !ok; t++) {
    try { const r = await fetch(URL_, { method: 'POST', body, redirect: 'follow', signal: AbortSignal.timeout(180000) }); const j = await r.json(); ok = !!j.ok; console.log('hsPut kq', i + 1, '/', parts.length, JSON.stringify(j).slice(0, 160)); }
    catch (e) { console.log('hsPut lỗi', e.message); }
    if (!ok) await new Promise(r => setTimeout(r, 8000 * (t + 1)));
  }
  if (!ok) { console.log('Gửi Training Hub thất bại.'); process.exit(1); }
}
