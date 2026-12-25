/* ════════════════════════════════════════════════════════════════════
   MMH_WatchPrice.gs v1.0 (29/11/2026, người dùng yêu cầu) — DOANH SỐ MMH ƯỚC TÍNH từ số lượng hàng hóa trong gói thầu đã tải.
   Giá = GIÁ BÁN TRUNG BÌNH MMH → NPP (USD / cái) theo nhóm sản phẩm Mani cấp 2, file "…_MMH_5Y_Sales_Plan_FY68-FY72_TH-VN" ▸ tab VN_Forecast_…
   (khối AVERAGE UNIT PRICE). Thứ tự năm (người dùng 29/11/2026: giá FY68 đang giảm ⇒ dùng ước tính mới nhất): FY68 Forecast ⇒ FY68 Budget ⇒ FY67 thực tế;
   giá năm chọn lệch > WTP.MAXDEV lần so với FY67 thực tế ⇒ bỏ năm đó (vd. Bond FY68 Forecast 0,17 USD — người dùng: Bond FY67 13,68 · FY68 15,77).
   Đổi thứ tự: Script Property WTP_PREF = "fy68b,fy68f,fy67". Bảng giá CHỈ ở máy chủ (Script Property WTP_TABLE, làm mới ≤ 1 lần / 20 giờ) — không đưa ra app / repo công khai.
   Quy đổi đơn vị (người dùng đồng ý): cái / cây / chiếc / mũi / sợi… = 1; vỉ / hộp / gói / bộ… ⇒ số cái ghi trong hồ sơ ("hộp 6 cây", "5 cái/vỉ")
   hoặc quy cách catalogue MANI General Dental Catalog 2026 tr.73 (WTP.PACK); không quy đổi được ⇒ để trống ("chưa quy đổi"), không đoán.
   ════════════════════════════════════════════════════════════════════ */
const WTP = {
  VER: '1.0', SRC: '1m5JkNsuMc6lA5EiP4_6mAcdJkpjMFboBY6tchdDlnZw', TAB_RE: /^VN_Forecast/i, PROP: 'WTP_TABLE', TTL_H: 20, MAXDEV: 2,
  PREF: ['fy68f', 'fy68b', 'fy67'],
  // quy cách nhỏ nhất (cái / vỉ – hộp) — catalogue MANI General Dental Catalog 2026, tr.73 "PRODUCT LIST"
  PACK: { '311': 6, '312': 6, '313': 3, '314': 4, '315': 12, '316': 12, '320': 5, '321': 6, '322': 10, '322S': 4, '328': 6, '411': 12 },
  BOX: { '315': 72, '316': 72 },                                  // barbed / square broaches: 12 cái / vỉ, 6 vỉ (72 cái) / hộp
  MMG: { '5002': 1, '5003': 1, '5004': 1 },                       // composite / tẩy trắng / bond: giá theo tuýp · bộ · lọ ⇒ 1 hộp / tuýp / bộ / lọ = 1
  ONE: /^(cai|cay|chiec|mui|soi|tep|que|cong|pcs?|piece|ea)$/,
  PACKU: /^(vi|vy|hop|goi|tui|bo|set|kit|vien vi|hop nho)$/
};
function wtpFold_(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim(); }
function wtpNum_(v) {
  if (typeof v === 'number') return v;
  let s = wtS_(v).replace(/\s/g, ''); if (!s) return 0;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');          // 1.200,5 (kiểu VN)
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');                        // 1,200.5
  else s = s.replace(',', '.');
  const n = parseFloat(s); return isFinite(n) ? n : 0;
}

