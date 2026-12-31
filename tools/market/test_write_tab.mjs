/* Thử writeTab với máy chủ giả làm đúng cách của wtmkWrite_ (phần 0 xoá tab, phần sau nối tiếp): node tools/market/test_write_tab.mjs */
import { writeTab } from './write_tab.mjs';
let ok = 0, bad = 0; const eq = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('SAI', n, a, '≠', b); } };
const T = { head: ['a'], rows: Array.from({ length: 7500 }, (_, i) => [i]) }, H = { sleep: async () => {}, log: () => {} };
function sv(plan) { const S = { rows: [], n: 0 };   // plan[số lần gọi] = 'loi' | 'nem' | 'trung'
  S.post = async b => { const p = plan[S.n++]; if (p === 'loi') return { ok: false, error: 'Service Spreadsheets failed' }; if (p === 'nem') throw new Error('mất mạng');
    if (b.part === 0) S.rows = []; S.rows.push(...b.rows); if (p === 'trung') S.rows.push(...b.rows); return { ok: true, rows: S.rows.length, url: 'u' }; }; return S; }
for (const [n, plan, calls] of [['bình thường', {}, 3], ['lỗi phần 1', { 0: 'loi' }, 4], ['lỗi phần 2', { 1: 'loi' }, 5], ['mất mạng phần 3', { 2: 'nem' }, 6], ['phần 2 ghi 2 lần', { 1: 'trung' }, 6], ['lỗi 2 lần liền', { 1: 'loi', 2: 'loi' }, 6]]) {
  const S = sv(plan), r = await writeTab(S.post, 'X', T, {}, H); eq(n + ': dòng', S.rows, T.rows); eq(n + ': số', r.rows, 7500); eq(n + ': lượt gọi', S.n, calls); }
{ const S = sv({ 0: 'loi', 1: 'loi', 2: 'loi', 3: 'loi' }); let e = ''; try { await writeTab(S.post, 'X', T, {}, H); } catch (x) { e = x.message; } eq('hết lượt thử', e, 'Ghi X lỗi: Service Spreadsheets failed'); }
{ const S = sv({}); const r = await writeTab(S.post, 'X', { head: ['a'], rows: [] }, {}, H); eq('tab trống', [r.rows, S.n], [0, 1]); }
console.log(bad ? bad + ' SAI' : 'ĐẠT ' + ok); process.exit(bad ? 1 : 0);
