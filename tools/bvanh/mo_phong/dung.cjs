// Dựng ảnh mô phỏng: node dung.cjs <danh sách.json> <thư mục ra> [từ] [bước]  ⇒ <mã>.jpg  (Chromium vẽ bằng CPU, không cần card đồ hoạ)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [, , ds, ra, a = '0', b = '1'] = process.argv, L = JSON.parse(fs.readFileSync(ds, 'utf8')).filter((_, i) => i % +b === +a); fs.mkdirSync(ra, { recursive: true });
  const B = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let p, n = 0, t0 = Date.now();
  const mo = async () => { p = await B.newPage(); p.on('pageerror', e => console.log('lỗi trang', e.message.slice(0, 200))); await p.setContent('<canvas id="c"></canvas>'); await p.addScriptTag({ path: path.join(__dirname, 'nha.js') }); };
  await mo();
  for (const r of L) {
    const f = path.join(ra, r.id + '.jpg'); if (fs.existsSync(f)) continue;
    for (let k = 0; k < 2; k++) try { const d = await p.evaluate(x => { VE(x); return XUAT(); }, r); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); n++; break; } catch (e) { console.log('hỏng', r.id, String(e.message).slice(0, 160)); await p.close().catch(() => 0); await mo(); }
    if (n % 40 === 0) { console.log(n, '/', L.length, Math.round((Date.now() - t0) / 1000) + ' giây'); await p.close(); await mo(); }   // mở trang mới để trả bộ nhớ
  }
  console.log('XONG', n, Math.round((Date.now() - t0) / 1000) + ' giây'); await B.close();
})();
