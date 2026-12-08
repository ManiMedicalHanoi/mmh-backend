// MMH Hospital Intel — bộ cào website bệnh viện (08/12/2026). Chạy trên GitHub Actions (workflow hosp-crawl.yml); máy Claude bị chặn mạng tới web bệnh viện.
// Mỗi lượt: chọn bệnh viện (đang theo dõi + danh mục ưu tiên, lâu chưa cào nhất trước) ⇒ trang chủ (logo, giới thiệu, địa chỉ, khoa phòng)
// ⇒ trang danh mục tin ⇒ bài MỚI (chưa thấy) ⇒ trang tổ chức / đội ngũ (cào DẦN, vài trang / lượt) ⇒ research/hosp/db/<id>.json (kho riêng tư).
// Lịch sự: 1 trình duyệt, tuần tự, nghỉ ≥ 1 giây giữa 2 trang, ≤ MAXP trang / bệnh viện / lượt, tôn trọng robots.txt (nhóm User-agent: *).
// env: HOSP_ONLY (mã, cách dấu phẩy) · HOSP_N (số bệnh viện / lượt, mặc định 24) · HOSP_MIN (phút tối đa, mặc định 70) · TH_URL / TH_KEY (Training Hub, lấy danh sách theo dõi)
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { chromium } from 'playwright';
import { classify, fold } from './taxonomy.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DB = path.join(ROOT, 'research/hosp/db'); fs.mkdirSync(DB, { recursive: true });
const REG = JSON.parse(fs.readFileSync(new URL('./hospitals.json', import.meta.url))).list;
const N = +(process.env.HOSP_N || 24), MINUTES = +(process.env.HOSP_MIN || 70), MAXP = +(process.env.HOSP_MAXP || 95);
const ONLY = String(process.env.HOSP_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const T0 = Date.now(), late = () => Date.now() - T0 > MINUTES * 60e3;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

const LIST_RE = /tin[- ]?tuc|thong[- ]?bao|hoat[- ]?dong|su[- ]?kien|nghien[- ]?cuu|khoa[- ]?hoc|dao[- ]?tao|hoi[- ]?nghi|hoi[- ]?thao|dau[- ]?thau|moi[- ]?thau|chao[- ]?gia|bao[- ]?gia|mua[- ]?sam|tuyen[- ]?dung|ky[- ]?thuat|chuyen[- ]?mon|news|events?|congress|meetings?|conference|press|announcements?|updates?|hoi[- ]?vien|category|chuyen[- ]?muc|van[- ]?ban|tin[- ]?y[- ]?te/;
// trang hồ sơ (08/12/2026 v2): giới thiệu · lãnh đạo · cơ cấu ⇒ 'org'; trang từng khoa / phòng / trung tâm ⇒ 'unit'; dịch vụ · công nghệ · trang thiết bị ⇒ 'svc'.
// Lưu NGUYÊN chữ trang vào D.pages (kho riêng tư) để Claude dựng hồ sơ (tools/hosp/profile.mjs). Trang đã đọc được đọc lại sau 150 ngày.
const UNIT_T = /^(khoa|phòng|trung tâm|đơn vị|viện|bộ phận|ban|tổ)\s/i;
const UNITLIST_RE = /don[- ]?vi|cac[- ]?khoa|chuyen[- ]?khoa|khoa[- ]?phong|phong[- ]?ban|co[- ]?cau|so[- ]?do|to[- ]?chuc/;
const SVC_RE = /dich[- ]?vu|bang[- ]?gia|gia[- ]?dich[- ]?vu|cong[- ]?nghe|thiet[- ]?bi|ky[- ]?thuat[- ]?cao|ky[- ]?thuat[- ]?moi|goi[- ]?kham|chuyen[- ]?khoa[- ]?sau|may[- ]/;
const PAGE_DAYS = 150;
const ORG_RE = /gioi[- ]?thieu|ban[- ]?giam[- ]?doc|lanh[- ]?dao|so[- ]?do|co[- ]?cau|to[- ]?chuc|doi[- ]?ngu|chuyen[- ]?gia|bac[- ]?si|^khoa |\/khoa|^phong |\/phong-|trung[- ]?tam|lich[- ]?su/;
// v1.1: trang của hội / hội nghị (chương trình, đăng ký, nộp tóm tắt, triển lãm, địa điểm…) — lấy cả link ngắn trong menu
const EVT_RE = /program|programme|registration|register|abstract|exhibit|sponsor|venue|congress|annual meeting|important dates|hoi nghi|dai hoi|hoi thao|sinh hoat khoa hoc|chuong trinh|dang ky|trien lam/;
const ATT_RE = /\.(pdf|docx?|xlsx?|rar|zip|7z)($|\?)/i;
const DROP = /\.(jpg|jpeg|png|gif|webp|mp4|zip|rar|pdf|docx?|xlsx?)($|\?)|login|dang-nhap|dang-ky|lien-he|contact|javascript:|mailto:|tel:|facebook\.|youtube\.|zalo\.|tiktok\.|\/tag\/|\/search|tim-kiem|print|#$/i;
const DATE_RE = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](20\d{2})|(20\d{2})-(\d{2})-(\d{2})/;
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// v1.1 (08/12/2026): ngày kiểu tiếng Anh cho website hội / hội nghị quốc tế ("5 December 2026", "December 5, 2026", "Dec 5–8, 2026")
const isoEn = s => { s = String(s || ''); let m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(20\d{2})/i), d;
  if (m) d = [m[3], MON[m[2].toLowerCase()], m[1]]; else { m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*[-–]\s*\d{1,2})?,?\s+(20\d{2})/i); if (m) d = [m[3], MON[m[1].toLowerCase()], m[2]]; }
  if (!d) return ''; const x = `${d[0]}-${String(d[1]).padStart(2, '0')}-${String(d[2]).padStart(2, '0')}`; return x <= today ? x : ''; };
