// MMH Hospital Intel — gói dữ liệu cho app (08/12/2026): research/hosp/db/*.json ⇒ bundle (gọn) ⇒ gzip + base64 ⇒ Training Hub hsPut (từng phần ≤ 2,4 MB).
// Bản gói cũng lưu research/hosp/bundle.json (kho riêng tư) để thử app trên máy. KHÔNG đưa bản gói lên kho công khai.
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { fold } from './taxonomy.mjs';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), DB = path.join(ROOT, 'research/hosp/db');
const since = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
const B = { v: 3, gen: new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12), at: new Date().toISOString(), hosp: [], posts: [], staff: [], people: [] };
// 09/12/2026 (người dùng): app CHỈ có cơ sở mắt / răng hàm mặt / nha khoa + hội chuyên môn 2 ngành — cơ sở ngoài danh mục (đa khoa, cơ quan quản lý…) không vào gói
const REG = new Set(JSON.parse(fs.readFileSync(new URL('./hospitals.json', import.meta.url))).list.map(h => h.id));
const eyeDent = D => REG.has(D.id) || (!D.org && /^(mat|rhm|nk)$/.test(D.sp || '') && /mắt|răng|nha khoa|\brhm\b/i.test(D.n || ''));
const img = u => !u || /^data:/i.test(u) || u.length > 400 ? '' : u;          // ảnh giữ chỗ (data:…) / địa chỉ quá dài ⇒ bỏ, app tự vẽ logo chữ
for (const f of fs.readdirSync(DB).filter(f => f.endsWith('.json'))) {
  const D = JSON.parse(fs.readFileSync(path.join(DB, f))), P = D.prof || {};
  if (!eyeDent(D)) continue;
  let posts = Object.values(D.posts || {}).filter(p => !(p.ai && p.ai.keep === false) && !p.noise && (!p.d || p.d >= since));
  posts.sort((a, b) => (b.d || '').localeCompare(a.d || '')); posts = posts.slice(0, 90);
  B.hosp.push({ id: D.id, n: D.n, p: D.p, sp: D.sp, ck: D.ck || '', org: D.org || 0, chain: D.chain || 0, hang: P.hang || '', own: D.own, pri: D.pri, lat: D.lat, lng: D.lng, fol: D.fol || [], site: D.site || '', ok: D.ok || 0,
    logo: img(P.logo), icon: img(P.icon), hero: /\/$/.test(P.hero || '') ? '' : (P.hero || ''), desc: P.desc || '', about: (P.about || '').slice(0, 1600), addr: P.addr || '', phone: P.phone || '', email: P.email || '',
    depts: (P.units || P.depts || []).map(x => [x.t, x.h]), orgChart: P.orgChart || '', prof: profOf(D), gal: galOf(D), last: D.last || '', err: (D.err || []).slice(0, 2), nAll: Object.keys(D.posts || {}).length });
  for (const p of posts) { const a = p.ai || {};
    B.posts.push([D.id, p.d || '', p.t, p.u, img(p.img), a.s || (p.s || [])[0] || '', a.sp || p.sp || [], a.proc || p.proc || [], a.mmh || p.mmh || [], a.sum || '', a.sig ?? -1, a.why || '', a.s ? 1 : 0, (p.lead || '').slice(0, 280), (p.att || []).slice(0, 6).map(x => [x.t, x.u]), a.han || '', a.hang || '', (a.tech || []).map(x => [x.ten, x.loai]), a.ev ? [a.ev.n, a.ev.a, a.ev.b, a.ev.c, a.ev.q, a.ev.f] : 0]);
    for (const x of a.people || []) B.people.push([D.id, p.d || '', x.ten, x.chuc_vu, x.su_kien, p.u]); }
  for (const s of D.staff || []) B.staff.push([D.id, s.hv, s.ten, s.role || '', s.dept || '', img(s.img)]);
}
// bộ ảnh bệnh viện: ảnh lớn trang chủ + trang giới thiệu / cơ cấu / từng khoa / dịch vụ (ảnh nằm trên website bệnh viện, app hiện trực tiếp)
function galOf(D) {
  const seen = new Set(), out = [], add = (u, a, src) => { if (!u || seen.has(u) || /\/$/.test(u)) return; seen.add(u); out.push([u, a || '', src || '']); };
  for (const x of (D.prof || {}).gallery || []) add(x.u, x.a, 'Trang chủ');
  for (const [, pg] of Object.entries(D.pages || {})) for (const x of pg.big || []) add(x.u, x.a, pg.t);
  for (const [, pg] of Object.entries(D.pages || {})) if (pg.k !== 'unit') for (const u of pg.imgs || []) add(u, '', pg.t);
  return out.slice(0, 24);
}
function unitImg(D, url) { const pg = (D.pages || {})[url]; if (!pg) return ''; return ((pg.big || [])[0] || {}).u || (pg.imgs || [])[0] || ''; }
function profOf(D) {
  const A = D.profAi; if (!A) return null;
  const img = {}; for (const s of D.staff || []) if (s.img) img[fold(s.ten)] = s.img;
  const pi = x => Object.assign({}, x, { img: img[fold(x.ten)] || '' });
  return { at: A.at, tq: A.tong_quan, nam: A.nam_thanh_lap, hang: A.hang, qm: A.quy_mo, ck: A.chuyen_khoa, ld: A.lanh_dao.map(pi),
    khoi: A.khoi.map(k => ({ ten: k.ten, dv: k.don_vi.map(u => ({ ten: u.ten, loai: u.loai, url: u.url, img: unitImg(D, u.url), ld: u.lanh_dao.map(pi), cn: u.chuc_nang, kt: u.ky_thuat, tb: u.thiet_bi, proc: u.proc })) })),
    dv: A.dich_vu, cng: A.cong_nghe, n: A.n };
}
const json = JSON.stringify(B); fs.writeFileSync(path.join(ROOT, 'research/hosp/bundle.json'), json);
const gz = zlib.gzipSync(Buffer.from(json), { level: 9 }).toString('base64');
const stat = { hosp: B.hosp.length, ok: B.hosp.filter(h => h.ok).length, posts: B.posts.length, ai: B.posts.filter(p => p[12]).length, staff: B.staff.length, people: B.people.length, prof: B.hosp.filter(h => h.prof).length, kb: Math.round(gz.length / 1024) };
console.log('Bản gói:', JSON.stringify(stat));
if (!process.env.TH_URL || !process.env.TH_KEY || process.env.HOSP_DRY) { console.log('Không gửi Training Hub (thiếu TH_URL / TH_KEY hoặc HOSP_DRY).'); process.exit(0); }
const SZ = 2400000, parts = []; for (let i = 0; i < gz.length; i += SZ) parts.push(gz.slice(i, i + SZ));
for (let i = 0; i < parts.length; i++) {
  const body = new URLSearchParams({ action: 'hsPut', payload: JSON.stringify({ key: process.env.TH_KEY, gen: B.gen, i, n: parts.length, part: parts[i], stat: JSON.stringify(stat) }) });
  let ok = false;
  for (let t = 0; t < 4 && !ok; t++) {
    try { const r = await fetch(process.env.TH_URL, { method: 'POST', body, redirect: 'follow', signal: AbortSignal.timeout(180000) }); const j = await r.json(); ok = !!j.ok; console.log('hsPut', i + 1, '/', parts.length, JSON.stringify(j).slice(0, 160)); }
    catch (e) { console.log('hsPut lỗi', e.message); }
    if (!ok) await new Promise(r => setTimeout(r, 8000 * (t + 1)));
  }
  if (!ok) { console.log('Gửi Training Hub thất bại.'); process.exit(1); }
}
