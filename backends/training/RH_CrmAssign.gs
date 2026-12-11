/**
 * ============================================================================
 *  ★ v3.74 (11/12/2026) — GIAO / NHẮC VIỆC TRÊN CRM (sheet CRM_Assign trong Training Master)
 * ----------------------------------------------------------------------------
 *  Quản lý (Admin / Director / HOD / Team lead) giao việc cho Sales mọi nhóm CRM (Dental · Surgical · Eyeless VN,
 *  Thailand Surgical · Thailand Dental). Mỗi lần giao:
 *   · Sales nhận email (tên người gửi = người giao, Reply-To = người giao, CC người giao) + dòng RH_Notify (chuông "Nhắc tôi" của CRM);
 *   · nhóm Thái ⇒ email + chuông bằng tiếng Anh;
 *   · Sales bấm Xong (kèm kết quả) ⇒ email + chuông báo người giao; trao đổi 2 chiều (reply) ⇒ email + chuông bên kia;
 *   · người giao bấm Nhắc ⇒ email + chuông nhắc lại; mỗi sáng (07:30–10:00, T2–T7) việc đến hạn hôm nay / ngày mai / quá hạn
 *     ⇒ 1 chuông + 1 email tổng hợp / người (hàng chờ mmh.notify), mỗi việc tối đa 1 lần / ngày.
 *  Tách riêng khỏi RH_Assign (Report Hub) để danh sách Report Hub không lẫn việc CRM.
 *  API: action crmAssign, op = list | add | done | reply | remind | cancel | seen (phiên email tk bắt buộc với add / remind / cancel)
 *       op = tick&key=<8 ký tự cuối Script ID> (chạy nhắc sáng ngay, dry=1 xem trước).
 * ============================================================================
 */
