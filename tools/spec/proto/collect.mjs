// Gom dòng trúng thầu dao + chỉ khâu nhãn khoa 2024–2026 theo hãng (KQTT lịch sử đã làm sạch) — bản nháp trong scratchpad
import fs from 'node:fs'; import vm from 'node:vm';
const BK = process.env.SPEC_BACKEND || new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''), TR = process.env.SPEC_TENDER_RESULT || BK + '/../tender-result';   // kho Tender-Result (clone cạnh kho này)
const G = { console, Utilities: {}, PropertiesService: { getScriptProperties: () => ({ getProperty: () => '' }) } }; vm.createContext(G);
vm.runInContext(fs.readFileSync(BK + '/backends/tender-info/MMH_WatchSuspect.gs', 'utf8'), G);
const src = fs.readFileSync(BK + '/tools/market/build.mjs', 'utf8');
const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9&.,\/\-°+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const cut = src.slice(src.indexOf('const BRANDS = ['), src.indexOf('const WIN_BRAND'));
const { brandStd, brandFromName } = new Function('fold', cut + '; return { brandStd, brandFromName };')(s => fold(s).replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim());
function csv(text) { const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map(h => h.replace(/^﻿/, '')); return rows.filter(r => r.length > 5).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || '']))); }
const num = v => G.wtqNum_(v);
const NOISE = { 'MK-DAO': /dien|cao tan|luoi dao (mo )?so|dao mo so \d|can dao|tay dao/, 'MK-CHI': /bach chi|xuyen khung|cam thao|stent|\bvien\b/ };
const out = [], drop = {};
for (const r of csv(fs.readFileSync(TR + '/processed/KQTT/KQTT_Nhan_khoa.csv', 'utf8'))) {
  const g = r.nhom_sp_mmh; if (g !== 'MK-DAO' && g !== 'MK-CHI') continue;
  const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(r['Ngày đăng tải KQLCNT']) || /(\d{2})\/(\d{2})\/(\d{4})/.exec(r['Ngày ban hành quyết định']); if (!m) continue;
  const d = m[3] + '-' + m[2] + '-' + m[1]; if (d < '2024-01-01') continue;
  const name = r['Tên thiết bị, vật tư y tế'], cfg = r['Cấu hình, tính năng kỹ thuật cơ bản'], price = num(r['Đơn giá trúng thầu']);
  if (NOISE[g].test(fold(name))) { drop.noise = (drop.noise || 0) + 1; continue; }
  const unit = fold(r['Đơn vị tính']); const pc = /^(cai|chiec|luoi|soi|tep|cay)$/.test(unit) ? price : 0;
  const why = G.wtqStrict_(g, name, { buyer: r['Tên CĐT'], cfg, price, pc: g === 'MK-DAO' ? pc : 0 });
  if (why) { drop[why.slice(0, 40)] = (drop[why.slice(0, 40)] || 0) + 1; continue; }
  let b = brandStd(r['Hãng sản xuất']) || brandStd(r['Nhãn hiệu']), bs = 'hồ sơ';
  if (!b) { b = brandFromName(name, r['Kỹ mã hiệu'], r['Nhãn hiệu'], r['Chủng loại (model)']); bs = 'tên hàng'; }
  out.push({ g, d, name, unit: r['Đơn vị tính'], qty: num(r['Khối lượng']), origin: r['Xuất xứ (quốc gia, vùng lãnh thổ)'], code: r['Kỹ mã hiệu'], label: r['Nhãn hiệu'], maker: r['Hãng sản xuất'], model: r['Chủng loại (model)'],
    reg: r['Số lưu hành hoặc số giấy phép nhập khẩu'], cfg, price, winner: r['Tên NT trúng thầu'], tbmt: r['Mã TBMT'], buyer: r['Tên CĐT'], form: r['Hình thức LCNT'], nb: r['Số nhà thầu tham dự'], prov: r['Địa điểm'], brand: b || '', bs: b ? bs : '' });
}
// suy hãng từ nhà thầu trúng
const WB = {}; for (const r of out) if (r.brand) { const k = fold(r.winner) + '|' + r.g; (WB[k] = WB[k] || {})[r.brand] = (WB[k][r.brand] || 0) + 1; }
for (const r of out) if (!r.brand) { const o = WB[fold(r.winner) + '|' + r.g]; if (o) { const ks = Object.keys(o).sort((a, b) => o[b] - o[a]), tot = ks.reduce((a, k) => a + o[k], 0); if (tot >= 3 && o[ks[0]] / tot >= 0.8) { r.brand = ks[0]; r.bs = 'suy từ nhà thầu'; } } if (!r.brand) r.brand = '(Không rõ hãng)'; }
fs.writeFileSync('won.json', JSON.stringify(out));
console.log('giữ', out.length, 'bỏ', JSON.stringify(drop));
for (const g of ['MK-DAO', 'MK-CHI']) { const c = {}; for (const r of out) if (r.g === g) { const o = c[r.brand] = c[r.brand] || { n: 0, q: 0, y: new Set() }; o.n++; o.q += r.qty; o.y.add(r.d.slice(0, 4)); }
  console.log('==', g, Object.keys(c).length); for (const [k, o] of Object.entries(c).sort((a, b) => b[1].n - a[1].n)) console.log(String(o.n).padStart(4), String(Math.round(o.q)).padStart(8), [...o.y].sort().join(','), '|', k); }
