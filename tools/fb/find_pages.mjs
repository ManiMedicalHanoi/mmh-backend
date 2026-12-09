// FB Pulse — dò trang Facebook chính thức của bệnh viện / chuỗi / khoa / hội (nhãn khoa · nha khoa).
// Chạy trên GitHub Actions (workflow fb-pages.yml). Thứ tự: link Facebook gắn trên website chính thức (chắc chắn là trang thật)
// ⇒ tìm trên web (DuckDuckGo) khi website không gắn. Mỗi trang tìm được kiểm lại bằng thẻ og: (tên trang, số người theo dõi).
// Ra: research/fb/pages_found.json + .md (kho riêng tư).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'research', 'fb');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const ONLY = (process.env.FB_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
const SET = process.env.FB_SET || 'all';   // all | brands (hãng đối thủ + sàn nha khoa, tools/fb/brands.json) | hosp (bệnh viện / hội)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

// ---------- danh sách cơ sở ----------
const H = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/hosp/hospitals.json'), 'utf8')).list;
const X = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/fb/extra.json'), 'utf8')).list;
const fieldOf = (n, sp) => sp === 'mat' ? 'mat' : sp === 'rhm' ? 'nha' : /mắt|nhãn|ophthal|glaucoma|retina|cataract|refractive|vitreo|eye/i.test(n) ? 'mat' : 'nha';
const catOf = h => h.sp === 'hoi' ? 'hoi' : h.sp === 'qt' ? 'qt' : /^M_NK|^M_MATSG/.test(h.id) ? 'chuoi' : h.own === 'tn' ? 'bv_tu_nhan' : 'bv_cong_lap';
const site = id => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'research/hosp/db', id + '.json'), 'utf8')).site || ''; } catch { return ''; } };
let all = H.map(h => ({ id: h.id, n: h.n, p: h.p || '', field: fieldOf(h.n, h.sp), cat: catOf(h), own: h.own || '', country: h.sp === 'qt' ? 'Quốc tế' : 'Việt Nam',
  web: [...new Set([site(h.id), ...(h.web || [])].filter(Boolean))] }))
  .concat(X.map(x => ({ ...x, country: x.country || 'Việt Nam', web: x.web || [] })));
// 09/12/2026: hãng đối thủ + sàn nha khoa. Hãng có "vn" ⇒ thêm 1 lượt tìm trang Việt Nam của hãng (id + "_VN").
const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/fb/brands.json'), 'utf8')).list;
const BR = [];
for (const x of B) {
  BR.push({ ...x, p: '', country: x.country || 'Việt Nam', web: x.web || [] });
  if (x.vn) BR.push({ ...x, id: x.id + '_VN', n: x.n + ' Việt Nam', q: x.vn, p: '', country: 'Việt Nam', web: [] });
}
all = SET === 'brands' ? BR : SET === 'hosp' ? all : all.concat(BR);
if (ONLY.length) all = all.filter(h => ONLY.includes(h.id));

