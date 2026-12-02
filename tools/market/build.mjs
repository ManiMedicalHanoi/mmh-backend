// THỊ TRƯỜNG THẦU · NGOẠI KHOA & NHÃN KHOA — bộ dựng kho (02/12/2026, người dùng yêu cầu). Chạy trong workflow "Thị trường thầu — dựng kho".
// Nguồn (đều CHỈ ĐỌC): KQTT lịch sử 2023 → 10/2026 (Tender-Result/processed, có MÃ ĐỊNH DANH chủ đầu tư) · kết quả bot tải hằng ngày (tab "SP liên quan · Ngoại khoa & Nhãn khoa",
// chỉ dòng khớp QUY TẮC nhóm SP) · GÓI TÌM THẤY (ngày phê duyệt, thời gian thực hiện) · file thầu NPP Hùng Vĩ / iCare (winMap) · KQTT dao "Data xử lý" (kqttMap) ·
// Thông tin thầu MANI (② NPP dự, ④ đang mời thầu) · Theo dõi thầu của Sales (fuRecent) · khách CRM Surgical (customerIndex).
// Khoá bệnh viện = mã định danh chủ đầu tư muasamcong (vn + MST). Hiệu lực hợp đồng CHỈ theo số thật (hồ sơ / file NPP / Data xử lý) — không có ⇒ để trống,
// không tính hiệu lực còn lại và không tính doanh số theo tháng (người dùng chốt 02/12/2026).
// MARKET_MODE=dry ⇒ chỉ dựng + in tóm tắt + ghi work/market-*.json · run ⇒ ghi file Sheet qua tender-info botMarket (MMH_WatchMarket.gs).
import fs from 'node:fs';
import vm from 'node:vm';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const KEY = process.env.WT_BOT_KEY || '', MODE = process.env.MARKET_MODE || 'dry';
const U = k => B[k].url || ('https://script.google.com/macros/s/' + B[k].deploymentId + '/exec');
const SK = k => String(B[k].sheetId || '').slice(-8);
const TODAY = process.env.MARKET_TODAY || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
fs.mkdirSync('work', { recursive: true });

/* ── nạp hàm thuần của máy chủ (giống hệt cách so / chuẩn hoá) ── */
const G = { console };
vm.createContext(G);
for (const f of ['backends/crm-surgical/MMH_FcCore.gs', 'backends/tender-info/MMH_WatchNames.gs', 'backends/crm-surgical/MMH_Prices.gs']) vm.runInContext(fs.readFileSync(f, 'utf8'), G);
const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const nkey = s => G.wnKey_(s) || fold(s).replace(/\s+/g, '');
const showName = F => { const ns = Object.entries((F && F.names) || {}).sort((a, b) => (b[1].last || '') < (a[1].last || '') ? -1 : 1); if (!ns.length) return ''; const good = ns.find(x => nkey(x[0]).length >= 16); return (good || ns[0])[0]; };
const prov34 = s => G.wnProv_(s) || '';

/* ── gọi máy chủ ── */
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(k, q, tries = 4) {
  const url = U(k) + '?' + new URLSearchParams(q).toString();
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
const iso = v => { const s = String(v || '').trim(); let m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s))) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
  return ''; };
const durOf = v => { const s = fold(v); let m; if (!s) return 0;
  if ((m = /(\d+(?:\.\d+)?)\s*(thang|month)/.exec(s))) return Math.round(+m[1]);
  if ((m = /(\d+)\s*(ngay|day)/.exec(s))) return Math.max(1, Math.round(+m[1] / 30.4));
  if ((m = /(\d+)\s*(nam|year)/.exec(s))) return +m[1] * 12;
  if (/^\d+(\.\d+)?$/.test(s) && +s >= 1 && +s <= 60) return Math.round(+s);
  return 0; };
const addM = (d, n) => { const [y, m, dd] = d.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, dd)); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };
const monthsLeft = end => end ? Math.round(((Date.parse(end) - Date.parse(TODAY)) / 864e5 / 30.4) * 10) / 10 : '';
const mi = d => d ? (+d.slice(0, 4)) * 12 + (+d.slice(5, 7)) - 1 : 0;              // chỉ số tháng
const ms = i => String(i % 12 + 1).padStart(2, '0') + '/' + Math.floor(i / 12);
const fyOf = i => { const y = Math.floor(i / 12), m = i % 12 + 1; return (m >= 9 ? y + 1 : y) - 1959; };   // T09/2026 ⇒ FY68
const NPP_RE = [['Hùng Vĩ', /hung vi/], ['I-Care', /\bi ?-? ?care\b|\bicare\b/]];
const nppOf = s => { const b = fold(s); const m = NPP_RE.find(x => x[1].test(b)); return m ? m[0] : ''; };
const isMani = (...a) => a.some(x => /\bmani\b/i.test(fold(x)));

/* nhóm sản phẩm hiển thị */
const GRP = { 'MK-DAO': 'Dao nhãn khoa', 'MK-CHI': 'Chỉ khâu nhãn khoa', 'NG-MANIPLER': 'Ghim da (kìm đính da)', 'MK-KEP': 'Kìm vi phẫu', 'MK-MOC-BE': 'Móc mở vùng bè', 'MK-TROCAR': 'Trocar (tham khảo)' };
const grpOfCode = (code, name) => { const c = String(code || '').toUpperCase();
  if (/^M(SL|ST|SS|SP|VR|PK|CU|CD|CS|CB|RS|GL|LR|DP)\d/.test(c)) return 'MK-DAO';
  if (/^MTH/.test(c)) return 'MK-MOC-BE'; if (/^(AZ|DS)\d|^SR-1/.test(c)) return 'NG-MANIPLER'; if (/^\d{4}/.test(c)) return 'MK-CHI';
  const n = fold(name); if (/chi|suture|nylon|polypro|pga|silk|polyester/.test(n)) return 'MK-CHI'; if (/ghim|stapler|dinh da/.test(n)) return 'NG-MANIPLER';
  if (/forcep|kim vi phau|kep vi phau/.test(n)) return 'MK-KEP'; if (/hook|mo vung be/.test(n)) return 'MK-MOC-BE'; return 'MK-DAO'; };
const grpOfTag = s => { const m = /\b(MK-DAO|MK-CHI|NG-MANIPLER|MK-KEP|MK-MOC-BE|MK-TROCAR)\b/.exec(String(s || '')); return m ? m[1] : ''; };
const PACK = { 'MK-DAO': 6, 'MK-CHI': 12, 'NG-MANIPLER': 6 };
/* dòng LẪN do quy tắc từ khoá nhận nhầm (rà 02/12/2026: "Bột … bạch chỉ" vỉ 10 viên ⇒ chỉ khâu; dao mổ điện / cắt đốt ⇒ dao nhãn khoa) ⇒ bỏ khỏi kho, đếm ở tab Tổng quan thị trường */
const JUNK = { 'MK-DAO': /\b(cat dot|dot dien|mo dien|dien cuc|don cuc|luong cuc|can dao|tay dao|dao dien)\b/, 'MK-CHI': /\b(bach chi|xuyen khung|cam thao|stent|vien nang|vien nen)\b/ };
const JUNK_UNIT = /^(vi|vien|lo|chai|ong|tuyp|goi bot)\b/;
const JUNKN = {};
const junk = (g, name, unit) => { const n = fold(name), u = fold(unit); const bad = (JUNK[g] && JUNK[g].test(n)) || (g === 'MK-CHI' && JUNK_UNIT.test(u)); if (bad) JUNKN[g] = (JUNKN[g] || 0) + 1; return bad; };
const pcs = (qty, unit, g) => /hop|box|vi\b/.test(fold(unit)) && PACK[g] ? [qty * PACK[g], 'hộp × ' + PACK[g]] : [qty, ''];

