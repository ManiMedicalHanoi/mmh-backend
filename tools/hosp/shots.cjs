// Chụp màn hình app Bản đồ bệnh viện với DỮ LIỆU THẬT (research/hosp/bundle.json) trên GitHub Actions — máy có mạng nên ảnh bệnh viện hiện đúng.
// Training Hub giả lập (chỉ hsData / hsFollow), mọi ảnh tải thẳng từ website bệnh viện. Ảnh ra work/hosp-shots/ ⇒ artifact (kho riêng tư, không công khai).
const { chromium, devices } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path'); const zlib = require('zlib');
const ROOT = path.resolve(__dirname, '../..'), APP = path.join(ROOT, 'apps/hosp-portal'), OUT = path.join(ROOT, 'work/hosp-shots');
const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'research/hosp/bundle.json'))), GZ = zlib.gzipSync(JSON.stringify(B)).toString('base64');
const best = B.hosp.filter(h => h.ok).sort((a, b) => ((b.prof ? 2 : 0) + (b.gal || []).length / 10) - ((a.prof ? 2 : 0) + (a.gal || []).length / 10));
const ids = best.slice(0, 4).map(h => h.id);
const srv = http.createServer((q, r) => { let f = path.join(APP, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8797);
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch()); const log = [];
  const pages = ['#/map'].concat(ids.slice(0, 2).map(id => '#/map/' + id), ['#/gt'], ids.map(id => '#/gt/' + id), [ids[0] && '#/gt/' + ids[0] + '/kp', ids[0] && '#/gt/' + ids[0] + '/dv', '#/news', '#/ms', '#/ppl'].filter(Boolean));
  for (const [tag, opt] of [['desk', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ['mob', devices['iPhone 13']]]) {
    const ctx = await b.newContext({ ...opt, locale: 'vi-VN' });
    await ctx.addInitScript(() => { localStorage.setItem('mmh_tk', JSON.stringify({ tk: 'SHOT', exp: Date.now() + 9e8, user: { pic: 'Giang', local: 'mmh.product' } })); localStorage.setItem('tm_haspw:mmh.product', '1'); });
    await ctx.route(/script\.google\.com/, async rt => { const u = new URL(rt.request().url()); let a = u.searchParams.get('action');
      if (rt.request().method() === 'POST') a = new URLSearchParams(rt.request().postData() || '').get('action');
      const body = a === 'hsData' ? { ok: true, gen: B.gen, at: B.at, gz: GZ, follow: {}, me: 'Giang' } : { ok: true, follow: {} };
      await rt.fulfill({ contentType: 'application/json', body: JSON.stringify(body) }); });
    const p = await ctx.newPage(); p.on('pageerror', e => log.push(tag + ' lỗi ' + e.message));
    for (const h0 of pages) {
      const m = h0.match(/^(#\/gt\/[\w-]+)\/(kp|dv)$/), h = m ? m[1] : h0;
      await p.goto('http://127.0.0.1:8797/' + h, { waitUntil: 'load' }); await p.waitForTimeout(3500);
      if (m) { await p.evaluate(k => { const x = [...document.querySelectorAll('[data-gt2]')].find(y => y.dataset.gt2 === k); if (x) x.click(); }, m[2]); await p.waitForTimeout(800);
        await p.evaluate(() => { [...document.querySelectorAll('.udet')].filter(d => d.querySelector('.ktl,.bul')).slice(0, 2).forEach(d => d.open = true); }); }
      await p.evaluate(() => new Promise(r => { let y = 0; const t = setInterval(() => { window.scrollBy(0, 700); const el = document.querySelector('.det-pane:not(.hide)'); if (el) el.scrollBy(0, 700); y += 700; if (y > 6000) { clearInterval(t); window.scrollTo(0, 0); if (el) el.scrollTo(0, 0); r(); } }, 120); }));
      await p.waitForTimeout(2500);
      const imgs = await p.evaluate(() => { const a = [...document.images]; return { n: a.length, ok: a.filter(i => i.complete && i.naturalWidth > 0).length }; });
      log.push(`${tag} ${h0} · ảnh ${imgs.ok}/${imgs.n}`);
      await p.screenshot({ path: `${OUT}/${tag}_${h0.replace(/[#\/]+/g, '_')}.png`, fullPage: /gt/.test(h0) || /news|ms|ppl/.test(h0) });
    }
    await ctx.close();
  }
  await b.close(); srv.close(); fs.writeFileSync(OUT + '/log.txt', log.join('\n')); console.log(log.join('\n'));
})();
