// Bộ từ khoá tải KQTT theo từ khoá — áp dụng đợt rà soát 13/12/2026 (người dùng đồng ý).
// Rà trên 254.000 dòng hàng hóa các gói đã tải: muasamcong tìm ĐÚNG TỪNG CHỮ (Composit ≠ Composite, File ≠ Files) ⇒ thêm từ gốc + cách viết khác,
// ngừng 8 từ cũ đã có từ gốc bao trùm (nha khoa / nội nha ⊂ nha, Ống tủy ⊂ tủy, mũi khoan ⊂ mũi + khoan, Mài kẽ ⊂ Mài, Keo dán ⊂ dán, Vùng bè ⊂ bè, nội nhãn ⊂ nhãn).
// KQTT_MODE=dry (mặc định) chỉ in kế hoạch · run = gọi tender-info botKqtt op=add / op=onoff (khoá bot). Từ khoá đã có ⇒ máy chủ bỏ qua (không thêm trùng).
import fs from 'node:fs';
const B = JSON.parse(fs.readFileSync('backends.json', 'utf8')), BK = B.backends || B;
const KEY = process.env.WT_BOT_KEY || '', RUN = process.env.KQTT_MODE === 'run';
const post = async b => { for (let t = 0; t < 12; t++) { try { const r = await fetch(BK['tender-info'].url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(Object.assign({ key: KEY, action: 'botKqtt' }, b)), redirect: 'follow' }); const j = JSON.parse(await r.text()); if (j && j.code === 'BUSY') throw new Error('BUSY'); return j; }
  catch (e) { console.log('  thử lại', b.op, b.kw || '', e.message); await new Promise(r => setTimeout(r, 8000 * (t + 1))); } } return { ok: false, error: 'không gọi được' }; };
