// KQTT Hub — dựng gói dữ liệu v3 cho app Tender Result (4 màn hình: Thị trường · Hợp đồng đang cung cấp · Tiến độ thầu · Đối thủ).
// node tools/kqtt/build3.mjs <data.json (build1 + build2)> <out.json>      KQTT_LIVE=1 ⇒ lấy thêm số Sales cập nhật trên Tender Map (chỉ chạy được trên GitHub Actions)
// Gói chỉ phát cho người đã đăng nhập (Training Hub hsData kind=kq). Giá MMH → NPP KHÔNG nằm trong gói: mỗi dòng hàng MANI chỉ mang giá trị ước tính (USD).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const D = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), OUT = process.argv[3];
const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'backends.json'), 'utf8')); const BK = B.backends || B;
const loc = () => { const m = new Map(), a = []; return { a, i: v => { if (!m.has(v)) { m.set(v, a.length); a.push(v); } return m.get(v); } }; };
const H = loc(), NM = loc(), PV = loc(), RATE = 26000;
// Giá bán trung bình MMH → NPP (USD / cái) theo nhóm Mani cấp 2: KHÔNG ghi trong kho này (kho công khai) — lấy lúc chạy từ máy chủ tender-info (botBook op=price, cần WT_BOT_KEY),
// nhóm thầu · loại ⇒ mã cấp 2 bằng chính wtpL2_ / wtpPrice_ của MMH_WatchPrice.gs. Không lấy được bảng giá ⇒ dòng ghi -1 (chưa có giá), app không tính giá trị.
// Bước sau: Hùng Vĩ · I-Care tính theo từng mã khi gói v3 được dựng từ kho thị trường.
import vm from 'node:vm';
const WP = { console, wtS_: v => v == null ? '' : String(v).trim(), PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) } }; vm.createContext(WP);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'backends/tender-info/MMH_WatchPrice.gs'), 'utf8'), WP);
const PT = { rows: {} }, PC = new Map();
const priceOf = (g, t) => { t = t || ''; if (g === 'NK-KEO-DAN' && /Acid/.test(t)) return 0; if (g === 'NK-TAY-TRANG' && !/Tẩy trắng/.test(t)) return 0;
  const k = g + '|' + t; if (!PC.has(k)) { const l2 = WP.wtpL2_(g, t), u = l2 ? WP.wtpPrice_(PT, l2) : null; PC.set(k, u ? u.usd : 0); } return PC.get(k); };

function est(a) { if (!a[4]) return 0; const pr = priceOf(D.groups[a[1]].id, D.types[a[2]]); if (!pr) return -1;   // -1: chưa có giá
  if (a[6] > 0 && pr > a[6] / RATE) return -2;                                                            // -2: giá trúng < giá MMH bán NPP ⇒ đơn vị chưa khớp
  return Math.round(a[5] * pr); }
const hRef = h => H.i(JSON.stringify([h[1], PV.i(D.provs[h[2]] || ''), h[3] || '', h[4] || '']));
/* Thời gian thực hiện hợp đồng THẬT từ hồ sơ bot đã tải (GÓI TÌM THẤY) thay cho số còn trống; gói vẫn thiếu ⇒ xếp tải dần, ưu tiên thấp nhất (tender-info ▸ MMH_WatchDur.gs) */
const bare = s => { const m = /IB\d{8,}/i.exec(String(s || '')); return m ? m[0].toUpperCase() : ''; };
const DUR = new Map(), KEY = process.env.WT_BOT_KEY || '';
const tiPost = async b => { for (let t = 0; t < 5; t++) { try { const r = await fetch(BK['tender-info'].url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ key: KEY }, b)), redirect: 'follow', signal: AbortSignal.timeout(170000) }); const j = await r.json(); if (j.ok || j.code !== 'BUSY') return j; } catch (e) {} await new Promise(r => setTimeout(r, 12000 * (t + 1))); } return null; };
if (process.env.KQTT_LIVE && KEY) { try { for (let off = 0, n = 0; n < 40; n++) { const r = await tiPost({ action: 'botMarket', op: 'pkgs', off, n: 4000 }); if (!r || !r.ok) break;
    for (const x of r.rows || []) { const b = bare(x[0]), s = String(x[6] || ''), m = /(\d+)\s*(tháng|ngày|năm)/i.exec(s); if (!b || !m) continue; const v = +m[1], mo = /tháng/i.test(m[2]) ? v : /năm/i.test(m[2]) ? v * 12 : Math.round(v / 30); if (mo >= 1 && mo <= 60 && !DUR.has(b)) DUR.set(b, mo); }
    if (!r.next) break; off = r.next; }
  console.log('Thời gian hợp đồng từ hồ sơ đã tải:', DUR.size, 'gói'); } catch (e) { console.log('pkgs lỗi', e.message); } }
