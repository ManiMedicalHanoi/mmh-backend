// KQTT Hub — KIỂM dữ liệu vừa dựng trước khi gửi app (13/12/2026). node tools/kqtt/verify.mjs <mới.json> <cũ.json>
// Dữ liệu mới bị loại (thoát mã 3 ⇒ workflow giữ bản cũ + cảnh báo sức khoẻ) khi: ít dòng hơn 90 % bản cũ · ít gói hơn 80 % ·
// ngày kết quả mới nhất lùi lại · thiếu nhóm sản phẩm MMH nào đó mà bản cũ có. In bảng so sánh từng nhóm để xem trong nhật ký.
import fs from 'node:fs';
const [, , NEW, OLD] = process.argv;
const N = JSON.parse(fs.readFileSync(NEW, 'utf8')), O = fs.existsSync(OLD) ? JSON.parse(fs.readFileSync(OLD, 'utf8')) : null;
const maxD = D => D.rows.reduce((m, r) => r[0] > m ? r[0] : m, 0);
const byG = D => { const m = {}; for (const r of D.rows) { const g = D.groups[r[1]].id; m[g] = (m[g] || 0) + 1; } return m; };
const s = D => ({ rows: D.rows.length, packs: (D.packs || []).length, bids: (D.bids || []).length, wins: (D.wins || []).length, hosps: (D.hosps || []).length, maxDate: maxD(D) });
const a = s(N), b = O ? s(O) : null, bad = [];
console.log('mới:', JSON.stringify(a)); if (b) console.log('cũ :', JSON.stringify(b));
if (b) {
  if (a.rows < b.rows * 0.9) bad.push('ít dòng hơn 90 % bản cũ (' + a.rows + ' / ' + b.rows + ')');
  if (a.packs < b.packs * 0.8) bad.push('ít gói hơn 80 % bản cũ (' + a.packs + ' / ' + b.packs + ')');
  if (a.maxDate < b.maxDate) bad.push('ngày kết quả mới nhất lùi lại (' + a.maxDate + ' < ' + b.maxDate + ')');
  const gn = byG(N), go = byG(O);
  for (const [g, n] of Object.entries(go)) { const m = gn[g] || 0; console.log('  ' + g.padEnd(14) + String(n).padStart(7) + ' ⇒ ' + String(m).padStart(7)); if (O.groups.find(x => x.id === g && x.mmh) && n > 50 && m < n * 0.8) bad.push('nhóm ' + g + ' giảm ' + n + ' ⇒ ' + m); }
}
if (!a.rows) bad.push('không có dòng nào');
if (bad.length) { console.error('✗ DỮ LIỆU MỚI KHÔNG ĐẠT — giữ bản cũ:\n  - ' + bad.join('\n  - ')); fs.writeFileSync(NEW + '.bad.txt', bad.join('\n')); process.exit(3); }
console.log('✓ dữ liệu mới đạt — kết quả đến ngày ' + a.maxDate);
