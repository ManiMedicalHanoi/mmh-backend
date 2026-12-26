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
 *  ★ v2.0 (26/12/2026, người dùng yêu cầu) — MỌI NGƯỜI giao việc cho nhau, dùng chung ở CRM và Report Hub (giaoviec/giaoviec.js GIỐNG HỆT 2 app):
 *   · ai đăng nhập email công ty cũng giao được cho bất kỳ ai (không còn giới hạn quản lý); link trong email mở đúng app người nhận dùng;
 *   · người nhận cập nhật tiến độ (prog) và ĐỀ XUẤT LẠI HẠN (redue: hạn mới + lý do) ⇒ người giao nhận email, Đồng ý / Giữ hạn cũ (askans);
 *   · danh sách có thêm việc giao bằng task trên Report Hub (RH_Assign, id A…, rh:1) ⇒ Sales thấy trên CRM; cập nhật kết quả các việc này ở Report Hub.
 *  API: action crmAssign, op = list | add | done | reply | remind | cancel | seen (phiên email tk bắt buộc với add / remind / cancel)
 *       op = tick&key=<8 ký tự cuối Script ID> (chạy nhắc sáng ngay, dry=1 xem trước).
 * ============================================================================
 */
var CRA = {
  SHEET : 'CRM_Assign',
  HEADER: ['Id', 'CreatedAt', 'Team', 'Pic', 'Assigner', 'Title', 'Note', 'Acc', 'Due', 'Kind', 'SeenAt', 'DoneAt',
           'Result', 'Replies', 'Rid', 'Status', 'LastRemind', 'RemindN', 'Pct', 'Ask'],
  KEEP_DAYS: 120,
  APP: 'https://manimedicalhanoi.github.io/MMH-CRM/',
  RH: 'https://manimedicalhanoi.github.io/MMH-Report/', RH_DAYS: 45,
  TEAMS: { dental:'Dental VN', surgical:'Surgical VN', eyeless:'Eyeless VN', thai:'Thailand Surgical', thaid:'Thailand Dental', vn:'MMH' },
  KINDS: { visit:['Đi địa bàn / gặp khách', 'Customer visit'], call:['Gọi / nhắn khách', 'Call / message customer'],
           order:['Đơn hàng', 'Order'], tender:['Thầu / cơ hội', 'Tender / opportunity'], report:['Báo cáo', 'Report'], other:['Việc khác', 'Other task'] }
};
function craEn_(team) { return /^thai/.test(String(team || '')); }
function craT_(team, vi, en) { return craEn_(team) ? en : vi; }
/* nhóm của người nhận ⇒ ngôn ngữ email + app mở link */
function craTeamOf_(pic) {
  var u = rhUsers().filter(function(x){ return rhaSame(x.pic, pic); })[0] || {};
  if (/thai|\bTH\b/i.test(u.dept || '') || /^manithailand/i.test(u.local || '') || /^owen/i.test(u.local || '')) return /^(yong|man|sui|owen)$/i.test(pic) ? 'thaid' : 'thai';
  if (typeof mfCrm_ === 'function' && mfCrm_(pic)) return mtgHas_((mtgTeam_('SURG') || {}).members, pic) ? 'surgical' : 'dental';
  return 'vn';
}
function craApp_(team) { return team === 'vn' ? CRA.RH : CRA.APP; }
function craName_(team) { return team === 'vn' ? 'MMH Report Hub' : 'MMH CRM'; }
function craSheet_() { return hubCached('shCrmAssign', function(){ return hubEnsureHeader(hubSheet(CRA.SHEET, true), CRA.HEADER); }); }
function craRead_() {
  var sh = craSheet_(), last = sh.getLastRow(); if (last < 2) return [];
  var V = sh.getRange(2, 1, last - 1, CRA.HEADER.length).getValues(), out = [];
  for (var i = 0; i < V.length; i++) {
    var r = V[i]; if (!hubNorm(r[0])) continue;
    var rep = []; try { rep = r[13] ? JSON.parse(r[13]) : []; } catch (e) {}
    out.push({ row:i + 2, id:hubNorm(r[0]), at:rhaIso(r[1]), team:hubNorm(r[2]), pic:hubNorm(r[3]), by:hubNorm(r[4]), title:hubNorm(r[5]),
      note:hubNorm(r[6]), acc:hubNorm(r[7]), due:rhaDay(r[8]), kind:hubNorm(r[9]) || 'other', seenAt:rhaIso(r[10]), doneAt:rhaIso(r[11]),
      result:hubNorm(r[12]), replies:rep, rid:hubNorm(r[14]), st:hubNorm(r[15]) || 'open', lastRemind:rhaIso(r[16]), remindN:+r[17] || 0, pct:+r[18] || 0, ask:craJson_(r[19]) });
  }
  return out;
}
function craJson_(v) { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } }
/* việc giao bằng task trên Report Hub (RH_Assign) ⇒ cùng dạng; việc quá cũ mà không ai đóng thì bỏ */
function craRhList_(me) {
  var cut = hubFmt(new Date(Date.now() - CRA.RH_DAYS * 864e5), 'yyyy-MM-dd');
  try { return rhaRead().filter(function(a){ return (rhaSame(a.pic, me.pic) || rhaSame(a.assigner, me.pic)) && (String(a.createdAt).slice(0, 10) >= cut || a.due >= cut); }).map(function(a){
    return { id:a.id, rh:1, src:a.src, no:a.no, at:a.createdAt, team:'vn', pic:a.pic, by:a.assigner, title:a.name, note:a.keyTask ? 'Key task: ' + a.keyTask : '', acc:'', due:a.due, kind:'other', seen:!!a.seenAt, seenAt:a.seenAt,
             done:!!a.doneAt, doneAt:a.doneAt, result:a.result, replies:a.replies, st:a.doneAt ? 'done' : 'open', lastRemind:'', remindN:0, pct:a.doneAt ? 100 : 0, ask:null }; }); }
  catch (e) { hubLog('ERROR', 'crmAssign', 'Không đọc được RH_Assign', e.message); return []; }
}
function craPeople_() { return rhUsers().filter(function(u){ return u.active && !/^test/i.test(u.pic); }).map(function(u){ return { p:u.pic, d:u.dept || '' }; }); }
function craPub_(a) {
  return { id:a.id, at:a.at, team:a.team, pic:a.pic, by:a.by, title:a.title, note:a.note, acc:a.acc, due:a.due, kind:a.kind,
           seen:!!a.seenAt, seenAt:a.seenAt, done:a.st === 'done', doneAt:a.doneAt, result:a.result, replies:a.replies, st:a.st,
           lastRemind:a.lastRemind, remindN:a.remindN, pct:a.pct || 0, ask:a.ask || null };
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
/* id + người sẽ đọc thông báo ⇒ link mở đúng app của người đó */
function craUrl_(id, pic) { return craApp_(craTeamOf_(pic)) + '#asg' + (id ? '=' + encodeURIComponent(id) : ''); }
function craDueTxt_(d, team) {
  var dt = hubToDate(d); if (!dt) return '';
  return hubFmt(dt, craEn_(team) ? 'dd MMM yyyy' : 'dd/MM/yyyy');
}
function craOpen_(id, pic, team) { var en = craEn_(team); return mstUl_([(en ? 'Open the task: ' : 'Mở công việc: ') + mstA_((en ? 'Open in ' : 'Mở trên ') + craName_(team), craUrl_(id, pic))]); }
/** ghi 1 dòng RH_Notify (chuông CRM) */
function craBell_(to, kind, title, text, url, by, id) {
  try {
    rhnSheet_().appendRow(['N' + hubFmt(new Date(), 'yyMMddHHmmss') + Math.floor(Math.random() * 900 + 100), new Date(), to, craTeamOf_(to) === 'vn' ? 'Report Hub' : 'CRM', kind,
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
  return craEn_(team) ? mstP_('Best regards,<br>' + craName_(team) + '.') + '<tr><td style="' + MST.F + 'font-size:9pt;color:#7F7F7F;padding:8px 0 0 0;">Reply to this email to answer directly.</td></tr>'
                      : mstSign_('Hệ thống ' + craName_(team), 'Trả lời email này để trao đổi trực tiếp.');
}
function craMail_(o, auto) {
  try { if (auto && typeof mmhAutoMail_ === 'function') mmhAutoMail_(o, 'crmAssign'); else mmhMail_(o); return true; }
  catch (e) { hubLog('ERROR', 'crmAssign', 'Không gửi được email: ' + o.subject, e.message); return false; }
}
/** email giao việc / nhắc việc tới Sales */
function craMailAssign_(a, remind, msg) {
  var to = rhaEmailOf(a.pic), from = rhaEmailOf(a.by); if (!to) return false;
  var en = craEn_(a.team), url = craUrl_(a.id, a.pic), app = craName_(a.team);
  var due = a.due ? (en ? ', due <b>' : ', hạn <b>') + craDueTxt_(a.due, a.team) + '</b>' : '';
  var lead = remind
    ? (en ? '<b>' + hubEsc(a.by) + '</b> is reminding you about the task below' + (a.due ? ', due <b>' + craDueTxt_(a.due, a.team) + '</b>' : '') + '.'
          : '<b>' + hubEsc(a.by) + '</b> nhắc bạn công việc dưới đây' + (a.due ? ', hạn <b>' + craDueTxt_(a.due, a.team) + '</b>' : '') + '.')
    : (en ? '<b>' + hubEsc(a.by) + '</b> has assigned you a new task' + due + '.' : '<b>' + hubEsc(a.by) + '</b> giao cho bạn một công việc mới' + due + '.');
  var html = mstDoc_([mstP_('Dear ' + hubEsc(a.pic) + ','), mstP_(lead),
    msg ? '<tr><td style="' + MST.F + 'font-size:11pt;padding:4px 0 10px 0;"><div style="border:1px solid ' + MST.LINE + ';padding:8px 12px;white-space:pre-wrap;">' + hubEsc(msg) + '</div></td></tr>' : '',
    mstH_(en ? '1. TASK DETAILS' : '1. THÔNG TIN CÔNG VIỆC'), mstKv_(craRows_(a)),
    mstH_(en ? '2. WHAT TO DO' : '2. VIỆC CẦN LÀM'),
    mstUl_(en ? ['Open the task: ' + mstA_('Open in ' + app, url), 'Update the progress there. When finished, tap <b>Done</b> and write the result.', 'Need more time: tap <b>Propose new due date</b> and give the reason; ' + hubEsc(a.by) + ' will confirm.', 'Questions: reply to this email or write in the task.']
              : ['Mở công việc: ' + mstA_('Mở trên ' + app, url), 'Cập nhật tiến độ tại đó. Làm xong thì bấm <b>Hoàn thành</b> và ghi kết quả.', 'Cần thêm thời gian: bấm <b>Đề xuất lại hạn</b> và ghi lý do, ' + hubEsc(a.by) + ' sẽ xác nhận.', 'Cần trao đổi: trả lời email này hoặc viết ngay trong công việc.']),
    craSign_(a.team)]);
  return craMail_({ to:to, cc:from && from !== to ? from : undefined, replyTo:from || undefined, name:a.by + ' (' + craName_(a.team) + ')',
    subject:(remind ? (en ? '[MMH] Reminder: ' : '[MMH] Nhắc việc: ') : (en ? '[MMH] New task: ' : '[MMH] Việc mới: ')) + a.title + ' [#' + a.id + ']',
    htmlBody:html }, false);
}

/* ───────── API ───────── */
function apiCrmAssign(p) {
  var op = hubNorm(p.op) || 'list';
  if (op === 'tick') return craTickApi_(p);
  var me = craMe_(p, /^(add|remind|cancel|prog|redue|askans)$/.test(op));
  if (op === 'list') return craList_(me, p);
  if (op === 'add') return craAdd_(me, p);
  if (op === 'seen') return craSeen_(me, p);
  if (op === 'done') return craDone_(me, p);
  if (op === 'reply') return craReply_(me, p);
  if (op === 'remind') return craRemind_(me, p);
  if (op === 'cancel') return craCancel_(me, p);
  if (op === 'prog') return craProg_(me, p);
  if (op === 'redue') return craRedue_(me, p);
  if (op === 'askans') return craAskAns_(me, p);
  return { ok:false, error:'op?' };
}
function craList_(me, p) {
  var cut = new Date(Date.now() - CRA.KEEP_DAYS * 864e5);
  var all = craRead_().filter(function(a){ var d = new Date(a.at); return a.st !== 'cancel' && (isNaN(d.getTime()) || d >= cut); });
  var mine = all.filter(function(a){ return rhaSame(a.pic, me.pic); }).map(craPub_);
  var byMe = all.filter(function(a){ return rhaSame(a.by, me.pic); }).map(craPub_), rh = craRhList_(me);
  return { ok:true, v:2, me:me.pic, can:true, mine:mine.concat(rh.filter(function(a){ return rhaSame(a.pic, me.pic); })), byMe:byMe.concat(rh.filter(function(a){ return rhaSame(a.by, me.pic) && !rhaSame(a.pic, me.pic); })), people:me.verified ? craPeople_() : [] };
}
function craAdd_(me, p) {
  var title = hubNorm(p.title).slice(0, 200), pics = hubNorm(p.pics || p.pic).split(',').map(hubNorm).filter(Boolean);
  if (!title || !pics.length) return { ok:false, error:'Thiếu tên công việc hoặc người nhận.' };
  var ppl = craPeople_(), bad = pics.filter(function(x){ return !ppl.some(function(u){ return rhaSame(u.p, x); }); });
  if (bad.length) return { ok:false, error:'Không có trong danh sách nhân sự: ' + bad.join(', ') + '.' };
  pics = pics.filter(function(x, i){ return !rhaSame(x, me.pic) && pics.indexOf(x) === i; }); if (!pics.length) return { ok:false, error:'Không tự giao việc cho chính mình.' };
  var rid = hubNorm(p.rid), kind = CRA.KINDS[hubNorm(p.kind)] ? hubNorm(p.kind) : 'other';
  var added = [];
  hubWithLock(function(){
    var cur = rid ? craRead_().filter(function(a){ return a.rid && a.rid.indexOf(rid + '|') === 0; }) : [];
    var sh = craSheet_();
    pics.forEach(function(pic, i){
      var team = craTeamOf_(pic);
      var r = rid ? rid + '|' + i : '';
      var dup = cur.filter(function(a){ return a.rid === r; })[0];
      if (dup) { added.push({ a:dup, old:true }); return; }
      var id = 'C' + hubFmt(new Date(), 'yyMMddHHmmss') + i + Math.floor(Math.random() * 90 + 10);
      var row = [id, new Date(), team, pic, me.pic, title, hubNorm(p.note).slice(0, 2000), hubNorm(p.acc).slice(0, 200), hubNorm(p.due), kind,
                 '', '', '', '[]', r, 'open', '', 0, 0, ''];
      sh.appendRow(row);
      added.push({ a:{ id:id, at:hubFmt(new Date(), "yyyy-MM-dd'T'HH:mm:ss"), team:team, pic:pic, by:me.pic, title:title, note:row[6], acc:row[7],
                       due:row[8], kind:kind, replies:[], st:'open', remindN:0 }, old:false });
    });
  });
  added.forEach(function(x){
    if (x.old) return;
    var a = x.a, en = craEn_(a.team);
    craBell_(a.pic, 'assign', (en ? 'New task from ' : 'Việc mới từ ') + a.by + ': ' + a.title,
      (a.due ? (en ? 'Due ' : 'Hạn ') + craDueTxt_(a.due, a.team) + (a.note ? ' · ' : '') : '') + a.note, craUrl_(a.id, a.pic), a.by, a.id);
    a.mailed = craMailAssign_(a, false, '');
  });
  hubLog('INFO', 'crmAssign', me.pic + ' giao "' + title + '" cho ' + pics.join(', '), hubNorm(p.due));
  return { ok:true, items:added.map(function(x){ var o = craPub_(x.a); o.mailed = x.a.mailed !== false; return o; }) };
}
function craFind_(id) { return craRead_().filter(function(a){ return a.id === id; })[0]; }
function craSeen_(me, p) {
  var ids = rhaIds(p), n = 0; if (!ids.length) return { ok:true, n:0 };
  if (ids.some(function(x){ return /^A/.test(x); })) n = apiRhAssignSeen(p).n || 0;
  if (!ids.some(function(x){ return !/^A/.test(x); })) return { ok:true, n:n };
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
    if (undo) { sh.getRange(a.row, 12).setValue(''); sh.getRange(a.row, 16).setValue('open'); sh.getRange(a.row, 19).setValue(90); a.pct = 90; a.st = 'open'; a.doneAt = ''; return; }
    if (a.st === 'done') { if (result) { sh.getRange(a.row, 13).setValue(result); a.result = result; } a.again = true; return; }
    sh.getRange(a.row, 12).setValue(new Date()); sh.getRange(a.row, 13).setValue(result || a.result); sh.getRange(a.row, 16).setValue('done'); sh.getRange(a.row, 19, 1, 2).setValues([[100, '']]); a.pct = 100; a.ask = null;
    if (!a.seenAt) sh.getRange(a.row, 11).setValue(new Date());
    a.st = 'done'; a.doneAt = hubFmt(new Date(), "yyyy-MM-dd'T'HH:mm:ss"); a.result = result || a.result;
  });
  if (!undo && !a.again && rhaSame(a.pic, me.pic)) {
    var bt = craTeamOf_(a.by), en = craEn_(bt), to = rhaEmailOf(a.by), cc = rhaEmailOf(a.pic);
    craBell_(a.by, 'done', (en ? a.pic + ' completed: ' : a.pic + ' đã xong: ') + a.title, a.result, craUrl_(a.id, a.by), a.pic, a.id);
    if (to) craMail_({ to:to, cc:cc && cc !== to ? cc : undefined, replyTo:cc || undefined, name:a.pic + ' (' + craName_(a.team) + ')',
      subject:(en ? '[MMH] Completed: ' : '[MMH] Đã hoàn thành: ') + a.title + ' [#' + a.id + ']',
      htmlBody:mstDoc_([mstP_('Dear ' + hubEsc(a.by) + ','),
        mstP_('<b>' + hubEsc(a.pic) + '</b> ' + mstC_(en ? 'has completed' : 'đã hoàn thành', 'good') + (en ? ' the task you assigned: ' : ' công việc bạn giao: ') + '<b>' + hubEsc(a.title) + '</b>.'),
        mstH_(en ? '1. RESULT' : '1. KẾT QUẢ'), mstKv_(craRows_(a, [[en ? 'Completed at' : 'Hoàn thành lúc', hubFmt(new Date(), 'dd/MM/yyyy HH:mm')],
          [en ? 'Result' : 'Kết quả', hubEsc(a.result).replace(/\n/g, '<br>')]])),
        craOpen_(a.id, a.by, bt), craSign_(bt)]) }, false);
  }
  return { ok:true, item:craPub_(a) };
}
function craReply_(me, p) {
  var id = hubNorm(p.id), text = hubNorm(p.text).slice(0, 2000), a = null;
  if (!text) return { ok:false, error:'Thiếu nội dung.' };
  if (/^A/.test(id)) { var rr = apiRhAssignReply(p); return rr.ok ? { ok:true, item:craRhList_(me).filter(function(x){ return x.id === id; })[0] } : rr; }
  hubWithLock(function(){
    a = craFind_(id);
    if (!a) throw new Error('Không tìm thấy công việc ' + id + '.');
    if (!rhaSame(a.pic, me.pic) && !rhaSame(a.by, me.pic)) throw new Error('Chỉ người giao hoặc người nhận được trao đổi.');
    a.replies = (a.replies || []).concat([{ by:me.pic, at:hubFmt(new Date(), "yyyy-MM-dd'T'HH:mm:ss"), text:text }]).slice(-50);
    craSheet_().getRange(a.row, 14).setValue(JSON.stringify(a.replies));
    if (rhaSame(a.pic, me.pic) && !a.seenAt) craSheet_().getRange(a.row, 11).setValue(new Date());
  });
  var other = rhaSame(a.pic, me.pic) ? a.by : a.pic, ot = craTeamOf_(other), en = craEn_(ot), to = rhaEmailOf(other), from = rhaEmailOf(me.pic);
  craBell_(other, 'comment', (en ? me.pic + ' replied: ' : me.pic + ' trả lời: ') + a.title, text, craUrl_(a.id, other), me.pic, a.id);
  if (to) craMail_({ to:to, replyTo:from || undefined, name:me.pic + ' (' + craName_(a.team) + ')', subject:'Re: [MMH] ' + a.title + ' [#' + a.id + ']',
    htmlBody:mstDoc_([mstP_('Dear ' + hubEsc(other) + ','),
      mstP_('<b>' + hubEsc(me.pic) + '</b> ' + (en ? 'wrote about the task ' : 'trao đổi về công việc ') + '<b>' + hubEsc(a.title) + '</b>:'),
      '<tr><td style="' + MST.F + 'font-size:11pt;padding:4px 0 10px 0;"><div style="border:1px solid ' + MST.LINE + ';padding:8px 12px;white-space:pre-wrap;">' + hubEsc(text) + '</div></td></tr>',
      craOpen_(a.id, other, ot), craSign_(ot)]) }, false);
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
  craBell_(a.pic, 'remind', (en ? 'Reminder from ' : 'Nhắc việc từ ') + me.pic + ': ' + a.title, msg || (a.due ? (en ? 'Due ' : 'Hạn ') + craDueTxt_(a.due, a.team) : ''), craUrl_(a.id, a.pic), me.pic, a.id);
  var ok = craMailAssign_(a, true, msg);
  a.lastRemind = hubFmt(new Date(), "yyyy-MM-dd'T'HH:mm:ss"); a.remindN++;
  return { ok:true, mailed:ok, item:craPub_(a) };
}
/* người nhận cập nhật tiến độ + kết quả đang có ⇒ chuông người giao (không email) */
function craProg_(me, p) {
  var a = null, pct = Math.max(0, Math.min(100, Math.round(+p.pct) || 0)), res = hubNorm(p.result).slice(0, 2000), ch = false;
  hubWithLock(function(){
    a = craFind_(hubNorm(p.id)); if (!a) throw new Error('Không tìm thấy công việc.');
    if (!rhaSame(a.pic, me.pic)) throw new Error('Chỉ người nhận việc được cập nhật tiến độ.');
    if (a.st !== 'open') throw new Error('Công việc đã xong hoặc đã huỷ.');
    ch = a.pct !== pct || a.result !== res; var sh = craSheet_(); sh.getRange(a.row, 13).setValue(res); sh.getRange(a.row, 19).setValue(pct); if (!a.seenAt) sh.getRange(a.row, 11).setValue(new Date());
    a.pct = pct; a.result = res;
  });
  if (ch) { var en = craEn_(craTeamOf_(a.by)); craBell_(a.by, 'progress', a.pic + (en ? ' updated: ' : ' cập nhật: ') + a.title + ' (' + pct + '%)', res, craUrl_(a.id, a.by), a.pic, a.id); }
  return { ok:true, item:craPub_(a) };
}
/* người nhận đề xuất lại hạn ⇒ email + chuông người giao; hạn chỉ đổi khi người giao đồng ý */
function craRedue_(me, p) {
  var a = null, due = hubNorm(p.due).slice(0, 10), why = hubNorm(p.text).slice(0, 1000), today = hubFmt(new Date(), 'yyyy-MM-dd');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || due < today) return { ok:false, error:'Chọn hạn mới từ hôm nay trở đi.' };
  if (!why) return { ok:false, error:'Ghi lý do đề xuất lại hạn.' };
  hubWithLock(function(){
    a = craFind_(hubNorm(p.id)); if (!a) throw new Error('Không tìm thấy công việc.');
    if (!rhaSame(a.pic, me.pic)) throw new Error('Chỉ người nhận việc được đề xuất lại hạn.');
    if (a.st !== 'open') throw new Error('Công việc đã xong hoặc đã huỷ.');
    a.ask = { due:due, text:why, at:hubFmt(new Date(), "yyyy-MM-dd'T'HH:mm:ss"), st:'wait' }; craSheet_().getRange(a.row, 20).setValue(JSON.stringify(a.ask));
  });
  var bt = craTeamOf_(a.by), en = craEn_(bt), to = rhaEmailOf(a.by), from = rhaEmailOf(a.pic), nd = craDueTxt_(due, bt);
  craBell_(a.by, 'remind', a.pic + (en ? ' proposes a new due date ' : ' đề xuất hạn mới ') + nd + ': ' + a.title, why, craUrl_(a.id, a.by), a.pic, a.id);
  if (to) craMail_({ to:to, cc:from && from !== to ? from : undefined, replyTo:from || undefined, name:a.pic + ' (' + craName_(a.team) + ')',
    subject:(en ? '[MMH] New due date proposed: ' : '[MMH] Đề xuất lại hạn: ') + a.title + ' [#' + a.id + ']',
    htmlBody:mstDoc_([mstP_('Dear ' + hubEsc(a.by) + ','), mstP_('<b>' + hubEsc(a.pic) + '</b> ' + (en ? 'proposes a new due date for the task you assigned: ' : 'đề xuất lại hạn cho công việc bạn giao: ') + '<b>' + hubEsc(a.title) + '</b>.'),
      mstH_(en ? '1. PROPOSAL' : '1. NỘI DUNG ĐỀ XUẤT'), mstKv_([[en ? 'Current due date' : 'Hạn đang có', a.due ? craDueTxt_(a.due, bt) : ''], [en ? 'Proposed due date' : 'Hạn đề xuất', '<b>' + nd + '</b>'], [en ? 'Reason' : 'Lý do', hubEsc(why).replace(/\n/g, '<br>')], [en ? 'Progress' : 'Tiến độ', (a.pct || 0) + '%' + (a.result ? ' · ' + hubEsc(a.result).replace(/\n/g, '<br>') : '')]]),
      mstH_(en ? '2. WHAT TO DO' : '2. VIỆC CẦN LÀM'), mstUl_([(en ? 'Agree or keep the current date: ' : 'Đồng ý hoặc giữ hạn cũ: ') + mstA_((en ? 'Open in ' : 'Mở trên ') + craName_(bt), craUrl_(a.id, a.by))]), craSign_(bt)]) }, false);
  return { ok:true, item:craPub_(a) };
}
function craAskAns_(me, p) {
  var a = null, ok = hubNorm(p.ok) === '1', msg = hubNorm(p.text).slice(0, 1000);
  hubWithLock(function(){
    a = craFind_(hubNorm(p.id)); if (!a) throw new Error('Không tìm thấy công việc.');
    if (!rhaSame(a.by, me.pic) && !me.admin) throw new Error('Chỉ người giao việc được xác nhận hạn mới.');
    if (!a.ask || a.ask.st !== 'wait') throw new Error('Không có đề xuất hạn mới nào đang chờ.');
    a.ask.st = ok ? 'ok' : 'no'; a.ask.ans = msg; var sh = craSheet_(); if (ok) { a.due = a.ask.due; sh.getRange(a.row, 9).setValue(a.due); } sh.getRange(a.row, 20).setValue(JSON.stringify(a.ask));
  });
  var en = craEn_(a.team), to = rhaEmailOf(a.pic), from = rhaEmailOf(a.by), t = ok ? (en ? 'New due date accepted: ' : 'Đã đồng ý hạn mới: ') : (en ? 'Due date unchanged: ' : 'Giữ hạn cũ: ');
  craBell_(a.pic, 'remind', t + a.title, (a.due ? (en ? 'Due ' : 'Hạn ') + craDueTxt_(a.due, a.team) : '') + (msg ? ' · ' + msg : ''), craUrl_(a.id, a.pic), a.by, a.id);
  if (to) craMail_({ to:to, cc:from && from !== to ? from : undefined, replyTo:from || undefined, name:a.by + ' (' + craName_(a.team) + ')', subject:'[MMH] ' + t + a.title + ' [#' + a.id + ']',
    htmlBody:mstDoc_([mstP_('Dear ' + hubEsc(a.pic) + ','), mstP_('<b>' + hubEsc(a.by) + '</b> ' + (ok ? mstC_(en ? 'accepted' : 'đồng ý', 'good') + (en ? ' the new due date of the task below.' : ' hạn mới của công việc dưới đây.') : mstC_(en ? 'keeps the current due date' : 'giữ hạn cũ', 'warn') + (en ? ' of the task below.' : ' của công việc dưới đây.'))),
      mstH_(en ? '1. TASK DETAILS' : '1. THÔNG TIN CÔNG VIỆC'), mstKv_(craRows_(a, [[en ? 'Message' : 'Lời nhắn', hubEsc(msg).replace(/\n/g, '<br>')]])), craOpen_(a.id, a.pic, a.team), craSign_(a.team)]) }, false);
  return { ok:true, item:craPub_(a) };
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
    craBell_(pic, 'remind', (en ? 'Assigned tasks: ' : 'Việc được giao: ') + head, L.map(function(a){ return a.title; }).join(' · '), craUrl_('', pic), craName_(team), '');
    var to = rhaEmailOf(pic); if (!to) return;
    var row = function(a){ return [hubEsc(a.title) + ' (' + (a.pct || 0) + '%)' + (a.acc ? '<br><span style="color:#555">' + hubEsc(a.acc) + '</span>' : ''), hubEsc(a.by), craDueTxt_(a.due, a.team),
      a.due < day ? mstC_(en ? 'Overdue' : 'Quá hạn', 'bad') : a.due === day ? mstC_(en ? 'Today' : 'Hôm nay', 'warn') : (en ? 'Tomorrow' : 'Ngày mai')]; };
    var ccs = [];
    od.forEach(function(a){ var e = rhaEmailOf(a.by); if (e && e !== to && ccs.indexOf(e) < 0) ccs.push(e); });
    var html = mstDoc_([mstP_('Dear ' + hubEsc(pic) + ','),
      mstP_(en ? 'You have assigned tasks that need attention: <b>' + head + '</b>. Please finish them or update the progress today.'
               : 'Bạn có việc được giao cần xử lý: <b>' + head + '</b>. Vui lòng cập nhật thông tin, tiến độ hoặc đề xuất lại hạn.'),
      mstH_(en ? '1. TASKS' : '1. DANH SÁCH CÔNG VIỆC'),
      mstTable_(en ? ['Task', 'Assigned by', 'Due', 'Status'] : ['Công việc', 'Người giao', 'Hạn', 'Tình trạng'], L.map(row)),
      mstH_(en ? '2. WHAT TO DO' : '2. VIỆC CẦN LÀM'),
      mstUl_(en ? ['Open the list: ' + mstA_('Assigned tasks', craUrl_('', pic)), 'Finished: tap <b>Done</b> and write the result. Not finished: update the progress.', 'Need more time: tap <b>Propose new due date</b> and give the reason; the assigner will confirm.']
                : ['Mở danh sách: ' + mstA_('Việc được giao', craUrl_('', pic)), 'Đã xong: bấm <b>Hoàn thành</b> và ghi kết quả. Chưa xong: cập nhật tiến độ.', 'Cần thêm thời gian: bấm <b>Đề xuất lại hạn</b> và ghi lý do, người giao sẽ xác nhận.']),
      craSign_(team)]);
    if (craMail_({ to:to, cc:ccs.length ? ccs.join(',') : undefined, name:craName_(team),
        subject:(en ? '[MMH] Assigned tasks — ' : '[MMH] Việc được giao — ') + head, htmlBody:html }, true)) out.mailed++;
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