/* giá MANI → NPP (VND / cái) */
const PRICE = {}; (G.FA_PRICE_ROWS || []).forEach(r => { PRICE[String(r[0]).toUpperCase()] = { kind: r[1], per: +r[4] }; });
const chiPrices = Object.values(PRICE).filter(x => x.kind === 'chi').map(x => x.per).sort((a, b) => a - b);
const CHI_MED = chiPrices.length ? chiPrices[Math.floor(chiPrices.length / 2)] : 0;
function priceOf(g, code, name) {
  const c = String(code || '').toUpperCase().replace(/\s+/g, '');
  for (const k of [c, c.replace(/[A-Z]+$/, '')]) if (k && PRICE[k]) return [PRICE[k].per, 'theo mã ' + k];
  const pre = Object.keys(PRICE).find(k => c && k.startsWith(c.slice(0, 6)) && c.length >= 5); if (pre) return [PRICE[pre].per, 'mã gần nhất ' + pre];
  if (g === 'MK-DAO') { const t = G.fcType_(code, name); const rep = G.FC.REP[t]; if (rep && PRICE[rep]) return [PRICE[rep].per, 'mã đại diện ' + rep]; return [PRICE.MSL28 ? PRICE.MSL28.per : 0, 'mã đại diện MSL28']; }
  if (g === 'MK-CHI') return [CHI_MED, 'giá trung vị chỉ khâu'];
  if (g === 'NG-MANIPLER') return [PRICE.AZ35WS ? PRICE.AZ35WS.per : 0, 'mã đại diện AZ35WS'];
  return [0, 'chưa có giá'];
}

/* PIC theo địa bàn (giống Theo dõi thầu: Viet Ha = miền Bắc → hết Đà Nẵng cũ · Khang = từ Quảng Nam cũ; Khang thêm ghim da ở Đà Nẵng cũ) */
const N_PROV = ['Hà Nội', 'Bắc Ninh', 'Quảng Ninh', 'Hải Phòng', 'Hưng Yên', 'Ninh Bình', 'Cao Bằng', 'Tuyên Quang', 'Lào Cai', 'Thái Nguyên', 'Lạng Sơn', 'Phú Thọ', 'Điện Biên', 'Lai Châu', 'Sơn La', 'Thanh Hóa', 'Nghệ An', 'Hà Tĩnh', 'Quảng Trị', 'Huế'];
const QNAM = /\b(quang nam|tam ky|hoi an|dien ban|duy xuyen|que son|thang binh|nui thanh|phu ninh|dai loc|nong son|hiep duc|tien phuoc|tra my|phuoc son|nam giang|dong giang|tay giang|chu lai)\b/;
const REGION = p => !p ? '' : N_PROV.slice(0, 15).includes(p) ? 'Miền Bắc' : ['Thanh Hóa', 'Nghệ An', 'Hà Tĩnh', 'Quảng Trị', 'Huế', 'Đà Nẵng', 'Quảng Ngãi', 'Gia Lai', 'Đắk Lắk', 'Khánh Hòa', 'Lâm Đồng'].includes(p) ? 'Miền Trung' : 'Miền Nam';
const picOf = (p, txt, g) => { if (!p) return ''; if (p === 'Đà Nẵng') return QNAM.test(' ' + fold(txt) + ' ') ? 'Khang' : (g === 'NG-MANIPLER' ? 'Khang' : 'Viet Ha'); return N_PROV.includes(p) ? 'Viet Ha' : 'Khang'; };

/* ══════════ 1. ĐỌC NGUỒN ══════════ */
if (!KEY) { console.log('Thiếu WT_BOT_KEY'); process.exit(1); }
const RAW = 'https://raw.githubusercontent.com/ManiMedicalHanoi/Tender-Result/main/processed/KQTT/';
const hist = [];
for (const f of ['KQTT_Nhan_khoa.csv', 'KQTT_Ngoai_khoa_Manipler.csv']) { const t = await (await fetch(RAW + encodeURI(f))).text(); hist.push(...csv(t)); }
log('KQTT lịch sử:', hist.length, 'dòng');
const hhPages = await pages(off => post({ action: 'botSheetRead', tab: 'SP liên quan · Ngoại khoa & Nhãn khoa', cols: '[]', off, n: 8000, re: 'MK-|NG-MANIPLER' }));
const hhHead = hhPages[0].head, hh = hhPages.flatMap(p => p.rows || []).map(r => Object.fromEntries(hhHead.map((h, i) => [h, r[i]]))).filter(r => grpOfTag(r['Cùng nhóm SP MMH (khớp quy tắc)']));
log('Kết quả bot tải (khớp quy tắc):', hh.length);
const pk = (await pages(off => post({ action: 'botMarket', op: 'pkgs', off, n: 4000 }))).flatMap(p => p.rows || []);
log('GÓI TÌM THẤY:', pk.length);
const hv = await get('tender-hungvi', { action: 'winMap', from: '202201' }), ic = await get('tender-icare', { action: 'winMap', from: '202201' });
const kq = await get('tender-hungvi', { action: 'kqttMap', from: '202201' });
const bkNpp = (await pages(off => post({ action: 'botMarket', op: 'bk', tab: 'npp', off, n: 5000 }))), bkOpen = (await pages(off => post({ action: 'botMarket', op: 'bk', tab: 'open', off, n: 5000 })));
const rowsOf = P => { const h = P[0].head || []; return P.flatMap(p => p.rows || []).map(r => Object.fromEntries(h.map((x, i) => [x, r[i]]))); };
const NPPBK = rowsOf(bkNpp), OPEN = rowsOf(bkOpen);
const fu = []; for (let off = 0; off < 2000; off += 80) { const r = await get('crm-surgical', { action: 'fuRecent', key: SK('crm-surgical'), part: 'fu', days: '400', off: String(off), n: '80' }); if (!r.ok || !r.fu) break; fu.push(...r.fu.rows); if (off + 80 >= r.fu.total) break; }
const crm = (await get('crm-surgical', { action: 'customerIndex' })).rows || [];
log('NPP HV', hv.rows.length, 'IC', ic.rows.length, '· KQ dao', kq.rows.length, '· TTMANI ②', NPPBK.length, '④', OPEN.length, '· Theo dõi thầu', fu.length, '· CRM', crm.length);