const isoOf = s => { const e = isoOf0(s); return e || isoEn(s); };
const isoOf0 = s => { const m = String(s || '').match(DATE_RE); if (!m) return ''; const d = m[4] ? `${m[4]}-${m[5]}-${m[6]}` : `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`; return d <= today ? d : ''; };
// học hàm học vị + tên người (tiếng Việt viết hoa chữ đầu, hoặc toàn chữ hoa)
const TITLE_RE = /((?:GS\.?\s*TS|PGS\.?\s*TS|TS\.?\s*BS|ThS\.?\s*BS|BS\.?\s*CK\s*II|BS\.?\s*CK\s*I|BSCKII|BSCKI|BSNT|TTƯT|TTND|ThS|TS|BS|ĐD|CN|KTV|DS)\.?(?:[\s.]*(?:BS|BSCKII|BSCKI|CKII|CKI|ThS|TS|PGS|GS|BSNT))*[\s.]+)((?:\p{Lu}[\p{Ll}]*\s?){2,5}|(?:\p{Lu}{2,}\s?){2,5})(?=[^\p{L}]|\s\p{Ll}|$)/gu;
const ROLE_RE = /(Phó Giám đốc|Giám đốc|Phó Trưởng khoa|Trưởng khoa|Phó Trưởng phòng|Trưởng phòng|Điều dưỡng trưởng|Kỹ thuật viên trưởng|Phó Viện trưởng|Viện trưởng|Phó Chủ tịch|Chủ tịch|Bí thư|Phó Trưởng trung tâm|Trưởng trung tâm|Phụ trách khoa|Phụ trách)/i;
const imgOk = u => !!u && /^https?:\/\//.test(u) && (/\.(jpe?g|png|webp|avif)(\?|$)/i.test(u) || /\/(image|img|upload|media|photo|anh)/i.test(u)) && !/\/$/.test(u);
const cleanName = s => s.replace(/\s+/g, ' ').trim().split(' ').map(w => w.length > 1 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w).join(' ');

async function raw(u) {
  try { const r = await fetch(u, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(25000) }); return { ok: r.ok, st: r.status, url: r.url, txt: await r.text() }; }
  catch (e) { return { ok: false, err: String(e.cause?.code || e.message || e).slice(0, 80) }; }
}
async function thList() {
  if (!process.env.TH_URL || !process.env.TH_KEY) return {};
  try { const r = await fetch(process.env.TH_URL + '?action=hsList&key=' + encodeURIComponent(process.env.TH_KEY), { redirect: 'follow', signal: AbortSignal.timeout(60000) }); return await r.json(); }
  catch (e) { console.log('hsList lỗi', e.message); return {}; }
}

