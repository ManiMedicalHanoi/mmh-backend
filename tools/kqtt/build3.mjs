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
import vm from 'node:vm'; import { ghep, chamHet, matGoi, gonHang } from './hang.mjs';
const WP = { console, wtS_: v => v == null ? '' : String(v).trim(), PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) } }; vm.createContext(WP);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'backends/tender-info/MMH_WatchPrice.gs'), 'utf8'), WP);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'backends/tender-info/MMH_WatchSuspect.gs'), 'utf8'), WP);   // wtqStrict_: lọc chặt dao, chỉ khâu nhãn khoa
const PT = { rows: {} }, PC = new Map();
const priceOf = (g, t) => { t = t || ''; if (g === 'NK-KEO-DAN' && /Acid/.test(t)) return 0; if (g === 'NK-TAY-TRANG' && !/Tẩy trắng/.test(t)) return 0;
  const k = g + '|' + t; if (!PC.has(k)) { const l2 = WP.wtpL2_(g, t), u = l2 ? WP.wtpPrice_(PT, l2) : null; PC.set(k, u ? u.usd : 0); } return PC.get(k); };

/* Giá trị theo giá MMH (USD) = SL × giá bán TB MMH → NPP của nhóm · loại — tính cho MỌI dòng của nhóm hàng MMH (người dùng 13/12/2026: dung lượng thị trường
   + thị phần MANI theo giá MMH). Hàng MANI: giá trúng < giá MMH ⇒ đơn vị chưa khớp (-2). Hàng hãng khác rẻ hơn là bình thường ⇒ chỉ coi lệch đơn vị khi rẻ hơn 4 lần. */
function est(a) { if (!a[5]) return 0; if (a[4] && a[15] > 0) return Math.round(a[15]);   // hàng MANI nhãn khoa / ngoại khoa: giá theo từng mã, cùng số với Tender Map + email (22/12/2026)
  const pr = priceOf(D.groups[a[1]].id, D.types[a[2]]); if (!pr) return a[4] ? -1 : 0;   // -1: hàng MANI chưa có giá
  if (a[6] > 0 && pr > (a[4] ? 1 : 4) * a[6] / RATE) return -2;                                           // -2: đơn vị chưa khớp
  return Math.round(a[5] * pr); }
/* 22/12/2026: cùng 1 hãng viết nhiều kiểu ("Công ty cổ phần X" / "Công Ty CP X", "X Co., Ltd" / "X") ⇒ gộp về cách viết hay gặp nhất, thị phần không bị chia nhỏ */
{ const bk = s => { const t = String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
    const c = (' ' + t + ' ').replace(/ (cong ty|cty|co phan|cp|trach nhiem huu han|tnhh|mot thanh vien|mtv|joint stock company|jsc|company|limited|co ltd|coltd|ltd|llc|inc|corp|corporation|gmbh|pvt|private|s a s|sas|s p a|spa|co|kg|ag|hang san xuat|hang) /g, ' ').replace(/ (cong ty|cty|co phan|cp|tnhh|mtv|company|limited|ltd|llc|inc|corp|corporation|gmbh|pvt|private|co|kg|ag) /g, ' ').replace(/ (cong ty|cty|co phan|cp|tnhh|mtv|company|limited|ltd|co) /g, ' ').replace(/\s+/g, ''); const c2 = c.replace(/^(hangsanxuat(maychinh)?|sanxuat|maychinh)/, '').replace(/(nhatban|hanquoc|hoaky|my|duc|phap|italia|dailoan|trungquoc|vietnam|thuysi|thuysy|pakistan|ando|thailan|usa|japan|korea|germany)$/, '').replace(/^mani(hanoi|medical)$/, 'mani'); return c2.length >= 3 ? c2 : c.length >= 3 ? c : t.replace(/\s+/g, ''); };
  const n = new Map(); for (const a of D.rows) n.set(a[3], (n.get(a[3]) || 0) + 1);
  const best = new Map(); D.brands.forEach((b, i) => { const k = bk(b); if (!k) return; const o = best.get(k); if (o == null || (n.get(i) || 0) > (n.get(o) || 0)) best.set(k, i); });
  let m = 0; for (const a of D.rows) { const k = bk(D.brands[a[3]]), t = k ? best.get(k) : null; if (t != null && t !== a[3]) { a[3] = t; m++; } } console.log('Gộp tên hãng viết khác kiểu:', m, 'dòng'); }
const hRef = h => H.i(JSON.stringify([h[1], PV.i(D.provs[h[2]] || ''), h[3] || '', h[4] || '']));
/* Thời gian thực hiện hợp đồng THẬT từ hồ sơ bot đã tải (GÓI TÌM THẤY) thay cho số còn trống; gói vẫn thiếu ⇒ xếp tải dần, ưu tiên thấp nhất (tender-info ▸ MMH_WatchDur.gs) */
const bare = s => { const m = /IB\d{8,}/i.exec(String(s || '')); return m ? m[0].toUpperCase() : ''; };
const DUR = new Map(), KEY = process.env.WT_BOT_KEY || '';
const tiPost = async b => { for (let t = 0; t < 5; t++) { try { const r = await fetch(BK['tender-info'].url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ key: KEY }, b)), redirect: 'follow', signal: AbortSignal.timeout(170000) }); const j = await r.json(); if (j.ok || j.code !== 'BUSY') return j; } catch (e) {} await new Promise(r => setTimeout(r, 12000 * (t + 1))); } return null; };
if (process.env.KQTT_LIVE && KEY) { try { for (let off = 0, n = 0; n < 40; n++) { const r = await tiPost({ action: 'botMarket', op: 'pkgs', off, n: 4000 }); if (!r || !r.ok) break;
    for (const x of r.rows || []) { const b = bare(x[0]), s = String(x[6] || ''), m = /(\d+)\s*(tháng|ngày|năm)/i.exec(s); if (!b || !m) continue; const v = +m[1], mo = /tháng/i.test(m[2]) ? v : /năm/i.test(m[2]) ? v * 12 : Math.max(1, Math.round(v / 30)); if (mo >= 1 && mo <= 60 && !DUR.has(b)) DUR.set(b, mo); }
    if (!r.next) break; off = r.next; }
  console.log('Thời gian hợp đồng từ hồ sơ đã tải:', DUR.size, 'gói'); } catch (e) { console.log('pkgs lỗi', e.message); } }
