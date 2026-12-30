// THỊ TRƯỜNG THẦU · NGOẠI KHOA & NHÃN KHOA — bộ dựng kho. Chạy trong workflow "Thị trường thầu — dựng kho" (03:17 + 12:47 mỗi ngày, chạy tay được).
// v2.0 (02/12/2026, người dùng rà soát lần 2):
//  · SỐ LƯỢNG / HÃNG / NHÀ THẦU TRÚNG / ĐƠN GIÁ: CHỈ lấy từ kết quả muasamcong — KQTT lịch sử (Tender-Result/processed, có MÃ ĐỊNH DANH chủ đầu tư) + Danh sách
//    hàng hóa bot tải hằng ngày (tab "SP liên quan · Ngoại khoa & Nhãn khoa"). KQTT dao "Data xử lý" (nhập tay) chỉ bù gói muasamcong chưa có.
//  · File thầu NPP (Hùng Vĩ / iCare): chỉ để biết NPP dự / trúng / trượt gói nào, mã MANI chào, thời gian thực hiện. Số lượng của file NPP chỉ dùng khi gói CHƯA có
//    kết quả muasamcong (ghi rõ nguồn). Đối chiếu với biên bản mở thầu / danh sách nhà thầu (Thông tin thầu MANI ②) ⇒ tab "Đối chiếu NPP".
//  · Theo dõi thầu của Sales: KHÔNG dùng cho số liệu — chỉ cột "Sales đã cập nhật" + "Cần chú ý".
//  · Chỉ dao / chỉ khâu NHÃN KHOA: lọc chặt wtqStrict_ (tender-info MMH_WatchSuspect.gs — cùng hàm máy chủ dùng cho tin / email) ⇒ bỏ lưỡi dao mổ thường, dao điện,
//    chỉ khâu thường, catgut, chỉ van tim… (tab "Dòng loại khỏi kho").
//  · "Mức độ ưu tiên" (thay "Mức gấp") + "Lý do ưu tiên"; nhu cầu / cơ hội tính bằng SỐ LƯỢNG (không quy tiền khi chưa biết mã MANI tương ứng);
//    doanh số chỉ cho hàng MANI đang cung cấp / NPP đang dự, theo USD (tỷ giá cố định 26.000).
//  · Báo trước: bệnh viện có nhu cầu vừa có KẾ HOẠCH LCNT / TBMT mới (mọi gói Báo Đấu Thầu, kể cả bot chưa tải) + đổi nhóm khách hàng ⇒ RH_Notify ⇒ email sáng mmh.notify.
// Khoá bệnh viện = mã định danh chủ đầu tư muasamcong (vn + MST). Hiệu lực hợp đồng CHỈ theo số thật — không có ⇒ để trống (người dùng chốt 02/12/2026).
// MARKET_MODE=dry ⇒ chỉ dựng + in tóm tắt + ghi work/market-*.json · run ⇒ ghi file Sheet qua tender-info botMarket (MMH_WatchMarket.gs) + gửi báo trước.
import { ghep, chamHet, tomGoi } from '../kqtt/hang.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import { withSvc } from '../lib/svc.mjs';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const KEY = process.env.WT_BOT_KEY || '', MODE = process.env.MARKET_MODE || 'dry';
const U = k => B[k].url || ('https://script.google.com/macros/s/' + B[k].deploymentId + '/exec');
const SK = k => String(B[k].sheetId || '').slice(-8);
const TODAY = process.env.MARKET_TODAY || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const RATE = 26000;                                  // VND / USD cố định (người dùng chốt)
const T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
const MAP = 'https://manimedicalhanoi.github.io/Tender-Result/map/';
fs.mkdirSync('work', { recursive: true });

/* ── nạp hàm thuần của máy chủ (giống hệt cách so / chuẩn hoá / lọc) ── */
const G = { console, wtS_: v => v == null ? '' : String(v).trim(), wtNow_: () => new Date().toISOString(), PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) } };
vm.createContext(G);
for (const f of ['backends/crm-surgical/MMH_FcCore.gs', 'backends/tender-info/MMH_WatchNames.gs', 'backends/crm-surgical/MMH_Prices.gs', 'backends/tender-info/MMH_WatchSuspect.gs', 'backends/tender-info/MMH_WatchPrice.gs', 'backends/tender-info/MMH_Terr.gs'])
  vm.runInContext(fs.readFileSync(f, 'utf8'), G);
vm.runInContext('WTQS_PCMAX = WTQS.PCMAX', G);
const VT = JSON.parse(fs.readFileSync('tools/msc/knife-extra.json', 'utf8'));
const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const nkey = s => G.wnKey_(s) || fold(s).replace(/\s+/g, '');
const showName = F => { const ns = Object.entries((F && F.names) || {}).sort((a, b) => (b[1].last || '') < (a[1].last || '') ? -1 : 1); if (!ns.length) return ''; const good = ns.find(x => nkey(x[0]).length >= 16); return (good || ns[0])[0]; };
const prov34 = s => G.wnProv_(s) || '';

/* ── gọi máy chủ ── */
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(k, q, tries = 4) {
  const url = U(k) + '?' + new URLSearchParams(await withSvc(k, q)).toString();
  for (let i = 0; i < tries; i++) {
    try { const t = await (await fetch(url, { redirect: 'follow' })).text(); return JSON.parse(t); } catch (e) { log(k, q.action, 'lỗi', e.message); }
    await sleep(8000 * (i + 1));
  }
  throw new Error('Không gọi được ' + k + ' ' + q.action);
}
async function post(b, tries = 8) {
  for (let i = 0; i < tries; i++) {
    try {
      const t = await (await fetch(U('tender-info'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ key: KEY }, b)), redirect: 'follow' })).text();
      const j = JSON.parse(t);
      if (j.ok || j.code !== 'BUSY') return j;
      log(b.action, b.op || '', 'máy chủ bận');
    } catch (e) { log(b.action, b.op || '', 'lỗi', e.message); }
    await sleep(15000 * (i + 1));
  }
  throw new Error('Không gọi được tender-info ' + b.action + ' ' + (b.op || ''));
}
if (MODE === 'dash') { const r = await post({ action: 'botMarket', op: 'dash' }); log('Dashboard:', r.ok ? 'đã dựng' : JSON.stringify(r)); process.exit(r.ok ? 0 : 1); }   // chỉ dựng lại tab Dashboard
async function pages(fn) { const out = []; let off = 0, guard = 0; for (;;) { const r = await fn(off); out.push(r); if (!(r.next > 0) || ++guard > 200) break; off = r.next; } return out; }
function csv(text) {   // RFC 4180
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map(h => h.replace(/^﻿/, ''));
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
}

/* ── chuẩn hoá ── */
const bare = s => { const t = String(s || '').replace(/\s+/g, '').toUpperCase().replace(/-\d{1,2}$/, ''); return /^(IB|PL|DC)\d{6,}/.test(t) ? t : ''; };
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; let s = String(v == null ? '' : v).replace(/[^\d.,-]/g, ''); if (!s) return 0;
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); else if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  const n = parseFloat(s); return isFinite(n) ? n : 0; };
/* 15/12/2026: SỐ LƯỢNG ghi dạng danh sách nhiều mã ("240, 240" · "2500 + 2500" · "MST15SK(2500), MSL22SK(2500)" · xuống dòng) ⇒ CỘNG từng phần.
   Trước đây num("240, 240") đọc dấu phẩy là dấu nghìn ⇒ 240.240 (1 dòng file NPP iCare chiếm 45% dung lượng dao 2024). CHỈ dùng cho số lượng, không cho giá. */
const qnum = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const s = String(v == null ? '' : v).trim(); if (!s) return 0;
  const parts = s.split(/\s*[;+\n]\s*|,\s+|\)\s*,\s*/).map(x => x.trim()).filter(Boolean);
  if (parts.length < 2) { const m = /\((\d[\d.,]*)\)/.exec(s); return m ? num(m[1]) : num(s); }
  return parts.reduce((t, x) => { const m = /\((\d[\d.,]*)\)?\s*$/.exec(x) || /\((\d[\d.,]*)/.exec(x); return t + num(m ? m[1] : x); }, 0); };
const iso = v => { const s = String(v || '').trim(); let m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s))) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
  return ''; };
const vn = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
const durOf = v => { const s = fold(v); let m; if (!s) return 0;
  if ((m = /(\d+(?:\.\d+)?)\s*(thang|month)/.exec(s))) return Math.round(+m[1]);
  if ((m = /(\d+)\s*(ngay|day)/.exec(s))) return Math.max(1, Math.round(+m[1] / 30.4));
  if ((m = /(\d+)\s*(nam|year)/.exec(s))) return +m[1] * 12;
  if (/^\d+(\.\d+)?$/.test(s) && +s >= 1 && +s <= 60) return Math.round(+s);
  return 0; };
const addM = (d, n) => { const [y, m, dd] = d.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, dd)); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };
const addD = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const monthsLeft = end => end ? Math.round(((Date.parse(end) - Date.parse(TODAY)) / 864e5 / 30.4) * 10) / 10 : '';
const mi = d => d ? (+d.slice(0, 4)) * 12 + (+d.slice(5, 7)) - 1 : 0;              // chỉ số tháng
const ms = i => String(i % 12 + 1).padStart(2, '0') + '/' + Math.floor(i / 12);
const fyOf = i => { const y = Math.floor(i / 12), m = i % 12 + 1; return (m >= 9 ? y + 1 : y) - 1959; };   // T09/2026 ⇒ FY68
const FY_NOW = fyOf(mi(TODAY));
const NPP_RE = [['Hùng Vĩ', /hung vi/], ['I-Care', /\bi ?-? ?care\b|\bicare\b/], ['Meci', /\bmeci\b/], ['S.P.I', /\bs ?p ?i\b/], ['Nam Dũng', /nam dung/], ['Việt Thái', /viet thai/]];
const nppOf = s => { const b = fold(s); const m = NPP_RE.find(x => x[1].test(b)); return m ? m[0] : ''; };
// tên nhà thầu trúng: NPP của MMH viết nhiều kiểu (CÔNG TY TNHH Y TẾ ICARE · I-CARE · Liên danh … ICARE) ⇒ 1 tên chuẩn; tên gốc giữ ở cột riêng
const winNm = s => nppOf(s) || String(s == null ? '' : s).trim();
const isMmg = (g, brand) => isNK(g) && /\bmmg\b|mani medical germany/.test(fold(brand));   // vật liệu nha khoa MMG = hàng MMH
const isMani = (...a) => a.some(x => /\bmani\b/i.test(fold(x)));
const usd = v => Math.round(v / RATE);

/* nhóm sản phẩm (trocar đã bỏ khỏi kho — ngoài nhóm Sales Surgical đang tập trung) */
const GRP = { 'MK-DAO': 'Dao nhãn khoa', 'MK-CHI': 'Chỉ khâu nhãn khoa', 'MK-KEP': 'Kìm vi phẫu', 'MK-MOC-BE': 'Móc mở vùng bè', 'NG-MANIPLER': 'Ghim da (kìm đính da)',
  // v2.1 (03/12/2026, người dùng: "nha khoa đâu?") — Nha khoa cùng kho, nhóm theo bộ quy tắc WTQ (Tender-Result ▸ product_groups.csv)
  'NK-TRAM-TAY': 'Trâm nội nha cầm tay', 'NK-TRAM-MAY': 'Trâm máy nội nha', 'NK-TRAM-BIT': 'Dụng cụ trám bít ống tủy', 'NK-MUI-KHOAN': 'Mũi khoan nha khoa',
  'NK-CHI': 'Chỉ khâu nha khoa', 'NK-COMPOSITE': 'Composite (MMG)', 'NK-KEO-DAN': 'Keo dán nha khoa (MMG)', 'NK-TAY-TRANG': 'Tẩy trắng răng (MMG)' };
const UNIT = { 'MK-DAO': 'cái', 'MK-CHI': 'sợi', 'NG-MANIPLER': 'cái', 'MK-KEP': 'cái', 'MK-MOC-BE': 'cái', 'NK-CHI': 'sợi', 'NK-COMPOSITE': 'tuýp', 'NK-KEO-DAN': 'lọ', 'NK-TAY-TRANG': 'bộ' };
const UNITOF = g => UNIT[g] || 'cái';
const isNK = g => /^NK-/.test(g);
const SPEC = g => isNK(g) ? 'Nha khoa' : /^NG-/.test(g) ? 'Ngoại khoa' : 'Nhãn khoa';
const SPEC_RE = /Nhãn|Ngoại|Nha/;
const grpOfCode = (code, name) => { const c = String(code || '').toUpperCase();
  if (/^M(SL|ST|SS|SP|VR|PK|CU|CD|CS|CB|RS|GL|LR|DP)\d/.test(c)) return 'MK-DAO';
  if (/^MTH/.test(c)) return 'MK-MOC-BE'; if (/^(AZ|DS)\d|^SR-1/.test(c)) return 'NG-MANIPLER'; if (/^\d{4}/.test(c)) return 'MK-CHI';
  const n = fold(name); if (/chi|suture|nylon|polypro|pga|silk|polyester/.test(n)) return 'MK-CHI'; if (/ghim|stapler|dinh da/.test(n)) return 'NG-MANIPLER';
  if (/forcep|kim vi phau|kep vi phau/.test(n)) return 'MK-KEP'; if (/hook|mo vung be/.test(n)) return 'MK-MOC-BE'; return 'MK-DAO'; };
const grpOfTag = s => { const m = /\b(MK-DAO|MK-CHI|NG-MANIPLER|MK-KEP|MK-MOC-BE|NK-TRAM-TAY|NK-TRAM-MAY|NK-TRAM-BIT|NK-MUI-KHOAN|NK-CHI|NK-COMPOSITE|NK-KEO-DAN|NK-TAY-TRANG)\b/.exec(String(s || '')); return m ? m[1] : ''; };
const grpOfName = s => { const t = fold(s); return /dao/.test(t) ? 'MK-DAO' : /chi khau/.test(t) && !/nha khoa/.test(t) ? 'MK-CHI' : /dinh da|ghim|manipler/.test(t) ? 'NG-MANIPLER' : /kep vi phau|kim vi phau|forcep/.test(t) ? 'MK-KEP' : /mo vung be|hook/.test(t) ? 'MK-MOC-BE' : ''; };
const PACK = { 'MK-DAO': 6, 'MK-CHI': 12, 'NG-MANIPLER': 6 };
const pcs = (qty, unit, g, text, price) => {
  if (g === 'NK-COMPOSITE' && /^(mg|g|gr|gam|gram|kg)$/.test(fold(unit).trim())) {   // 13/12/2026: composite ghi theo mg / gam ⇒ tuýp (gam / tuýp ghi trong tên, không có ⇒ 4 g đặc · 2 g lỏng)
    const u = fold(unit).trim(), t = fold(text || ''), m = /(\d+(?:[.,]\d+)?)\s*(g|gr|gam|gram)\b/.exec(t), gv = m ? parseFloat(m[1].replace(',', '.')) : 0;
    const per = gv >= 1 && gv <= 20 ? gv : /long|flow/.test(t) ? 2 : 4, grams = u === 'mg' ? qty / 1000 : u === 'kg' ? qty * 1000 : qty;
    return [Math.max(1, Math.round(grams / per)), (u === 'mg' ? 'mg' : 'gam') + ' ⇒ tuýp ' + per + ' g'];
  }
  /* 27/12/2026: composite dạng NHỘNG (viên 0,25 g, 30 đến 110 nghìn đồng) trước đây đếm mỗi viên = 1 tuýp ⇒ nhu cầu gấp 8 đến 16 lần (Đa khoa Ninh Thuận, Việt Nam - Cu Ba, Giao thông vận tải Bắc Giang) */
  if (g === 'NK-COMPOSITE' && /^(nhong|vien|con|capsule|compule)$/.test(fold(unit).trim()) && !(price > 150000)) { const per = /long|flow/.test(fold(text || '')) ? 2 : 4; return [Math.max(1, Math.round(qty * .25 / per)), 'nhộng 0,25 g ⇒ tuýp ' + per + ' g']; }
  if (g === 'NK-KEO-DAN' && fold(unit).trim() === 'ml') return [Math.max(1, Math.round(qty / 5)), 'ml ⇒ lọ 5 ml'];
  if (isNK(g)) {   // đơn vị ghi nhiều cách trong 1 ô ("cái/ chiếc/cây", "tube/ ống") ⇒ 1 đơn vị
    const L = fold(unit).split(/[^a-z]+/).filter(Boolean); if (L.length && !/\d/.test(unit) && (L.every(x => /^(cai|chiec|cay|mui|soi|tep)$/.test(x)) || (/COMPOSITE|TAY-TRANG/.test(g) && L.every(x => /^(tube|tuyp|ong|syringe|xylanh)$/.test(x))))) return [qty, ''];
  }
  if (isNK(g)) {   // nha khoa: quy đổi vỉ / hộp ⇒ cái theo hồ sơ hoặc catalogue (cùng hàm máy chủ wtpPcs_); không quy đổi được ⇒ giữ SL gốc, ghi rõ
    const l2 = G.wtpL2_(g, text || ''), r = l2 ? G.wtpPcs_(qty, unit, text || '', l2, price) : { pcs: 0 };
    return r.pcs ? [r.pcs, r.how === 'cái' ? '' : r.how] : [qty, qty ? 'chưa quy đổi (' + String(unit || '').toLowerCase() + ')' : ''];
  }
  /* 22/12/2026: hồ sơ ghi đơn vị "hộp" nhưng đơn giá là giá 1 sợi / 1 cái (vd. 150 "hộp" × 185.000 đ) ⇒ không nhân quy cách */
  if (/hop|box|vi\b/.test(fold(unit)) && PACK[g] && price > 0 && price < (g === 'MK-CHI' ? 300000 : 250000)) return [qty, ''];
  return /hop|box|vi\b/.test(fold(unit)) && PACK[g] ? [qty * PACK[g], 'hộp × ' + PACK[g]] : [qty, '']; };
/* lọc chặt dao / chỉ khâu nhãn khoa (cùng hàm máy chủ) — dòng bị loại ghi vào tab "Dòng loại khỏi kho" */
const DROPS = [], DROPN = {}, DROPSEEN = new Set();
/* 22/12/2026: ô đơn giá ghi nhầm THÀNH TIỀN (vd. "33.075.000 đ × 300 tép" = 110.250 đ / tép) ⇒ đơn giá = số đó ÷ số lượng, chỉ khi kết quả nằm trong khoảng giá thật của nhóm */
const PLO = { 'MK-DAO': 60000, 'MK-CHI': 60000, 'NG-MANIPLER': 90000, 'NK-MUI-KHOAN': 15000, 'NK-TRAM-TAY': 8000, 'NK-TRAM-BIT': 12000, 'NK-COMPOSITE': 100000, 'NK-KEO-DAN': 300000 };
const fixP = (g, p, q0) => { const hi = g === 'MK-DAO' ? 300000 : (G.WTQS_PCMAX || {})[g] || 0, u = p / q0; return hi && q0 >= 10 && p > hi * 3 && u >= PLO[g] && u <= hi * .6 && Math.abs(u - Math.round(u)) < 1e-6 ? u : p; };
function keep(g, name, buyer, cfg, price, qty, src, b, date, q0) {
  /* 05/12/2026: đơn giá / cái (= đơn giá × SL gốc ÷ SL quy đổi) ⇒ dao ngoài 40.000 – 300.000 đ / cái không phải dao nhãn khoa */
  const pc = price && qty ? price * (q0 || qty) / qty : 0;
  const why = G.wtqStrict_(g, name, { buyer, cfg, price, pc });
  if (!why) return true;
  const dk = [g, b, name, qty, price].join('|'); if (DROPSEEN.has(dk)) return false; DROPSEEN.add(dk);   // cùng dòng ở lịch sử + bot tải ⇒ ghi 1 lần
  const k = g + '|' + why; DROPN[k] = DROPN[k] || { n: 0, q: 0 }; DROPN[k].n++; DROPN[k].q += qty || 0;
  DROPS.push([SPEC(g), GRP[g], why, String(name || '').slice(0, 200), String(buyer || '').slice(0, 150), qty || '', price || '', b || '', date || '', src]);
  return false;
}
/* tên gói vật tư (KHLCNT / TBMT chưa có danh mục) — cùng bộ lọc tải tự động WTB.VT (tools/msc/knife-extra.json) */
const RX = k => new RegExp(VT[k], 'iu');
const VTX = { inc: RX('nameInc'), exc: RX('nameExc'), strong: RX('nameStrong'), hard: RX('nameHard'), all: RX('nameAll') };
function isVt(name) {
  const n = String(name || '').toLowerCase().replace(/^(mã tbmt\s*:?\s*\S+\s*-\s*|gói thầu số\s*\S+\s*:?\s*)/i, '');
  if (!n || VTX.all.test(n)) return false;
  return n.split(/\s+và\s+|\s+&\s+|\s+[-–]\s+|[,;+()/]/).some(p => p.trim() && !VTX.hard.test(p) && (VTX.strong.test(p) || (VTX.inc.test(p) && !VTX.exc.test(p))));
}