var CRA = {
  SHEET : 'CRM_Assign',
  HEADER: ['Id', 'CreatedAt', 'Team', 'Pic', 'Assigner', 'Title', 'Note', 'Acc', 'Due', 'Kind', 'SeenAt', 'DoneAt',
           'Result', 'Replies', 'Rid', 'Status', 'LastRemind', 'RemindN'],
  KEEP_DAYS: 120,
  APP: 'https://manimedicalhanoi.github.io/MMH-CRM/',
  TEAMS: { dental:'Dental VN', surgical:'Surgical VN', eyeless:'Eyeless VN', thai:'Thailand Surgical', thaid:'Thailand Dental' },
  KINDS: { visit:['Đi địa bàn / gặp khách', 'Customer visit'], call:['Gọi / nhắn khách', 'Call / message customer'],
           order:['Đơn hàng', 'Order'], tender:['Thầu / cơ hội', 'Tender / opportunity'], report:['Báo cáo', 'Report'], other:['Việc khác', 'Other task'] }
};
function craEn_(team) { return /^thai/.test(String(team || '')); }
function craT_(team, vi, en) { return craEn_(team) ? en : vi; }
function craSheet_() { return hubCached('shCrmAssign', function(){ return hubEnsureHeader(hubSheet(CRA.SHEET, true), CRA.HEADER); }); }
function craRead_() {
  var sh = craSheet_(), last = sh.getLastRow(); if (last < 2) return [];
  var V = sh.getRange(2, 1, last - 1, CRA.HEADER.length).getValues(), out = [];
  for (var i = 0; i < V.length; i++) {
    var r = V[i]; if (!hubNorm(r[0])) continue;
    var rep = []; try { rep = r[13] ? JSON.parse(r[13]) : []; } catch (e) {}
    out.push({ row:i + 2, id:hubNorm(r[0]), at:rhaIso(r[1]), team:hubNorm(r[2]), pic:hubNorm(r[3]), by:hubNorm(r[4]), title:hubNorm(r[5]),
      note:hubNorm(r[6]), acc:hubNorm(r[7]), due:rhaDay(r[8]), kind:hubNorm(r[9]) || 'other', seenAt:rhaIso(r[10]), doneAt:rhaIso(r[11]),
      result:hubNorm(r[12]), replies:rep, rid:hubNorm(r[14]), st:hubNorm(r[15]) || 'open', lastRemind:rhaIso(r[16]), remindN:+r[17] || 0 });
  }
  return out;
}
function craPub_(a) {
  return { id:a.id, at:a.at, team:a.team, pic:a.pic, by:a.by, title:a.title, note:a.note, acc:a.acc, due:a.due, kind:a.kind,
           seen:!!a.seenAt, seenAt:a.seenAt, done:a.st === 'done', doneAt:a.doneAt, result:a.result, replies:a.replies, st:a.st,
           lastRemind:a.lastRemind, remindN:a.remindN };
}
function craMe_(p, strict) {
  if (hubNorm(p.tk)) {
    var c = rhCheck(p.tk);
    if (c.u) return { pic:c.u.pic, local:c.u.local, level:c.u.level, admin:c.u.admin, title:c.u.title, verified:true };
    if (strict) throw new Error(c.err || 'Chưa đăng nhập.');
  }
  if (strict) throw new Error('Cần đăng nhập email công ty.');
  var a = rhaActor(p); return { pic:a.pic, local:a.local, level:'', admin:false, verified:false };
}
function craCanAssign_(me) { return !!me.admin || /director|hod|lead/.test(String(me.level || '')) || /leader|head|director|manager/i.test(String(me.title || '')); }
function craUrl_(id) { return CRA.APP + '#asg=' + encodeURIComponent(id); }
function craDueTxt_(d, team) {
  var dt = hubToDate(d); if (!dt) return '';
  return hubFmt(dt, craEn_(team) ? 'dd MMM yyyy' : 'dd/MM/yyyy');
}
/** ghi 1 dòng RH_Notify (chuông CRM) */
function craBell_(to, kind, title, text, url, by, id) {
  try {
    rhnSheet_().appendRow(['N' + hubFmt(new Date(), 'yyMMddHHmmss') + Math.floor(Math.random() * 900 + 100), new Date(), to, 'CRM', kind,
      String(title).slice(0, 200), String(text || '').slice(0, 500), url, by, '', id, '']);
  } catch (e) { hubLog('ERROR', 'crmAssign', 'Không ghi được thông báo cho ' + to, e.message); }
}
function craRows_(a, extra) {
  var en = craEn_(a.team), k = CRA.KINDS[a.kind] || CRA.KINDS.other;
  return [[en ? 'Task' : 'Công việc', '<b>' + hubEsc(a.title) + '</b>'], [en ? 'Type' : 'Loại việc', en ? k[1] : k[0]],
          [en ? 'Customer' : 'Khách hàng', hubEsc(a.acc)], [en ? 'Due date' : 'Hạn', craDueTxt_(a.due, a.team)],
          [en ? 'Assigned by' : 'Người giao', hubEsc(a.by)], [en ? 'Details' : 'Nội dung', hubEsc(a.note).replace(/\n/g, '<br>')]]
    .concat(extra || []).filter(function(r){ return r[1]; });
}
function craSign_(team) {
  return craEn_(team) ? mstP_('Best regards,<br>MMH CRM.') + '<tr><td style="' + MST.F + 'font-size:9pt;color:#7F7F7F;padding:8px 0 0 0;">Reply to this email to answer the person who assigned the task directly.</td></tr>'
                      : mstSign_('Hệ thống MMH CRM', 'Trả lời email này để trao đổi trực tiếp với người giao việc.');
}
function craMail_(o, auto) {
  try { if (auto && typeof mmhAutoMail_ === 'function') mmhAutoMail_(o, 'crmAssign'); else mmhMail_(o); return true; }
  catch (e) { hubLog('ERROR', 'crmAssign', 'Không gửi được email: ' + o.subject, e.message); return false; }
}
/** email giao việc / nhắc việc tới Sales */
function craMailAssign_(a, remind, msg) {
  var to = rhaEmailOf(a.pic), from = rhaEmailOf(a.by); if (!to) return false;
  var en = craEn_(a.team), url = craUrl_(a.id);
  var lead = remind
    ? (en ? '<b>' + hubEsc(a.by) + '</b> is reminding you about the task below' + (a.due ? ', due <b>' + craDueTxt_(a.due, a.team) + '</b>' : '') + '.'
          : '<b>' + hubEsc(a.by) + '</b> nhắc bạn công việc dưới đây' + (a.due ? ', hạn <b>' + craDueTxt_(a.due, a.team) + '</b>' : '') + '.')
    : (en ? '<b>' + hubEsc(a.by) + '</b> has assigned you a new task on MMH CRM.' : '<b>' + hubEsc(a.by) + '</b> giao cho bạn một công việc mới trên MMH CRM.');
  var html = mstDoc_([mstP_('Dear ' + hubEsc(a.pic) + ','), mstP_(lead),
    msg ? '<tr><td style="' + MST.F + 'font-size:11pt;padding:4px 0 10px 0;"><div style="border:1px solid ' + MST.LINE + ';padding:8px 12px;white-space:pre-wrap;">' + hubEsc(msg) + '</div></td></tr>' : '',
    mstH_(en ? '1. TASK DETAILS' : '1. THÔNG TIN CÔNG VIỆC'), mstKv_(craRows_(a)),
    mstH_(en ? '2. WHAT TO DO' : '2. VIỆC CẦN LÀM'),
    mstUl_(en ? ['Open the task on CRM: ' + mstA_('Open in MMH CRM', url), 'When finished, tap <b>Done</b> and write the result — ' + hubEsc(a.by) + ' will be notified.', 'Questions: reply to this email or write in the task on CRM.']
              : ['Mở công việc trên CRM: ' + mstA_('Mở trên MMH CRM', url), 'Làm xong: bấm <b>Xong</b> và ghi kết quả — ' + hubEsc(a.by) + ' sẽ nhận thông báo.', 'Cần trao đổi: trả lời email này hoặc viết ngay trong công việc trên CRM.']),
    craSign_(a.team)]);
  return craMail_({ to:to, cc:from && from !== to ? from : undefined, replyTo:from || undefined, name:a.by + ' (MMH CRM)',
    subject:(remind ? (en ? '[MMH CRM] Reminder: ' : '[MMH CRM] Nhắc việc: ') : (en ? '[MMH CRM] New task: ' : '[MMH CRM] Việc mới: ')) + a.title + ' [#' + a.id + ']',
    htmlBody:html }, false);
}