/* ══════════ 2. MÃ BỆNH VIỆN (mã định danh chủ đầu tư) ══════════ */
const FAC = {};                       // id ⇒ { id, names:{tên: {src:Set, last}}, prov, txt }
const byTb = {}, byKey = {};          // số gói ⇒ id · khoá tên|tỉnh ⇒ Set(id)
const facAdd = (id, name, src, date, prov, txt) => {
  if (!id || !name) return; const f = FAC[id] = FAC[id] || { id, names: {}, prov: '', txt: '' };
  const n = f.names[name] = f.names[name] || { src: new Set(), last: '' }; n.src.add(src); if (date > n.last) n.last = date;
  if (prov && !f.prov) f.prov = prov; if (txt && f.txt.length < 300) f.txt += ' ' + txt;
  const k = nkey(name) + '|' + (prov || ''); (byKey[k] = byKey[k] || new Set()).add(id);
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
  const b = bare(tb); let id = b && byTb[b], how = id ? 'TBMT' : '';
  if (!id) { const s = byKey[nkey(name) + '|' + (prov || '')]; if (s && s.size === 1) { id = [...s][0]; how = 'tên + tỉnh'; } }
  if (!id) { const s = nameOnly[nkey(name)]; if (s && s.size === 1 && !prov) { id = [...s][0]; how = 'tên'; } }
  if (!id) { id = 'tên:' + nkey(name) + (prov ? '|' + fold(prov).replace(/\s+/g, '') : ''); how = 'chưa có mã'; }
  if (look) return [id, how];
  if (b && !byTb[b] && !id.startsWith('tên:')) byTb[b] = id;
  facAdd(id, String(name || '').trim(), src, date, prov, txt);
  return [id, how];
}

/* ══════════ 3. GÓI THẦU ══════════ */
const PKI = {}; pk.forEach(r => { const b = bare(r[0]); if (!b) return; const o = PKI[b] = PKI[b] || {}; const d = durOf(r[6]); if (d) o.dur = d; if (iso(r[5])) o.approve = iso(r[5]); o.close = o.close || r[7]; o.open = o.open || r[8]; if (r[1] === 'tbmt') o.tbDate = iso(r[4]); if (r[1] === 'kqdt') o.kqDate = iso(r[4]); o.inv = o.inv || r[2]; o.prov = o.prov || r[3]; });
const PK = {};   // số gói ⇒ { b, id, name, prov, date, dur, durSrc, items:[], npp:{}, src }
const pkg = (b, o) => { const p = PK[b] = PK[b] || Object.assign({ b, items: [], npp: {}, srcs: new Set(), dur: 0, durSrc: '' }, o); return p; };
const setDur = (p, d, s) => { if (d > 0 && !p.dur) { p.dur = d; p.durSrc = s; } };
// a) KQTT lịch sử
for (const r of hist) {
  const g = r['nhom_sp_mmh']; if (!GRP[g] || junk(g, r['Tên thiết bị, vật tư y tế'], r['Đơn vị tính'])) continue;
  const b = bare(r['Mã TBMT']) || ('H|' + r['khoa_dong']), name = String(r['Tên CĐT']).trim(), p0 = prov34(r['Địa điểm']) || prov34(name);
  const date = iso(r['Ngày ban hành quyết định']) || iso(r['Ngày đăng tải KQLCNT']);
  const [id, how] = resolve(b, name, p0, 'KQTT lịch sử', date, r['Địa điểm']);
  const p = pkg(b, { id, how, name, prov: p0, date, txt: r['Địa điểm'] }); p.srcs.add('KQTT lịch sử');
  if (p.srcHist === undefined) p.srcHist = true;
  const [q, conv] = pcs(num(r['Khối lượng']), r['Đơn vị tính'], g);
  p.items.push({ src: 'KQTT lịch sử', g, name: r['Tên thiết bị, vật tư y tế'], code: r['Ký mã hiệu'] || r['Chủng loại (model)'], brand: r['Hãng sản xuất'] || r['Nhãn hiệu'], mani: r['hang_mani'] === 'Có',
    winner: r['Tên NT trúng thầu'], unit: r['Đơn vị tính'], qty: q, conv, price: num(r['Đơn giá trúng thầu']), method: r['Hình thức LCNT'], bidders: r['Số nhà thầu tham dự'] });
}
// b) kết quả bot tải (gói chưa có trong lịch sử)
for (const r of hh) {
  const g = grpOfTag(r['Cùng nhóm SP MMH (khớp quy tắc)']), b = bare(r['Số TBMT']); if (!b || !GRP[g] || junk(g, r['Danh mục hàng hóa'], r['Đơn vị tính'])) continue;
  if (PK[b] && PK[b].srcHist) continue;
  const I = PKI[b] || {}, name = String(r['Chủ đầu tư']).trim(), p0 = prov34(r['Tỉnh thành']) || prov34(name);
  const date = I.approve || I.kqDate || '';
  const [id, how] = resolve(b, name, p0, 'Bot tải muasamcong', date, '');
  const p = pkg(b, { id, how, name, prov: p0, date, txt: '' }); p.srcs.add('Bot tải muasamcong'); p.srcBot = true;
  const [q, conv] = pcs(num(r['Khối lượng']), r['Đơn vị tính'], g);
  p.items.push({ src: 'Bot tải muasamcong', g, name: r['Danh mục hàng hóa'], code: r['Ký mã hiệu'], brand: r['Hãng sản xuất'] || r['Nhãn hiệu'], mani: !!String(r['Hãng MANI?'] || '').trim() || isMani(r['Hãng sản xuất'], r['Nhãn hiệu']),
    winner: r['Nhà thầu trúng thầu'], unit: r['Đơn vị tính'], qty: q, conv, price: num(r['Đơn giá trúng thầu']), method: '', bidders: '' });
}
// c) KQTT dao (Data xử lý) — chỉ gói chưa có
for (const r of kq.rows) {
  const c = Object.fromEntries(kq.cols.map((k, i) => [k, r[i]])), b = bare(c.tbmt) || ('K|' + c.row);
  if (PK[b] && (PK[b].srcHist || PK[b].srcBot)) { setDur(PK[b], +c.dur || 0, 'Data xử lý'); continue; }
  if (junk('MK-DAO', c.pname, c.unit)) continue;
  const p0 = prov34(c.prov) || prov34(c.loc), date = iso(c.dec) || iso(c.pub);
  const [id, how] = resolve(b, c.buyer, p0, 'KQTT dao (Data xử lý)', date, c.loc);
  const p = pkg(b, { id, how, name: c.buyer, prov: p0, date, txt: c.loc }); p.srcs.add('KQTT dao (Data xử lý)'); p.srcKq = true;
  setDur(p, +c.dur || 0, 'Data xử lý');
  p.items.push({ src: 'KQTT dao (Data xử lý)', g: 'MK-DAO', name: c.pname, code: c.pcode, brand: c.mfr || c.brand, mani: isMani(c.mfr, c.brand), winner: '', unit: c.unit, qty: num(c.qty), conv: '', price: num(c.price), method: c.method, bidders: c.bidders });
}
// d) file thầu NPP: tham dự / kết quả của NPP, hàng MANI trúng (đúng mã, SL, hiệu lực)
for (const [npp, src] of [['Hùng Vĩ', hv], ['I-Care', ic]]) for (const r of src.rows) {
  const res = String(r.result || '').trim(); if (!res || res === 'Cancel') continue;
  const b = bare(r.tbmt) || ('N|' + npp + '|' + r.row), g = grpOfCode(r.pcode, r.tender);
  const p0 = prov34(r.city) || prov34(r.address) || prov34(r.hospital), date = iso(r.approve) || iso(r.signed);
  const [id, how] = resolve(b, r.hospital, p0, 'File thầu ' + npp, date, r.address);
  const p = pkg(b, { id, how, name: r.hospital, prov: p0, date, txt: r.address }); p.srcs.add('File thầu ' + npp);
  if (!p.date && date) p.date = date;
  if (String(r.durRaw || '').trim()) setDur(p, durOf(r.durRaw) || +r.dur || 0, 'File thầu NPP');
  const e = p.npp[npp] = p.npp[npp] || { res: '', g: new Set(), month: r.month, open: r.bidOpen };
  e.g.add(g); e.res = res === 'Win' || e.res === 'Win' ? 'Win' : res === 'Pending' || e.res === 'Pending' ? 'Pending' : 'Fail';
  if (res === 'Win') {
    p.items = p.items.filter(it => !(it.g === g && it.mani && it.src !== 'File thầu NPP'));   // hàng MANI theo file NPP (tránh cộng 2 lần)
    p.items.push({ src: 'File thầu NPP', g, name: r.wonProduct || r.pcode, code: r.wonProduct || r.pcode, brand: 'MANI', mani: true, winner: npp, unit: r.unit, qty: num(r.wonQty || r.qty), conv: '', price: num(r.wonPrice || r.price), method: '', bidders: '' });
  } else if (res === 'Pending') {
    p.offer = p.offer || []; p.offer.push({ npp, g, code: r.pcode, qty: num(r.qty), price: num(r.price), unit: r.unit });
  }
}
// thời gian thực hiện thật từ trang gói (bot) + ngày phê duyệt
for (const b of Object.keys(PK)) { const I = PKI[b]; if (!I) continue; setDur(PK[b], I.dur || 0, 'Trang gói muasamcong'); if (!PK[b].date && I.approve) PK[b].date = I.approve; }
// Thông tin thầu MANI ②: NPP của MMH dự (Hùng Vĩ / I-Care cho ngoại khoa) ⇒ bổ sung tham dự khi file NPP chưa ghi
for (const r of NPPBK) {
  const b = bare(r['Số TBMT']), npp = nppOf(r['NPP của MMH']); if (!b || !npp || !/Nhãn|Ngoại/.test(String(r['Chuyên khoa']))) continue;
  const p = PK[b]; if (!p) continue;
  const res = /trúng|win/i.test(r['Kết quả']) && !/không/i.test(r['Kết quả']) ? 'Win' : /trượt|không trúng|fail|loại/i.test(r['Kết quả']) ? 'Fail' : 'Pending';
  if (!p.npp[npp]) p.npp[npp] = { res, g: new Set(Object.keys(GRP).filter(g => p.items.some(i => i.g === g))), from: 'Thông tin thầu MANI' };
}
for (const p of Object.values(PK)) { p.end = p.date && p.dur ? addM(p.date, p.dur) : ''; }
log('Gói:', Object.keys(PK).length, '· có hiệu lực thật:', Object.values(PK).filter(p => p.dur).length, '· mã bệnh viện:', Object.keys(FAC).length);

