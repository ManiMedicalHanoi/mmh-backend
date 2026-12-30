// PHẠM VI CUNG CẤP + GIÁ TỪNG PHẦN đọc thẳng từ trang mời thầu muasamcong (30/12/2026, người dùng: "nhiều gói thiếu giá kế hoạch", "hiện thông số kỹ thuật bên cạnh giá").
// Trang gói gọi 2 lệnh công khai: lcnt_tbmt_ttc_* (giá gói, bảo đảm dự thầu, từng phần (lô): lotNo · lotName · lotPrice) và lcnt_tbmt_hsmt (webform "Phạm vi cung cấp":
// từng mặt hàng name · uom · qty · description, thuộc phần nào) ⇒ có đủ tên hàng, số lượng, giá từng phần NGAY KHI MỜI THẦU, không cần file đính kèm (VNeGP Agent).
// Đơn giá kế hoạch = giá phần ÷ số lượng khi phần chỉ có 1 mặt hàng; phần không ghi giá nhưng ghi bảo đảm dự thầu ⇒ giá phần = bảo đảm ÷ (tổng bảo đảm ÷ giá gói).
// Nhóm sản phẩm MMH: cùng luật máy chủ (MMH_WatchSuspect.gs ▸ wtqClassify_, có lọc chặt) — không gọi Claude.
import vm from 'node:vm';
import fs from 'node:fs';

const num = v => { const x = typeof v === 'number' ? v : +String(v == null ? '' : v).replace(/[^\d.]/g, ''); return isFinite(x) && x > 0 ? x : 0; };
const txt = (v, n) => String(v == null ? '' : v).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const RONG = /^(theo (quy định|yêu cầu|đúng).{0,60}(chương v|hsmt|e-?hsmt|kỹ thuật|đính kèm).{0,60}|đáp ứng .{0,60}chương v.{0,40}|(xem|chi tiết).{0,40}(chương v|đính kèm|file).{0,60}|không|không yêu cầu|-|\.)$/i;

let G = null;
/** nạp quy tắc nhóm sản phẩm của máy chủ. dir = thư mục chứa MMH_WatchSuspect.gs */
export function luat(dir) {
  const c = { console, wtS_: v => v == null ? '' : String(v).trim(), wtNow_: () => new Date().toISOString(), PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) } };
  vm.createContext(c); vm.runInContext(fs.readFileSync(dir + '/MMH_WatchSuspect.gs', 'utf8'), c); G = c; return c;
}
export function nhom(name, ctx, pu) { if (!G) return ''; try { return (G.wtqClassify_(name, ctx, Object.assign({ cfg: ctx }, pu ? { pc: pu } : {})) || [])[0] || ''; } catch (e) { return ''; } }

/** gói CHÀO GIÁ TRỰC TUYẾN RÚT GỌN (30/12/2026): trang gọi online-reoffer/detail (giá gói ở bidDetail.bidPrice / priceInit) + lcnt_tbmcgtt_hsmt (cùng dạng bảng, mẫu 02A / 02B, có sẵn hãng, mã, xuất xứ, thông số).
    ⇒ đổi phản hồi detail về dạng ttc để docGoi đọc chung */