// ── chọn bệnh viện cho lượt này ──
const TH = await thList(); const F = TH.follow || {}, SITES = TH.sites || {}, ADD = TH.add || {};
// 09/12/2026 (người dùng): CHỈ cơ sở mắt / răng hàm mặt / nha khoa — cơ sở người dùng thêm hoặc theo dõi ngoài danh mục cũng phải thuộc 2 ngành này
const CS = (() => { try { const c = {}; c.window = c; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps/hosp-portal/csyt-vn.js'), 'utf8'), c); const m = {}; for (const r of c.WM_DATA.vnCsyt.rows) m[r[0]] = r; return m; } catch { return {}; } })();
const eyeDent = (n, sp) => /^(mat|rhm|nk)$/.test(sp || '') || /mắt|răng|nha khoa|\brhm\b/i.test(n || '');
const spOf = (n, sp) => /^(mat|rhm|nk)$/.test(sp || '') ? sp : /mắt/i.test(n || '') ? 'mat' : 'rhm';
const all = REG.slice(); for (const [id, a] of Object.entries(ADD)) if (!all.some(h => h.id === id) && eyeDent(a.n, a.sp)) all.push({ id, n: a.n, p: a.p, sp: spOf(a.n, a.sp), own: 'tn', pri: 2, web: [] });
for (const h of all) { if (SITES[h.id]) h.web = [SITES[h.id].web, ...(h.web || []).filter(w => w !== SITES[h.id].web)]; h.fol = F[h.id] ? F[h.id].by : []; }
for (const id of Object.keys(F)) { const r = CS[id]; if (all.some(h => h.id === id) || !r || !eyeDent(r[1], r[3])) continue;
  all.push({ id, n: r[1], p: r[5], sp: spOf(r[1], r[3]), own: r[10], lat: r[8] || undefined, lng: r[9] || undefined, pri: 2, web: SITES[id] ? [SITES[id].web] : [], fol: F[id].by, csyt: 1 }); }
const load = id => { try { return JSON.parse(fs.readFileSync(path.join(DB, id + '.json'))); } catch { return null; } };
let pick = all.map(h => ({ h, d: load(h.id) }));
if (ONLY.length) pick = pick.filter(x => ONLY.includes(x.h.id));
else pick.sort((a, b) => ((a.d?.last || '') + '').localeCompare((b.d?.last || '') + '') || (b.h.fol.length ? 1 : 0) - (a.h.fol.length ? 1 : 0) || a.h.pri - b.h.pri);
pick = pick.slice(0, ONLY.length || N);
console.log('Lượt này:', pick.map(x => x.h.n).join(' · '));

// v1.1: dùng Chrome có sẵn trên máy GitHub (bỏ bước tải Chromium ~12 phút); không có thì Chromium của Playwright
const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch()); const ctx = await b.newContext({ locale: 'vi-VN', userAgent: UA, viewport: { width: 1366, height: 900 }, ignoreHTTPSErrors: true });
await ctx.route(/\.(mp4|webm|woff2?|ttf)(\?|$)/i, r => r.abort());
const stat = [];

// v1.1: tìm website chính thức qua DuckDuckGo (bản HTML) — bỏ báo, mạng xã hội, trang danh bạ / đặt lịch
const NOT_SITE = /facebook\.|youtube\.|tiktok\.|zalo\.|wikipedia\.|google\.|bing\.|linkedin\.|instagram\.|twitter\.|x\.com|vnexpress|dantri|tuoitre|thanhnien|vietnamnet|baomoi|laodong|nld\.com|suckhoedoisong|vtv\.vn|vov\.vn|zingnews|znews|kenh14|24h\.com|cafef|hellobacsi|youmed|bookingcare|isofhcare|medlatec|alobacsi|vinmec\.com\/vi\/tin|timdiadiem|trangvang|yellowpages|foody|batdongsan|thuvienphapluat|luatvietnam|tripadvisor|agoda|booking\.com|maps\./i;
async function findSite(h) {
  const q = h.n + (h.sp === 'qt' ? ' official website' : (h.p ? ' ' + h.p : '') + ' trang chủ'); const out = [];
  try { const r = await fetch('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q), { headers: { 'user-agent': UA, 'accept-language': h.sp === 'qt' ? 'en' : 'vi' }, signal: AbortSignal.timeout(20000) });
    const t = await r.text(); for (const m of t.matchAll(/uddg=([^&"]+)/g)) { let u = ''; try { u = decodeURIComponent(m[1]); } catch { continue; }
      if (!/^https?:\/\//.test(u) || NOT_SITE.test(u)) continue; const o = new URL(u).origin; if (!out.includes(o)) out.push(o); if (out.length >= 6) break; } }
  catch (e) { console.log('tìm website lỗi', h.n, e.message); }
  await sleep(1500); return out;
}
// trang tìm được phải nhắc tên cơ sở (≥ 2/3 số từ chính, bỏ "Bệnh viện", "Hội"…)
function nameOk(h, html) { const t = fold(String(html).replace(/<[^>]+>/g, ' ')), w = fold(h.n).replace(/\b(benh vien|hoi|viet nam|thanh pho|tinh|tp|cong ty|he thong)\b/g, ' ').split(/[^a-z0-9]+/).filter(x => x.length > 1);
  if (!w.length) return true; return w.filter(x => t.includes(x)).length >= Math.ceil(w.length * 2 / 3); }

// đọc 1 trang trong trình duyệt
const EVAL = () => {
  const abs = u => { try { return new URL(u, location.href).href; } catch { return ''; } };
  const imgOf = el => { if (!el) return ''; const i = el.querySelector('img'); if (!i) return ''; return abs(i.getAttribute('data-src') || i.getAttribute('data-lazy-src') || i.getAttribute('src') || ''); };
  const meta = n => (document.querySelector(`meta[property="${n}"],meta[name="${n}"]`) || {}).content || '';
  const A = [...document.querySelectorAll('a[href]')].map(a => {
    const box = a.closest('li,article,.item,.post,.news-item,.card,tr,.row,.col') || a.parentElement;
    return { t: (a.innerText || a.title || '').replace(/\s+/g, ' ').trim(), h: a.href.split('#')[0], nav: !!a.closest('nav,header,footer,.menu,#menu,.navbar,[class*="menu"],[class*="footer"]'),
      ctx: ((box || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 260), img: imgOf(box) };
  });
  // khối nội dung chính: phần tử có nhiều chữ trong <p> nhất (không lấy cả trang)
  let best = null, bestN = 0;
  for (const el of document.querySelectorAll('article,main,section,div')) {
    if (el.closest('nav,header,footer,aside')) continue;
    const ps = [...el.querySelectorAll(':scope > p, :scope > div > p, :scope > div > div > p, :scope > ul > li, :scope > div > ul > li, :scope > ol > li, :scope > table td, :scope > div > table td')]; const n = ps.reduce((s, p) => s + (p.innerText || '').length, 0);
    if (n > bestN) { bestN = n; best = el; }
  }
  const body = best ? best.innerText.replace(/\s+/g, ' ').trim() : '';
  // chữ giữ xuống dòng (danh sách kỹ thuật, chức năng) — cho trang hồ sơ
  const txt = best ? best.innerText.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, 9000) : '';
  const att = [...(best || document.body).querySelectorAll('a[href]')].filter(a => /\.(pdf|docx?|xlsx?|rar|zip|7z)($|\?)/i.test(a.href) || /drive\.google\.com\/file|docs\.google\.com/.test(a.href))
    .map(a => ({ t: (a.innerText || a.title || '').replace(/\s+/g, ' ').trim().slice(0, 140), u: a.href })).slice(0, 8);
  let head = '';
  if (best) { let el = best; for (let k = 0; k < 4 && el && !head; k++) { const h = el.querySelector('h1,h2'); if (h && h.innerText.trim().length > 15) head = h.innerText.trim(); el = el.parentElement; } }
  const imgs = best ? [...best.querySelectorAll('img')].map(i => abs(i.getAttribute('data-src') || i.getAttribute('src') || '')).filter(s => s && !/logo|icon|avatar|loading|blank|spacer|\.svg/i.test(s)).slice(0, 6) : [];
  // logo + đầu trang
  const lg = [...document.querySelectorAll('header img, .logo img, [class*="logo"] img, img[class*="logo"], img[alt*="logo" i], img[src*="logo" i]')].map(i => abs(i.getAttribute('src') || '')).filter(Boolean);
  const icon = (document.querySelector('link[rel="apple-touch-icon"],link[rel="icon"],link[rel="shortcut icon"]') || {}).href || '';
  // người: thẻ có học hàm / học vị + ảnh gần nhất
  const P = [];
  for (const el of document.querySelectorAll('h2,h3,h4,h5,strong,b,p,figcaption,span,td,div')) {
    if (el.children.length > 3) continue; const t = (el.innerText || '').replace(/\s+/g, ' ').trim();
    if (t.length < 8 || t.length > 260 || !/(GS|PGS|TS|ThS|BS|BSCK|TTƯT|TTND|ĐD|CN|KTV|DS)\.?\s/.test(t)) continue;
    let card = el, img = ''; for (let k = 0; k < 4 && card && !img; k++) { const ims = card.querySelectorAll('img'); if (ims.length && ims.length <= 3) img = abs(ims[0].getAttribute('data-src') || ims[0].getAttribute('src') || ''); card = card.parentElement; }
    const ctx = (card && card.innerText || '').replace(/\s+/g, ' ').slice(0, 300);
    P.push({ t, img: /logo|icon|banner/i.test(img) ? '' : img, ctx });
  }
  // ảnh lớn trên trang (băng chuyền trang chủ, ảnh cơ sở vật chất, ảnh khoa) — bỏ logo / biểu tượng / quảng cáo nhỏ
  const big = [...document.querySelectorAll('img')].filter(i => !i.closest('header,footer,nav') && (i.naturalWidth >= 560 && i.naturalHeight >= 280 || (i.width >= 560 && i.height >= 280)))
    .map(i => ({ u: abs(i.currentSrc || i.getAttribute('data-src') || i.getAttribute('src') || ''), a: (i.alt || i.title || '').replace(/\s+/g, ' ').trim().slice(0, 120), w: i.naturalWidth || i.width }))
    .filter(x => x.u && /^https?:/.test(x.u) && !/logo|icon|avatar|banner-?ads|qrcode|qr-code|\.svg|\.gif/i.test(x.u)).slice(0, 14);
  const foot = ((document.querySelector('footer') || document.body).innerText || '').replace(/[ \t]+/g, ' ').slice(0, 3000);
  return { A, title: meta('og:title') || document.title || '', head, h1: ((document.querySelector('h1') || {}).innerText || '').trim(), ogimg: abs(meta('og:image')), desc: meta('og:description') || meta('description'),
    txt, att, big, pub: meta('article:published_time') || ((document.querySelector('time[datetime]') || {}).getAttribute?.('datetime')) || '', body: body.slice(0, 6000), imgs, logo: lg[0] || '', icon,
    people: P.slice(0, 120), foot, len: (document.body.innerText || '').length, site: meta('og:site_name') };
};

for (const { h, d: old } of pick) {
  if (late()) { console.log('Hết giờ lượt — dừng.'); break; }
  const D = old || { id: h.id, posts: {}, staff: [], orgDone: [], tried: [] };
  Object.assign(D, { id: h.id, n: h.n, p: h.p, sp: h.sp, ck: h.ck || '', org: h.sp === 'hoi' ? 1 : h.sp === 'qt' ? 2 : 0, chain: h.chain || 0, ev: h.ev || null, own: h.own, pri: h.pri, lat: h.lat, lng: h.lng, fol: h.fol });
  D.err = []; const st = { id: h.id, n: h.n, pages: 0, newPosts: 0, staff: 0 };
  // 1. địa chỉ website chạy được
  let home0 = null;
  // 09/12/2026: địa chỉ đã biết là SAI cơ sở (h.bad, vd. website cá nhân trùng tên) ⇒ bỏ, kể cả địa chỉ đã lưu
  const badHost = u => { try { const x = new URL(u).hostname.replace(/^www\./, ''); return (h.bad || []).some(b => x === b || x.endsWith('.' + b)); } catch { return false; } };
  if (D.site && badHost(D.site)) { D.site = ''; D.posts = {}; D.staff = []; D.pages = {}; D.prof = {}; delete D.profAi; }
  for (const u of (D.site ? [D.site] : []).concat(h.web || []).filter(u => !badHost(u))) { const r = await raw(u); D.tried = [u + ' ' + (r.st || r.err)].concat(D.tried || []).slice(0, 8); if (r.ok && r.txt.length > 1500) { D.site = new URL(r.url).origin; home0 = r; break; } }
  // v1.1: chưa có / sai địa chỉ ⇒ tự tìm website qua công cụ tìm kiếm (≤ 1 lần / 14 ngày / cơ sở), lưu lại địa chỉ chạy được
  if (!home0 && (!D.findAt || (Date.now() - Date.parse(D.findAt)) / 864e5 > 14)) {
    D.findAt = new Date().toISOString(); const cands = await findSite(h); D.found = cands.slice(0, 5);
    for (const u of cands.filter(u => !badHost(u)).slice(0, 4)) { const r = await raw(u); D.tried = [u + ' (tìm) ' + (r.st || r.err)].concat(D.tried || []).slice(0, 8); if (r.ok && r.txt.length > 1500 && nameOk(h, r.txt)) { D.site = new URL(r.url).origin; home0 = r; break; } }
  }
  if (!D.site || !home0) { D.err.push(((h.web || []).length ? 'không vào được website (thử ' + (h.web || []).join(', ') + ')' : 'chưa tìm được website') + (D.found && D.found.length ? ' · kết quả tìm: ' + D.found.slice(0, 2).join(', ') : '')); D.last = new Date().toISOString(); D.ok = 0; fs.writeFileSync(path.join(DB, h.id + '.json'), JSON.stringify(D)); st.err = D.err[0]; stat.push(st); continue; }
  // robots.txt
  const rb = await raw(D.site + '/robots.txt');
  const star = rb.ok ? (rb.txt.split(/^User-agent:/mi).find(g => /^\s*\*\s*$/m.test(g.split('\n')[0])) || '') : '';
  const dis = [...star.matchAll(/^Disallow:\s*(\S+)/gmi)].map(m => m[1]).filter(x => x && x !== '/').map(x => new RegExp('^' + x.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')));
  const allowed = u => { try { const x = new URL(u); return !dis.some(r => r.test(x.pathname + x.search)); } catch { return false; } };
  const host = new URL(D.site).hostname.replace(/^www\./, ''), same = u => { try { return new URL(u).hostname.replace(/^www\./, '') === host; } catch { return false; } };
  const page = await ctx.newPage(); let n = 0;
  const visit = async u => {
    if (n >= MAXP || !allowed(u) || late()) return null; n++; await sleep(1100);
    for (let t = 0; t < 2; t++) {
      try { await page.goto(u, { timeout: t ? 70000 : 35000, waitUntil: t ? 'commit' : 'domcontentloaded' }); await page.waitForTimeout(t ? 6000 : 1500); return await page.evaluate(EVAL); }
      catch (e) { if (t || u !== D.site) { D.err.push(u + ' ' + String(e.message).slice(0, 70)); return null; } }
    }
    return null;
  };
  const home = await visit(D.site);
  if (!home) { D.err.push('không đọc được trang chủ'); await page.close(); D.last = new Date().toISOString(); fs.writeFileSync(path.join(DB, h.id + '.json'), JSON.stringify(D)); stat.push(st); continue; }
  // 2. hồ sơ bệnh viện
  const navA = home.A.filter(a => a.nav && a.t && a.t.length < 70 && same(a.h));
  const depts = [...new Map(navA.filter(a => /^(khoa|phòng|trung tâm|đơn vị|viện)\s/i.test(a.t)).map(a => [fold(a.t), { t: a.t.replace(/\s+/g, ' '), h: a.h }])).values()].slice(0, 80);
  const addr = (home.foot.match(/(?:Địa chỉ|Trụ sở|Đ\/c|Address)\s*:?\s*([^\n]{8,140})/i) || [])[1] || '';
  const phone = (home.foot.match(/(?:Điện thoại|Hotline|Tel|ĐT|Tổng đài)[^\d+]{0,12}([+\d][\d .()-]{7,18}\d)/i) || [])[1] || '';
  const email = (home.foot.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [])[0] || '';
  D.prof = Object.assign(D.prof || {}, { site: D.site, siteName: home.site || '', title: home.title, desc: (home.desc || '').slice(0, 400), logo: home.logo || D.prof?.logo || '', icon: home.icon, hero: imgOk(home.ogimg) ? home.ogimg : ((home.big || [])[0] || {}).u || D.prof?.hero || '', gallery: (home.big || []).filter(x => imgOk(x.u)).slice(0, 10),
    addr: addr.trim(), phone: phone.trim(), email, depts: depts.length ? depts : (D.prof?.depts || []),
    menu: [...new Map(navA.map(a => [a.h, { t: a.t, h: a.h }])).values()].slice(0, 70) });
  // 3. trang danh mục tin ⇒ bài
  const cand = new Map();
  const harvest = (pg) => { for (const a of pg.A) {
    if (!same(a.h) || DROP.test(a.h) || (a.nav && !(D.org && EVT_RE.test(fold(a.t)))) || a.t.length < (D.org ? (EVT_RE.test(fold(a.t)) ? 4 : 14) : 22) || a.t.length > 280) continue;
    const pth = new URL(a.h).pathname; if (pth.split('/').filter(Boolean).length < 1 || /\/(page|trang)\/\d+\/?$/.test(pth)) continue;
    if (!cand.has(a.h)) cand.set(a.h, { t: a.t, h: a.h, d: isoOf(a.ctx), img: a.img });
  } };
  harvest(home);
  const lists = [...new Set(home.A.filter(a => same(a.h) && !DROP.test(a.h) && a.t.length < 70 && (LIST_RE.test(fold(a.t)) || LIST_RE.test(a.h.toLowerCase()))).map(a => a.h))].slice(0, 16);
  for (const u of lists) { const pg = await visit(u); if (pg) harvest(pg); }
  const fresh = [...cand.values()].filter(c => !D.posts[c.h]).sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  const quota = old ? 18 : 32;
  for (const c of fresh.slice(0, quota)) {
    const pg = await visit(c.h); if (!pg) continue;
    let t = (pg.head || pg.title || c.t || pg.h1).replace(/\s+/g, ' ').trim();
    if (host && t.length > 40) t = t.replace(/\s*[|\-–—]\s*[^|\-–—]{3,80}$/, m => /bệnh viện|benh vien|sở y tế|bộ y tế|nha khoa|cổng thông tin/i.test(m) && t.length - m.length > 20 ? '' : m);
    if (fold(t).length < 18 || /^(bo y te|trang chu|tin tuc)$/.test(fold(t))) t = c.t;
    const d = isoOf(pg.pub) || isoOf(pg.body.slice(0, 500)) || c.d || '';
    const cl = classify(t, pg.body.slice(0, 900));
    D.posts[c.h] = { u: c.h, t: t.slice(0, 240), d, img: pg.ogimg || c.img || pg.imgs[0] || '', imgs: pg.imgs.slice(0, 4), lead: pg.body.slice(0, 1800), att: pg.att || [], seen: today, ...cl };
    st.newPosts++;
    for (const p of pg.people) for (const m of p.t.matchAll(TITLE_RE)) addStaff(D, m, p, t, c.h, 'bài viết');
  }
  // bài chỉ có tiêu đề (vượt hạn mức lượt này) — ghi nhận tiêu đề, lượt sau đọc tiếp
  // 4. hồ sơ: giới thiệu · lãnh đạo · cơ cấu (org) ⇒ danh sách khoa phòng ⇒ từng khoa (unit) ⇒ dịch vụ · công nghệ (svc). Đọc dần, trang cũ > 150 ngày đọc lại.
  // v1.1: hạng bệnh viện (theo chữ website tự ghi, vd. "Bệnh viện hạng I") — không đoán
  { const hg = (home.body + ' ' + (D.prof.about || '')).match(/(?:bệnh viện|là)\s+(?:được xếp\s+)?hạng\s+(đặc biệt|I{1,3}|[123])(?![\p{L}])/iu); if (hg) D.prof.hang = /đặc/i.test(hg[1]) ? 'Đặc biệt' : ({ 1: 'I', 2: 'II', 3: 'III' }[hg[1]] || hg[1].toUpperCase()); }
  if (!D.org) {
  D.pages = D.pages || {};
  const due = u => { const x = D.pages[u]; return !x || !x.at || (Date.now() - Date.parse(x.at)) / 864e5 > PAGE_DAYS; };
  const pool = navA.concat(home.A.filter(a => same(a.h) && a.t && a.t.length < 90)).filter(a => !DROP.test(a.h));
  const units = new Map(); for (const d of D.prof.depts || []) units.set(d.h, d.t);
  const addUnits = pg => { for (const a of pg.A) if (same(a.h) && !DROP.test(a.h) && a.t && a.t.length < 90 && UNIT_T.test(a.t) && !units.has(a.h)) units.set(a.h, a.t.replace(/\s+/g, ' ')); };
  const keep = (u, k, t, pg) => { D.pages[u] = { k, t: (t || pg.head || pg.h1 || '').replace(/\s+/g, ' ').trim().slice(0, 140), h1: (pg.head || pg.h1 || '').slice(0, 140), txt: pg.txt || pg.body, imgs: pg.imgs.slice(0, 6), big: (pg.big || []).filter(x => imgOk(x.u)).slice(0, 8),
    ppl: pg.people.slice(0, 60).map(p => ({ t: p.t, img: p.img, ctx: p.ctx.slice(0, 200) })), at: new Date().toISOString() }; };
  const ORGP = /gioi thieu|ban giam doc|lanh dao|so do|co cau|to chuc|chuc nang|nhiem vu|lich su|doi ngu|chuyen gia/;
  const orgs = [...new Map(pool.filter(a => !UNIT_T.test(a.t) && (ORGP.test(fold(a.t)) || ORG_RE.test(a.h.toLowerCase()))).map(a => [a.h, a])).values()]
    .sort((a, b) => (/giam doc|lanh dao|so do|co cau/.test(fold(b.t)) ? 1 : 0) - (/giam doc|lanh dao|so do|co cau/.test(fold(a.t)) ? 1 : 0)).filter(a => due(a.h)).slice(0, old ? 6 : 10);
  const lists2 = [...new Map(pool.filter(a => UNITLIST_RE.test(fold(a.t)) || UNITLIST_RE.test(a.h.toLowerCase())).map(a => [a.h, a])).values()].filter(a => !orgs.includes(a)).slice(0, 4);
  for (const a of orgs) {
    const pg = await visit(a.h); if (!pg) continue; keep(a.h, 'org', a.t, pg); addUnits(pg);
    const dept = (pg.head || pg.h1 || a.t).replace(/\s+/g, ' ').trim().slice(0, 120);
    for (const p of pg.people) for (const m of p.t.matchAll(TITLE_RE)) addStaff(D, m, p, dept, a.h, 'trang tổ chức');
    if (/so do|co cau/.test(fold(a.t)) && pg.imgs.length) D.prof.orgChart = pg.imgs[0];
    if (/gioi thieu|lich su/.test(fold(a.t)) && pg.body.length > 300 && !D.prof.about) D.prof.about = pg.body.slice(0, 2500);
  }
  for (const a of lists2) { if (D.pages[a.h] && !due(a.h)) continue; const pg = await visit(a.h); if (pg) { addUnits(pg); keep(a.h, 'org', a.t, pg); } }
  D.prof.units = [...units].map(([h, t]) => ({ t, h })).slice(0, 160);
  for (const [u, t] of [...units].filter(([u]) => due(u)).slice(0, old ? 14 : 24)) {
    const pg = await visit(u); if (!pg) continue; keep(u, 'unit', t, pg);
    for (const p of pg.people) for (const m of p.t.matchAll(TITLE_RE)) addStaff(D, m, p, t, u, 'trang tổ chức');
  }
  const svcs = [...new Map(pool.filter(a => (SVC_RE.test(fold(a.t)) || SVC_RE.test(a.h.toLowerCase())) && !units.has(a.h) && !D.posts[a.h]).map(a => [a.h, a])).values()].filter(a => due(a.h)).slice(0, old ? 4 : 8);
  for (const a of svcs) { const pg = await visit(a.h); if (pg) keep(a.h, 'svc', a.t, pg); }
  } // hết phần hồ sơ (hội / hội nghị không đọc khoa phòng)
  await page.close();
  st.pages = n; st.staff = D.staff.length; D.ok = 1; D.last = new Date().toISOString();
  fs.writeFileSync(path.join(DB, h.id + '.json'), JSON.stringify(D));
  stat.push(st); console.log(h.n, '·', D.site, '· trang', n, '· bài mới', st.newPosts, '· cán bộ', st.staff);
}
await b.close();
fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'work/hosp-crawl-stat.json'), JSON.stringify({ at: new Date().toISOString(), stat }, null, 1));

function addStaff(D, m, p, dept, src, kind) {
  const hv = m[1].replace(/\s+/g, ' ').trim().replace(/\.$/, ''), ten = cleanName(m[2]);
  if (ten.split(' ').length < 2) return;
  const role = (p.t.match(ROLE_RE) || p.ctx.match(ROLE_RE) || [])[1] || '';
  const k = fold(ten), x = D.staff.find(s => fold(s.ten) === k);
  const deptName = /^(khoa|phòng|trung tâm|ban|đơn vị|viện)/i.test(dept) ? dept : (kind === 'trang tổ chức' ? dept : '');
  if (x) { if (!x.img && p.img) x.img = p.img; if (!x.role && role) x.role = role; if (!x.dept && deptName) x.dept = deptName; if (kind === 'bài viết' && x.src.length < 5 && !x.src.includes(src)) x.src.push(src); return; }
  if (D.staff.length >= 600) return;
  D.staff.push({ hv, ten, role, dept: deptName, img: p.img || '', src: [src], kind, seen: today });
}