/* giá MANI → NPP (VND / cái) */
const PRICE = {}; (G.FA_PRICE_ROWS || []).forEach(r => { PRICE[String(r[0]).toUpperCase()] = { kind: r[1], per: +r[4] }; });
const chiPrices = Object.values(PRICE).filter(x => x.kind === 'chi').map(x => x.per).sort((a, b) => a - b);
const CHI_MED = chiPrices.length ? chiPrices[Math.floor(chiPrices.length / 2)] : 0;
let WTPT = { rows: {} };   // bảng giá TB MMH → NPP theo nhóm Mani cấp 2 (USD / cái) — botBook op=price
function priceOf(g, code, name) {
  if (isNK(g)) { const l2 = G.wtpL2_(g, [name, code].join(' ')), u = l2 ? G.wtpPrice_(WTPT, l2) : null; return u ? [u.usd * RATE, 'giá TB MMH → NPP nhóm ' + l2] : [0, 'chưa có giá']; }
  const c = String(code || '').toUpperCase().replace(/\s+/g, '');
  for (const k of [c, c.replace(/[A-Z]+$/, '')]) if (k && PRICE[k]) return [PRICE[k].per, 'theo mã ' + k];
  const pre = Object.keys(PRICE).find(k => c && k.startsWith(c.slice(0, 6)) && c.length >= 5); if (pre) return [PRICE[pre].per, 'mã gần nhất ' + pre];
  /* 22/12/2026: "Dao mổ 15 độ" không ghi mã ⇒ giá dao MST15 (trước lấy nhầm giá dao phaco MSL28, cao hơn 44%) */
  if (g === 'MK-DAO') { const n0 = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd'), t = /\b(15|22[.,]5|30|45) ?(do\b|°)/.test(n0) && !/\b[1-3][.,]\d+ ?(mm|-)/.test(n0) ? 'MST' : G.fcType_(code, name); const rep = G.FC.REP[t]; if (rep && PRICE[rep]) return [PRICE[rep].per, 'mã đại diện ' + rep]; return [PRICE.MSL28 ? PRICE.MSL28.per : 0, 'mã đại diện MSL28']; }
  if (g === 'MK-CHI') return [CHI_MED, 'giá trung vị chỉ khâu'];
  if (g === 'NG-MANIPLER') return [PRICE.AZ35WS ? PRICE.AZ35WS.per : 0, 'mã đại diện AZ35WS'];
  if (g === 'MK-KEP') return [PRICE.MRD25 ? PRICE.MRD25.per : 0, 'mã đại diện MRD25 (kìm 25G)'];   // 02/12/2026: giá ICARE
  if (g === 'MK-MOC-BE') return [PRICE['MTH-S'] ? PRICE['MTH-S'].per : 0, 'mã MTH-S'];
  return [0, 'chưa có giá'];
}

/* PIC theo địa bàn: Nhãn / Ngoại khoa = MMH_Terr.gs (Viet Ha · Thang chia từ 04/01/2027, Khang thêm ghim da Đà Nẵng cũ), Nha khoa theo miền */
const N_PROV = ['Hà Nội', 'Bắc Ninh', 'Quảng Ninh', 'Hải Phòng', 'Hưng Yên', 'Ninh Bình', 'Cao Bằng', 'Tuyên Quang', 'Lào Cai', 'Thái Nguyên', 'Lạng Sơn', 'Phú Thọ', 'Điện Biên', 'Lai Châu', 'Sơn La', 'Thanh Hóa', 'Nghệ An', 'Hà Tĩnh', 'Quảng Trị', 'Huế'];
const REGION = p => !p ? '' : N_PROV.slice(0, 15).includes(p) ? 'Miền Bắc' : ['Thanh Hóa', 'Nghệ An', 'Hà Tĩnh', 'Quảng Trị', 'Huế', 'Đà Nẵng', 'Quảng Ngãi', 'Gia Lai', 'Đắk Lắk', 'Khánh Hòa', 'Lâm Đồng'].includes(p) ? 'Miền Trung' : 'Miền Nam';
const DENT_X = { 'Thanh Hóa': 'Viet', 'Nghệ An': 'Viet' };   // nha khoa: tỉnh không theo miền (GIỐNG WTR.DENT_X ở MMH_WatchRoute.gs)
const picOf = (p, txt, g, nm) => { if (!p) return ''; if (isNK(g)) { if (DENT_X[p]) return DENT_X[p]; const r = REGION(p); return r === 'Miền Bắc' ? 'Viet' : r === 'Miền Trung' ? 'Vinh' : 'Phuong'; } return G.terrWho_({ prov: p, name: nm || txt, addr: txt, kinds: g === 'NG-MANIPLER' ? ['ghim'] : [] }).pic; };

/* ══════════ 1. ĐỌC NGUỒN ══════════ */
if (!KEY) { console.log('Thiếu WT_BOT_KEY'); process.exit(1); }
const RAW = 'https://raw.githubusercontent.com/ManiMedicalHanoi/Tender-Result/main/processed/KQTT/';
const hist = [];
for (const f of ['KQTT_Nhan_khoa.csv', 'KQTT_Ngoai_khoa_Manipler.csv', 'KQTT_Nha_khoa.csv']) { const t = await (await fetch(RAW + encodeURI(f))).text(); hist.push(...csv(t)); }
log('KQTT lịch sử:', hist.length, 'dòng');
const hh = [];
for (const tab of ['SP liên quan · Ngoại khoa & Nhãn khoa', 'SP liên quan · Nha khoa']) {
  const hp = await pages(off => post({ action: 'botSheetRead', tab, cols: '[]', off, n: 8000, re: 'MK-|NG-MANIPLER|NK-' })), hd = hp[0].head || [];
  hh.push(...hp.flatMap(p => p.rows || []).map(r => Object.fromEntries(hd.map((h, i) => [h, r[i]]))).filter(r => grpOfTag(r['Cùng nhóm SP MMH (khớp quy tắc)'])));
}
// 03/12/2026: cấu trúc phần / lô từng gói (file tổng hàng hóa) — gói chào từng mặt hàng hay có phần bundle
const LOTS = {}; try { const lr = await post({ action: 'botMarket', op: 'lots' }); Object.assign(LOTS, lr.pk || {}); log('Cấu trúc phần / lô:', Object.keys(LOTS).length, 'gói', lr.error || ''); } catch (e) { log('đọc phần / lô lỗi', e.message); }
try { const pt = await post({ action: 'botBook', op: 'price' }); (pt.rows || []).forEach(r => { WTPT.rows[r[0]] = { seg: r[1], name: r[2], p: { fy67: +r[3] || 0, fy68b: +r[4] || 0, fy68f: +r[5] || 0 } }; }); log('Bảng giá TB nhóm:', Object.keys(WTPT.rows).length); } catch (e) { log('bảng giá lỗi', e.message); }
log('Kết quả bot tải (khớp quy tắc):', hh.length);
const pk = (await pages(off => post({ action: 'botMarket', op: 'pkgs', off, n: 4000 }))).flatMap(p => p.rows || []);
log('GÓI TÌM THẤY:', pk.length);
let plan = [];
try { const P = await pages(off => post({ action: 'botMarket', op: 'plan', since: addM(TODAY, -18), off, n: 6000 })); if (P[0].ok) plan = P.flatMap(p => p.rows || []); else log('plan lỗi', P[0].error); } catch (e) { log('plan lỗi', e.message); }
log('Gói Báo Đấu Thầu 18 tháng (KH · TBMT · KQ):', plan.length);
const hv = await get('tender-hungvi', { action: 'winMap', from: '202201' }), ic = await get('tender-icare', { action: 'winMap', from: '202201' });
const kq = await get('tender-hungvi', { action: 'kqttMap', from: '202201' });
const bkNpp = (await pages(off => post({ action: 'botMarket', op: 'bk', tab: 'npp', off, n: 5000 }))), bkOpen = (await pages(off => post({ action: 'botMarket', op: 'bk', tab: 'open', off, n: 5000 })));
const rowsOf = P => { const h = P[0].head || []; return P.flatMap(p => p.rows || []).map(r => Object.fromEntries(h.map((x, i) => [x, r[i]]))); };
const NPPBK = rowsOf(bkNpp), OPEN = rowsOf(bkOpen);
const fu = []; for (let off = 0; off < 3000; off += 80) { const r = await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'fu', days: '400', off: String(off), n: '80' }); if (!r.ok || !r.fu) break; fu.push(...r.fu.rows); if (off + 80 >= r.fu.total) break; }
const crm = (await get('crm-surgical', { action: 'customerIndex' })).rows || [];
log('NPP HV', hv.rows.length, 'IC', ic.rows.length, '· KQ dao', kq.rows.length, '· TTMANI ②', NPPBK.length, '④', OPEN.length, '· Theo dõi thầu', fu.length, '· CRM', crm.length);

/* ══════════ 2. MÃ BỆNH VIỆN (mã định danh chủ đầu tư) ══════════ */
const FAC = {};                       // id ⇒ { id, names:{tên: {src:Set, last}}, prov, txt }
const byTb = {}, byKey = {};          // số gói ⇒ id · khoá tên|tỉnh ⇒ Set(id)
/* 22/12/2026 (rà độ phủ địa bàn): 1 bệnh viện viết 2 kiểu tên (vd. "Hữu Nghị Việt Nam - Cu Ba" ⇄ "… Cu Ba Hà Nội", TTYT huyện X ⇄ TTYT khu vực X sau sáp nhập 2025) ⇒ 2 địa bàn, nhu cầu tính 2 lần.
   coreKey = tên bỏ chữ chung + cấp hành chính + tỉnh ở cuối; tên chỉ còn chữ chung (đa khoa tỉnh X, Mắt X) ⇒ giữ tỉnh + cấp (tỉnh ≠ khu vực ≠ thành phố). Chỉ dùng để gộp tên CHƯA có mã định danh vào đúng 1 bệnh viện có mã cùng tỉnh;
   2 bệnh viện đều có mã thì không bao giờ gộp. */
const byCore = {};
const OLDP = 'an giang|kien giang|ba ria vung tau|vung tau|bac giang|bac kan|bac lieu|bac ninh|ben tre|binh dinh|binh duong|binh phuoc|binh thuan|ca mau|can tho|cao bang|da nang|dak lak|dak nong|dien bien|dong nai|dong thap|gia lai|ha giang|ha nam|ha noi|ha tinh|hai duong|hai phong|hau giang|hoa binh|ho chi minh|hung yen|khanh hoa|kon tum|lai chau|lam dong|lang son|lao cai|long an|nam dinh|nghe an|ninh binh|ninh thuan|phu tho|phu yen|quang binh|quang nam|quang ngai|quang ninh|quang tri|soc trang|son la|tay ninh|thai binh|thai nguyen|thanh hoa|thua thien hue|hue|tien giang|tra vinh|tuyen quang|vinh long|vinh phuc|yen bai';
const GENW = new Set('da khoa mat rang ham y hoc duoc co truyen phuc hoi chuc nang san nhi phu lao phoi ung buou tam than noi tiet tim mach cong an quan dan trung va uong lieu chan thuong chinh hinh dong dai truong'.split(' '));
function coreKey(name, prov) {
  let t = ' ' + fold(name).replace(/\bbvdk(kv)?\b/g, (m, k) => 'benh vien da khoa' + (k ? ' khu vuc' : '')).replace(/\bbv\b/g, 'benh vien').replace(/\bttyt\b/g, 'trung tam y te').replace(/\btp\b/g, 'thanh pho').replace(/\bhcm\b/g, 'ho chi minh').replace(/\bdk\b/g, 'da khoa') + ' ';
  const kind = / trung tam y te /.test(t) ? 't' : / benh vien /.test(t) ? 'b' : ''; if (!kind) return '';
  t = t.replace(/ (benh vien|trung tam y te) /g, ' ').replace(/ (cong ty co phan|cong ty tnhh|truc thuoc so y te) /g, ' ');
  let pv = ''; const m = new RegExp(' (?:(tinh|thanh pho) )?(' + OLDP + ') $').exec(t), city = !!m && m[1] === 'thanh pho' && !/^(ha noi|ho chi minh|hai phong|da nang|can tho|hue)$/.test(m[2]); if (m) { pv = m[2]; t = t.slice(0, m.index) + ' '; }
  const lv = city ? 'tp' : / khu vuc /.test(t) ? 'kv' : '';
  const w = t.replace(/ (khu vuc|thanh pho|thi xa|huyen|tinh)(?= )/g, ' ').replace(/ quan (?!y |doi |dan |khu )/g, ' ').trim().split(/\s+/).filter(Boolean);
  const own = w.filter(x => !GENW.has(x)); if (!own.length) return pv ? [kind, w.join(' '), pv, lv].join('|') : '';   // tên chỉ có chữ chung, không ghi tỉnh ⇒ không đoán
  return kind + '|' + w.join(' ').replace(/\bda khoa\b/g, '').replace(/\s+/g, ' ').trim();
}
/* tỉnh (sau sáp nhập) của huyện / quận có trong tên khi hồ sơ không ghi địa điểm: thiếu tỉnh ⇒ không lên bản đồ, không có PIC */
const DIST34 = { 'minh hoa': 'Quảng Trị', 'dong ha': 'Quảng Trị', 'soc son': 'Hà Nội', 'trung gia': 'Hà Nội', 'gia lam': 'Hà Nội', 'ha dong': 'Hà Nội', 'ba ria': 'Hồ Chí Minh', 'thu dau mot': 'Hồ Chí Minh', 'dau tieng': 'Hồ Chí Minh', 'binh gia': 'Lạng Sơn', 'le chan': 'Hải Phòng', 'ngo quyen': 'Hải Phòng',
  'mong cai': 'Quảng Ninh', 'tien du': 'Bắc Ninh', 'hoa lu': 'Ninh Bình', 'y yen': 'Ninh Bình', 'thuong xuan': 'Thanh Hóa', 'thieu hoa': 'Thanh Hóa', 'cam khe': 'Phú Thọ', 'vinh hung': 'Tây Ninh', 'nga bay': 'Cần Thơ' };
const provGuess = name => { const t = ' ' + fold(name) + ' ', k = Object.keys(DIST34).find(x => t.includes(' ' + x + ' ')); return k ? DIST34[k] : ''; };
const MERGED = {};
const facAdd = (id, name, src, date, prov, txt) => {
  if (!id || !name) return; const f = FAC[id] = FAC[id] || { id, names: {}, prov: '', txt: '' };
  const n = f.names[name] = f.names[name] || { src: new Set(), last: '' }; n.src.add(src); n.c = (n.c || 0) + 1; if (date > n.last) n.last = date;
  if (prov && !f.prov) f.prov = prov; if (txt && f.txt.length < 300) f.txt += ' ' + txt;
  const k = nkey(name) + '|' + (prov || ''); (byKey[k] = byKey[k] || new Set()).add(id);
  if (!id.startsWith('tên:')) { const c = coreKey(name, prov); if (c) (byCore[c + '@' + (prov || f.prov || '')] = byCore[c + '@' + (prov || f.prov || '')] || new Set()).add(id); }
};
for (const r of hist) {
  const id = String(r['Mã định danh CĐT'] || '').trim().toLowerCase(); if (!id) continue;
  const p = prov34(r['Địa điểm']) || prov34(r['Tên CĐT']);
  facAdd(id, String(r['Tên CĐT']).trim(), 'KQTT lịch sử', iso(r['Ngày ban hành quyết định']) || iso(r['Ngày đăng tải KQLCNT']), p, r['Địa điểm']);
  const b = bare(r['Mã TBMT']); if (b) byTb[b] = id;
}
const VN_ID = /\b(vn\d{10}(?:-\d{3})?)\b/i;
for (const r of pk) { const m = VN_ID.exec(String(r[9] || '')); const b = bare(r[0]); if (m && b && !byTb[b]) byTb[b] = m[1].toLowerCase(); }
const nameOnly = {}; for (const k of Object.keys(byKey)) { const nk = k.split('|')[0]; (nameOnly[nk] = nameOnly[nk] || new Set()); byKey[k].forEach(i => nameOnly[nk].add(i)); }
function resolve(tb, name, prov, src, date, txt, look) {
  const b = bare(tb); let id = b && byTb[b], how = id ? 'TBMT' : ''; prov = prov || provGuess(name);
  if (!id) { const s = byKey[nkey(name) + '|' + (prov || '')]; if (s && s.size === 1) { id = [...s][0]; how = 'tên + tỉnh'; } }
  if (!id) { const s = nameOnly[nkey(name)]; if (s && s.size === 1 && !prov) { id = [...s][0]; how = 'tên'; } }
  if (!id) { const c = coreKey(name, prov), s0 = c && prov ? [...(byCore[c + '@' + prov] || [])] : [];   // cùng tên lõi + cùng tỉnh: 1 mã ⇒ gộp; nhiều mã ⇒ mã có đúng tên này nhiều lần nhất (≥ 3 lần mã kế)
    const n = i => Object.entries(FAC[i].names).filter(x => nkey(x[0]) === nkey(name)).reduce((a, x) => a + (x[1].c || 0), 0), L = s0.map(i => [i, n(i)]).sort((x, y) => y[1] - x[1]);
    if (L.length === 1 || (L.length > 1 && L[0][1] >= 3 * Math.max(1, L[1][1]))) { id = L[0][0]; how = 'tên lõi + tỉnh'; if (!look) MERGED[name + ' ⇒ ' + showName(FAC[id])] = 1; } }
  if (!id) { id = 'tên:' + nkey(name) + (prov ? '|' + fold(prov).replace(/\s+/g, '') : ''); how = 'chưa có mã'; }
  if (look) return [id, how];
  if (b && !byTb[b] && !id.startsWith('tên:')) byTb[b] = id;
  facAdd(id, String(name || '').trim(), src, date, prov, txt);
  return [id, how];
}