/* đang mời thầu (Thông tin thầu MANI ④ — HSMT đã đọc, Claude xác nhận) */
const OPENBY = {};
for (const r of OPEN) {
  if (!/Nhãn|Ngoại/.test(String(r['Chuyên khoa']))) continue;
  const g = grpOfTag(r['Nhóm sản phẩm MMH']) || grpOfCode('', r['Nhóm sản phẩm MMH']); const p0 = prov34(r['Tỉnh thành']);
  const [id] = resolve(r['Số TBMT'], r['Chủ đầu tư'], p0, 'Thông tin thầu MANI', iso(r['Ngày đăng TBMT']), '');
  (OPENBY[id + '|' + g] = OPENBY[id + '|' + g] || []).push({ b: bare(r['Số TBMT']), name: r['Tên gói thầu'], close: r['Đóng thầu'], left: r['Còn (ngày)'] });
}

/* ══════════ 4. BỆNH VIỆN × NHÓM SẢN PHẨM ══════════ */
const ST = { A: 'A · Đang cung cấp', M: 'Đang mời thầu', B: 'B · Đang tham dự', C: 'C · Đã ra – trượt', D: 'D · Đã ra – không tham dự', E: 'E · Chưa ra thầu (hợp đồng đã hết)' };
const FG = {};
for (const p of Object.values(PK)) for (const g of new Set(p.items.map(i => i.g).concat(Object.values(p.npp).flatMap(e => [...e.g])))) {
  const k = p.id + '|' + g; (FG[k] = FG[k] || { id: p.id, g, pk: [] }).pk.push(p);
}
for (const k of Object.keys(OPENBY)) if (!FG[k]) { const [id, g] = k.split('|'); FG[k] = { id, g, pk: [] }; }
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
  if (/ mat /.test(t) && !/ rang ham mat /.test(t)) return 'Bệnh viện / trung tâm mắt';
  if (/ trung tam y te | ttyt /.test(t)) return 'Trung tâm y tế';
  if (/ trung uong | dai hoc | truong /.test(t)) return 'Bệnh viện trung ương · trường';
  if (/ benh vien /.test(t)) return 'Bệnh viện đa khoa · chuyên khoa';
  return 'Khác'; };