if (KEY) { try { const pt = await tiPost({ action: 'botBook', op: 'price' }); ((pt && pt.rows) || []).forEach(r => { PT.rows[r[0]] = { seg: r[1], name: r[2], p: { fy67: +r[3] || 0, fy68b: +r[4] || 0, fy68f: +r[5] || 0 } }; }); } catch (e) { console.log('bảng giá lỗi', e.message); } }
console.log('Bảng giá TB theo nhóm cấp 2:', Object.keys(PT.rows).length, 'dòng');
if (process.env.KQTT_LIVE && !Object.keys(PT.rows).length) { console.error('Không lấy được bảng giá từ máy chủ ⇒ dừng, không gửi gói thiếu giá trị ước tính (gói cũ trên máy chủ giữ nguyên).'); process.exit(1); }
/* LÀM SẠCH (13/12/2026, người dùng báo composite Đà Nẵng 371 nghìn): ① composite ghi đơn vị mg (v ÷ SL < 1.500 đ, composite ≈ 60.000–150.000 đ / g) ⇒ quy về tuýp
   (gam / tuýp: số ghi trong tên, không có ⇒ 4 g đặc · 2 g lỏng) · ② phụ kiện không phải hàng của nhóm (cọ / tăm bôi bond, cọ trám, đai trám, que, súng bơm…) ⇒ bỏ khỏi nhóm
   · ③ giá / đơn vị thấp hơn 1/20 mức thấp nhất của nhóm (thường ghi giá nghìn đồng) ⇒ giữ số lượng, bỏ giá + giá trị. Khoảng giá = MMH_WatchVerify.gs (WTV.G). */
const fo0 = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const CLEAN = { lab: /epitope|khang (nguyen|the)|(hoa mo|dinh kieu|suy giam) mien dich|bond (wash|dewax|polymer|enzyme|primary|refine)/, rut: /(panh|kep|keo|nhip|dung cu) (rut|cat|cot|buoc|thao|gap) chi/, lo: { 'MK-DAO': 40000, 'MK-CHI': 15000, 'MK-KEP': 1500000, 'NG-MANIPLER': 60000, 'NK-TRAM-TAY': 6000, 'NK-TRAM-MAY': 15000, 'NK-TRAM-BIT': 12000,
    'NK-MUI-KHOAN': 12000, 'NK-CHI': 5000, 'NK-COMPOSITE': 70000, 'NK-KEO-DAN': 200000, 'NK-TAY-TRANG': 80000 },
  not: { 'NK-COMPOSITE': /\b(co|tam|dai|que|sung|chuoi|cay)\b.*(tram|bong|compo|han)|co tram|dai nhua|que han|sung bom|rang (nhua|gia|tam)|bon (tam|rua)|chi neo|\bchem\b|dao tram/,
    'NK-KEO-DAN': /\b(co|tam|que|choi|bong)\b.*(bond|keo|dan)|^(co|tam|que) |dung cu boi/ } };
{ const cnt = { mass: 0, acc: 0, price: 0 }, gram = t => { const m = /(\d+(?:[.,]\d+)?)\s*(g|gr|gam|gram)\b/.exec(t); const v = m ? parseFloat(m[1].replace(',', '.')) : 0; return v >= 1 && v <= 20 ? v : 0; };
  for (const a of D.rows) { const g = D.groups[a[1]].id, lo = CLEAN.lo[g], nm = fo0(D.names[a[14]] || '');
    /* 22/12/2026: hóa chất xét nghiệm lẫn vào nhóm hàng (vd. "Bond Epitope Retrieval Solution" ⇒ keo dán, "Kháng thể Oct-4" ⇒ máy OCT) · panh / kéo rút, cắt chỉ KHÔNG phải chỉ khâu */
    if (CLEAN.lab.test(nm) || (/-CHI$/.test(g) && CLEAN.rut.test(nm))) { a[0] = 0; cnt.acc++; continue; }
    /* 23/12/2026: mũi mài nội soi cột sống (joimax, Reger Medizintechnik) lẫn vào mũi khoan nha khoa */
    if (g === 'NK-MUI-KHOAN' && /joimax|reger mediz/i.test(D.brands[a[3]] || '')) { a[0] = 0; cnt.acc++; continue; }
    if (!lo) continue;
    if (CLEAN.not[g] && CLEAN.not[g].test(fo0(String(D.names[a[14]] || '').normalize('NFC').replace(/(^|\s)có(?=\s)/gi, ' ')))) { a[0] = 0; cnt.acc++; continue; }   // a[0] = 0 ⇒ dòng bị bỏ ở bước dựng rows
    const q = a[5], v = a[7]; if (!(q > 0 && v > 0)) continue; const u = v / q;
    if (g === 'NK-COMPOSITE' && u < 1500) { const per = gram(nm) || (/long|flow/.test(nm + ' ' + fo0(D.types[a[2]])) ? 2 : 4), grams = q / 1000;
      a[5] = Math.max(1, Math.round(grams / per)); a[6] = Math.round(v / a[5]); cnt.mass++; continue; }
    if (u < lo / 20) { a[6] = 0; a[7] = 0; cnt.price++; } }
  console.log('Làm sạch:', JSON.stringify(cnt)); }