/* ── bảng giá: đọc file 5Y Sales Plan (≤ 1 lần / 20 giờ), lưu Script Property ── */
function wtpTable_(force) {
  const P = PropertiesService.getScriptProperties();
  let T = null; try { T = JSON.parse(P.getProperty(WTP.PROP) || 'null'); } catch (e) {}
  if (T && !force && Date.now() - (T.t || 0) < WTP.TTL_H * 3600e3) return T;
  try { const R = wtpRead_(); if (R.n) { P.setProperty(WTP.PROP, JSON.stringify(R)); return R; } if (T) return T; return R; }
  catch (e) { if (T) { T.err = String(e.message || e).slice(0, 200); return T; } return { t: 0, n: 0, rows: {}, err: String(e.message || e).slice(0, 200) }; }
}
function wtpRead_() {
  const ss = SpreadsheetApp.openById(WTP.SRC), sh = ss.getSheets().filter(function (x) { return WTP.TAB_RE.test(x.getName()); })[0];
  if (!sh) throw new Error('Không thấy tab VN_Forecast trong file 5Y Sales Plan');
  const lr = sh.getLastRow(), lc = sh.getLastColumn(), V = sh.getRange(1, 1, lr, lc).getValues();
  let hr = -1; for (let i = 0; i < Math.min(12, V.length); i++) if (V[i].map(wtS_).indexOf('Code L2') >= 0) { hr = i; break; }
  if (hr < 1) throw new Error('Không thấy dòng tiêu đề (Code L2)');
  const H = V[hr].map(wtS_), K = V[hr + 1].map(wtS_), B = V[hr - 1].map(wtS_);
  const cSeg = H.indexOf('Segment'), cL2 = H.indexOf('Code L2'), cNm = H.indexOf('Name L2');
  let c0 = -1; for (let j = 0; j < B.length; j++) if (/AVERAGE UNIT PRICE/i.test(B[j])) { c0 = j; break; }
  if (c0 < 0) throw new Error('Không thấy khối AVERAGE UNIT PRICE');
  const col = {};
  for (let j = c0; j < Math.min(lc, c0 + 10); j++) {
    const fy = (H[j].match(/FY(\d\d)/) || [])[1], kind = /budget/i.test(K[j]) ? 'b' : /forecast/i.test(K[j]) ? 'f' : /actual/i.test(K[j]) ? 'a' : '';
    if (!fy || !kind) continue;
    const key = 'fy' + fy + (kind === 'a' ? '' : kind);
    if (!(key in col)) col[key] = j;
  }
  const rows = {}; let n = 0;
  for (let i = hr + 2; i < V.length; i++) {
    const r = V[i], l2 = wtS_(r[cL2]), seg = wtS_(r[cSeg]);
    if (!l2 || !seg || /total/i.test(wtS_(r[cNm]))) continue;
    const p = {}; Object.keys(col).forEach(function (k) { const x = r[col[k]]; if (typeof x === 'number' && x > 0) p[k] = Math.round(x * 10000) / 10000; });
    if (!Object.keys(p).length) continue;
    const key = /^others$/i.test(l2) ? 'OTH' : l2;
    if (!rows[key]) { rows[key] = { seg: seg, name: wtS_(r[cNm]).slice(0, 60), p: p }; n++; }
  }
  return { t: Date.now(), at: wtNow_(), v: WTP.VER, file: ss.getName(), tab: sh.getName(), cols: Object.keys(col), n: n, rows: rows };
}
/* giá dùng của 1 nhóm (USD / cái) theo thứ tự năm; bỏ năm lệch bất thường so với FY67 thực tế */
function wtpPrice_(T, l2) {
  const r = T && T.rows && T.rows[String(l2).replace(/S$/, '')]; if (!r) return null;
  const P = PropertiesService.getScriptProperties(), pref = (wtS_(P.getProperty('WTP_PREF')) || WTP.PREF.join(',')).split(',').map(wtS_).filter(String);
  const base = r.p.fy67;
  for (let i = 0; i < pref.length; i++) {
    const v = r.p[pref[i]]; if (!(v > 0)) continue;
    if (base > 0 && pref[i] !== 'fy67' && (v / base > WTP.MAXDEV || base / v > WTP.MAXDEV)) continue;
    return { usd: v, yr: pref[i], name: r.name };
  }
  return base > 0 ? { usd: base, yr: 'fy67', name: r.name } : null;
}