/* mức gấp theo hiệu lực còn lại (chỉ số thật) */
const LV = { NOW: '1 · Ngay', SOON: '2 · Sớm (3–6 tháng)', PREP: '3 · Chuẩn bị (6–12 tháng)', WATCH: '4 · Theo dõi (> 12 tháng)', UNK: '5 · Chưa rõ hiệu lực', BID: '6 · Chờ kết quả' };
const levelOf = (st, left) => st === 'M' || st === 'E' ? LV.NOW : st === 'B' ? LV.BID : left === '' ? LV.UNK : left <= 3 ? LV.NOW : left <= 6 ? LV.SOON : left <= 12 ? LV.PREP : LV.WATCH;
/* hành động đề xuất theo nhóm khách hàng × mức gấp × loại chủ đầu tư */
function actionOf(st, lv, type) {
  const tap = type === 'Sở Y tế · mua tập trung' ? ' Mua tập trung: làm việc với Sở Y tế / bệnh viện đầu mối và các bệnh viện dùng hàng.' : '';
  if (st === 'M') return 'Gấp: xác nhận NPP dự thầu, đối chiếu yêu cầu kỹ thuật với mã MANI, gửi báo giá cho NPP trước hạn đóng thầu.' + tap;
  if (st === 'B') return 'Theo dõi chấm thầu; sẵn sàng giải trình kỹ thuật / mẫu khi tổ chuyên gia yêu cầu.';
  if (st === 'A') return (lv === LV.NOW || lv === LV.SOON ? 'Chuẩn bị gói kế: xác nhận khoa giữ cấu hình / mã MANI, nắm thời điểm lập kế hoạch thầu.' : 'Giữ khách: thăm khoa định kỳ, kiểm tra NPP giao đủ hàng, ghi nhận phản hồi sử dụng.') + tap;
  const pre = st === 'C' ? 'Trượt gói gần nhất: tìm lý do (giá / kỹ thuật / hồ sơ) từ biên bản. ' : st === 'D' ? 'NPP không dự gói gần nhất: hỏi NPP lý do (giá, cấu hình khoá hãng khác, không biết gói). ' : 'Hợp đồng đã hết, chưa thấy gói mới: kiểm tra gói mới / tên chủ đầu tư mới. ';
  const step = lv === LV.NOW ? 'Gặp khoa + phòng vật tư ngay: giới thiệu sản phẩm, xin đưa mã MANI vào danh mục / cấu hình, gửi báo giá.'
    : lv === LV.SOON ? 'Giới thiệu sản phẩm tới chuyên môn, gửi mẫu dùng thử, chuẩn bị báo giá.'
    : lv === LV.PREP ? 'Lên kế hoạch tiếp cận: xác định người quyết định (khoa, vật tư, dược), lịch gặp.'
    : lv === LV.WATCH ? 'Theo dõi, thăm định kỳ.' : 'Xác minh thời gian thực hiện hợp đồng (hồ sơ gói / hỏi bệnh viện).';
  return pre + step + tap;
}
const DAY = 864e5, fuDate = s => { const m = /^(\d{2})-(\d{2})/.exec(String(s || '')); if (!m) return ''; const y = +TODAY.slice(0, 4); let d = y + '-' + m[1] + '-' + m[2]; if (d > TODAY) d = (y - 1) + '-' + m[1] + '-' + m[2]; return d; };
const FROWS = [];
for (const f of Object.values(FG)) {
  const its = f.pk.flatMap(p => p.items.filter(i => i.g === f.g).map(i => Object.assign({ p }, i)));
  const pks = [...new Set(f.pk)].sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
  const active = pks.filter(p => p.end && p.end >= TODAY);
  const actMani = active.filter(p => p.items.some(i => i.g === f.g && i.mani));
  const pend = pks.filter(p => Object.values(p.npp).some(e => e.res === 'Pending' && e.g.has(f.g)));
  const open = (OPENBY[f.id + '|' + f.g] || []).filter(o => !pks.some(p => p.b === o.b && p.items.length));
  const last = pks.find(p => p.items.some(i => i.g === f.g));
  let st = 'E', why = '';
  if (actMani.length) st = 'A';
  else if (pend.length) st = 'B';
  else if (open.length) st = 'M';
  else if (last) {
    const lastMani = last.items.some(i => i.g === f.g && i.mani), npps = Object.values(last.npp).filter(e => e.g.has(f.g));
    if (last.end && last.end < TODAY) { st = 'E'; why = 'hợp đồng gói gần nhất hết ' + last.end; }
    else if (lastMani) { st = 'A'; why = last.end ? '' : 'MANI trúng gói gần nhất · chưa rõ hiệu lực'; }
    else { st = npps.length ? 'C' : 'D'; if (!last.end) why = 'chưa rõ hiệu lực gói gần nhất'; }
  }
  const holder = last ? [...new Set(last.items.filter(i => i.g === f.g).map(i => (i.mani ? 'MANI' : (i.brand || '?'))))].join(', ') : '';
  const winner = last ? [...new Set(last.items.filter(i => i.g === f.g).map(i => i.winner).filter(Boolean))].join(', ') : '';
  const qAct = active.reduce((a, p) => a + p.items.filter(i => i.g === f.g).reduce((s, i) => s + i.qty, 0), 0);
  const qMani = actMani.reduce((a, p) => a + p.items.filter(i => i.g === f.g && i.mani).reduce((s, i) => s + i.qty, 0), 0);
  const y1 = addM(TODAY, -11).slice(0, 10);
  const q12 = its.filter(i => i.p.date && i.p.date >= y1).reduce((a, i) => a + i.qty, 0);
  const qLast = last ? last.items.filter(i => i.g === f.g).reduce((a, i) => a + i.qty, 0) : 0;
  const endMin = active.length ? active.map(p => p.end).sort()[0] : (last && last.end) || '';
  const left = endMin ? monthsLeft(endMin) : '';
  const hist = { win: 0, lose: 0, bid: 0 }; pks.forEach(p => Object.values(p.npp).forEach(e => { if (!e.g.has(f.g)) return; hist.bid++; if (e.res === 'Win') hist.win++; else if (e.res === 'Fail') hist.lose++; }));
  const [pr] = priceOf(f.g, last && last.items.find(i => i.g === f.g) ? last.items.find(i => i.g === f.g).code : '', '');
  const perYear = active.length && active.every(p => p.dur) ? active.reduce((a, p) => a + p.items.filter(i => i.g === f.g).reduce((s, i) => s + i.qty / p.dur * 12, 0), 0) : '';
  /* nhu cầu / năm: HĐ đang chạy (SL ÷ thời gian thực hiện × 12) ⇒ gói gần nhất có thời gian thật ⇒ SL trúng 12 tháng qua ⇒ SL gói gần nhất */
  let need = perYear, needSrc = perYear !== '' ? 'theo hợp đồng đang chạy' : '';
  if (need === '' && last && last.dur) { need = qLast / last.dur * 12; needSrc = 'theo gói gần nhất'; }
  if (need === '' && q12) { need = q12; needSrc = 'SL trúng 12 tháng qua'; }
  if (need === '') { need = qLast; needSrc = 'SL gói gần nhất (chưa rõ thời gian)'; }
  const lv = levelOf(st, left);
  const fuR = FUBY[f.id + '|' + f.g], fuD = fuR ? fuDate(fuR[0]) : '';
  const fuAge = fuD ? Math.round((Date.parse(TODAY) - Date.parse(fuD)) / DAY) : '';
  const F = FAC[f.id] || { names: {}, prov: '' }, nm = [showName(F)];
  const prov = F.prov || (last && last.prov) || '';
  const type = ownerType(nm[0]);
  FROWS.push({ id: f.id, name: nm ? nm[0] : '', prov, region: REGION(prov), pic: picOf(prov, (F.txt || '') + ' ' + (nm ? nm[0] : ''), f.g), g: f.g, st, why, type, lv, need: Math.round(need || 0), needSrc,
    size: Math.round((need || 0) * (pr || 0) / 1e6), act: actionOf(st, lv, type), fuAge,
    flag: (lv === LV.NOW || lv === LV.SOON) && st !== 'B' && st !== 'M' && !(fuAge !== '' && fuAge <= 30) ? 'Chưa có cập nhật của Sales trong 30 ngày' : '',
    holder, winner, nPk: pks.length, last: last ? last.date : '', lastB: last ? last.b : '', qLast, qAct, qMani, q12, perYear, dur: last ? last.dur : '', end: endMin, left,
    bid: hist.bid, win: hist.win, lose: hist.lose, open: open.map(o => o.b + ' (đóng ' + o.close + ')').join('; '), pend: pend.map(p => p.b).join(', '),
    fu: fuR ? fuR[6] + ' · ' + String(fuR[0]).slice(0, 5).split('-').reverse().join('/') + ' · ' + fuR[1] : '', price: pr });
}
FROWS.sort((a, b) => (a.st === 'M' ? 0 : 1) - (b.st === 'M' ? 0 : 1) || (a.lv < b.lv ? -1 : a.lv > b.lv ? 1 : 0) || b.size - a.size || b.need - a.need);
log('Bệnh viện × nhóm SP:', FROWS.length, Object.entries(FROWS.reduce((m, r) => (m[r.st] = (m[r.st] || 0) + 1, m), {})).map(x => x.join(' ')).join(' · '));