/* CHẶN DÒNG BẤT THƯỜNG (15/12/2026, rà soát Tender Result): dòng KHÔNG có số gói, KHÔNG có giá mà số lượng ≥ 10 lần mức 99% của nhóm (và ≥ 5.000)
   ⇒ gần như chắc ghi sai (vd. file NPP "240, 240" đọc thành 240.240 ⇒ 45% dung lượng dao 2024). Bỏ khỏi gói app, in ra nhật ký để sửa ở nguồn. */
{ const qs = new Map(); for (const a of D.rows) { if (!a[0] || !(a[5] > 0)) continue; const g = a[1]; if (!qs.has(g)) qs.set(g, []); qs.get(g).push(a[5]); }
  const p99 = new Map([...qs].map(([g, l]) => { l.sort((x, y) => x - y); return [g, l[Math.floor(l.length * .99)] || 0]; })), out = [];
  for (const a of D.rows) { if (!a[0]) continue; const lim = Math.max(5000, 10 * (p99.get(a[1]) || 0));
    if (!String(D.pkgs[a[10]] || '').trim() && !(a[7] > 0) && a[5] >= lim) { out.push([D.groups[a[1]].id, a[0], a[5], String(D.names[a[14]] || '').slice(0, 60)]); a[0] = 0; } }
  console.log('Dòng bất thường đã bỏ (không số gói, không giá, SL quá lớn):', out.length, JSON.stringify(out.slice(0, 12))); }
let durFix = 0; for (const a of D.rows) { if (a[0] && !a[13]) { const m = DUR.get(bare(D.pkgs[a[10]])); if (m) { a[13] = m; durFix++; } } }
/* HÀNG ĐI QUA ĐẠI LÝ ỦY QUYỀN (người dùng 12/12/2026): nhà thầu đứng tên trên muasamcong là đại lý (Việt Long, Hoàng Phương, Trần Gia, Thiên Trường, Visioncare…),
   hàng thực tế của Hùng Vĩ / I-Care ⇒ cột 13 = nhà phân phối thực (chỉ số trong wins), -1 = không có. Hai luật:
   A · thủy tinh thể HumanOptics: miền Bắc → hết Đà Nẵng cũ = Hùng Vĩ, từ Quảng Nam cũ trở vào = I-Care (nhà thầu đứng tên khác ⇒ qua đại lý);
   B · dao / chỉ khâu / ghim da MANI của gói mà file thầu của chính nhà phân phối ghi Win (tender-hungvi / tender-icare ▸ winMap, đọc lúc chạy). */
const fo = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const WI = n => D.wins.indexOf(n), HV = WI('Hùng Vĩ'), IC = WI('I-Care');
const QNAM = /quang nam|tam ky|hoi an|nui thanh|dien ban|duy xuyen|thang binh|que son|dai loc|phu ninh|tien phuoc|hiep duc|nam giang|tra my|dong giang|tay giang|phuoc son|nong son/;
const NORTH_C = /^(thanh hoa|nghe an|ha tinh|quang tri|quang binh|hue|thua thien hue|da nang)$/;
const terrOf = h => { const pv = fo(D.provs[h[2]] || ''), nm = fo(h[1]); if (!pv) return -1; if (pv === 'da nang') return QNAM.test(nm) ? IC : HV; if (/bac/.test(fo(h[3])) || NORTH_C.test(pv)) return HV; return IC; };
const NPPW = new Map();   // số TBMT ⇒ nhà phân phối tự ghi Win
for (const [k, wi] of [['tender-hungvi', HV], ['tender-icare', IC]]) { if (wi < 0 || !BK[k] || !BK[k].url) continue;
  try { const r = await fetch(BK[k].url + '?action=winMap&from=202301', { redirect: 'follow', signal: AbortSignal.timeout(90000) }), j = await r.json();
    let c = 0; for (const x of j.rows || []) { const b = bare(x.tbmt); if (b && /win/i.test(x.result || '') && !NPPW.has(b)) { NPPW.set(b, wi); c++; } } console.log('File thầu', k, ':', c, 'gói ghi Win');
  } catch (e) { console.log('File thầu', k, 'không đọc được:', e.message); } }
const viaOf = a => { const w = a[9]; if (w === HV || w === IC) return -1; const g = D.groups[a[1]].id, br = D.brands[a[3]] || '';
  if (/humanoptic/i.test(br)) { const t = terrOf(D.hosps[a[8]]); return t >= 0 && t !== w ? t : -1; }
  if (br === 'MANI' && /^(MK-DAO|MK-CHI|NG-MANIPLER)$/.test(g)) { const t = NPPW.get(bare(D.pkgs[a[10]])); return t >= 0 && t !== w ? t : -1; }
  return -1; };
const rows = []; let nVia = 0; for (const a of D.rows) { if (!a[0]) continue; const via = HV >= 0 || IC >= 0 ? viaOf(a) : -1; if (via >= 0) nVia++; rows.push([a[0], a[1], a[2], a[3], a[5], a[6], a[7], hRef(D.hosps[a[8]]), a[9], a[10], a[13], NM.i(D.names[a[14]]), est(a), via]); }
console.log('Hàng qua đại lý ủy quyền (Hùng Vĩ / I-Care):', nVia, 'dòng');
{ let s = 0, n = 0, no = 0, un = 0; for (const r of rows) { const e = r[12]; if (e > 0) { s += e; n++; } else if (e === -1) no++; else if (e === -2) un++; } console.log('Giá trị theo giá MMH (mọi hãng):', n, 'dòng · tổng', Math.round(s), 'USD · chưa có giá', no, '· đơn vị chưa khớp', un); }
/* CỬA SỔ GÓI THẦU (30/12/2026, người dùng: xem gói thầu theo thời gian rộng hơn): 12 tháng gần nhất, trước đây ~4 tháng (118 ngày).
   Gói cũ hơn 118 ngày chỉ giữ khi có hàng nhóm MMH (mặt hàng trúng thầu, dòng danh mục đọc trong hồ sơ, hoặc NPP của MMH đang dự) để gói dữ liệu không phình ra — lọc ở `gonGoi()` sau khi có dl / ia. */
