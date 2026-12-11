// Dò (CHỈ ĐỌC, không đăng nhập) ứng dụng epricefe ("CSDL về giá trong đấu thầu" = Hỗ trợ lập giá dự thầu) của muasamcong:
// đọc mã giao diện công khai (index.html + các file .js) ⇒ đường dẫn API tìm kiếm / Xuất Excel, tên ô, thư viện ô ngày.
// Workflow "KQTT theo từ khoá — dò trang" (kqtt-probe.yml). Không đăng nhập, không gọi máy chủ MMH.
import fs from 'node:fs';
const OUT = process.env.PROBE_OUT || 'probe-out'; fs.mkdirSync(OUT, { recursive: true });
const BASE = 'https://muasamcong.mof.gov.vn/epricefe/';
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' };
const get = async u => { const r = await fetch(u, { headers: UA }); return { st: r.status, t: await r.text() }; };
const idx = await get(BASE);
console.log('INDEX', idx.st, idx.t.length);
fs.writeFileSync(OUT + '/index.html', idx.t);
const seen = new Set(), queue = [];
for (const m of idx.t.matchAll(/(?:src|href)="([^"]+\.js)"/g)) queue.push(new URL(m[1], BASE).href);
const files = {};
while (queue.length && seen.size < 120) {
  const u = queue.shift(); if (seen.has(u)) continue; seen.add(u);
  let r; try { r = await get(u); } catch (e) { console.log('ERR', u, e.message); continue; }
  files[u] = r.t; console.log('JS', r.st, r.t.length, u.slice(BASE.length));
  for (const m of r.t.matchAll(/["'`](\.?\/?(?:chunk|[\w-]+)-[\w-]{6,}\.js)["'`]/g)) { const v = new URL(m[1], BASE).href; if (!seen.has(v)) queue.push(v); }
  for (const m of r.t.matchAll(/import\(["'`]([^"'`]+\.js)["'`]\)/g)) { const v = new URL(m[1], u).href; if (!seen.has(v)) queue.push(v); }
}
const RX = [/đăng tải KQLCNT/gi, /Xuất Excel/gi, /Thiết bị, vật tư y tế/gi, /Khớp (tất cả|chính xác)/gi, /Tìm thấy/gi, /dd\/mm\/yyyy/gi, /nz-date-picker|p-calendar|mat-datepicker|ngb-datepicker|bs-datepicker|ant-picker|flatpickr|daterangepicker/gi,
  /export[\w-]*(excel|xlsx)|excel[\w-]*export|\/export|exportExcel|download[\w-]*excel/gi, /\/api\/[\w\-\/{}$]+/gi, /\/o\/egp[\w\-\/]+/gi, /"https?:\/\/[^"]+"/gi, /Authorization|Bearer|keycloak|sessionStorage|localStorage/gi, /publicDate|approveDate|kqlcntDate|postDate|fromDate|toDate|dateFrom|dateTo/gi];
const hits = [];
for (const [u, t] of Object.entries(files)) for (const re of RX) { re.lastIndex = 0; let m, k = 0; while ((m = re.exec(t)) && k < 25) { hits.push({ f: u.slice(BASE.length), re: String(re).slice(0, 40), m: m[0], ctx: t.slice(Math.max(0, m.index - 350), m.index + 350) }); k++; } }
fs.writeFileSync(OUT + '/hits.json', JSON.stringify(hits, null, 1));
const uniq = {}; hits.forEach(h => { const k = h.re + '|' + h.m; uniq[k] = (uniq[k] || 0) + 1; });
console.log('UNIQ', JSON.stringify(uniq).slice(0, 8000));
for (const h of hits.filter(h => /KQLCNT|Excel|export|api|egp|Tìm thấy|date|Date|vật tư/i.test(h.re + h.m)).slice(0, 70)) console.log('HIT', h.f, '|', h.m, '|', JSON.stringify(h.ctx).slice(0, 1400));
// Bản 3: in đủ đoạn mã quanh các điểm cần (hàm exportExcel, cấu hình nguồn có "vật tư y tế", ô tìm kiếm, token).
const WANT = [/async exportExcel\(\)\{/g, /Thi\\u1EBFt b\\u1ECB, v\\u1EADt t\\u01B0 y t\\u1EBF|Thiết bị, vật tư y tế/g, /tuKhoa/g, /ngayDangTai|tuNgay|denNgay|fromDate|toDate/g, /getToken|access_token|Bearer /g, /searched\.emit|load\(\)\{/g, /base64|atob\(|Blob\(\[/g];
for (const [u, t] of Object.entries(files)) {
  if (!/chunk-|main-/.test(u)) continue;
  for (const re of WANT) { re.lastIndex = 0; let m, k = 0; while ((m = re.exec(t)) && k < 6) { console.log('X3', u.slice(BASE.length), String(re).slice(0, 30), '>>>', t.slice(Math.max(0, m.index - 300), m.index + 2600).replace(/\s+/g, ' ')); k++; } }
}
