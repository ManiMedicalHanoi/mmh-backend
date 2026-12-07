// Quét giá bán lẻ trâm máy NiTi ở Việt Nam (07/12/2026, người dùng yêu cầu) — chạy trên GitHub Actions (máy Claude bị chặn mạng).
// Nguồn: Tiki API · Lazada (ajax) · Shopee (thử) · DuckDuckGo (tìm trang web bán hàng .vn ⇒ đọc giá JSON-LD / meta / số "đ").
import fs from 'fs';
const Q = JSON.parse(fs.readFileSync('tools/price/queries.json', 'utf8'));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, opt = {}) {
  try {
    const r = await fetch(url, { ...opt, headers: { 'user-agent': UA, 'accept-language': 'vi-VN,vi;q=0.9', ...(opt.headers || {}) }, signal: AbortSignal.timeout(20000) });
    return { s: r.status, t: await r.text(), u: r.url };
  } catch (e) { return { s: 0, t: '', e: String(e) }; }
}
const out = { at: new Date().toISOString(), probe: {}, items: [], stat: {} };
const st = k => out.stat[k] = (out.stat[k] || 0) + 1;
async function ddg(q) {
  const r = await get('https://html.duckduckgo.com/html/', { method: 'POST', body: new URLSearchParams({ q, kl: 'vn-vi' }), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  st('ddg' + r.s);
  const res = []; const re = /class="result__a" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g; let m;
  while ((m = re.exec(r.t)) && res.length < 12) {
    let u = m[1]; const k = u.match(/uddg=([^&]+)/); if (k) u = decodeURIComponent(k[1]);
    res.push({ u, t: m[2].replace(/<[^>]+>/g, ''), sn: m[3].replace(/<[^>]+>/g, '') });
  }
  return res;
}
function priceOf(html) {
  const P = [];
  for (const m of html.matchAll(/"price"\s*:\s*"?([\d.]+)"?/g)) P.push(Number(m[1]));
  for (const m of html.matchAll(/property="product:price:amount" content="([\d.]+)"/g)) P.push(Number(m[1]));
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  const txt = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const vnd = [...txt.matchAll(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:đ|₫|VNĐ|VND|vnđ)/g)].map(m => Number(m[1].replace(/[.,]/g, ''))).filter(x => x >= 20000 && x <= 20000000);
  const pk = (txt.match(/(vỉ|hộp|bộ)\s*\d+\s*(cây|cái|trâm)|\d+\s*(cây|cái|trâm)\s*\/\s*(vỉ|hộp)/i) || [])[0] || '';
  return { title: title.trim().slice(0, 150), ld: [...new Set(P.filter(x => x >= 20000 && x <= 20000000))].slice(0, 6), vnd: [...new Set(vnd)].slice(0, 8), pk };
}
for (const q of Q.probe) out.probe[q] = await ddg(q), await sleep(1500);
for (const [name, q] of Q.items) {
  const it = { name, q, tiki: [], laz: [], shopee: [], web: [] };
  const t = await get('https://tiki.vn/api/v2/products?limit=20&q=' + encodeURIComponent(q), { headers: { accept: 'application/json' } }); st('tiki' + t.s);
  try { it.tiki = (JSON.parse(t.t).data || []).slice(0, 8).map(x => ({ n: x.name, p: x.price, u: 'https://tiki.vn/' + x.url_path })); } catch (e) {}
  const l = await get('https://www.lazada.vn/catalog/?ajax=true&page=1&q=' + encodeURIComponent(q), { headers: { accept: 'application/json' } }); st('laz' + l.s);
  try { it.laz = ((JSON.parse(l.t).mods || {}).listItems || []).slice(0, 10).map(x => ({ n: x.name, p: Number(x.price), u: x.itemUrl })); } catch (e) { it.lazErr = l.t.slice(0, 80); }
  const s = await get('https://shopee.vn/api/v4/search/search_items?by=relevancy&limit=10&newest=0&order=desc&page_type=search&keyword=' + encodeURIComponent(q), { headers: { accept: 'application/json', 'x-api-source': 'pc' } }); st('shopee' + s.s);
  try { it.shopee = ((JSON.parse(s.t).items) || []).map(x => x.item_basic).filter(Boolean).map(x => ({ n: x.name, p: x.price / 100000 })); } catch (e) {}
  const d = await ddg(q + ' giá'); await sleep(1200);
  for (const r of d.filter(r => /\.vn\b|shopee|lazada|tiki/i.test(r.u)).slice(0, 6)) {
    const h = await get(r.u); st('page' + h.s);
    it.web.push({ u: r.u, sn: r.sn.slice(0, 200), ...(h.s === 200 ? priceOf(h.t) : { err: h.s }) });
  }
  out.items.push(it); console.log(name, it.tiki.length, it.laz.length, it.shopee.length, it.web.length);
}
fs.mkdirSync('work', { recursive: true });
fs.writeFileSync('work/prices.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.stat));
