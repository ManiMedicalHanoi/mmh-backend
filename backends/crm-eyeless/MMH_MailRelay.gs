/* ════════════════════════════════════════════════════════════════════
   MMH_MailRelay.gs — HÀNG CHỜ EMAIL TỰ ĐỘNG gửi bằng hộp thư hệ thống mmh.notify (03/12/2026, người dùng yêu cầu:
   email tự động không gửi từ mmh.product). GIỐNG HỆT ở training · marketing · backoffice · crm-dental · crm-surgical · crm-eyeless · tender-info · social (sửa 1 nơi chép sang nơi kia).
   mmhAutoRun_ / mmhAutoMail_ (MMH_MailDomain.gs) ⇒ mmhRelayPut_ ghi thư vào sheet ẨN _MAIL_RELAY của Training Master
   (1 dòng / thư; JSON thư + ảnh nhúng + đính kèm base64 chia khúc 45.000 ký tự từ cột K) ⇒ Training Hub (RH_MailRelay.gs, trigger hwWarm)
   gọi workflow mail-relay.yml ⇒ tools/notify/relay.py gửi bằng mmh.notify (SMTP) ⇒ đánh dấu đã gửi.
   ⭐ 31/12/2026: nguồn bắt đầu bằng 'P:' (thư người bấm gửi, MailApp của mmh.product hết hạn mức) ⇒ Training Hub tự gửi bằng Gmail API của mmh.product, relay.py không lấy.
   Quá 30 phút chưa gửi ⇒ Training Hub gửi thay bằng mmh.product (không mất email). Lỗi ghi hàng chờ ⇒ trả false ⇒ gửi như cũ.
   ════════════════════════════════════════════════════════════════════ */
var MR = { VER: '1.0', MASTER: '1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ', SHEET: '_MAIL_RELAY', CHUNK: 45000, MAX: 2000000, COL0: 11,
  HEAD: ['ID', 'Tạo lúc', 'Nguồn', 'Trạng thái', 'Số lần lấy', 'Lấy lúc', 'Xong lúc', 'Ghi chú', 'Người nhận', 'Tiêu đề', 'Nội dung (JSON, nhiều cột)'] };
function mrSheet_() {
  var ss = SpreadsheetApp.openById(MR.MASTER), sh = ss.getSheetByName(MR.SHEET);
  if (!sh) {
    sh = ss.insertSheet(MR.SHEET);
    sh.getRange(1, 1, 1, MR.HEAD.length).setValues([MR.HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
    try { sh.hideSheet(); } catch (e) {}
  }
  return sh;
}
function mrBlob_(x) { return (x && typeof x.getBytes === 'function') ? x : (x && typeof x.getBlob === 'function' ? x.getBlob() : null); }
function mrSer_(o) {
  var att = [], inl = {};
  [].concat(o.attachments || []).forEach(function (x) {
    var b = mrBlob_(x); if (b) att.push({ name: b.getName() || 'file', type: b.getContentType() || 'application/octet-stream', b64: Utilities.base64Encode(b.getBytes()) });
  });
  for (var k in (o.inlineImages || {})) {
    var b2 = mrBlob_(o.inlineImages[k]); if (b2) inl[k] = { type: b2.getContentType() || 'image/png', b64: Utilities.base64Encode(b2.getBytes()) };
  }
  return JSON.stringify({ to: String(o.to || ''), cc: String(o.cc || ''), bcc: String(o.bcc || ''), replyTo: String(o.replyTo || ''),
    subject: String(o.subject || ''), htmlBody: o.htmlBody ? String(o.htmlBody) : '', body: o.body ? String(o.body) : '',
    name: String(o.name || ''), att: att, inl: inl });
}
/** Xếp 1 thư vào hàng chờ. Trả true = đã xếp (KHÔNG gửi bằng MailApp nữa); false = gửi như cũ. */
function mmhRelayPut_(o, src) {
  try {
    if (PropertiesService.getScriptProperties().getProperty('MMH_RELAY') === '0') return false;
    if (!o || !String(o.to || '').trim()) return false;
    var js = mrSer_(o);
    if (js.length > MR.MAX) return false;
    var parts = [];
    for (var i = 0; i < js.length; i += MR.CHUNK) parts.push('~' + js.slice(i, i + MR.CHUNK));   /* '~': ô không bị hiểu là công thức / số */
    var id = 'M' + Utilities.getUuid().replace(/-/g, '').slice(0, 14);
    var row = [id, Date.now(), String(src || 'auto'), 'wait', 0, '', '', '', '~' + String(o.to || '').slice(0, 300), '~' + String(o.subject || '').slice(0, 200)].concat(parts);
    mrSheet_().appendRow(row);   /* 31/12/2026: appendRow ghi trọn 1 dòng ⇒ nhiều máy chủ xếp thư cùng lúc không đè lên nhau */
    if (typeof mrKick_ === 'function') { try { mrKick_(); } catch (e2) {} }
    return true;
  } catch (e) { Logger.log('mmhRelayPut_: ' + (e && e.message || e)); return false; }
}