/* ══════════ 5. DOANH SỐ THEO THÁNG (FY67 → FY69, chỉ gói có hiệu lực thật) ══════════ */
const M0 = mi('2025-09-01'), M1 = mi('2028-08-01'), REV = {}, LATEST = {};
for (const f of Object.values(FG)) { const l = [...f.pk].filter(p => p.items.some(i => i.g === f.g)).sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1)[0]; if (l) LATEST[f.id + '|' + f.g] = l.b; }
const addRev = (k, g, m, v) => { if (m < M0 || m > M1 || !v) return; const x = REV[m] = REV[m] || {}; const y = x[g] = x[g] || { sure: 0, bid: 0, opp: 0 }; y[k] += v; };
for (const p of Object.values(PK)) {
  if (!p.dur || !p.date) continue;
  const a = mi(p.date), b = a + p.dur - 1;
  for (const it of p.items) {
    const [pr] = priceOf(it.g, it.code, it.name); if (!pr) continue;
    const per = it.qty / p.dur * pr;
    if (it.mani) for (let m = a; m <= b; m++) addRev('sure', it.g, m, per);
    else if (LATEST[p.id + '|' + it.g] === p.b) for (let m = b + 1; m <= Math.min(M1, b + p.dur); m++) addRev('opp', it.g, m, per);   // hợp đồng đối thủ hết ⇒ cơ hội gói kế (cùng SL / tháng, nếu MANI trúng)
  }
  for (const o of p.offer || []) {   // NPP đang dự: nếu trúng, bắt đầu tháng sau mở thầu
    const [pr] = priceOf(o.g, o.code, ''); if (!pr) continue;
    const s = mi(TODAY) + 1; for (let m = s; m < s + p.dur; m++) addRev('bid', o.g, m, o.qty / p.dur * pr);
  }
}

/* ══════════ 6. GHI ══════════ */
const g2 = g => GRP[g] || g;
const T = {};
T.items = { head: ['Mã bệnh viện', 'Bệnh viện (tên mới nhất)', 'Tên trong nguồn', 'Tỉnh thành', 'Miền', 'PIC phụ trách', 'Nhóm sản phẩm', 'Số TBMT', 'Ngày phê duyệt / quyết định', 'Thời gian thực hiện (tháng)', 'Nguồn thời gian', 'Hiệu lực đến', 'Còn (tháng)',
  'Danh mục hàng hóa', 'Ký mã hiệu', 'Hãng', 'Hàng MANI?', 'Nhà thầu trúng', 'NPP của MMH', 'Đơn vị tính', 'Số lượng (cái / sợi)', 'Quy đổi', 'Đơn giá trúng (VND)', 'Giá MANI → NPP (VND / cái)', 'Doanh số MMH quy đổi (VND)', 'Nguồn', 'Cách nhận mã bệnh viện'], rows: [] };
for (const p of Object.values(PK)) for (const it of p.items) {
  const nm = [showName(FAC[p.id])];
  const [pr] = priceOf(it.g, it.code, it.name);
  T.items.rows.push([p.id.startsWith('tên:') ? '' : p.id, nm ? nm[0] : p.name, p.name, p.prov, REGION(p.prov), picOf(p.prov, (p.txt || '') + ' ' + p.name, it.g), g2(it.g), p.b.replace(/^[HKN]\|.*/, ''), p.date, p.dur || '', p.durSrc, p.end, p.end ? monthsLeft(p.end) : '',
    String(it.name || '').slice(0, 200), String(it.code || '').slice(0, 80), String(it.brand || '').slice(0, 80), it.mani ? 'MANI' : '', String(it.winner || '').slice(0, 120), nppOf(it.winner) || (it.src === 'File thầu NPP' ? it.winner : ''), it.unit, it.qty, it.conv, it.price || '', pr || '', pr ? Math.round(it.qty * pr) : '', it.src, p.how]);
}
T.items.rows.sort((a, b) => (b[8] || '') < (a[8] || '') ? -1 : 1);
T.fac = { head: ['Thứ tự', 'Mức gấp', 'Nhóm khách hàng', 'Bệnh viện', 'Nhóm sản phẩm', 'Còn (tháng)', 'Hiệu lực đến (sớm nhất)', 'Nhu cầu / năm (cái · sợi)', 'Cách tính nhu cầu', 'Quy mô / năm nếu MANI giành được (triệu đ)',
  'Hãng đang giữ (gói gần nhất)', 'Nhà thầu trúng (gói gần nhất)', 'Hành động đề xuất', 'Theo dõi thầu của Sales (bước · ngày · người)', 'Cần chú ý', 'Loại chủ đầu tư', 'Tỉnh thành', 'Miền', 'PIC phụ trách', 'Mã bệnh viện', 'Ghi chú nhóm',
  'Ngày gói gần nhất', 'Số TBMT gần nhất', 'SL gói gần nhất', 'SL các gói đang hiệu lực (cộng dồn)', 'Trong đó MANI', 'SL trúng 12 tháng qua', 'Thời gian thực hiện (tháng)',
  'NPP MMH đã dự (lần)', 'Trúng', 'Trượt', 'Đang mời thầu', 'NPP đang dự (TBMT)', 'Giá MANI → NPP (VND / cái)', 'Số gói đã thấy', 'Ghi chú (bạn điền)', 'Khoá dòng'], rows: [] };
let rank = 0;
for (const r of FROWS) T.fac.rows.push([++rank, r.lv, ST[r.st], r.name, g2(r.g), r.left, r.end, r.need || '', r.needSrc, r.size || '', r.holder, r.winner.slice(0, 160), r.act, r.fu || 'Chưa có', r.flag, r.type, r.prov, r.region, r.pic, r.id.startsWith('tên:') ? '' : r.id, r.why,
  r.last, r.lastB.replace(/^[HKN]\|.*/, ''), r.qLast, r.qAct || '', r.qMani || '', r.q12 || '', r.dur || '', r.bid || '', r.win || '', r.lose || '', r.open, r.pend, r.price || '', r.nPk, '', r.id + '|' + r.g]);