const provFix = () => { for (const p of Object.values(PK)) if (!p.prov) p.prov = (FAC[p.id] || {}).prov || ''; };
/* ══════════ 3. GÓI THẦU ══════════ */
const SRC = { H: 'Kết quả muasamcong (KQTT lịch sử)', BOT: 'Kết quả muasamcong (bot tải)', KQ: 'Data xử lý (KQTT dao nhập tay)', NPP: 'File thầu NPP (gói chưa có kết quả muasamcong)' };
const PKI = {}; pk.forEach(r => { const b = bare(r[0]); if (!b) return; const o = PKI[b] = PKI[b] || {}; const d = durOf(r[6]); if (d) o.dur = d; if (iso(r[5])) o.approve = iso(r[5]); o.close = o.close || r[7]; o.open = o.open || r[8]; if (r[1] === 'tbmt') o.tbDate = iso(r[4]); if (r[1] === 'kqdt') o.kqDate = iso(r[4]); o.inv = o.inv || r[2]; o.prov = o.prov || r[3]; o.status = r[10] || o.status; });
const PK = {};   // số gói ⇒ { b, id, name, prov, date, dur, durSrc, items:[], npp:{}, srcs }
const pkg = (b, o) => PK[b] = PK[b] || Object.assign({ b, items: [], npp: {}, srcs: new Set(), dur: 0, durSrc: '' }, o);
const setDur = (p, d, s) => { if (d > 0 && !p.dur) { p.dur = d; p.durSrc = s; } };
const hasG = (p, g) => p.items.some(i => i.g === g);
// a) KQTT lịch sử muasamcong
for (const r of hist) {
  const g = r['nhom_sp_mmh']; if (!GRP[g]) continue;
  const b = bare(r['Mã TBMT']) || ('H|' + r['khoa_dong']), name = String(r['Tên CĐT']).trim(), p0 = prov34(r['Địa điểm']) || prov34(name);
  const date = iso(r['Ngày ban hành quyết định']) || iso(r['Ngày đăng tải KQLCNT']); r['Đơn giá trúng thầu'] = fixP(g, num(r['Đơn giá trúng thầu']), num(r['Khối lượng']));
  const [q, conv] = pcs(num(r['Khối lượng']), r['Đơn vị tính'], g, [r['Tên thiết bị, vật tư y tế'], r['Ký mã hiệu'], r['Cấu hình, tính năng kỹ thuật cơ bản']].join(' '), num(r['Đơn giá trúng thầu']));
  if (!keep(g, r['Tên thiết bị, vật tư y tế'], name, r['Cấu hình, tính năng kỹ thuật cơ bản'], num(r['Đơn giá trúng thầu']), q, SRC.H, b, date, num(r['Khối lượng']))) continue;
  const [id, how] = resolve(b, name, p0, 'KQTT lịch sử', date, r['Địa điểm']);
  const p = pkg(b, { id, how, name, prov: p0, date, txt: r['Địa điểm'] }); p.srcs.add(SRC.H); p.srcMsc = true;
  const brand = r['Hãng sản xuất'] || r['Nhãn hiệu'];
  p.items.push({ src: SRC.H, g, name: r['Tên thiết bị, vật tư y tế'], code: r['Ký mã hiệu'] || r['Chủng loại (model)'], brand, mani: r['hang_mani'] === 'Có' || isMmg(g, brand) || (!brand && !!nppOf(r['Tên NT trúng thầu'])),
    winner: winNm(r['Tên NT trúng thầu']), winRaw: r['Tên NT trúng thầu'], unit: r['Đơn vị tính'], qty: q, q0: num(r['Khối lượng']), conv, price: num(r['Đơn giá trúng thầu']), method: r['Hình thức LCNT'], bidders: r['Số nhà thầu tham dự'] });
}
// b) Danh sách hàng hóa bot tải hằng ngày (gói chưa có trong lịch sử)
const histB = new Set(Object.keys(PK));
for (const r of hh) {
  const g = grpOfTag(r['Cùng nhóm SP MMH (khớp quy tắc)']), b = bare(r['Số TBMT']); if (!b || !GRP[g] || histB.has(b)) continue;
  const I = PKI[b] || {}, name = String(r['Chủ đầu tư']).trim(), p0 = prov34(r['Tỉnh thành']) || prov34(name), date = I.approve || I.kqDate || ''; r['Đơn giá trúng thầu'] = fixP(g, num(r['Đơn giá trúng thầu']), num(r['Khối lượng']));
  const [q, conv] = pcs(num(r['Khối lượng']), r['Đơn vị tính'], g, [r['Danh mục hàng hóa'], r['Ký mã hiệu'], r['Cấu hình, tính năng kỹ thuật cơ bản']].join(' '), num(r['Đơn giá trúng thầu']));
  if (!keep(g, r['Danh mục hàng hóa'], name, r['Cấu hình, tính năng kỹ thuật cơ bản'], num(r['Đơn giá trúng thầu']), q, SRC.BOT, b, date, num(r['Khối lượng']))) continue;
  const [id, how] = resolve(b, name, p0, 'Bot tải muasamcong', date, '');
  const p = pkg(b, { id, how, name, prov: p0, date, txt: '' }); p.srcs.add(SRC.BOT); p.srcMsc = true;
  const brand = r['Hãng sản xuất'] || r['Nhãn hiệu'];
  p.items.push({ src: SRC.BOT, lot: String(r['Mã phần/lô'] || '').trim(), g, name: r['Danh mục hàng hóa'], code: r['Ký mã hiệu'], brand, mani: !!String(r['Hãng MANI?'] || '').trim() || isMani(r['Hãng sản xuất'], r['Nhãn hiệu']) || isMmg(g, [r['Hãng sản xuất'], r['Nhãn hiệu']].join(' ')) || (!brand && !!nppOf(r['Nhà thầu trúng thầu'])),
    winner: winNm(r['Nhà thầu trúng thầu']), winRaw: r['Nhà thầu trúng thầu'], unit: r['Đơn vị tính'], qty: q, q0: num(r['Khối lượng']), conv, price: num(r['Đơn giá trúng thầu']), method: '', bidders: '' });
}
// c) KQTT dao "Data xử lý" (nhập tay) — chỉ gói muasamcong chưa có; gói đã có ⇒ chỉ lấy thời gian thực hiện
for (const r of kq.rows) {
  const c = Object.fromEntries(kq.cols.map((k, i) => [k, r[i]])), b = bare(c.tbmt) || ('K|' + c.row);
  if (PK[b] && PK[b].srcMsc) { setDur(PK[b], +c.dur || 0, 'Data xử lý'); continue; }
  const p0 = prov34(c.prov) || prov34(c.loc), date = iso(c.dec) || iso(c.pub);
  if (!keep('MK-DAO', c.pname, c.buyer, c.spec || '', num(c.price), qnum(c.qty), SRC.KQ, b, date)) continue;
  const [id, how] = resolve(b, c.buyer, p0, 'KQTT dao (Data xử lý)', date, c.loc);
  const p = pkg(b, { id, how, name: c.buyer, prov: p0, date, txt: c.loc }); p.srcs.add(SRC.KQ); p.srcKq = true;
  setDur(p, +c.dur || 0, 'Data xử lý');
  p.items.push({ src: SRC.KQ, g: 'MK-DAO', name: c.pname, code: c.pcode, brand: c.mfr || c.brand, mani: isMani(c.mfr, c.brand), winner: '', unit: c.unit, qty: qnum(c.qty), conv: '', price: num(c.price), method: c.method, bidders: c.bidders });
}
// d) file thầu NPP: NPP dự / kết quả / mã MANI chào / thời gian thực hiện. Số lượng CHỈ khi gói chưa có kết quả muasamcong cho nhóm đó.
const NPPF = [];
for (const [npp, src] of [['Hùng Vĩ', hv], ['I-Care', ic]]) for (const r of src.rows) {
  const res = String(r.result || '').trim(); if (!res || res === 'Cancel') continue;
  const b = bare(r.tbmt) || ('N|' + npp + '|' + r.row), g = grpOfCode(r.pcode, r.tender);
  const p0 = prov34(r.city) || prov34(r.address) || prov34(r.hospital), date = iso(r.approve) || iso(r.signed);
  const [id, how] = resolve(b, r.hospital, p0, 'File thầu ' + npp, date, r.address);
  const p = pkg(b, { id, how, name: r.hospital, prov: p0, date, txt: r.address }); p.srcs.add('File thầu ' + npp);
  if (!p.date && date) p.date = date;
  if (String(r.durRaw || '').trim()) setDur(p, durOf(r.durRaw) || +r.dur || 0, 'File thầu NPP');
  const e = p.npp[npp] = p.npp[npp] || { g: new Set(), file: '', bb: '', codes: new Set(), why: '' };
  e.g.add(g); e.file = res === 'Win' || e.file === 'Win' ? 'Win' : res === 'Pending' || e.file === 'Pending' ? 'Pending' : 'Fail';
  if (r.wonProduct || r.pcode) e.codes.add(String(r.wonProduct || r.pcode).trim());
  NPPF.push({ p, npp, g, res, r });
}
/* 22/12/2026: hồ sơ muasamcong không ghi ký mã hiệu, file thầu của chính nhà phân phối có (cùng gói, cùng số lượng, cùng đơn giá) ⇒ lấy mã đó để hiển thị + tính đúng giá */
{ let n = 0; const has = c => { const k = String(c || '').toUpperCase().replace(/\s+/g, ''); return !!(PRICE[k] || PRICE[k.replace(/[A-Z]+$/, '')]); };
  for (const { p, g, res, r } of NPPF) { if (res !== 'Win') continue; const c = String(r.wonProduct || r.pcode || '').split(/[\/,;\n(]/)[0].trim(), q = qnum(r.wonQty || r.qty), pr = num(r.wonPrice || r.price); if (!has(c) || !q) continue;
    const it = p.items.find(i => i.mani && i.g === g && !i.fromNpp && !i.nc && !has(i.code) && (i.qty === q || i.q0 === q) && (!pr || !i.price || Math.abs(pr - i.price) <= pr * .02)); if (it) { it.code = c; it.nc = 1; n++; } }
  log('Mã hàng bổ sung từ file thầu của nhà phân phối:', n, 'dòng'); }
const HAD = new Set(NPPF.filter(x => hasG(x.p, x.g)).map(x => x.p.b + '|' + x.g));   // gói × nhóm đã có kết quả muasamcong
for (const { p, npp, g, res, r } of NPPF) {
  /* 15/12/2026: dòng Win của file NPP không có số TBMT, không đơn giá mà số lượng ≥ 20.000 ⇒ gần như chắc ghi sai (ghép nhiều số) ⇒ không đưa vào kho, ghi tab "Dòng loại khỏi kho" */
  if (res === 'Win' && !HAD.has(p.b + '|' + g) && !bare(r.tbmt) && !num(r.wonPrice || r.price) && qnum(r.wonQty || r.qty) >= 20000) {
    const why = 'Số lượng file NPP bất thường (không số TBMT, không đơn giá)', k = g + '|' + why; DROPN[k] = DROPN[k] || { n: 0, q: 0 }; DROPN[k].n++; DROPN[k].q += qnum(r.wonQty || r.qty);
    DROPS.push([SPEC(g), GRP[g], why, String(r.wonProduct || r.pcode || '').slice(0, 200), String(r.hospital || '').slice(0, 150), String(r.wonQty || r.qty || ''), '', p.b || '', p.date || '', 'File thầu ' + npp]); continue; }
  if (res === 'Win' && !HAD.has(p.b + '|' + g)) p.items.push({ src: SRC.NPP, g, name: r.wonProduct || r.pcode, code: r.wonProduct || r.pcode, brand: 'MANI', mani: true, winner: npp, unit: r.unit, qty: qnum(r.wonQty || r.qty), conv: '', price: num(r.wonPrice || r.price), method: '', bidders: '', fromNpp: true });
  else if (res === 'Pending') { p.offer = p.offer || []; p.offer.push({ npp, g, code: r.pcode, qty: qnum(r.qty), price: num(r.price), unit: r.unit, src: 'file NPP' }); }
}
// thời gian thực hiện thật từ trang gói (bot) + ngày phê duyệt
for (const b of Object.keys(PK)) { const I = PKI[b]; if (!I) continue; setDur(PK[b], I.dur || 0, 'Trang gói muasamcong'); if (!PK[b].date && I.approve) PK[b].date = I.approve; }
// e) Thông tin thầu MANI ②: NPP của MMH có tên trong BIÊN BẢN MỞ THẦU / DANH SÁCH NHÀ THẦU (nguồn chính về tham dự) — gói chưa có trong kho ⇒ thêm (đang chờ kết quả)
for (const r of NPPBK) {
  const b = bare(r['Số TBMT']), npp = nppOf(r['NPP của MMH']); if (!b || !npp || !SPEC_RE.test(String(r['Chuyên khoa']))) continue;
  const g = grpOfTag(r['Nhóm sản phẩm MMH']) || grpOfName(r['Nhóm sản phẩm MMH']) || grpOfName(r['Mặt hàng nhóm SP MMH trong phần']); if (!GRP[g]) continue;
  const kqt = String(r['Kết quả'] || '');
  const res = /^win$|trúng/i.test(kqt) && !/không/i.test(kqt) ? 'Win' : /^fail$|trượt|không trúng|loại/i.test(kqt) ? 'Fail' : 'Pending';
  let p = PK[b];
  if (!p) { const p0 = prov34(r['Tỉnh thành']) || prov34(r['Chủ đầu tư']); const [id, how] = resolve(b, r['Chủ đầu tư'], p0, 'Biên bản / danh sách nhà thầu', iso(r['Ngày phê duyệt kết quả']), ''); p = pkg(b, { id, how, name: r['Chủ đầu tư'], prov: p0, date: iso(r['Ngày phê duyệt kết quả']) || (PKI[b] || {}).tbDate || '', txt: '' }); }
  p.srcs.add('Biên bản / danh sách nhà thầu');
  setDur(p, durOf(r['Thời gian thực hiện']), 'Biên bản / danh sách nhà thầu');
  const e = p.npp[npp] = p.npp[npp] || { g: new Set(), file: '', bb: '', codes: new Set(), why: '' };
  e.g.add(g); e.bb = e.bb === 'Win' || res === 'Win' ? 'Win' : e.bb === 'Pending' || res === 'Pending' ? 'Pending' : 'Fail';
  if (r['Lý do không đáp ứng']) e.why = String(r['Lý do không đáp ứng']).slice(0, 200);
  const est = num(r['Doanh số MMH nếu NPP trúng (USD, ước tính)']);
  if (res === 'Pending' && est && !(p.offer || []).some(o => o.npp === npp && o.g === g)) { p.offer = p.offer || []; p.offer.push({ npp, g, usd: est, src: 'Thông tin thầu MANI' }); }
}
for (const p of Object.values(PK)) {
  p.end = p.date && p.dur ? addM(p.date, p.dur) : '';
  for (const e of Object.values(p.npp)) e.res = e.bb || e.file;   // biên bản / danh sách nhà thầu trước, file NPP sau
}
log('Gói:', Object.keys(PK).length, '· có hiệu lực thật:', Object.values(PK).filter(p => p.dur).length, '· mã bệnh viện:', Object.keys(FAC).length);

/* đang mời thầu (Thông tin thầu MANI ④ — HSMT đã đọc, Claude xác nhận) */
const OPENBY = {};
for (const r of OPEN) {
  if (!SPEC_RE.test(String(r['Chuyên khoa']))) continue;
  const g = grpOfTag(r['Nhóm sản phẩm MMH']) || grpOfName(r['Nhóm sản phẩm MMH']); if (!GRP[g]) continue;
  const p0 = prov34(r['Tỉnh thành']);
  const [id] = resolve(r['Số TBMT'], r['Chủ đầu tư'], p0, 'Thông tin thầu MANI', iso(r['Ngày đăng TBMT']), '');
  (OPENBY[id + '|' + g] = OPENBY[id + '|' + g] || []).push({ b: bare(r['Số TBMT']), name: r['Tên gói thầu'], close: r['Đóng thầu'], left: r['Còn (ngày)'], npp: r['NPP của MMH đã dự'] });
}
/* gói Báo Đấu Thầu mới (KHLCNT · TBMT) theo bệnh viện — chỉ gói vật tư y tế (chưa biết danh mục: báo trước, không đoán sản phẩm) */
const PLANBY = {};
for (const r of plan) {   // [type, no, name, date, price, win, winner, form, prov, nPk, inv, open]
  const [type, no, name, date, price, , , form, prov, nPk, inv, open] = r;
  if (type !== 'khmt' && type !== 'tbmt') continue;
  if (!isVt(name)) continue;
  const [id] = resolve(no, inv, prov34(prov) || prov34(inv), '', date, '', true);
  (PLANBY[id] = PLANBY[id] || []).push({ type, no: bare(no) || String(no).toUpperCase(), name, date: iso(date), price: num(price), form, nPk, open });
}

// gói KHLCNT / TBMT "có thể có sản phẩm này" (chưa có danh mục — chỉ đọc tên gói): nói rõ dao / chỉ khâu / ghim, hoặc vật tư tiêu hao chuyên khoa mắt,
// hoặc gói vật tư của bệnh viện mắt. Bỏ gói thiết bị (máy, kính hiển vi, tay cầm, cassette), thủy tinh thể nhân tạo đơn thuần, xét nghiệm, thuốc, dao mổ điện / siêu âm…
const PLAN_EYE = /mắt|nhãn khoa|nhãn cầu|phaco|dịch kính|glôcôm|glocom|võng mạc|khúc xạ|giác mạc/iu;
const PLAN_NO = /xét nghiệm|thuốc|doanh cụ|nội thất|lắp đặt|sửa chữa|bảo trì|bảo dưỡng|hiệu chuẩn|kiểm định|dịch vụ/iu;
const PLAN_EQ = /kính hiển vi|máy|tay cầm|cassette|hệ thống|thủy tinh thể|thuỷ tinh thể|(?<![\p{L}])iol(?![\p{L}])|siêu âm|hàn mạch|plasma|điện|vít|(?<![\p{L}])neo(?![\p{L}])|nội khí quản|khâu nối|băng ghim|nội soi|laser|dịch nhầy|chất nhầy|chất nhuộm/iu;
const PLAN_CON = /vật tư|tiêu hao|dụng cụ|vtyt|vtth|phẫu thuật|(?<![\p{L}])dao(?![\p{L}])|chỉ khâu/iu;
const PLAN_G = { 'MK-DAO': /(?<![\p{L}])dao(?![\p{L}])(?! động)/iu, 'MK-CHI': /chỉ khâu|chỉ phẫu thuật|(?<![\p{L}])khâu(?![\p{L}])/iu, 'NG-MANIPLER': /ghim ((khâu|đóng|bấm|dập|đính) )*(da(?![\p{L}])|vết mổ)|đính da|(bấm|kẹp) ((ghim|khâu|đóng) )*da(?![\p{L}])(?! đầu)|stapler da|skin stapler/iu,
  'MK-KEP': /kẹp|kìm|panh|forcep/iu, 'MK-MOC-BE': /móc|trabecul/iu,
  'NK-TRAM-TAY': /trâm|file|nội nha/iu, 'NK-TRAM-MAY': /trâm máy|niti|nội nha/iu, 'NK-TRAM-BIT': /trám bít|gutta|côn giấy|nội nha/iu, 'NK-MUI-KHOAN': /mũi khoan|mũi mài|(?<![\p{L}])bur/iu,
  'NK-CHI': /chỉ khâu|chỉ phẫu thuật/iu, 'NK-COMPOSITE': /composite|trám răng|vật liệu trám/iu, 'NK-KEO-DAN': /keo dán|bond|xoi mòn|etching/iu, 'NK-TAY-TRANG': /tẩy trắng/iu };
const PLAN_DENT = /nha khoa|răng|(?<![\p{L}])rhm(?![\p{L}])|nội nha/iu;
function planRel(name, g, eyeFac) {
  const n = String(name || '').replace(/(bệnh viện|bv|trung tâm|viện)\s+(mắt|răng hàm mặt)/giu, '');
  if (isNK(g)) {   // nha khoa: tên gói nói rõ sản phẩm, hoặc vật tư nha khoa / RHM (eyeFac = bệnh viện răng hàm mặt)
    if (PLAN_NO.test(n)) return false;
    const own = PLAN_G[g].test(n), eq = PLAN_EQ.test(n) && !/vật tư|tiêu hao/iu.test(n);
    return (own && !eq) || (PLAN_DENT.test(n) && PLAN_CON.test(n) && !eq) || (eyeFac && PLAN_CON.test(n) && !eq && isVt(n));
  }
  if (PLAN_NO.test(n)) return false;
  const eq = PLAN_EQ.test(n), vt = /vật tư|tiêu hao|vtyt|vtth/iu.test(n);
  const own = !!(PLAN_G[g] && PLAN_G[g].test(n)), other = Object.keys(PLAN_G).some(k => k !== g && PLAN_G[k].test(n));
  if (own && !eq) return true;
  if (other && !own && !vt) return false;   // "Mua sắm dao phẫu thuật nhãn khoa" ⇒ chỉ báo nhóm dao
  if (PLAN_EYE.test(n) && PLAN_CON.test(n) && (!eq || vt)) return true;
  return eyeFac && PLAN_CON.test(n) && (!eq || vt) && isVt(n);
}

/* ══════════ 4. BỆNH VIỆN × NHÓM SẢN PHẨM ══════════ */
// nhóm khách hàng (thứ tự = thứ tự quy trình thầu); mã 1 chữ lưu ở cột ẩn "Mã nhóm" để so lượt trước
const ST = { A: 'Đang cung cấp (MANI trúng, HĐ còn hiệu lực)', M: 'Đang mời thầu – có sản phẩm này', B: 'NPP của MMH đang dự thầu – chờ kết quả',
  K: 'Có kế hoạch LCNT / TBMT mới – chưa rõ danh mục', C: 'Đã ra thầu – NPP của MMH trượt', D: 'Đã ra thầu – NPP của MMH không dự', E: 'Chưa ra thầu (hợp đồng gói gần nhất đã hết)' };
const ST_ORDER = 'AMBKCDE';
provFix(); log('Gộp tên viết khác vào bệnh viện có mã:', Object.keys(MERGED).length, Object.keys(MERGED).join(' ; ').slice(0, 1500));
const FG = {};
for (const p of Object.values(PK)) for (const g of new Set(p.items.map(i => i.g).concat(Object.values(p.npp).flatMap(e => [...e.g])))) {
  if (!GRP[g]) continue; const k = p.id + '|' + g; (FG[k] = FG[k] || { id: p.id, g, pk: [] }).pk.push(p);
}
for (const k of Object.keys(OPENBY)) if (!FG[k]) { const [id, g] = [k.slice(0, k.lastIndexOf('|')), k.slice(k.lastIndexOf('|') + 1)]; FG[k] = { id, g, pk: [] }; }
const FUBY = {};
for (const r of fu) {   // [lúc, người cập nhật, PIC địa bàn, cơ sở, tỉnh, lần, giai đoạn, sản phẩm · SL, ghi chú, mốc, bắt đầu]
  const p0 = prov34(r[4]); const [id] = resolve('', String(r[3]).replace(/…$/, ''), p0, 'Theo dõi thầu (Sales)', '', '', true);
  const gs = new Set(); const t = fold(r[7]); if (/chi|\b\d{4}\b/.test(t)) gs.add('MK-CHI'); if (/ghim|az|ds/.test(t)) gs.add('NG-MANIPLER'); if (/hook|mth/.test(t)) gs.add('MK-MOC-BE'); if (/forcep|kim vi/.test(t)) gs.add('MK-KEP'); if (/\bm[a-z]{2}\d|dao/.test(t) || !gs.size) gs.add('MK-DAO');
  for (const g of gs) { const k = id + '|' + g, o = FUBY[k]; if (!o || r[0] > o[0]) FUBY[k] = r; }
}
/* loại chủ đầu tư (hành động khác nhau) */
const ownerType = n => { const t = ' ' + fold(n) + ' ';
  if (/ so y te | trung tam mua sam /.test(t)) return 'Sở Y tế · mua tập trung';
  if (/ cong ty | co phan | tnhh /.test(t)) return 'Tư nhân';
  if (/ quan y | quan doi | bien phong | cong an | hau can | quan khu /.test(t)) return 'Quân đội · Công an';
  if (/ rang ham mat | nha khoa /.test(t)) return 'Bệnh viện răng hàm mặt · nha khoa';
  if (/ mat /.test(t)) return 'Bệnh viện / trung tâm mắt';
  if (/ trung tam y te | ttyt /.test(t)) return 'Trung tâm y tế';
  if (/ trung uong | dai hoc | truong /.test(t)) return 'Bệnh viện trung ương · trường';
  if (/ benh vien /.test(t)) return 'Bệnh viện đa khoa · chuyên khoa';
  return 'Khác'; };
/* MỨC ĐỘ ƯU TIÊN (người dùng 02/12/2026: thay "mức gấp" — dễ hiểu): việc của Sales nên làm trước */
const PR = { P1: '1 · Rất cao', P2: '2 · Cao', P3: '3 · Trung bình', P4: '4 · Thấp', BID: '5 · Chờ kết quả', UNK: '6 · Cần xác minh hiệu lực' };
const prioOf = (st, left) => st === 'M' || st === 'K' || st === 'E' ? PR.P1 : st === 'B' ? PR.BID : left === '' ? PR.UNK : left <= 3 ? PR.P1 : left <= 6 ? PR.P2 : left <= 12 ? PR.P3 : PR.P4;
/* hành động đề xuất theo nhóm khách hàng × mức độ ưu tiên × loại chủ đầu tư */
function actionOf(st, pr, type) {
  const tap = type === 'Sở Y tế · mua tập trung' ? ' Mua tập trung: làm việc với Sở Y tế / bệnh viện đầu mối và các bệnh viện dùng hàng.' : '';
  if (st === 'M') return 'Gấp: xác nhận NPP dự thầu, đối chiếu yêu cầu kỹ thuật với mã MANI, gửi báo giá cho NPP trước hạn đóng thầu.' + tap;
  if (st === 'B') return 'Theo dõi chấm thầu; sẵn sàng giải trình kỹ thuật / mẫu khi tổ chuyên gia yêu cầu.';
  if (st === 'K') return 'Bệnh viện đã lên kế hoạch mua: gặp khoa + phòng vật tư ngay, xin đưa mã MANI vào danh mục / cấu hình trước khi phát hành HSMT, báo NPP chuẩn bị dự thầu.' + tap;
  if (st === 'A') return (pr === PR.P1 || pr === PR.P2 ? 'Chuẩn bị gói kế: xác nhận khoa giữ cấu hình / mã MANI, nắm thời điểm lập kế hoạch thầu.' : 'Giữ khách: thăm khoa định kỳ, kiểm tra NPP giao đủ hàng, ghi nhận phản hồi sử dụng.') + tap;
  const pre = st === 'C' ? 'Trượt gói gần nhất: tìm lý do (giá / kỹ thuật / hồ sơ) từ biên bản. ' : st === 'D' ? 'NPP không dự gói gần nhất: hỏi NPP lý do (giá, cấu hình khoá hãng khác, không biết gói). ' : 'Hợp đồng đã hết, chưa thấy gói mới: kiểm tra gói mới / tên chủ đầu tư mới. ';
  const step = pr === PR.P1 ? 'Gặp khoa + phòng vật tư ngay: giới thiệu sản phẩm, xin đưa mã MANI vào danh mục / cấu hình, gửi báo giá.'
    : pr === PR.P2 ? 'Giới thiệu sản phẩm tới chuyên môn, gửi mẫu dùng thử, chuẩn bị báo giá.'
    : pr === PR.P3 ? 'Lên kế hoạch tiếp cận: xác định người quyết định (khoa, vật tư, dược), lịch gặp.'
    : pr === PR.P4 ? 'Theo dõi, thăm định kỳ.' : 'Xác minh thời gian thực hiện hợp đồng (hồ sơ gói / hỏi bệnh viện).';
  return pre + step + tap;
}
const DAY = 864e5, fuDate = s => { const m = /^(\d{2})-(\d{2})/.exec(String(s || '')); if (!m) return ''; const y = +TODAY.slice(0, 4); let d = y + '-' + m[1] + '-' + m[2]; if (d > TODAY) d = (y - 1) + '-' + m[1] + '-' + m[2]; return d; };
const qOf = (p, g, f) => p.items.filter(i => i.g === g && (!f || f(i))).reduce((s, i) => s + i.qty, 0);
const FROWS = []; let FOLLOW = null;
for (const f of Object.values(FG)) {
  const pks = [...new Set(f.pk)].sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
  const itemPk = pks.filter(p => hasG(p, f.g));
  const active = itemPk.filter(p => p.end && p.end >= TODAY);
  const actMani = active.filter(p => p.items.some(i => i.g === f.g && i.mani));
  const pend = pks.filter(p => !hasG(p, f.g) && Object.values(p.npp).some(e => e.res === 'Pending' && e.g.has(f.g)));
  const open = (OPENBY[f.id + '|' + f.g] || []).filter(o => !pks.some(p => p.b === o.b && hasG(p, f.g)));
  const last = itemPk[0];
  const lastDate = pks.reduce((m, p) => (p.date || '') > m ? p.date : m, '');
  const known = new Set(pks.map(p => p.b));
  // kế hoạch / TBMT mới SAU gói gần nhất, chỉ khi: tên gói nói rõ sản phẩm / chuyên khoa mắt, hoặc bệnh viện mắt + gói vật tư — gói "vật tư y tế" chung của bệnh viện đa khoa KHÔNG tính
  const oT = ownerType(showName(FAC[f.id]) || (pks[0] && pks[0].name) || ''), eyeFac = isNK(f.g) ? oT === 'Bệnh viện răng hàm mặt · nha khoa' : oT === 'Bệnh viện / trung tâm mắt';
  const sig = (PLANBY[f.id] || []).filter(x => x.date && x.date > (lastDate || '0') && !known.has(x.no) && !open.some(o => o.b === x.no) && planRel(x.name, f.g, eyeFac)).sort((a, b) => b.date < a.date ? -1 : 1);
  let st = 'E', why = '', prev = '';
  if (actMani.length) st = 'A';
  else if (open.length) st = 'M';
  else if (pend.length) st = 'B';
  else if (last) {
    const lastMani = last.items.some(i => i.g === f.g && i.mani), npps = Object.values(last.npp).filter(e => e.g.has(f.g));
    if (last.end && last.end < TODAY) { st = 'E'; why = 'hợp đồng gói gần nhất hết ' + vn(last.end); }
    else if (lastMani) { st = 'A'; why = last.end ? '' : 'MANI trúng gói gần nhất · chưa rõ hiệu lực'; }
    else { st = npps.length ? 'C' : 'D'; if (!last.end) why = 'chưa rõ hiệu lực gói gần nhất'; }
  } else if (Object.values(pks[0] ? pks[0].npp : {}).some(e => e.res === 'Fail')) st = 'C';
  const leftNow = (active.length ? active.map(p => p.end).sort()[0] : (last && last.end) || '');
  if (sig.length && ('E'.includes(st) || ('CD'.includes(st) && (!leftNow || monthsLeft(leftNow) <= 12)))) { prev = ST[st]; st = 'K'; }
  const holder = last ? [...new Set(last.items.filter(i => i.g === f.g).map(i => (i.mani ? 'MANI' : (i.brand || '?'))))].join(', ') : '';
  const winner = last ? [...new Set(last.items.filter(i => i.g === f.g).map(i => i.winner).filter(Boolean))].join(', ') : '';
  const qAct = active.reduce((a, p) => a + qOf(p, f.g), 0), qMani = actMani.reduce((a, p) => a + qOf(p, f.g, i => i.mani), 0);
  const y1 = addM(TODAY, -11).slice(0, 10);
  const q12 = itemPk.filter(p => p.date && p.date >= y1).reduce((a, p) => a + qOf(p, f.g), 0);
  const qLast = last ? qOf(last, f.g) : 0;
  const endMin = active.length ? active.map(p => p.end).sort()[0] : (last && last.end) || '';
  const left = endMin ? monthsLeft(endMin) : '';
  const hist = { win: 0, lose: 0, bid: 0 }; pks.forEach(p => Object.values(p.npp).forEach(e => { if (!e.g.has(f.g)) return; hist.bid++; if (e.res === 'Win') hist.win++; else if (e.res === 'Fail') hist.lose++; }));
  /* nhu cầu / năm (SỐ LƯỢNG): HĐ đang chạy (SL ÷ thời gian thực hiện × 12) ⇒ gói gần nhất có thời gian thật ⇒ SL trúng 12 tháng qua ⇒ SL gói gần nhất */
  // quy về 1 năm CHỈ khi hợp đồng dài hơn 12 tháng (hợp đồng ngắn không nhân lên — tránh thổi phồng gói mua bổ sung 2–3 tháng)
  const yr = p => 12 / Math.max(12, p.dur);
  const perYear = active.length && active.every(p => p.dur) ? active.reduce((a, p) => a + qOf(p, f.g) * yr(p), 0) : '';
  let need = perYear, needSrc = perYear !== '' ? 'theo hợp đồng đang chạy' : '';
  if (need === '' && last && last.dur) { need = qLast * yr(last); needSrc = 'theo gói gần nhất'; }
  if (need === '' && q12) { need = q12; needSrc = 'SL trúng 12 tháng qua'; }
  if (need === '' && last) { need = qLast; needSrc = 'SL gói gần nhất (chưa rõ thời gian)'; }
  if (need === '') { need = 0; needSrc = 'chưa có kết quả muasamcong'; }
  const maniYear = actMani.length && actMani.every(p => p.dur) ? actMani.reduce((a, p) => a + qOf(p, f.g, i => i.mani) * yr(p), 0) : (st === 'A' && qAct ? need * (qMani / qAct) : 0);
  const otherYear = Math.max(0, (need || 0) - maniYear);
  /* 14/12/2026 (Tender Map: "nơi nào cần follow up, mang lại bao nhiêu tiền"): giá MMH → NPP / đơn vị của dòng hàng = TB giá các mặt hàng gói gần nhất (theo mã), không có ⇒ giá nhóm */
  const puL = last ? last.items.filter(i => i.g === f.g).map(i => priceOf(f.g, i.code, i.name)[0]).filter(x => x > 0) : [], pu = puL.length ? puL.reduce((a, b) => a + b, 0) / puL.length : priceOf(f.g, '', '')[0];
  const oppUsd = Math.round(otherYear * pu / RATE), needUsd = Math.round((need || 0) * pu / RATE);
  let revYear = 0; for (const p of actMani) if (p.dur) for (const it of p.items) if (it.g === f.g && it.mani) revYear += it.qty * yr(p) * priceOf(it.g, it.code, it.name)[0];
  const pr = prioOf(st, left);
  const reason = st === 'M' ? 'Đang mời thầu ' + open.map(o => o.b + (o.close ? ' (đóng ' + String(o.close).slice(0, 16) + ')' : '')).join(', ')
    : st === 'K' ? (sig[0].type === 'khmt' ? 'Kế hoạch LCNT ' : 'TBMT ') + sig[0].no + ' ngày ' + vn(sig[0].date) + ': ' + String(sig[0].name).slice(0, 120)
    : st === 'B' ? 'NPP đang dự ' + pend.map(p => p.b).join(', ')
    : st === 'E' ? 'Hợp đồng đã hết ' + vn(last && last.end)
    : left === '' ? 'Chưa rõ thời gian thực hiện hợp đồng gói gần nhất' : left <= 0 ? 'Hợp đồng hết ' + vn(endMin) : 'Hợp đồng còn ' + String(left).replace('.', ',') + ' tháng (đến ' + vn(endMin) + ')';
  const fuR = FUBY[f.id + '|' + f.g], fuD = fuR ? fuDate(fuR[0]) : '';
  const fuAge = fuD ? Math.round((Date.parse(TODAY) - Date.parse(fuD)) / DAY) : '';
  const F = FAC[f.id] || { names: {}, prov: '' }, nm = showName(F) || (pks[0] && pks[0].name) || '';
  const prov = F.prov || (last && last.prov) || (pks[0] && pks[0].prov) || '';
  const type = ownerType(nm);
  /* đối chiếu NPP (file NPP ⇄ biên bản / danh sách nhà thầu ⇄ kết quả muasamcong) của gói gần nhất có NPP */
  const nppPk = pks.find(p => Object.values(p.npp).some(e => e.g.has(f.g)));
  const chk = nppPk ? Object.entries(nppPk.npp).filter(([, e]) => e.g.has(f.g)).map(([n, e]) => n + ': ' + nppCheck(nppPk, f.g, n, e)).join(' · ') : '';
  FROWS.push({ id: f.id, name: nm, prov, region: REGION(prov), pic: picOf(prov, (F.txt || '') + ' ' + nm, f.g, nm), g: f.g, st, prev, why, type, pr, reason, need: Math.round(need || 0), needSrc,
    other: Math.round(otherYear), maniYear: Math.round(maniYear), revYear: Math.round(revYear / RATE), oppUsd, needUsd, act: actionOf(st, pr, type), fuAge,
    flag: (pr === PR.P1 || pr === PR.P2) && st !== 'B' && st !== 'M' && !(fuAge !== '' && fuAge <= 30) ? 'Chưa có cập nhật của Sales trong 30 ngày' : '',
    holder, winner, nPk: pks.length, last: last ? last.date : '', lastB: last ? last.b : '', qLast, qAct, qMani, q12, perYear, dur: last ? last.dur : '', end: endMin, left,
    bid: hist.bid, win: hist.win, lose: hist.lose, open: open.map(o => o.b + (o.close ? ' (đóng ' + o.close + ')' : '')).join('; '), pend: pend.map(p => p.b).join(', '),
    sig: sig.slice(0, 3).map(x => (x.type === 'khmt' ? 'KH ' : 'TBMT ') + x.no + ' · ' + vn(x.date) + ' · ' + String(x.name).slice(0, 90) + (x.price ? ' · ' + Math.round(x.price / 1e6).toLocaleString('vi-VN') + ' tr đ' : '')).join('\n'),
    sig0: sig[0] || null, chk, fu: fuR ? fuR[6] + ' · ' + String(fuR[0]).slice(0, 5).split('-').reverse().join('/') + ' · ' + fuR[1] : '' });
}
function nppCheck(p, g, npp, e) {
  const won = p.items.filter(i => i.g === g && !i.fromNpp), wn = [...new Set(won.map(i => i.winner).filter(Boolean))];
  const bbOk = (p.date || (PKI[p.b] || {}).tbDate || '') >= '2026-09-01';   // Thông tin thầu MANI ② có từ 01/09/2026
  if (e.file && e.bb) return e.file === e.bb ? 'Khớp (' + e.file + ')' : 'Lệch: file NPP ghi ' + e.file + ', biên bản / DS nhà thầu ' + e.bb;
  if (e.bb) return 'File NPP chưa ghi gói này (biên bản / DS nhà thầu: ' + e.bb + ')';
  if (e.file === 'Win' && won.length && !won.some(i => i.mani) && wn.length && !wn.some(w => nppOf(w) === npp)) return 'Lệch: file NPP ghi trúng, muasamcong: ' + wn.join(', ').slice(0, 120);
  if (e.file === 'Fail' && won.some(i => nppOf(i.winner) === npp)) return 'Lệch: file NPP ghi trượt, muasamcong ' + npp + ' trúng';
  if (!bbOk) return 'Theo file NPP (' + e.file + ') · trước 09/2026 chưa đối chiếu biên bản';
  return 'Theo file NPP (' + e.file + ') · chưa thấy trong biên bản / DS nhà thầu đã tải';
}
FROWS.sort((a, b) => (a.pr < b.pr ? -1 : a.pr > b.pr ? 1 : 0) || ST_ORDER.indexOf(a.st === 'K' ? 'K' : a.st) - ST_ORDER.indexOf(b.st) || b.need - a.need);
log('Bệnh viện × nhóm SP:', FROWS.length, Object.entries(FROWS.reduce((m, r) => (m[r.st] = (m[r.st] || 0) + 1, m), {})).map(x => x.join(' ')).join(' · '));

/* ══════════ 5. DOANH SỐ THEO THÁNG (USD, FY hiện tại → FY+1; chỉ gói có hiệu lực thật) ══════════ */
const M0 = mi((2025 + FY_NOW - 67) + '-09-01') - 12, M1 = M0 + 36 - 1, REV = {}, LATEST = {};
for (const f of Object.values(FG)) { const l = [...f.pk].filter(p => hasG(p, f.g)).sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1)[0]; if (l) LATEST[f.id + '|' + f.g] = l.b; }
const addRev = (k, g, m, v) => { if (m < M0 || m > M1 || !v) return; const x = REV[m] = REV[m] || {}; const y = x[g] = x[g] || { sure: 0, bid: 0, oppQ: 0 }; y[k] += v; };
for (const p of Object.values(PK)) {
  if (p.dur && p.date) {
    const a = mi(p.date), b = a + p.dur - 1;
    for (const it of p.items) {
      if (it.mani) { const [pr] = priceOf(it.g, it.code, it.name); if (pr) for (let m = a; m <= b; m++) addRev('sure', it.g, m, it.qty / p.dur * pr / RATE); }
      else if (LATEST[p.id + '|' + it.g] === p.b) for (let m = b + 1; m <= Math.min(M1, b + p.dur); m++) addRev('oppQ', it.g, m, it.qty / p.dur);   // HĐ hãng khác hết ⇒ cơ hội gói kế (SỐ LƯỢNG / tháng)
    }
  }
  for (const o of p.offer || []) {   // NPP đang dự: nếu trúng, bắt đầu tháng sau hôm nay
    if (hasG(p, o.g)) continue;
    const d = p.dur || 12, s = mi(TODAY) + 1;
    const usdTot = o.usd || (o.qty ? o.qty * priceOf(o.g, o.code, '')[0] / RATE : 0); if (!usdTot) continue;
    for (let m = s; m < s + d; m++) addRev('bid', o.g, m, usdTot / d);
  }
}

