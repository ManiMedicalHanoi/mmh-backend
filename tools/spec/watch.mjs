// Kho thông số kỹ thuật đối thủ — phát hiện HÃNG MỚI trong dữ liệu trúng thầu (12/12/2026, docs/spec-store.md).
// Đọc tab "Mặt hàng" của kho Thị trường thầu · MMH (tender-info ▸ botMarket op=read, bộ dựng tools/market/build.mjs ghi 6 lượt / ngày)
// ⇒ dòng dao phẫu thuật nhãn khoa + chỉ khâu nhãn khoa từ 2024 ⇒ gom theo hãng × nhóm ⇒ Training Hub tsNew:
// hãng chưa có trong kho thông số ⇒ dòng "Chờ nghiên cứu" + máy chủ mở phiên Claude nghiên cứu hãng đó.
//   node tools/spec/watch.mjs            (cần WT_BOT_KEY)
//   SPEC_DRY=1  chỉ in, không gọi tsNew · SPEC_SEED=1  ghi nhận mọi hãng nhưng KHÔNG mở phiên · SPEC_MAX=n  số hãng mới tối đa được mở phiên 1 lượt (mặc định 4)
//   SPEC_FILE=<json {head, rows}>  đọc dữ liệu từ file thay cho botMarket (thử cục bộ)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const BK = JSON.parse(fs.readFileSync(path.join(ROOT, 'backends.json'), 'utf8'));
const CFG = JSON.parse(fs.readFileSync(path.join(HERE, 'brands.json'), 'utf8'));
const AL = CFG.alias.map(([n, p]) => [n, new RegExp(p)]), NOISE = new Set(CFG.noise), NOISE_N = new RegExp(CFG.noiseName);
const FROM = process.env.SPEC_FROM || '2024-01-01', MAX = +(process.env.SPEC_MAX || 4);

export const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9&/\-°+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
// tên hãng chuẩn: thử lần lượt hãng đã chuẩn hoá của kho thị trường, hãng ghi trong hồ sơ, ký mã hiệu; riêng CPT chỉ nhận khi có chữ CPT / tên công ty (mã CPT trùng dạng mã hãng khác)
export function alias(...texts) {
  for (const x of texts) {
    const t = fold(x); if (!t) continue;
    for (const [n, p] of AL) {
      if (n === 'CPT' && !/\bcpt\b|chi phau thuat viet nam/.test(t) && !/^[a-z0-9 ]{6,20}$/.test(t)) continue;
      if (p.test(t)) return n;
    }
  }
  return '';
}
const NKG = [['NK-TRAM-TAY', /tram noi nha cam tay|tram tay/], ['NK-TRAM-MAY', /tram may/], ['NK-TRAM-BIT', /tram bit/], ['NK-MUI-KHOAN', /mui khoan/], ['NK-COMPOSITE', /composite/], ['NK-KEO-DAN', /keo dan/], ['NK-TAY-TRANG', /tay trang/], ['NK-CHI', /chi khau nha khoa/]];
const GOF = s => { const t = fold(s), c = /\b(MK-DAO|MK-CHI|NG-MANIPLER|NK-TRAM-TAY|NK-TRAM-MAY|NK-TRAM-BIT|NK-MUI-KHOAN|NK-COMPOSITE|NK-KEO-DAN|NK-TAY-TRANG|NK-CHI)\b/.exec(String(s || '')); if (c) return c[1];
  if (/ghim da|kim dinh da/.test(t)) return 'NG-MANIPLER'; if (/dao/.test(t) && /nhan khoa/.test(t)) return 'MK-DAO'; if (/chi/.test(t) && /nhan khoa/.test(t)) return 'MK-CHI';
  for (const [g, re] of NKG) if (re.test(t)) return g; return ''; };
