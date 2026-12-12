const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await p.goto('file://' + __dirname + '/demo.html'); await p.waitForTimeout(400);
  await p.screenshot({ path: 's1_sp_dao.png' });
  await p.evaluate(() => { document.querySelector('[data-sug="Surgistar"]').click(); }); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelectorAll('h2')[1].scrollIntoView()); await p.screenshot({ path: 's2_sp_try.png' });
  await p.evaluate(() => document.querySelector('.mx th.b[data-b="Surgistar"]').click()); await p.waitForTimeout(300); await p.screenshot({ path: 's3_brand.png' });
  await p.evaluate(() => { document.querySelector('#drX').click(); document.querySelector('#modes button[data-k="cdt"]').click(); }); await p.waitForTimeout(400); await p.screenshot({ path: 's4_cdt.png' });
  await p.evaluate(() => document.querySelectorAll('h2')[3].scrollIntoView()); await p.screenshot({ path: 's5_cdt_tbl.png' });
  await p.evaluate(() => document.querySelector('tr.row[data-h]').click()); await p.waitForTimeout(300); await p.screenshot({ path: 's6_cdt_dr.png' });
  await p.evaluate(() => { const s = document.querySelector('#drB'); s.scrollTop = 900; }); await p.screenshot({ path: 's7_cdt_dr2.png' });
  await p.evaluate(() => { const s = document.querySelector('#drB'); s.scrollTop = s.scrollHeight; }); await p.screenshot({ path: 's8_cdt_dr3.png' });
  await p.evaluate(() => { document.querySelector('#drX').click(); document.querySelector('.seg button[data-g="MK-CHI"]').click(); }); await p.waitForTimeout(300); await p.screenshot({ path: 's9_cdt_chi.png' });
  console.log(errs.join('\n') || 'không lỗi'); await b.close();
})();