/* ══════════ 5b. HÃNG CHUẨN HOÁ + QUY VỀ 1 NĂM (v2.6, 03/12/2026 — người dùng: "cào lọc lấy thông tin các hãng"; "tính hiệu lực HĐ: 20k chiếc / 24 tháng ⇒ 1 năm 10k") ══════════
   · Hãng: ~600 cách viết (MANI > 20 kiểu, Maillefer / Dentsply, SMI A.G…) ⇒ 1 tên chuẩn theo BRANDS (khớp chữ không dấu).
     Ô hãng chỉ ghi nước / "không yêu cầu" / năm SX ⇒ coi như trống. Trống ⇒ suy theo TÊN HÀNG / KÝ MÃ HIỆU (tên thương mại: Z350 ⇒ 3M, ProTaper ⇒ Dentsply…),
     rồi theo NHÀ THẦU TRÚNG (nhà thầu đó ≥ 80 % SL đã biết hãng cùng loại SP là 1 hãng, ≥ 3 dòng) — ghi rõ nguồn ở cột "Nguồn tên hãng".
   · SL / năm = SL trúng × 12 ÷ max(12, thời gian thực hiện); chưa rõ thời gian ⇒ coi như 12 tháng (ghi ở "Cách quy năm"). Giá trị / năm, doanh số MMH / năm cùng cách. */
const BRANDS = [
  ['MANI', /\bmani\b|takanezawa|\bmmg\b|mani medical|\bgdf\b|gesellschaft fur dentale forschung/],   // GDF = tên cũ của MANI Medical Germany (14/12/2026)
  ['CPT (Chỉ phẫu thuật CPT)', /\bcpt\b|chi phau thuat cpt/], ['Surgistar', /surgistar/], ['Ivoclar Vivadent', /ivoclar|vivadent/], ['Prevest Denpro', /prevest/],
  ['Ethicon (J&J)', /ethicon|johnson ?(&|and)? ?johnson/], ['Vericom', /vericom/], ['Aurolab', /aurolab/], ['SMI', /\bsmi\b/], ['United Dental Changzhou', /united dental/],
  ['Dentsply Sirona (Maillefer)', /maill?e?r?fer|dentsply|sirona/], ['Oasis Medical', /oasis medical/], ['NTI-Kahla', /\bnti\b|kahla/], ['Rumex', /rumex/], ['Iscon Surgicals', /iscon/],
  ['Vigodent', /vigodent/], ['Kai', /\bkai\b/], ['Orion Sutures', /orion sutur/], ['Ningbo Sinyuan', /sinyuan/], ['Shenzhen Feihuan', /fei ?huan|shenzeng feihuan/],
  ['3M', /\b3m\b|solventum/], ['GC', /^gc\b|\bgc (dental|corporation|europe|asia)|g c dental/], ['Meta Biomed', /meta biomed/], ['FKG Dentaire', /\bfkg\b/], ['Feather', /feather/],
  ['Ultradent', /ultradent/], ['SDI', /^sdi\b|\bsdi (limited|ltd)/], ['Osteonic', /osteonic/], ['Kerr', /\bkerr\b/], ['Medtronic', /medtronic|xomed/], ['Coltene', /colt[eè]ne/],
  ['Integra', /integra|intetgra/], ['Covidien', /covidien/], ['Shandong Haidike', /haidike/], ['Heil Pharma', /\bheil\b/], ['Huaian Angel', /huaian angel/], ['Huaiyin Medical', /huaiyin/],
  ['Edenta', /edenta/], ['Shenzhen Superline', /superline/], ['SS White', /s ?s ?white/], ['Spident', /spident/], ['Micro-Tech', /micro ?tech\b/], ['Ophtechnics', /ophtechnics/],
  ['Devine Meditech', /devine/], ['USM Healthcare', /\busm\b/], ['Trillium Medivision', /trillium/], ['SM Eng', /\bsm eng/], ['Madhu Instruments', /madhu/], ['B. Braun', /b ?braun/],
  ['Hopf, Ringleb & Co', /hopf/], ['Schütz Dental', /sch[uü]e?tz/], ['Dentkist', /dentkist/], ['Meril', /meril/], ['Shah Eye Care', /shah eye/], ['Vedkang', /vedkang/],
  ['Jiangsu Ripe', /jiangsu ripe/], ['Jeil Medical', /jeil/], ['Bear Medic', /bear medic/], ['Kollsut', /kollsut/], ['Sunmedix', /sunmedix/], ['Dynek', /dynek/], ['Imicryl', /imicryl/],
  ['DFS-Diamon', /\bdfs\b|diamon\b/], ['Nakanishi (NSK)', /nakanishi|\bnsk\b/], ['Olympus', /olympus/], ['VDW', /\bvdw\b/], ['Adeor', /adeor/], ['Demetech', /demetech/],
  ['Brasseler (Komet)', /brasseler|komet/], ['Tokuyama', /tokuyama/], ['FCI', /^fci\b|\bfci s a s/], ['Microtrack Surgicals', /microtrack/], ['Alcon', /alcon/], ['Geuder', /geuder/],
  ['Bausch & Lomb', /bausch|b ?& ?l\b/], ['Beaver-Visitec (BVI)', /beaver|visitec|\bbvi\b/], ['Micro-Mega', /micro ?mega/], ['Vortex Surgical', /vortex/], ['Peters Surgical', /peters surgical/],
  ['Healthium', /healthium/], ['Sure Dent', /sure ?dent/], ['Unisur', /unisur/], ['Boston Scientific', /boston scientific/], ['Karl Storz', /storz/], ['Teknimed', /teknimed/],
  ['Mille Instruments', /mille instrument/], ['Romidan', /romidan/], ['YDM', /\bydm\b/], ['Bien-Air', /bien ?air/], ['Shanghai Bondent', /bondent/], ['Dogsan', /dogsan/],
  ['2nd Sight Medical', /2nd sight/], ['Biomaterials Korea', /biomaterials korea/], ['Surgi Edge', /surgi ?edge/], ['Lakong', /lakong/], ['Yilmaz', /yilmaz/], ['Dongguan Integrity', /dongguan integrity/],
];
// tên thương mại / dòng sản phẩm trong TÊN HÀNG hoặc KÝ MÃ HIỆU (chỉ tên chắc chắn của 1 hãng)
const BRAND_NAME = [
  ['MANI', /\bdia ?burs\b|\bjizai\b|\bmani\b|\bmsl ?\d|\bmst ?\d|\bmcu ?\d|\bmrs ?\d|\bmgl ?\d|\bmanipler\b/], ['3M', /\bz ?350\b|\bz ?250\b|filtek|single ?bond|scotchbond|\bespe\b/],
  ['Ivoclar Vivadent', /tetric|te econom|heliomolar|adhese/], ['Dentsply Sirona (Maillefer)', /protaper|\bwaveone\b|reciproc|spectrum tph|prime ?bond|ceram ?x|\bsdr\b/],
  ['Ethicon (J&J)', /vicryl|prolene|ethilon|mersilene|monocryl|\bpds\b/], ['Alcon', /clear ?cut|alcon/], ['Kerr', /herculite|optibond|premise/], ['GC', /\bg ?aenial|fuji ix|gc fuji/],
  ['Ultradent', /opalescence|ultradent/], ['Coltene', /hyflex|brilliant everglow|coltene/], ['FKG Dentaire', /race ?evo|\bxp ?endo/], ['Medtronic', /medtronic/],
];
const BAD_BRAND = /^(viet ?nam|nhat ban|nhat|han quoc|my|duc|bi|trung quoc|thuy si|an do|g7|eu|chau au)( .*)?$|khong yeu cau|tro ve sau|chi tiet tai|theo bang|tuong duong|^x+$|^\d+( \w+)?$/;
const brandStd = raw => { const b = fold(raw); if (!b || BAD_BRAND.test(b)) return ''; const m = BRANDS.find(x => x[1].test(b)); return m ? m[0] : String(raw).replace(/\s+/g, ' ').trim().slice(0, 60); };
const brandFromName = (...a) => { const t = fold(a.join(' ')); const m = BRAND_NAME.find(x => x[1].test(t)); return m ? m[0] : ''; };
const WIN_BRAND = {};   // nhà thầu (đã chuẩn hoá) | loại ⇒ { hãng: SL }
for (const p of Object.values(PK)) for (const it of p.items) {
  it.bStd = it.mani ? 'MANI' : brandStd(it.brand); it.bSrc = it.bStd ? 'hồ sơ' : '';
  if (it.bStd === 'MANI') it.mani = true;   // hãng chuẩn hoá là MANI (vd. GDF) ⇒ tính vào hàng MANI
  if (!it.bStd) { const b = brandFromName(it.name, it.code); if (b) { it.bStd = b; it.bSrc = 'tên hàng / ký mã hiệu'; } }
  const w = fold(it.winRaw || it.winner); if (it.bSrc === 'hồ sơ' && w) { const o = WIN_BRAND[w + '|' + it.g] = WIN_BRAND[w + '|' + it.g] || { n: 0 }; o[it.bStd] = (o[it.bStd] || 0) + (it.qty || 0); o.n++; }
}
for (const p of Object.values(PK)) for (const it of p.items) {
  if (it.bStd) continue;
  const o = WIN_BRAND[fold(it.winRaw || it.winner) + '|' + it.g];
  if (o && o.n >= 3) { const ks = Object.keys(o).filter(k => k !== 'n'), tot = ks.reduce((a, k) => a + o[k], 0), top = ks.sort((a, b) => o[b] - o[a])[0];
    if (top && tot && o[top] / tot >= 0.8) { it.bStd = top; it.bSrc = 'suy từ nhà thầu trúng'; continue; } }
  it.bStd = '(Không rõ hãng)'; it.bSrc = 'không có';
}
const yrF = p => 12 / Math.max(12, p.dur || 12);
const structOf = p => { const L = LOTS[p.b]; if (!L) return ''; const [nl, , mx] = L;
  return nl <= 1 ? (mx > 1 ? 'Cả gói 1 phần (bundle)' : 'Cả gói 1 phần · 1 mặt hàng') : mx > 1 ? 'Có phần gồm nhiều mặt hàng (bundle)' : 'Mỗi phần 1 mặt hàng'; };
const lotOf = (p, it) => { const L = LOTS[p.b]; if (!L) return ''; if (L[0] <= 1) return L[2] > 1 ? 'Bundle · ' + L[2] + ' mặt hàng / phần' : '1 mặt hàng / phần';
  if (!it.lot) return ''; const n = L[3][it.lot] || 1; return n > 1 ? 'Bundle · ' + n + ' mặt hàng / phần' : '1 mặt hàng / phần'; };
const slY = (p, it) => /^chưa/.test(String(it.conv || '')) ? '' : Math.round((it.qty || 0) * yrF(p));   // đơn vị chưa quy đổi (mg, mũi/cái…) ⇒ không cộng vào SL
const yrHow = p => !p.dur ? 'chưa rõ thời gian ⇒ coi như 12 tháng' : p.dur <= 12 ? 'HĐ ' + p.dur + ' tháng ⇒ tính 1 năm' : 'HĐ ' + p.dur + ' tháng ⇒ × 12 / ' + p.dur;
{ const c = {}; for (const p of Object.values(PK)) for (const it of p.items) c[it.bSrc] = (c[it.bSrc] || 0) + 1; log('Nguồn tên hãng:', JSON.stringify(c)); globalThis.BRAND_SRC = c; }

/* ══════════ 6. BẢNG ══════════ */
const g2 = g => GRP[g] || g;
const T = {};
T.items = { head: ['Mã bệnh viện', 'Bệnh viện (tên mới nhất)', 'Tên trong nguồn', 'Tỉnh thành', 'Miền', 'PIC phụ trách', 'Chuyên khoa', 'Nhóm sản phẩm', 'Số TBMT', 'Ngày phê duyệt / quyết định', 'Thời gian thực hiện (tháng)', 'Nguồn thời gian', 'Hiệu lực đến', 'Còn (tháng)',
  'Danh mục hàng hóa', 'Ký mã hiệu', 'Hãng', 'Hàng MANI?', 'Nhà thầu trúng', 'NPP của MMH', 'Đơn vị tính', 'Số lượng (cái / sợi)', 'Quy đổi', 'Đơn giá trúng (VND)', 'Doanh số MMH (USD, chỉ hàng MANI)', 'Nguồn số lượng', 'Cách nhận mã bệnh viện', 'Nhà thầu trúng (tên trên hồ sơ)',
  'Đơn giá / cái · sợi (VND)', 'Hãng (chuẩn hoá)', 'Nguồn tên hãng', 'SL / năm (theo hiệu lực HĐ)', 'Giá trị / năm (USD)', 'Doanh số MMH / năm (USD)', 'Cách quy năm', 'Cấu trúc gói', 'Phần của mặt hàng'], rows: [] };   // v2.5 (03/12/2026): đơn giá quy về cái · sợi (= đơn giá × SL gốc ÷ SL quy đổi) ⇒ Dashboard phân khúc giá