/* ── nhóm sản phẩm thầu (mã WTQ) + tên hàng ⇒ mã Mani cấp 2 ── */
function wtpL2_(grp, text) {
  const g = (String(grp || '').match(/\b(NK|MK|NG)-[A-Z-]+/) || [])[0] || '', t = wtpFold_(text);
  if (g === 'NK-TRAM-TAY') return /\bh[- ]?files?\b|hedstr|tram h\b|giua h\b|dua h\b/.test(t) ? '312' : /square|tram vuong/.test(t) ? '316' : /gai|barbed|broach|nho tuy|lay tuy/.test(t) ? '315' : /flare|niti/.test(t) ? '314' : '311';
  if (g === 'NK-TRAM-MAY') return /gates|peeso|khoan mo|mui khoan mo|mo mieng ong/.test(t) ? '321' : /engine reamer|super ?file|u-?file/.test(t) ? '311' : '313';
  if (g === 'NK-TRAM-BIT') return /len|spreader|plugger|nen ong/.test(t) ? '328' : '314';
  if (g === 'NK-MUI-KHOAN') return /1559|phau thuat|surgical/.test(t) ? '322S' : /carbide|cacbua|cacbit|tungsten|thep cung|hop kim/.test(t) ? '322' : /thep khong gi|stainless|inox/.test(t) ? '321' : '320';
  if (g === 'NK-CHI') return '411';
  if (g === 'NK-COMPOSITE') return '5002';
  if (g === 'NK-KEO-DAN') return '5004';
  if (g === 'NK-TAY-TRANG') return '5003';
  if (g === 'MK-DAO') return '422';
  if (g === 'MK-CHI') return /pga|polyglycol|tu tieu|chi tieu/.test(t) ? '424' : '421';
  if (g === 'MK-KEP') return '425';
  if (g === 'MK-MOC-BE') return '427';
  if (g === 'NG-MANIPLER') return /dsx/.test(t) ? '121' : '120';
  return '';
}
/* ── số lượng hàng hóa ⇒ số cái ── */
/* price (đơn giá trúng 1 đơn vị, tuỳ chọn) 22/12/2026: "hộp" trâm gai ghi 40.000 – 60.000 đ là vỉ 12 cái, không phải hộp 72 cái (72 cái ⇒ 700 đ / cái, thực tế 4.000 – 16.000 đ) */
function wtpPcs_(qty, unit, text, l2, price) {
  const q = wtpNum_(qty); if (!(q > 0)) return { pcs: 0, how: '' };
  const u = wtpFold_(unit).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(), t = wtpFold_(unit + ' ' + text);
  if (WTP.ONE.test(u)) return { pcs: q, how: 'cái' };
  if (u === 'liep' && /^4(11|21|24)$/.test(l2)) return { pcs: q, how: '1 liếp = 1 sợi' };     // 26/12/2026: chỉ khâu ghi "liếp" (Đồng Hới: 120 liếp chỉ 10/0, giá kế hoạch 330.000 đ / liếp)
  if (WTP.MMG[l2] && /^(tuyp|ong|xi lanh|syringe|lo|chai|hop|bo|kit|set|cai|goi)$/.test(u)) return { pcs: q * WTP.MMG[l2], how: 'MMG: 1 ' + (wtS_(unit).toLowerCase() || u) };
  if (!WTP.PACKU.test(u)) return { pcs: 0, how: '' };
  // số cái ghi trong hồ sơ: "hộp 6 cây", "6 cái/vỉ", "vỉ/5 mũi", "(12 sợi)"
  const m = t.match(/(\d{1,3})\s*(cai|cay|chiec|mui|soi|c)\s*\/\s*(vi|hop|goi|tui|bo|set)\b/) || t.match(/\b(?:vi|hop|goi|tui|bo|set)\s*[:/(]?\s*(\d{1,3})\s*(?:cai|cay|chiec|mui|soi)\b/);
  if (m) { const k = +(m[1]); if (k > 0 && k <= 200) return { pcs: q * k, how: 'quy cách HSMT ' + k }; }
  const box = WTP.BOX[l2.replace(/S$/, '')], pk = WTP.PACK[l2];
  const cheap = box && pk && wtpNum_(price) > 0 && wtpNum_(price) / box < 2500;
  if (/^hop/.test(u) && box && !cheap) return { pcs: q * box, how: 'catalogue ' + box + ' cái/hộp' };
  if (pk) return { pcs: q * pk, how: 'catalogue ' + pk + ' cái/' + (wtS_(unit).toLowerCase() || u) };
  return { pcs: 0, how: '' };
}
/* 1 dòng hàng hóa ⇒ { l2, pcs, usd, how } (usd = 0 khi chưa quy đổi được / chưa có giá) */
function wtpEst_(T, grp, item, code, unit, qty, cfg, price) {
  const text = [item, code, cfg].map(wtS_).join(' '), l2 = wtpL2_(grp, text);
  if (!l2) return { l2: '', pcs: 0, usd: 0, how: '' };
  const pc = wtpPcs_(qty, unit, text, l2, price), pr = wtpPrice_(T, l2);
  return { l2: l2, pcs: pc.pcs, usd: pc.pcs && pr ? Math.round(pc.pcs * pr.usd * 100) / 100 : 0, how: pc.how, yr: pr ? pr.yr : '' };
}

/* botBook op=price — xem bảng giá đang dùng (chỉ khoá bot, kho riêng tư) · &refresh=1 đọc lại file */
function wtpAction_(p) {
  const T = wtpTable_(wtTrue_(p.refresh));
  const L = Object.keys(T.rows || {}).map(function (k) { const r = T.rows[k], u = wtpPrice_(T, k); return [k, r.seg, r.name, r.p.fy67 || '', r.p.fy68b || '', r.p.fy68f || '', u ? u.usd : '', u ? u.yr : '']; });
  return { ok: true, at: T.at, file: T.file, tab: T.tab, cols: T.cols, n: T.n, err: T.err || '', head: ['L2', 'seg', 'tên', 'FY67', 'FY68 budget', 'FY68 forecast', 'dùng (USD/cái)', 'năm'], rows: L,
    test: [['NK-TRAM-TAY · Trâm', 'K-File 25mm', '', 'vỉ', 20, ''], ['NK-TRAM-TAY · Trâm', 'Trâm gai', '', 'hộp', 2, ''], ['NK-MUI-KHOAN · Mũi khoan', 'Mũi khoan kim cương', '', 'Vỉ', 10, ''],
      ['NK-MUI-KHOAN · Mũi khoan', 'Mũi khoan', '', 'hộp', 3, 'Hộp 10 cái'], ['NK-COMPOSITE · Composite', 'Composite', '', 'Tuýp', 12, ''], ['NK-KEO-DAN · Keo', 'Keo dán', '', 'ml', 50, ''],
      ['NK-TRAM-MAY · Trâm máy', 'Trâm máy NiTi', '', 'Vỉ', 5, '']].map(function (x) { return x.concat([wtpEst_(T, x[0], x[1], x[2], x[3], x[4], x[5])]); }) };
}