// ---------- chuẩn hoá link Facebook ----------
const BAD = /\/(sharer|share|dialog|plugins|tr|login|policies|privacy|help|watch|events|hashtag|story\.php|permalink\.php|photo|photos|videos|posts|reel|reels|marketplace|gaming|ads|business|pages\/create|legal|terms|about|l\.php)\b|facebook\.com\/?$/i;
function normFb(u) {
  u = String(u || '').trim().replace(/&amp;/g, '&');
  try { const m = u.match(/[?&]href=([^&]+)/); if (/plugins\//.test(u) && m) u = decodeURIComponent(m[1]); } catch {}
  u = u.replace(/^\/\//, 'https://').replace(/^http:/, 'https:');
  if (!/^(https:\/\/)?((www|m|web|vi-vn|business)\.)?(facebook\.com|fb\.com|fb\.me)\//i.test(u.replace(/^https:\/\//, ''))) return '';
  let x; try { x = new URL(u.startsWith('http') ? u : 'https://' + u); } catch { return ''; }
  let p = x.pathname.replace(/\/+$/, '');
  if (/profile\.php/.test(p)) { const id = x.searchParams.get('id'); return id ? 'https://www.facebook.com/profile.php?id=' + id : ''; }
  const seg = p.split('/').filter(Boolean);
  if (!seg.length) return '';
  if (seg[0] === 'groups' && seg[1]) return 'https://www.facebook.com/groups/' + seg[1];
  if (seg[0] === 'pages' && seg.length >= 3) return 'https://www.facebook.com/' + seg.slice(1, 3).join('/');
  if (seg[0] === 'p' && seg[1]) return 'https://www.facebook.com/p/' + seg[1];
  const s0 = seg[0];
  if (BAD.test('/' + s0 + '/') || /^(sharer|share|dialog|plugins|tr|login|watch|hashtag|people|search|home\.php|l\.php|\d+$)/i.test(s0) && !/^\d{6,}$/.test(s0)) return '';
  return 'https://www.facebook.com/' + s0;
}

// ---------- 1. website chính thức ----------
async function fromSite(ctx, url) {
  const pg = await ctx.newPage(); const out = new Set();
  try {
    await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }); await sleep(2500);
    const hs = await pg.evaluate(() => [...document.querySelectorAll('a[href],iframe[src]')].map(a => a.href || a.src));
    const html = await pg.content();
    for (const h of hs) { const n = normFb(h); if (n) out.add(n); }
    for (const m of html.matchAll(/(?:https?:)?\/\/(?:www\.|m\.)?(?:facebook\.com|fb\.com)\/[^\s"'<>)]+/gi)) { const n = normFb(m[0]); if (n) out.add(n); }
  } catch (e) { out.err = e.message.slice(0, 80); }
  await pg.close(); return [...out];
}

// ---------- 2. tìm trên web ----------
const STOP = /\b(benh vien|bv|hoi|viet nam|thanh pho|tinh|tp|he thong|cong ty|trung tam|khoa|quoc te|chuyen khoa|truong dai hoc|dai hoc)\b/g;
const words = n => fold(n).replace(STOP, ' ').split(/[^a-z0-9]+/).filter(x => x.length > 1);
async function fromSearch(h) {
  const q = `${h.q || h.n} facebook`; const res = [];
  try {
    const r = await fetch('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q), { headers: { 'user-agent': UA, 'accept-language': h.country === 'Việt Nam' ? 'vi' : 'en' }, signal: AbortSignal.timeout(20000) });
    const t = await r.text();
    for (const m of t.matchAll(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
      let u = m[1]; const um = u.match(/uddg=([^&]+)/); if (um) try { u = decodeURIComponent(um[1]); } catch {}
      const n = normFb(u); if (!n) continue;
      const title = m[2].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim();
      res.push({ url: n, title });
    }
  } catch (e) { console.log('  tìm lỗi', e.message); }
  await sleep(2500);
  const w = words(h.n);
  return res.filter(x => { const t = fold(x.title + ' ' + x.url); return !w.length || w.filter(k => t.includes(k)).length >= Math.ceil(w.length * 2 / 3); }).slice(0, 3);
}

// ---------- 3. kiểm trang (thẻ og: Facebook trả cho trình đọc link) ----------
async function og(url) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'accept-language': 'vi-VN,vi;q=0.9' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const t = await r.text(); const g = k => (t.match(new RegExp('<meta[^>]+property="og:' + k + '"[^>]+content="([^"]*)"', 'i')) || [])[1] || '';
    const dec = s => s.replace(/&amp;/g, '&').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(d)).replace(/&quot;/g, '"');
    const title = dec(g('title')), desc = dec(g('description'));
    const fol = (desc.match(/([\d.,]+\s*[KkMmNnTr]*)\s*(?:người theo dõi|followers)/) || [])[1] || '';
    const likes = (desc.match(/([\d.,]+\s*[KkMmNnTr]*)\s*(?:lượt thích|likes)/) || [])[1] || '';
    return { st: r.status, title, fol, likes, final: r.url };
  } catch (e) { return { st: 0, err: e.message.slice(0, 60) }; }
}

const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const ctx = await b.newContext({ locale: 'vi-VN', userAgent: UA, ignoreHTTPSErrors: true, viewport: { width: 1366, height: 900 } });
await ctx.route(/\.(mp4|webm|woff2?|ttf|png|jpe?g|gif|webp|svg)(\?|$)/i, r => r.abort());
const out = [];
for (const h of all) {
  const fb = []; const add = (url, via, title) => { if (url && !fb.some(f => f.url.toLowerCase() === url.toLowerCase())) fb.push({ url, via, title: title || '' }); };
  for (const w of h.web.slice(0, 3)) { const l = await fromSite(ctx, w); l.forEach(u => add(u, 'website ' + new URL(w).host)); if (fb.length) break; }
  if (!fb.length) (await fromSearch(h)).forEach(x => add(x.url, 'tìm web', x.title));
  for (const f of fb.slice(0, 4)) { Object.assign(f, { og: await og(f.url) }); await sleep(800); }
  out.push({ ...h, fb });
  console.log(`${fb.length ? '✓' : '·'} ${h.n} ⇒ ${fb.map(f => f.url + ' [' + f.via + (f.og?.title ? ' · ' + f.og.title : '') + (f.og?.fol ? ' · ' + f.og.fol + ' theo dõi' : '') + ']').join(' | ') || '—'}`);
}
await b.close();
fs.mkdirSync(OUT, { recursive: true });
// chạy 1 phần (FB_ONLY / FB_SET) ⇒ gộp vào kết quả cũ, không xoá cơ sở đã dò lần trước
if (ONLY.length || SET !== 'all') {
  try {
    const old = JSON.parse(fs.readFileSync(path.join(OUT, 'pages_found.json'), 'utf8')).list || [];
    const ids = new Set(out.map(x => x.id));
    out.unshift(...old.filter(x => !ids.has(x.id)));
  } catch {}
}
fs.writeFileSync(path.join(OUT, 'pages_found.json'), JSON.stringify({ at: new Date().toISOString(), n: out.length, found: out.filter(x => x.fb.length).length, list: out }, null, 1));
const md = ['# Trang Facebook tìm được', '', `${out.filter(x => x.fb.length).length}/${out.length} cơ sở có trang`, '', '| Cơ sở | Lĩnh vực | Loại | Trang | Nguồn | Tên trang (og) | Theo dõi |', '|---|---|---|---|---|---|---|'];
for (const x of out) for (const f of (x.fb.length ? x.fb : [{}])) md.push(`| ${x.n} | ${x.field} | ${x.cat} | ${f.url || '—'} | ${f.via || ''} | ${(f.og?.title || '').replace(/\|/g, '/')} | ${f.og?.fol || f.og?.likes || ''} |`);
fs.writeFileSync(path.join(OUT, 'pages_found.md'), md.join('\n') + '\n');
console.log('Xong', out.filter(x => x.fb.length).length, '/', out.length);
