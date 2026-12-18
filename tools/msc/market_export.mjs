// RÀ SOÁT HỆ THỐNG THẦU (02/12/2026, người dùng yêu cầu tổng quan + rà tên bệnh viện giữa các nguồn) — CHỈ ĐỌC.
// Chạy trong workflow "Thầu — xuất dữ liệu rà soát" (WT_BOT_KEY): gọi các lệnh ĐỌC của tender-hungvi / tender-icare (winMap, kqttMap),
// crm-surgical / crm-dental (customerIndex, fuFcDiag, fuRecent, tauRun dry=1), tender-info (wPing, botNames, bot… op=status, botSheetRead, botTT57 hits),
// training (fuKick / rhNotifyMail op=status) ⇒ work/*.json ⇒ workflow MÃ HOÁ bằng research/market/pub.pem rồi commit lên nhánh phiên Claude.
// Không lệnh nào ghi dữ liệu (tauRun luôn dry=1).
import fs from 'node:fs';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const KEY = process.env.WT_BOT_KEY || '';
const U = k => B[k].url || ('https://script.google.com/macros/s/' + B[k].deploymentId + '/exec');
const SK = k => String(B[k].sheetId || '').slice(-8), CK = k => String(B[k].scriptId || '').slice(-8);
fs.mkdirSync('work', { recursive: true });
const log = [];
const get = async (k, q, tries = 3) => {
  const url = U(k) + '?' + new URLSearchParams(q).toString();
  for (let i = 0; i < tries; i++) {
    const t0 = Date.now();
    try {
      const r = await fetch(url, { redirect: 'follow' }), t = await r.text();
      try { const j = JSON.parse(t); log.push(k + ' ' + q.action + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + 's ' + t.length + 'B'); return j; }
      catch (e) { console.log(k, q.action, 'không phải JSON:', t.slice(0, 200)); }
    } catch (e) { console.log(k, q.action, 'lỗi mạng', e.message); }
    await new Promise(r => setTimeout(r, 6000 * (i + 1)));
  }
  return { ok: false, error: 'không gọi được' };
};
const post = async (b, tries = 4) => {
  for (let i = 0; i < tries; i++) {
    const t0 = Date.now();
    try {
      const r = await fetch(U('tender-info'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ key: KEY }, b)), redirect: 'follow' });
      const t = await r.text();
      try { const j = JSON.parse(t); log.push('tender-info ' + b.action + ' ' + (b.op || '') + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + 's ' + t.length + 'B'); if (j && j.code === 'BUSY') throw new Error('BUSY'); return j; }
      catch (e) { console.log(b.action, b.op || '', e.message === 'BUSY' ? 'máy chủ bận' : 'không phải JSON: ' + t.slice(0, 200)); }
    } catch (e) { console.log(b.action, 'lỗi mạng', e.message); }
    await new Promise(r => setTimeout(r, 10000 * (i + 1)));
  }
  return { ok: false, error: 'không gọi được' };
};
const save = (name, obj) => { fs.writeFileSync('work/' + name + '.json', JSON.stringify(obj)); console.log('ghi', name, JSON.stringify(obj).length, 'B'); };

