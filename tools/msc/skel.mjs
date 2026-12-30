// CHỈ KHI DÒ: in khung dữ liệu (tên trường + giá trị mẫu ngắn) của các phản hồi công khai đã lưu, bỏ trường tên người, địa chỉ, liên hệ
import fs from 'node:fs';
const dir = process.argv[2], CAM = /invest|procur|contact|phone|email|address|user|createdBy|person|fax|bank/i;
function khung(v, d) {
  if (typeof v === 'string' && /^[\[{]/.test(v.trim()) && v.length > 60) { try { return { __json: khung(JSON.parse(v), d) }; } catch (e) {} }
  if (Array.isArray(v)) return v.length ? ['×' + v.length, khung(v[0], d + 1), ...(v.length > 1 && typeof v[1] === 'object' ? [khung(v[1], d + 1)] : [])] : [];
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) { if (v[k] == null || v[k] === '') continue; o[k] = CAM.test(k) ? '…' : d > 9 ? '…' : khung(v[k], d + 1); } return o; }
  return typeof v === 'string' ? v.slice(0, 60) : v;
}
for (const f of fs.readdirSync(dir).sort()) { const t = fs.readFileSync(dir + '/' + f, 'utf8'); if (/req\.json$/.test(f)) { console.log('YC', f, t.slice(0, 300).replace(/\n/g, ' ')); continue; } let j; try { j = JSON.parse(t); } catch (e) { console.log(f, 'không phải JSON'); continue; } const s = JSON.stringify(khung(j, 0)); console.log('KHUNG', f, s.length); for (let i = 0; i < Math.min(s.length, 14000); i += 1800) console.log('  | ' + s.slice(i, i + 1800)); }