const DAYS = 366, NEAR = 118, ymdBack = n => { const d = new Date(Date.now() + 7 * 3600e3 - n * 864e5); return d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
const CUT = ymdBack(DAYS), CUTN = ymdBack(NEAR), gan = p => p[1] >= CUTN || p[12] >= CUTN || (p[3] === 5 && p[0] === 1);
const packs = (D.packs || []).filter(p => p[1] >= CUT || p[12] >= CUT || (p[3] === 5 && p[0] === 1)).map(p => p.slice());
let bm = new Map(), kqk = [];
function gonGoi() { const MG = new Set(D.groups.filter(g => g.mmh).map(g => g.id)), MR = new Set(rows.filter(r => D.groups[r[1]].mmh).map(r => r[9])), n0 = packs.length;
  const co = p => p[0] === 2 ? MR.has(p[11]) : (dl[p[11]] || []).some(l => MG.has(l[11])) || (ia[p[11]] || []).some(d => (d.r || []).some(r => MG.has(r[6])));
  for (let i = packs.length - 1; i >= 0; i--) if (!gan(packs[i]) && !co(packs[i])) packs.splice(i, 1);
  for (const q of packs) { q[4] = hRef(D.hosps[q[4]] || ['', '', 0, '', '']); q[10] = NM.i(D.names[q[10]]); }
  const pkSet = new Set(packs.filter(p => p[0] !== 0).map(p => p[11])), kq = new Set(packs.filter(p => p[0] === 2).map(p => p[11]));
  for (const b of D.bids || []) { if (!pkSet.has(b[0])) continue; const k = b[0] + '|' + b[2]; let o = bm.get(k); if (!o) bm.set(k, o = [b[0], 0, b[2], 0, 0]); o[3] += b[3] || 0; if (b[4]) o[4] = 1; }
  kqk = [...new Set((D.packs || []).filter(p => p[0] === 2 && !kq.has(p[11])).map(p => p[11]))];
  console.log('Gói thầu 12 tháng:', n0, '⇒ giữ', packs.length, '(trong', NEAR, 'ngày:', packs.filter(gan).length + ')'); }

/* Cập nhật bởi Sales (Tender Map): Follow up by Account + Theo dõi thầu của CRM Surgical, cơ hội của CRM Dental */
let sales = null;
if (process.env.KQTT_LIVE) {
  const get = async (k, q) => { const u = BK[k].url + '?' + new URLSearchParams(q); for (let t = 0; t < 3; t++) { try { const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(120000) }); return await r.json(); } catch (e) { await new Promise(r => setTimeout(r, 6000 * (t + 1))); } } return null; };
  const SK = k => String(BK[k].sheetId || '').slice(-8), FA2G = { dao: 'MK-DAO', chi: 'MK-CHI', ghim: 'NG-MANIPLER', hook: 'MK-MOC-BE', forcep: 'MK-KEP' };
  try { sales = { at: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') };
    const fa = await get('crm-surgical', { action: 'fuRevSum', key: SK('crm-surgical') });
    if (fa && fa.ok && fa.all) { const a = fa.all, k = {}; for (const [x, o] of Object.entries(a.k || {})) k[FA2G[x] || x] = { won: o.won || 0, bid: o.bid || 0, exp: o.exp || 0, no: o.no || 0 };
      sales.surg = { won: a.won || 0, nw: a.nw || 0, bid: a.bid || 0, exp: a.exp || 0, no: a.no || 0, nExp: a.nExp || 0, nNo: a.nNo || 0, k }; }
    /* 14/12/2026: từng dòng doanh số Sales cập nhật (kỳ vọng · đang dự · chưa cập nhật) — Hợp đồng đang cung cấp thống kê theo nhóm SP + địa bàn. [tier, nhóm, cơ sở, tỉnh, PIC, USD, bước, SL, chuyên khoa, tư nhân] */
    sales.det = [];
    if (fa && fa.ok && fa.det && fa.det.rows) for (const r of fa.det.rows) sales.det.push([r[0], FA2G[r[1]] || 'MK-DAO', r[2], r[3], r[4], Math.round(r[5] / 26000 * 100) / 100, r[6], r[7], 'surg', r[8] ? 1 : 0]);
    const seen = new Set(), fu = [];
    for (let off = 0; off < 2000; off += 80) { const r = await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'fu', days: '400', off: String(off), n: '80' }); if (!r || !r.ok || !r.fu) break;
      for (const x of r.fu.rows) { const key = x[3] + '|' + x[4]; if (seen.has(key)) continue; seen.add(key); fu.push({ at: x[0], by: x[1], pic: x[2], fac: x[3], prov: x[4], n: x[5], stage: x[6], items: x[7], note: x[8], due: x[9] || '' }); }
      if (off + 80 >= r.fu.total) break; }
    sales.fu = fu;
    const dm = await get('crm-dental', { action: 'fuRevSum', key: SK('crm-dental') });
    sales.dent = dm && dm.ok && dm.rows ? dm.rows.map(r => ({ pic: r[1], stage: r[2], usd: r[3], at: r[4], fac: r[7], prov: r[8], lines: r[5] })) : [];
    { const DK = { diaburs: 'NK-MUI-KHOAN', handfile: 'NK-TRAM-TAY', jizai: 'NK-TRAM-MAY', rotary: 'NK-TRAM-MAY', obt: 'NK-TRAM-BIT', carbide: 'NK-MUI-KHOAN', suture: 'NK-CHI', composite: 'NK-COMPOSITE', bond: 'NK-KEO-DAN', bleach: 'NK-TAY-TRANG' }, DT = { bleach: 'Tẩy trắng' };
      for (const o of sales.dent) { const L = (o.lines || []).filter(l => l[1] > 0), pv = L.map(l => (priceOf(DK[l[0]] || 'NK-TRAM-TAY', DT[l[0]] || '') || 0) * l[1]), pt = pv.reduce((s, v) => s + v, 0);
        if (!L.length) { if (o.usd) sales.det.push(['exp', 'NK-TRAM-TAY', o.fac, o.prov, o.pic, o.usd, o.stage, 0, 'dent', 0]); continue; }
        L.forEach((l, i) => { const v = o.usd ? (pt ? o.usd * pv[i] / pt : o.usd / L.length) : pv[i]; sales.det.push(['exp', DK[l[0]] || 'NK-TRAM-TAY', o.fac, o.prov, o.pic, Math.round(v * 100) / 100, o.stage, l[1], 'dent', 0]); }); } }
    if (!sales.surg && !fu.length) sales = null;
    console.log('Cập nhật bởi Sales:', sales ? JSON.stringify({ surg: !!sales.surg, fu: fu.length, dent: sales.dent.length }) : 'không lấy được');
  } catch (e) { console.log('Sales lỗi', e.message); sales = null; }
}
/* xếp tải dần: gói có hàng MANI, chưa rõ thời hạn, giá trị ước tính lớn trước — 1 lượt / tối (19–21h VN) để không tranh giờ với các luồng tải ban ngày */
{ const need = new Map(); for (const r of rows) { if (!r[10]) { const b = bare(D.pkgs[r[9]]); if (b) { const o = need.get(b) || [0, 0]; o[0] += Math.max(0, r[12]); o[1] += r[6] || 0; need.set(b, o); } } }
  const hVN = new Date(Date.now() + 7 * 3600e3).getUTCHours(), nos = [...need.entries()].sort((x, y) => (y[1][0] > 0) - (x[1][0] > 0) || y[1][0] - x[1][0] || y[1][1] - x[1][1]).map(x => x[0]);   // gói có hàng MANI trước, rồi giá trị trúng lớn trước
  console.log('Chưa rõ thời gian hợp đồng:', rows.filter(r => !r[10]).length, 'dòng ·', nos.length, 'gói có số TBMT (hàng MANI:', rows.filter(r => r[12] && !r[10] && D.brands[r[3]] === 'MANI').length, 'dòng) · đã thay bằng số thật', durFix, 'dòng');
  void hVN;   // 12/12/2026: mỗi lượt đều xếp (bot chỉ ĐỌC trang gói, không tải file, ưu tiên thấp nhất) — tối đa KQTT_DURCAP gói cùng chờ
  if (process.env.KQTT_LIVE && KEY && nos.length) { const r = await tiPost({ action: 'botMarket', op: 'durq', nos: nos.slice(0, 3000), cap: +process.env.KQTT_DURCAP || 600, run: '1' }); console.log('Xếp đọc thời hạn hợp đồng:', r ? JSON.stringify({ waiting: r.waiting, added: (r.added || []).length, wrote: r.wrote, pending: r.pending, have: r.have, busy: r.busy, tried: r.tried, st: r.st, nodur: r.nodur, err: r.error }) : 'không gọi được'); }
  if (process.env.KQTT_LIVE && KEY) { const t = await tiPost({ action: 'botMarket', op: 'durtab' }); console.log('Tab Hiệu lực hợp đồng:', t ? JSON.stringify({ n: t.n, err: t.error }) : 'không gọi được'); } }
