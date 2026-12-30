// HÀNG NHÓM MMH CỦA TỪNG GÓI THẦU: giá kế hoạch, thông số, mã MANI đáp ứng, mức đáp ứng (30/12/2026, người dùng: "từ nay về sau buộc phải có giá kế hoạch",
// "hiện thông số kỹ thuật bên cạnh giá", "đánh giá mặt cười, trung bình, mặt méo: đọ giá với giá trúng thầu trung bình của MANI + rà thông số với toàn bộ mã MANI").
// Dùng chung: tools/kqtt/build3.mjs (app Tender Result ▸ hg) và tools/market/build.mjs (Google Sheet Follow up thầu MMH).
// Nguồn từng dòng, tốt trước: Phạm vi cung cấp (trang mời thầu) · HSMT · QĐ phê duyệt KHLCNT của chính gói (nối bằng Mã KHLCNT) · dòng hồ sơ đã xác nhận.
// ĐƠN GIÁ KẾ HOẠCH: ghi trong hồ sơ (hs) ⇒ cùng mặt hàng trong KHLCNT (kh) ⇒ giá phần ÷ số lượng khi phần có 1 mặt hàng (lo) ⇒ giá phần suy từ bảo đảm dự thầu (bd)
//   ⇒ phần nhiều mặt hàng đều là hàng MMH: chia giá phần theo tỉ lệ giá trúng thầu trung bình của MANI (pb, ước tính).
// MỨC ĐÁP ỨNG: 2 = phù hợp (thông số khớp, giá kế hoạch từ 95% giá trúng TB của MANI) · 1 = cần xem lại (giá 80–95%, hoặc thông số chưa đủ / lệch nhỏ)
//   · -1 = khó dự (không mã nào khớp, hoặc giá dưới 80%) · 0 = chưa đủ dữ liệu (thông số chưa đọc được và chưa có giá).
import { execFileSync } from 'node:child_process';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const MAU = s => fold(s).replace(/\b(dung trong|phau thuat|nhan khoa|dung cho|cac loai|cac co|hoac tuong duong|dung mot lan|su dung mot lan)\b/g, ' ').replace(/\s+/g, ' ').trim();
const TIN = 0.95, DUOI = 0.80;
export const FACE = { TIN, DUOI };

/** docs = [{k loại tài liệu, s phần (tbmt|kh…), u link, pn số KHLCNT, r: [[tên, hãng, ĐVT, SL, đơn giá, thành tiền, nhóm, phần, thông số, xuất xứ, giá phần, số hàng trong phần, bd]]}] (wtiAll_)
 *  L = dòng hồ sơ đã xác nhận (wtdlOut_ ▸ ix) ⇒ [{g, name, spec, org, unit, qty, pu, src, lot, lp, ln, from}] */
export function ghep(docs, L, planDocs, MG) {
  const hangCua = ds => (ds || []).map(d => ({ d, r: (d.r || []).filter(r => MG.has(r[6])) })).filter(x => x.r.length);
  const wf = hangCua((docs || []).filter(d => d.k === 'Phạm vi cung cấp')), hs = hangCua((docs || []).filter(d => d.k !== 'Phạm vi cung cấp')), kh = hangCua(planDocs);
  const tot = l => l.slice().sort((a, b) => b.r.filter(r => +r[4] > 0).length - a.r.filter(r => +r[4] > 0).length || b.r.length - a.r.length)[0];
  const goc = wf[0] || tot(hs) || null, out = [];
  const ln = {}; if (goc) goc.r.forEach(r => { ln[r[7]] = (ln[r[7]] || 0) + 1; });
  if (goc) for (const r of goc.r) { const pu = +r[4] || 0, q = +r[3] || 0;
    out.push({ g: r[6], name: r[0], spec: String(r[8] || ''), org: String(r[9] || ''), unit: r[2] || '', qty: q, pu, src: pu ? (goc === wf[0] ? (r[12] ? 'bd' : 'lo') : 'hs') : '', lot: String(r[7] || ''), lp: +r[10] || 0, ln: +r[11] || 0, bd: +r[12] || 0, from: goc.d.k }); }
  // dòng Claude đã xác nhận trong hồ sơ: gói chưa dựng danh mục ⇒ lấy làm dòng hàng; đã có danh mục ⇒ bù thông số, giá
  const xn = (L || []).filter(l => MG.has(l[11])).map(l => ({ g: l[11], name: l[2], spec: String(l[12] || ''), org: String(l[13] || ''), unit: l[3] || '', qty: +l[4] || 0, pu: +l[5] || 0, src: +l[5] > 0 ? 'hs' : '', lot: String(l[9] || ''), lp: 0, ln: 0, bd: 0, from: l[10] || '' }));
  if (!out.length) out.push(...xn);
  const bu = xn.concat(...hs.filter(x => x !== goc).map(x => x.r.map(r => ({ g: r[6], name: r[0], spec: String(r[8] || ''), org: String(r[9] || ''), unit: r[2] || '', qty: +r[3] || 0, pu: +r[4] || 0, src: 'hs' }))));
  const pl = [].concat(...kh.map(x => x.r.map(r => ({ g: r[6], name: r[0], spec: String(r[8] || ''), unit: r[2] || '', qty: +r[3] || 0, pu: +r[4] || 0, src: 'kh' }))));
  const giong = (a, b) => { if (a.g !== b.g) return 0; const x = MAU(a.name), y = MAU(b.name); if (!x || !y) return 0; const X = new Set(x.split(' ')), Y = new Set(y.split(' ')); let n = 0; X.forEach(w => { if (Y.has(w)) n++; });
    const so = s => (s.match(/\d+/g) || []).join('-'), d = 2 * n / (X.size + Y.size); return x === y ? 2 : so(x) !== so(y) ? 0 : d; };
  const ghepVao = (o, P, bet) => { let m = null, md = 0; for (const p of P) { if (p.x) continue; let d = giong(o, p); if (o.qty && p.qty === o.qty) d += .35; else if (o.qty && p.qty) d -= .15; if (d > md) { md = d; m = p; } } return md >= bet ? m : null; };
  for (const o of out) {
    if (!o.spec || o.spec.length < 30) { const m = ghepVao(o, bu, .7); if (m && m.spec.length > o.spec.length) { o.spec = m.spec; if (!o.org) o.org = m.org || ''; } }
    if (!o.spec) { const m = ghepVao(o, pl, .8); if (m && m.spec) o.spec = m.spec; }
    if (!o.qty) { const m = ghepVao(o, bu.concat(pl), .9); if (m && m.qty) { o.qty = m.qty; if (!o.unit) o.unit = m.unit; } }
    if (!o.pu) { const m = ghepVao(o, bu.filter(p => p.pu), .8) || ghepVao(o, pl.filter(p => p.pu), .8); if (m) { o.pu = m.pu; o.src = m.src; } }
    if (!o.pu && o.lp && o.ln === 1 && o.qty) { o.pu = Math.round(o.lp / o.qty); o.src = o.bd ? 'bd' : 'lo'; }
  }
  return out;
}

