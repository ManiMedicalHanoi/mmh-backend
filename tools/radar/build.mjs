// MMH Market Radar — gói dữ liệu cho app (10/12/2026). KHÔNG gọi API trả phí:
//   ① tin website bệnh viện: research/hosp/bundle.json (bộ cào tools/hosp, chạy trước trong cùng workflow)
//   ② bài Facebook: backend social ▸ fpPosts (Sheet "MMH FB Pulse", tiện ích Chrome trên máy người dùng đọc) — gắn chủ đề bằng từ khoá (tools/hosp/taxonomy.mjs ▸ classify)
//   ③ thị phần trong kết quả thầu theo hãng: research/fb/competitors.md
// ⇒ gzip + base64 ⇒ Training Hub hsPut kind=mr (từng phần ≤ 2,4 MB) ⇒ app đọc hsData kind=mr sau khi đăng nhập email công ty.
// Bản gói lưu work/radar-bundle.json (KHÔNG commit, KHÔNG đưa lên kho công khai). RADAR_DRY=1 ⇒ chỉ dựng, không gửi.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { classify, fold } from '../hosp/taxonomy.mjs';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const rd = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const BK = rd('backends.json');
const key = s => fold(s).replace(/\b(benh vien|bv|tp\.?|thanh pho)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/* ① website */
const HB = rd('research/hosp/bundle.json');
let H = [], HID = {};
for (const h of HB.hosp) {
  const spec = (h.sp === 'mat' || h.sp === 'rhm') ? h.sp : h.ck;
  if (spec !== 'mat' && spec !== 'rhm') continue;
  const ty = h.sp === 'hoi' ? 'Hội chuyên ngành' : h.sp === 'qt' ? 'Hội, hội nghị quốc tế' : h.chain ? 'Chuỗi tư nhân' : h.own === 'cl' ? 'Công lập' : h.own === 'tn' ? 'Tư nhân' : 'Khác';
  const o = { id: h.id, n: h.n, p: h.p || '', b: spec === 'mat' ? 'nhan' : 'nha', ty, site: h.site || '', desc: (h.about || h.desc || '').slice(0, 400) };
  H.push(o); HID[o.id] = o;
}
const items = [];
for (const p of HB.posts) {
  const [hid, d, t, u, , s, , proc, mmh, sm, , , , lead] = p, h = HID[hid];
  if (!h) continue;
  items.push({ id: 'w' + items.length, b: h.b, src: 'web', h: hid, d: d || '', t, x: sm || lead || '', lead: (lead || '').slice(0, 280), u, s: s || '', pr: proc || [], mm: mmh || [],
    tech: (p[17] || []).map(x => x[0]).slice(0, 4), han: p[15] || '' });
}
const nWeb = items.length;

/* ② Facebook */
const TYP = { bv_cong_lap: 'Công lập', bv_tu_nhan: 'Tư nhân', chuoi: 'Chuỗi tư nhân', hoi: 'Hội chuyên ngành', khoa: 'Khoa của bệnh viện', hang: 'Hãng', san: 'Sàn nha khoa', qt: 'Hội, hội nghị quốc tế' };
const FMT = { video: 'video', album: 'album ảnh', photo: 'ảnh', text: 'bài viết', event: 'sự kiện', reel: 'video ngắn' };
const PG = {}; for (const r of rd('research/fb/pages_rows.json')) PG[String(r[0]).replace(/\/+$/, '').toLowerCase()] = r;
const HK = {}; for (const h of H) HK[key(h.n)] = h;
let fbRows = [], fbErr = '';
try {
  const S = BK.social, r = await fetch(S.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'fpPosts', key: S.scriptId.slice(-8), n: 3000 }), redirect: 'follow', signal: AbortSignal.timeout(180000) });
  const j = JSON.parse(await r.text()); if (!j.ok) throw new Error(JSON.stringify(j).slice(0, 200));
  const c = {}; j.cols.forEach((k, i) => c[k] = i); fbRows = j.rows.map(r => Object.fromEntries(Object.keys(c).map(k => [k, r[c[k]]])));
} catch (e) { fbErr = String(e.message || e); console.log('Chưa đọc được bài Facebook:', fbErr); }
const cut = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
const firstLine = s => { const t = String(s || '').replace(/\s+/g, ' ').trim(); const m = t.match(/^(.{20,140}?[.!?…])\s/); return (m ? m[1] : t.slice(0, 120) + (t.length > 120 ? '…' : '')); };
let nFb = 0;
for (const f of fbRows) {
  const d = String(f.t || '').slice(0, 10); if (!f.u || (d && d < cut)) continue;
  const pr = PG[String(f.pu || '').replace(/\/+$/, '').toLowerCase()];
  const co = pr ? pr[2] : (f.page || ''), field = (pr ? pr[4] : f.field) || '', prov = pr ? pr[6] : '';
  if (pr && pr[5] === 'hang') continue;            // trang hãng: chưa đưa vào (chỉ số liệu thầu theo hãng)
  const b = /Nhãn/i.test(field) ? 'nhan' : /Nha/i.test(field) ? 'nha' : null; if (!b) continue;
  let h = HK[key(co)];
  if (!h) {
    const hid = 'F' + String(f.pu || co).replace(/[^A-Za-z0-9]/g, '').slice(-10);
    if (!HID[hid]) { const o = { id: hid, n: co || f.page || 'Trang Facebook', p: prov || '', b, ty: TYP[pr && pr[5]] || 'Khác', site: '', desc: '' }; H.push(o); HID[hid] = o; }
    h = HID[hid];
  }
  const text = String(f.text || '').trim(), cl = classify(firstLine(text), text);
  const fmt = String(f.form || '').toLowerCase();
  items.push({ id: 'f' + nFb++, b: h.b, src: 'fb', h: h.id, d, t: text ? firstLine(text) : 'Bài đăng Facebook dạng ' + (FMT[fmt] || fmt || 'bài viết'),
    x: text.slice(0, 700), lead: '', u: f.u, s: cl.s[0] || '', pr: cl.proc, mm: cl.mmh, tech: [], han: '', fmt, eng: [+f.r || 0, +f.c || 0, +f.s || 0, +f.v || 0], page: String(f.page || (pr ? pr[1] : '')).split('|')[0].trim(),
    tp: f.tp || '' });
  h.fb = f.pu || h.fb || '';
}