T.rev = { head: ['Tháng', 'FY', 'Nhóm sản phẩm', 'Chắc chắn — MANI đang cung cấp (VND)', 'Nếu trúng — NPP đang dự (VND)', 'Cơ hội — hợp đồng hãng khác hết hạn (VND)'], rows: [] };
for (let m = M0; m <= M1; m++) for (const g of Object.keys(GRP)) { const v = (REV[m] || {})[g]; if (!v) continue; T.rev.rows.push([ms(m), 'FY' + fyOf(m), g2(g), Math.round(v.sure), Math.round(v.bid), Math.round(v.opp)]); }
T.top = { head: ['Tỉnh thành', 'Miền', 'PIC phụ trách', 'Nhóm sản phẩm', 'Số bệnh viện', 'SL trúng 12 tháng qua', 'Trong đó MANI (gói đang hiệu lực)', 'Đang cung cấp', 'Đang mời thầu / tham dự', 'Trượt / không tham dự', 'Chưa ra thầu', 'Hết hiệu lực ≤ 6 tháng', 'Quy mô cơ hội gấp / năm (triệu đ)'], rows: [] };
const TP = {}; for (const r of FROWS) { const k = r.prov + '|' + r.g, x = TP[k] = TP[k] || { prov: r.prov, g: r.g, region: r.region, pic: r.pic, n: 0, q12: 0, qm: 0, A: 0, BM: 0, CD: 0, E: 0, soon: 0, score: 0 };
  x.n++; x.q12 += r.q12; x.qm += r.qMani; x[r.st === 'A' ? 'A' : r.st === 'B' || r.st === 'M' ? 'BM' : r.st === 'E' ? 'E' : 'CD']++; if (r.left !== '' && r.left >= 0 && r.left <= 6) x.soon++; if ((r.lv === LV.NOW || r.lv === LV.SOON) && 'CDE'.indexOf(r.st) >= 0) x.score += r.size; }
Object.values(TP).sort((a, b) => b.score - a.score).forEach(x => T.top.rows.push([x.prov || '(chưa rõ tỉnh)', x.region, x.pic, g2(x.g), x.n, x.q12, x.qm, x.A, x.BM, x.CD, x.E, x.soon, x.score]));
T.ov = { head: ['Nhóm sản phẩm', 'Bệnh viện có mua (từ 2023)', 'Bệnh viện mua trong 12 tháng', 'SL trúng 12 tháng (cái · sợi)', 'Trong đó MANI', 'Thị phần MANI 12 tháng', 'Quy mô thị trường / năm theo giá MANI → NPP (triệu đ)',
  'A · Đang cung cấp', 'Đang mời thầu', 'B · Đang tham dự', 'C · Trượt', 'D · Không tham dự', 'E · Chưa ra thầu', 'Cần làm ngay (bệnh viện)', 'Sớm 3–6 tháng (bệnh viện)', 'Chưa rõ hiệu lực (bệnh viện)',
  'FY68 chắc chắn (triệu đ)', 'FY68 nếu trúng (triệu đ)', 'FY68 cơ hội (triệu đ)', 'Dòng bỏ do nhận nhầm'], rows: [] };
{ const y1 = addM(TODAY, -11).slice(0, 10);
  for (const g of Object.keys(GRP)) {
    const F = FROWS.filter(r => r.g === g); if (!F.length) continue;
    const its = Object.values(PK).flatMap(p => p.date >= y1 ? p.items.filter(i => i.g === g) : []);
    const q = its.reduce((a, i) => a + i.qty, 0), qm = its.filter(i => i.mani).reduce((a, i) => a + i.qty, 0);
    const c = k => F.filter(r => r.st === k).length, R = T.rev.rows.filter(r => r[1] === 'FY68' && r[2] === g2(g)), sm = k => Math.round(R.reduce((a, r) => a + r[k], 0) / 1e6);
    T.ov.rows.push([g2(g), F.length, F.filter(r => r.q12 > 0).length, q, qm, q ? Math.round(qm / q * 1000) / 10 + '%' : '', Math.round(F.reduce((a, r) => a + (r.size || 0), 0)),
      c('A'), c('M'), c('B'), c('C'), c('D'), c('E'), F.filter(r => r.lv === LV.NOW && r.st !== 'B').length, F.filter(r => r.lv === LV.SOON).length, F.filter(r => r.lv === LV.UNK).length,
      sm(3), sm(4), sm(5), JUNKN[g] || 0]);
  } }