for (const p of Object.values(PK)) for (const it of p.items) {
  const nm = showName(FAC[p.id]) || p.name;
  const pr = it.mani ? priceOf(it.g, it.code, it.name)[0] : 0;
  T.items.rows.push([p.id.startsWith('tên:') ? '' : p.id, nm, p.name, p.prov, REGION(p.prov), picOf(p.prov, (p.txt || '') + ' ' + p.name, it.g, nm), SPEC(it.g), g2(it.g), p.b.replace(/^[HKN]\|.*/, ''), p.date, p.dur || '', p.durSrc, p.end, p.end ? monthsLeft(p.end) : '',
    String(it.name || '').slice(0, 200), String(it.code || '').slice(0, 80), String(it.brand || '').slice(0, 80), it.mani ? 'MANI' : '', String(it.winner || '').slice(0, 120), nppOf(it.winner) || (it.fromNpp ? it.winner : ''), it.unit, it.qty, it.conv, it.price || '', pr ? usd(it.qty * pr) : '', it.src, p.how, String(it.winRaw || it.winner || '').slice(0, 160),
    it.price && it.qty ? Math.round(it.price * (it.q0 || it.qty) / it.qty) : '',
    it.bStd, it.bSrc, slY(p, it), it.price ? usd(it.price * (it.q0 || it.qty || 0) * yrF(p)) : '', pr ? usd(it.qty * pr * yrF(p)) : '', yrHow(p) + (/^chưa/.test(String(it.conv || '')) ? ' · đơn vị chưa quy đổi ⇒ không tính SL' : ''),
    structOf(p), lotOf(p, it)]);
}
T.items.rows.sort((a, b) => (b[9] || '') < (a[9] || '') ? -1 : 1);
const FAC_HEAD = ['Thứ tự', 'Mức độ ưu tiên', 'Lý do ưu tiên', 'Nhóm khách hàng', 'Bệnh viện', 'Tỉnh thành', 'PIC phụ trách', 'Chuyên khoa', 'Nhóm sản phẩm',
  'Nhu cầu ước tính / năm (cái · sợi)', 'Cách tính nhu cầu', 'Phần hãng khác đang giữ / năm (cơ hội tăng thêm)', 'Hiệu lực đến (sớm nhất)', 'Còn (tháng)', 'Hãng đang giữ (gói gần nhất)', 'Nhà thầu trúng (gói gần nhất)',
  'Hành động đề xuất', 'Sales đã cập nhật (bước · ngày · người)', 'Cần chú ý', 'Kế hoạch LCNT / TBMT mới (chưa rõ danh mục)', 'Doanh số MMH đang có (USD / năm)', 'Đối chiếu NPP (file NPP ⇄ biên bản ⇄ kết quả)',
  'Loại chủ đầu tư', 'Miền', 'Mã bệnh viện', 'Ghi chú nhóm', 'Ngày gói gần nhất', 'Số TBMT gần nhất', 'SL gói gần nhất', 'SL các gói đang hiệu lực (cộng dồn)', 'Trong đó MANI', 'SL trúng 12 tháng qua',
  'Thời gian thực hiện (tháng)', 'NPP MMH đã dự (lần)', 'Trúng', 'Trượt', 'Đang mời thầu', 'NPP đang dự (TBMT)', 'Số gói đã thấy', 'Cơ hội / năm theo giá MMH (USD)', 'Nhu cầu / năm theo giá MMH (USD)', 'Ghi chú (bạn điền)', 'Mã nhóm', 'Khoá dòng'];
T.fac = { head: FAC_HEAD, rows: [] };
let rank = 0;
for (const r of FROWS) T.fac.rows.push([++rank, r.pr, r.reason, ST[r.st], r.name, r.prov, r.pic, SPEC(r.g), g2(r.g), r.need || '', r.needSrc, r.other || '', r.end, r.left, r.holder, r.winner.slice(0, 160),
  r.act, r.fu || 'Chưa có', r.flag, r.sig, r.revYear || '', r.chk, r.type, r.region, r.id.startsWith('tên:') ? '' : r.id, [r.why, r.prev ? 'trước đó: ' + r.prev : ''].filter(Boolean).join(' · '),
  r.last, r.lastB.replace(/^[HKN]\|.*/, ''), r.qLast, r.qAct || '', r.qMani || '', r.q12 || '', r.dur || '', r.bid || '', r.win || '', r.lose || '', r.open, r.pend, r.nPk, r.oppUsd || '', r.needUsd || '', '', r.st, r.id + '|' + r.g]);
T.rev = { head: ['Tháng', 'FY', 'Chuyên khoa', 'Nhóm sản phẩm', 'Chắc chắn — hàng MANI đang cung cấp (USD)', 'Nếu trúng — NPP của MMH đang dự (USD)', 'Cơ hội — SL hãng khác hết hợp đồng (cái · sợi / tháng)'], rows: [] };
for (let m = M0; m <= M1; m++) for (const g of Object.keys(GRP)) { const v = (REV[m] || {})[g]; if (!v) continue; T.rev.rows.push([ms(m), 'FY' + fyOf(m), SPEC(g), g2(g), Math.round(v.sure), Math.round(v.bid), Math.round(v.oppQ)]); }
T.top = { head: ['Tỉnh thành', 'Miền', 'PIC phụ trách', 'Chuyên khoa', 'Nhóm sản phẩm', 'Số bệnh viện', 'SL trúng 12 tháng qua', 'Trong đó MANI (gói đang hiệu lực)', 'Đang cung cấp', 'Đang mời thầu / NPP đang dự',
  'Có kế hoạch / TBMT mới', 'Trượt / không dự', 'Chưa ra thầu', 'Ưu tiên rất cao + cao (bệnh viện)', 'Nhu cầu / năm ở bệnh viện ưu tiên rất cao + cao (cái · sợi)'], rows: [] };
const TP = {}; for (const r of FROWS) { const k = r.prov + '|' + r.g, x = TP[k] = TP[k] || { prov: r.prov, g: r.g, region: r.region, pic: r.pic, n: 0, q12: 0, qm: 0, A: 0, BM: 0, K: 0, CD: 0, E: 0, hi: 0, hiQ: 0 };
  x.n++; x.q12 += r.q12; x.qm += r.qMani; x[r.st === 'A' ? 'A' : r.st === 'B' || r.st === 'M' ? 'BM' : r.st === 'K' ? 'K' : r.st === 'E' ? 'E' : 'CD']++;
  if ((r.pr === PR.P1 || r.pr === PR.P2) && r.st !== 'A') { x.hi++; x.hiQ += r.other; } }
Object.values(TP).sort((a, b) => b.hiQ - a.hiQ || b.q12 - a.q12).forEach(x => T.top.rows.push([x.prov || '(chưa rõ tỉnh)', x.region, x.pic, SPEC(x.g), g2(x.g), x.n, x.q12, x.qm, x.A, x.BM, x.K, x.CD, x.E, x.hi, x.hiQ]));

/* TỔNG QUAN: chỉ số × nhóm sản phẩm (đọc dọc) */
const GS = Object.keys(GRP), y1 = addM(TODAY, -11).slice(0, 10);
const OVH = ['Chỉ số'].concat(GS.map(g => SPEC(g) + ' · ' + g2(g)), ['Cách tính']);
const ov = [], sec = t => ov.push([t].concat(GS.map(() => ''), [''])), line = (t, f, note) => ov.push([t].concat(GS.map(g => f(g, FROWS.filter(r => r.g === g)))).concat([note || '']));
const cnt = (F, f) => F.filter(f).length, sum = (F, k, f) => Math.round(F.filter(f || (() => true)).reduce((a, r) => a + (+r[k] || 0), 0));
const fyRev = (g, k, fy) => Math.round(T.rev.rows.filter(r => r[1] === 'FY' + fy && r[3] === g2(g)).reduce((a, r) => a + r[k + 1], 0));
const its12 = g => Object.values(PK).flatMap(p => p.date >= y1 ? p.items.filter(i => i.g === g && !i.fromNpp) : []);
sec('A. THỊ TRƯỜNG 12 THÁNG QUA (kết quả trúng thầu muasamcong, mọi hãng)');
line('Số bệnh viện có mua', (g, F) => cnt(F, r => r.q12 > 0), 'bệnh viện có kết quả trúng thầu nhóm SP này trong 12 tháng');
line('SL trúng thầu (cái · sợi)', g => Math.round(its12(g).reduce((a, i) => a + i.qty, 0)), 'cộng SL mặt hàng trúng; hộp quy ra cái theo quy cách MANI');
line('Trong đó hàng MANI', g => Math.round(its12(g).filter(i => i.mani).reduce((a, i) => a + i.qty, 0)));
line('Thị phần MANI', g => { const I = its12(g), q = I.reduce((a, i) => a + i.qty, 0), m = I.filter(i => i.mani).reduce((a, i) => a + i.qty, 0); return q ? (Math.round(m / q * 1000) / 10).toLocaleString('vi-VN') + '%' : ''; });
sec('B. MANI ĐANG CUNG CẤP');
line('Số bệnh viện đang cung cấp', (g, F) => cnt(F, r => r.st === 'A'));
line('SL MANI / năm (cái · sợi)', (g, F) => sum(F, 'maniYear', r => r.st === 'A'), 'hợp đồng đang chạy quy về 12 tháng');
line('Doanh số MMH FY' + FY_NOW + ' — chắc chắn (USD)', g => fyRev(g, 3, FY_NOW), 'SL hàng MANI × giá MANI → NPP theo mã, chia đều theo tháng hiệu lực; tỷ giá 26.000');
line('Doanh số MMH FY' + (FY_NOW + 1) + ' — chắc chắn (USD)', g => fyRev(g, 3, FY_NOW + 1), 'phần hợp đồng đang chạy rơi vào FY sau');
sec('C. ĐANG MỜI THẦU / NPP ĐANG DỰ');
line('Bệnh viện đang mời thầu có sản phẩm này', (g, F) => cnt(F, r => r.st === 'M'), 'HSMT đã đọc, Claude xác nhận dòng danh mục');
line('Bệnh viện NPP của MMH đang dự, chờ kết quả', (g, F) => cnt(F, r => r.st === 'B'), 'biên bản mở thầu / file NPP');
line('Doanh số nếu NPP trúng — FY' + FY_NOW + ' (USD)', g => fyRev(g, 4, FY_NOW), 'SL × giá MANI → NPP của mã NPP chào (100% nếu trúng)');
sec('D. CƠ HỘI (hãng khác đang giữ)');
line('Có kế hoạch LCNT / TBMT mới — chưa rõ danh mục', (g, F) => cnt(F, r => r.st === 'K'), 'gói vật tư y tế mới của bệnh viện có nhu cầu, sau hợp đồng gần nhất');
line('Đã ra thầu — NPP của MMH trượt', (g, F) => cnt(F, r => r.st === 'C'));
line('Đã ra thầu — NPP của MMH không dự', (g, F) => cnt(F, r => r.st === 'D'));
line('Chưa ra thầu (hợp đồng đã hết)', (g, F) => cnt(F, r => r.st === 'E'));
line('SL / năm hãng khác đang giữ — có thể tăng thêm (cái · sợi)', (g, F) => sum(F, 'other'), 'nhu cầu / năm trừ phần MANI; chưa quy tiền vì chưa biết mã MANI tương ứng');
line('Cơ hội FY' + FY_NOW + ': SL hãng khác hết hợp đồng (cái · sợi)', g => fyRev(g, 5, FY_NOW), 'SL / tháng của hợp đồng hãng khác gần nhất, các tháng sau khi hết hiệu lực');
sec('E. MỨC ĐỘ ƯU TIÊN (bệnh viện × sản phẩm)');
for (const p of [PR.P1, PR.P2, PR.P3, PR.P4, PR.BID, PR.UNK]) line(p, (g, F) => cnt(F, r => r.pr === p));
line('Ưu tiên rất cao / cao chưa có cập nhật Sales ≤ 30 ngày', (g, F) => cnt(F, r => !!r.flag), 'Theo dõi thầu của Sales');
sec('F. CHẤT LƯỢNG DỮ LIỆU');
line('Gói có thời gian thực hiện thật / tổng gói', g => { const P = Object.values(PK).filter(p => hasG(p, g)); return P.filter(p => p.dur).length + ' / ' + P.length; }, 'không có ⇒ không tính hiệu lực, không tính doanh số theo tháng');
line('Dòng bị loại (không phải SP nhãn khoa)', g => Object.entries(DROPN).filter(([k]) => k.startsWith(g + '|')).reduce((a, [, v]) => a + v.n, 0), 'tab "Dòng loại khỏi kho"');
line('SL bị loại (cái · sợi)', g => Math.round(Object.entries(DROPN).filter(([k]) => k.startsWith(g + '|')).reduce((a, [, v]) => a + v.q, 0)));
line('Bệnh viện có lệch giữa file NPP và biên bản / kết quả', (g, F) => cnt(F, r => /Lệch|chưa ghi/.test(r.chk)), 'tab "Đối chiếu NPP"');
T.ov = { head: OVH, rows: ov };