const ADD = [
  // nhóm sản phẩm MMH
  ['nha', 'NK-ALL'], ['tủy', 'NK-TRAM-TAY; NK-TRAM-MAY; NK-TRAM-BIT'], ['khoan', 'NK-MUI-KHOAN'], ['mũi', 'NK-MUI-KHOAN'], ['Mài', 'NK-MUI-KHOAN'], ['dán', 'NK-KEO-DAN'],
  ['bè', 'MK-MOC-BE'], ['nhãn', 'MK-ALL'],
  ['File', 'NK-TRAM-TAY; NK-TRAM-MAY'], ['Kfile', 'NK-TRAM-TAY'], ['Hfile', 'NK-TRAM-TAY'], ['Reamers', 'NK-TRAM-TAY; NK-TRAM-MAY'], ['Broaches', 'NK-TRAM-TAY'], ['gai', 'NK-TRAM-TAY'],
  ['dũa', 'NK-TRAM-TAY'], ['giũa', 'NK-TRAM-TAY'], ['nong', 'NK-TRAM-TAY'], ['Finder', 'NK-TRAM-TAY'], ['Protaper', 'NK-TRAM-MAY'], ['Endo', 'NK-TRAM-MAY; NK-MUI-KHOAN'],
  ['lèn', 'NK-TRAM-BIT'], ['Bur', 'NK-MUI-KHOAN'], ['Burs', 'NK-MUI-KHOAN'], ['Diamond', 'NK-MUI-KHOAN'], ['nạo', 'NK-MUI-KHOAN'],
  ['Composit', 'NK-COMPOSITE'], ['Composid', 'NK-COMPOSITE'], ['Composide', 'NK-COMPOSITE'], ['Compozid', 'NK-COMPOSITE'], ['Flowable', 'NK-COMPOSITE'],
  ['Bond', 'NK-KEO-DAN'], ['Bonding', 'NK-KEO-DAN'], ['buốt', 'NK-TAY-TRANG'], ['lợi', 'NK-TAY-TRANG'], ['Trabeculotomy', 'MK-MOC-BE'], ['Mani', 'NK-ALL; MK-ALL'],
  // mảng liên quan — nhãn khoa
  ...'mắt|giác mạc|kết mạc|nhầy|nhày|nhuộm|lệ|áp tròng|căng|tưới|rửa hút|Cassette|silicon|Silicone|SF6|C3F8|khúc xạ|vành mi'.split('|').map(k => [k, 'MK-ALL']),
  // mảng liên quan — nha khoa
  ...'Implant|Abutment|xương|mắc cài|dây cung|Minivis|hàm|nước bọt|đánh bóng|đê|cắn|lấy dấu|trùng hợp|Gutta|côn|MTA|Fuji|Eugenol|ionomer|kẽm'.split('|').map(k => [k, 'NK-ALL']),
  // 14/12/2026 — THIẾT BỊ (người dùng: theo dõi cả gói thiết bị nhãn khoa / nha khoa; máy phaco, siêu âm mắt, ghế nha, tay khoan… đã có từ gốc bao trùm)
  ...'hiển vi|đèn khe|OCT|laser|IOL|sinh trắc|thị trường|thị lực|tròng'.split('|').map(k => [k, 'MK-TB']),
  ...'Panorama|CBCT|Cone|vôi|chóp|Apex|Micromotor|Piezo|CAD|trong miệng|sứ|Labo'.split('|').map(k => [k, 'NK-TB']),
  // 16/12/2026 — vòng / móc MỞ RỘNG ĐỒNG TỬ (người dùng: chuẩn bị phân phối vòng Malyugin của MST; tải từ 01/01/2024)
  ...'đồng tử|mống|Malyugin|Iris|Pupil|Retractor|Expander|Hook|IFIS'.split('|').map(k => [k, 'MK-ALL']),
  ['móc', 'MK-ALL; MK-MOC-BE'],
  // 24/12/2026 — GHIM DA (Manipler): phủ đủ tên hàng ghim da + mặt hàng cho biết SỐ CA MỔ của các chuyên khoa có thể dùng ghim da (tải từ 01/01/2024). Lý do từng từ: docs/kqtt-tu-khoa.md
  ...'da|bấm|Skin|Staple|Staples|Manipler|đóng vết|vết mổ'.split('|').map(k => [k, 'NG-MANIPLER']),
  ...'háng|khớp|gối|chỏm|chuôi|cối|xi măng'.split('|').map(k => [k, 'NG-KHOP']),
  ...'nẹp|đinh'.split('|').map(k => [k, 'NG-CTCH']),
  ...'sống|đĩa đệm|đa trục|sọ|não|vá màng|phổi|van tim|mạch nhân tạo|khâu nối|thoát vị|bụng|đẻ|lấy thai|sanh|sản khoa|bỏng|khăn|săng|toan|dẫn lưu'.split('|').map(k => [k, 'NG-CK'])
];
// Bộ tải trước, xong đủ bộ thì máy chủ email ngay (botKqtt op=batch, máy chủ v1.3): từ mới theo thứ tự cần nhất + từ khoá ghim da đã có (cập nhật tới hôm nay)
const BATCH = { title: 'ghim da và số ca mổ các chuyên khoa', kws: 'da;bấm;Skin;Staple;Staples;Manipler;đóng vết;vết mổ;Ghim;Stapler;Khâu da;Đính da;kìm;kẹp;háng;khớp;gối;chỏm;chuôi;cối;xi măng;nẹp;đinh;sống;đĩa đệm;đa trục;khăn;săng;toan;'
  + 'sọ;não;vá màng;phổi;van tim;mạch nhân tạo;khâu nối;thoát vị;bụng;lấy thai;đẻ;sanh;sản khoa;bỏng;dẫn lưu' };
