// Khảo sát ⇒ SỐ LIỆU TỔNG HỢP cho podcast nhánh tiếng Việt (MMH Daily ▸ Giảng đường, 02/12/2026 — người dùng yêu cầu: dùng kết quả khảo sát để nói về xu hướng,
// nhu cầu, thói quen lựa chọn của bác sĩ). Chỉ số đếm từng câu (rsAgg) — KHÔNG họ tên / SĐT / email / nơi công tác.
//   survey ?action=rsIndex&key=…  ⇒ mọi khảo sát trong app Customer Survey (chưa có ⇒ research/survey/links.json)
//   survey ?action=rsAgg&key=…&id=|link=…&off=&n=  ⇒ từng câu: loại · phần · câu hỏi · số người trả lời · lựa chọn = số người
// ⇒ research/survey/digest.json (máy đọc) + research/survey/digest.md (người / Claude đọc, có %).
import fs from 'node:fs';
const cfg = JSON.parse(fs.readFileSync('backends.json', 'utf8'));
const url = cfg.survey.url;
const key = (fs.readFileSync('backends/survey/MMH_SurveyAPI.gs', 'utf8').match(/KEY: '([^']+)'/) || [])[1];
const call = async q => {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${url}?${new URLSearchParams({ ...q, key })}`, { redirect: 'follow' });
      const d = await r.json(); if (d.ok || d.error === 'KEY' || /ACTION|Không nhận ra/i.test(d.error || '')) return d;
      console.log('  lỗi:', d.error); if (/chưa có trong app/i.test(d.error || '')) return d;
    } catch (e) { console.log('  lỗi mạng:', e.message); }
    await new Promise(r => setTimeout(r, 3000 * (i + 1)));
  }
  return { ok: false, error: 'không gọi được' };
};
const parseQ = s => {   // k|t|sec|grp|câu hỏi|n=m|nhãn=số ; nhãn=số   (hoặc k|pii)
  const p = s.split('|'); if (p[1] === 'pii') return null;
  const ni = p.findIndex(x => /^n=\d+$/.test(x)); if (ni < 0) return null;
  const top = p.slice(ni + 1).join('|').split(' ; ').filter(Boolean).map(x => { const j = x.lastIndexOf('='); return [x.slice(0, j), +x.slice(j + 1)]; });
  return { k: +p[0], t: p[1], sec: p[2], grp: p[3], q: p.slice(4, ni).join('|'), n: +p[ni].slice(2), top };
};
let items = [];
const idx = await call({ action: 'rsIndex' });
if (idx.ok) items = idx.items.filter(x => x.n > 0).map(x => ({ ...x, q: { id: x.id } }));
else {
  console.log('rsIndex chưa có trên máy chủ (' + idx.error + ') ⇒ dùng research/survey/links.json');
  items = JSON.parse(fs.readFileSync('research/survey/links.json', 'utf8')).links.map(x => ({ title: x.title, q: { link: x.link } }));
}
const out = [];
for (const it of items) {
  const qs = []; let off = 0, total = 1, head = null;
  while (off < total) {
    const d = await call({ action: 'rsAgg', ...it.q, off, n: 12 });
    if (!d.ok) { console.log(`✗ ${it.title}: ${d.error}`); break; }
    head = d; total = d.total; d.q.map(parseQ).filter(Boolean).forEach(x => qs.push(x)); off += 12;
  }
  if (!head) continue;
  out.push({ id: it.id || '', title: head.title || it.title, grp: it.grp || '', prod: it.prod || '', n: head.n, last: it.last || '', questions: qs });
  console.log(`✓ ${head.title} · ${head.n} câu trả lời · ${qs.length} câu hỏi`);
}
fs.mkdirSync('research/survey', { recursive: true });
fs.writeFileSync('research/survey/digest.json', JSON.stringify({ at: new Date().toISOString(), surveys: out }, null, 1));
const pc = (c, n) => (n ? Math.round(c / n * 100) : 0) + '%';
const md = [`# Số liệu tổng hợp khảo sát (tự động, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC)`, '',
  'Chỉ số đếm — không có thông tin cá nhân. Dùng cho podcast nhánh tiếng Việt (MMH-Daily ▸ ACADEMY.md ▸ 5c). % = số người chọn ÷ số người trả lời câu đó.', ''];
for (const s of out) {
  md.push(`## ${s.title}`, `${s.grp ? s.grp + ' · ' + s.prod + ' · ' : ''}${s.n} người trả lời${s.last ? ' · lần cuối ' + s.last : ''}`, '');
  for (const q of s.questions) {
    md.push(`- **${q.q}**${q.grp ? ' (' + q.grp + ')' : ''} — ${q.t}, ${q.n} người trả lời`);
    q.top.slice(0, q.t === 'text' ? 12 : 15).forEach(([l, c]) => md.push(`  - ${l}: ${c} (${pc(c, q.n)})`));
  }
  md.push('');
}
fs.writeFileSync('research/survey/digest.md', md.join('\n'));
console.log(`Xong: ${out.length} khảo sát ⇒ research/survey/digest.{json,md}`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Khảo sát — số liệu tổng hợp\n${out.map(s => `- ${s.title}: ${s.n} câu trả lời`).join('\n')}\n`);