/** quy đơn giá về 1 cái / 1 sợi / 1 tuýp để so với giá trúng thầu (cùng luật quy đổi của máy chủ, MMH_WatchPrice.gs) */
export function moiCai(WP, o) { if (!(o.pu > 0)) return 0; if (!WP || !o.unit) return o.pu; try { const l2 = WP.wtpL2_(o.g, [o.name, o.spec].join(' ').slice(0, 300)) || '', c = WP.wtpPcs_(1, o.unit, [o.name, o.spec].join(' ').slice(0, 300), l2, o.pu); return c.pcs > 1 ? o.pu / c.pcs : o.pu; } catch (e) { return o.pu; } }

/** gọi danhgia.py: ref = hàng MANI trúng 24 tháng [[nhóm, tên, loại, giá / cái, SL]] · P = Map(số gói ⇒ dòng ghep()) ⇒ gắn v, codes, why, gia (giá TB), nhan, tl (tỉ lệ), f (mức) */
export function chamHet(P, ref, WP, log) {
  const all = [], lines = []; for (const L of P.values()) for (const o of L) { all.push(o); lines.push([o.g, o.name, o.spec, o.lot]); }
  if (!all.length) return { ref: {}, n: 0 };
  const j = JSON.parse(execFileSync(process.env.PYTHON || 'python3', [path.join(HERE, '../npp/danhgia.py')], { input: JSON.stringify({ ref, lines }), maxBuffer: 1 << 28, env: Object.assign({}, process.env, { NPP_WORK: '/tmp/npp-danhgia' }) }).toString());
  all.forEach((o, i) => { const [v, codes, why, ks] = j.lines[i]; o.v = v; o.codes = codes; o.why = why; const k = (ks || []).find(x => j.ref[x]); if (k) { o.gia = j.ref[k][0]; o.nhan = j.ref[k][2]; } });
  // phần nhiều mặt hàng, mọi mặt hàng của phần đều thuộc nhóm MMH ⇒ chia giá phần theo tỉ lệ giá trúng TB của MANI
  for (const L of P.values()) { const by = {}; L.forEach(o => { if (o.lp && o.ln > 1 && !o.pu) (by[o.lot] = by[o.lot] || []).push(o); });
    for (const k in by) { const G = by[k]; if (G.length !== G[0].ln || G.some(o => !(o.gia > 0 && o.qty > 0))) continue; const t = G.reduce((s, o) => s + o.gia * o.qty * heSo(WP, o), 0); if (!t) continue; for (const o of G) { o.pu = Math.round(o.lp / t * o.gia * heSo(WP, o)); o.src = 'pb'; } } }
  const c = { 2: 0, 1: 0, 0: 0, '-1': 0 };
  for (const o of all) { o.pc = moiCai(WP, o); o.tl = o.pc > 0 && o.gia > 0 ? o.pc / o.gia : 0;
    if (o.tl && (o.tl > 4 || o.tl < 0.02)) { o.tl = 0; o.pc = 0; o.lech = 1; }   // gấp hơn 4 lần thường là giá cả hộp, cả vỉ ghi vào dòng tính theo cái ⇒ không kết luận theo giá
    o.f = mat(o); c[o.f]++; }
  if (log) log('Mức đáp ứng: phù hợp ' + c[2] + ' · cần xem lại ' + c[1] + ' · khó dự ' + c['-1'] + ' · chưa đủ dữ liệu ' + c[0] + ' dòng');
  return { ref: j.ref, n: all.length, c };
}
const heSo = (WP, o) => { const x = moiCai(WP, Object.assign({}, o, { pu: 1000 })); return x > 0 ? 1000 / x : 1; };
export function mat(o) {
  if (o.v === 'no') return -1;
  if (!o.tl) return o.v === 'ok' ? 1 : o.v === 'gan' ? 1 : o.spec || o.v === 'gen' && (o.codes || []).length ? 1 : 0;
  if (o.tl < DUOI) return -1; if (o.tl < TIN) return 1;
  return o.v === 'ok' ? 2 : 1;
}
/** mức của cả gói: có phần phù hợp ⇒ 2; không thì mức tốt nhất của các phần */
export function matGoi(L) { const f = L.map(o => o.f); return f.includes(2) ? 2 : f.includes(1) ? 1 : f.includes(-1) ? (f.includes(0) ? 0 : -1) : 0; }
/** kết luận 1 dòng (chữ do ChatGPT viết 30/12/2026) */
const cauGia = (tl, lech) => { const pt = tl ? Math.round(Math.abs(1 - tl) * 100) : 0; return !tl ? lech ? 'Đơn vị tính của giá kế hoạch chưa khớp.' : 'Chưa có giá kế hoạch.' : pt < 1 ? 'Giá kế hoạch bằng giá trúng thầu trung bình của MANI.' : `Giá kế hoạch ${tl > 1 ? 'cao' : 'thấp'} hơn giá trúng thầu trung bình của MANI ${pt}%.`; };
export function ketLuan(o) {
  if (o.v === 'no') return (o.why ? /^Không có mã/.test(o.why) ? o.why : 'Không có mã khớp. ' + o.why : 'Không có mã khớp') + '.'; const c = o.v === 'ok' ? 'MANI có mã khớp.' : o.v === 'gan' ? (o.why ? 'MANI có mã khớp cỡ. ' + o.why + '.' : 'MANI có mã khớp cỡ.') : (o.why || 'Hồ sơ chưa nêu đủ thông số') + '.';
  return c + ' ' + cauGia(o.tl, o.lech);
}
/** cả nhóm sản phẩm của 1 gói ⇒ { f mức, mc mã đáp ứng, gk giá kế hoạch / cái, gt giá trúng TB MANI, mw kết luận } */
export function tomGoi(L) {
  if (!L || !L.length) return { f: 0, mc: '', gk: 0, gt: 0, mw: '' }; const f = matGoi(L), tot = L.slice().sort((a, b) => b.f - a.f || (b.qty || 0) * (b.pc || 0) - (a.qty || 0) * (a.pc || 0))[0], KH = L.filter(o => o.v === 'ok' || o.v === 'gan'), G = (KH.length ? KH : L).filter(o => o.tl > 0), w = o => o.qty || 1, S = G.reduce((s, o) => s + w(o), 0);
  const ma = [...new Set([].concat(...L.filter(o => o.v === 'ok' || o.v === 'gan').map(o => o.codes || [])))];
  const gk = S ? G.reduce((s, o) => s + w(o) * o.pc, 0) / S : 0, gt = S ? G.reduce((s, o) => s + w(o) * o.gia, 0) / S : 0, kh = KH.length;
  const mw = L.length < 2 || tot.v === 'no' ? ketLuan(tot) : (kh ? `MANI có mã khớp cho ${kh}/${L.length} mặt hàng. ` : (tot.why || 'Hồ sơ chưa nêu đủ thông số') + '. ') + cauGia(gt ? gk / gt : 0, L.some(o => o.lech));
  return { f, mc: ma.slice(0, 10).join(', ') + (ma.length > 10 ? ' +' + (ma.length - 10) : ''), gk: Math.round(gk), gt: Math.round(gt), mw };
}
/** dòng gọn cho app: [nhóm, tên, thông số, xuất xứ, ĐVT, SL, đơn giá kế hoạch, nguồn giá, phần, giá phần, đánh giá thông số, [mã], lý do, giá trúng TB MANI, nhãn giá, mức, nguồn dòng, đơn giá / cái] */
export const gonHang = o => [o.g, o.name.slice(0, 140), o.spec.slice(0, 420), (o.org || '').slice(0, 60), o.unit, o.qty, Math.round(o.pu || 0), o.src || '', o.lot.slice(0, 90), Math.round(o.lp || 0), o.v || '', (o.codes || []).slice(0, 8), (o.why || '').slice(0, 110), o.gia || 0, o.nhan || '', o.f, o.from || '', Math.round(o.pc || 0)];
