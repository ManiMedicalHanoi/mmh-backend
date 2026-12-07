/**
 * LƯU TRỮ BÁO CÁO MMH SOCIAL PULSE (PDF) VÀO DRIVE · v1.0 · 07/12/2026 (người dùng yêu cầu: báo cáo tuần / tháng có PDF đính kèm + lưu 1 thư mục làm record)
 * Backend social KHÔNG có quyền Drive (thêm quyền ⇒ chủ script phải cấp lại, web app gián đoạn) ⇒ social gửi PDF (base64, POST) tới đây.
 * action spArchive {key = 8 ký tự cuối Script ID training, kind: week | month, name: tên file .pdf, b64}
 *   ⇒ My Drive của chủ Training Hub ▸ "MMH Social Pulse · Báo cáo" ▸ "Báo cáo tuần" | "Báo cáo tháng" (ID ở Script Property SPA_FOLDER),
 *   cùng tên ⇒ file cũ vào Thùng rác (gửi lại không nhân bản). Thư mục chia sẻ "ai trong tổ chức có link được xem" (lỗi thì bỏ qua).
 *   Trả { ok, url (file), folder (link thư mục mẹ) }.
 */
var SPA = { ROOT: 'MMH Social Pulse · Báo cáo', SUB: { week: 'Báo cáo tuần', month: 'Báo cáo tháng' } };

function spaSub_(parent, name) {
  var it = parent.getFoldersByName(name);
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; }
  return parent.createFolder(name);
}

function spaRoot_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('SPA_FOLDER'), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) {
    f = DriveApp.createFolder(SPA.ROOT);
    try { f.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
    P.setProperty('SPA_FOLDER', f.getId());
  }
  return f;
}

function apiSpArchive(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return { ok: false, code: 'KEY' };
  var name = hubNorm(p.name).replace(/[\\\/:*?"<>|]/g, '_').slice(0, 150), b64 = String(p.b64 || '');
  if (!name || !b64) return { ok: false, error: 'Thiếu tên file / nội dung' };
  if (!/\.pdf$/i.test(name)) name += '.pdf';
  var root = spaRoot_(), dir = spaSub_(root, SPA.SUB[p.kind] || 'Khác');
  var old = dir.getFilesByName(name); while (old.hasNext()) { try { old.next().setTrashed(true); } catch (e) {} }
  var f = dir.createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', name));
  return { ok: true, url: f.getUrl(), id: f.getId(), folder: root.getUrl(), sub: dir.getUrl() };
}