/* ───────── API ───────── */
function apiCrmAssign(p) {
  var op = hubNorm(p.op) || 'list';
  if (op === 'tick') return craTickApi_(p);
  var me = craMe_(p, /^(add|remind|cancel)$/.test(op));
  if (op === 'list') return craList_(me, p);
  if (op === 'add') return craAdd_(me, p);
  if (op === 'seen') return craSeen_(me, p);
  if (op === 'done') return craDone_(me, p);
  if (op === 'reply') return craReply_(me, p);
  if (op === 'remind') return craRemind_(me, p);
  if (op === 'cancel') return craCancel_(me, p);
  return { ok:false, error:'op?' };
}
function craList_(me, p) {
  var cut = new Date(Date.now() - CRA.KEEP_DAYS * 864e5), team = hubNorm(p.team);
  var all = craRead_().filter(function(a){ var d = new Date(a.at); return a.st !== 'cancel' && (isNaN(d.getTime()) || d >= cut); });
  var mine = all.filter(function(a){ return rhaSame(a.pic, me.pic); }).map(craPub_);
  var byMe = all.filter(function(a){ return rhaSame(a.by, me.pic) && (!team || a.team === team || craCanAssign_(me)); }).map(craPub_);
  return { ok:true, me:me.pic, can:craCanAssign_(me), mine:mine, byMe:byMe };
}
function craAdd_(me, p) {
  if (!craCanAssign_(me)) return { ok:false, code:'PERM', error:'Chỉ quản lý / trưởng nhóm được giao việc.' };
  var title = hubNorm(p.title).slice(0, 200), team = hubNorm(p.team), pics = hubNorm(p.pics || p.pic).split(',').map(hubNorm).filter(Boolean);
  if (!title || !pics.length) return { ok:false, error:'Thiếu tên công việc hoặc người nhận.' };
  if (!CRA.TEAMS[team]) team = 'dental';
  var rid = hubNorm(p.rid), kind = CRA.KINDS[hubNorm(p.kind)] ? hubNorm(p.kind) : 'other';
  var added = [];
  hubWithLock(function(){
    var cur = rid ? craRead_().filter(function(a){ return a.rid && a.rid.indexOf(rid + '|') === 0; }) : [];
    var sh = craSheet_();
    pics.forEach(function(pic, i){
      var r = rid ? rid + '|' + i : '';
      var dup = cur.filter(function(a){ return a.rid === r; })[0];
      if (dup) { added.push({ a:dup, old:true }); return; }
      var id = 'C' + hubFmt(new Date(), 'yyMMddHHmmss') + i + Math.floor(Math.random() * 90 + 10);
      var row = [id, new Date(), team, pic, me.pic, title, hubNorm(p.note).slice(0, 2000), hubNorm(p.acc).slice(0, 200), hubNorm(p.due), kind,
                 '', '', '', '[]', r, 'open', '', 0];
      sh.appendRow(row);
      added.push({ a:{ id:id, at:hubFmt(new Date(), "yyyy-MM-dd'T'HH:mm:ss"), team:team, pic:pic, by:me.pic, title:title, note:row[6], acc:row[7],
                       due:row[8], kind:kind, replies:[], st:'open', remindN:0 }, old:false });
    });
  });
  added.forEach(function(x){
    if (x.old) return;
    var a = x.a, en = craEn_(a.team);
    craBell_(a.pic, 'assign', (en ? 'New task from ' : 'Việc mới từ ') + a.by + ': ' + a.title,
      (a.due ? (en ? 'Due ' : 'Hạn ') + craDueTxt_(a.due, a.team) + (a.note ? ' · ' : '') : '') + a.note, craUrl_(a.id), a.by, a.id);
    a.mailed = craMailAssign_(a, false, '');
  });
  hubLog('INFO', 'crmAssign', me.pic + ' giao "' + title + '" cho ' + pics.join(', '), team);
  return { ok:true, items:added.map(function(x){ var o = craPub_(x.a); o.mailed = x.a.mailed !== false; return o; }) };
}
function craFind_(id) { return craRead_().filter(function(a){ return a.id === id; })[0]; }
function craSeen_(me, p) {
  var ids = rhaIds(p), n = 0; if (!ids.length) return { ok:true, n:0 };
  hubWithLock(function(){
    var sh = craSheet_();
    craRead_().forEach(function(a){ if (ids.indexOf(a.id) < 0 || a.seenAt || !rhaSame(a.pic, me.pic)) return; sh.getRange(a.row, 11).setValue(new Date()); n++; });
  });
  return { ok:true, n:n };
}
function craDone_(me, p) {
  var id = hubNorm(p.id), result = hubNorm(p.result).slice(0, 2000), undo = hubNorm(p.undo) === '1', a = null;
  hubWithLock(function(){
    a = craFind_(id);
    if (!a) throw new Error('Không tìm thấy công việc ' + id + '.');
    if (!rhaSame(a.pic, me.pic) && !rhaSame(a.by, me.pic)) throw new Error('Chỉ người nhận hoặc người giao được cập nhật.');
    var sh = craSheet_();
    if (undo) { sh.getRange(a.row, 12).setValue(''); sh.getRange(a.row, 16).setValue('open'); a.st = 'open'; a.doneAt = ''; return; }
    if (a.st === 'done') { if (result) { sh.getRange(a.row, 13).setValue(result); a.result = result; } a.again = true; return; }
    sh.getRange(a.row, 12).setValue(new Date()); sh.getRange(a.row, 13).setValue(result || a.result); sh.getRange(a.row, 16).setValue('done');
    if (!a.seenAt) sh.getRange(a.row, 11).setValue(new Date());
    a.st = 'done'; a.doneAt = hubFmt(new Date(), "yyyy-MM-dd'T'HH:mm:ss"); a.result = result || a.result;
  });
  if (!undo && !a.again && rhaSame(a.pic, me.pic)) {
    var en = craEn_(a.team), to = rhaEmailOf(a.by), cc = rhaEmailOf(a.pic);
    craBell_(a.by, 'done', (en ? a.pic + ' completed: ' : a.pic + ' đã xong: ') + a.title, a.result, craUrl_(a.id), a.pic, a.id);
    if (to) craMail_({ to:to, cc:cc && cc !== to ? cc : undefined, replyTo:cc || undefined, name:a.pic + ' (MMH CRM)',
      subject:(en ? '[MMH CRM] Completed: ' : '[MMH CRM] Đã hoàn thành: ') + a.title + ' [#' + a.id + ']',
      htmlBody:mstDoc_([mstP_('Dear ' + hubEsc(a.by) + ','),
        mstP_('<b>' + hubEsc(a.pic) + '</b> ' + mstC_(en ? 'has completed' : 'đã hoàn thành', 'good') + (en ? ' the task you assigned: ' : ' công việc bạn giao: ') + '<b>' + hubEsc(a.title) + '</b>.'),
        mstH_(en ? '1. RESULT' : '1. KẾT QUẢ'), mstKv_(craRows_(a, [[en ? 'Completed at' : 'Hoàn thành lúc', hubFmt(new Date(), 'dd/MM/yyyy HH:mm')],
          [en ? 'Result' : 'Kết quả', hubEsc(a.result).replace(/\n/g, '<br>')]])),
        mstUl_([(en ? 'Open on CRM: ' : 'Mở trên CRM: ') + mstA_(en ? 'Open in MMH CRM' : 'Mở trên MMH CRM', craUrl_(a.id))]),
        craSign_(a.team)]) }, false);
  }
  return { ok:true, item:craPub_(a) };
}
function craReply_(me, p) {
  var id = hubNorm(p.id), text = hubNorm(p.text).slice(0, 2000), a = null;
  if (!text) return { ok:false, error:'Thiếu nội dung.' };
  hubWithLock(function(){
    a = craFind_(id);
    if (!a) throw new Error('Không tìm thấy công việc ' + id + '.');
    if (!rhaSame(a.pic, me.pic) && !rhaSame(a.by, me.pic)) throw new Error('Chỉ người giao hoặc người nhận được trao đổi.');
    a.replies = (a.replies || []).concat([{ by:me.pic, at:hubFmt(new Date(), "yyyy-MM-dd'T'HH:mm:ss"), text:text }]).slice(-50);
    craSheet_().getRange(a.row, 14).setValue(JSON.stringify(a.replies));
    if (rhaSame(a.pic, me.pic) && !a.seenAt) craSheet_().getRange(a.row, 11).setValue(new Date());
  });
  var other = rhaSame(a.pic, me.pic) ? a.by : a.pic, en = craEn_(a.team), to = rhaEmailOf(other), from = rhaEmailOf(me.pic);
  craBell_(other, 'comment', (en ? me.pic + ' replied: ' : me.pic + ' trả lời: ') + a.title, text, craUrl_(a.id), me.pic, a.id);
  if (to) craMail_({ to:to, replyTo:from || undefined, name:me.pic + ' (MMH CRM)', subject:'Re: [MMH CRM] ' + a.title + ' [#' + a.id + ']',
    htmlBody:mstDoc_([mstP_('Dear ' + hubEsc(other) + ','),
      mstP_('<b>' + hubEsc(me.pic) + '</b> ' + (en ? 'wrote about the task ' : 'trao đổi về công việc ') + '<b>' + hubEsc(a.title) + '</b>:'),
      '<tr><td style="' + MST.F + 'font-size:11pt;padding:4px 0 10px 0;"><div style="border:1px solid ' + MST.LINE + ';padding:8px 12px;white-space:pre-wrap;">' + hubEsc(text) + '</div></td></tr>',
      mstUl_([(en ? 'Reply to this email or on CRM: ' : 'Trả lời email này hoặc trên CRM: ') + mstA_(en ? 'Open in MMH CRM' : 'Mở trên MMH CRM', craUrl_(a.id))]),
      craSign_(a.team)]) }, false);
  return { ok:true, item:craPub_(a) };
}
function craRemind_(me, p) {
  var id = hubNorm(p.id), msg = hubNorm(p.text).slice(0, 1000), a = craFind_(id);
  if (!a) return { ok:false, error:'Không tìm thấy công việc.' };
  if (!rhaSame(a.by, me.pic) && !me.admin) return { ok:false, code:'PERM', error:'Chỉ người giao được nhắc việc.' };
  if (a.st !== 'open') return { ok:false, error:'Công việc đã xong / đã huỷ.' };
  var last = new Date(a.lastRemind); if (!isNaN(last.getTime()) && Date.now() - last < 10 * 60000) return { ok:false, code:'WAIT', error:'Vừa nhắc xong, đợi 10 phút rồi nhắc lại.' };
  hubWithLock(function(){ craSheet_().getRange(a.row, 17, 1, 2).setValues([[new Date(), a.remindN + 1]]); });
  var en = craEn_(a.team);
  craBell_(a.pic, 'remind', (en ? 'Reminder from ' : 'Nhắc việc từ ') + me.pic + ': ' + a.title, msg || (a.due ? (en ? 'Due ' : 'Hạn ') + craDueTxt_(a.due, a.team) : ''), craUrl_(a.id), me.pic, a.id);
  var ok = craMailAssign_(a, true, msg);
  a.lastRemind = hubFmt(new Date(), "yyyy-MM-dd'T'HH:mm:ss"); a.remindN++;
  return { ok:true, mailed:ok, item:craPub_(a) };
}
function craCancel_(me, p) {
  var a = craFind_(hubNorm(p.id));
  if (!a) return { ok:false, error:'Không tìm thấy công việc.' };
  if (!rhaSame(a.by, me.pic) && !me.admin) return { ok:false, code:'PERM', error:'Chỉ người giao được huỷ.' };
  hubWithLock(function(){ craSheet_().getRange(a.row, 16).setValue('cancel'); });
  return { ok:true, id:a.id };
}