T.ids = { head: ['Mã bệnh viện (muasamcong)', 'Tên mới nhất', 'Tỉnh thành', 'Số cách viết', 'Các cách viết · nguồn', 'Mã khách CRM Surgical', 'Tên trong CRM', 'PIC CRM'], rows: [] };
const crmBy = {}; for (const c of crm) { const p0 = prov34(c.province); const s = byKey[nkey(c.name) + '|' + p0] || nameOnly[nkey(c.name)]; if (s && s.size === 1) { const id = [...s][0]; (crmBy[id] = crmBy[id] || []).push(c); } }
for (const F of Object.values(FAC)) {
  const ns = Object.entries(F.names).sort((a, b) => (b[1].last || '') < (a[1].last || '') ? -1 : 1), c = crmBy[F.id] || [];
  T.ids.rows.push([F.id.startsWith('tên:') ? '(chưa có mã)' : F.id, showName(F), F.prov, ns.length, ns.map(([n, o]) => n + ' · ' + [...o.src].join(', ')).join('\n').slice(0, 2000), c.map(x => x.code).join(', '), c.map(x => x.name).join(' | '), [...new Set(c.map(x => x.pic))].join(', ')]);
}
T.ids.rows.sort((a, b) => b[3] - a[3]);
T.info = { head: ['Mục', 'Nội dung'], rows: [
  ['Cập nhật', 'Dựng lại tự động mỗi đêm (GitHub ▸ Thị trường thầu — dựng kho). Lần này: ' + new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') + ' · ngày tính hiệu lực: ' + TODAY],
  ['Phạm vi', 'Cả nước, mọi hãng: dao nhãn khoa, chỉ khâu nhãn khoa, ghim da (kìm đính da), kìm vi phẫu, móc mở vùng bè; trocar để tham khảo. Mặt hàng được nhận theo quy tắc nhóm sản phẩm MMH (Tender-Result/rules/kqtt_rules.csv).'],
  ['Nguồn', 'KQTT lịch sử muasamcong 2023 → 10/2026 · kết quả bot tải hằng ngày · file thầu NPP Hùng Vĩ / iCare · KQTT dao (Data xử lý) · Thông tin thầu MANI · Theo dõi thầu của Sales. Gói trùng số TBMT chỉ tính 1 lần; hàng MANI của gói NPP trúng lấy theo file NPP.'],
  ['Mã bệnh viện', 'Mã định danh chủ đầu tư trên muasamcong (vn + mã số thuế), không đổi khi đổi tên. Gói không nối được mã ⇒ để trống (nhận theo tên + tỉnh). Tab "Mã bệnh viện" liệt kê mọi cách viết của cùng 1 bệnh viện.'],
  ['Hiệu lực', 'Chỉ theo số thật: thời gian thực hiện trên trang gói muasamcong, file thầu NPP, Data xử lý. Không có ⇒ để trống, không tính "còn bao nhiêu tháng" và không tính doanh số theo tháng.'],
  ['Nhóm khách hàng', 'A Đang cung cấp: MANI / NPP của MMH trúng, hợp đồng còn hiệu lực (nhiều gói cùng sản phẩm ⇒ cộng dồn). Đang mời thầu: có TBMT mà danh mục hàng hóa có sản phẩm đó. B Đang tham dự: NPP của MMH đã dự, chờ kết quả. C Đã ra – trượt. D Đã ra – không tham dự: hãng khác trúng, NPP của MMH không dự. E Chưa ra thầu: hợp đồng gói gần nhất đã hết, chưa có gói mới.'],
  ['Thứ tự ưu tiên', 'Đang mời thầu trước ⇒ Mức gấp (1 Ngay: hợp đồng đã hết hoặc còn ≤ 3 tháng · 2 Sớm: 3–6 tháng · 3 Chuẩn bị: 6–12 tháng · 4 Theo dõi: > 12 tháng · 5 Chưa rõ hiệu lực · 6 Chờ kết quả) ⇒ Quy mô / năm lớn trước.'],
  ['Quy mô / năm', 'Nhu cầu / năm × giá MANI → NPP (triệu đ) = doanh số MMH mỗi năm NẾU MANI giành được toàn bộ phần này. Nhu cầu / năm = SL hợp đồng đang chạy ÷ thời gian thực hiện × 12; không có thì gói gần nhất, SL trúng 12 tháng qua, SL gói gần nhất (cột "Cách tính nhu cầu").'],
  ['Hành động đề xuất', 'Theo nhóm khách hàng × mức gấp × loại chủ đầu tư (Sở Y tế mua tập trung, bệnh viện mắt, trung tâm y tế…). Cột "Cần chú ý" = mức Ngay / Sớm mà Sales chưa cập nhật Theo dõi thầu trong 30 ngày.'],
  ['Dòng bỏ', 'Dòng quy tắc từ khoá nhận nhầm bị bỏ khỏi kho (vd. thuốc có vị "bạch chỉ" bị nhận là chỉ khâu, dao mổ điện / cắt đốt bị nhận là dao nhãn khoa) — số dòng bỏ ở tab Tổng quan thị trường.'],
  ['Giá', 'Giá MANI → NPP theo mã (bảng giá đại lý). Hàng hãng khác: mã MANI đại diện cùng loại (dao), giá trung vị (chỉ khâu), AZ35WS (ghim da). Kìm vi phẫu, móc mở vùng bè: chưa có giá.'],
  ['Không sửa tay', 'Các tab tự dựng lại mỗi đêm. Cột "Ghi chú (bạn điền)" ở tab Bệnh viện × sản phẩm được giữ theo khoá dòng.']] };

const sum = { today: TODAY, items: T.items.rows.length, fac: T.fac.rows.length, ids: T.ids.rows.length, ov: T.ov.rows, junk: JUNKN, st: FROWS.reduce((m, r) => (m[r.st] = (m[r.st] || 0) + 1, m), {}),
  durKnown: Object.values(PK).filter(p => p.dur).length, pk: Object.keys(PK).length, noId: Object.values(PK).filter(p => p.id.startsWith('tên:')).length,
  multiName: T.ids.rows.filter(r => r[3] > 1).length,
  revFY: Object.fromEntries(['FY67', 'FY68', 'FY69'].map(fy => [fy, T.rev.rows.filter(r => r[1] === fy).reduce((a, r) => [a[0] + r[3], a[1] + r[4], a[2] + r[5]], [0, 0, 0])])) };
console.log(JSON.stringify(sum, null, 1));
fs.writeFileSync('work/market-summary.json', JSON.stringify(sum, null, 1));
fs.writeFileSync('work/market-top.json', JSON.stringify({ fac: T.fac.rows.slice(0, 300), top: T.top.rows.slice(0, 80), ids: T.ids.rows.filter(r => r[3] > 1).slice(0, 200) }));

if (MODE === 'run') {
  // giữ cột "bạn điền"
  const old = {}; try { const P = await pages(off => post({ action: 'botMarket', op: 'read', tab: 'Bệnh viện × sản phẩm', off, n: 5000 })); const h = P[0].head || [], ik = h.indexOf('Khoá dòng'), ig = h.indexOf('Ghi chú (bạn điền)');
    if (ik >= 0 && ig >= 0) P.flatMap(p => p.rows || []).forEach(r => { if (r[ig]) old[r[ik]] = r[ig]; }); } catch (e) { log('đọc ghi chú cũ lỗi', e.message); }
  const ig = T.fac.head.indexOf('Ghi chú (bạn điền)'); T.fac.rows.forEach(r => { const v = old[r[r.length - 1]]; if (v) r[ig] = v; });
  const W = { 'Cách đọc': [T.info, { widths: [160, 900] }], 'Tổng quan thị trường': [T.ov, { fmt: [[4, '#,##0'], [5, '#,##0'], [7, '#,##0'], [17, '#,##0'], [18, '#,##0'], [19, '#,##0']] }],
    'Bệnh viện × sản phẩm': [T.fac, { freezeCols: 5, fmt: [[8, '#,##0'], [10, '#,##0'], [24, '#,##0'], [25, '#,##0'], [26, '#,##0'], [27, '#,##0'], [34, '#,##0']], widths: [55, 120, 150, 260, 140, 70, 95, 95, 150, 110, 160, 180, 420, 220, 200] }],
    'Doanh số theo tháng': [T.rev, { fmt: [[4, '#,##0'], [5, '#,##0'], [6, '#,##0']] }], 'Top địa bàn': [T.top, { fmt: [[6, '#,##0'], [7, '#,##0'], [13, '#,##0']] }],
    'Mặt hàng': [T.items, { freezeCols: 2, fmt: [[21, '#,##0'], [23, '#,##0'], [24, '#,##0'], [25, '#,##0']] }], 'Mã bệnh viện': [T.ids, {}] };
  for (const [tab, [t, o]] of Object.entries(W)) {
    const CH = 3000; let part = 0;
    for (let i = 0; i === 0 || i < t.rows.length; i += CH) {
      const last = i + CH >= t.rows.length;
      const r = await post(Object.assign({ action: 'botMarket', op: 'write', tab, head: t.head, rows: t.rows.slice(i, i + CH), part: part++, last: last ? 1 : 0 }, last ? o : {}));
      if (!r.ok) throw new Error('Ghi ' + tab + ' lỗi: ' + r.error);
      if (last) log('ghi', tab, r.rows, 'dòng', r.url);
    }
  }
}
log('xong');