const OFF = [['nha khoa', 'nha'], ['nội nha', 'nha'], ['Ống tủy', 'tủy'], ['mũi khoan', 'mũi + khoan'], ['Mài kẽ', 'Mài'], ['Keo dán', 'dán'], ['Vùng bè', 'bè'], ['nội nhãn', 'nhãn'], ['áp tròng', 'tròng']];
const low = s => s.normalize('NFC').toLowerCase().trim();
if (new Set(ADD.map(a => low(a[0]))).size !== ADD.length) { console.error('Danh sách thêm có từ trùng'); process.exit(1); }
const L = await post({ op: 'list' });
if (!L.ok) { console.error('Không đọc được danh sách từ khoá:', L.error || L.code); process.exit(1); }
const have = new Map(L.kws.map(k => [low(k.kw), k]));
const isOn = k => k.off === undefined ? !!k.on : !k.off;   // máy chủ v1.3: on = thuộc lượt tải kế, off = người dùng đã ngừng
const pend = L.kws.filter(k => isOn(k) && (!k.to || k.to < L.today.slice(0, 8) + '01'));
console.log('Tháng ' + (L.due && L.due.month) + ': ' + (L.due && L.due.done ? 'đã tải xong' : 'chưa tải') + ' · lần cuối ' + ((L.due && L.due.last) || '-'));
console.log('Từ khoá chưa tải tới tháng này (' + pend.length + '): ' + pend.map(k => k.kw + ' (tới ' + (k.to || '-') + ')').join(' · '));
console.log('Đang có', L.kws.length, 'từ khoá,', L.kws.filter(isOn).length, 'đang dùng · nhóm:', L.groups.map(g => g.c).join(', '));
const okG = c => L.groups.some(g => g.c === c);
let nAdd = 0, nOff = 0, nWait = 0;
for (const [kw, g] of ADD) {
  if (have.has(low(kw))) { console.log('= đã có', kw); continue; }
  if (!g.split(/;\s*/).every(okG)) { nWait++; console.log('… chờ Deploy backend (máy chủ chưa có nhóm ' + g + '):', kw); continue; }
  console.log((RUN ? '+ thêm ' : '+ (thử) ') + kw + ' ⇒ ' + g);
  if (RUN) { const r = await post({ op: 'add', kw, groups: g, mode: 'Khớp tất cả từ' }); if (!r.ok) console.log('  lỗi', r.error); else if (r.exists) console.log('  máy chủ báo đã có'); else nAdd++; }
}
for (const [kw, by] of OFF) {
  const k = have.get(low(kw)); if (!k) { console.log('? không thấy', kw); continue; } if (!isOn(k)) { console.log('= đã ngừng', kw); continue; }
  console.log((RUN ? '- ngừng ' : '- (thử) ngừng ') + kw + ' (đã có «' + by + '» bao trùm)');
  if (RUN) { const r = await post({ op: 'onoff', kw, on: '0', note: 'Ngừng 13/12/2026: từ gốc «' + by + '» đã bao trùm (dữ liệu cũ giữ nguyên)' }); if (!r.ok) console.log('  lỗi', r.error); else nOff++; }
}
// 16/12/2026: ưu tiên tải trước (vòng / móc mở rộng đồng tử + từ gốc mắt / nhãn bao trùm) — máy chủ trả lên đầu danh sách tiện ích
// 24/12/2026: bộ ghim da lên trước bộ đồng tử
const PRI = BATCH.kws.split(';').slice(0, 45).join(';') + ';Malyugin;đồng tử;mống;móc;Iris;Pupil;Retractor;Expander;IFIS;Hook;mắt;nhãn';
console.log((RUN ? 'Ưu tiên: ' : 'Ưu tiên (thử): ') + PRI);
if (RUN) { const r = await post({ op: 'pri', kws: PRI, clear: '1' }); console.log(r.ok ? '  máy chủ: ' + (r.pri || []).join(' · ') : '  lỗi ' + (r.error || r.code)); }
// 24/12/2026: đặt BỘ tải trước + email khi xong (KQTT_BATCH=1, chỉ khi máy chủ đã có đủ từ khoá)
if (process.env.KQTT_BATCH === '1') {
  if (nWait || !/^(1\.[3-9]|[2-9])/.test(L.v || '')) console.log('Chưa đặt bộ: máy chủ v' + L.v + ', còn ' + nWait + ' từ khoá chờ nhóm mới');
  else { console.log((RUN ? 'Đặt bộ: ' : 'Đặt bộ (thử): ') + BATCH.title + ' — ' + BATCH.kws.split(';').length + ' từ khoá');
    if (RUN) { const r = await post(Object.assign({ op: 'batch' }, BATCH)); console.log(r.ok ? '  còn chờ tải: ' + r.left.length : '  lỗi ' + (r.error || r.code)); } }
}
if (nWait) console.log(nWait + ' từ khoá chờ nhóm mới trên máy chủ');
console.log(RUN ? 'Xong: thêm ' + nAdd + ' · ngừng ' + nOff : 'Chạy thử xong (KQTT_MODE=run để áp dụng)');