/* ĐỐI CHIẾU NPP */
T.npp = { head: ['Số TBMT', 'Bệnh viện', 'Tỉnh thành', 'Chuyên khoa', 'Nhóm sản phẩm', 'NPP', 'File thầu NPP ghi', 'Biên bản / DS nhà thầu ghi (Thông tin thầu MANI ②)', 'Nhà thầu trúng theo muasamcong', 'Hãng trúng', 'Mã MANI NPP ghi', 'Lý do không đáp ứng', 'Kết luận', 'Ngày'], rows: [] };
for (const p of Object.values(PK)) for (const [n, e] of Object.entries(p.npp)) for (const g of e.g) {
  if (!GRP[g]) continue; const its = p.items.filter(i => i.g === g && !i.fromNpp);
  T.npp.rows.push([p.b.replace(/^[HKN]\|.*/, ''), showName(FAC[p.id]) || p.name, p.prov, SPEC(g), g2(g), n, e.file || '—', e.bb || '—', [...new Set(its.map(i => i.winner).filter(Boolean))].join(', ').slice(0, 200),
    [...new Set(its.map(i => i.mani ? 'MANI' : i.brand).filter(Boolean))].join(', ').slice(0, 120), [...e.codes].join(', ').slice(0, 200), e.why, nppCheck(p, g, n, e), p.date || (PKI[p.b] || {}).tbDate || '']);
}
T.npp.rows.sort((a, b) => (/^Lệch/.test(b[12]) ? 1 : 0) - (/^Lệch/.test(a[12]) ? 1 : 0) || ((b[13] || '') < (a[13] || '') ? -1 : 1));
T.drop = { head: ['Chuyên khoa', 'Nhóm sản phẩm', 'Lý do loại', 'Tên hàng', 'Chủ đầu tư', 'Số lượng', 'Đơn giá (VND)', 'Số TBMT', 'Ngày', 'Nguồn'], rows: DROPS.sort((a, b) => (b[8] || '') < (a[8] || '') ? -1 : 1) };
T.ids = { head: ['Mã bệnh viện (muasamcong)', 'Tên mới nhất', 'Tỉnh thành', 'Số cách viết', 'Các cách viết · nguồn', 'Mã khách CRM Surgical', 'Tên trong CRM', 'PIC CRM'], rows: [] };
const crmBy = {}; for (const c of crm) { const p0 = prov34(c.province); const s = byKey[nkey(c.name) + '|' + p0] || nameOnly[nkey(c.name)]; if (s && s.size === 1) { const id = [...s][0]; (crmBy[id] = crmBy[id] || []).push(c); } }
for (const F of Object.values(FAC)) {
  const ns = Object.entries(F.names).sort((a, b) => (b[1].last || '') < (a[1].last || '') ? -1 : 1), c = crmBy[F.id] || [];
  T.ids.rows.push([F.id.startsWith('tên:') ? '(chưa có mã)' : F.id, showName(F), F.prov, ns.length, ns.map(([n, o]) => n + ' · ' + [...o.src].join(', ')).join('\n').slice(0, 2000), c.map(x => x.code).join(', '), c.map(x => x.name).join(' | '), [...new Set(c.map(x => x.pic))].join(', ')]);
}
T.ids.rows.sort((a, b) => b[3] - a[3]);
const srcCount = {}; for (const p of Object.values(PK)) for (const it of p.items) { const s = srcCount[it.src] = srcCount[it.src] || { n: 0, pk: new Set() }; s.n++; s.pk.add(p.b); }
T.info = { head: ['Mục', 'Nội dung'], rows: [
  ['Cập nhật', 'Dựng lại tự động 2 lần / ngày (03:17 và 12:47, GitHub ▸ Thị trường thầu — dựng kho). Lần này: ' + new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') + ' · ngày tính hiệu lực: ' + vn(TODAY)],
  ['Phạm vi', 'Cả nước, mọi hãng, 3 chuyên khoa. NHA KHOA: trâm nội nha cầm tay · trâm máy · dụng cụ trám bít ống tủy · mũi khoan · chỉ khâu nha khoa · composite · keo dán · tẩy trắng (nhóm theo bộ quy tắc sản phẩm MMH; vỉ / hộp quy ra cái theo hồ sơ hoặc catalogue MANI, không quy đổi được ⇒ giữ SL gốc, ghi ở cột "Quy đổi"). NHÃN KHOA + NGOẠI KHOA: dao NHÃN KHOA, chỉ khâu NHÃN KHOA, ghim da (kìm đính da), kìm vi phẫu, móc mở vùng bè. Lưỡi dao mổ thường (số 10–24, < 10.000 đ), dao điện, chỉ khâu thường (không có dấu hiệu mắt: cỡ ≥ 8-0, kim spatula, bệnh viện mắt mua, tên có "mắt / giác mạc / kết mạc…"), catgut, chỉ van tim KHÔNG tính — xem tab "Dòng loại khỏi kho".'],
  ['Số lượng lấy từ đâu', 'CHỈ từ kết quả trúng thầu muasamcong: ' + Object.entries(srcCount).map(([k, v]) => k + ' ' + v.n.toLocaleString('vi-VN') + ' dòng / ' + v.pk.size.toLocaleString('vi-VN') + ' gói').join(' · ') + '. File thầu NPP chỉ dùng số lượng khi gói chưa có kết quả muasamcong. Theo dõi thầu / Follow up by Account của Sales KHÔNG dùng cho số liệu.'],
  ['NPP dự / trúng', 'Biên bản mở thầu + danh sách nhà thầu đã tải (Thông tin thầu MANI ②, từ 09/2026) là nguồn chính; file thầu Hùng Vĩ / iCare bổ sung. Hai nguồn khác nhau ⇒ tab "Đối chiếu NPP" ghi "Lệch".'],
  ['Mã bệnh viện', 'Mã định danh chủ đầu tư trên muasamcong (vn + mã số thuế), không đổi khi đổi tên. Gói không nối được mã ⇒ để trống (nhận theo tên + tỉnh). Tab "Mã bệnh viện" liệt kê mọi cách viết của cùng 1 bệnh viện.'],
  ['Quy về 1 năm (v2.6)', 'Quy mô / thị phần ở Dashboard · Thị trường dùng SL / năm = SL trúng × 12 ÷ thời gian thực hiện HĐ (trúng 20.000 cái / HĐ 24 tháng ⇒ 10.000 cái / năm). HĐ ≤ 12 tháng hoặc chưa rõ thời gian ⇒ tính 1 năm. Giá trị / năm, doanh số MMH / năm cùng cách.'],
  ['Cấu trúc gói (v2.7)', 'Cột "Cấu trúc gói" tab Mặt hàng (từ file tổng Danh sách hàng hóa, mỗi dòng có Mã phần / lô): Mỗi phần 1 mặt hàng (chào từng mặt hàng) · Có phần gồm nhiều mặt hàng (bundle — phải chào đủ cả phần) · Cả gói 1 phần. KQTT lịch sử không có phần / lô ⇒ để trống (chưa rõ). Dòng đơn vị chưa quy đổi (mg, mũi/cái…) không cộng vào SL / năm.'],
  ['Hãng chuẩn hoá (v2.6)', 'Cột "Hãng (chuẩn hoá)" tab Mặt hàng: gom mọi cách viết về 1 tên (MANI, Dentsply Sirona (Maillefer), SMI…). Hồ sơ không ghi hãng / chỉ ghi nước ⇒ suy theo tên thương mại trong tên hàng, ký mã hiệu; rồi theo nhà thầu trúng (≥ 80 % hàng đã biết hãng của nhà thầu đó cùng loại SP là 1 hãng). Cột "Nguồn tên hãng" ghi rõ cách lấy.'],
  ['Hiệu lực', 'Chỉ theo số thật: thời gian thực hiện trên trang gói muasamcong, biên bản / danh sách nhà thầu, file thầu NPP, Data xử lý. Không có ⇒ để trống, không tính "còn bao nhiêu tháng" và không tính doanh số theo tháng.'],
  ['Nhóm khách hàng', Object.entries(ST).map(([k, v]) => v).join(' · ') + '. Bệnh viện còn hợp đồng mà ra thêm gói cùng sản phẩm ⇒ cộng SL, vẫn "Đang cung cấp".'],
  ['Mức độ ưu tiên', '1 Rất cao: đang mời thầu, có kế hoạch LCNT / TBMT mới, hợp đồng đã hết hoặc còn ≤ 3 tháng · 2 Cao: còn 3–6 tháng · 3 Trung bình: 6–12 tháng · 4 Thấp: > 12 tháng · 5 Chờ kết quả (NPP đang dự) · 6 Cần xác minh hiệu lực. Cùng mức ⇒ nhu cầu / năm lớn trước. Cột "Lý do ưu tiên" ghi rõ căn cứ.'],
  ['Nhu cầu / cơ hội', 'Tính bằng SỐ LƯỢNG (cái · sợi / năm): SL hợp đồng đang chạy quy về 12 tháng (hợp đồng ngắn hơn 12 tháng giữ nguyên SL, không nhân lên); không có thì gói gần nhất, SL trúng 12 tháng qua, SL gói gần nhất. "Phần hãng khác đang giữ" = nhu cầu trừ phần MANI. Không quy ra tiền vì chưa biết mặt hàng tương ứng mã MANI nào.'],
  ['Doanh số (USD)', 'Chỉ cho hàng MANI / MMG đang cung cấp (chắc chắn) và gói NPP của MMH đang dự (nếu trúng): Nhãn / Ngoại khoa = SL × giá MANI → NPP theo mã (bảng giá đại lý); Nha khoa = SL (cái) × giá bán trung bình MMH → NPP theo nhóm sản phẩm (file 5Y Sales Plan). Tỷ giá cố định 26.000 VND / USD.'],
  ['Báo trước', 'Bệnh viện có nhu cầu (đã từng mua nhóm SP) vừa có kế hoạch LCNT / TBMT vật tư y tế mới (mọi gói Báo Đấu Thầu, kể cả bot chưa tải) ⇒ nhóm "Có kế hoạch LCNT / TBMT mới", ưu tiên Rất cao, báo PIC qua email sáng (mmh.notify). Đổi nhóm khách hàng (vd. NPP trúng / trượt, mời thầu mới) cũng được báo.'],
  ['Hành động đề xuất', 'Theo nhóm khách hàng × mức độ ưu tiên × loại chủ đầu tư. Cột "Cần chú ý" = ưu tiên Rất cao / Cao mà Sales chưa cập nhật Theo dõi thầu trong 30 ngày.'],
  ['Không sửa tay', 'Các tab tự dựng lại. Cột "Ghi chú (bạn điền)" ở tab Bệnh viện × sản phẩm được giữ theo khoá dòng.']] };

/* ══════════ 7. BÁO TRƯỚC + ĐỔI NHÓM KHÁCH HÀNG ⇒ RH_Notify (email sáng mmh.notify) ══════════ */
let old = {}, oldSt = null;
if (MODE === 'run') {
  try { const P = await pages(off => post({ action: 'botMarket', op: 'read', tab: 'Bệnh viện × sản phẩm', off, n: 5000 })); const h = P[0].head || [], ik = h.indexOf('Khoá dòng'), ig = h.indexOf('Ghi chú (bạn điền)'), is = h.indexOf('Mã nhóm');
    if (ik >= 0) { if (is >= 0) oldSt = {}; P.flatMap(p => p.rows || []).forEach(r => { if (ig >= 0 && r[ig]) old[r[ik]] = r[ig]; if (is >= 0) oldSt[r[ik]] = r[is]; }); } } catch (e) { log('đọc tab cũ lỗi', e.message); }
}
const NOTE = [], since = addD(TODAY, -10), MOVE = { A: 'MANI trúng / đang cung cấp', M: 'có gói mời thầu', B: 'NPP của MMH đang dự thầu', C: 'NPP của MMH trượt', D: 'NPP của MMH không dự gói mới', E: 'hợp đồng đã hết' };
for (const r of FROWS) {
  const url = MAP + '?pv=' + encodeURIComponent(r.prov || '');
    if (isNK(r.g) && !process.env.MARKET_NOTE_NK) continue;   // Nha khoa: chưa báo trước / đổi nhóm qua email sáng (bật khi người dùng đồng ý: MARKET_NOTE_NK=1)
  const base = r.name + ' · ' + g2(r.g) + (r.need ? ' · nhu cầu ~' + r.need.toLocaleString('vi-VN') + ' ' + UNITOF(r.g) + ' / năm' : '');
  if (r.sig0 && r.sig0.date >= since)
    NOTE.push({ key: 'early|' + r.sig0.no + '|' + r.id + '|' + r.g, pic: r.pic, kind: 'early', title: '[Báo trước] ' + r.name + ' có ' + (r.sig0.type === 'khmt' ? 'kế hoạch LCNT' : 'TBMT') + ' mới — ' + g2(r.g),
      text: base + '\n' + (r.sig0.type === 'khmt' ? 'Kế hoạch LCNT ' : 'TBMT ') + r.sig0.no + ' ngày ' + vn(r.sig0.date) + ': ' + String(r.sig0.name).slice(0, 200) + (r.sig0.price ? ' · giá ' + Math.round(r.sig0.price / 1e6).toLocaleString('vi-VN') + ' tr đ' : '') +
        '\nHiện tại: ' + (r.prev || ST[r.st]) + (r.holder ? ' · hãng đang giữ: ' + r.holder : '') + '\nViệc nên làm: ' + r.act, url });
  const was = oldSt && oldSt[r.id + '|' + r.g];
  if (oldSt && was && was !== r.st && MOVE[r.st] && !(r.st === 'K') && !(r.st === 'M'))   // 04/12/2026: 'có gói mời thầu' chưa đọc HSMT ⇒ không báo (tin HSMT đã đọc đi đường riêng)
    NOTE.push({ key: 'stage|' + r.id + '|' + r.g + '|' + r.st + '|' + TODAY, pic: r.pic, kind: 'stage', title: r.name + ' · ' + g2(r.g) + ': ' + MOVE[r.st],
      text: base + '\nTrước: ' + (ST[was] || was) + ' ⇒ nay: ' + ST[r.st] + '\n' + r.reason + '\nViệc nên làm: ' + r.act, url });
}
log('Báo trước / đổi nhóm:', NOTE.length, oldSt ? '' : '(lượt đầu bố cục mới: chưa so đổi nhóm)');

/* ══════════ 8. TỰ THEO DÕI (03/12/2026, người dùng): bệnh viện có hợp đồng hết hạn trong 3 tháng tới (hoặc đã hết ≤ 6 tháng, chưa có kết quả gói mới)
   ⇒ tender-info botMarket op=autowatch (MMH_WatchAuto.gs): ưu tiên tải hồ sơ + tin thầu có sản phẩm MMH vào chuông / email sáng của PIC. ══════════ */
const AUTO = [], AW0 = addM(TODAY, -6), AW1 = addM(TODAY, 3);
for (const r of FROWS) {
  if (!r.end || r.end < AW0 || r.end > AW1 || !r.pic) continue;
  const F = FAC[r.id] || { names: {} }, ki = PKI[r.lastB] || {};
  const names = Object.keys(F.names).filter(n => [...F.names[n].src].some(x => !/Theo dõi thầu|File thầu|NPP/.test(x)));
  AUTO.push({ id: r.id.startsWith('tên:') ? '' : r.id, inv: ki.inv || names[0] || r.name, names: names.slice(0, 6), prov: r.prov, pic: r.pic, line: isNK(r.g) ? 'dent' : 'surg', grp: g2(r.g), end: r.end, st: ST[r.st].split(' (')[0].split(' – ')[0] });
}
log('Tự theo dõi (hợp đồng hết hạn ≤ 3 tháng):', AUTO.length, 'dòng ·', new Set(AUTO.map(x => x.inv)).size, 'chủ đầu tư');
if (MODE !== 'run') AUTO.slice(0, 40).forEach(x => log('  ·', x.pic, '|', x.inv, '|', x.prov, '|', x.grp, '|', x.end, '|', x.st));

/* ══════════ 9. DOANH SỐ 4 TẦNG + THỊ TRƯỜNG CÒN LẠI (05/12/2026, người dùng: email tổng hợp + Tender Map luôn có 1 thanh ngang:
   chắc chắn · đang dự thầu · kỳ vọng Sales · chưa cập nhật · thị trường còn lại; Sales tuần này cập nhật bao nhiêu kỳ vọng, sản phẩm gì, SL bao nhiêu)
   USD, tỷ giá cố định 26.000. Toàn bộ thanh = dung lượng thị trường 1 năm (nhu cầu / năm × giá MANI → NPP theo nhóm) ở mọi bệnh viện của địa bàn;
   phần còn lại = dung lượng − 4 tầng (không âm). Ngoại khoa & Nhãn khoa: 4 tầng theo Follow up by Account (CRM Surgical ▸ fuRevSum, cùng luật Tender Map);
   Nha khoa: chắc chắn = Thông tin thầu MANI ① (hàng MANI / NPP của MMH trúng, phần rơi vào FY), đang dự = ② Pending, kỳ vọng = cơ hội Sales đang mở (CRM Dental ▸ fuRevSum). ══════════ */
let FAURL = '';
const REVSUM = { at: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), fy: 'FY' + FY_NOW, rate: RATE, cur: 'USD', lines: {} };
{
  const nkName = s => fold(s).replace(/[^a-z0-9]+/g, ' ').replace(/^(benh vien|bv)\b/, '').trim();
  const FA2G = { dao: 'MK-DAO', chi: 'MK-CHI', ghim: 'NG-MANIPLER', hook: 'MK-MOC-BE', forcep: 'MK-KEP' };
  const DM2G = { diaburs: 'NK-MUI-KHOAN', carbide: 'NK-MUI-KHOAN', handfile: 'NK-TRAM-TAY', jizai: 'NK-TRAM-MAY', rotary: 'NK-TRAM-MAY', obt: 'NK-TRAM-BIT', suture: 'NK-CHI', composite: 'NK-COMPOSITE', bond: 'NK-KEO-DAN', bleach: 'NK-TAY-TRANG' };
  const TIERS = ['won', 'bid', 'exp', 'no'];
  const blank = () => ({ won: 0, nw: 0, bid: 0, exp: 0, no: 0, mkt: 0, rest: 0, g: {} });
  const L = { surg: { tot: blank(), pics: {}, week: { n: 0, exp: 0, q: {}, nHosp: 0 }, weekPics: {} }, dent: { tot: blank(), pics: {}, week: { n: 0, exp: 0, q: {}, nHosp: 0 }, weekPics: {} } };
  const lineOf = g => isNK(g) ? 'dent' : 'surg';
  /* ── DÒNG DOANH SỐ THEO CÁCH CHIA CỦA NGƯỜI DÙNG (22/12/2026), dùng chung email từng Sales + Tender Map:
       BƯỚC THẦU (phần tử thứ 7 của cells, 22/12/2026, người dùng: "nhà phân phối dự chỉ là tập con của một bước, không tách riêng"): m đang mời thầu · c đã đóng, đang chấm thầu.
         NPP dự (bid) và chưa rõ danh mục (pd) nằm TRONG bước m hoặc c theo ngày đóng thầu; po luôn m, pu · px luôn c.
       EXISTING TENDER (hợp đồng MANI đang tính doanh số FY này)
         cf  Từ FY trước (hợp đồng bắt đầu trước FY này)
         nc  FY này · New: trước đó hãng khác trúng ở bệnh viện này (convert from competitor)
         nr  FY này · Remaining: bệnh viện đã dùng MANI từ trước, trúng lại
         nf  FY này · chưa có lịch sử thầu nhóm hàng này trong kho (không xếp bừa vào New / Remaining)
       POTENTIAL
         PENDING TENDER (người dùng 22/12/2026: mọi gói đang mở / đang chấm, KHÔNG chỉ gói NPP của MMH dự; chỉ gói đọc được trong hồ sơ có nhóm hàng MMH):
           bid NPP / đại lý MMH đang dự · po đang mời thầu, chưa đóng · pu đã đóng, đang chấm, chưa có danh sách nhà thầu
           pd bệnh viện đã ra HSMT (tên gói đúng chuyên khoa / vật tư) mà chưa đọc được danh mục
           px đang chấm mà NPP của MMH KHÔNG có tên trong danh sách dự ⇒ hiện riêng, KHÔNG cộng vào doanh số
         exp Expected (Sales đã cập nhật) · no Not Yet Updated (hợp đồng hết hạn trong FY, Sales chưa cập nhật); bệnh viện × nhóm SP đã có gói đang chạy ⇒ chuyển sang Pending (me / mn = số đã chuyển, bản đồ trừ ra)
       out  trượt / không dự / dừng (KHÔNG cộng vào doanh số)
     cells = [tỉnh, PIC, nhóm SP, loại, USD, số bệnh viện] ⇒ email + bản đồ cộng từ cùng một nguồn. */
  const HID = new Map(); for (const [id, F] of Object.entries(FAC)) for (const n of Object.keys(F.names || {})) { const k = nkName(n); if (!k) continue; const a = HID.get(k) || []; if (!a.some(x => x[0] === id)) a.push([id, F.prov || '']); HID.set(k, a); }
  const idOf = (name, prov, tbmt) => { const b = String(tbmt || '').toUpperCase().match(/IB\d{8,}/); if (b && PK[b[0]]) return PK[b[0]].id; const a = HID.get(nkName(name)) || []; return (a.find(x => x[1] === prov) || (a.length === 1 ? a[0] : null) || [''])[0]; };
  const HIST = new Map();   // bệnh viện | nhóm ⇒ [[ngày, có MANI]]
  for (const p of Object.values(PK)) { if (!p.date) continue; const m = {}; for (const it of p.items) if (it.g) m[it.g] = m[it.g] || !!it.mani; for (const [g, mn] of Object.entries(m)) { const k = p.id + '|' + g, a = HIST.get(k) || []; a.push([p.date, mn]); HIST.set(k, a); } }
  const FY0D = (FY_NOW + 1958) + '-08-01';   // kết quả trước mốc này = hợp đồng thuộc FY trước (bắt đầu tháng sau ngày phê duyệt)
  const catWon = (id, g, isNew) => { if (!isNew) return 'cf'; const h = (HIST.get(id + '|' + g) || []).filter(x => x[0] < FY0D); return h.some(x => x[1]) ? 'nr' : h.length ? 'nc' : 'nf'; };
  const CELL = { surg: new Map(), dent: new Map() }, SEENH = new Set();
  const STEP0 = { bid: 'c', po: 'm', pu: 'c', pd: 'm', px: 'c' };
  const cell = (ln, prov, pic, g, cat, usd, hosp, step) => { step = step || STEP0[cat] || ''; if (!(usd > 0)) return; const pc = pic || picOf(prov, hosp, g) || '—', k = [prov || '—', pc, g, cat, step].join('|'), o = CELL[ln].get(k) || { k: [prov || '—', pc, g, cat], st: step, v: 0, h: new Set() }; o.v += usd; o.h.add(nkName(hosp)); CELL[ln].set(k, o); SEENH.add((idOf(hosp, prov) || nkName(hosp)) + '|' + g + '|' + cat); };
  const addT = (ln, pic, g, f, v) => { if (!v) return; for (const o of [L[ln].tot, (L[ln].pics[pic || '—'] = L[ln].pics[pic || '—'] || blank())]) { o[f] += v; const x = o.g[g] = o.g[g] || { won: 0, bid: 0, exp: 0, no: 0, mkt: 0 }; if (f in x) x[f] += v; } };
  const FY0 = mi((FY_NOW + 1958) + '-09-01'), FY1 = FY0 + 11;
  const fyShare = (a, dur) => { if (!dur || dur <= 0) dur = 12; const b = a + dur - 1, o = Math.max(0, Math.min(b, FY1) - Math.max(a, FY0) + 1); return o / dur; };
  /* dung lượng thị trường / năm theo bệnh viện × nhóm SP (kho) */
  for (const r of FROWS) { const [pr] = priceOf(r.g, '', ''); if (!pr || !r.need) continue; addT(lineOf(r.g), r.pic, r.g, 'mkt', r.need * pr / RATE); }
  const isoOf = v => { const m = /(\d{4})-(\d\d)-(\d\d)/.exec(String(v || '')); if (m) return m[0]; const q = /(\d\d)\/(\d\d)\/(\d{4})/.exec(String(v || '')); return q ? q[3] + '-' + q[2] + '-' + q[1] : ''; };
  const closeOf = b => { const I = PKI[b] || {}; return isoOf(I.close) || isoOf(I.open); };
  let DOCL = null, BIDX = {};
  const PEN = new Map();   // bệnh viện | nhóm ⇒ gói đang mở / đang chấm mà chưa thấy NPP của MMH
  try {
    const dl = await post({ action: 'botMarket', op: 'docl' }), BIDN = {}; DOCL = dl; BIDX = BIDN;
    try { const mp = await pages(off => post({ action: 'botSheetRead', file: 'mo', cols: JSON.stringify(['Số TBMT', 'Tên nhà thầu']), off, n: 20000 })), h = mp[0].head || mp[0].cols || [], i0 = h.indexOf('Số TBMT'), i1 = h.indexOf('Tên nhà thầu');
      for (const x of mp) for (const rw of x.rows || []) { const b = bare(rw[i0]); if (b && rw[i1]) (BIDN[b] = BIDN[b] || new Set()).add(String(rw[i1])); } } catch (e) { log('bảng mở thầu lỗi', e.message); }
    const byName = {}; for (const [c, n] of Object.entries(GRP)) byName[fold(n)] = c;
    const cl8 = isoOf;
    let nP = 0, nR = 0, nO = 0; const lim = addM(TODAY, -4);
    /* đã có kết quả = có tin Kết quả hoặc hàng hóa trúng thầu (KHÔNG dùng ô "Ngày phê duyệt" của trang gói: trang mời thầu cũng có ô này) */
    const KQNO = new Set(plan.filter(x => !/^(khmt|tbmt)$/.test(x[0])).map(x => bare(x[1])).filter(Boolean)), hasKq = b => KQNO.has(b) || !!(PKI[b] || {}).kqDate || !!(PK[b] && PK[b].items.some(i => i.src !== SRC.NPP));
    const rank = { npp: 5, po: 4, pu: 3, pd: 2, px: 1 }, putPen = (k, w) => { const o = PEN.get(k); if (!o || rank[w.cat] > rank[o.cat]) PEN.set(k, w); };
    for (const [b0, lines] of Object.entries(dl.ix || {})) { const b = bare(b0); if (!/^IB/.test(b)) continue; const I = PKI[b] || {}, P0 = PK[b];
      if (hasKq(b)) { nR++; continue; }
      const close = cl8(I.close) || cl8(I.open); if (!close && !(I.tbDate && I.tbDate > addM(TODAY, -2))) { nO++; continue; } if (close && close < lim) { nO++; continue; }
      const prov = prov34(I.prov) || prov34(I.inv) || '', id = idOf(I.inv, prov, b) || resolve(b, I.inv, prov, '', '', '', true)[0], bd = BIDN[b], npp = (P0 && Object.values(P0.npp).some(e => e.res === 'Pending')) || (bd && [...bd].some(n => nppOf(n)));
      const G = {}; for (const l of lines) { const g = GRP[l[11]] ? l[11] : byName[fold(l[0])]; if (!g) continue; G[g] = G[g] || 0; if (+l[4] > 0) { const [pr] = priceOf(g, String(l[8] || '').split(',')[0], l[2]); G[g] += +l[4] * (pr || 0) / RATE; } }
      nP++;
      for (const [g, v0] of Object.entries(G)) { const fr = FROWS.find(x => x.id === id && x.g === g), st0 = mi(close || TODAY) + 2, sh = fyShare(st0, I.dur || 12), need = fr ? fr.needUsd : 0;
        /* SL trong hồ sơ × giá MMH; hồ sơ không ghi SL (hoặc SL bất thường > 5 lần nhu cầu năm) ⇒ nhu cầu / năm của bệnh viện */
        const base = v0 > 0 && !(need > 0 && v0 > need * 5 * Math.max(1, (I.dur || 12) / 12)) ? v0 : need, k = id + '|' + g;
        const cat = npp ? 'npp' : close && close < TODAY ? (bd ? 'px' : 'pu') : 'po';
        const w = { cat, b, v: base * sh, prov: (fr && fr.prov) || prov, pic: fr ? fr.pic : picOf(prov, I.inv, g), name: (fr && fr.name) || I.inv || b, g, close };
        putPen(k, w); } }
    /* gói đang mời thầu ở Thông tin thầu MANI ④ (HSMT đã đọc, Claude xác nhận) + bệnh viện đã ra HSMT mà chưa đọc được danh mục (TBMT mới theo tên gói, ≤ 4 tháng, chưa có kết quả) ⇒ pd */
    let nPd = 0; const PD_FY1 = mi((FY_NOW + 1958) + '-09-01') + 11, PD_NOT = t => /\b(implant|phuc hinh|chinh nha|cay ghep)\b/.test(t) || (/\b(khop|noi soi|thuy tinh the|chan thuong chinh hinh|can thiep|tim mach|xet nghiem)\b/.test(t) && !/\b(mat|nhan khoa|rang|nha khoa|noi nha|khau|dao|phaco|composite)\b/.test(t));
    for (const r of FROWS) { const k = r.id + '|' + r.g, need = r.needUsd || 0, mk = (cat, b, close, d) => ({ cat, b, v: need * fyShare(mi(close || TODAY) + 2, 12), prov: r.prov, pic: r.pic, name: r.name, g: r.g, close, d });
      for (const o of OPENBY[k] || []) { if (hasKq(o.b)) continue; const c = cl8((PKI[o.b] || {}).close) || cl8(o.close), bd = BIDN[o.b], npp = bd && [...bd].some(n => nppOf(n)); if (c && c < lim) continue; putPen(k, mk(npp ? 'npp' : c && c < TODAY ? (bd ? 'px' : 'pu') : 'po', o.b, c)); }
      /* 22/12/2026: chỉ tính khi hợp đồng nhóm hàng đó hết trong FY (hoặc chưa rõ) và tên gói không phải mảng khác — trước đó BV RHM Trung ương Hà Nội (gói Implant, phục hình;
         hợp đồng còn tới 03/2028) bị cộng cả 8 nhóm hàng vào Pending Tender */
      if (r.end && mi(r.end) > PD_FY1) { if (/TBMT/.test(r.sig || '')) nPd++; continue; }
      for (const m of String(r.sig || '').matchAll(/TBMT ((?:IB|DC)\d+)\S* · (\d\d)\/(\d\d)\/(\d{4}) · ([^\n]*)/g)) { const b = bare(m[1]), d = m[4] + '-' + m[3] + '-' + m[2]; if (d < lim || hasKq(b)) continue; if (PD_NOT(fold(m[5]))) { nPd++; continue; } const bd = BIDN[b]; putPen(k, mk(bd && ![...bd].some(n => nppOf(n)) ? 'px' : 'pd', b, cl8((PKI[b] || {}).close), d)); } }
    log('Pending Tender: gói đọc được hàng MMH, chưa có kết quả:', nP, '(đã có kết quả', nR + ', quá hạn / chưa rõ ngày ' + nO + ' · chưa rõ danh mục, bỏ vì HĐ còn quá FY hoặc gói mảng khác ' + nPd + ') · dòng bệnh viện × nhóm SP:', PEN.size, JSON.stringify([...PEN.values()].reduce((m, x) => (m[x.cat] = (m[x.cat] || 0) + 1, m), {})));
  } catch (e) { log('Pending Tender lỗi', e.message); }
  /* 28/12/2026 (người dùng): Sales chọn Có thể tham dự / Không tham dự trên Tender Map (link trong email thầu) ⇒ gói "Không tham dự" ra khỏi Đã ra hồ sơ / Chưa ra hồ sơ (loại out, không cộng).
     NPP của MMH có tên trong biên bản / file thầu (npp) thì theo thực tế, không theo lựa chọn này. */
  const JD = new Map(), JOUT = [];   // bệnh viện | nhóm ⇒ mọi lần đánh giá, mới nhất trước
  for (const [app, q, MAP] of [['crm-surgical', { part: 'join' }, FA2G], ['crm-dental', {}, DM2G]]) try {
    const d = await get(app, { action: 'fuRevSum', key: SK(app), ...q }), L0 = app === 'crm-dental' ? d.join : d.rows; if (!d.ok || !Array.isArray(L0)) { log('Đánh giá tham dự', app, 'chưa đọc được', d.error || ''); continue; }
    if (app === 'crm-surgical' && !(d.cols || []).includes('join')) continue;
    for (const [no, hosp, prov, kind, jn, why, pic, at] of L0) { const g = MAP[kind]; if (!g) continue; const id = idOf(hosp, prov, no) || (FROWS.find(r => nkName(r.name) === nkName(hosp)) || {}).id; if (!id) continue; const k = id + '|' + g; JD.set(k, [...(JD.get(k) || []), { no: bare(no), jn, at }].sort((a, b) => a.at < b.at ? 1 : -1)); }
  } catch (e) { log('Đánh giá tham dự', app, 'lỗi', e.message); }
  const joinNo = (k, w) => { const L1 = JD.get(k) || []; const m = w && w.b ? L1.find(x => x.no === w.b) || L1.find(x => /^PL/.test(x.no) && x.at >= addM(w.close || TODAY, -8)) : L1[0]; return m && m.jn === 'no' ? m : null; };
  for (const [k, w] of PEN) if (['po', 'pu', 'pd'].includes(w.cat) && joinNo(k, w)) { PEN.delete(k); JOUT.push(w); }
  log('Sales đã đánh giá tham dự:', JD.size, 'bệnh viện × nhóm SP · gói đang mở Sales chọn không tham dự:', JOUT.length);
  /* bước của 1 gói: đóng thầu từ hôm nay trở đi ⇒ m; đã đóng ⇒ c. NPP đã dự mà không rõ ngày đóng ⇒ c; chưa rõ danh mục mà không rõ ngày đóng ⇒ c khi đăng quá 1 tháng */
  const stepW = w => w.close ? (w.close >= TODAY ? 'm' : 'c') : w.cat === 'pd' ? (w.d && w.d < addM(TODAY, -1) ? 'c' : 'm') : STEP0[w.cat] || 'c';
  const stepBid = (hosp, prov, g) => { const id = idOf(hosp, prov), o = PEN.get((id || '-') + '|' + g); if (o && o.close) return stepW(o);
    const L0 = id ? Object.values(PK).filter(p => p.id === id && Object.values(p.npp || {}).some(e => e.res === 'Pending')).map(p => closeOf(p.b)).filter(Boolean) : []; return L0.length && L0.every(c => c >= TODAY) ? 'm' : 'c'; };
  const penOf = (hosp, prov, g) => { const o = PEN.get((idOf(hosp, prov) || '-') + '|' + g); return o && o.cat !== 'npp' ? o : null; };
  /* 30/12/2026 (người dùng yêu cầu): BẢNG FOLLOW UP THẦU — bệnh viện × nhóm hàng có hợp đồng còn ≤ 6 tháng (kể cả hàng MANI đang cung cấp) hoặc đã hết ≤ 12 tháng, gói đang mời thầu,
     chờ kết quả, kế hoạch mới ⇒ Google Sheet "Follow up thầu MMH" (MMH_FollowList.gs ở crm-surgical, crm-dental). Gói đã có hồ sơ ⇒ mức đáp ứng (tools/kqtt/hang.mjs, cùng số với app Tender Result) + NPP đã dự chưa. */
  try {
    const MG = new Set(Object.keys(GRP)), da = await post({ action: 'botMarket', op: 'docl', all: '1', maxR: 300 }), IA = (da && da.ia) || {}, IX = (DOCL && DOCL.ix) || {}, HP = new Map();
    const hangGoi = b => { if (!b) return null; if (!HP.has(b)) { const docs = (IA[b] || []).map(d => Object.assign({}, d, { r: (d.r || []).map(x => { const y = x.slice(); if (y[6]) { let w = ''; try { w = G.wtqStrict_(y[6], String(y[0] || ''), { buyer: (PKI[b] || {}).inv || '', cfg: '', price: +y[4] || 0, pc: /^(cái|chiếc|cây|con|sợi|tép|liếp)$/i.test(String(y[2] || '').trim()) ? +y[4] || 0 : 0 }); } catch (e) {} if (w) y[6] = ''; } return y; }) }));
        const pn = String((docs.find(d => d.pn) || {}).pn || '').toUpperCase(); HP.set(b, ghep(docs, IX[b], pn ? IA[pn] : null, MG)); } return HP.get(b); };
    const ref = [], c2 = addM(TODAY, -24); for (const p of Object.values(PK)) if (p.date && p.date >= c2) for (const it of p.items) if (it.mani && it.g && it.price > 0 && it.qty > 0 && !it.fromNpp && !/^chưa/i.test(it.conv || '')) ref.push([it.g, [it.name, it.code].filter(Boolean).join(' '), '', Math.round(it.price * (it.q0 || it.qty) / it.qty), it.qty]);
    const DV = { 'MK-CHI': 'sợi', 'NK-CHI': 'sợi', 'NK-COMPOSITE': 'tuýp', 'NK-KEO-DAN': 'lọ', 'NK-TAY-TRANG': 'bộ' }, hi = addM(TODAY, 6), lo = addM(TODAY, -12), R0 = [];
    for (const r of FROWS) { const k = r.id + '|' + r.g, w = PEN.get(k), mani = (r.maniYear > 0 && r.end && r.end >= TODAY) || (r.st === 'A') ? 1 : 0; let tt = '', no = '', date = '';
      if (w) { tt = stepW(w) === 'm' ? 'mt' : 'cho'; no = w.b; date = w.close || ''; }
      else if (r.pend) { no = bare(r.pend.split(', ')[0]); date = closeOf(no); tt = date && date >= TODAY ? 'mt' : 'cho'; }
      else { const end = r.end || (r.last ? addM(r.last, 12) : ''), kh = r.sig0 && r.sig0.type === 'khmt' && r.sig0.date >= addM(TODAY, -6) ? r.sig0 : null;
        if (kh) { tt = 'kh'; no = kh.no; date = r.end || ''; } else if (end && end <= hi && end >= lo) { tt = end < TODAY ? 'ht' : mani ? 'ma' : 'hk'; date = end; } else continue; }
      if (!(r.need > 0) && !no) continue; R0.push({ r, tt, no: bare(no), date, mani }); }
    const P = new Map(); for (const x of R0) if (x.no && !P.has(x.no)) { const L1 = hangGoi(x.no); if (L1 && L1.length) P.set(x.no, L1); }
    const ch = chamHet(P, ref, G, log);
    const nppCua = x => { if (!x.no || x.tt === 'kh') return x.no ? 'Chưa có thông tin' : ''; const p = PK[x.no], bd = BIDX[x.no], N = new Set([...(p ? Object.entries(p.npp).filter(([, e]) => e.g.has(x.r.g) || e.res === 'Pending').map(e => e[0]) : []), ...(bd ? [...bd].map(nppOf).filter(Boolean) : [])]);
      if (N.size) return 'Đã dự: ' + [...N].join(', '); if (!bd) return 'Chưa có thông tin'; return isNK(x.r.g) || [...bd].some(n => /lien danh/.test(fold(n))) ? 'Chưa xác định' : 'Chưa tham dự'; };
    /* tên hãng chuẩn (Feather, không phải FEATHER SAFETY RAZOR CO., LTD.), tên bệnh viện viết HOA toàn bộ ⇒ viết thường dễ đọc (khớp tên với CRM, Tender Map không phân biệt hoa thường) */
    const hangGiu = r => { const p = PK[r.lastB], L = p ? p.items.filter(i => i.g === r.g).map(i => i.mani ? 'MANI' : brandStd(i.brand)) : String(r.holder || '').split(', ').map(b => b === '?' ? '' : brandStd(b)); return [...new Set(L.filter(Boolean).map(b => b.replace(/ \(.*\)$/, '')))].slice(0, 4); };
    const CHUNG = [[/Bệnh Viện/gi, 'Bệnh viện'], [/Trung Tâm Y Tế/gi, 'Trung tâm Y tế'], [/Phòng Khám/gi, 'Phòng khám'], [/Sở Y Tế/gi, 'Sở Y tế'], [/Đa Khoa/gi, 'Đa khoa'], [/ Khu Vực/gi, ' khu vực'], [/ Tỉnh /gi, ' tỉnh '], [/ Thành Phố/gi, ' thành phố'], [/Trung Ương/gi, 'Trung ương'], [/ Huyện /gi, ' huyện '], [/ Quận /gi, ' quận ']];
    const tenDep = n => { let t = String(n || '').normalize('NFC').replace(/\s+/g, ' ').trim(); if (t && t === t.toUpperCase()) { t = t.split(' ').map(w => w.length <= 3 && !/[AEIOUY]/.test(w.normalize('NFD')) ? w : w[0] + w.slice(1).toLowerCase()).join(' '); } for (const [a, b] of CHUNG) t = t.replace(a, b); return t; };
    FOLLOW = { surg: [], dent: [] }; const dem = {};
    for (const x of R0.sort((a, b) => b.r.needUsd - a.r.needUsd || String(a.date || '9').localeCompare(String(b.date || '9')))) { const r = x.r, T1 = tomGoi((P.get(x.no) || []).filter(o => o.g === r.g)), pu = r.need > 0 && r.needUsd > 0 ? r.needUsd / r.need : priceOf(r.g, '', '')[0] / RATE;
      FOLLOW[lineOf(r.g)].push([r.id, r.g, GRP[r.g], DV[r.g] || 'cái', tenDep(r.name), r.prov, r.pic, x.tt, x.date, r.need, r.needUsd, Math.round(pu * 1e4) / 1e4, hangGiu(r), x.mani, x.no, nppCua(x), T1.f, T1.mc, T1.gk, T1.gt, T1.mw]); dem[x.tt] = (dem[x.tt] || 0) + 1; }
    log('Bảng follow up:', JSON.stringify({ surg: FOLLOW.surg.length, dent: FOLLOW.dent.length, tinhTrang: dem, goiCoHoSo: P.size, dongHang: ch.n, giaMau: Object.keys(ch.ref || {}).length }));
    if (process.env.MARKET_LOCAL) fs.writeFileSync(process.env.MARKET_LOCAL + '/follow.json', JSON.stringify(FOLLOW));   // chỉ khi thử trên máy
  } catch (e) { FOLLOW = null; log('::warning::Bảng follow up lỗi', String(e.message).slice(0, 300)); }
  /* 22/12/2026 (MMH_FcMuasam.gs): hợp đồng hàng MANI nhãn khoa / ngoại khoa trúng trên muasamcong mà file thầu của NPP chưa ghi ⇒ gửi sang CRM Surgical trước khi đọc Follow up by Account
     (trước đó Tender Map / email thiếu các hợp đồng này so với trang Hợp đồng đang cung cấp của Tender Result) */
  if (MODE === 'run') try {
    const chiRep = Object.keys(PRICE).filter(k => /^\d{4}/.test(k)).sort((a, b) => Math.abs(PRICE[a].per - CHI_MED) - Math.abs(PRICE[b].per - CHI_MED))[0] || '';   // chỉ khâu không ghi mã ⇒ mã có giá gần giá trung vị nhất
    const repOf = it => { const w = priceOf(it.g, it.code, it.name)[1] || ''; const m = /(?:theo mã|gần nhất|đại diện|^mã) ([A-Z0-9-]+)/.exec(w); return m ? m[1] : it.g === 'MK-CHI' ? chiRep : ''; };
    const MR = []; for (const p of Object.values(PK)) { if (!/^IB\d/.test(p.b) || !p.date) continue; const a = mi(p.date) + 1; if (a + (p.dur || 12) - 1 < FY0) continue;
      for (const it of p.items) { if (!it.mani || isNK(it.g) || it.fromNpp || !(it.qty > 0) || /^chưa/i.test(it.conv || '')) continue;
        MR.push([p.b, showName(FAC[p.id]) || p.name, p.prov, String(p.txt || '').slice(0, 160), p.date, p.dur || 0, String(it.winRaw || it.winner || '').slice(0, 120), String(it.code || '').slice(0, 80), String(it.name || '').slice(0, 160), it.g, it.qty, repOf(it)]); } }
    const put = await (await fetch(U('crm-surgical'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'fuMkPut', key: SK('crm-surgical'), rows: MR }), redirect: 'follow' })).json();
    log('Hợp đồng MANI muasamcong ⇒ CRM Surgical:', MR.length, 'dòng ·', put.ok ? 'đã ghi ' + put.n : 'lỗi ' + put.error);
    if (put.ok) { const sy = await get('crm-surgical', { action: 'fuFcSync', key: SK('crm-surgical') }, 2); log('Đồng bộ Follow up by Account:', sy && sy.ok ? 'xong' : 'lỗi ' + ((sy || {}).error || '')); }
  } catch (e) { log('Gửi hợp đồng MANI sang CRM Surgical lỗi', e.message); }
  /* Ngoại khoa & Nhãn khoa: Follow up by Account (VND ⇒ USD) */
  try {
    const fa = await get('crm-surgical', { action: 'fuRevSum', key: SK('crm-surgical') });
    if (fa && fa.ok) {
      if (fa.url) FAURL = fa.url;
      const put = (pic, o) => { for (const [k, x] of Object.entries(o.k || {})) for (const f of TIERS) addT('surg', pic, FA2G[k] || 'MK-DAO', f, (x[f] || 0) / RATE);
        const t = pic === '—' ? L.surg.tot : L.surg.pics[pic]; if (t) t.nw += (o.nw || 0) / RATE; };
      for (const [pic, o] of Object.entries(fa.pics || {})) put(pic, o);
      L.surg.tot.nw = (fa.all.nw || 0) / RATE;
      const wk = fa.all.week || {}; L.surg.week = { n: wk.n || 0, exp: (wk.exp || 0) / RATE, nHosp: wk.nHosp || 0, q: Object.fromEntries(Object.entries(wk.q || {}).map(([k, v]) => [FA2G[k] || k, v])) };
      for (const [pic, o] of Object.entries(fa.pics || {})) { const w = o.week || {}; if (w.n) L.surg.weekPics[pic] = { n: w.n, exp: (w.exp || 0) / RATE, nHosp: w.nHosp || 0, q: Object.fromEntries(Object.entries(w.q || {}).map(([k, v]) => [FA2G[k] || k, v])) }; }
      for (const [kd, hosp, prov, pic, v, nw, tb] of fa.won || []) { const g = FA2G[kd] || 'MK-DAO'; cell('surg', prov, pic, g, catWon(idOf(hosp, prov, tb), g, nw), v / RATE, hosp); }
      for (const [tier, kd, hosp, prov, pic, v] of ((fa.det || {}).rows || [])) if (['bid', 'exp', 'no'].includes(tier)) { const g = FA2G[kd] || 'MK-DAO', w = tier === 'bid' ? null : penOf(hosp, prov, g);
        if (tier === 'bid') { const o = PEN.get((idOf(hosp, prov) || '-') + '|' + g); if (o) o.done = 1; }
        if (w && (w.cat !== 'px' || tier === 'no')) { w.mv = (w.mv || 0) + v / RATE; w.pic = pic || w.pic; cell('surg', prov, pic, g, tier === 'exp' ? 'me' : 'mn', v / RATE, hosp); addT('surg', pic, g, tier, -v / RATE); } else cell('surg', prov, pic, g, tier, v / RATE, hosp, tier === 'bid' ? stepBid(hosp, prov, g) : ''); }
      for (const [kd, hosp, prov, pic, v] of fa.out || []) cell('surg', prov, pic, FA2G[kd] || 'MK-DAO', 'out', v / RATE, hosp);
      log('Doanh số Ngoại & Nhãn khoa (Follow up by Account):', fa.n, 'dòng');
    } else log('fuRevSum Surgical lỗi', fa && fa.error);
  } catch (e) { log('fuRevSum Surgical lỗi', e.message); }
  /* Nha khoa — đã trúng (22/12/2026, người dùng: "Tender Map nha khoa rỗng, không hiện dữ liệu trúng thầu hiện nay"): MỌI hợp đồng hàng MANI nha khoa trong kho còn phát sinh trong FY
     (kể cả gói trúng từ năm trước), SL × giá MMH bán NPP, bắt đầu tháng sau ngày phê duyệt, chưa rõ thời hạn ⇒ 12 tháng (như trang Hợp đồng đang cung cấp của Tender Result).
     Trước đây chỉ đọc Thông tin thầu MANI ① (gói phê duyệt từ 09/2026) ⇒ $2.516, thiếu gần hết hợp đồng đang chạy. Tầng đang dự vẫn từ ②. */
  const DP = L.dent.provs = {}, DMANI = new Set();
  const dentRN = (pic, name, f, v) => { const k = (DMANI.has(nkName(name)) ? 'R' : 'N') + (f === 'exp' ? 'e' : 'b'); for (const o of [L.dent.tot, L.dent.pics[pic || '—']]) if (o) { o.sg = o.sg || {}; o.sg[k] = (o.sg[k] || 0) + v; } };
  try {
    let nC = 0; const num = v => +String(v == null ? '' : v).replace(/[^\d.\-]/g, '') || 0;
    for (const p of Object.values(PK)) for (const it of p.items) {
      if (!it.mani || !isNK(it.g) || !(it.qty > 0)) continue; DMANI.add(nkName(p.name));
      if (!p.date || /^chưa/i.test(it.conv || '')) continue;
      const [pr] = priceOf(it.g, it.code, it.name); if (!pr) continue;
      if (it.price > 0 && pr > it.price * (it.q0 || it.qty) / it.qty * 4) continue;   // giá MMH > 4 lần giá trúng ⇒ đơn vị chưa khớp (cùng luật Tender Result)
      const a = mi(p.date) + 1, sh = fyShare(a, p.dur || 12), v = it.qty * pr / RATE * sh; if (!(v > 0)) continue;
      const pic = picOf(p.prov, (p.txt || '') + ' ' + p.name, it.g, showName(FAC[p.id]) || p.name), D = DP[p.prov || '—'] = DP[p.prov || '—'] || { won: 0, nw: 0, g: {} };
      cell('dent', p.prov, pic, it.g, catWon(p.id, it.g, a >= FY0), v, p.name);
      addT('dent', pic, it.g, 'won', v); D.won += v; D.g[it.g] = (D.g[it.g] || 0) + v; nC++;
      if (a >= FY0) { L.dent.tot.nw += v; if (L.dent.pics[pic]) L.dent.pics[pic].nw += v; D.nw += v; }
    }
    for (const D of Object.values(DP)) { D.won = Math.round(D.won); D.nw = Math.round(D.nw); for (const g of Object.keys(D.g)) D.g[g] = Math.round(D.g[g]); }
    log('Nha khoa đã trúng còn phát sinh trong FY:', nC, 'dòng hàng ·', Object.keys(DP).length, 'tỉnh');
    const seen = new Set(), start = mi(TODAY) + 1;
    for (const r of NPPBK) {
      if (!/Nha khoa/.test(r['Chuyên khoa'] || '') || !/^pending/i.test(String(r['Kết quả'] || ''))) continue;
      const k = String(r['Số TBMT']) + '|' + String(r['Mã phần/lô']) + '|' + String(r['NPP của MMH']); if (seen.has(k)) continue; seen.add(k);
      const g = grpOfTag(r['Nhóm sản phẩm MMH']) || 'NK-MUI-KHOAN', v = num(r['Doanh số MMH nếu NPP trúng (USD, ước tính)']);
      { const pc = r['PIC phụ trách'] || picOf(r['Tỉnh thành'], '', g), x = v * fyShare(start, 12); addT('dent', pc, g, 'bid', x); dentRN(pc, r['Chủ đầu tư'], 'bid', x); const c0 = closeOf(bare(r['Số TBMT'])); cell('dent', r['Tỉnh thành'], pc, g, 'bid', x, r['Chủ đầu tư'], c0 && c0 >= TODAY ? 'm' : 'c'); }
    }
  } catch (e) { log('Doanh số Nha khoa (đã trúng, đang dự) lỗi', e.message); }
  /* Nha khoa: kỳ vọng = cơ hội Sales đang mở (giá trị Sales nhập; chỉ SL theo nhóm ⇒ SL × giá TB MMH → NPP của nhóm) */
  try {
    const dm = await get('crm-dental', { action: 'fuRevSum', key: SK('crm-dental') });
    if (dm && dm.ok) {
      const hosp = new Set(), hw = {};
      for (const [id, pic, stage, usdV, at, lines, week, acc, prv] of dm.rows) {
        if (stage === 5) continue;   // đang dự thầu đã tính ở tầng "đang dự" (Thông tin thầu MANI ②)
        const parts = (lines || []).map(([k, q]) => { const g = DM2G[k] || 'NK-MUI-KHOAN', [pr] = priceOf(g, '', ''); return [g, q, q * pr / RATE]; });
        const sumL = parts.reduce((a, x) => a + x[2], 0), scale = usdV > 0 && sumL > 0 ? usdV / sumL : 1;
        if (usdV > 0 && !parts.length) addT('dent', pic, 'NK-MUI-KHOAN', 'exp', usdV); else for (const [g, , v] of parts) addT('dent', pic, g, 'exp', v * scale);
        dentRN(pic, acc, 'exp', usdV > 0 ? usdV : sumL);
        if (usdV > 0 && !parts.length) cell('dent', prv, pic, 'NK-MUI-KHOAN', 'exp', usdV, acc); else for (const [g, , v] of parts) { const w = penOf(acc, prv, g); if (w && w.cat !== 'px') { w.mv = (w.mv || 0) + v * scale; addT('dent', pic, g, 'exp', -v * scale); dentRN(pic, acc, 'exp', -v * scale); } else cell('dent', prv, pic, g, 'exp', v * scale, acc); }
        if (week) { const w = L.dent.week, v = usdV > 0 ? usdV : sumL; w.n++; w.exp += v; hosp.add(acc); const wp = L.dent.weekPics[pic] = L.dent.weekPics[pic] || { n: 0, exp: 0, q: {}, nHosp: 0 }; wp.n++; wp.exp += v; (hw[pic] = hw[pic] || new Set()).add(acc);
          for (const [g, q] of parts) { w.q[g] = (w.q[g] || 0) + q; wp.q[g] = (wp.q[g] || 0) + q; } }
      }
      L.dent.week.nHosp = hosp.size; for (const [pic, s0] of Object.entries(hw)) L.dent.weekPics[pic].nHosp = s0.size;
      log('Cơ hội Nha khoa đang mở:', dm.rows.length);
    } else log('fuRevSum Dental lỗi', dm && dm.error);
  } catch (e) { log('fuRevSum Dental lỗi', e.message); }
  /* nha khoa · Not Yet Updated: hợp đồng hàng nha khoa (mọi hãng) đã hết hoặc hết hạn trong FY mà chưa có gói mới, Sales chưa cập nhật ⇒ nhu cầu từ sau khi hết hạn tới hết FY × giá MMH
     (nhãn khoa đã có trong Follow up by Account ▸ tầng no) */
  { const now = mi(TODAY), done = new Set([...CELL.dent.values()].filter(o => ['bid', 'exp', 'po', 'pu', 'pd'].includes(o.k[3])).flatMap(o => [...o.h].map(h => h + '|' + o.k[2])));
    for (const r of FROWS) { if (!isNK(r.g) || !(r.needUsd > 0) || !r.end || done.has(nkName(r.name) + '|' + r.g)) continue; { const w = PEN.get(r.id + '|' + r.g); if (w) continue; } const e = mi(r.end); if (e > FY1) continue; { const j = joinNo(r.id + '|' + r.g); if (j && e <= mi(j.at) + 11) { JOUT.push({ g: r.g, prov: r.prov, pic: r.pic, name: r.name, v: r.needUsd }); continue; } } const n = FY1 - Math.max(e, now) ; if (n <= 0) continue; const v = r.needUsd * Math.min(12, n) / 12; cell('dent', r.prov, r.pic, r.g, 'no', v, r.name); addT('dent', r.pic, r.g, 'no', v); } }
  for (const w of PEN.values()) if (!w.done && w.cat !== 'npp') { const ln = lineOf(w.g), v = w.v || w.mv || 0; cell(ln, w.prov, w.pic, w.g, w.cat, v, w.name, stepW(w)); if (w.cat !== 'px') { addT(ln, w.pic, w.g, 'bid', v); if (ln === 'dent') dentRN(w.pic, w.name, 'bid', v); } }
  /* Ngoại khoa & Nhãn khoa (22/12/2026, rà độ phủ: 325 dòng hết hạn trong FY mà Follow up by Account không có dòng dự báo — chỉ khâu, ghim da, kìm… hãng khác giữ) ⇒ nx = Not Yet Updated lấy từ kho
     (bản đồ cộng nx vào tầng no trực tiếp từ Follow up; email gộp nx vào no) */
  { const now = mi(TODAY); let n = 0; for (const r of FROWS) { if (isNK(r.g) || !(r.needUsd > 0) || !r.end || PEN.has(r.id + '|' + r.g)) continue; const e = mi(r.end); if (e > FY1) continue;
      const k1 = r.id + '|' + r.g + '|', k2 = nkName(r.name) + '|' + r.g + '|'; if (['cf', 'nc', 'nr', 'nf', 'bid', 'exp', 'no', 'out'].some(c => SEENH.has(k1 + c) || SEENH.has(k2 + c))) continue;
      { const j = joinNo(r.id + '|' + r.g); if (j && e <= mi(j.at) + 11) { JOUT.push({ g: r.g, prov: r.prov, pic: r.pic, name: r.name, v: r.needUsd }); continue; } }
      const m = FY1 - Math.max(e, now); if (m <= 0) continue; const v = r.needUsd * Math.min(12, m) / 12; cell('surg', r.prov, r.pic, r.g, 'nx', v, r.name); addT('surg', r.pic, r.g, 'no', v); n++; } log('Not Yet Updated bổ sung từ kho (nhãn khoa):', n, 'dòng'); }
  for (const w of JOUT) if (!SEENH.has((idOf(w.name, w.prov) || nkName(w.name)) + '|' + w.g + '|out')) cell(lineOf(w.g), w.prov, w.pic, w.g, 'out', w.v || 0, w.name);
  /* gói NPP của MMH dự mà Follow up by Account / ② chưa có dòng ⇒ thêm vào bid */
  for (const w of PEN.values()) if (!w.done && w.cat === 'npp' && ![...CELL[lineOf(w.g)].values()].some(o => o.k[3] === 'bid' && o.k[2] === w.g && o.h.has(nkName(w.name)))) { const ln = lineOf(w.g), v = w.v || 0; cell(ln, w.prov, w.pic, w.g, 'bid', v, w.name, stepW(w)); addT(ln, w.pic, w.g, 'bid', v); if (ln === 'dent') dentRN(w.pic, w.name, 'bid', v); }
  const fin = o => { for (const f of ['won', 'nw', 'bid', 'exp', 'no', 'mkt']) o[f] = Math.round(o[f]); if (o.sg) for (const k of Object.keys(o.sg)) o.sg[k] = Math.round(o.sg[k]); o.rest = Math.max(0, o.mkt - o.won - o.bid - o.exp - o.no);
    for (const x of Object.values(o.g)) { for (const f of Object.keys(x)) x[f] = Math.round(x[f]); x.rest = Math.max(0, x.mkt - x.won - x.bid - x.exp - x.no); } return o; };
  for (const ln of ['surg', 'dent']) { fin(L[ln].tot); Object.values(L[ln].pics).forEach(fin); L[ln].week.exp = Math.round(L[ln].week.exp); Object.values(L[ln].weekPics).forEach(w => { w.exp = Math.round(w.exp); });
    L[ln].gname = Object.fromEntries(Object.keys(GRP).filter(g => lineOf(g) === ln).map(g => [g, GRP[g]])); L[ln].unit = Object.fromEntries(Object.keys(GRP).filter(g => lineOf(g) === ln).map(g => [g, UNITOF(g)])); }
  for (const ln of ['surg', 'dent']) { L[ln].cells = [...CELL[ln].values()].map(o => [...o.k, Math.round(o.v), o.h.size, o.st]).filter(x => x[4] > 0).sort((a, b) => b[4] - a[4]);
    /* số bệnh viện KHÔNG trùng theo loại: toàn chuyên khoa + từng PIC */
    const HN = {}; for (const o of CELL[ln].values()) for (const who of ['*', o.k[1]]) for (const c of [o.k[3], ['cf', 'nc', 'nr', 'nf'].includes(o.k[3]) ? 'ex' : ['out', 'px', 'me', 'mn'].includes(o.k[3]) ? 'xx' : 'pot'].concat(['bid', 'po', 'pu', 'pd'].includes(o.k[3]) ? ['pend', 'st_' + o.st, o.k[3] + '_' + o.st] : ['nc', 'nr', 'nf'].includes(o.k[3]) ? ['nw'] : ['exp', 'no', 'nx'].includes(o.k[3]) ? ['nout'].concat(o.k[3] === 'nx' ? ['no'] : []) : [])) { const k = who + '|' + c; (HN[k] = HN[k] || new Set()); for (const h of o.h) HN[k].add(o.k[0] + h); }
    L[ln].nh = Object.fromEntries(Object.entries(HN).map(([k, v]) => [k, v.size]));
    const S = {}; for (const c of L[ln].cells) { const o = S[c[3]] = S[c[3]] || [0, 0]; o[0] += c[4]; o[1] += c[5]; } log('Cách chia', ln, '· số BV', JSON.stringify(Object.fromEntries(Object.entries(L[ln].nh).filter(([k]) => k[0] === '*'))));   // kho CÔNG KHAI: chỉ in số đếm, số tiền ở tab "Doanh số FY theo cách chia"
    /* ĐỘ PHỦ: mỗi bệnh viện × nhóm SP của kho đang ở loại nào */
    const COV = {}; const put = (k, r) => { const o = COV[k] = COV[k] || { n: 0, usd: 0, h: new Set() }; o.n++; o.usd += r.needUsd || 0; o.h.add(r.id); };
    for (const r of FROWS) { if (lineOf(r.g) !== ln) continue; const key = r.id + '|' + r.g + '|', k2 = nkName(r.name) + '|' + r.g + '|', has = c => SEENH.has(key + c) || SEENH.has(k2 + c);
      const ex = ['cf', 'nc', 'nr', 'nf'].some(has), po = ['bid', 'po', 'pu', 'pd', 'exp', 'no', 'nx'].some(has);
      put(ex && po ? 'MANI đang cung cấp, đồng thời có phần đã / chưa ra hồ sơ' : ex ? 'MANI đang cung cấp' : po ? 'đã ra hoặc chưa ra hồ sơ, đã tính doanh số' : has('px') ? 'đang chấm thầu, NPP của MMH không dự' : has('out') ? 'trượt / dừng' : !(r.needUsd > 0) ? 'chưa có nhu cầu hoặc chưa có giá MMH' : !r.end ? 'chưa rõ hiệu lực hợp đồng (' + (r.holder.includes('MANI') ? 'MANI' : 'hãng khác') + ' giữ)' : mi(r.end) > FY1 ? 'hợp đồng ' + (r.holder.includes('MANI') ? 'MANI' : 'hãng khác') + ' còn tới sau FY này' : 'hết hạn trong FY nhưng chưa có dòng dự báo (' + (r.holder.includes('MANI') ? 'MANI' : 'hãng khác') + ')', r); }
    L[ln].cov = Object.fromEntries(Object.entries(COV).map(([k, o]) => [k, [o.n, o.h.size, Math.round(o.usd)]])); log('Độ phủ', ln, JSON.stringify(Object.fromEntries(Object.entries(L[ln].cov).map(([k, v]) => [k, v[0]])))); }
  /* 22/12/2026 (người dùng: "thống kê tổng thị trường, rồi Demand theo từng type như vừa chia, xem type nào nhiều hơn, có cả số lượng"): mỗi bệnh viện × nhóm SP thuộc ĐÚNG 1 loại
     ⇒ cột "Loại nhu cầu (mã)" của tab Bệnh viện × sản phẩm (wMkFac ▸ ty, Tender Map ▸ Tổng quan). Đang có gói mở / chấm đứng trước, rồi Expected · Not Yet Updated, rồi hợp đồng đang chạy, còn lại = chưa tính doanh số. */
  { const HC = 'Loại nhu cầu (mã)', at = T.fac.head.length - 1; T.fac.head.splice(at, 0, HC); const N = {};
    FROWS.forEach((r, i) => { const key = r.id + '|' + r.g + '|', k2 = nkName(r.name) + '|' + r.g + '|', has = c => SEENH.has(key + c) || SEENH.has(k2 + c), M = /MANI/i.test(r.holder || '');
      let ty = ['bid', 'po', 'pu', 'pd', 'px', 'exp', 'no', 'nx', 'nc', 'nr', 'nf', 'cf'].find(has) || (has('out') ? 'out' : !r.end ? (M ? 'km' : 'ko') : mi(r.end) > FY1 ? (M ? 'cf' : 'oa') : 'no');
      /* hợp đồng MANI đã hết, gói hiện tại hãng khác trúng ⇒ không còn là Existing (doanh số FY đã tính ở phần Existing của bảng doanh số, đây là nhu cầu từ nay về sau) */
      if (/^(cf|n[crf])$/.test(ty) && r.end && !(r.maniYear > 0) && !(r.qMani > 0) && !M) ty = mi(r.end) > FY1 ? 'oa' : 'no';
      if (ty === 'nx') ty = 'no'; if (ty === 'bid' && stepBid(r.name, r.prov, r.g) === 'm') ty = 'bidm'; if (ty === 'pd') { const w = PEN.get(r.id + '|' + r.g); if (w && stepW(w) === 'c') ty = 'pdc'; } N[ty] = (N[ty] || 0) + 1; T.fac.rows[i].splice(at, 0, ty); }); log('Loại nhu cầu:', JSON.stringify(N)); const NP = [...new Set(FROWS.filter(r => !r.prov).map(r => r.name))]; log('Độ phủ địa bàn: chưa rõ tỉnh', NP.length, NP.join(' ; ').slice(0, 600)); }
  REVSUM.lines = L;
  /* 23/12/2026 (người dùng: "Đổi cả Google Sheet"): tên nhóm ở 2 tab doanh số = tên trên app và trong email thầu (mã loại cf · nc · … giữ nguyên) */
  { const CN = { cf: 'MANI đang cung cấp · chuyển tiếp từ FY' + (FY_NOW - 1), nc: 'MANI đang cung cấp · trúng trong FY' + FY_NOW + ' · chuyển từ hãng khác', nr: 'MANI đang cung cấp · trúng trong FY' + FY_NOW + ' · MANI trúng lại', nf: 'MANI đang cung cấp · trúng trong FY' + FY_NOW + ' · chưa có lịch sử thầu', bid: 'NPP của MMH dự', po: '', pu: 'chưa có danh sách nhà thầu', pd: 'chưa xác nhận danh mục', px: 'Không cộng · đang chấm, NPP của MMH không dự', me: 'Không cộng · Sales đã cập nhật, đã chuyển sang Đã ra hồ sơ', mn: 'Không cộng · Sales chưa cập nhật, đã chuyển sang Đã ra hồ sơ', exp: 'Chưa ra hồ sơ · Sales đã cập nhật', no: 'Chưa ra hồ sơ · Sales chưa cập nhật', nx: 'Chưa ra hồ sơ · Sales chưa cập nhật', out: 'Không cộng · trượt / không dự / dừng' };
    T.fl = { head: ['Chuyên khoa', 'Tỉnh', 'PIC', 'Nhóm sản phẩm', 'Loại', 'Doanh số MMH trong FY (USD)', 'Số bệnh viện'], rows: ['surg', 'dent'].flatMap(ln => L[ln].cells.slice().sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'vi') || b[4] - a[4]).map(c => [ln === 'surg' ? 'Nhãn khoa & Ngoại khoa' : 'Nha khoa', c[0], c[1], GRP[c[2]] || c[2], ['bid', 'po', 'pu', 'pd'].includes(c[3]) ? ['Đã ra hồ sơ', c[6] === 'm' ? 'đang mời thầu' : 'đang chấm thầu', CN[c[3]]].filter(Boolean).join(' · ') : CN[c[3]] || c[3], c[4], c[5]])) };
    for (const ln of ['surg', 'dent']) { const nm = ln === 'surg' ? 'Nhãn khoa & Ngoại khoa' : 'Nha khoa', o = L[ln].flr = {}; T.fl.rows.forEach((r, i) => { if (r[0] !== nm) return; const x = o[r[2]] = o[r[2]] || [i + 2, i + 2]; x[1] = i + 2; }); }   // PIC ⇒ vùng dòng trong tab Doanh số FY theo cách chia
    T.cov = { head: ['Chuyên khoa', 'Tình trạng', 'Số dòng (bệnh viện × nhóm SP)', 'Số bệnh viện', 'Dung lượng / năm theo giá MMH (USD)'], rows: ['surg', 'dent'].flatMap(ln => Object.entries(L[ln].cov).sort((a, b) => b[1][2] - a[1][2]).map(([k, v]) => [ln === 'surg' ? 'Nhãn khoa & Ngoại khoa' : 'Nha khoa', k, ...v])) }; }
  /* ── MANI ĐANG CUNG CẤP (22/12/2026, người dùng: "nha khoa có các đại lý — email tổng hợp phải xem được mọi số liệu gói thầu đang cung cấp và trích nguồn Google Sheet"):
     mỗi mặt hàng MANI trúng thầu còn phát sinh doanh số trong FY này trở đi = 1 dòng, nêu nhà phân phối / đại lý đứng tên + số TBMT + trang gói ⇒ tab nguồn cho email;
     L[ln].sup = [nhà thầu, là NPP / đại lý đã đăng ký, số gói, số bệnh viện, USD trong FY, số gói hết hạn ≤ 6 tháng, gói đang hiệu lực] */
  { const now = mi(TODAY), RS = [], SP = { surg: new Map(), dent: new Map() };
    for (const p of Object.values(PK)) for (const it of p.items) {
      if (!it.mani || !p.date || !(it.qty > 0)) continue;
      const dur = p.dur || 12, a = mi(p.date) + 1, b = a + dur - 1; if (b < FY0) continue;
      const ln = lineOf(it.g), npp = nppOf(it.winner) || (it.fromNpp ? it.winner : ''), who = npp || String(it.winRaw || it.winner || '').trim() || 'Chưa rõ nhà thầu', pr0 = priceOf(it.g, it.code, it.name)[0] || 0;
      const bad = /^chưa/i.test(it.conv || '') || (it.price > 0 && pr0 > it.price * (it.q0 || it.qty) / it.qty * 4), v = bad ? 0 : it.qty * pr0 / RATE, fy = v * fyShare(a, dur), live = b >= now;
      const nm = showName(FAC[p.id]) || p.name, pic = picOf(p.prov, (p.txt || '') + ' ' + p.name, it.g, nm), b0 = p.b.replace(/^[HKN]\|.*/, '');
      RS.push([SPEC(it.g), who.slice(0, 120), npp ? 'Có' : '', nm, p.prov, pic, g2(it.g), String(it.name || '').slice(0, 200), String(it.code || '').slice(0, 80), it.qty, it.unit, it.price || '', it.price ? Math.round(it.price * (it.q0 || it.qty)) : '',
        b0, p.date, p.dur || '', p.dur ? p.durSrc : 'chưa rõ ⇒ tạm tính 12 tháng', ms(a), ms(b), live ? b - now + 1 : 0, live ? 'Đang hiệu lực' : 'Đã hết trong FY' + FY_NOW, Math.round(v) || '', Math.round(fy) || '',
        bad ? 'đơn vị tính chưa khớp ⇒ không tính doanh số' : '', isMani(it.brand) ? 'hồ sơ ghi hãng MANI' : it.fromNpp ? 'file thầu của nhà phân phối' : 'hồ sơ không ghi hãng, nhà thầu là nhà phân phối của MMH', it.src]);
      const k = fold(who), o = SP[ln].get(k) || { who, npp: !!npp, pk: new Set(), h: new Set(), v: 0, ex: new Set(), lv: new Set() };
      o.pk.add(p.b); o.h.add(p.id); o.v += fy; if (live) { o.lv.add(p.b); if (b - now + 1 <= 6) o.ex.add(p.b); } SP[ln].set(k, o);
    }
    RS.sort((x, y) => x[0].localeCompare(y[0], 'vi') || (y[2] ? 1 : 0) - (x[2] ? 1 : 0) || x[1].localeCompare(y[1], 'vi') || (x[14] < y[14] ? 1 : -1));
    T.sup = { head: ['Chuyên khoa', 'Nhà phân phối / nhà thầu trúng', 'NPP · đại lý đã đăng ký', 'Bệnh viện', 'Tỉnh thành', 'PIC phụ trách', 'Nhóm sản phẩm', 'Mặt hàng', 'Ký mã hiệu', 'Số lượng (cái · sợi)', 'Đơn vị tính', 'Đơn giá trúng (VND)', 'Thành tiền (VND)',
      'Số TBMT', 'Ngày phê duyệt', 'Thời gian thực hiện (tháng)', 'Nguồn thời gian', 'Hiệu lực từ', 'Hiệu lực đến', 'Còn (tháng)', 'Tình trạng', 'Doanh số MMH cả hợp đồng (USD)', 'Doanh số MMH trong FY' + FY_NOW + ' (USD)', 'Ghi chú', 'Căn cứ là hàng MANI', 'Nguồn'], rows: RS };
    for (const ln of ['surg', 'dent']) L[ln].sup = [...SP[ln].values()].sort((x, y) => y.v - x.v).slice(0, 40).map(o => { const w = o.who.slice(0, 120), sp = r => ln === 'dent' ? r[0] === 'Nha khoa' : r[0] !== 'Nha khoa', i = RS.findIndex(r => sp(r) && r[1] === w); let j = i; while (j + 1 < RS.length && sp(RS[j + 1]) && RS[j + 1][1] === w) j++;
      return [o.who.slice(0, 90), o.npp ? 1 : 0, o.pk.size, o.h.size, Math.round(o.v), o.ex.size, o.lv.size, i < 0 ? '' : 'A' + (i + 2) + ':Z' + (j + 2)]; });   // [7] = vùng dòng của nhà thầu trong tab MANI đang cung cấp ⇒ email mở thẳng
    log('MANI đang cung cấp:', RS.length, 'dòng ·', SP.surg.size, '+', SP.dent.size, 'nhà thầu'); }
  log('Doanh số 4 tầng: đã tính', L.surg.cells.length, '+', L.dent.cells.length, 'ô');
}
const SUMMARY = { revsum: REVSUM, brandSrc: globalThis.BRAND_SRC, today: TODAY, items: T.items.rows.length, fac: T.fac.rows.length, ids: T.ids.rows.length, ov: T.ov.rows, drop: DROPN, st: FROWS.reduce((m, r) => (m[r.st] = (m[r.st] || 0) + 1, m), {}),
  pr: FROWS.reduce((m, r) => (m[r.pr] = (m[r.pr] || 0) + 1, m), {}), durKnown: Object.values(PK).filter(p => p.dur).length, pk: Object.keys(PK).length, noId: Object.values(PK).filter(p => p.id.startsWith('tên:')).length,
  multiName: T.ids.rows.filter(r => r[3] > 1).length, src: Object.fromEntries(Object.entries(srcCount).map(([k, v]) => [k, [v.n, v.pk.size]])), plan: plan.length, notes: NOTE.length, auto: AUTO.length,
  nppCheck: T.npp.rows.reduce((m, r) => { const k = r[12].split(/[(:]/)[0].trim(); m[k] = (m[k] || 0) + 1; return m; }, {}),
  revFY: Object.fromEntries([FY_NOW - 1, FY_NOW, FY_NOW + 1].map(fy => ['FY' + fy, T.rev.rows.filter(r => r[1] === 'FY' + fy).reduce((a, r) => [a[0] + r[4], a[1] + r[5], a[2] + r[6]], [0, 0, 0])])) };
{ const { revsum, revFY, ov, ...pub } = SUMMARY; console.log(JSON.stringify(pub, null, 1)); }   // 22/12/2026: nhật ký Actions công khai ⇒ không in doanh số
fs.writeFileSync('work/market-summary.json', JSON.stringify(SUMMARY, null, 1));
fs.writeFileSync('work/market-top.json', JSON.stringify({ fac: T.fac.rows.slice(0, 300), top: T.top.rows.slice(0, 80), npp: T.npp.rows.slice(0, 200), drop: T.drop.rows.slice(0, 300), notes: NOTE.slice(0, 60) }));

if (MODE === 'run') {
  const ig = T.fac.head.indexOf('Ghi chú (bạn điền)'); T.fac.rows.forEach(r => { const v = old[r[r.length - 1]]; if (v) r[ig] = v; });
  const col = (t, names) => names.map(n => t.head.indexOf(n) + 1).filter(i => i > 0);
  const fmtN = (t, names) => col(t, names).map(i => [i, '#,##0']);
  const W = {
    'Cách đọc': [T.info, { widths: [170, 1000] }],
    'Tổng quan thị trường': [T.ov, { freezeCols: 1, fmt: GS.map((g, i) => [i + 2, '#,##0']), widths: [420].concat(GS.map(() => 130), [480]) }],
    'Bệnh viện × sản phẩm': [T.fac, { freezeCols: 5, fmt: fmtN(T.fac, ['Nhu cầu ước tính / năm (cái · sợi)', 'Phần hãng khác đang giữ / năm (cơ hội tăng thêm)', 'Doanh số MMH đang có (USD / năm)', 'Cơ hội / năm theo giá MMH (USD)', 'Nhu cầu / năm theo giá MMH (USD)', 'SL gói gần nhất', 'SL các gói đang hiệu lực (cộng dồn)', 'Trong đó MANI', 'SL trúng 12 tháng qua']),
      widths: [50, 120, 260, 220, 260, 110, 80, 95, 160, 110, 150, 120, 95, 70, 150, 180, 380, 200, 180, 300, 110, 260] }],
    'Doanh số theo tháng': [T.rev, { fmt: [[5, '#,##0'], [6, '#,##0'], [7, '#,##0']] }],
    'Top địa bàn': [T.top, { fmt: [[7, '#,##0'], [8, '#,##0'], [15, '#,##0']] }],
    'Đối chiếu NPP': [T.npp, { widths: [120, 240, 110, 95, 140, 80, 110, 160, 220, 140, 160, 220, 340, 95] }],
    'Mặt hàng': [T.items, { freezeCols: 2, fmt: fmtN(T.items, ['Số lượng (cái / sợi)', 'Đơn giá trúng (VND)', 'Đơn giá / cái · sợi (VND)', 'Doanh số MMH (USD, chỉ hàng MANI)', 'SL / năm (theo hiệu lực HĐ)', 'Giá trị / năm (USD)', 'Doanh số MMH / năm (USD)']) }],
    'Dòng loại khỏi kho': [T.drop, { widths: [95, 140, 260, 360, 240, 90, 100, 120, 95, 220], fmt: [[6, '#,##0'], [7, '#,##0']] }],
    'Doanh số FY theo cách chia': [T.fl, { fmt: [[6, '#,##0'], [7, '#,##0']], widths: [170, 130, 90, 190, 280, 170, 90] }],
    'Độ phủ doanh số FY': [T.cov, { fmt: [[3, '#,##0'], [4, '#,##0'], [5, '#,##0']], widths: [170, 420, 160, 110, 210] }],
    'MANI đang cung cấp': [T.sup, { freezeCols: 2, fmt: fmtN(T.sup, ['Số lượng (cái · sợi)', 'Đơn giá trúng (VND)', 'Thành tiền (VND)', 'Doanh số MMH cả hợp đồng (USD)', 'Doanh số MMH trong FY' + FY_NOW + ' (USD)']),
      widths: [95, 220, 80, 240, 110, 80, 150, 280, 120, 95, 70, 100, 115, 120, 95, 80, 150, 80, 80, 60, 110, 120, 120, 200, 200, 220] }],
    'Mã bệnh viện': [T.ids, {}] };
  const LINKS = REVSUM.links = {};   // 22/12/2026: link từng tab nguồn ⇒ email ghi "Nguồn dữ liệu" (botSum ▸ links); không ghi ID file vào kho công khai
  for (const [tab, [t, o]] of Object.entries(W)) {
    const CH = 3000; let part = 0;
    for (let i = 0; i === 0 || i < t.rows.length; i += CH) {
      const last = i + CH >= t.rows.length;
      const r = await post(Object.assign({ action: 'botMarket', op: 'write', tab, head: t.head, rows: t.rows.slice(i, i + CH), part: part++, last: last ? 1 : 0 }, last ? o : {}));
      if (!r.ok) throw new Error('Ghi ' + tab + ' lỗi: ' + r.error);
      if (last) { log('ghi', tab, r.rows, 'dòng'); if (r.url) LINKS[tab] = r.url; }
    }
  }
  if (FAURL) LINKS['Follow up by Account'] = FAURL;
  { const r = await post({ action: 'botMarket', op: 'revput', data: REVSUM }); log('Doanh số 4 tầng ⇒ máy chủ:', r.ok ? r.n + ' mảnh' : 'lỗi ' + r.error); }
  if (FOLLOW) {   // Google Sheet "Follow up thầu MMH": lượt đêm (trước 6h) xếp lại bảng, lượt ban ngày cập nhật tại chỗ
    const olds = Object.fromEntries((G.WN_PROV || []).map(p => [p[0], p[1].filter(o => o !== p[0])])), sort = new Date(Date.now() + 7 * 3600e3).getUTCHours() < 6 ? 1 : 0; let book = '';
    for (const [app, ln] of [['crm-surgical', 'surg'], ['crm-dental', 'dent']]) try {
      let j = null; for (let t = 0; t < 3; t++) { j = await (await fetch(U(app), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'fuFlwPut', key: SK(app), rows: FOLLOW[ln], olds, sort, book }), redirect: 'follow', signal: AbortSignal.timeout(330000) })).json(); if (j.ok || j.code !== 'BUSY') break; await new Promise(z => setTimeout(z, 30000)); }
      if (j.ok) { book = j.book || book; LINKS['Follow up thầu'] = LINKS['Follow up thầu'] || j.url; } log('Follow up thầu', ln + ':', j.ok ? JSON.stringify({ n: j.n, tuGoogleSheet: j.commit, trangThai: j.state, chiaSe: j.share || 'được', loiTong: j.sumErr || '' }) : 'lỗi ' + j.error);
    } catch (e) { log('Follow up thầu', ln, 'lỗi', e.message); }
  }
  { const r = await post({ action: 'botMarket', op: 'dash' }); log('Dashboard:', r.ok ? 'đã dựng' : 'lỗi ' + r.error); }   // tab Dashboard theo bộ lọc (MMH_WatchMarketDash.gs)
  if (NOTE.length) { const r = await post({ action: 'botMarket', op: 'notify', items: NOTE.slice(0, 150) }); log('báo trước / đổi nhóm ⇒ RH_Notify:', r.sent, r.error || ''); }
  for (let t = 0; t < 3; t++) {   // tự theo dõi: dùng chung khoá ghi với các luồng tải ⇒ bận thì thử lại
    const r = await post({ action: 'botMarket', op: 'autowatch', items: AUTO });
    log('tự theo dõi:', JSON.stringify({ ok: r.ok, n: r.n, added: r.added, removed: r.removed, watch: r.watch, backlog: r.backlog, err: r.error || r.targetsErr || r.backlogErr || '' }));
    if (r.ok || r.code !== 'BUSY') break; await new Promise(z => setTimeout(z, 60000));
  }
}
log('xong');
