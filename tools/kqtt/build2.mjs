// KQTT Hub — bản thử bước 2: thêm nhóm LIÊN QUAN (hàng hóa bot tải), nhà thầu (chuẩn hoá + tham dự / trúng), gói thầu theo giai đoạn.
// node build2.mjs <data.json> <hub dir> <pk.json> <mathang.json> <out.json> [rows.json]
// rows.json (tuỳ chọn, 12/12/2026) = 39 file KQTT tải theo từ khoá đã khử trùng (Tender-Result ▸ raw/KQTT) ⇒ LỊCH SỬ 2023 → 10/2026 cho nhóm liên quan
// (thủy tinh thể, chất nhầy, vật tư phaco, implant…). Gói đã có ở hàng hóa bot tải (cùng số TBMT) thì lấy bản bot, không cộng trùng.
import fs from 'node:fs';
import { fold, hospType } from './taxonomy.mjs';
import { RELATED, EYE_CTX, DENT_CTX, MMH_LIKE } from './related.mjs';
const [, , DATA, HUB, PK, KHO, OUT, RAW] = process.argv;
const J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const D = J(DATA), hh = J(HUB + '/hh.json'), nt = J(HUB + '/nt.json'), th = J(HUB + '/th.json'), pk = J(PK), kho = J(KHO).values;
// 21/12/2026: nguồn bổ sung (fetch.mjs ⑥ ⑦ ⑧) — không có file thì coi như rỗng
const JO = (f, d) => { try { return J(HUB + '/' + f); } catch (e) { return d; } };
const MO = JO('mo.json', []), DOCL = JO('docl.json', {}), NPPP = JO('npp.json', {});
const num = v => { const n = parseFloat(String(v || '').replace(/,/g, '')); return isFinite(n) ? n : 0; };
const vnum = v => { const n = parseFloat(String(v || '').replace(/\./g, '').replace(/,/g, '.')); return isFinite(n) ? n : 0; };   // "188.800.000"
const tbBase = s => String(s || '').toUpperCase().replace(/-\d+$/, '').trim();
const dmyd = s => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || ''); return m ? +(m[3] + m[2].padStart(2, '0') + m[1].padStart(2, '0')) : 0; };
const ymd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? +(m[1] + m[2] + m[3]) : 0; };

// ── từ điển dùng chung (mở rộng từ data.json)
const mk = a => { const m = new Map(a.map((v, i) => [v, i])); return { a, id: v => { v = v == null ? '' : String(v); if (!m.has(v)) { m.set(v, a.length); a.push(v); } return m.get(v); } }; };
const T = { type: mk(D.types), brand: mk(D.brands), pkg: mk(D.pkgs), prov: mk(D.provs), name: mk(D.names) };