/* dòng danh mục hàng hóa đọc được trong HSMT / QĐ KHLCNT (Claude đã xác nhận) — tender-info ▸ MMH_WatchDocL.gs: gói chưa có kết quả ⇒ app hiện "Phần có thể có hàng MANI"; gói có kết quả ⇒ % giá trúng so giá kế hoạch */
const dl = {}, rd = []; let dlAll = null, iaAll = null, IAX = {};   // 20/12/2026: giữ danh sách số gói máy chủ trả về để đo độ phủ hiển thị (cuối file)
if (process.env.KQTT_LIVE && KEY) { const r = await tiPost({ action: 'botMarket', op: 'docl' });
  if (r && r.ok) { const PI = new Map(); D.pkgs.forEach((k, i) => { const m = /(IB|PL)\d{8,}/i.exec(String(k || '')); if (m && !PI.has(m[0].toUpperCase())) PI.set(m[0].toUpperCase(), i); });
    const used = new Set([...packs.map(p => p[11]), ...rows.map(r => r[9])]); let n = 0;
    for (const [b, L] of Object.entries(r.ix || {})) { const i = PI.get(String(b).toUpperCase()); if (i == null || !used.has(i)) continue; dl[i] = L; n++; }
    dlAll = Object.keys(r.ix || {});
    { const inW = new Set(packs.filter(p => p[0] !== 2).map(p => p[11])); for (const b of r.rd || []) { const i = PI.get(String(b).toUpperCase()); if (i != null && inW.has(i)) rd.push(i); } }   // đã đọc hồ sơ, không có hàng nhóm MMH ⇒ app ẩn
    console.log('Dòng danh mục HSMT / KHLCNT:', JSON.stringify({ server: r.n, lines: r.lines, inBundle: n, daDocKhongCo: (r.rd || []).length, trongApp: rd.length })); } else console.log('docl lỗi', r && (r.error || r.code)); }
/* 14/12/2026 (người dùng: "bấm thông báo kế hoạch mà không thấy trong đó có sản phẩm nào"): TOÀN BỘ danh mục hàng hóa đọc được trong QĐ phê duyệt KHLCNT / HSMT
   (tender-info MMH_WatchItems.gs, Claude dựng lại bảng) ⇒ ia[chỉ số gói] = [{k: loại tài liệu, u: link, n: số mặt hàng, t: tổng tiền, r: [[tên, hãng, ĐVT, SL, đơn giá, thành tiền, nhóm SP MMH, phần / lô]]}]
   — chỉ gói chưa có kết quả (kế hoạch / mời thầu) của app. Đồng thời báo máy chủ các gói này để dựng danh mục trước (op=itwant). */
