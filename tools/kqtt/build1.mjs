// KQTT Hub — bước 1: bảng mặt hàng nhóm MMH đã làm sạch từ kho "Thị trường thầu · MMH" ▸ Mặt hàng + KQTT lịch sử (Tender-Result/processed/KQTT). node build1.mjs <mathang.json> <processed KQTT dir> <out.json>
// Ra: data.json (từ điển + dòng gọn) cho app Tender Result 2.0 + in thống kê độ phủ.
import fs from 'node:fs';
import { fold, GROUPS, SPEC, hospType, sutSize, sutMat } from './taxonomy.mjs';
const [, , KHO, TR, OUT] = process.argv;
const V = JSON.parse(fs.readFileSync(KHO, 'utf8')).values, H = V[0];
const col = n => H.indexOf(n);
const C = Object.fromEntries(['Mã bệnh viện', 'Bệnh viện (tên mới nhất)', 'Tỉnh thành', 'Miền', 'Chuyên khoa', 'Nhóm sản phẩm', 'Số TBMT', 'Ngày phê duyệt / quyết định',
  'Thời gian thực hiện (tháng)', 'Danh mục hàng hóa', 'Ký mã hiệu', 'Hàng MANI?', 'Nhà thầu trúng', 'NPP của MMH', 'Đơn vị tính', 'Số lượng (cái / sợi)', 'Quy đổi',
  'Đơn giá trúng (VND)', 'Nguồn số lượng', 'Đơn giá / cái · sợi (VND)', 'Hãng (chuẩn hoá)', 'Nguồn tên hãng', 'Cấu trúc gói'].map(n => [n, col(n)]));
for (const [k, v] of Object.entries(C)) if (v < 0) throw new Error('thiếu cột ' + k);
const num = v => { const n = parseFloat(String(v || '').replace(/,/g, '')); return isFinite(n) ? n : 0; };

// ngữ cảnh từ KQTT lịch sử: TBMT + tên hàng ⇒ cấu hình, nhãn hiệu, model
function csv(text) { const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map(h => h.replace(/^﻿/, '')); return rows.filter(r => r.length > 5).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || '']))); }
const CTX = new Map();
for (const f of ['KQTT_Nhan_khoa.csv', 'KQTT_Nha_khoa.csv', 'KQTT_Ngoai_khoa_Manipler.csv']) {
  for (const r of csv(fs.readFileSync(TR + '/' + f, 'utf8'))) {
    const k = String(r['Mã TBMT']).replace(/-\d+$/, '').toUpperCase() + '|' + fold(r['Tên thiết bị, vật tư y tế']).slice(0, 60);
    if (!CTX.has(k)) CTX.set(k, [r['Cấu hình, tính năng kỹ thuật cơ bản'], r['Nhãn hiệu'], r['Chủng loại (model)'], r['Hình thức LCNT'], r['Số nhà thầu tham dự']].join(' · '));
  }
}

const dict = () => { const m = new Map(), a = []; return { id: v => { v = v == null ? '' : String(v); if (!m.has(v)) { m.set(v, a.length); a.push(v); } return m.get(v); }, a }; };
const D = { brand: dict(), win: dict(), pkg: dict(), type: dict(), prov: dict(), name: dict() };
const HOSP = new Map(), hosps = [];
const G = GROUPS.map(g => g.id), byKho = Object.fromEntries(GROUPS.map(g => [g.kho, g]));
const rows = [], drop = [], stat = {};
const ym = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? +(m[1] + m[2] + m[3]) : 0; };

