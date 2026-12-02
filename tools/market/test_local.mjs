// Chạy thử tools/market/build.mjs CỤC BỘ (máy Claude không gọi được Apps Script) — giả lập fetch bằng dữ liệu đã xuất
// bởi tools/msc/market_export.mjs (workflow "Thầu — xuất dữ liệu rà soát", run.txt có chữ "market" ⇒ xuất đúng đầu vào bộ dựng: mk_*.json).
//   W=<thư mục work đã giải mã> TR=<Tender-Result>/processed/KQTT/ WT_BOT_KEY=x MARKET_MODE=dry MARKET_TODAY=yyyy-mm-dd node tools/market/test_local.mjs
// Kết quả: work/market-summary.json + work/market-top.json (thư mục work/ của kho — đừng commit).
import fs from 'node:fs';
const W = process.env.W, TR = process.env.TR || '/home/user/Tender-Result/processed/KQTT/';
if (!W) { console.log('Thiếu W=<thư mục dữ liệu đã xuất>'); process.exit(1); }
const J = f => fs.existsSync(W + '/' + f + '.json') ? JSON.parse(fs.readFileSync(W + '/' + f + '.json', 'utf8')) : null;
const resp = o => ({ text: async () => (typeof o === 'string' ? o : JSON.stringify(o)) });
const page = (d, b) => { if (!d || d.err || !d.rows) return { ok: !d || !d.err ? true : false, error: d && d.err, head: [], rows: [], next: 0 };
  const off = +b.off || 0, n = +b.n || 5000, rows = d.rows.slice(off, off + n); return { ok: true, head: d.head, cols: d.head, rows, next: off + n < d.rows.length ? off + n : 0 }; };
globalThis.fetch = async (url, opt) => {
  url = String(url);
  if (url.includes('raw.githubusercontent.com')) return resp(fs.readFileSync(TR + decodeURI(url.split('/').pop()), 'utf8'));
  if (opt && opt.method === 'POST') {
    const b = JSON.parse(opt.body);
    if (b.action === 'botSheetRead') return resp(page(J('mk_hh'), b));
    if (b.action === 'botMarket' && b.op === 'pkgs') return resp(page(J('mk_pkgs'), b));
    if (b.action === 'botMarket' && b.op === 'plan') return resp(page(J('mk_plan'), b));
    if (b.action === 'botMarket' && b.op === 'bk') return resp(page(J('mk_bk_' + b.tab), b));
    if (b.action === 'botMarket') return resp({ ok: true, head: [], rows: [], next: 0 });
  }
  const u = new URL(url), a = u.searchParams.get('action');
  if (a === 'winMap') return resp(url.includes('AKfycbyL5FRV') ? J('hv_win') : J('ic_win'));
  if (a === 'kqttMap') return resp(J('kq'));
  if (a === 'customerIndex') return resp(J('crm_surg_cust'));
  if (a === 'fuRecent') { const off = +u.searchParams.get('off') || 0, fu = J('mk_fu') || []; return resp({ ok: true, fu: { total: fu.length, rows: fu.slice(off, off + 80) } }); }
  throw new Error('chưa giả lập ' + url);
};
await import(new URL('./build.mjs', import.meta.url).href);
