// VÉ DỊCH VỤ cho bot GitHub gọi 5 máy chủ CRM (28/12/2026) — xem MMH_Access.gs ở backends/crm-*, tools/lib/svc.mjs.
// botSvc (chỉ khoá WT_BOT_KEY) ⇒ vé hạn 3 giờ = base64({k:'svc', i, x}) + '.' + HMAC bằng RH_Secret + '|svc'
// (khoá ký khác phiên đăng nhập ⇒ vé không dùng thay phiên của người dùng được). Không ghi Sheet, không ghi nhật ký vé.
function wtSvc_() {
  const book = SpreadsheetApp.openById(WT.MASTER_ID), sec = book.getSheetByName('RH_Secret'), s = sec ? wtS_(sec.getRange(2, 1).getValue()) : '';
  if (s.length < 32) return { ok: false, code: 'SECRET', error: 'Chưa có khoá ký.' };
  const now = Date.now(), data = Utilities.base64EncodeWebSafe(JSON.stringify({ k: 'svc', i: now, x: now + 3 * 3600 * 1000 })).replace(/=+$/, '');
  return { ok: true, svc: data + '.' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(data, s + '|svc')).replace(/=+$/, '') };
}