/* ───────── nhắc sáng: đến hạn hôm nay / ngày mai / quá hạn ───────── */
function craTick_(o) {
  o = o || {};
  var P = PropertiesService.getScriptProperties(), now = new Date();
  var h = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'H'), m = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'm'), dow = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'u');
  var day = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  if (!o.force && (dow === 7 || h < 7 || (h === 7 && m < 30) || h >= 10 || P.getProperty('CRA_DAY') === day)) return null;
  if (!o.force && !o.dry) P.setProperty('CRA_DAY', day);
  var tmr = Utilities.formatDate(new Date(now.getTime() + 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var by = {};
  craRead_().forEach(function(a){
    if (a.st !== 'open' || !a.due || a.due > tmr) return;
    if (o.only && !rhaSame(a.pic, o.only)) return;
    (by[a.pic] = by[a.pic] || []).push(a);
  });
  var out = { day:day, people:0, items:0, mailed:0 };
  Object.keys(by).forEach(function(pic){
    var L = by[pic].sort(function(x, y){ return x.due < y.due ? -1 : 1; }), team = L[0].team, en = craEn_(team);
    var od = L.filter(function(a){ return a.due < day; }), td = L.filter(function(a){ return a.due === day; }), tm = L.filter(function(a){ return a.due === tmr; });
    out.people++; out.items += L.length;
    if (o.dry) { out.list = (out.list || []).concat([{ pic:pic, overdue:od.length, today:td.length, tomorrow:tm.length }]); return; }
    var head = en ? [od.length ? od.length + ' overdue' : '', td.length ? td.length + ' due today' : '', tm.length ? tm.length + ' due tomorrow' : '']
                  : [od.length ? od.length + ' quá hạn' : '', td.length ? td.length + ' đến hạn hôm nay' : '', tm.length ? tm.length + ' đến hạn ngày mai' : ''];
    head = head.filter(Boolean).join(' · ');
    craBell_(pic, 'remind', (en ? 'Assigned tasks: ' : 'Việc được giao: ') + head, L.map(function(a){ return a.title; }).join(' · '), CRA.APP + '#asg', 'MMH CRM', '');
    var to = rhaEmailOf(pic); if (!to) return;
    var row = function(a){ return [hubEsc(a.title) + (a.acc ? '<br><span style="color:#555">' + hubEsc(a.acc) + '</span>' : ''), hubEsc(a.by), craDueTxt_(a.due, a.team),
      a.due < day ? mstC_(en ? 'Overdue' : 'Quá hạn', 'bad') : a.due === day ? mstC_(en ? 'Today' : 'Hôm nay', 'warn') : (en ? 'Tomorrow' : 'Ngày mai')]; };
    var ccs = [];
    od.forEach(function(a){ var e = rhaEmailOf(a.by); if (e && e !== to && ccs.indexOf(e) < 0) ccs.push(e); });
    var html = mstDoc_([mstP_('Dear ' + hubEsc(pic) + ','),
      mstP_(en ? 'You have assigned tasks that need attention: <b>' + head + '</b>. Please finish them or update the result on CRM.'
               : 'Bạn có việc được giao cần xử lý: <b>' + head + '</b>. Hãy hoàn thành hoặc cập nhật kết quả trên CRM.'),
      mstH_(en ? '1. TASKS' : '1. DANH SÁCH CÔNG VIỆC'),
      mstTable_(en ? ['Task', 'Assigned by', 'Due', 'Status'] : ['Công việc', 'Người giao', 'Hạn', 'Tình trạng'], L.map(row)),
      mstH_(en ? '2. WHAT TO DO' : '2. VIỆC CẦN LÀM'),
      mstUl_(en ? ['Open the list on CRM: ' + mstA_('Assigned tasks', CRA.APP + '#asg'), 'Done ⇒ tap <b>Done</b> and write the result. Need more time ⇒ reply in the task so the assigner knows.']
                : ['Mở danh sách trên CRM: ' + mstA_('Việc được giao', CRA.APP + '#asg'), 'Đã xong ⇒ bấm <b>Xong</b> và ghi kết quả. Cần thêm thời gian ⇒ trao đổi ngay trong công việc để người giao biết.']),
      craSign_(team)]);
    if (craMail_({ to:to, cc:ccs.length ? ccs.join(',') : undefined, name:'MMH CRM',
        subject:(en ? '[MMH CRM] Assigned tasks — ' : '[MMH CRM] Việc được giao — ') + head, htmlBody:html }, true)) out.mailed++;
  });
  try { P.setProperty('CRA_LAST', JSON.stringify(out).slice(0, 4000)); } catch (e) {}
  return out;
}
function craTickApi_(p) {
  var id = ''; try { id = ScriptApp.getScriptId(); } catch (e) {}
  if (!id || String(p.key || '') !== id.slice(-8)) return { ok:false, code:'KEY', error:'Sai khoá.' };
  if (String(p.status || '') === '1') return { ok:true, last:PropertiesService.getScriptProperties().getProperty('CRA_LAST'), n:craRead_().length };
  return { ok:true, run:craTick_({ force:true, dry:String(p.dry || '') === '1', only:hubNorm(p.only) }) };
}
