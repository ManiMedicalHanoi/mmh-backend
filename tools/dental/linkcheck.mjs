// Kiểm tra link trong research/dental/docs/manual.json (link tra tay / đoán theo mẫu tên file của hãng): link hỏng ⇒ bỏ. Chạy trên GitHub Actions.
import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const P = path.join(ROOT, 'research/dental/docs/manual.json'); const M = JSON.parse(fs.readFileSync(P));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const b = await chromium.launch(); const ctx = await b.newContext({ userAgent: UA }); const seen = new Map();
async function ok(u) { if (seen.has(u)) return seen.get(u); let r = false;
  try { const x = await fetch(u, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(30000) }); r = x.ok && !/text\/html/.test(x.headers.get('content-type') || '') || x.ok && !/\.pdf/i.test(u); } catch (e) {}
  if (!r) try { const x = await ctx.request.get(u, { timeout: 40000 }); r = x.ok(); } catch (e) {}
  seen.set(u, r); return r; }
let bad = 0, n = 0;
for (const [k, L] of Object.entries(M)) { const keep = []; for (const d of L) { n++; if (await ok(d.u)) { delete d.guess; keep.push(d); } else { bad++; console.log('hỏng', d.u); } } M[k] = keep; }
fs.mkdirSync(path.join(ROOT, 'work/docs'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'work/docs/manual.json'), JSON.stringify(M, null, 0));
console.log('link', n, '· hỏng', bad); await b.close();
