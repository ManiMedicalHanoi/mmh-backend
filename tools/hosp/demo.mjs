// Demo cào website bệnh viện (08/12/2026). Chạy trên GitHub Actions (máy Claude bị chặn mạng tới web bệnh viện).
// push nhánh claude/** sửa tools/hosp/** ⇒ workflow "Bệnh viện — demo cào website" ghi research/hosp/demo.json + demo.md lên nhánh.
// Chỉ đọc trang công khai, chậm (≥ 1,2 giây / trang), ≤ MAXP trang / bệnh viện, tôn trọng robots.txt (Disallow) ở mức cơ bản.
import fs from 'fs'; import { chromium } from 'playwright';
const HOSP = JSON.parse(fs.readFileSync(new URL('./demo-hosp.json', import.meta.url))).filter(h => !process.env.HOSP_ONLY || new RegExp(process.env.HOSP_ONLY, 'i').test(h.name));
const MAXP = +(process.env.HOSP_MAXP || 70), ART = +(process.env.HOSP_ART || 30);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const LIST_RE = /tin[- ]?tuc|thong[- ]?bao|hoat[- ]?dong|su[- ]?kien|nghien[- ]?cuu|khoa[- ]?hoc|dao[- ]?tao|hoi[- ]?nghi|hoi[- ]?thao|dau[- ]?thau|moi[- ]?thau|chao[- ]?gia|bao[- ]?gia|mua[- ]?sam|lua[- ]?chon[- ]?nha[- ]?thau|tuyen[- ]?dung|doi[- ]?ngu|bac[- ]?si|chuyen[- ]?gia|lanh[- ]?dao|ban[- ]?giam[- ]?doc|co[- ]?cau|to[- ]?chuc|khoa[- ]?phong|cac[- ]?khoa|ky[- ]?thuat|dich[- ]?vu|news|category|chuyen[- ]?muc/i;
const DROP = /\.(jpg|jpeg|png|gif|webp|mp4|zip|rar|docx?|xlsx?)($|\?)|login|dang-nhap|lien-he|contact|javascript:|mailto:|tel:|facebook|youtube|zalo|tiktok|#$/i;
const fold = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const STREAM = [
  ['mua_sam', /chao gia|bao gia|dau thau|moi thau|lua chon nha thau|ke hoach lua chon|ho so moi|mua sam|goi thau|thong bao moi|yeu cau bao gia|thau/],
  ['nghien_cuu', /nghien cuu|de tai|khoa hoc|hoi nghi|hoi thao|tap chi|bao cao khoa hoc|sinh hoat khoa hoc|ca lam sang|case/],
  ['nhan_su', /bo nhiem|nhan su|ban giam doc|giam doc|lanh dao|tuyen dung|nghi huu|dieu dong|chuc vu|bau|ky luat/],
  ['dao_tao', /dao tao|khoa hoc dao tao|chuyen giao|cme|tap huan|lop hoc|chung chi/],
  ['ky_thuat', /phau thuat|ky thuat|phaco|thuy tinh the|glocom|glaucom|vong mac|giac mac|khuc xa|lasik|smile|mong mat|dich kinh|implant|nieng|chinh nha|noi nha|tuy rang|nho rang|ghep xuong|tham my|chan thuong|ung thu|tao hinh|nhan khoa|rang ham mat|nha khoa/],
  ['su_kien', /su kien|ky niem|le |chao mung|tham|hop tac|ky ket|khai truong|ra mat/]
];
const streamOf = t => { const f = fold(t); return STREAM.filter(([, r]) => r.test(f)).map(([k]) => k); };
const DATE_RE = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](20\d{2})|(20\d{2})-(\d{2})-(\d{2})/;
const isoOf = s => { const m = (s || '').match(DATE_RE); if (!m) return ''; return m[4] ? `${m[4]}-${m[5]}-${m[6]}` : `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`; };
const TITLE_RE_OLD = /((?:GS\.?\s*TS|PGS\.?\s*TS|TS\.?\s*BS|ThS\.?\s*BS|BS\.?\s*CK\s*II|BS\.?\s*CK\s*I|BSCKII|BSCKI|BS\.?\s*CKII|BS\.?\s*CKI|TTƯT|TTND|ThS|TS|BS|ĐD|ĐDCK|CN|KTV)\.?(?:[\s.]*(?:BS|BSCKII|BSCKI|CKII|CKI|ThS|TS))*[\s.]+)((?:[A-ZÀ-Ỹ][a-zà-ỹ]+\s?){2,5})/g;
const TITLE_RE = /((?:GS\.?\s*TS|PGS\.?\s*TS|TS\.?\s*BS|ThS\.?\s*BS|BS\.?\s*CK\s*II|BS\.?\s*CK\s*I|BSCKII|BSCKI|TTƯT|TTND|ThS|TS|BS|ĐD|CN|KTV)\.?(?:[\s.]*(?:BS|BSCKII|BSCKI|CKII|CKI|ThS|TS|PGS|GS))*[\s.]+)((?:\p{Lu}[\p{Ll}]*\s?){2,5}|(?:\p{Lu}{2,}\s?){2,5})(?=[^\p{L}]|\s\p{Ll}|$)/gu;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function raw(u) { try { const r = await fetch(u, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) }); return { ok: r.ok, st: r.status, url: r.url, txt: await r.text() }; } catch (e) { return { ok: false, err: String(e.message || e).slice(0, 120) }; } }
async function ddg(q) { const r = await raw('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q)); if (!r.ok) return [];
  return [...r.txt.matchAll(/uddg=([^&"]+)/g)].map(m => decodeURIComponent(m[1])).filter(u => /\.vn|\.com/.test(u)); }
const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'vi-VN', userAgent: UA, viewport: { width: 1366, height: 900 }, ignoreHTTPSErrors: true });
const out = { at: new Date().toISOString(), hosp: [] };
for (const H of HOSP) {
  const R = { name: H.name, spec: H.spec, tried: [], site: '', robots: '', rss: [], ssr: null, menu: [], lists: [], posts: [], staff: [], err: [] };
  out.hosp.push(R); console.log('==', H.name);
  // 1. tìm tên miền chạy được
  let cands = [...H.urls];
  for (const u of cands.concat(['__ddg'])) {
    if (u === '__ddg') { const f = (await ddg(H.q || H.name)).filter(x => !/hellobacsi|medpro|longchau|vinmec|tamanh|pharmacity|toplist|finhay|baomoi|vnexpress|wikipedia|facebook|youtube|thuvienphapluat|bookingcare|ivie|youmed|docosan/.test(x)).slice(0, 4);
      R.tried.push('ddg:' + f.join(' | ')); for (const x of f) { const o = new URL(x).origin; const r = await raw(o); R.tried.push(o + ' ' + (r.st || r.err)); if (r.ok) { R.site = new URL(r.url).origin; R.found = 'ddg'; break; } } break; }
    const r = await raw(u); R.tried.push(u + ' ' + (r.st || r.err)); if (r.ok && r.txt.length > 2000) { R.site = new URL(r.url).origin; R._home = r; break; }
  }
  if (!R.site) { R.err.push('không vào được website'); continue; }
  const rb = await raw(R.site + '/robots.txt'); R.robots = rb.ok ? rb.txt.slice(0, 600) : String(rb.st || rb.err);
  // robots.txt: chỉ xét nhóm "User-agent: *", hiểu * và $ như chuẩn Google
  const star = rb.ok ? (rb.txt.split(/^User-agent:/mi).find(g => /^\s*\*\s*$/m.test(g.split('\n')[0])) || '') : '';
  const dis = [...star.matchAll(/^Disallow:\s*(\S+)/gmi)].map(m => m[1]).filter(p => p && p !== '/')
    .map(d => new RegExp('^' + d.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')));
  const allowed = u => { try { const x = new URL(u); return !dis.some(r => r.test(x.pathname + x.search)); } catch { return false; } };
  const page = await ctx.newPage(); let n = 0;
  const visit = async u => { if (n >= MAXP || !allowed(u)) return null; n++; await sleep(1200);
    try { await page.goto(u, { timeout: 30000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1800);
      return await page.evaluate(() => {
        const A = [...document.querySelectorAll('a[href]')].map(a => ({ t: (a.innerText || a.title || '').replace(/\s+/g, ' ').trim(), h: a.href.split('#')[0],
          nav: !!a.closest('nav,header,.menu,#menu,.navbar,[class*="menu"]'), ctx: ((a.closest('li,article,.item,.post,.news-item,tr,div') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 300) }));
        const rss = [...document.querySelectorAll('link[type*="rss"],a[href*="rss"],a[href*="feed"]')].map(x => x.href);
        const h1 = ((document.querySelector('h1') || {}).innerText || '').trim();
        const meta = (document.querySelector('meta[property="article:published_time"],meta[itemprop="datePublished"],time[datetime]') || {});
        const body = (document.querySelector('article,.entry-content,.post-content,.content-detail,.detail,.news-detail,main') || document.body).innerText || '';
        return { A, rss, h1, title: document.title, pub: meta.content || meta.getAttribute?.('datetime') || '', body: body.replace(/\s+/g, ' ').slice(0, 4000), len: (document.body.innerText || '').length };
      });
    } catch (e) { R.err.push(u + ' ' + String(e.message).slice(0, 80)); return null; } };
  const home = await visit(R.site); if (!home) { R.err.push('không đọc được trang chủ (robots / lỗi tải)'); continue; }
  R.rss = [...new Set(home.rss)].slice(0, 5);
  R.ssr = { rawChars: (R._home?.txt || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').length, renderedChars: home.len }; delete R._home;
  const same = h => { try { return new URL(h).origin === R.site || new URL(h).hostname.replace(/^www\./, '') === new URL(R.site).hostname.replace(/^www\./, ''); } catch { return false; } };
  R.menu = [...new Map(home.A.filter(a => a.nav && a.t && a.t.length < 60 && same(a.h)).map(a => [a.h, { t: a.t, h: a.h }])).values()].slice(0, 60);
  // 2. trang danh mục
  const listQ = [...new Set(home.A.filter(a => same(a.h) && !DROP.test(a.h) && (LIST_RE.test(fold(a.t)) || LIST_RE.test(a.h)) && a.t.length < 70).map(a => a.h))].slice(0, 22);
  const arts = new Map();
  const harvest = (pg, from) => { for (const a of pg.A) { if (!same(a.h) || DROP.test(a.h) || a.nav) continue; if (a.t.length < 25 || a.t.length > 260) continue;
      if (new URL(a.h).pathname.split('/').filter(Boolean).length < 1) continue; if (!arts.has(a.h)) arts.set(a.h, { t: a.t, h: a.h, d: isoOf(a.ctx), from }); } };
  harvest(home, 'trang chủ');
  for (const u of listQ) { const pg = await visit(u); if (!pg) continue; R.lists.push({ t: (home.A.find(a => a.h === u) || {}).t || pg.h1, h: u, links: pg.A.length }); harvest(pg, u);
    if (/doi[- ]?ngu|bac[- ]?si|chuyen[- ]?gia|lanh[- ]?dao|ban[- ]?giam[- ]?doc|co[- ]?cau|khoa/i.test(u + ' ' + fold(pg.h1))) {
      for (const m of pg.body.matchAll(TITLE_RE)) R.staff.push({ hv: m[1].trim().replace(/\s+/g, ' '), ten: m[2].trim(), trang: pg.h1 || pg.title, h: u }); } }
  // 3. đọc bài
  let L = [...arts.values()]; L.sort((x, y) => (y.d || '').localeCompare(x.d || ''));
  for (const a of L.slice(0, ART)) { const pg = await visit(a.h); if (!pg) continue;
    const d = isoOf(pg.pub) || isoOf(pg.body.slice(0, 600)) || a.d; const t = pg.h1 || a.t;
    R.posts.push({ d, t: t.slice(0, 220), h: a.h, s: streamOf(t + ' ' + pg.body.slice(0, 800)), tom: pg.body.slice(0, 600) });
    for (const m of pg.body.matchAll(TITLE_RE)) if (R.staff.length < 400) R.staff.push({ hv: m[1].trim().replace(/\s+/g, ' '), ten: m[2].trim(), trang: t.slice(0, 120), h: a.h, nguon: 'bài viết' }); }
  for (const a of L.slice(ART, 120)) R.posts.push({ d: a.d, t: a.t.slice(0, 220), h: a.h, s: streamOf(a.t), chi_tieu_de: 1 });
  const sk = new Set(); R.staff = R.staff.filter(x => { const k = fold(x.ten); if (sk.has(k)) return false; sk.add(k); return true; });
  R.pages = n; await page.close(); console.log(R.site, 'trang', n, 'bài', R.posts.length, 'nhân sự', R.staff.length);
}
await b.close();
fs.mkdirSync('work', { recursive: true }); const OUT = process.env.HOSP_OUT || 'demo'; fs.writeFileSync(`work/${OUT}.json`, JSON.stringify(out, null, 1));
// tóm tắt dễ đọc
const md = ['# Demo cào website bệnh viện — ' + out.at, ''];
for (const R of out.hosp) {
  md.push(`## ${R.name} (${R.spec})`, `- Website: ${R.site || 'KHÔNG vào được'} · số trang đã đọc: ${R.pages || 0} · RSS: ${R.rss.length ? R.rss.join(', ') : 'không thấy'}`,
    `- Đọc không cần trình duyệt (HTML có sẵn chữ): ${R.ssr ? Math.round(100 * R.ssr.rawChars / Math.max(1, R.ssr.renderedChars)) + '%' : '-'}`, `- Thử: ${R.tried.join(' ; ')}`, '', '### Menu', R.menu.slice(0, 30).map(m => m.t).join(' · ') || '-', '');
  const by = {}; for (const p of R.posts) for (const s of (p.s.length ? p.s : ['khac'])) (by[s] = by[s] || []).push(p);
  for (const [k, v] of Object.entries(by)) { md.push(`### Luồng ${k} (${v.length})`); for (const p of v.slice(0, 12)) md.push(`- ${p.d || '?'} · ${p.t} — ${p.h}`); md.push(''); }
  md.push(`### Nhân sự tìm thấy (${R.staff.length})`); for (const s of R.staff.slice(0, 40)) md.push(`- ${s.hv} ${s.ten} — ${s.trang}`); md.push('');
  if (R.err.length) md.push('Lỗi: ' + R.err.slice(0, 5).join(' ; '), '');
}
fs.writeFileSync(`work/${OUT}.md`, md.join('\n')); console.log('xong');
