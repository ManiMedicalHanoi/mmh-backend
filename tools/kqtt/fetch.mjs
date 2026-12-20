// KQTT Hub — LẤY NGUỒN cho build1 / build2 (13/12/2026, người dùng: Tender Result không còn dựng tay — dữ liệu luôn mới).
// node tools/kqtt/fetch.mjs <thư mục ra>   (cần WT_BOT_KEY; chỉ ĐỌC qua tender-info)
// Ra: mathang.json ({values:[head,…]} — tab "Mặt hàng" của kho Thị trường thầu · MMH) · hub/hh.json · hub/nt.json · hub/th.json · pk.json
//   hh = [Khu vực, Tỉnh thành, Chủ đầu tư, Số TBMT, Mã phần/lô, Nhà thầu trúng, Danh mục hàng hóa, Hãng, ĐVT, Khối lượng, Đơn giá]   (file tổng hàng hóa trúng thầu)
//   nt = [Số TBMT, Mã phần, Tên nhà thầu, Giá dự thầu, Kết quả]                                                          (file tổng nhà thầu tham dự)
//   th = [head, …rows] tab "Tổng hợp gói thầu" (Số TBMT · Chuyên khoa · Chủ đầu tư · Tỉnh thành · Khu vực)
//   pk = [{Khoá CĐT, Loại, Số, Tên gói, Ngày, …}] sheet ẩn THEO DÕI · GÓI THEO CĐT (botMarket op=pkcd)
// Thiếu / lỗi 1 nguồn ⇒ thoát mã 2 (workflow dùng lại data.json cũ + cảnh báo), KHÔNG dựng dữ liệu thiếu.
import fs from 'node:fs';
const OUT = process.argv[2] || 'work/kq';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const URL = B['tender-info'].url || ('https://script.google.com/macros/s/' + B['tender-info'].deploymentId + '/exec');
const KEY = process.env.WT_BOT_KEY || '';
if (!KEY) { console.error('Thiếu WT_BOT_KEY'); process.exit(2); }
fs.mkdirSync(OUT + '/hub', { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function post(body, tries = 5) {
  let last = '';
  for (let i = 0; i < tries; i++) {
    const t0 = Date.now();
    try {
      const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ key: KEY }, body)), redirect: 'follow' });
      const t = await r.text();
      try { const j = JSON.parse(t); if (j.ok) { console.log('  ' + body.action + (body.op ? ' ' + body.op : '') + (body.file ? ' ' + body.file : '') + ' off ' + (body.off || 0) + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s · ' + Math.round(t.length / 1024) + ' KB'); return j; } last = j.error || t.slice(0, 200); }
      catch (e) { last = 'không phải JSON: ' + t.slice(0, 160); }
    } catch (e) { last = 'lỗi mạng ' + e.message; }
    console.log('  thử lại (' + (i + 1) + '):', last);
    await sleep(15000 * (i + 1));
  }
  throw new Error(body.action + ' ' + (body.op || body.file || '') + ': ' + last);
}
/* đọc hết 1 nguồn theo trang (botMarket: next = 0 khi hết · botSheetRead: next = -1 khi hết) */
async function pages(body, n) {
  let off = 0, head = null, rows = [], guard = 0;
  for (;;) {
    const j = await post(Object.assign({}, body, { off, n }));
    if (!head) head = j.head || [];
    rows = rows.concat(j.rows || []);
    const nx = j.next;
    if (nx == null || nx <= 0 || nx <= off) break;
    off = nx; if (++guard > 60) throw new Error('quá nhiều trang ' + JSON.stringify(body));
  }
  return { head, rows };
}
const need = (head, names, what) => names.map(n => { const i = head.indexOf(n); if (i < 0) throw new Error(what + ': thiếu cột "' + n + '" (có: ' + head.slice(0, 40).join(' | ') + ')'); return i; });
const S = v => v == null ? '' : v;

/* ĐỌC THEO GÓI (15/12/2026, tender-info MMH_WatchInc.gs ▸ botSheetPkg): bản lưu lần trước (mã hoá AES-256-GCM bằng khoá bot — kho công khai, bộ nhớ đệm GitHub
   ai mở PR từ kho phụ cũng đọc được) ⇒ chỉ hỏi máy chủ dòng của gói MỚI / ĐỔI (chữ ký "Nguồn đã gộp"); gói biến mất ⇒ bỏ.
   Đọc ĐỦ khi: chưa có bản lưu · khác ngày (lượt đầu mỗi ngày) · KQ_FULL=1 · Σ dòng theo Khoá lệch máy chủ · máy chủ báo dời dòng. */
