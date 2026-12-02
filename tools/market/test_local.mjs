// Chạy thử tools/market/build.mjs CỤC BỘ (máy Claude không gọi được Apps Script) — giả lập fetch bằng dữ liệu đã xuất
// bởi tools/msc/market_export.mjs (workflow "Thầu — xuất dữ liệu rà soát", giải mã thư mục work/).
//   W=<thư mục work đã giải mã> TR=<Tender-Result>/processed/KQTT/ WT_BOT_KEY=x MARKET_MODE=dry MARKET_TODAY=yyyy-mm-dd node tools/market/test_local.mjs
// Kết quả: work/market-summary.json + work/market-top.json (thư mục work/ của kho — đừng commit).
// Giới hạn: GÓI TÌM THẤY giả lập không có thời gian thực hiện ⇒ ít gói có hiệu lực thật hơn lượt chạy thật; Thông tin thầu MANI / Theo dõi thầu trống.
import fs from 'node:fs';
const W = process.env.W, TR = process.env.TR || '/home/user/Tender-Result/processed/KQTT/';
if (!W) { console.log('Thiếu W=<thư mục dữ liệu đã xuất>'); process.exit(1); }
const J = f => JSON.parse(fs.readFileSync(W + '/' + f + '.json', 'utf8'));
const hits = J('hits'), hs = J('hh_surg');
const resp = o => ({ text: async () => (typeof o === 'string' ? o : JSON.stringify(o)) });
globalThis.fetch = async (url, opt) => {
  url = String(url);
  if (url.includes('raw.githubusercontent.com')) return resp(fs.readFileSync(TR + decodeURI(url.split('/').pop()), 'utf8'));
  if (opt && opt.method === 'POST') {
    const b = JSON.parse(opt.body);
    if (b.action === 'botSheetRead') { const off = +b.off || 0; const rows = hs.rows.slice(off, off + b.n); return resp({ ok: true, head: hs.head, rows, next: off + b.n < hs.rows.length ? off + b.n : -1 }); }
    if (b.action === 'botMarket' && b.op === 'pkgs') return resp({ ok: true, rows: hits.map(h => [h.no, h.type, h.inv, h.prov, h.date, '', '', h.close, h.open, '', h.status, h.winner]), next: 0 });
    if (b.action === 'botMarket') return resp({ ok: true, head: [], rows: [], next: 0 });
  }
  const u = new URL(url), a = u.searchParams.get('action');
  if (a === 'winMap') return resp(url.includes('AKfycbyL5FRV') ? J('hv_win') : J('ic_win'));
  if (a === 'kqttMap') return resp(J('kq'));
  if (a === 'customerIndex') return resp(J('crm_surg_cust'));
  if (a === 'fuRecent') return resp({ ok: false });
  throw new Error('chưa giả lập ' + url);
};
await import(new URL('./build.mjs', import.meta.url).href);
