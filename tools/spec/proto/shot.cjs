const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const mk = async (w, h, sf) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: sf || 1 }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); }); await p.goto('file://' + __dirname + '/demo.html'); await p.waitForTimeout(400); return p; };
  const ovf = async (p, tag) => { const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth })); if (r.sw > r.iw + 1) errs.push('TRÀN NGANG ' + tag + ' ' + r.sw + '/' + r.iw); };
  const cl = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('không thấy ' + s); e.click(); }, sel);
  // máy tính
  let p = await mk(1500, 950);
  await p.screenshot({ path: 'n1_crit.png' });
  for (const id of ['K03', 'K11', 'K16']) await p.evaluate(i => document.querySelector(`.cr[data-c="${i}"] input`).click(), id);
  await p.waitForTimeout(200); await p.screenshot({ path: 'n2_set.png' });
  await cl(p, '#sV button[data-k="b"]'); await p.waitForTimeout(200); await p.screenshot({ path: 'n3_brand.png' });
  await cl(p, '#bL button[data-k="MANI"]'); await p.waitForTimeout(200); await p.screenshot({ path: 'n3b_mani.png' });
  await cl(p, '#modes button[data-k="cdt"]'); await p.waitForTimeout(300); await p.screenshot({ path: 'n4_cdt.png' });
  await cl(p, '#hL button[data-k]:nth-of-type(2)'); await p.waitForTimeout(300); await p.screenshot({ path: 'n5_hosp.png' });
  await p.evaluate(() => { document.querySelector('#R').scrollTop = 900; }); await p.screenshot({ path: 'n6_hosp2.png' });
  await p.evaluate(() => { const r = document.querySelector('#R'); r.scrollTop = r.scrollHeight; }); await p.screenshot({ path: 'n7_hosp3.png' });
  await cl(p, '#perB'); await p.waitForTimeout(200); await p.screenshot({ path: 'n8_pop.png' });
  await cl(p, '#pop .ops button[data-k="12m"]'); await p.waitForTimeout(300);
  const t1 = await p.evaluate(() => document.querySelector('#foot').textContent);
  await p.fill('#d0', '2026-09-01'); await p.dispatchEvent('#d0', 'change'); await p.waitForTimeout(300);
  const t2 = await p.evaluate(() => document.querySelector('#foot').textContent + ' | ' + document.querySelector('#perB').textContent);
  console.log('12 tháng:', t1); console.log('tự chọn:', t2); await p.screenshot({ path: 'n9_range.png' });
  await cl(p, '#sG button[data-k="MK-CHI"]'); await p.waitForTimeout(300); await cl(p, '#modes button[data-k="sp"]'); await p.waitForTimeout(300); await p.screenshot({ path: 'n10_chi.png' });
  // bấm thử mọi hãng + 40 chủ đầu tư để bắt lỗi
  await cl(p, '#perB'); await cl(p, '#pop .ops button[data-k="all"]');
  for (const g of ['MK-DAO', 'MK-CHI']) { await cl(p, `#sG button[data-k="${g}"]`); await cl(p, '#sV button[data-k="b"]'); const n = await p.evaluate(() => document.querySelectorAll('#bL button[data-k]').length);
    for (let i = 0; i < n; i++) await p.evaluate(i => document.querySelectorAll('#bL button[data-k]')[i].click(), i);
    await cl(p, '#sV button[data-k="c"]'); const m = await p.evaluate(() => document.querySelectorAll('.cr').length); for (let i = 0; i < m; i++) await p.evaluate(i => document.querySelectorAll('.cr button')[i].click(), i);
    await cl(p, '#modes button[data-k="cdt"]'); for (let i = 0; i < 31; i++) await p.evaluate(i => { const l = document.querySelectorAll('#hL button[data-k]'); if (l[i]) l[i].click(); }, i); await cl(p, '#modes button[data-k="sp"]'); }
  await p.close();
  // điện thoại
  p = await mk(390, 844, 2); await ovf(p, 'crit'); await p.screenshot({ path: 'p1_crit.png' });
  for (const id of ['K03', 'K11']) await p.evaluate(i => document.querySelector(`.cr[data-c="${i}"] input`).click(), id);
  await p.waitForTimeout(200); await ovf(p, 'set'); await p.screenshot({ path: 'p2_set.png' });
  await cl(p, '#sbGo'); await p.waitForTimeout(700); await p.screenshot({ path: 'p3_setres.png' });
  await cl(p, '#sV button[data-k="b"]'); await p.waitForTimeout(200); await cl(p, '#bL button[data-k]:nth-of-type(2)'); await p.waitForTimeout(300); await ovf(p, 'brand'); await p.screenshot({ path: 'p4_brand.png' });
  await cl(p, '#modes button[data-k="cdt"]'); await p.waitForTimeout(300); await ovf(p, 'cdt'); await p.screenshot({ path: 'p5_cdt.png' });
  await cl(p, '#hL button[data-k]:nth-of-type(2)'); await p.waitForTimeout(300); await ovf(p, 'hosp'); await p.screenshot({ path: 'p6_hosp.png' });
  await p.evaluate(() => scrollBy(0, 1500)); await p.waitForTimeout(100); await p.screenshot({ path: 'p7_hosp2.png' });
  await p.screenshot({ path: 'p8_hosp_full.png', fullPage: true });
  console.log(errs.join('\n') || 'không lỗi'); await b.close();
})();