// nha khoa (14/12/2026): phụ kiện / hàng xếp nhầm nhóm (cọ / tăm bôi keo, côn gutta, kem đánh răng, mũi khoan sọ não…) và GDF (tên cũ của MANI Medical Germany) không phải đối thủ; Schütz Dental thuộc tập đoàn MANI nhưng ở Việt Nam do đơn vị khác phân phối ⇒ vẫn là hãng cạnh tranh
const NK_ACC = /\b(co|tam|bong|choi|que) (bond|bonde|quet|tram|boi|nha khoa|tham my)|applicator|microbrush|tam bong|mang tay trang|gasket|kem danh rang|suc mieng|tay mau|goc oxy|dai tram|\bchem\b|gutta|\bcones?\b|\bcon (tram|giay|chinh|phu)|vat lieu tram bit|bang (dan|dinh|thay)|steri ?strip|keo cat chi/;   // chỉ khâu nha khoa: băng dán thay chỉ, kéo cắt chỉ không phải chỉ khâu
const NK_SKIPB = /^(gdf|nakanishi|nsk|medtronic|covidien|joimax|boston scientific|emd endosz|argon medical|agilent|leica|life technologies|jeil medical|osteonic|biomaterials korea|adeor|arthrex)/;
const day = v => { const s = String(v || ''); let m = s.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0]; m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
const num = v => { const n = +String(v == null ? '' : v).replace(/[^\d.-]/g, ''); return isFinite(n) ? n : 0; };