const ia = {};
if (process.env.KQTT_LIVE && KEY) {
  const open = packs.filter(p => p[0] !== 2).sort((x, y) => (y[1] || 0) - (x[1] || 0)), want = [];
  for (const p of open) { if (!gan(p)) continue; const m = /(IB|PL)\d{8,}/i.exec(String(D.pkgs[p[11]] || '')); if (m) want.push(m[0].toUpperCase()); }   // chỉ gói gần đây: dựng danh mục tốn phí Claude
  const w = await tiPost({ action: 'botText', op: 'itwant', nos: want.slice(0, 3000) }); console.log('Gói cần dựng danh mục hàng hóa:', want.length, w && w.ok ? 'đã báo máy chủ' : 'lỗi ' + (w && w.error));
  const r = await tiPost({ action: 'botMarket', op: 'docl', all: '1', maxR: 80 });
  if (r && r.ok && r.ia) { const PI = new Map(); D.pkgs.forEach((k, i) => { const m = /(IB|PL)\d{8,}/i.exec(String(k || '')); if (m && !PI.has(m[0].toUpperCase())) PI.set(m[0].toUpperCase(), i); });
    const use = new Set(open.map(p => p[11])); let n = 0, it = 0;
    for (const [b, docs] of Object.entries(r.ia)) { const i = PI.get(String(b).toUpperCase()); if (i == null || !use.has(i)) continue; ia[i] = docs; n++; it += docs.reduce((t, d) => t + d.r.length, 0); }
    iaAll = Object.keys(r.ia); IAX = r.ia;
    console.log('Danh mục hàng hóa đầy đủ:', JSON.stringify({ server: Object.keys(r.ia).length, inBundle: n, items: it })); } else console.log('docl all lỗi', r && (r.error || r.code)); }
/* 30/12/2026 (người dùng: "một số gói bản chất không có dao, chỉ khâu nhưng hệ thống vẫn show ra"): dòng danh mục trong hồ sơ qua cùng bộ lọc chặt với kết quả trúng thầu, email thầu
   (wtqStrict_): chỉ khâu ngoại khoa thường (5/0, chỉ tơ, catgut…) không phải chỉ nhãn khoa, lưỡi dao mổ số 10 đến 24 không phải dao nhãn khoa ⇒ bỏ nhãn nhóm hàng, dòng vẫn còn trong danh mục của gói */
{ const HN = new Map(packs.map(p => [p[11], (D.hosps[p[4]] || [])[1] || ''])), le = u => /^(cái|chiếc|cây|con|sợi|tép|liếp)$/i.test(String(u || '').trim()), bo = {}; let n = 0;
  const loai = (g, ten, dvt, gia, ki) => { if (!g) return false; let w = ''; try { w = WP.wtqStrict_(g, String(ten || ''), { buyer: HN.get(ki) || '', cfg: '', price: gia, pc: le(dvt) ? gia : 0 }); } catch (e) { return false; } if (w) { n++; bo[g] = (bo[g] || 0) + 1; } return !!w; };
  for (const ki in ia) for (const d of ia[ki]) for (const r of d.r || []) if (r[6] && loai(r[6], r[0], r[2], +r[4] || 0, +ki)) r[6] = '';
  for (const ki in dl) if (HN.has(+ki)) for (const l of dl[ki]) if (l[11] && loai(l[11], l[2], l[3], +l[5] || 0, +ki)) l[11] = '';
  console.log('Lọc chặt dòng danh mục trong hồ sơ, bỏ nhãn nhóm hàng:', n, JSON.stringify(bo)); }
gonGoi();
/* GIÁ TRỊ ƯỚC TÍNH CỦA TỪNG GÓI (30/12/2026, người dùng: "sorting theo giá trị ước tính, theo các mặt hàng mà MMH có thể tham dự, thay vì giá gói thầu"):
   pe[chỉ số gói] = [[mã nhóm SP, USD, số mặt hàng, số mặt hàng chưa tính được], …] — chỉ gói chưa có kết quả.
   Mặt hàng = dòng danh mục đầy đủ (ia) thuộc nhóm hàng MMH; gói chưa dựng danh mục đầy đủ ⇒ dòng Claude đã xác nhận trong hồ sơ (dl).
   USD = số lượng quy ra cái × giá bán TB MMH → NPP (wtpEst_, cùng cách tính với email thầu). Thiếu số lượng, đơn vị không quy đổi được, hoặc giá MMH > 4 lần giá kế hoạch
   (đơn vị chưa khớp) ⇒ không tính, đếm vào cột cuối. Chỉ mang con số đã nhân, KHÔNG mang giá bán. */
const pe = {}; { const MG = new Set(D.groups.filter(g => g.mmh).map(g => g.id)); let n = 0, du = 0, no = 0, tot = 0;
  const uoc = (g, ten, dvt, sl, gia) => { const e = WP.wtpEst_(PT, g, ten, '', dvt, sl, '', gia); return !(e.usd > 0) || (gia > 0 && e.usd / sl * RATE > 4 * gia) ? 0 : e.usd; };
  for (const ki of new Set(packs.filter(p => p[0] !== 2).map(p => p[11]))) { const o = new Map(), add = (g, v) => { let z = o.get(g); if (!z) o.set(g, z = [g, 0, 0, 0]); z[1] += v; z[2]++; if (!v) z[3]++; };
    const A = (ia[ki] || []).slice().sort((x, y) => (y.r || []).length - (x.r || []).length).map(d => (d.r || []).filter(r => MG.has(r[6]))).filter(l => l.length);
    /* nhiều tài liệu của cùng gói (QĐ KHLCNT + HSMT) lặp danh mục ⇒ mỗi nhóm lấy tài liệu có giá trị lớn nhất, không cộng dồn */
    if (A.length) { const best = new Map(); for (const l of A) { const t = new Map(); for (const r of l) { const v = uoc(r[6], r[0], r[2], +r[3] || 0, +r[4] || 0); let z = t.get(r[6]); if (!z) t.set(r[6], z = [r[6], 0, 0, 0]); z[1] += v; z[2]++; if (!v) z[3]++; } for (const [g, z] of t) { const b = best.get(g); if (!b || z[1] > b[1] || (z[1] === b[1] && z[2] > b[2])) best.set(g, z); } } for (const [g, z] of best) o.set(g, z); }
    else for (const l of dl[ki] || []) if (MG.has(l[11])) add(l[11], uoc(l[11], l[2], l[3], +l[4] || 0, +l[5] || 0));
    if (!o.size) continue; n++; const L = [...o.values()].map(z => [z[0], Math.round(z[1]), z[2], z[3]]), t = L.reduce((x, z) => x + z[1], 0); pe[ki] = L; if (t > 0) du++; else no++; tot += t; }
  console.log('Giá trị ước tính từng gói:', JSON.stringify({ goiCoHangMMH: n, tinhDuoc: du, chuaCoSoLuong: no })); }
