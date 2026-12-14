// Tải văn bản (PDF) + chụp ảnh trang web công khai, khoanh đỏ cụm từ (14/12/2026). Chỉ đọc.
// jobs.json: [{id, kind:'pdf'|'page', urls:[…], follow?:'regex href|text', marks?:['cụm từ', …], full?:bool}]
// pdf: URL là file ⇒ lưu; là trang ⇒ tìm link .pdf / tải về trong trang (cả nút tải) ⇒ lưu id.pdf + id.txt (pdftotext).
// page: mở trang (follow ⇒ bấm link đầu tiên khớp), lưu id.png (đầu trang), id.full.png (cả trang, nếu full), id.txt (chữ), id.mN.png (vùng khoanh đỏ quanh từng cụm từ).
import { chromium } from 'playwright';
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const OUT = process.env.DG_OUT || 'out'; fs.mkdirSync(OUT, { recursive: true });
const JOBS = JSON.parse(fs.readFileSync(process.env.DG_JOBS, 'utf8'));
const LOG = {}; const save = () => fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify(LOG, null, 1));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', acceptDownloads: true, viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1.5, userAgent: UA, ignoreHTTPSErrors: true });
const isPdf = buf => buf && buf.length > 4 && buf.slice(0, 4).toString() === '%PDF';
async function fetchBuf(u) { try { const r = await ctx.request.get(u, { timeout: 60000 }); if (!r.ok()) return null; return await r.body(); } catch (e) { return null; } }
function keepPdf(id, buf, from) { const f = path.join(OUT, id + '.pdf'); fs.writeFileSync(f, buf); try { execSync(`pdftotext -layout "${f}" "${path.join(OUT, id + '.txt')}"`); } catch (e) {} LOG[id] = { ok: true, kind: 'pdf', url: from, bytes: buf.length }; save(); }
async function doPdf(j) {
  const tries = [];
  for (const u of j.urls) {
    const direct = await fetchBuf(u); if (isPdf(direct)) { keepPdf(j.id, direct, u); return; }
    const pg = await ctx.newPage(); let got = null;
    pg.on('response', async r => { try { const ct = r.headers()['content-type'] || ''; if (/pdf/i.test(ct) && !got) { const bb = await r.body(); if (isPdf(bb)) got = { buf: bb, url: r.url() }; } } catch (e) {} });
    try {
      await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 60000 }); await pg.waitForTimeout(4000);
      const links = await pg.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => ({ h: a.href, t: (a.innerText || '').trim() })).filter(x => /\.pdf(\?|$)|download|tai-ve|tải|attach|FileData|datafiles/i.test(x.h + ' ' + x.t)));
      for (const L of links.slice(0, 15)) { if (got) break; const bb = await fetchBuf(L.h); if (isPdf(bb)) got = { buf: bb, url: L.h }; }
      if (!got) for (const L of links.slice(0, 6)) { try { const [d] = await Promise.all([pg.waitForEvent('download', { timeout: 8000 }), pg.click(`a[href="${L.h.replace(/"/g, '\\"')}"]`, { timeout: 4000 })]); const p = await d.path(); const bb = fs.readFileSync(p); if (isPdf(bb)) { got = { buf: bb, url: L.h }; break; } } catch (e) {} }
      if (!got) { const t = await pg.evaluate(() => document.body.innerText); fs.writeFileSync(path.join(OUT, j.id + '.page.txt'), t); tries.push({ u, links: links.slice(0, 15), note: 'không thấy PDF, đã lưu chữ trang' }); }
    } catch (e) { tries.push({ u, err: String(e.message || e).slice(0, 200) }); }
    await pg.close(); if (got) { keepPdf(j.id, got.buf, got.url); return; }
  }
  LOG[j.id] = { ok: false, tries }; save();
}
async function markShots(pg, id, marks) {
  const res = [];
  for (let i = 0; i < marks.length; i++) {
    const box = await pg.evaluate(([ph, n]) => {
      const norm = s => (s || '').replace(/\s+/g, ' ').toLowerCase(); const want = norm(ph);
      let best = null;
      for (const e of document.querySelectorAll('body *')) { if (!e.offsetParent && e.tagName !== 'BODY') continue; const t = norm(e.innerText); if (t.includes(want) && (!best || t.length < norm(best.innerText).length)) best = e; }
      if (!best) return null;
      best.scrollIntoView({ block: 'center' });
      best.style.outline = '4px solid #E0201B'; best.style.outlineOffset = '3px'; best.setAttribute('data-dgm', n);
      const r = best.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
    }, [marks[i], i + 1]);
    if (!box) { res.push({ m: marks[i], found: false }); continue; }
    await pg.waitForTimeout(300);
    const pad = 70, W = 1366;
    const clip = { x: 0, y: Math.max(0, box.y - pad), width: W, height: Math.min(1400, box.h + pad * 2) };
    try { await pg.screenshot({ path: path.join(OUT, `${id}.m${i + 1}.png`), clip, fullPage: true }); res.push({ m: marks[i], found: true, file: `${id}.m${i + 1}.png` }); } catch (e) { res.push({ m: marks[i], err: String(e.message).slice(0, 120) }); }
  }
  return res;
}
async function doPage(j) {
  const tries = [];
  for (const u of j.urls) {
    const pg = await ctx.newPage();
    try {
      await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 60000 }); await pg.waitForTimeout(5000);
      if (j.follow) { const re = new RegExp(j.follow, 'i'); const h = await pg.evaluate(src => { const re = new RegExp(src, 'i'); const a = [...document.querySelectorAll('a[href]')].find(a => re.test(a.href) || re.test(a.innerText || '')); return a ? a.href : ''; }, j.follow); if (h) { await pg.goto(h, { waitUntil: 'domcontentloaded', timeout: 60000 }); await pg.waitForTimeout(5000); } else tries.push({ u, note: 'không thấy link follow' }); }
      // gỡ lớp phủ cookie / popup
      await pg.evaluate(() => { for (const e of document.querySelectorAll('body *')) { const cs = getComputedStyle(e); if ((cs.position === 'fixed' || cs.position === 'sticky') && e.offsetHeight > 120 && +cs.zIndex > 10) e.remove(); } document.body.style.overflow = 'auto'; });
      const text = await pg.evaluate(() => document.body.innerText);
      fs.writeFileSync(path.join(OUT, j.id + '.txt'), pg.url() + '\n\n' + text);
      await pg.screenshot({ path: path.join(OUT, j.id + '.png') });
      if (j.full) await pg.screenshot({ path: path.join(OUT, j.id + '.full.png'), fullPage: true });
      const marks = j.marks && j.marks.length ? await markShots(pg, j.id, j.marks) : [];
      LOG[j.id] = { ok: true, kind: 'page', url: pg.url(), title: await pg.title(), chars: text.length, marks }; save(); await pg.close(); return;
    } catch (e) { tries.push({ u, err: String(e.message || e).slice(0, 200) }); }
    await pg.close();
  }
  LOG[j.id] = { ok: false, tries }; save();
}
for (const j of JOBS) { console.log('→', j.id); try { j.kind === 'pdf' ? await doPdf(j) : await doPage(j); } catch (e) { LOG[j.id] = { ok: false, err: String(e.message || e) }; save(); } console.log('  ', JSON.stringify(LOG[j.id]).slice(0, 300)); }
await b.close(); save();
