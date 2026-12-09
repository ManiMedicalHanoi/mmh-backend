// FB Pulse — lấy bài Facebook qua Apify (actor apify/facebook-posts-scraper) rồi ghi vào Google Sheet "MMH FB Pulse" (backend social ▸ fpPut).
// Chạy trên GitHub Actions (workflow fb-apify.yml), khoá ở secret APIFY_TOKEN — không bao giờ in ra log.
//   FB_MODE=info : số dư / hạn mức tháng của tài khoản Apify + bảng giá actor (không tốn tiền)
//   FB_MODE=run  : FB_N trang (đang Theo dõi = Có, trang đọc lâu nhất trước) · FB_MAX bài / trang · FB_DAYS ngày · trần FB_CAP USD / lượt
//                  ⇒ fpPut từng trang ⇒ in số bài + chi phí thật của lượt
import fs from 'node:fs';
const TOK = process.env.APIFY_TOKEN;
if (!TOK) { console.log('Chưa có secret APIFY_TOKEN.'); process.exit(1); }
const A = 'https://api.apify.com/v2', ACT = process.env.FB_ACTOR || 'apify~facebook-posts-scraper';
const MODE = process.env.FB_MODE || 'info', N = Number(process.env.FB_N) || 5, MAX = Number(process.env.FB_MAX) || 20,
  DAYS = Number(process.env.FB_DAYS) || 30, CAP = Number(process.env.FB_CAP) || 1;
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8')).social;
const KEY = B.scriptId.slice(-8);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function ap(method, path, body) {
  const r = await fetch(A + path, { method, headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  if (!r.ok) throw new Error(`Apify ${method} ${path.split('?')[0]} ${r.status}: ${String(t).slice(0, 300)}`);
  return j;
}
async function sp(action, body) {
  const r = await fetch(B.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, key: KEY }, body || {})), redirect: 'follow' });
  const t = await r.text(); try { return JSON.parse(t); } catch { throw new Error(action + ': ' + t.slice(0, 200)); }
}
const usd = x => (Math.round((Number(x) || 0) * 1000) / 1000) + ' USD';

async function info() {
  const lim = (await ap('GET', '/users/me/limits')).data || {};
  const cur = lim.current || {}, L = lim.limits || {};
  console.log('Tài khoản Apify · kỳ tính phí:', JSON.stringify(lim.monthlyUsageCycle || {}));
  console.log('Đã dùng tháng này:', usd(cur.monthlyUsageUsd), '· hạn mức tháng:', usd(L.maxMonthlyUsageUsd));
  const act = (await ap('GET', '/acts/' + ACT)).data || {};
  const pr = (act.pricingInfos || []).slice(-1)[0] || {};
  console.log('Actor', act.name, '· cách tính giá:', pr.pricingModel || '(không rõ)');
  if (pr.pricePerUnitUsd) console.log('  giá / 1.000 kết quả:', usd(pr.pricePerUnitUsd * 1000));
  const ev = (pr.pricingPerEvent || {}).actorChargeEvents || {};
  Object.entries(ev).forEach(([k, v]) => console.log('  sự kiện', k, '·', v.eventTitle || '', '·', usd(v.eventPriceUsd), '/ lần'));
  return lim;
}

function vnTime(iso) {
  const d = new Date(iso); if (isNaN(d)) return '';
  return new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
}
function mapItem(it) {
  const url = it.url || it.postUrl || it.topLevelUrl; if (!url || !/facebook\.com/.test(url)) return null;
  const media = Array.isArray(it.media) ? it.media : [];
  const ty = it.isVideo || it.viewsCount ? 'video' : media.length > 1 ? 'album' : media.length ? 'photo' : 'text';
  return { u: url, t: vnTime(it.time || it.timestamp), r: it.likes ?? it.reactionsCount ?? it.topReactionsCount ?? 0, c: it.comments ?? it.commentsCount ?? 0,
    s: it.shares ?? it.sharesCount ?? 0, v: it.viewsCount ?? it.videoViewCount ?? '', ty, x: String(it.text || '').slice(0, 3000), pn: it.pageName || (it.user || {}).name || '' };
}