/* HÀNG NHÓM MMH TỪNG GÓI: giá kế hoạch, thông số, mã MANI đáp ứng, mức đáp ứng (30/12/2026, tools/kqtt/hang.mjs) ⇒ hg[chỉ số gói] = [dòng gonHang(), …], gm = giá trúng trung bình của MANI theo loại */
const hg = {}; let gm = {}, HGS = null; try {
  const MG = new Set(D.groups.filter(g => g.mmh).map(g => g.id)), P = new Map(), noI = i => { const m = /(IB|PL)\d{8,}/i.exec(String(D.pkgs[i] || '')); return m ? m[0].toUpperCase() : ''; };
  const loc2 = ki => (ia[ki] || []).map(d => Object.assign({}, d, { r: (d.r || []).slice() }));   // đã qua bộ lọc chặt wtqStrict_
  for (const ki of new Set(packs.filter(p => p[0] !== 2).map(p => p[11]))) { const docs = loc2(ki), pn = String((docs.find(d => d.pn) || {}).pn || '').toUpperCase(); const L = ghep(docs, dl[ki], pn ? IAX[pn] : null, MG); if (L.length) P.set(ki, L); }
  const c2 = ymdBack(730), ref = D.rows.filter(a => a[0] >= c2 && D.brands[a[3]] === 'MANI' && a[6] > 0 && a[5] > 0 && MG.has(D.groups[a[1]].id)).map(a => [D.groups[a[1]].id, D.names[a[14]] || '', D.types[a[2]] || '', a[6], a[5]]);
  gm = chamHet(P, ref, WP, console.log).ref; let n = 0, gia = 0, ts = 0, sl = 0, phan = 0; const src = {}, thieu = { moi: 0, moiGia: 0, moiPhan: 0 };
  const han = new Map(packs.filter(p => p[0] === 1).map(p => [p[11], p[12]])), nay = ymdBack(0);
  for (const [ki, L] of P) { hg[ki] = L.map(gonHang); for (const o of L) { n++; if (o.pu) gia++; else if (o.lp) phan++; if (o.spec) ts++; if (o.qty) sl++; src[o.src || '-'] = (src[o.src || '-'] || 0) + 1; } if (han.has(ki) && !(han.get(ki) && han.get(ki) < nay)) { thieu.moi++; if (L.some(o => o.pu)) thieu.moiGia++; else if (L.some(o => o.lp)) thieu.moiPhan++; } }
  HGS = { goi: P.size, dong: n, coGia: gia, chiCoGiaPhan: phan, coThongSo: ts, coSL: sl, nguonGia: src, goiMoiThau: thieu.moi, goiMoiThauCoGia: thieu.moiGia, goiMoiThauChiCoGiaPhan: thieu.moiPhan, thieuGia: [...P].filter(([ki, L]) => han.has(ki) && !L.some(o => o.pu || o.lp)).map(([ki]) => noI(ki)).slice(0, 12) };
  console.log('Giá kế hoạch, thông số hàng MMH:', JSON.stringify(HGS));
} catch (e) { console.log('::warning::hang.mjs lỗi, gói dữ liệu không có mức đáp ứng: ' + e.message.slice(0, 300)); }
for (const ki in ia) for (const d of ia[ki]) { d.r = (d.r || []).map(r => r.slice(0, 8)); delete d.pn; }   // cột thông số đã nằm ở hg
for (const ki in dl) dl[ki] = dl[ki].map(l => l.slice(0, 12));
const data = { v: 3, built: D.built, at: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), spec: D.spec,
  groups: D.groups.map(g => ({ id: g.id, sp: g.sp, name: g.name, short: g.short, unit: g.unit, glyph: g.glyph, mmh: g.mmh })), rows, packs, bids: [...bm.values()], kqk, dl, ia, pe, hg, gm, rd, days: DAYS, forms: D.forms, sales,
  brands: D.brands.map(b => /humanoptic/i.test(b) ? 'HumanOptics' : b), types: D.types, hosps: H.a.map(s => JSON.parse(s)), wins: D.wins, winNpp: D.winNpp, pkgs: D.pkgs, names: NM.a, provs: PV.a, img: JSON.parse(fs.readFileSync(path.join(HERE, 'thumbs.json'), 'utf8')) };
/* 20/12/2026 — ĐỘ PHỦ HIỂN THỊ (chỉ số đếm, in ra nhật ký): dữ liệu đã tải + đã phân tích có lên màn hình Tiến độ thầu không.
   Gói trong app = D.packs (build2: có mặt hàng nhóm SP / Tổng hợp gói thầu ghi chuyên khoa / chủ đầu tư là BV mắt · RHM / tên gói có chữ nhãn khoa · nha khoa), cửa sổ 12 tháng. */