// ── chuẩn hoá nhà thầu: bỏ loại hình công ty, giữ tên riêng. NPP của MMH = tên chuẩn.
const NPP = [['Hùng Vĩ', /hung vi/], ['I-Care', /\bi ?-? ?care\b|\bicare\b/], ['Meci', /\bmeci\b/], ['S.P.I', /\bs ?\.? ?p ?\.? ?i\b/], ['Nam Dũng', /nam dung/], ['Việt Thái', /viet thai/]];
const LEGAL = /^(cong ty|cty)\s+(trach nhiem huu han|tnhh|co phan|cp|hop danh)(\s+(mot|hai) thanh vien|\s+mtv)?\s+|^(cong ty|cty)\s+|^ho kinh doanh\s+|^chi nhanh\s+/;
const LOWER = new Set(['và', 'của', 'tại', 'các']);
const tidy = s => s.split(' ').map((w, i) => { const l = w.toLowerCase(); if (i && LOWER.has(l)) return l; if (/^(tnhh|cp|tm|dv|xnk|ttb|mtv|vn|jsc|ltd|co\.?)$/i.test(w)) return w.toUpperCase(); return l ? l[0].toUpperCase() + l.slice(1) : l; }).join(' ');
const W = { a: [], m: new Map(), npp: [] };
function winId(raw) {
  raw = String(raw || '').replace(/\s+/g, ' ').trim(); if (!raw) return -1;
  const f = fold(raw), n = NPP.find(x => x[1].test(f));
  let key, disp;
  if (n) { key = 'npp:' + n[0]; disp = n[0]; }
  else { const words = raw.split(' '), fw = f.split(' '); let cut = 0; const m = LEGAL.exec(f); if (m) cut = m[0].trim().split(' ').length;
    const core = fw.slice(cut).join(' ').replace(/\s*(viet nam|vn)$/, '').trim() || f; key = core; disp = tidy(words.slice(cut).join(' ')).slice(0, 64); }
  if (!W.m.has(key)) { W.m.set(key, W.a.length); W.a.push(disp); W.npp.push(n ? 1 : 0); }
  return W.m.get(key);
}
// làm lại cột nhà thầu của dòng nhóm MMH (data.json lưu tên gốc)
for (const r of D.rows) r[9] = winId(D.wins[r[9]]);
// dòng nhóm MMH chưa có nhà thầu trúng ⇒ lấy từ hàng hóa bot (cùng TBMT + tên hàng), không có ⇒ nhà thầu trúng của gói (GÓI THEO CĐT, chỉ khi gói có 1 nhà thầu)
{ const HW = new Map(); for (const x of hh) if (x[5]) HW.set(tbBase(x[3]) + '|' + fold(x[6]).slice(0, 50), x[5]);
  const PW = new Map(); for (const p of pk) if (p['Loại'] === 'kqdt' && p['Nhà thầu trúng'] && !/[;\n]/.test(p['Nhà thầu trúng'])) PW.set(tbBase(p['Số']), p['Nhà thầu trúng']);
  let a = 0, b = 0; for (const r of D.rows) { if (r[9] >= 0) continue; const tb = D.pkgs[r[10]], w = HW.get(tb + '|' + fold(D.names[r[14]]).slice(0, 50)); if (w) { r[9] = winId(w); a++; } else if (PW.has(tb)) { r[9] = winId(PW.get(tb)); b++; } }
  console.log('bù nhà thầu trúng: theo tên hàng', a, '· theo gói', b); }

// ── ngày gói: TBMT ⇒ ngày kết quả (GÓI THEO CĐT, loại kqdt)
const PD = new Map(), PKW = new Map();
for (const p of pk) { const k = tbBase(p['Số']); if (p['Loại'] === 'kqdt' && !PD.has(k)) PD.set(k, ymd(p['Ngày'])); }

// ── bệnh viện: dùng lại danh sách data.json, thêm chủ đầu tư từ hàng hóa bot (khoá 'ten:' + tên bỏ dấu)
const HOSP = new Map(D.hosps.map((h, i) => [h[0], i]));
const PROV_OF = new Map();   // tên CĐT bỏ dấu ⇒ [tỉnh, miền]
for (const r of hh) if (r[1] && r[2]) PROV_OF.set(fold(r[2]), [r[1], r[0]]);
const thH = th[0], TH = th.slice(1).map(r => Object.fromEntries(thH.map((h, i) => [h, r[i] || ''])));
for (const r of TH) if (r['Tỉnh thành'] && r['Chủ đầu tư'] && !PROV_OF.has(fold(r['Chủ đầu tư']))) PROV_OF.set(fold(r['Chủ đầu tư']), [r['Tỉnh thành'], r['Khu vực']]);
for (const h of D.hosps) { const k = fold(h[1]); if (!PROV_OF.has(k) && D.provs[h[2]]) PROV_OF.set(k, [D.provs[h[2]], h[3]]); }
const BYNAME = new Map(D.hosps.map((h, i) => [fold(h[1]), i]));
function hospId(name) {
  const f = fold(name); if (BYNAME.has(f)) return BYNAME.get(f);
  const c = 'ten:' + f; if (HOSP.has(c)) return HOSP.get(c);
  const pv = PROV_OF.get(f) || ['', ''];
  HOSP.set(c, D.hosps.length); BYNAME.set(f, D.hosps.length); D.hosps.push([c, String(name).trim(), T.prov.id(pv[0]), pv[1] || '', hospType(name)]); return D.hosps.length - 1;
}