async function run() {
  const lim = await info();
  const used = Number((lim.current || {}).monthlyUsageUsd) || 0, max = Number((lim.limits || {}).maxMonthlyUsageUsd) || 0;
  if (max && used + CAP > max) { console.log(`Dừng: hạn mức tháng còn ${usd(max - used)}, không đủ trần lượt ${usd(CAP)}.`); return; }
  const pg = await sp('fpPages', { days: DAYS }); if (!pg.ok) throw new Error(JSON.stringify(pg));
  const pages = pg.pages.filter(p => /facebook\.com/.test(p.u)).slice(0, N);
  console.log(`\n${pages.length} trang (đang theo dõi ${pg.pages.length}) · ${DAYS} ngày · tối đa ${MAX} bài / trang · trần ${usd(CAP)}`);
  pages.forEach(p => console.log('  ·', p.n || p.u, p.last ? '(đọc lần cuối ' + p.last + ')' : '(chưa đọc)'));
  const input = { startUrls: pages.map(p => ({ url: p.u })), resultsLimit: MAX, onlyPostsNewerThan: DAYS + ' days', captionText: false };
  const run = (await ap('POST', `/acts/${ACT}/runs?maxTotalChargeUsd=${CAP}&timeout=1500`, input)).data;
  console.log('Đã chạy actor, lượt', run.id);
  let st = run, t0 = Date.now();
  while (!/SUCCEEDED|FAILED|ABORTED|TIMED-OUT/.test(st.status)) {
    if (Date.now() - t0 > 27 * 60e3) { console.log('Quá 27 phút, lấy phần đã có.'); break; }
    await sleep(15000); st = (await ap('GET', '/actor-runs/' + run.id)).data;
  }
  console.log('Trạng thái:', st.status);
  let items = [], off = 0;
  for (;;) { const part = await ap('GET', `/datasets/${run.defaultDatasetId}/items?format=json&clean=1&offset=${off}&limit=1000`); items = items.concat(part); if (part.length < 1000) break; off += 1000; }
  const by = {}; const key = u => String(u || '').toLowerCase().replace(/^https?:\/\/(www\.|m\.|web\.)?/, '').replace(/\/+$/, '');
  pages.forEach(p => by[key(p.u)] = { p, posts: [] });
  let lost = 0;
  items.forEach(it => { const o = mapItem(it); if (!o) return; const k = key(it.inputUrl || it.facebookUrl); (by[k] || (lost++, null))?.posts.push(o); });
  let tot = 0, add = 0;
  for (const { p, posts } of Object.values(by)) {
    const r = await sp('fpPut', { page: p.u, pn: posts[0]?.pn || p.n, posts }); tot += posts.length; add += r.add || 0;
    console.log(`  ${p.n || p.u}: ${posts.length} bài ⇒ Sheet (mới ${r.add ?? '?'}, cập nhật ${r.upd ?? '?'})${r.ok ? '' : ' LỖI ' + (r.error || '')}`);
  }
  const cost = Number(st.usageTotalUsd) || 0, charged = st.chargedEventCounts ? JSON.stringify(st.chargedEventCounts) : '';
  console.log(`\nTổng: ${items.length} kết quả · ${tot} bài ghi Sheet (mới ${add})${lost ? ' · ' + lost + ' bài không khớp trang' : ''}`);
  console.log(`Chi phí lượt này: ${usd(cost)} ${charged}`);
  if (tot) console.log(`≈ ${usd(cost / Math.max(1, pages.length))} / trang · ≈ ${usd(cost / tot * 1000)} / 1.000 bài`);
  const fin = (await ap('GET', '/users/me/limits')).data || {};
  console.log('Đã dùng tháng này (sau lượt):', usd((fin.current || {}).monthlyUsageUsd), '/', usd((fin.limits || {}).maxMonthlyUsageUsd));
}

if (MODE === 'info') await info(); else await run();