// 13/12/2026: run.txt có chữ "goods" ⇒ CHỈ xuất sheet chính file tổng hàng hóa (mọi mặt hàng của mọi gói đã tải, cột gọn) — rà bộ từ khoá tải KQTT.
if (KEY && /goods/i.test(fs.existsSync('research/market/run.txt') ? fs.readFileSync('research/market/run.txt', 'utf8') : '')) {
  const cols = ['Chủ đầu tư', 'Tên gói thầu', 'Số TBMT', 'Tên phần/lô', 'Danh mục hàng hóa', 'Mặt hàng dự thầu', 'Ký mã hiệu', 'Nhãn hiệu', 'Hãng sản xuất',
    'Chủng loại (Models)', 'Đơn vị tính', 'Khối lượng', 'Đơn giá trúng thầu', 'Nhà thầu trúng thầu'];
  const out = { head: null, rows: [], pages: [] }; let o = 0;
  while (o >= 0) {
    const r = await post({ action: 'botSheetRead', tab: '', cols: JSON.stringify(cols), off: o, n: 15000 });
    if (!r.ok) { out.err = r.error; break; }
    out.head = r.head; out.dataRows = r.dataRows; out.rows.push(...r.rows); out.pages.push([o, r.read]); o = r.next;
  }
  save('goods_main', out);
  fs.writeFileSync('work/log.txt', log.join('\n')); console.log(log.join('\n')); process.exit(0);
}
// 18/12/2026 (2): run.txt có chữ "dentmap" ⇒ khung Tender Map nhóm Nha khoa: kho Thị trường thầu tab "Bệnh viện × sản phẩm" + "Mặt hàng" + cơ hội Sales CRM Dental (fuRevSum) + khách CRM Dental.
if (KEY && /\bdentmap\b/i.test(fs.existsSync('research/market/run.txt') ? fs.readFileSync('research/market/run.txt', 'utf8') : '')) {
  const pg = async (b) => { const r0 = { head: null, rows: [] }; let off = 0, guard = 0;
    for (;;) { const r = await post(Object.assign({ off, n: 4000 }, b)); if (!r.ok) { r0.err = r.error; break; } r0.head = r0.head || r.head || r.cols; r0.rows.push(...(r.rows || [])); if (!(r.next > 0) || ++guard > 200) break; off = r.next; }
    return r0; };
  save('dm_fac', await pg({ action: 'botMarket', op: 'read', tab: 'Bệnh viện × sản phẩm' }));
  save('dm_items', await pg({ action: 'botMarket', op: 'read', tab: 'Mặt hàng' }));
  save('dm_rev', await get('crm-dental', { action: 'fuRevSum', key: SK('crm-dental') }));
  save('dm_cust', await get('crm-dental', { action: 'customerIndex' }));
  fs.writeFileSync('work/log.txt', log.join('\n')); console.log(log.join('\n')); process.exit(0);
}
// 18/12/2026: run.txt có chữ "dent" ⇒ cơ hội thầu nha khoa toàn quốc (NPP tự dự hay qua đại lý thầu): hàng hóa trúng thầu KÈM phần / lô (cột gọn),
// danh mục hàng hóa HSMT / QĐ KHLCNT của gói đang có (docl all), gói Báo Đấu Thầu từ 01/06/2026 (plan), gói đã tải (pkgs). CHỈ ĐỌC.
if (KEY && /\bdent\b/i.test(fs.existsSync('research/market/run.txt') ? fs.readFileSync('research/market/run.txt', 'utf8') : '')) {
  const cols = ['Khu vực', 'Tỉnh thành', 'Chủ đầu tư', 'Tên gói thầu', 'Số TBMT', 'Mã phần/lô', 'Tên phần/lô', 'Danh mục hàng hóa', 'Mặt hàng dự thầu', 'Hãng sản xuất',
    'Đơn vị tính', 'Khối lượng', 'Đơn giá trúng thầu', 'Thành tiền (đã bao gồm thuế, phí, lệ phí)', 'Nhà thầu trúng thầu', 'Gộp lúc'];
  const out = { head: null, rows: [], pages: [] }; let o = 0;
  while (o >= 0) {
    const r = await post({ action: 'botSheetRead', tab: '', cols: JSON.stringify(cols), off: o, n: 15000 });
    if (!r.ok) { out.err = r.error; break; }
    out.head = r.head; out.dataRows = r.dataRows; out.rows.push(...r.rows); out.pages.push([o, r.read]); o = r.next;
  }
  save('dent_goods', out);
  save('dent_docl', await post({ action: 'botMarket', op: 'docl', all: 1, maxR: 400 }));
  const pg = async (b) => { const r0 = { head: null, rows: [] }; let off = 0, guard = 0;
    for (;;) { const r = await post(Object.assign({ off, n: 5000 }, b)); if (!r.ok) { r0.err = r.error; break; } r0.head = r0.head || r.head || r.cols; r0.rows.push(...(r.rows || [])); if (!(r.next > 0) || ++guard > 100) break; off = r.next; }
    return r0; };
  save('dent_plan', await pg({ action: 'botMarket', op: 'plan', since: '2026-06-01' }));
  save('dent_pkgs', await pg({ action: 'botMarket', op: 'pkgs' }));
  fs.writeFileSync('work/log.txt', log.join('\n')); console.log(log.join('\n')); process.exit(0);
}
// 0. Đầu vào bộ dựng kho Thị trường thầu (để chạy thử tools/market/build.mjs cục bộ). run.txt có chữ "market" ⇒ chỉ xuất phần này.
const ONLY_MARKET = /market/i.test(fs.existsSync('research/market/run.txt') ? fs.readFileSync('research/market/run.txt', 'utf8') : '');
if (KEY) {
  const pg = async (b) => { const out = { head: null, rows: [] }; let off = 0, guard = 0;
    for (;;) { const r = await post(Object.assign({ off, n: 4000 }, b)); if (!r.ok) { out.err = r.error; break; } out.head = out.head || r.head || r.cols; out.rows.push(...(r.rows || [])); if (!(r.next > 0) || ++guard > 100) break; off = r.next; }
    return out; };
  save('mk_pkgs', await pg({ action: 'botMarket', op: 'pkgs' }));
  save('mk_plan', await pg({ action: 'botMarket', op: 'plan', since: '2025-06-01' }));
  for (const t of ['npp', 'open', 'win', 'oth']) save('mk_bk_' + t, await pg({ action: 'botMarket', op: 'bk', tab: t }));
  const fu = []; for (let off = 0; off < 3000; off += 80) { const r = await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'fu', days: '400', off: String(off), n: '80' }); if (!r.ok || !r.fu) break; fu.push(...r.fu.rows); if (off + 80 >= r.fu.total) break; }
  save('mk_fu', fu);
  save('mk_hh', await pg({ action: 'botSheetRead', tab: 'SP liên quan · Ngoại khoa & Nhãn khoa', cols: '[]', n: 8000 }));
}
if (ONLY_MARKET) { save('hv_win', await get('tender-hungvi', { action: 'winMap', from: '202201' })); save('ic_win', await get('tender-icare', { action: 'winMap', from: '202201' }));
  save('kq', await get('tender-hungvi', { action: 'kqttMap', from: '202201' })); save('crm_surg_cust', await get('crm-surgical', { action: 'customerIndex' }));
  fs.writeFileSync('work/log.txt', log.join('\n')); console.log(log.join('\n')); process.exit(0); }