export function collect(head, rows) {
  const ix = n => head.indexOf(n), I = { g: ix('Nhóm sản phẩm'), d: ix('Ngày phê duyệt / quyết định'), nm: ix('Danh mục hàng hóa'), code: ix('Ký mã hiệu'), b0: ix('Hãng'), b: ix('Hãng (chuẩn hoá)'), mani: ix('Hàng MANI?'), w: ix('Nhà thầu trúng'), q: ix('Số lượng (cái / sợi)'), k: ix('Số TBMT') };
  for (const [k, v] of Object.entries(I)) if (v < 0 && k !== 'b0') throw new Error('Tab Mặt hàng thiếu cột: ' + k);
  const B = new Map(); let used = 0, unknown = 0;
  for (const r of rows) {
    const g = GOF(r[I.g]); if (!g) continue;
    const d = day(r[I.d]); if (d && d < FROM) continue;
    const mk = /^MK-/.test(g), nk = /^NK-/.test(g);   // bảng noise chỉ dành cho dao / chỉ nhãn khoa
    if (String(r[I.mani] || '').trim() || (mk && NOISE_N.test(fold(r[I.nm]))) || (g === 'NG-MANIPLER' && /thao ghim|thao kep|go ghim|kep cam mau|scalp/.test(fold(r[I.nm]))) || (nk && NK_ACC.test(fold(r[I.nm])))) continue;
    const raw = String(r[I.b] || '').trim();
    let b = alias(raw, I.b0 >= 0 ? r[I.b0] : '', r[I.code]);
    if (b === 'MANI' || (mk && NOISE.has(b)) || (nk && NK_SKIPB.test(fold(b)))) continue;
    if (!b) { if (!raw || /^chua ro/.test(fold(raw)) || /^\(/.test(raw)) { unknown++; continue; } b = raw.slice(0, 60); }   // hãng lạ chưa có trong bảng chuẩn hoá ⇒ giữ tên của kho thị trường
    used++;
    const k = b + '|' + g; let o = B.get(k); if (!o) B.set(k, o = { brand: b, g, rows: 0, qty: 0, codes: new Map(), names: new Map(), bidders: new Map(), origin: '', last: '' });
    o.rows++; o.qty += num(r[I.q]); if (d > o.last) o.last = d;
    const add = (m, v, n) => { v = String(v || '').replace(/\s+/g, ' ').trim().slice(0, n); if (v) m.set(v, (m.get(v) || 0) + 1); };
    for (const c of String(r[I.code] || '').split(/[;,\n]/)) if (/\d/.test(c) && c.trim().length < 40) add(o.codes, c.trim().toUpperCase(), 40);
    add(o.names, r[I.nm], 90); add(o.bidders, r[I.w], 80);
  }
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
  const items = [...B.values()].map(o => ({ brand: o.brand, g: o.g, rows: o.rows, qty: Math.round(o.qty), codes: top(o.codes, 40), names: top(o.names, 10), bidders: top(o.bidders, 8), origin: o.origin, last: o.last })).sort((a, b) => b.qty - a.qty);
  return { items, used, unknown };
}

async function post(url, body, tries = 4) {
  for (let t = 0; t < tries; t++) {
    try { const r = await fetch(url, { method: 'POST', body: new URLSearchParams(body), redirect: 'follow', signal: AbortSignal.timeout(240000) }); const j = await r.json(); if (j && (j.ok || j.code !== 'BUSY')) return j; }
    catch (e) { console.log('  lỗi mạng:', e.message); }
    await new Promise(r => setTimeout(r, 15000 * (t + 1)));
  }
  return { ok: false, error: 'Không gọi được máy chủ.' };
}

async function main() {
  let head, rows = [];
  if (process.env.SPEC_FILE) { const d = JSON.parse(fs.readFileSync(process.env.SPEC_FILE, 'utf8')); head = d.head; rows = d.rows; }
  else {
    const TI = BK['tender-info'], key = process.env.WT_BOT_KEY; if (!key) { console.log('Thiếu WT_BOT_KEY — bỏ qua.'); return; }
    for (let off = 0; ;) {
      const j = await post(TI.url, { action: 'botMarket', key, op: 'read', tab: 'Mặt hàng', off: String(off), n: '5000' });
      if (!j.ok) { console.log('Không đọc được tab Mặt hàng:', j.error || j.code); process.exitCode = 1; return; }
      head = head || j.head; rows.push(...(j.rows || [])); if (!j.next || !(j.rows || []).length) break; off = j.next;
    }
  }
  const { items, used, unknown } = collect(head, rows);
  console.log(`Mặt hàng: ${rows.length} dòng · hàng của hãng khác (dao, chỉ khâu nhãn khoa, ghim da, nha khoa) từ ${FROM}: ${used} dòng · ${items.length} hãng × nhóm · ${unknown} dòng chưa rõ hãng`);
  if (process.env.SPEC_DRY) { for (const it of items) console.log(' ', it.g, '·', it.brand, '·', it.rows, 'dòng ·', it.qty, '· gần nhất', it.last); return; }
  const TH = BK.training, key = TH.scriptId.slice(-8);
  const st = await post(TH.url, { action: 'tsGet', key });
  if (!st.ok) { console.log('Không đọc được kho thông số:', st.error || st.code); process.exitCode = 1; return; }
  const nk = s => fold(s).replace(/[^a-z0-9]+/g, ' ').trim(), have = new Set((st.tabs['HÃNG'] || []).map(r => nk(r[0]) + '|' + r[1]));
  const fresh = items.filter(it => !have.has(nk(it.brand) + '|' + it.g));
  console.log('Hãng chưa có trong kho thông số:', fresh.length ? fresh.map(it => `${it.brand} (${it.g}, ${it.rows} dòng)`).join(' · ') : 'không có');
  // an toàn: nhiều hãng "mới" cùng lúc thường là do lệch tên ⇒ chỉ ghi nhận, không mở phiên; xem lại bảng chuẩn hoá tools/spec/brands.json
  const seed = process.env.SPEC_SEED || fresh.length > MAX;
  if (fresh.length > MAX && !process.env.SPEC_SEED) console.log(`⚠ ${fresh.length} hãng mới > ${MAX}: chỉ ghi nhận (trạng thái "Bỏ qua"), KHÔNG mở phiên. Kiểm tra tên hãng rồi dùng tsReq cho hãng cần nghiên cứu.`);
  const r = await post(TH.url, { action: 'tsNew', key, items: JSON.stringify(items), ...(seed ? { seed: '1' } : {}) });
  console.log('tsNew:', JSON.stringify({ ok: r.ok, added: r.added, started: r.started, error: r.error }));
  if (!r.ok) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
