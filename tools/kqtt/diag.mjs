// tạm: soi danh mục hàng của gói chưa có kết quả (thông tin công khai trên muasamcong)
import fs from 'node:fs'; const D = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const td = (() => { const d = new Date(Date.now() + 7 * 3600e3); return +d.toISOString().slice(0, 10).replace(/-/g, ''); })();
const G = new Map(D.groups.map(g => [g.id, g])), nm = i => D.names[i] || '', S = { n: 0 };
const open = D.packs.filter(p => p[0] !== 2), H = i => (D.hosps[i] || [''])[0];
const st = {}; const add = (k, n = 1) => st[k] = (st[k] || 0) + n;
const it = new Map();
for (const p of open) { const ki = p[11], ia = D.ia[ki], dl = D.dl[ki], ig = new Set((ia || []).flatMap(d => (d.r || []).map(r => r[6])).filter(x => G.has(x))), dg = new Set((dl || []).map(l => l[11]).filter(x => G.has(x)));
  const k = (p[0] ? 'TB' : 'KH') + (p[0] && p[12] && p[12] < td ? '-dong' : ''); add(k); add(k + (ia ? ' ia' : ' khong-ia') + (dl ? ' dl' : ' khong-dl') + ' | nhom ia:' + (ig.size ? 1 : 0) + ' dl:' + (dg.size ? 1 : 0)); if (dl && dg.size && ia && !ig.size) add(k + ' LECH dl co, ia khong');
  for (const d of ia || []) for (const r of d.r || []) if (G.has(r[6])) { const q = r[6] + '|ia|' + String(r[0]).slice(0, 80); it.set(q, (it.get(q) || 0) + 1); if (!(+r[3] > 0)) add('ia thieu SL ' + r[6]); else add('ia co SL ' + r[6]); add('dvt ' + r[6] + ' ' + String(r[2]).toLowerCase().slice(0, 12)); }
  for (const l of dl || []) if (G.has(l[11])) { const q = l[11] + '|dl|' + String(l[2]).slice(0, 80); it.set(q, (it.get(q) || 0) + 1); } }
console.log('DIAG', JSON.stringify(st, null, 0).replace(/","/g, '",\n"').replace(/,"/g, ',\n"'));
const by = {}; for (const [k, n] of it) { const [g, s, t] = k.split('|'); (by[g] = by[g] || []).push([s, t, n]); }
for (const g of ['MK-DAO', 'MK-CHI', 'NG-MANIPLER', 'MK-KEP', 'MK-MOC-BE']) { const L = (by[g] || []).sort((a, b) => b[2] - a[2]); console.log('\n## ' + g + ' ' + L.length); for (const x of L.slice(0, 170)) console.log(x[0] + ' ' + x[2] + ' ' + x[1]); }
for (const p of open) if (/đà nẵng/i.test(H(p[4])) && p[1] >= 20261201) console.log('DN', p[0], p[1], D.pkgs[p[11]], nm(p[10]).slice(0, 80), JSON.stringify((D.dl[p[11]] || []).map(l => [l[11], l[2].slice(0, 60)])), JSON.stringify((D.ia[p[11]] || []).flatMap(d => d.r.filter(r => r[6]).map(r => [r[6], r[0].slice(0, 60)]))).slice(0, 700));
