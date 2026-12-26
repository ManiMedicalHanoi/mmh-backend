// Kho ảnh bệnh viện công lập — bước 1: tìm ảnh ứng viên theo tên bệnh viện (26/12/2026). Chạy trên GitHub Actions (workflow bv-anh.yml).
// Nguồn: tìm kiếm hình ảnh Bing, không ra thì DuckDuckGo (trình duyệt thật, tuần tự, nghỉ giữa 2 lần tìm; gặp trang kiểm tra máy tự động ⇒ dừng nguồn đó, không vượt).
// Danh sách = danh mục cơ sở khám chữa bệnh csyt (own = cl: công lập). Ra work/bvanh/tim.json: { id: {n, p, c: [{u, t, ti, pg, w, h, s}]} }
// env: BV_SHARD / BV_OF (chia máy) · BV_N (số cơ sở, 0 = hết) · BV_ONLY (mã, cách dấu phẩy) · BV_SKIP (file JSON danh sách mã đã có)
import fs from 'fs'; import vm from 'vm'; import { chromium } from 'playwright';
const E = process.env, SH = +(E.BV_SHARD || 0), OF = +(E.BV_OF || 1), N = +(E.BV_N || 0), ONLY = (E.BV_ONLY || '').split(',').map(s => s.trim()).filter(Boolean), MIN = +(E.BV_MIN || 80);
const T0 = Date.now(), late = () => Date.now() - T0 > MIN * 60e3, sleep = ms => new Promise(r => setTimeout(r, ms));
export const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const c = {}; c.window = c; vm.createContext(c);
vm.runInContext(await (await fetch('https://manimedicalhanoi.github.io/Tender-Result/map/csyt.js')).text(), c);   // danh mục chung với Tender Map
const C = c.CSYT.cols, ALL = c.CSYT.rows.map(r => Object.fromEntries(C.map((k, i) => [k, r[i]])));
let L = ALL.filter(r => r.own === 'cl'); if (ONLY.length) L = L.filter(r => ONLY.includes(r.id));
let skip = new Set(); try { skip = new Set(JSON.parse(fs.readFileSync(E.BV_SKIP, 'utf8'))); } catch {}
L = L.filter(r => !skip.has(r.id));
// bệnh viện trước, trung tâm y tế sau; tuyến trung ương trước
const rk = r => (r.t === 'bv' ? 0 : 5) + (r.sp === 'mat' || r.sp === 'rhm' ? 0 : r.lv === 'Trung ương' ? 1 : r.lv === 'Tỉnh' ? 2 : 3);
L.sort((a, b) => rk(a) - rk(b) || (a.id < b.id ? -1 : 1)); L = L.filter((_, i) => i % OF === SH); if (N) L = L.slice(0, N);
const GEN = new Set('benh vien da khoa trung tam y te khu vuc huyen thi xa thanh pho tinh tp quan cong lap co so va tai cua chuyen nganh hang'.split(' '));
const core = r => fold(r.n).split(' ').filter(w => !GEN.has(w));
const BAD = /logo|icon|tuyen dung|viec lam|bac si|dieu duong|ngo doc|cuu song|tu vong|tai nan|benh nhan|khoi to|bat giam|san phu|hien mau|hoi nghi|hoi thao|ky ket|trao tang|le ky niem|ban do|so do|lich kham|bang gia/;
const GOOD = /toan canh|khuon vien|toa nha|co so|cong|khanh thanh|xay moi|gioi thieu|dat kham|dia chi|quy trinh kham|kinh nghiem kham|kham benh vien|wikipedia|khu nha|du an|dau tu/;
function score(r, x) {
  const t = ' ' + fold((x.ti || '') + ' ' + decodeURIComponent((() => { try { return new URL(x.pg).pathname; } catch { return ''; } })().replace(/%(?![0-9a-f]{2})/gi, '')).slice(0, 220)) + ' ', w = core(r);
  const hit = w.filter(k => t.includes(' ' + k + ' ')).length, frac = w.length ? hit / w.length : 1; let s = frac * 6;
  const full = fold(r.n), al = String(r.alias || '').split(/[;|]/).map(fold).filter(a => a.length > 8);
  if (t.includes(' ' + full + ' ') || al.some(a => t.includes(' ' + a + ' '))) s += 4;
  if (w.length && t.includes(' ' + w.join(' ') + ' ')) s += 2;
  if (/benh vien|trung tam y te|ttyt|\bbv\b|hospital/.test(t)) s += 1;
  if (GOOD.test(t)) s += 1.5; if (BAD.test(t)) s -= 2.5;
  if (x.w && x.h) { const a = x.w / x.h; if (a < 1.05) s -= 3; if (x.w < 420) s -= 3; else if (x.w >= 900) s += .6; }
  if (/logo|icon|avatar/i.test(x.u)) s -= 4; if (/ytimg|youtube|tiktok|fbsbx|lookaside/.test(x.u)) s -= 1.2;
  return Math.round(s * 10) / 10;
}
const b = await chromium.launch({ channel: E.BV_CH || undefined }); const ctx = await b.newContext({ locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', viewport: { width: 1400, height: 1000 } });
const p = await ctx.newPage(); const st = { bing: 0, ddg: 0, trong: 0 }; let offB = 0, offD = 0;
async function bing(q) {
  await p.goto('https://www.bing.com/images/search?q=' + encodeURIComponent(q) + '&qft=+filterui:imagesize-large&form=IRFLTR', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForSelector('a.iusc', { timeout: 7000 }).catch(() => {});
  return p.$$eval('a.iusc', a => a.slice(0, 28).map(e => { try { const m = JSON.parse(e.getAttribute('m')); const im = (e.closest('li') || e.parentElement).querySelector('.fileInfo,.nowrap'); const d = ((im && im.innerText) || '').match(/(\d{3,5})\s*[×x]\s*(\d{3,5})/); return { u: m.murl, t: m.turl, ti: m.t || '', pg: m.purl, w: d ? +d[1] : 0, h: d ? +d[2] : 0 }; } catch { return null; } }).filter(Boolean));
}
async function ddg(q) {
  const w = p.waitForResponse(r => /duckduckgo\.com\/i\.js/.test(r.url()), { timeout: 12000 }).catch(() => null);
  await p.goto('https://duckduckgo.com/?iax=images&ia=images&kl=vn-vi&q=' + encodeURIComponent(q), { waitUntil: 'domcontentloaded', timeout: 30000 });
  const r = await w; if (!r || r.status() !== 200) return []; const j = await r.json().catch(() => null);
  return ((j && j.results) || []).slice(0, 28).map(x => ({ u: x.image, t: x.thumbnail, ti: x.title, pg: x.url, w: x.width, h: x.height }));
}
const R = {}; let k = 0;
for (const r of L) {
  if (late()) { console.log('hết giờ, còn', L.length - k); break; } k++;
  const q = r.n + (fold(r.n).includes(fold(r.p)) ? '' : ' ' + r.p); let c = [];
  if (offB < 6) { try { c = await bing(q); } catch (e) { console.log('bing lỗi', e.message.slice(0, 60)); } if (c.length) { st.bing++; offB = 0; } else offB++; await sleep(900 + Math.random() * 900); }
  if (c.length < 4 && offD < 6) { let d = []; try { d = await ddg(q); } catch (e) { console.log('ddg lỗi', e.message.slice(0, 60)); } if (d.length) { st.ddg++; offD = 0; c = c.concat(d); } else offD++; await sleep(1200 + Math.random() * 1200); }
  if (!c.length) st.trong++;
  const seen = new Set(); c = c.map(x => ({ ...x, s: score(r, x) })).filter(x => x.u && !seen.has(x.u) && seen.add(x.u)).sort((a, b) => b.s - a.s);
  R[r.id] = { n: r.n, al: r.alias || '', p: r.p, o: r.o || '', t: r.t, lv: r.lv, c: c.filter(x => x.s >= 3).slice(0, 7), all: c.length };
  if (k <= 12 || k % 40 === 0) console.log(k + '/' + L.length, r.n, '| tìm thấy', c.length, '| giữ', R[r.id].c.length, '| điểm', c.slice(0, 3).map(x => x.s).join(' '));
}
fs.mkdirSync('work/bvanh', { recursive: true }); fs.writeFileSync(`work/bvanh/tim-${SH}.json`, JSON.stringify(R)); console.log('XONG', k, JSON.stringify(st)); await b.close();