if (KEY) { try { const pt = await tiPost({ action: 'botBook', op: 'price' }); ((pt && pt.rows) || []).forEach(r => { PT.rows[r[0]] = { seg: r[1], name: r[2], p: { fy67: +r[3] || 0, fy68b: +r[4] || 0, fy68f: +r[5] || 0 } }; }); } catch (e) { console.log('bảng giá lỗi', e.message); } }
console.log('Bảng giá TB theo nhóm cấp 2:', Object.keys(PT.rows).length, 'dòng');
if (process.env.KQTT_LIVE && !Object.keys(PT.rows).length) { console.error('Không lấy được bảng giá từ máy chủ ⇒ dừng, không gửi gói thiếu giá trị ước tính (gói cũ trên máy chủ giữ nguyên).'); process.exit(1); }
let durFix = 0; for (const a of D.rows) { if (a[0] && !a[13]) { const m = DUR.get(bare(D.pkgs[a[10]])); if (m) { a[13] = m; durFix++; } } }
const rows = []; for (const a of D.rows) { if (!a[0]) continue; rows.push([a[0], a[1], a[2], a[3], a[5], a[6], a[7], hRef(D.hosps[a[8]]), a[9], a[10], a[13], NM.i(D.names[a[14]]), est(a)]); }
{ let s = 0, n = 0, no = 0, un = 0; for (const r of rows) { const e = r[12]; if (e > 0) { s += e; n++; } else if (e === -1) no++; else if (e === -2) un++; } console.log('Giá trị ước tính hàng MANI:', n, 'dòng · tổng', Math.round(s), 'USD · chưa có giá', no, '· đơn vị chưa khớp', un); }
const CUT = (() => { const d = new Date(Date.now() + 7 * 3600e3 - 118 * 864e5); return d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); })();   // gói trong ~4 tháng gần nhất cho màn hình Tiến độ thầu
const packs = (D.packs || []).filter(p => p[1] >= CUT || p[12] >= CUT).map(p => { const q = p.slice(); q[4] = hRef(D.hosps[p[4]] || ['', '', 0, '', '']); q[10] = NM.i(D.names[p[10]]); return q; });
const pkSet = new Set(packs.filter(p => p[0] !== 0).map(p => p[11])), bm = new Map();
for (const b of D.bids || []) { if (!pkSet.has(b[0])) continue; const k = b[0] + '|' + b[2]; let o = bm.get(k); if (!o) bm.set(k, o = [b[0], 0, b[2], 0, 0]); o[3] += b[3] || 0; if (b[4]) o[4] = 1; }
const kqk = (D.packs || []).filter(p => p[0] === 2 && !(p[1] >= CUT || p[12] >= CUT)).map(p => p[11]);