// ── nhóm liên quan
const EXTRA_BR = [['Alcon', /alcon/], ['Bausch & Lomb', /bausch|b ?& ?l\b/], ['Carl Zeiss', /zeiss/], ['Hoya', /hoya/], ['Johnson & Johnson Vision', /tecnis|johnson|amo\b|abbott medical optics/], ['Rayner', /rayner/],
  ['Biotech Vision Care', /biotech/], ['Aurolab', /aurolab/], ['PhysIOL', /physiol/], ['Hanita', /hanita/], ['Medicontur', /medicontur/], ['Lenstec', /lenstec/], ['SIFI', /\bsifi\b/], ['Care Group', /care group/],
  ['Appasamy', /appasamy/], ['Ophtec', /ophtec/], ['Fluron', /fluron/], ['Dentsply Sirona', /dentsply|sirona|maillefer/], ['3M', /\b3m\b|solventum/], ['GC', /^gc\b|\bgc (corp|dental|europe|asia)/], ['Septodont', /septodont/],
  ['Hu-Friedy', /hu ?-?friedy/], ['Straumann', /straumann/], ['Osstem', /osstem/], ['Dentium', /dentium/], ['Neobiotech', /neobiotech/], ['Megagen', /megagen/], ['Ormco', /ormco/], ['American Orthodontics', /american ortho/],
  ['NSK (Nakanishi)', /nakanishi|\bnsk\b/], ['W&H', /\bw ?& ?h\b/], ['Kerr', /\bkerr\b/], ['Ivoclar Vivadent', /ivoclar|vivadent/], ['Coltene', /colt[eè]ne/], ['Ultradent', /ultradent/], ['Meta Biomed', /meta biomed/], ['Prevest Denpro', /prevest/],
  ['Geistlich', /geistlich/], ['Zimmer Biomet', /zimmer|biomet/], ['Nobel Biocare', /nobel/], ['Kulzer', /kulzer|heraeus/], ['Voco', /\bvoco\b/], ['Shofu', /shofu/], ['Bien-Air', /bien ?air/], ['Woodpecker', /woodpecker/]];
