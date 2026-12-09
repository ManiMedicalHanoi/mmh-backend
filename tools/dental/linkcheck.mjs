// Kiểm tra link trong research/dental/docs/manual.json (link tra tay / đoán theo mẫu tên file của hãng): link hỏng ⇒ bỏ. Chạy trên GitHub Actions.
import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const P = path.join(ROOT, 'research/dental/docs/manual.json'); const M = JSON.parse(fs.readFileSync(P));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const b = await chromium.launch(); const ctx = await b.newContext({ userAgent: UA }); const seen = new Map();
// link .pdf phải trả về đúng file PDF (nhiều web hãng trả trang HTML 200 khi không có file)
const good = (u, st, ct) => st >= 200 && st < 300 && (!/\.pdf(\?|#|$)/i.test(u) || /pdf|octet-stream|binary/i.test(ct || ''));
const SKIP = /multimedia\.3m\.com/; // 3M chặn máy GitHub ⇒ giữ nguyên, không kiểm
async function ok(u) { if (SKIP.test(u)) return true; if (seen.has(u)) return seen.get(u); let r = false;
  try { const x = await fetch(u, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(30000) }); r = good(u, x.status, x.headers.get('content-type')); } catch (e) {}
  if (!r) try { const x = await ctx.request.get(u, { timeout: 40000 }); r = good(u, x.status(), x.headers()['content-type']); } catch (e) {}
  seen.set(u, r); return r; }
let bad = 0, n = 0;
console.log('đối chứng (phải hỏng):', await ok('https://www.voco.dental/en/Portaldata/1/Resources/products/instructions-for-use/e1/zzzz_ifu_e1.pdf'));
for (const [k, L] of Object.entries(M)) { const keep = []; for (const d of L) { n++; if (await ok(d.u)) { delete d.guess; keep.push(d); } else { bad++; console.log('hỏng', d.u); } } M[k] = keep; }
fs.mkdirSync(path.join(ROOT, 'work/docs'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'work/docs/manual.json'), JSON.stringify(M, null, 0));
console.log('link', n, '· hỏng', bad); await b.close();