/* Cập nhật bởi Sales (Tender Map): Follow up by Account + Theo dõi thầu của CRM Surgical, cơ hội của CRM Dental */
let sales = null;
if (process.env.KQTT_LIVE) {
  const get = async (k, q) => { const u = BK[k].url + '?' + new URLSearchParams(q); for (let t = 0; t < 3; t++) { try { const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(120000) }); return await r.json(); } catch (e) { await new Promise(r => setTimeout(r, 6000 * (t + 1))); } } return null; };
  const SK = k => String(BK[k].sheetId || '').slice(-8), FA2G = { dao: 'MK-DAO', chi: 'MK-CHI', ghim: 'NG-MANIPLER', hook: 'MK-MOC-BE', forcep: 'MK-KEP' };
  try { sales = { at: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') };
    const fa = await get('crm-surgical', { action: 'fuRevSum', key: SK('crm-surgical') });
    if (fa && fa.ok && fa.all) { const a = fa.all, k = {}; for (const [x, o] of Object.entries(a.k || {})) k[FA2G[x] || x] = { won: o.won || 0, bid: o.bid || 0, exp: o.exp || 0, no: o.no || 0 };
      sales.surg = { won: a.won || 0, nw: a.nw || 0, bid: a.bid || 0, exp: a.exp || 0, no: a.no || 0, nExp: a.nExp || 0, nNo: a.nNo || 0, k }; }
    const seen = new Set(), fu = [];
    for (let off = 0; off < 2000; off += 80) { const r = await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'fu', days: '400', off: String(off), n: '80' }); if (!r || !r.ok || !r.fu) break;
      for (const x of r.fu.rows) { const key = x[3] + '|' + x[4]; if (seen.has(key)) continue; seen.add(key); fu.push({ at: x[0], by: x[1], pic: x[2], fac: x[3], prov: x[4], n: x[5], stage: x[6], items: x[7], note: x[8], due: x[9] || '' }); }
      if (off + 80 >= r.fu.total) break; }
    sales.fu = fu;
    const dm = await get('crm-dental', { action: 'fuRevSum', key: SK('crm-dental') });
    sales.dent = dm && dm.ok && dm.rows ? dm.rows.map(r => ({ pic: r[1], stage: r[2], usd: r[3], at: r[4], fac: r[7], prov: r[8], lines: r[5] })) : [];
    if (!sales.surg && !fu.length) sales = null;
    console.log('Cập nhật bởi Sales:', sales ? JSON.stringify({ surg: !!sales.surg, fu: fu.length, dent: sales.dent.length }) : 'không lấy được');
  } catch (e) { console.log('Sales lỗi', e.message); sales = null; }
}
/* xếp tải dần: gói có hàng MANI, chưa rõ thời hạn, giá trị ước tính lớn trước — 1 lượt / tối (19–21h VN) để không tranh giờ với các luồng tải ban ngày */
{ const need = new Map(); for (const r of rows) { if (r[12] && !r[10]) { const b = bare(D.pkgs[r[9]]); if (b) need.set(b, (need.get(b) || 0) + Math.max(0, r[12])); } }
  const hVN = new Date(Date.now() + 7 * 3600e3).getUTCHours(), nos = [...need.entries()].sort((x, y) => y[1] - x[1]).map(x => x[0]);
  console.log('Hàng MANI chưa rõ thời gian hợp đồng:', rows.filter(r => r[12] && !r[10]).length, 'dòng ·', nos.length, 'gói có số TBMT · đã thay bằng số thật', durFix, 'dòng');
  if (process.env.KQTT_LIVE && KEY && nos.length && (process.env.KQTT_DURQ === '1' || (hVN >= 19 && hVN <= 21))) { const r = await tiPost({ action: 'botMarket', op: 'durq', nos: nos.slice(0, 400), cap: +process.env.KQTT_DURCAP || 25, run: '1' }); console.log('Xếp tải thời hạn hợp đồng:', r ? JSON.stringify({ waiting: r.waiting, added: (r.added || []).length, have: r.have, err: r.error }) : 'không gọi được'); } }
const data = { v: 3, built: D.built, at: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), spec: D.spec,
  groups: D.groups.map(g => ({ id: g.id, sp: g.sp, name: g.name, short: g.short, unit: g.unit, glyph: g.glyph, mmh: g.mmh })), rows, packs, bids: [...bm.values()], kqk, forms: D.forms, sales,
  brands: D.brands, types: D.types, hosps: H.a.map(s => JSON.parse(s)), wins: D.wins, winNpp: D.winNpp, pkgs: D.pkgs, names: NM.a, provs: PV.a, img: JSON.parse(fs.readFileSync(path.join(HERE, 'thumbs.json'), 'utf8')) };
fs.writeFileSync(OUT, JSON.stringify(data));
console.log('build3:', JSON.stringify({ rows: rows.length, packs: packs.length, bids: data.bids.length, kb: Math.round(fs.statSync(OUT).size / 1024) }));
