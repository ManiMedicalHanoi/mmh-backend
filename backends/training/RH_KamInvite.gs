/* ════════════════════════════════════════════════════════════════════════════════════════
   RH_KamInvite.gs — v1.1 (29/12/2026, người dùng yêu cầu)
   Đổi ngày giờ + mục tiêu + gửi thư mời cho ĐÚNG 1 buổi "Kỹ năng quản lý khách hàng trọng điểm (key account)" (Sales team, trainer Giang).
   Thư mời = apiSendInvite như nút "Gửi thư mời" (tạo thư mục tài liệu, tick Pre - Training, thông báo trong app);
   To = Target Audience của buổi · CC = Giám đốc (KMI.CC) + người gửi. Nội dung + người nhận cố định trong code, không nhận từ tham số.
   Kho công khai ⇒ 1 buổi cố định, hết ngày KMI.UNTIL thì từ chối, chỉ gửi 1 lần, kết quả trả về CHỈ số đếm (không email, không link).
   Ping: training?action=rhKamInvite&key=<8 ký tự cuối Script ID>&op=status|go&full=1
     status : dòng của buổi (chỉ đọc)
     go     : ghi ngày, giờ, mục tiêu ⇒ đọc lại đúng hết mới gửi thư mời (sai ⇒ KHÔNG gửi)
   v1.1: ô Actual Date có luật kiểm dữ liệu riêng, setValue(đối tượng Date) bị bỏ qua không báo lỗi ⇒ ghi CHỮ yyyy-mm-dd rồi đọc lại.
   ════════════════════════════════════════════════════════════════════════════════════════ */
var KMI = {
  SID: 'S20261210-118', DATE: '2026-12-29', DMY: '29/12/2026', FROM: '13:30', TO: '14:30', UNTIL: '2026-12-29',
  BY: 'mmh.product', CC: ['nt.ha'], PROP: 'KMI_SENT_S20261210_118',
  GOAL: ['Sau buổi đào tạo, mỗi Sales:',
    '1. Xác định được khách hàng trọng điểm trong địa bàn của mình dựa trên số liệu (doanh số, nhu cầu, gói thầu), không theo cảm tính.',
    '2. Nắm được các thông tin cần quản lý ở một khách hàng trọng điểm: người ra quyết định, sản phẩm đang dùng, đối thủ, thời điểm thầu.',
    '3. Lập được kế hoạch hành động cho 3 khách hàng trọng điểm đầu tiên và cập nhật lên MMH CRM.'].join('\n')
};

function kmiView_() {
  hubCacheClear('sessions');
  var s = hubFindSession(KMI.SID);
  if (!s) throw new Error('Không tìm thấy buổi ' + KMI.SID);
  return {row: s.row, date: s.date, from: s.timeFrom, to: s.timeTo, goalOk: hubNorm(s.purpose) === KMI.GOAL, status: s.status,
          preSent: s.preSent, hasMeet: !!s.meetingLink, hasFolder: !!s.folderUrl};
}

function apiRhKamInvite(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return {ok: false, code: 'KEY'};
  var op = hubNorm(p.op) || 'status', P = PropertiesService.getScriptProperties();
  if (op === 'status') return {ok: true, op: op, s: kmiView_(), sent: P.getProperty(KMI.PROP) || ''};
  if (op !== 'go') return {ok: false, error: 'op = status | go'};
  if (Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') > KMI.UNTIL) return {ok: false, code: 'EXPIRED'};
  if (P.getProperty(KMI.PROP)) return {ok: false, code: 'SENT', sent: P.getProperty(KMI.PROP)};

  /* 1. ghi ngày, giờ, mục tiêu */
  var row = kmiView_().row;
  hubWithLock(function(){
    var sh = hubReportSheet(), C = HUB.COL;
    if (hubNorm(sh.getRange(row, C.SID).getValue()) !== KMI.SID) throw new Error('Dòng đã dời, chưa ghi gì.');
    sh.getRange(row, C.TIME_FROM, 1, 2).setValues([[KMI.FROM, KMI.TO]]);
    sh.getRange(row, C.PURPOSE).setValue(KMI.GOAL);
    [KMI.DATE, KMI.DMY].some(function(v){
      if (kmiView_().date === KMI.DATE) return true;
      sh.getRange(row, C.DATE).setValue(v); SpreadsheetApp.flush();
      return kmiView_().date === KMI.DATE;
    });
  });

  /* 2. đọc lại từ sheet: sai bất kỳ ô nào ⇒ không gửi */
  var s = kmiView_();
  if (s.date !== KMI.DATE || s.from !== KMI.FROM || s.to !== KMI.TO || !s.goalOk || s.status !== 'Plan') return {ok: false, code: 'CHECK', error: 'Sheet chưa đúng, chưa gửi thư.', s: s};
  var u = hubFindUser(KMI.BY + '@' + HUB.SEND_DOMAIN);
  if (!u) return {ok: false, error: 'Không thấy người gửi.', s: s};
  u.role = 'admin';
  var v = apiPreviewInvite({sid: KMI.SID, kind: 'pre'}, u);
  if (!v.ok || v.text.indexOf(KMI.DMY + ' · ' + KMI.FROM + ' – ' + KMI.TO) < 0 || v.text.indexOf(KMI.GOAL) < 0) return {ok: false, code: 'TEXT', error: 'Nội dung thư chưa đúng, chưa gửi.', s: s};

  /* 3. gửi 1 lần */
  var first = hubWithLock(function(){ if (P.getProperty(KMI.PROP)) return false; P.setProperty(KMI.PROP, 'đang gửi ' + hubFmt(new Date(), 'dd/MM/yyyy HH:mm')); return true; });
  if (!first) return {ok: false, code: 'SENT', sent: P.getProperty(KMI.PROP)};
  var r = apiSendInvite({sid: KMI.SID, kind: 'pre', cc: KMI.CC.map(function(x){ return x + '@' + HUB.SEND_DOMAIN; }).join(',')}, u);
  if (!r.ok) { P.deleteProperty(KMI.PROP); return {ok: false, op: op, error: r.error, s: s}; }
  var n = (r.recipients || []).length, c = (r.cc || []).length;
  P.setProperty(KMI.PROP, 'đã gửi ' + hubFmt(new Date(), 'dd/MM/yyyy HH:mm') + ' · To ' + n + ' · CC ' + c);
  hubLog('INFO', 'rhKamInvite', KMI.SID + ' go', P.getProperty(KMI.PROP));
  return {ok: true, op: op, to: n, cc: c, s: kmiView_()};
}