const BAD = /^(viet ?nam|nhat ban|nhat|han quoc|my|duc|bi|trung quoc|thuy si|an do|g7|eu|chau au|phap|anh|y|uc)( .*)?$|khong yeu cau|tuong duong|^x+$|^\d+( \w+)?$/;
const brandOf = raw => { const b = fold(raw); if (!b || BAD.test(b)) return 'Chưa rõ hãng'; const m = EXTRA_BR.find(x => x[1].test(b)); return m ? m[0] : tidy(String(raw).replace(/\s+/g, ' ').trim().replace(/[.,;:\s]+$/, '')).slice(0, 50); };
const unitStd = u => { const f0 = fold(u).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(), f = /cai|chiec|rang|cay/.test(f0) ? 'cai' : /hop|xap/.test(f0) ? 'hop' : /binh/.test(f0) ? 'lo' : /^(to|tam)$/.test(f0) ? 'cai' : f0; if (/^(cai|chiec|cay|thanh|mieng|que|qua|vien)$/.test(f)) return 'cái'; if (/^(soi|tep)$/.test(f)) return 'sợi'; if (/^(ong|lo|chai|tuyp|tub|xi lanh|bom tiem|syringe)$/.test(f)) return 'ống · lọ'; if (/^(hop|vi|goi|tui|bich)$/.test(f)) return 'hộp · vỉ'; if (/^(bo|set|kit)$/.test(f)) return 'bộ'; return f || '?'; };
const G0 = D.groups.length; D.groups.forEach(g => g.mmh = 1);
for (const g of RELATED) D.groups.push({ id: g.id, sp: g.sp, name: g.name, short: g.short, unit: g.unit, glyph: g.glyph, dims: null, mmh: 0 });
const inKho = new Set(); { const H = kho[0], a = H.indexOf('Số TBMT'), b = H.indexOf('Danh mục hàng hóa'); for (const r of kho.slice(1)) inKho.add(tbBase(r[a]) + '|' + fold(r[b]).slice(0, 50)); }
const stat = {}; let skipK = 0, skipM = 0, nodate = 0;
const rel = [];
/* 14/12/2026: "khám mắt" chứa "ham mat" ⇒ trước đây máy sinh hiển vi khám mắt bị coi là nha khoa; BV vừa Mắt vừa RHM (vd. BV Mắt - Răng Hàm Mặt Cần Thơ) ⇒ xét theo tên hàng */
const mixEye = (ht, fi) => ht === 'BV Răng Hàm Mặt' && /\bmat\b/.test(fi.replace(/\bham mat\b/g, ' '));
for (const r of hh) {
  const [reg, prov, inv, tb0, lot, win, nm, br, dvt, kl, dg] = r;
  const tb = tbBase(tb0), t = fold(nm); if (!t) continue;
  if (inKho.has(tb + '|' + t.slice(0, 50))) { skipK++; continue; }
  if (MMH_LIKE.test(t)) { skipM++; continue; }
  const ht = hospType(inv), fi = fold(inv);
  const eyeH = ht === 'BV Mắt' || mixEye(ht, fi), dentH = ht === 'BV Răng Hàm Mặt';
  const eyeC = eyeH || EYE_CTX.test(t) && !/\bham mat\b/.test(t), dentC = dentH || DENT_CTX.test(t);
  let g = null;
  for (const x of RELATED) { if (!x.re.test(t) || x.not && x.not.test(t)) continue;
    if (x.sp === 'rang' && eyeH && !DENT_CTX.test(t)) continue; if (x.sp === 'mat' && dentH && !EYE_CTX.test(t)) continue; if (x.ctx && !(x.sp === 'mat' ? eyeC : dentC)) continue; if (x.sp === 'mat' && /nha khoa|\brang\b/.test(t)) continue; if (x.sp === 'rang' && x.ctx && /nhan khoa|giac mac/.test(t)) continue; g = x; break; }
  if (!g) continue;
  const type = (g.types.find(y => y[2].test(t)) || g.types[g.types.length - 1])[1];
  const d = PD.get(tb) || 0; if (!d) nodate++;
  const q = num(kl), p = num(dg);
  const st = stat[g.id] = stat[g.id] || { n: 0, types: {}, u: {} }; st.n++; st.types[type] = (st.types[type] || 0) + 1; const u = unitStd(dvt); st.u[u] = (st.u[u] || 0) + 1;
  rel.push({ d, g: D.groups.findIndex(x => x.id === g.id), type, br: brandOf(br), q, p, h: hospId(inv), w: winId(win), tb, lot, nm, u, src: 1 });
}
// ── lịch sử nhóm liên quan từ file KQTT tải theo từ khoá (chỉ gói bot CHƯA có)
let rawN = 0, rawDup = 0;
if (RAW) {
  const hhTb = new Set(hh.map(r => tbBase(r[3])));
  const PROVF = new Map(D.provs.filter(Boolean).map(v => [fold(v), v])), REG = new Map(); for (const h of D.hosps) if (h[3]) REG.set(D.provs[h[2]], h[3]);
  for (const r of J(RAW)) {
    const nm = r['Tên thiết bị, vật tư y tế'], tb = tbBase(r['Mã TBMT']), t = fold(nm), inv = r['Tên CĐT'] || ''; if (!t || !tb) continue;
    if (hhTb.has(tb)) { rawDup++; continue; }
    if (inKho.has(tb + '|' + t.slice(0, 50))) { skipK++; continue; }
    if (MMH_LIKE.test(t)) { skipM++; continue; }
    const ht = hospType(inv), eyeH = ht === 'BV Mắt' || mixEye(ht, fold(inv)), dentH = ht === 'BV Răng Hàm Mặt';
    const eyeC = eyeH || EYE_CTX.test(t) && !/\bham mat\b/.test(t), dentC = dentH || DENT_CTX.test(t);
    let g = null;
    for (const x of RELATED) { if (!x.re.test(t) || x.not && x.not.test(t)) continue;
      if (x.sp === 'rang' && eyeH && !DENT_CTX.test(t)) continue; if (x.sp === 'mat' && dentH && !EYE_CTX.test(t)) continue; if (x.ctx && !(x.sp === 'mat' ? eyeC : dentC)) continue; if (x.sp === 'mat' && /nha khoa|\brang\b/.test(t)) continue; if (x.sp === 'rang' && x.ctx && /nhan khoa|giac mac/.test(t)) continue; g = x; break; }
    if (!g) continue;
    const type = (g.types.find(y => y[2].test(t)) || g.types[g.types.length - 1])[1];
    const d = dmyd(r['Ngày đăng tải KQLCNT']) || dmyd(r['Ngày ban hành quyết định']); if (!d) nodate++;
    const q = vnum(r['Khối lượng']), p = vnum(r['Đơn giá trúng thầu']);
    const st = stat[g.id] = stat[g.id] || { n: 0, types: {}, u: {} }; st.n++; st.types[type] = (st.types[type] || 0) + 1; const u = unitStd(r['Đơn vị tính']); st.u[u] = (st.u[u] || 0) + 1;
    // bệnh viện: mã định danh chủ đầu tư ⇒ tên ⇒ thêm mới (tỉnh đọc từ Địa điểm khi khớp tên tỉnh hiện hành)
    const code = String(r['Mã định danh CĐT'] || '').trim().toLowerCase(); let h = HOSP.has(code) ? HOSP.get(code) : -1;
    if (h < 0) { const f = fold(inv); if (!PROV_OF.has(f)) { const pv = PROVF.get(fold(String(r['Địa điểm'] || '').split(',').pop().replace(/^\s*(Tỉnh|Thành phố|TP\.?)\s+/i, ''))); if (pv) PROV_OF.set(f, [pv, REG.get(pv) || '']); } h = hospId(inv); }
    rel.push({ d, g: D.groups.findIndex(x => x.id === g.id), type, br: brandOf(r['Hãng sản xuất'] || r['Nhãn hiệu']), q, p, h, w: winId(r['Tên NT trúng thầu']), tb, lot: '', nm, u, src: 0 }); rawN++;
  }
  console.log('lịch sử từ file từ khoá: thêm', rawN, 'dòng · bỏ', rawDup, 'dòng của gói bot đã có');
}
// đơn vị chính của từng loại ⇒ dòng khác đơn vị không dùng tính giá (vẫn tính nhu cầu theo đơn vị gốc)
const unitMain = {}; for (const x of rel) { const k = x.g + '|' + x.type; const o = unitMain[k] = unitMain[k] || {}; o[x.u] = (o[x.u] || 0) + x.q; }
for (const k in unitMain) { const o = unitMain[k]; unitMain[k] = Object.keys(o).sort((a, b) => o[b] - o[a])[0]; }
const LOTS = mk([]);
for (const x of rel) {
  const okU = unitMain[x.g + '|' + x.type] === x.u;
  D.rows.push([x.d, x.g, T.type.id(x.type), T.brand.id(x.br), 0, Math.round(x.q), okU && x.p > 0 ? Math.round(x.p) : 0, Math.round(x.p * x.q), x.h, x.w, T.pkg.id(x.tb), x.src, W.npp[x.w] || 0, 0, T.name.id(x.nm.replace(/\s+/g, ' ').trim().slice(0, 110))]);
}
// giá bất thường cho dòng mới (trung vị theo số lượng, ×/÷ 4)
{ const by = new Map(); for (const r of D.rows) if (r[1] >= G0 && r[6] > 0) { const k = r[1] + ':' + r[2]; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  let n = 0; for (const [, a] of by) { const s = a.slice().sort((x, y) => x[6] - y[6]), tot = s.reduce((t, r) => t + Math.max(1, r[5]), 0); let c = 0, med = s[0][6]; for (const r of s) { c += Math.max(1, r[5]); if (c >= tot / 2) { med = r[6]; break; } }
    for (const r of a) if (r[6] < med / 4 || r[6] > med * 4) { if (r[6] > med * 10) { r[7] = 0; D.vout = (D.vout || 0) + 1; } r[6] = 0; n++; } } console.log('giá bất thường (nhóm liên quan):', n); }
D.units = Object.fromEntries(Object.entries(unitMain));

// ── tham dự / trúng: chỉ gói có trong dữ liệu
const PSET = new Set(T.pkg.a);
const allBids = [];
for (const r of nt) { const tb = tbBase(r[0]); if (!PSET.has(tb)) continue; const w = winId(r[2]); if (w < 0) continue; const won = /^trúng/i.test(String(r[4]).trim()) ? 1 : 0;
  allBids.push([T.pkg.id(tb), String(r[1] || '').trim(), w, Math.round(num(r[3])), won]); }
console.log('dòng tham dự (gói trong dữ liệu):', allBids.length);

// ── gói thầu theo giai đoạn (mọi gói của bệnh viện mắt / RHM + gói có tên chuyên khoa + gói có hàng nhóm MMH / liên quan đã đọc)
const SPK = new Map(), PKD = new Map(); // tb ⇒ bitmask chuyên khoa từ hàng hóa đã đọc · ngày KQ
for (const r of D.rows) { const sp = D.groups[r[1]].sp, b = sp === 'mat' ? 1 : sp === 'rang' ? 2 : 4; const tb = T.pkg.a[r[10]]; SPK.set(tb, (SPK.get(tb) || 0) | b); PKD.set(r[10], Math.max(PKD.get(r[10]) || 0, r[0])); }
// tham dự / trúng theo nhà thầu × chuyên khoa (đếm theo GÓI) · chi tiết chỉ giữ cho 500 gói có kết quả mới nhất mỗi chuyên khoa
const BA = {}; const seenB = new Set();
for (const b of allBids) { const m = SPK.get(T.pkg.a[b[0]]) || 0; for (const [bit, sp] of [[1, 'mat'], [2, 'rang'], [4, 'ngoai']]) { if (!(m & bit)) continue;
  const o = BA[b[2]] = BA[b[2]] || {}; const k = sp + '|' + b[0] + '|' + b[2]; const a = o[sp] = o[sp] || [0, 0];
  if (!seenB.has(k)) { seenB.add(k); a[0]++; } if (b[4] && !seenB.has(k + '|w')) { seenB.add(k + '|w'); a[1]++; } } }
const latest = new Set(); for (const [bit] of [[1], [2], [4]]) { const ps = [...PKD.entries()].filter(([k]) => (SPK.get(T.pkg.a[k]) || 0) & bit).sort((a, b) => b[1] - a[1]).slice(0, 350); for (const [k] of ps) latest.add(k); }
const LI = new Map(); const bids = allBids.filter(b => latest.has(b[0])).map(b => { const k = b[0] + '|' + b[1]; if (!LI.has(k)) LI.set(k, [...LI.keys()].filter(x => x.startsWith(b[0] + '|')).length); return [b[0], LI.get(k), b[2], b[3], b[4]]; });
D.bidAgg = Object.entries(BA).map(([w, o]) => [+w, o.mat || [0, 0], o.rang || [0, 0], o.ngoai || [0, 0]]);
console.log('chi tiết tham dự giữ lại:', bids.length);
const NAME_EYE = /nhan khoa|phaco|thuy tinh the|dich kinh|giac mac|vong mac|glocom|glaucom|khuc xa|noi nhan|mong mat|benh vien mat|phau thuat mat|chuyen khoa mat|vat tu mat\b/;
const NAME_DEN = /nha khoa|\brang\b|\bham mat|noi nha|chinh nha|implant/;
const THM = new Map(TH.map(r => [tbBase(r['Số TBMT']), r]));
const F = mk([]), STG = { khmt: 0, tbmt: 1, kqdt: 2 };
const NB = new Map(); for (const r of nt) { const tb = tbBase(r[0]); let s = NB.get(tb); if (!s) NB.set(tb, s = new Set()); s.add(fold(r[2]).slice(0, 40)); }
// gói đã mở thầu, CHƯA có danh sách nhà thầu của kết quả ⇒ dùng bảng "Nhà thầu tham dự" của biên bản mở thầu (số nhà thầu + chi tiết, chưa rõ trúng)
const MOB = new Map(); for (const r of MO) { const tb = tbBase(r[0]); if (!tb || NB.has(tb)) continue; let a = MOB.get(tb); if (!a) MOB.set(tb, a = []); a.push(r); }
for (const [tb, a] of MOB) NB.set(tb, new Set(a.map(r => fold(r[2]).slice(0, 40))));
const SVC = /dich vu|sua chua|bao duong|bao tri|kiem dinh|hieu chuan|xay dung|thi cong|cai tao|tu van|giam sat|bao hiem|ve sinh|an ninh|bao ve|in an|phan mem|cong nghe thong tin|xe (o to|cuu thuong)|van phong pham|suat an|thuc pham|qua tang|dien nang|nhien lieu|xang dau|giat la|chat thai|\bthue\b|kiem toan|dao tao|quang cao|su kien|noi that|ban ghe|dong phuc|mua sam tai san/;
const packs = []; const seen = new Set();
for (const p of pk) {
  const st = STG[p['Loại']]; if (st == null) continue;
  const tb = tbBase(p['Số']), inv = p['Chủ đầu tư'] || '', ht = hospType(inv), fn = fold(p['Tên gói'] + ' ' + (p['Dự án'] || ''));
  let sp = 0, basis = 0;
  const it = SPK.get(tb) || 0; if (it) { sp |= it & 3; basis = 2; }
  const tr = THM.get(tb); if (tr) { const ck = fold(tr['Chuyên khoa']); if (/nhan/.test(ck)) { sp |= 1; basis = basis || 2; } if (/nha khoa/.test(ck)) { sp |= 2; basis = basis || 2; } }
  if (ht === 'BV Mắt') { sp |= 1; basis = basis || 1; } if (ht === 'BV Răng Hàm Mặt') { sp |= 2; basis = basis || 1; }
  const fp = fold(p['Tên gói']);
  if (!sp) { if (NAME_EYE.test(fp)) { sp |= 1; basis = 3; } if (NAME_DEN.test(fp)) { sp |= 2; basis = 3; } }
  // 21/12/2026: căn cứ 4 = hồ sơ (HSMT / QĐ KHLCNT) đã đọc có dòng Claude xác nhận là sản phẩm MMH · căn cứ 5 = NPP của MMH đang dự (file thầu NPP).
  // Trước đây gói "vật tư y tế" của bệnh viện đa khoa không lên app dù hồ sơ đã đọc ra dao, chỉ, trâm (79 / 125 gói).
  const dc = DOCL[tb] || 0, np = NPPP[tb] ? 1 : 0;
  if (dc) { if (!sp || basis === 3) basis = 4; sp |= dc; }
  if (np) { if (!sp) basis = 5; sp |= 1; }
  if (!sp) continue;
  if (basis !== 2 && basis !== 4 && basis !== 5 && SVC.test(fp)) continue;
  const cat = (it || dc || np) ? 0 : /\bthuoc\b(?! nhuom)|duoc lieu|vac xin|sinh pham/.test(fp) && !/vat tu/.test(fp) ? 2 : /may |thiet bi|he thong|trang bi/.test(fp) && !/vat tu|tieu hao|hoa chat/.test(fp) ? 1 : 0;
  const key = st + '|' + tb; if (seen.has(key)) continue; seen.add(key);
  const h = hospId(inv), op = dmyd(p['Mở thầu']);
  packs.push([st, ymd(p['Ngày']), sp, basis, h, vnum(p['Giá gói']), vnum(p['Giá trúng']), winId(p['Nhà thầu trúng']), F.id(String(p['Hình thức'] || '').split(',')[0].trim()), op,
    T.name.id(String(p['Tên gói']).replace(/\s+/g, ' ').trim().slice(0, 140)), T.pkg.id(tb), (tr && dmyd(tr['Đóng thầu'])) || op, tr ? +tr['Số phần / lô'] || 0 : 0, it & 3 ? 1 : 0, cat, NB.has(tb) ? NB.get(tb).size : 0]);
}
console.log('gói theo giai đoạn:', packs.length, ['KH', 'TBMT', 'KQ'].map((s, i) => s + ' ' + packs.filter(x => x[0] === i).length).join(' · '),
  '· căn cứ:', [1, 2, 3, 4, 5].map(b => b + ':' + packs.filter(x => x[3] === b).length).join(' '));
// chi tiết nhà thầu của gói đã mở thầu chưa có kết quả (bảng mở thầu) — cờ trúng = 0, app ghi "Chờ kết quả" khi gói chưa ở bước kết quả
{ const kqSet = new Set(packs.filter(p => p[0] === 2).map(p => p[11])); let n = 0, g = 0;
  for (const p of packs) { if (p[0] !== 1 || kqSet.has(p[11])) continue; const a = MOB.get(T.pkg.a[p[11]]); if (!a) continue; g++;
    const LI2 = new Map();
    for (const r of a) { const w = winId(r[2]); if (w < 0) continue; const lot = String(r[1] || '').trim(); if (!LI2.has(lot)) LI2.set(lot, LI2.size); bids.push([p[11], LI2.get(lot), w, Math.round(num(r[3])), 0]); n++; } }
  console.log('bảng mở thầu (gói chưa có kết quả):', g, 'gói ·', n, 'dòng · file mở thầu có', MOB.size, 'gói'); }
D.wins = W.a; D.winNpp = W.npp; D.types = T.type.a; D.brands = T.brand.a; D.pkgs = T.pkg.a; D.provs = T.prov.a; D.names = T.name.a;
D.lots = LOTS.a; D.bids = bids; D.forms = F.a;
D.pcols = ['st', 'd', 'sp', 'basis', 'h', 'price', 'win', 'w', 'form', 'open', 'nm', 'k', 'close', 'lots', 'items', 'cat', 'nb'];
D.packs = packs; D.v = 2; D.built = new Date().toISOString().slice(0, 16);
fs.writeFileSync(OUT, JSON.stringify(D));
console.log('bỏ (đã có ở nhóm MMH):', skipK, '· bỏ (giống hàng MMH):', skipM, '· dòng liên quan:', rel.length, '· thiếu ngày:', nodate, '· nhà thầu:', W.a.length, '· BV:', D.hosps.length, '· tổng dòng:', D.rows.length, '·', (fs.statSync(OUT).size / 1024 / 1024).toFixed(2), 'MB');
for (const [k, s] of Object.entries(stat)) console.log(k, s.n, '|', Object.entries(s.types).sort((a, b) => b[1] - a[1]).map(([a, n]) => a + ' ' + n).join(' · '), '| ĐV:', Object.entries(s.u).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([a, n]) => a + ' ' + n).join(', '));