for (const r of V.slice(1)) {
  const get = n => r[C[n]] == null ? '' : String(r[C[n]]);
  const g = byKho[get('Nhóm sản phẩm')]; if (!g) continue;
  const tb = get('Số TBMT').toUpperCase(), nm = get('Danh mục hàng hóa'), code = get('Ký mã hiệu');
  const ctx = CTX.get(tb + '|' + fold(nm).slice(0, 60)) || '';
  const t = fold(nm + ' ' + code), tx = fold(nm + ' ' + code + ' ' + ctx), hn = get('Bệnh viện (tên mới nhất)');
  const st = stat[g.id] = stat[g.id] || { n: 0, noise: 0, types: {} };
  st.n++;
  const isNoise = (g.noise || []).some(re => re.test(t)) || (g.noiseIf && g.noiseIf(t, fold(hn)));
  if (isNoise) { st.noise++; drop.push([g.id, nm.slice(0, 90)]); continue; }
  let type = '';
  if (g.dims) {
    let sz = sutSize(t) || sutSize(tx), mat = sutMat(t); if (mat === 'Chưa rõ chất liệu') mat = sutMat(tx);
    type = mat + ' · ' + (sz || 'chưa rõ cỡ');
  } else {
    for (const [, nmT, re] of g.types) { if (re.test(t)) { type = nmT; break; } }
    if (!type) for (const [, nmT, re] of g.types) { if (re.test(tx)) { type = nmT; break; } }
    if (!type) type = g.types.length === 1 ? g.types[0][1] : 'Chưa rõ loại';
  }
  st.types[type] = (st.types[type] || 0) + 1;
  const hc = get('Mã bệnh viện') || ('ten:' + fold(hn));
  if (!HOSP.has(hc)) { HOSP.set(hc, hosps.length); hosps.push([hc, hn, D.prov.id(get('Tỉnh thành')), get('Miền'), hospType(hn)]); }
  const q = num(get('Số lượng (cái / sợi)')), pu = num(get('Đơn giá / cái · sợi (VND)')), qd = get('Quy đổi');
  const pOk = pu > 0 && !/chua quy doi/.test(fold(qd));
  const brand = (get('Hãng (chuẩn hoá)') || '').replace(/^\(?Không rõ hãng\)?$/, '') || 'Chưa rõ hãng';
  const mani = get('Hàng MANI?') === 'MANI' || /^mani\b/i.test(brand) ? 1 : 0;
  const src = /bot/.test(get('Nguồn số lượng')) ? 1 : /lịch sử/.test(get('Nguồn số lượng')) ? 0 : 2;
  rows.push([ym(get('Ngày phê duyệt / quyết định')), G.indexOf(g.id), D.type.id(type), D.brand.id(mani ? 'MANI' : brand), mani, Math.round(q),
    pOk ? Math.round(pu) : 0, Math.round(pu * q), HOSP.get(hc), D.win.id(get('Nhà thầu trúng')), D.pkg.id(tb), src, get('NPP của MMH') ? 1 : 0,
    num(get('Thời gian thực hiện (tháng)')) || 0, D.name.id(nm.replace(/\s+/g, ' ').trim().slice(0, 110)),
    mani && /^(MK|NG)-/.test(g.id) ? num(get('Doanh số MMH (USD, chỉ hàng MANI)')) || 0 : 0]);   // [15] 22/12/2026: doanh số MMH theo giá TỪNG MÃ (kho thị trường) ⇒ Tender Result = Tender Map = email
}
// giá bất thường: ngoài [trung vị / 4, trung vị × 4] (trung vị theo SỐ LƯỢNG, mỗi nhóm × loại) ⇒ không dùng tính giá (vẫn tính nhu cầu)
const byT = new Map(); for (const r of rows) if (r[6] > 0) { const k = r[1] + ':' + r[2]; if (!byT.has(k)) byT.set(k, []); byT.get(k).push(r); }
let pOut = 0, vOut = 0;
for (const [, a] of byT) { const s = a.slice().sort((x, y) => x[6] - y[6]); const tot = s.reduce((t, r) => t + Math.max(1, r[5]), 0); let c = 0, med = s[0][6];
  for (const r of s) { c += Math.max(1, r[5]); if (c >= tot / 2) { med = r[6]; break; } }
  for (const r of a) if (r[6] < med / 4 || r[6] > med * 4) { if (r[6] > med * 10) { r[7] = 0; vOut++; } r[6] = 0; pOut++; } }
console.log('giá bất thường (bỏ khi tính giá):', pOut, '· giá cao bất thường ⇒ không tính giá trị:', vOut);
const out = { v: 1, built: new Date().toISOString().slice(0, 16), spec: SPEC, groups: GROUPS.map(g => ({ id: g.id, sp: g.sp, name: g.name, short: g.short, unit: g.unit, glyph: g.glyph, dims: g.dims || null })),
  cols: ['d', 'g', 't', 'b', 'mani', 'q', 'p', 'v', 'h', 'w', 'k', 'src', 'npp', 'dur', 'nm', 'usd'], names: D.name.a, pout: pOut, vout: vOut,
  types: D.type.a, brands: D.brand.a, wins: D.win.a, pkgs: D.pkg.a, provs: D.prov.a, hosps, rows, dropped: drop.length };
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('dòng giữ', rows.length, '· loại nhầm', drop.length, '· BV', hosps.length, '· hãng', D.brand.a.length, '· gói', D.pkg.a.length, '· kích thước', (fs.statSync(OUT).size / 1024).toFixed(0), 'KB');
for (const [k, s] of Object.entries(stat)) {
  const unk = Object.entries(s.types).filter(([t]) => /chưa rõ/i.test(t)).reduce((a, [, n]) => a + n, 0);
  console.log(`\n== ${k}: ${s.n} dòng · loại nhầm ${s.noise} · chưa rõ loại ${unk} (${(unk / Math.max(1, s.n - s.noise) * 100).toFixed(0)}%)`);
  console.log('   ' + Object.entries(s.types).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t, n]) => t + ' ' + n).join(' | '));
}
const dg = {}; for (const [g, n] of drop) (dg[g] = dg[g] || []).push(n);
for (const [g, a] of Object.entries(dg)) console.log('\nLOẠI', g, a.length, '·', [...new Set(a)].slice(0, 8).join(' ¦ '));