export function tuChaoGia(d) {
  if (!d || typeof d !== 'object' || !(d.reofferNo || d.priceInit || d.bidDetail)) return null;
  const B = d.bidDetail || {}, L = [d.lotDTOList, d.bidLotList, B.lotDTOList].find(x => Array.isArray(x) && x.length) || [];
  return { bidoNotifyContractorM: { bidPrice: B.bidPrice || d.priceInit || 0, planNo: d.planNo || B.planNo || '', lotDTOList: L } };
}
/** ttc = phản hồi lcnt_tbmt_ttc_*, hsmt = phản hồi lcnt_tbmt_hsmt ⇒ { price, sec, dur, lots: [{no, name, price, sec, items: [{n, name, unit, qty, spec}]}] } */
export function docGoi(ttc, hsmt) {
  const N = ((ttc && ttc.bidNoContractorResponse) || {}).bidNotification || (ttc && ttc.bidoNotifyContractorM) || {}, M = (ttc && ttc.bidoNotifyContractorM) || {}, P = (ttc && ttc.bidpPlanDetail) || {};
  const price = num(N.bidPrice) || num(M.bidPrice) || num(P.bidPrice), sec = num(N.guaranteeValue) || num(M.guaranteeValue), out = { price, sec, lots: [], plan: txt(N.planNo || M.planNo || P.planNo, 20) }, by = {};
  const lot = (no, name) => { const k = no || '-'; return by[k] || (by[k] = (out.lots.push({ no: no || '', name: name || '', price: 0, sec: 0, items: [] }), out.lots[out.lots.length - 1])); };
  for (const l of N.lotDTOList || []) { if (!l || !l.lotNo) continue; const o = lot(l.lotNo, txt(l.lotName, 160)); o.price = num(l.lotPrice) || num(l.lotEstimatePrice); o.sec = num(l.lotGuaranteeValue); }
  const khai = out.lots.slice();   // phần khai ở thông tin chung: gói không chia phần chỉ có 1 dòng, bảng hàng hóa (mẫu 0812) không ghi mã phần
  for (const f of (hsmt && hsmt.bidoInvBiddingDTO) || []) {
    let v = null; try { v = typeof f.formValue === 'string' ? JSON.parse(f.formValue) : f.formValue; } catch (e) { continue; }
    const T = v && Array.isArray(v.Table) ? v.Table : null; if (!T) continue;
    const id = {}, tay = []; const di = (r, cha) => { if (!r || typeof r !== 'object') return; id[r.id] = r; if (cha != null && !r.parent) r.parent = cha; tay.push(r); (r.children || []).forEach(c => di(c, r.id)); }; T.forEach(r => di(r, null));
    for (const r of tay) if (r.lotNo && by[r.lotNo]) { const o = by[r.lotNo]; o.price = o.price || num(r.lotPrice) || num(r.lotEstimatePrice); o.sec = o.sec || num(r.lotGuaranteeValue); }
    if (!tay.some(r => r.name && num(r.qty))) continue;
    if (out.form && out.lots.some(l => l.items.length)) continue;   // chỉ 1 bảng phạm vi cung cấp
    out.form = f.formCode;
    for (const r of tay) {
      const q = num(r.qty), nm = txt(r.name, 160); if (!q || !nm) continue;
      let c = r, g = 0; while (c && !c.lotNo && g++ < 6) c = id[c.parent] || id[c.tempParent]; const so = 'PP' + String(r.tempParent || r.parent || ''), o = c && c.lotNo ? lot(c.lotNo, txt(c.lotName, 160)) : by[so] ? by[so] : khai.length === 1 ? khai[0] : lot('', '');
      if (c && c.lotNo && !o.price) { o.price = num(c.lotPrice) || num(c.lotEstimatePrice); o.sec = o.sec || num(c.lotGuaranteeValue); }   // chào giá trực tuyến: giá từng phần nằm ngay trong bảng hàng hóa
      if (r.isGroup) continue; const s = txt(r.description || r.specification, 600), bo = v => txt(v, 90).replace(/^(không (yêu cầu|có|áp dụng)|theo |n\/?a\b|-|\.).*$/i, '');
      const ma = [bo(r.brand) || bo(r.manufacture), bo(r.code)].filter(Boolean).join(', ');   // chào giá trực tuyến ghi sẵn hãng, mã tham chiếu
      o.items.push({ n: txt(r.pos || r.currentItemIndex, 10), name: nm, unit: txt(r.uom, 20), qty: q, spec: [RONG.test(s) ? '' : s, r.specification && ma ? 'Hãng, mã tham chiếu: ' + ma : ''].filter(Boolean).join('. ').slice(0, 600), org: bo(r.reqLabel || r.goodsOrigin), code: txt(r.code, 40), pu: num(r.pricePlan) });
    }
  }
  const k = sec && price ? sec / price : 0; if (k >= 0.005 && k <= 0.035) out.lots.forEach(l => { if (!l.price && l.sec) { l.price = Math.round(l.sec / k); l.src = 'bd'; } });
  if (out.lots.length === 1 && !out.lots[0].price) out.lots[0].price = price;
  return out;
}
/** ⇒ dòng danh mục gửi máy chủ (botText op=itput): mọi hàng nhóm MMH + các dòng khác tới đủ n dòng. x = { inv, name } */
export function dongMayChu(g, x, n) {
  const all = []; const ctx0 = [x && x.name, x && x.inv].filter(Boolean).join(' · ');
  for (const l of g.lots) { const m = l.items.length; for (const it of l.items) { const pu = it.pu || (m === 1 && l.price ? Math.round(l.price / it.qty) : 0), nm = it.name.length > 5 ? it.name : it.name + ' ' + l.name;
    all.push({ n: it.n, name: it.name, spec: [it.spec, it.org].filter(Boolean).join('. '), origin: it.org || '', unit: it.unit, qty: it.qty, price: pu, amount: pu ? Math.round(pu * it.qty) : 0, lot: [l.no, l.name !== it.name ? l.name : ''].filter(Boolean).join(' · ').slice(0, 90), g: nhom(nm, [it.spec, l.name, ctx0].join(' · '), 0) || (m === 1 && l.name && fold(l.name) !== fold(it.name) ? nhom(l.name, ctx0, 0) : ''), c: 'high', lp: Math.round(l.price || 0), ln: m, bd: l.src === 'bd' ? 1 : 0 }); } }
  const co = all.filter(r => r.g).length; let con = Math.max(0, (n || 250) - co); return { all: all.length, co, rows: all.filter(r => r.g || con-- > 0) };
}
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
