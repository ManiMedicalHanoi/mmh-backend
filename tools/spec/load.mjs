// Kho thông số kỹ thuật đối thủ — nạp kết quả nghiên cứu vào kho (Training Hub tsPutBrand). docs/spec-store.md mục 4.
//   node tools/spec/load.mjs <file.json> [file2.json …]     mỗi file = 1 hãng hoặc mảng nhiều hãng × nhóm
//   SPEC_BY="<ai / phiên nào>"  ghi vào cột Người / phiên cập nhật · SPEC_DRY=1 chỉ in
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TH = JSON.parse(fs.readFileSync(path.join(ROOT, 'backends.json'), 'utf8')).training, KEY = TH.scriptId.slice(-8);
async function post(body) {
  for (let t = 0; t < 5; t++) {
    try { const r = await fetch(TH.url, { method: 'POST', body: new URLSearchParams(body), redirect: 'follow', signal: AbortSignal.timeout(240000) }); const j = await r.json(); if (j && j.code !== 'BUSY') return j; }
    catch (e) { console.log('  lỗi mạng:', e.message); }
    await new Promise(r => setTimeout(r, 6000 * (t + 1)));
  }
  return { ok: false, error: 'Không gọi được máy chủ.' };
}
let bad = 0;
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const e of Array.isArray(d) ? d : [d]) {
    if (!e || !e.brand || !e.group) continue;
    if (process.env.SPEC_DRY) { console.log(e.group, '·', e.brand, '·', (e.lines || []).reduce((n, l) => n + (l.specs || []).length, 0), 'thông số ·', (e.certs || []).length, 'chứng nhận'); continue; }
    const r = await post({ action: 'tsPutBrand', key: KEY, data: JSON.stringify(e), by: process.env.SPEC_BY || 'nạp bằng tools/spec/load.mjs' });
    console.log(e.group, '·', e.brand, '⇒', JSON.stringify(r)); if (!r.ok && r.code !== 'EMPTY') bad++;
  }
}
if (bad) process.exitCode = 1;