/* ③ thầu theo hãng */
const comp = { nhan: [], nha: [] }; let cur = null;
for (const ln of fs.readFileSync(path.join(ROOT, 'research/fb/competitors.md'), 'utf8').split('\n')) {
  let m = ln.match(/^## (Nhãn khoa|Nha khoa) · (.+)/);
  if (m) { cur = { line: m[2].trim(), rows: [] }; comp[m[1] === 'Nhãn khoa' ? 'nhan' : 'nha'].push(cur); continue; }
  if (ln.startsWith('## ')) { cur = null; continue; } if (!cur) continue;
  m = ln.match(/(\d+) hãng · (\d+) dòng · MANI (\d+) dòng/); if (m) { [cur.nb, cur.nr, cur.mani] = m.slice(1).map(Number); continue; }
  m = ln.match(/^\| (.+?) \| (\d+) \| (.+?) \|/); if (m && m[1] !== 'Hãng') cur.rows.push([m[1], +m[2], m[3]]);
}

const used = new Set(items.map(i => i.h)); H = H.filter(h => used.has(h.id) || h.p);
const now = new Date(Date.now() + 7 * 3600e3);
const R = { v: 1, gen: now.toISOString().replace(/[-:T]/g, '').slice(0, 12), at: now.toISOString().slice(0, 16).replace('T', ' '), hosp: H, items, comp };
const json = JSON.stringify(R); fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'work/radar-bundle.json'), json);
const gz = zlib.gzipSync(Buffer.from(json), { level: 9 }).toString('base64');
const stat = { hosp: H.length, web: nWeb, fb: nFb, fbErr: fbErr.slice(0, 120), comp: comp.nhan.length + comp.nha.length, kb: Math.round(gz.length / 1024) };
console.log('Market Radar:', JSON.stringify(stat));
if (nFb === 0 && fbErr) console.log('⚠ Gói này không có bài Facebook (lỗi đọc FB Pulse) — vẫn gửi phần website + thầu.');
const TH = BK.training, URL_ = TH.url, KEY = TH.scriptId.slice(-8);
if (process.env.RADAR_DRY) { console.log('RADAR_DRY ⇒ không gửi Training Hub.'); process.exit(0); }
const SZ = 2400000, parts = []; for (let i = 0; i < gz.length; i += SZ) parts.push(gz.slice(i, i + SZ));
for (let i = 0; i < parts.length; i++) {
  const body = new URLSearchParams({ action: 'hsPut', payload: JSON.stringify({ key: KEY, kind: 'mr', gen: R.gen, i, n: parts.length, part: parts[i], stat: JSON.stringify(stat) }) });
  let ok = false;
  for (let t = 0; t < 4 && !ok; t++) {
    try { const r = await fetch(URL_, { method: 'POST', body, redirect: 'follow', signal: AbortSignal.timeout(180000) }); const j = await r.json(); ok = !!j.ok; console.log('hsPut mr', i + 1, '/', parts.length, JSON.stringify(j).slice(0, 160)); }
    catch (e) { console.log('hsPut lỗi', e.message); }
    if (!ok) await new Promise(r => setTimeout(r, 8000 * (t + 1)));
  }
  if (!ok) { console.log('Gửi Training Hub thất bại.'); process.exit(1); }
}