import crypto from 'node:crypto';
const CACHE = process.env.KQ_CACHE || 'work/kqcache', DAY = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), FULL = process.env.KQ_FULL === '1';
const ck = crypto.createHash('sha256').update('kqtt-cache|' + KEY).digest();
function cacheLoad(name) { try { const b = fs.readFileSync(CACHE + '/' + name + '.bin'), iv = b.subarray(0, 12), tag = b.subarray(12, 28), d = crypto.createDecipheriv('aes-256-gcm', ck, iv); d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); } catch (e) { return null; } }
function cacheSave(name, o) { fs.mkdirSync(CACHE, { recursive: true }); const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', ck, iv);
  const body = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]); fs.writeFileSync(CACHE + '/' + name + '.bin', Buffer.concat([iv, c.getAuthTag(), body])); }
async function incRead(file, cols, n) {
  const C = cols.concat(['Khoá']), sig0 = await post({ action: 'botSheetPkg', file, op: 'sig' }), sig = Object.fromEntries(sig0.sig);
  let c = cacheLoad(file), why = !c ? 'chưa có bản lưu' : c.day !== DAY ? 'lượt đầu ngày' : FULL ? 'KQ_FULL' : JSON.stringify(c.cols) !== JSON.stringify(C) ? 'đổi cột' : '';
  const full = async reason => {
    console.log('  đọc đủ (' + reason + ')');
    const r = await pages({ action: 'botSheetRead', file, cols: JSON.stringify(C) }, 20000), ik = r.head.indexOf('Khoá'), by = {}, cnt = {};
    if (ik < 0) throw new Error('file tổng ' + file + ': không có cột Khoá');
    for (const row of r.rows) { const k = String(S(row[ik])); (by[k] = by[k] || []).push(row); if (k) cnt[k] = (cnt[k] || 0) + 1; }
    return { v: 1, day: DAY, cols: C, head: r.head, by, cnt, sig, mode: 'full' };
  };
  if (!why) {
    const ch = Object.keys(sig).filter(k => c.sig[k] !== sig[k]), gone = Object.keys(c.sig).filter(k => !(k in sig));
    for (const k of gone) { delete c.by[k]; delete c.cnt[k]; }
    let moved = 0;
    for (let i = 0; i < ch.length; i += 300) {
      const r = await post({ action: 'botSheetPkg', file, op: 'rows', nos: ch.slice(i, i + 300), cols: JSON.stringify(C) });
      if (r.moved) moved = 1;
      for (const k of Object.keys(r.by)) { delete c.by[k]; if (r.by[k].length) c.by[k] = r.by[k]; c.cnt[k] = r.cnt[k] || 0; if (!c.cnt[k]) delete c.cnt[k]; }
    }
    const tot = Object.values(c.cnt).reduce((s, x) => s + x, 0);
    console.log('  theo gói: đổi ' + ch.length + ' · bỏ ' + gone.length + ' · Σ dòng có Khoá ' + tot + ' / máy chủ ' + sig0.nKey);
    if (moved) why = 'file đang được gộp, dòng dời';
    else if (tot !== sig0.nKey) why = 'lệch số dòng (' + tot + ' ≠ ' + sig0.nKey + ')';
    else { c.sig = sig; c.mode = 'inc'; c.ch = ch.length; }
  }
  if (why) c = await full(why);
  cacheSave(file, c);
  const ik = c.head.indexOf('Khoá'), rows = [];
  for (const k of Object.keys(c.by)) for (const r of c.by[k]) rows.push(ik >= 0 ? r.filter((_, i) => i !== ik) : r);
  return { head: c.head.filter(h => h !== 'Khoá'), rows, mode: c.mode, ch: c.ch || 0 };
}

