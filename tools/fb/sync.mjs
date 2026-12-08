// FB Pulse — cầu nối kho ⇄ Google Sheet "MMH FB Pulse" (backend social ▸ SP_FbPulse.gs). Chạy trên GitHub Actions (máy Claude không gọi được Apps Script).
//   FB_OP=pages : research/fb/pages_found.json (+ research/fb/pages_extra.json) ⇒ fpPagesPut (tab TRANG)
//   FB_OP=pull  : fpPosts ⇒ research/fb/sheet_posts.jsonl ⇒ (workflow) fb_pulse.py ingest + rules ⇒ FB_OP=rules
//   FB_OP=rules : research/fb/labels_rules.json ⇒ fpLabelPut (chủ đề + nhóm nội dung theo từ khoá)
//   FB_OP=push  : research/fb/labels_ai.json ⇒ fpLabelPut (Claude · chủ đề / tóm tắt / SP MMH — Claude trong phiên viết file này)
//   FB_OP=stat  : fpStat
import fs from 'node:fs';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8')).social;
const URL_ = B.url, KEY = B.scriptId.slice(-8), OP = process.env.FB_OP || 'stat', D = 'research/fb/';
async function call(action, body) {
  const r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, key: KEY }, body || {})), redirect: 'follow' });
  const t = await r.text(); try { return JSON.parse(t); } catch { throw new Error(action + ': ' + t.slice(0, 200)); }
}
const rd = f => { try { return JSON.parse(fs.readFileSync(D + f, 'utf8')); } catch { return null; } };
if (OP === 'stat') console.log(JSON.stringify(await call('fpStat')));
if (OP === 'pages') {
  const F = rd('pages_found.json') || { list: [] }, X = rd('pages_extra.json') || [];
  const seen = new Set(), rows = [];
  const pri = h => h.cat === 'hoi' ? 1 : /Trung ương|TP\. Hồ Chí Minh|Hà Nội$/.test(h.n) && /bv_cong_lap/.test(h.cat) ? 1 : h.cat === 'chuoi' ? 2 : h.cat === 'qt' ? 3 : h.cat === 'khoa' ? 2 : 3;
  for (const h of F.list) for (const f of (h.fb || []).slice(0, 2)) {
    if (seen.has(f.url.toLowerCase()) || (f.via === 'tìm web' && f.og && f.og.st && f.og.st >= 400)) continue; seen.add(f.url.toLowerCase());
    rows.push([f.url, (f.og && f.og.title) || '', h.n, h.country || 'Việt Nam', h.field, h.cat, h.p || '', pri(h), f.via, (f.og && (f.og.fol || f.og.likes)) || '']);
  }
  for (const r of X) if (!seen.has(String(r[0]).toLowerCase())) { seen.add(String(r[0]).toLowerCase()); rows.push(r); }
  console.log(rows.length, 'trang ⇒ Sheet'); console.log(JSON.stringify(await call('fpPagesPut', { rows })));
}
if (OP === 'pull') {
  const r = await call('fpPosts', { n: 3000 }); if (!r.ok) throw new Error(JSON.stringify(r));
  const lines = r.rows.map(a => { const o = {}; r.cols.forEach((c, i) => o[c] = a[i]);
    return JSON.stringify({ post_url: o.u, page: o.page, page_url: o.pu, time: o.t, text: o.text, type: o.form, reactions: o.r, comments: o.c, shares: o.s, views: o.v === '' ? null : o.v,
      country: o.country, field: o.field, loai: o.type, via: 'sheet', collected_at: new Date().toISOString() }); });
  fs.writeFileSync(D + 'sheet_posts.jsonl', lines.join('\n') + '\n'); console.log(lines.length, 'bài ⇒', D + 'sheet_posts.jsonl');
}
if (OP === 'rules' || OP === 'push') {
  const L = rd(OP === 'rules' ? 'labels_rules.json' : 'labels_ai.json') || [];
  for (let i = 0; i < L.length; i += 400) console.log(JSON.stringify(await call('fpLabelPut', { rows: L.slice(i, i + 400) })));
}