// 1. Thầu NPP + KQTT dao toàn quốc (công khai, chỉ đọc)
save('hv_win', await get('tender-hungvi', { action: 'winMap', from: '202201', fresh: '1' }));
save('ic_win', await get('tender-icare', { action: 'winMap', from: '202201', fresh: '1' }));
save('kq', await get('tender-hungvi', { action: 'kqttMap', from: '202201', fresh: '1' }));
// 2. Khách CRM
save('crm_surg_cust', await get('crm-surgical', { action: 'customerIndex' }));
save('crm_dent_cust', await get('crm-dental', { action: 'customerIndex' }));
// 3. Follow up by Account + Theo dõi thầu (khoá file, chỉ đọc)
save('fa_diag', await get('crm-surgical', { action: 'fuFcDiag', key: SK('crm-surgical') }));
save('fu_recent', await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'sum', days: '60', full: '1' }));
save('fu_recent_src', { HV: await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'src', src: 'HV', n: '80', full: '1' }),
  IC: await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'src', src: 'IC', n: '80', full: '1' }),
  KQ: await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'src', src: 'KQ', n: '80', full: '1' }) });
save('tau_surg_dry', await get('crm-surgical', { action: 'tauRun', key: SK('crm-surgical'), dry: '1' }));
save('tau_dent_dry', await get('crm-dental', { action: 'tauRun', key: SK('crm-dental'), dry: '1' }));
// 4. tender-info: trạng thái các luồng (chỉ đọc)
save('wping', await get('tender-info', { action: 'wPing' }));
if (KEY) {
  const st = {};
  for (const [a, op] of [['botBook', 'status'], ['botText', 'status'], ['botRoute', 'status'], ['botRoute', 'feedstat'], ['botNpp', 'status'], ['botDigest', 'status'],
    ['botSuspect', 'status'], ['botExtDiag', ''], ['botTT57', 'status'], ['botBook', 'price']]) st[a + ':' + op] = await post({ action: a, op });
  save('status', st);
  save('names', await post({ action: 'botNames' }));
  // GÓI TÌM THẤY dạng gọn (trạng thái tải hồ sơ)
  const hits = []; let off = 0;
  for (;;) { const r = await post({ action: 'botTT57', op: 'hits', off, n: 1500 }); if (!r.ok) { hits.push({ err: r.error }); break; } hits.push(...(r.rows || r.hits || [])); if (!(r.next > 0) || !(r.rows || r.hits || []).length) break; off = r.next; }
  save('hits', hits);
  // file tổng hàng hóa: tab SP liên quan Ngoại khoa & Nhãn khoa + Nha khoa (đủ cột), sheet chính chỉ cột tên / CĐT / tỉnh / hãng
  for (const [name, tab, cols] of [['hh_surg', 'SP liên quan · Ngoại khoa & Nhãn khoa', []], ['hh_dent', 'SP liên quan · Nha khoa', []],
    ['hh_main', '', ['Khu vực', 'Tỉnh thành', 'Chủ đầu tư', 'Số TBMT', 'Danh mục hàng hóa', 'Hãng sản xuất', 'Khối lượng', 'Đơn giá trúng thầu', 'Tên nhà thầu', 'Nhà thầu trúng thầu']]]) {
    const out = { head: null, rows: [], pages: [] }; let o = 0;
    while (o >= 0) {
      const r = await post({ action: 'botSheetRead', tab, cols: JSON.stringify(cols), off: o, n: 8000 });
      if (!r.ok) { out.err = r.error; break; }
      out.head = r.head; out.allHead = r.allHead; out.dataRows = r.dataRows; out.rows.push(...r.rows); out.pages.push([o, r.read]); o = r.next;
    }
    save(name, out);
  }
}
// 5. Training Hub: lượt đánh thức tự động
save('train', { fuKick: await get('training', { action: 'fuKick', key: CK('training'), op: 'status' }), notifyMail: await get('training', { action: 'rhNotifyMail', key: CK('training'), op: 'status' }) });
fs.writeFileSync('work/log.txt', log.join('\n'));
console.log(log.join('\n'));