const t0 = Date.now(), stat = {};
try {
  // ① kho Thị trường thầu · MMH ▸ Mặt hàng
  console.log('① Mặt hàng (kho Thị trường thầu · MMH)');
  const mh = await pages({ action: 'botMarket', op: 'read', book: 'surg', tab: 'Mặt hàng' }, 6000);
  if (mh.rows.length < 1000) throw new Error('tab Mặt hàng chỉ có ' + mh.rows.length + ' dòng');
  fs.writeFileSync(OUT + '/mathang.json', JSON.stringify({ values: [mh.head].concat(mh.rows) }));
  stat.mathang = mh.rows.length;

  // ② file tổng hàng hóa trúng thầu
  console.log('② Hàng hóa trúng thầu (file tổng)');
  const HHC = ['Khu vực', 'Tỉnh thành', 'Chủ đầu tư', 'Số TBMT', 'Mã phần/lô', 'Nhà thầu trúng thầu', 'Danh mục hàng hóa', 'Hãng sản xuất', 'Nhãn hiệu', 'Đơn vị tính', 'Khối lượng', 'Đơn giá trúng thầu'];
  const hh = await incRead('hh', HHC, 20000); stat.hhMode = hh.mode + (hh.mode === 'inc' ? ' ' + hh.ch + ' gói' : '');
  const ih = need(hh.head, HHC, 'file tổng hàng hóa');
  const hhRows = hh.rows.map(r => { const g = k => S(r[ih[HHC.indexOf(k)]]);
    return [g('Khu vực'), g('Tỉnh thành'), g('Chủ đầu tư'), g('Số TBMT'), g('Mã phần/lô'), g('Nhà thầu trúng thầu'), g('Danh mục hàng hóa'), g('Hãng sản xuất') || g('Nhãn hiệu'), g('Đơn vị tính'), g('Khối lượng'), g('Đơn giá trúng thầu')]; });
  if (hhRows.length < 10000) throw new Error('file tổng hàng hóa chỉ có ' + hhRows.length + ' dòng');
  fs.writeFileSync(OUT + '/hub/hh.json', JSON.stringify(hhRows));
  stat.hh = hhRows.length;

  // ③ file tổng nhà thầu tham dự
  console.log('③ Nhà thầu tham dự (file tổng)');
  const NTC = ['Số TBMT', 'Mã phần (lô)', 'Tên nhà thầu', 'Giá dự thầu', 'Kết quả'];
  const nt = await incRead('nt', NTC, 20000); stat.ntMode = nt.mode + (nt.mode === 'inc' ? ' ' + nt.ch + ' gói' : '');
  const it = need(nt.head, NTC, 'file tổng nhà thầu');
  const ntRows = nt.rows.map(r => it.map(i => S(r[i])));
  if (ntRows.length < 5000) throw new Error('file tổng nhà thầu chỉ có ' + ntRows.length + ' dòng');
  fs.writeFileSync(OUT + '/hub/nt.json', JSON.stringify(ntRows));
  stat.nt = ntRows.length;

  // ④ Tổng hợp gói thầu (chuyên khoa theo hồ sơ)
  console.log('④ Tổng hợp gói thầu');
  const THC = ['Số TBMT', 'Chuyên khoa', 'Chủ đầu tư', 'Tỉnh thành', 'Khu vực'];
  const th = await pages({ action: 'botSheetRead', file: 'sum', cols: JSON.stringify(THC) }, 20000);
  const iT = THC.map(n => th.head.indexOf(n));
  fs.writeFileSync(OUT + '/hub/th.json', JSON.stringify([THC].concat(th.rows.map(r => iT.map(i => i >= 0 ? S(r[i]) : '')))));
  stat.th = th.rows.length;

  // ⑤ mọi gói Báo Đấu Thầu (THEO DÕI · GÓI THEO CĐT)
  console.log('⑤ Gói theo chủ đầu tư (Báo Đấu Thầu)');
  const pk = await pages({ action: 'botMarket', op: 'pkcd' }, 15000);
  need(pk.head, ['Loại', 'Số', 'Tên gói', 'Ngày', 'Chủ đầu tư'], 'GÓI THEO CĐT');
  if (pk.rows.length < 5000) throw new Error('GÓI THEO CĐT chỉ có ' + pk.rows.length + ' dòng');
  fs.writeFileSync(OUT + '/pk.json', JSON.stringify(pk.rows.map(r => Object.fromEntries(pk.head.map((h, i) => [h, S(r[i])])))));
  stat.pk = pk.rows.length;

  /* 21/12/2026 (rà soát hiển thị): 3 nguồn BỔ SUNG — lỗi thì bỏ qua (không làm hỏng lượt dựng), build2 coi như không có.
     ⑥ bảng nhà thầu của BIÊN BẢN MỞ THẦU (gói đã mở thầu, chưa có kết quả) — file tổng riêng (MMH_WatchMerge.gs KIND.mo)
     ⑦ gói có dòng danh mục Claude đã xác nhận là sản phẩm MMH trong HSMT / QĐ KHLCNT (botMarket op=docl) ⇒ {số gói: bit chuyên khoa 1 mắt · 2 răng · 4 ngoại}
     ⑧ gói NPP của MMH đang dự (file thầu Hùng Vĩ / iCare còn ghi Pending) */
  for (const f of ['mo.json', 'docl.json', 'npp.json']) fs.writeFileSync(OUT + '/hub/' + f, f === 'mo.json' ? '[]' : '{}');
  try {
    console.log('⑥ Nhà thầu tham dự của biên bản mở thầu');
    await post({ action: 'botSheetPkg', file: 'mo', op: 'sig' }, 1);
    const MOC = ['Số TBMT', 'Mã phần (lô)', 'Tên nhà thầu', 'Giá dự thầu', 'Giá dự thầu sau giảm giá'];
    const mo = await incRead('mo', MOC, 20000), im = need(mo.head, MOC, 'file tổng mở thầu');
    const moRows = mo.rows.map(r => [S(r[im[0]]), S(r[im[1]]), S(r[im[2]]), S(r[im[4]]) || S(r[im[3]])]).filter(r => r[0] && r[2]);
    fs.writeFileSync(OUT + '/hub/mo.json', JSON.stringify(moRows)); stat.mo = moRows.length;
  } catch (e) { console.log('  (bỏ qua) bảng mở thầu:', e.message); stat.mo = -1; }
  try {
    console.log('⑦ Gói có dòng sản phẩm MMH đã xác nhận trong hồ sơ');
    const r = await post({ action: 'botMarket', op: 'docl' }, 3), o = {};
    for (const [b, L] of Object.entries(r.ix || {})) { let sp = 0; for (const l of L) { const c = String(l[11] || ''); sp |= /^NK/.test(c) || l[1] === 'dent' ? 2 : /^NG/.test(c) ? 4 : 1; } o[String(b).toUpperCase().replace(/-\d+$/, '')] = sp; }
    fs.writeFileSync(OUT + '/hub/docl.json', JSON.stringify(o)); stat.docl = Object.keys(o).length;
  } catch (e) { console.log('  (bỏ qua) dòng hồ sơ đã xác nhận:', e.message); stat.docl = -1; }
  try {
    console.log('⑧ Gói NPP của MMH đang dự (file thầu NPP)');
    const o = {}, d = new Date(Date.now() - 240 * 864e5), frm = d.getUTCFullYear() * 100 + d.getUTCMonth() + 1;
    for (const [k, nm] of [['tender-hungvi', 'Hùng Vĩ'], ['tender-icare', 'I-Care']]) {
      const u = (B[k] || {}).url; if (!u) continue;
      const j = await (await fetch(u + '?action=winMap&from=' + frm, { redirect: 'follow', signal: AbortSignal.timeout(90000) })).json();
      for (const r of j.rows || []) { const rs = String(r.result || '').trim(); if (rs && !/^pend/i.test(rs)) continue; /* cùng luật npp_report.load_npp: trống hoặc Pending */ const no = String(r.tbmt || '').toUpperCase().replace(/\s+/g, '').replace(/-\d+$/, ''); if (/^IB\d{8,12}$/.test(no)) o[no] = nm; }
    }
    fs.writeFileSync(OUT + '/hub/npp.json', JSON.stringify(o)); stat.npp = Object.keys(o).length;
  } catch (e) { console.log('  (bỏ qua) gói NPP đang dự:', e.message); stat.npp = -1; }
} catch (e) {
  console.error('✗ LẤY NGUỒN LỖI:', e.message);
  fs.writeFileSync(OUT + '/fetch-error.txt', e.message);
  process.exit(2);
}
stat.sec = Math.round((Date.now() - t0) / 1000);
fs.writeFileSync(OUT + '/fetch-stat.json', JSON.stringify(stat));
console.log('Lấy nguồn xong:', JSON.stringify(stat));
