/**
 * MMH_SheetReplace.gs — 10/12/2026 (người dùng yêu cầu: "sửa lại file cũ", giữ link Google Sheet)
 * Ghi đè NỘI DUNG 1 Google Sheet bằng 1 file .xlsx trên Drive (Drive v2 Files.update + convert) ⇒ cùng ID, cùng link, cùng quyền chia sẻ.
 * Dùng khi phiên Claude chỉ có kết nối Google Drive (không có Google Sheets): Claude tải .xlsx lên Drive (không chuyển đổi) rồi gọi lệnh này.
 * action=botSheetReplace&key=<8 ký tự cuối Script ID tender-info>&src=<id file .xlsx>&dst=<id Google Sheet>[&op=dry|run][&trash=1]
 * An toàn: chỉ nhận dst là Google Sheet mà tài khoản chạy script là CHỦ, tiêu đề bắt đầu bằng SR.ALLOW; src phải là .xlsx; op mặc định dry (chỉ xem).
 */
var SR = { ALLOW: ['Dental Suture Benchmark'] };

function wtsrDo_(p) {
  const src = wtS_(p.src), dst = wtS_(p.dst), op = wtS_(p.op) || 'dry';
  if (!src || !dst) return { ok: false, error: 'Thiếu src / dst.' };
  const me = Session.getEffectiveUser().getEmail();
  const s = Drive.Files.get(src, { supportsAllDrives: true });
  const d = Drive.Files.get(dst, { supportsAllDrives: true });
  const info = { src: { title: s.title, mime: s.mimeType, size: s.fileSize }, dst: { title: d.title, mime: d.mimeType, owner: (d.owners || []).map(function (o) { return o.emailAddress; }) } };
  if (d.mimeType !== MimeType.GOOGLE_SHEETS) return { ok: false, error: 'dst không phải Google Sheet.', info: info };
  if (!SR.ALLOW.some(function (a) { return String(d.title).indexOf(a) === 0; })) return { ok: false, error: 'dst không nằm trong danh sách được phép ghi đè.', info: info };
  if ((d.owners || []).map(function (o) { return o.emailAddress; }).indexOf(me) < 0) return { ok: false, error: 'Tài khoản chạy script không phải chủ dst.', info: info };
  if (!/spreadsheetml|excel/.test(String(s.mimeType))) return { ok: false, error: 'src phải là file .xlsx.', info: info };
  if (op !== 'run') return { ok: true, dry: true, info: info };
  const blob = DriveApp.getFileById(src).getBlob();
  const u = Drive.Files.update({ title: d.title }, dst, blob, { convert: true, supportsAllDrives: true });
  const ss = SpreadsheetApp.openById(dst);
  const tabs = ss.getSheets().map(function (sh) { return sh.getName() + ' (' + sh.getLastRow() + ')'; });
  if (wtS_(p.trash) === '1') { try { DriveApp.getFileById(src).setTrashed(true); info.srcTrashed = true; } catch (e) { info.trashErr = String(e.message || e); } }
  return { ok: true, done: true, title: u.title, modified: u.modifiedDate, tabs: tabs, info: info };
}