try {
  const today = (() => { const d = new Date(Date.now() + 7 * 3600e3); return d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); })();
  const noOf = i => { const m = /(IB|PL)\d{8,}/i.exec(String(D.pkgs[i] || '')); return m ? m[0].toUpperCase() : ''; };
  const allNo = new Map(); for (const p of D.packs || []) { const n = noOf(p[11]); if (n && !allNo.has(n)) allNo.set(n, p); }
  const winNo = new Set(packs.map(p => noOf(p[11])).filter(Boolean)), rowPk = new Set(rows.map(r => r[9]));
  const st = i => packs.filter(p => p[0] === i), cnt = (L, f) => L.filter(f).length;
  const KH = st(0).filter(gan), TB = st(1).filter(gan), KQ = st(2).filter(gan), closed = TB.filter(p => p[12] && p[12] < today);
  const split = L => { if (!L) return null; const o = { server: L.length, inApp: 0, old: 0, notInApp: 0, notPL: 0, notIB: 0 };
    for (const b of L) { const k = String(b).toUpperCase(); if (winNo.has(k)) o.inApp++; else if (allNo.has(k)) o.old++; else { o.notInApp++; if (/^PL/.test(k)) o.notPL++; else o.notIB++; } } return o; };
  const newest = i => (D.packs || []).filter(p => p[0] === i).reduce((m, p) => Math.max(m, p[1] || 0), 0);
  const basis = L => [1, 2, 3, 4, 5].map(b => b + ':' + cnt(L, p => p[3] === b)).join(' ');
  const COV = {
    goiTrongApp: { KH: KH.length, TBMT: TB.length, KQ: KQ.length }, moiNhat: { KH: newest(0), TBMT: newest(1), KQ: newest(2) },
    canCu: { KH: basis(KH), TBMT: basis(TB), KQ: basis(KQ) },
    keHoach: { coSo: cnt(KH, p => noOf(p[11])), danhMucDayDu: cnt(KH, p => ia[p[11]]), dongSPMMH: cnt(KH, p => dl[p[11]]) },
    moiThau: { coSo: cnt(TB, p => noOf(p[11])), danhMucDayDu: cnt(TB, p => ia[p[11]]), dongSPMMH: cnt(TB, p => dl[p[11]]), daDongThau: closed.length, daDongCoNhaThau: cnt(closed, p => p[16] > 0), conHan: TB.length - closed.length, conHanCoDanhMuc: cnt(TB.filter(p => !(p[12] && p[12] < today)), p => ia[p[11]]) },
    ketQua: { coHangHoaTrongApp: cnt(KQ, p => rowPk.has(p[11])), coNhaThauThamDu: cnt(KQ, p => p[16] > 0), coGiaTrung: cnt(KQ, p => p[6] > 0), coDongHSMT: cnt(KQ, p => dl[p[11]]) },
    dongHSMTdaXacNhan: split(dlAll), danhMucDayDu: split(iaAll) };
  COV.giaKeHoach = HGS;
  // cảnh báo (workflow "Thầu — kiểm tra sức khoẻ" đọc cover.json): gói đã xác nhận có SP MMH mà không lên app · gói đã đóng thầu thiếu nhà thầu
  const W = [], d = COV.dongHSMTdaXacNhan, m = COV.moiThau;
  if (d && d.server >= 20 && d.notInApp / d.server > 0.15) W.push(`${d.notInApp}/${d.server} gói đã xác nhận có sản phẩm MMH trong hồ sơ không có trên app`);
  if (m.daDongThau >= 20 && m.daDongCoNhaThau / m.daDongThau < 0.5) W.push(`chỉ ${m.daDongCoNhaThau}/${m.daDongThau} gói đã đóng thầu có danh sách nhà thầu trên app`);
  if (HGS && HGS.goiMoiThau >= 10 && HGS.goiMoiThauCoGia / HGS.goiMoiThau < 0.6) W.push(`chỉ ${HGS.goiMoiThauCoGia}/${HGS.goiMoiThau} gói đang mời thầu có hàng MMH đã có giá kế hoạch`);
  COV.warn = W; COV.at = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
  console.log('ĐỘ PHỦ HIỂN THỊ:', JSON.stringify(COV));
  for (const w of W) console.log('::warning::Độ phủ hiển thị Tender Result: ' + w);
  try { const f = process.env.KQTT_COV || 'work/kq/cover.json'; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(COV)); } catch (e) {}
} catch (e) { console.log('Độ phủ hiển thị: lỗi', e.message); }
/* KQTT_CHECK="IB…,PL…" (chạy tay): từng số gói có trong app không — bước nào, trong cửa sổ hiển thị, có danh mục đầy đủ / dòng SP MMH / nhà thầu / mặt hàng trúng. Chỉ in số đếm. */
if (process.env.KQTT_CHECK) { try {
  const want = process.env.KQTT_CHECK.split(/[\s,;]+/).map(x => x.toUpperCase().replace(/-\d\d$/, '')).filter(Boolean), winIdx = new Set(packs.map(p => p[11]));
  const rc = new Map(); for (const r of rows) rc.set(r[9], (rc.get(r[9]) || 0) + 1);
  for (const no of want) { const L = (D.packs || []).filter(p => String(D.pkgs[p[11]] || '').toUpperCase().includes(no));
    console.log('KIỂM', no, L.length ? L.map(p => ['KH', 'TBMT', 'KQ'][p[0]] + ' ' + p[1] + (winIdx.has(p[11]) ? ' · trong app' : ' · ngoài cửa sổ') + ' · căn cứ ' + p[3] + ' · danh mục ' + (ia[p[11]] ? ia[p[11]].reduce((t, d) => t + d.r.length, 0) : 0) + ' · dòng SP MMH ' + (dl[p[11]] ? dl[p[11]].length + ' [SL×đơn giá: ' + dl[p[11]].slice(0, 6).map(l => (l[4] || 0) + '×' + (l[5] || 0)).join(', ') + ']' : 0) + ' · nhà thầu ' + (p[16] || 0) + ' · mặt hàng trúng ' + (rc.get(p[11]) || 0)).join(' | ')
      : 'KHÔNG có trong app' + (dlAll && dlAll.some(b => String(b).toUpperCase().includes(no)) ? ' (máy chủ CÓ dòng SP MMH đã xác nhận)' : '') + (iaAll && iaAll.some(b => String(b).toUpperCase().includes(no)) ? ' (máy chủ CÓ danh mục đầy đủ)' : '')); }
} catch (e) { console.log('KIỂM lỗi', e.message); } }
fs.writeFileSync(OUT, JSON.stringify(data));
console.log('build3:', JSON.stringify({ rows: rows.length, packs: packs.length, bids: data.bids.length, kb: Math.round(fs.statSync(OUT).size / 1024) }));
