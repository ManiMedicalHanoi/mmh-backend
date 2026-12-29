/* ════════════════════════════════════════════════════════════════════════════════════════
   RH_KamInvite.gs — v1.0 (29/12/2026, người dùng yêu cầu)
   Đổi ngày giờ + mục tiêu + gửi thư mời cho ĐÚNG 1 buổi "Kỹ năng quản lý khách hàng trọng điểm (key account)" (Sales team, trainer Giang).
   Thư mời = apiSendInvite như nút "Gửi thư mời" (tạo thư mục tài liệu, tick Pre - Training, thông báo trong app); người nhận = Target Audience của buổi.
   Kho công khai ⇒ giới hạn chặt: 1 buổi cố định, hết ngày KMI.UNTIL thì mọi lệnh ghi bị từ chối, thư mời chỉ gửi 1 lần, không nhận người nhận từ tham số.
   Ping: training?action=rhKamInvite&key=<8 ký tự cuối Script ID>&op=status|time|goal|preview|send&full=1
     status  : dòng của buổi (chỉ đọc)
     time    : ghi ngày + giờ theo KMI
     goal    : ghi cột Mục tiêu = t (người dùng duyệt xong mới chạy; chưa chạy thì send bị từ chối)
     preview : nội dung thư mời + người nhận (KHÔNG gửi)
     send    : gửi thư mời (1 lần, Script Property KMI.PROP)
   ════════════════════════════════════════════════════════════════════════════════════════ */
var KMI = {SID: 'S20261210-118', DATE: '2026-12-29', FROM: '13:30', TO: '14:30', UNTIL: '2026-12-29', BY: 'mmh.product', PROP: 'KMI_SENT_S20261210_118', GOAL: 'KMI_GOAL_S20261210_118'};

function kmiView_() {
  hubCacheClear('sessions');
  var s = hubFindSession(KMI.SID);
  if (!s) throw new Error('Không tìm thấy buổi ' + KMI.SID);
  var cell = hubReportSheet().getRange(s.row, HUB.COL.DATE);
  return {row: s.row, sid: s.sid, date: s.date, cell: cell.getDisplayValue(), from: s.timeFrom, to: s.timeTo, topic: s.topic, purpose: s.purpose,
          trainer: s.trainer, audience: s.audience, status: s.status, preSent: s.preSent, hasMeet: !!s.meetingLink, hasFolder: !!s.folderUrl};
}

function apiRhKamInvite(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return {ok: false, code: 'KEY'};
  var op = hubNorm(p.op) || 'status', P = PropertiesService.getScriptProperties();
  if (op === 'status') return {ok: true, op: op, s: kmiView_(), sent: P.getProperty(KMI.PROP) || ''};
  if (Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') > KMI.UNTIL) return {ok: false, code: 'EXPIRED'};

  if (op === 'time' || op === 'goal') {
    var goal = hubNorm(p.t);
    if (op === 'goal' && (goal.length < 20 || goal.length > 900)) return {ok: false, error: 'Mục tiêu cần 20 đến 900 ký tự'};
    var before = kmiView_();
    hubWithLock(function(){
      var sh = hubReportSheet(), C = HUB.COL;
      if (hubNorm(sh.getRange(before.row, C.SID).getValue()) !== KMI.SID) throw new Error('Dòng đã dời, chưa ghi gì.');
      if (op === 'time') {
        sh.getRange(before.row, C.DATE).setValue(Utilities.parseDate(KMI.DATE, hubReportSheet().getParent().getSpreadsheetTimeZone(), 'yyyy-MM-dd'));
        sh.getRange(before.row, C.TIME_FROM, 1, 2).setValues([[KMI.FROM, KMI.TO]]);
      } else { sh.getRange(before.row, C.PURPOSE).setValue(goal); P.setProperty(KMI.GOAL, '1'); }
      SpreadsheetApp.flush();
      hubCacheClear('sessions');
    });
    hubLog('INFO', 'rhKamInvite', KMI.SID + ' ' + op, op === 'time' ? KMI.DATE + ' ' + KMI.FROM + '-' + KMI.TO : '');
    return {ok: true, op: op, before: before, after: kmiView_()};
  }

  var u = hubFindUser(KMI.BY + '@' + HUB.SEND_DOMAIN);
  if (!u) return {ok: false, error: 'Không thấy người gửi.'};
  u.role = 'admin';
  if (op === 'preview') {
    var v = apiPreviewInvite({sid: KMI.SID, kind: 'pre'}, u);
    return {ok: !!v.ok, op: op, error: v.error, subject: v.subject, text: v.text, to: mmhAddr_(v.recipients || []), quota: v.quota};
  }
  if (op === 'send') {
    var s = kmiView_();
    if (!P.getProperty(KMI.GOAL)) return {ok: false, code: 'GOAL', error: 'Mục tiêu chưa được duyệt, chưa gửi.'};
    if (s.date !== KMI.DATE || s.from !== KMI.FROM || s.to !== KMI.TO || s.status !== 'Plan') return {ok: false, error: 'Buổi chưa đúng ngày giờ / trạng thái, chưa gửi.', s: s};
    var first = hubWithLock(function(){ if (P.getProperty(KMI.PROP)) return false; P.setProperty(KMI.PROP, 'đang gửi ' + hubFmt(new Date(), 'dd/MM/yyyy HH:mm')); return true; });
    if (!first) return {ok: false, code: 'SENT', sent: P.getProperty(KMI.PROP)};
    var r = apiSendInvite({sid: KMI.SID, kind: 'pre'}, u);
    if (!r.ok) { P.deleteProperty(KMI.PROP); return {ok: false, op: op, error: r.error}; }
    P.setProperty(KMI.PROP, 'đã gửi ' + hubFmt(new Date(), 'dd/MM/yyyy HH:mm') + ' · ' + (r.recipients || []).length + ' người');
    return {ok: true, op: op, message: r.message, to: mmhAddr_(r.recipients || []), cc: mmhAddr_(r.cc || []), s: kmiView_()};
  }
  return {ok: false, error: 'op = status | time | goal | preview | send'};
}
