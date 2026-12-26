/**
 * ============================================================================
 *  RH_MeetFollow.gs — v1.0 (26/12/2026, người dùng yêu cầu) — VIỆC CẦN LÀM SAU HỌP của họp định kỳ (RH_Meeting.gs)
 * ============================================================================
 *  Người ghi meeting note chọn PIC có việc sau họp, kèm đoạn meeting note liên quan (1 PIC có thể có nhiều việc) ⇒ sheet RH_MeetActions:
 *    open  chưa lên kế hoạch ⇒ mỗi sáng làm việc 1 email / cuộc họp: To PIC còn việc, CC mọi người dự họp, tới khi PIC đặt tên công việc + deadline ở Report Hub / CRM
 *    plan  đã lên kế hoạch = sub-task của PIC dưới Key task cuộc họp ⇒ email cả nhóm; đúng hạn / quá hạn ⇒ nhắc trong email sáng như trên
 *    done  PIC ghi kết quả + Hoàn thành ⇒ email cả nhóm kèm kết quả và đoạn meeting note
 *  Email nào cũng có đoạn meeting note và số việc của PIC (đã xong / chưa xong). Gửi qua hàng chờ mmh.notify.
 *  API: mtgSave nhận thêm acts [{id?, pic, work}] (không gửi acts ⇒ giữ nguyên) · mtgAct {id, op: plan|upd|done|reopen, task, due, pct, result, reason, rid}
 *       mtgFollow {key, op: dry|run} (key = 8 ký tự cuối Script ID): xem trước / chạy email sáng, chỉ trả số đếm. Tắt email sáng: Script Property MF_OFF = 1.
 * ============================================================================
 */
var MF = {
  SHEET: 'RH_MeetActions', MAX: 40, NAME: { MKT: 'Marketing', DENTAL: 'Dental Sales', SURG: 'Surgical Sales', BO: 'Back Office' },
  H: ['Id', 'MeetId', 'Slot', 'Pic', 'By', 'Work', 'Task', 'Start', 'Due', 'Status', 'Pct', 'Result', 'Moves', 'CreatedAt', 'PlannedAt', 'DoneAt', 'UpdatedAt', 'UpdatedBy', 'Ver'],
  RH: 'https://manimedicalhanoi.github.io/MMH-Report/', CRM: 'https://manimedicalhanoi.github.io/MMH-CRM/'
};
var MF_OUT = [];
function mfSh_() {
  var sh = hubSS().getSheetByName(MF.SHEET); if (sh) return sh;
  return hubEnsureHeader(hubSheet(MF.SHEET, true), MF.H);
}
function mfRows_() {
  if (MTG_MEM.a) return MTG_MEM.a;
  var sh = hubSS().getSheetByName(MF.SHEET), last = sh ? sh.getLastRow() : 0, out = [];
  if (last > 1) sh.getRange(2, 1, last - 1, MF.H.length).getValues().forEach(function (r, i) {
    if (!hubNorm(r[0])) return; var mv = []; try { mv = r[12] ? JSON.parse(r[12]) : []; } catch (e) {}
    out.push({ row: i + 2, id: hubNorm(r[0]), mid: hubNorm(r[1]), slot: hubNorm(r[2]), pic: hubNorm(r[3]), by: hubNorm(r[4]), work: String(r[5] == null ? '' : r[5]).trim(), task: hubNorm(r[6]), start: mtgS_(r[7]).slice(0, 10), due: mtgS_(r[8]).slice(0, 10),
               st: hubNorm(r[9]) || 'open', pct: +r[10] || 0, res: String(r[11] == null ? '' : r[11]).trim(), moves: mv, at: mtgS_(r[13]), planAt: mtgS_(r[14]), doneAt: mtgS_(r[15]), upAt: mtgS_(r[16]), upBy: hubNorm(r[17]), ver: +r[18] || 1 });
  });
  return (MTG_MEM.a = out);
}
function mfOf_(mid) { return mfRows_().filter(function (a) { return a.mid === mid && a.st !== 'cancel'; }); }
function mfOut_(a) { return { id: a.id, pic: a.pic, work: a.work, task: a.task, start: a.start, due: a.due, st: a.st, pct: a.pct, res: a.res, moves: a.moves, at: a.at, doneAt: a.doneAt, ver: a.ver }; }
function mfWrite_(a) {
  var sh = mfSh_(), txt = function (s) { s = String(s == null ? '' : s); return /^[=+]/.test(s) ? ' ' + s : s; };
  if (!a.row) a.row = Math.max(2, sh.getLastRow() + 1);
  var rg = sh.getRange(a.row, 1, 1, MF.H.length); rg.setNumberFormat('@');
  rg.setValues([[a.id, a.mid, a.slot, a.pic, a.by, txt(a.work), txt(a.task), a.start, a.due, a.st, String(a.pct || 0), txt(a.res), JSON.stringify(a.moves || []), a.at, a.planAt || '', a.doneAt || '', a.upAt, a.upBy, String(a.ver)]]);
}
function mfKeyName_(x) { var m = x.ym.slice(4) + '/' + x.ym.slice(0, 4); return x.team === 'MMH' ? 'MMH Monthly Meeting · ' + m + ' (đầu tháng)' : MF.NAME[x.team] + ' Meeting ' + x.n + ' · ' + m + (x.n === 1 ? ' (giữa tháng)' : ' (cuối tháng)'); }

/* người ghi lưu meeting note kèm danh sách việc sau họp (đang giữ khoá ghi) */
function mfSync_(x, raw, me) {
  var L = raw; if (typeof L === 'string') { try { L = JSON.parse(L); } catch (e) { return ''; } } if (!Array.isArray(L)) return '';
  L = L.map(function (o) { return { id: hubNorm(o && o.id), pic: hubNorm(o && o.pic), work: String(o && o.work || '').replace(/\r/g, '').trim().slice(0, 1500) }; }).filter(function (o) { return o.pic || o.work; });
  if (L.length > MF.MAX) return 'Tối đa ' + MF.MAX + ' việc sau họp.';
  var t = mtgTeam_(x.team), cur = mfOf_(x.id), keep = {}, now = mtgNow_(), bad = '';
  L.forEach(function (o) { var old = cur.filter(function (a) { return a.id === o.id; })[0]; if (!o.pic || !o.work) bad = 'Mỗi việc sau họp cần người làm và nội dung.'; else if (!mtgHas_(t.members, o.pic) && !mtgHas_(x.pics, o.pic) && !(old && mtgSame_(old.pic, o.pic))) bad = o.pic + ' không có trong nhóm họp này.'; });
  if (bad) return bad;
  return function () {   /* chỉ ghi khi cuộc họp đã ghi xong */
    L.forEach(function (o) {
      var a = cur.filter(function (b) { return b.id === o.id; })[0];
      if (a) { keep[a.id] = 1; if (a.st === 'done' || (a.work === o.work && mtgSame_(a.pic, o.pic))) return;
        if (!mtgSame_(a.pic, o.pic)) { a.pic = o.pic; a.st = 'open'; a.task = a.start = a.due = a.planAt = a.res = ''; a.pct = 0; mfBell_(a, x, 'Việc sau họp: ' + a.work); }
        a.work = o.work; a.ver++; a.upAt = now; a.upBy = me.pic; mfWrite_(a); return; }
      a = { id: 'MA' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), mid: x.id, slot: x.slot, pic: o.pic, by: me.pic, work: o.work, task: '', start: '', due: '', st: 'open', pct: 0, res: '', moves: [], at: now, upAt: now, upBy: me.pic, ver: 1 };
      keep[a.id] = 1; mfWrite_(a); mfBell_(a, x, 'Việc sau họp: ' + a.work);
    });
    cur.forEach(function (a) { if (!keep[a.id] && a.st !== 'done') { a.st = 'cancel'; a.ver++; a.upAt = now; a.upBy = me.pic; mfWrite_(a); } });
  };
}
function mfDrop_(mid, me) { mfOf_(mid).forEach(function (a) { a.st = 'cancel'; a.ver++; a.upAt = mtgNow_(); a.upBy = me.pic; mfWrite_(a); }); }
/* kết quả ghi thêm cho việc làm từ tuần trước ⇒ "[Cập nhật dd/mm] …" (báo cáo tuần cần kết quả của từng tuần — MMH_ReportReady.gs) */
function mfStamp_(old, res, start) {
  res = String(res == null ? '' : res).replace(/\r/g, '').trim().slice(0, 4000); if (!res || res === old) return res;
  var t = mtgToday_(), dow = +Utilities.formatDate(new Date(), mtgTz_(), 'u'), mon = mtgShift_(t, 1 - dow), tag = '[Cập nhật ' + t.slice(8, 10) + '/' + t.slice(5, 7) + '] ';
  if (!start || start >= mon || res.indexOf(tag.trim()) >= 0) return res;
  return old && res.indexOf(old) === 0 ? old + '\n' + tag + res.slice(old.length).trim() : tag + res;
}
/* PIC: lên kế hoạch · cập nhật · hoàn thành · mở lại */
function mfAct_(p, me) {
  var op = hubNorm(p.op), out = hubWithLock(function () {
    MTG_MEM = {}; var a = mfRows_().filter(function (z) { return z.id === hubNorm(p.id); })[0], x = a && mtgFind_(a.mid);
    if (!a || a.st === 'cancel' || !x) return { ok: false, code: 'STALE', error: 'Việc này đã được người ghi meeting note bỏ.' };
    if (!mtgSame_(a.pic, me.pic) && !me.admin) return { ok: false, code: 'PERM', error: 'Chỉ ' + a.pic + ' được cập nhật việc này.' };
    var task = p.task == null ? a.task : hubNorm(p.task).slice(0, 200), due = p.due == null ? a.due : hubNorm(p.due).slice(0, 10), today = mtgToday_(), why = hubNorm(p.reason).slice(0, 500), first = !a.planAt, moved = '';
    if (!/^(plan|upd|done|reopen)$/.test(op)) return { ok: false, code: 'INPUT', error: 'Lệnh không hợp lệ.' };
    if (op !== 'reopen') {
      if (!task) return { ok: false, code: 'INPUT', error: 'Nhập tên công việc.' };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || mtgShift_(due, 0) !== due) return { ok: false, code: 'INPUT', error: 'Chọn deadline.' };
      if (due !== a.due && due < today) return { ok: false, code: 'INPUT', error: 'Deadline phải từ hôm nay trở đi.' };
      if (a.due && due > a.due) { if (!why) return { ok: false, code: 'INPUT', error: 'Ghi lý do lùi deadline để cả nhóm biết.' }; moved = a.due; a.moves = a.moves.concat([{ from: a.due, to: due, why: why, at: mtgNow_() }]).slice(-20); }
      if (p.result != null) a.res = mfStamp_(a.res, p.result, a.start);
      if (op === 'done' && !a.res) return { ok: false, code: 'INPUT', error: 'Ghi kết quả trước khi hoàn thành.' };
      a.task = task; a.due = due; if (first) { a.planAt = mtgNow_(); a.start = today; }
      if (p.pct != null) a.pct = Math.max(0, Math.min(100, Math.round(+p.pct) || 0));
    }
    if (op === 'done') { a.st = 'done'; a.pct = 100; a.doneAt = mtgNow_(); } else { if (op === 'reopen') a.pct = 90; a.st = 'plan'; a.doneAt = ''; if (a.pct >= 100) a.pct = 90; }
    a.ver++; a.upAt = mtgNow_(); a.upBy = me.pic; mfWrite_(a); mtgBust_();
    if (op === 'done') MF_OUT.push(['done', x, a]); else if (first) MF_OUT.push(['plan', x, a]); else if (moved) MF_OUT.push(['move', x, a, moved, why]);
    return { ok: true, item: mtgOut_(mtgFind_(x.id), me) };
  });
  return out;
}

/* ------------------------------------------------------------------ email + chuông */
function mfD_(d) { return d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : ''; }
function mfUrl_(app, x) { return app + '#hdk=H' + x.slot.replace(/\|/g, '-'); }
function mfNl_(s) { return hubEsc(s).replace(/\n/g, '<br>'); }
/* Sales mở CRM, người khác mở Report Hub */
function mfCrm_(pic) { var T = mtgTeams_(), inT = function (id) { var t = T.filter(function (z) { return z.id === id; })[0]; return !!t && mtgHas_(t.members, pic); }; return (inT('DENTAL') || inT('SURG')) && !inT('MKT'); }
function mfAll_(x) { var L = x.pics.slice(); if (!mtgHas_(L, x.by)) L.push(x.by); return L; }
function mfMails_(L) { var o = []; L.forEach(function (p) { var e = rhaEmailOf(p); if (e && o.indexOf(e) < 0) o.push(e); }); return o; }
function mfCount_(mid, pic) {
  var L = mfOf_(mid).filter(function (a) { return mtgSame_(a.pic, pic); }), n = function (s) { return L.filter(function (a) { return a.st === s; }).length; };
  return '<b>' + hubEsc(pic) + '</b> có ' + L.length + ' việc sau họp: ' + n('done') + ' đã hoàn thành, ' + (L.length - n('done')) + ' chưa hoàn thành' + (n('open') ? ' (' + n('open') + ' chưa lên kế hoạch)' : '');
}
function mfBell_(a, x, title) { if (!mtgSame_(a.pic, a.upBy)) craBell_(a.pic, 'meet', title, mfKeyName_(x), mfUrl_(mfCrm_(a.pic) ? MF.CRM : MF.RH, x), a.upBy || a.by, a.id); }
function mfLinks_(x) { return 'Mở cuộc họp: ' + mstA_('Report Hub', mfUrl_(MF.RH, x)) + (x.team === 'MKT' || x.team === 'BO' ? '' : ' hoặc ' + mstA_('MMH CRM', mfUrl_(MF.CRM, x)) + ' (Sales)'); }
function mfSend_(o) { try { o.name = 'MMH Meeting'; mmhAutoMail_(o, 'mtgFollow'); return true; } catch (e) { hubLog('ERROR', 'mtgFollow', 'Không gửi được email: ' + o.subject, e.message); return false; } }
/* gửi các email vừa phát sinh — gọi sau khi đã nhả khoá ghi */
function mfFlush_() {
  var L = MF_OUT; MF_OUT = [];
  L.forEach(function (z) {
    try {
      var k = z[0], x = z[1], a = z[2], mine = mfMails_([a.pic]), all = mfMails_(mfAll_(x)).filter(function (e) { return mine.indexOf(e) < 0; }); if (!all.length) return;
      var act = k === 'done' ? mstC_('đã hoàn thành', 'good') : k === 'plan' ? mstC_('đã lên kế hoạch', 'good') : mstC_('đã lùi deadline', 'warn');
      var rows = [['Cuộc họp', hubEsc(mfKeyName_(x)) + ', ngày ' + mfD_(x.date)], ['Đoạn meeting note', mfNl_(a.work)], ['Công việc', '<b>' + hubEsc(a.task) + '</b>'], ['Người làm', hubEsc(a.pic)],
                  ['Deadline', (k === 'move' ? mfD_(z[3]) + ' ⇒ ' : '') + '<b>' + mfD_(a.due) + '</b>'], k === 'move' ? ['Lý do', mfNl_(z[4])] : null, k === 'done' ? ['Hoàn thành lúc', hubEsc(a.doneAt)] : null, a.res ? ['Kết quả', mfNl_(a.res)] : null];
      mfSend_({ to: all.join(','), cc: mine.join(',') || undefined, replyTo: mine[0] || undefined,
        subject: (k === 'done' ? '[Họp] Đã hoàn thành: ' : k === 'plan' ? '[Họp] Kế hoạch: ' : '[Họp] Lùi deadline: ') + a.task + ' (' + a.pic + ', ' + (k === 'done' ? 'hạn ' : 'deadline ') + mfD_(a.due) + ')',
        htmlBody: mstDoc_([mstP_('Dear All,'), mstP_('<b>' + hubEsc(a.pic) + '</b> ' + act + ' công việc được giao tại <b>' + hubEsc(mfKeyName_(x)) + '</b>.'), mstH_('1. THÔNG TIN CÔNG VIỆC'), mstKv_(rows), mstUl_([mfCount_(x.id, a.pic) + '.', mfLinks_(x)]),
          mstSign_('Hệ thống MMH', mine[0] ? 'Trả lời email này để trao đổi với ' + a.pic + '.' : '')]) });
    } catch (e) { hubLog('ERROR', 'mtgFollow', e.message, String(e.stack || '')); }
  });
}
/* mỗi sáng làm việc 07:30–10:00: việc chưa lên kế hoạch + việc đến hạn / quá hạn ⇒ 1 email / cuộc họp */
function mfTick_(o) {
  o = o || {}; var P = PropertiesService.getScriptProperties(), now = new Date(), f = function (s) { return +Utilities.formatDate(now, mtgTz_(), s); }, today = mtgToday_(), hm = f('H') * 60 + f('m');
  if (!o.force && (f('u') > 5 || hm < 450 || hm >= 600 || P.getProperty('MF_OFF') === '1' || P.getProperty('MF_DAY') === today)) return null;
  if (!o.force && !o.dry) P.setProperty('MF_DAY', today);
  MTG_MEM = {}; var out = { day: today, meetings: 0, people: 0, open: 0, today: 0, late: 0, sent: 0 };
  mtgRows_().filter(function (x) { return !x.del; }).forEach(function (x) {
    var need = mfOf_(x.id).filter(function (a) { return a.st === 'open' ? a.at.slice(0, 10) < today : a.st === 'plan' && a.due <= today; }); if (!need.length) return;
    var pics = mtgList_(need.map(function (a) { return a.pic; })), to = mfMails_(pics), cc = mfMails_(mfAll_(x)).filter(function (e) { return to.indexOf(e) < 0; }), key = mfKeyName_(x);
    var cnt = function (fn) { return need.filter(fn).length; }, no = cnt(function (a) { return a.st === 'open'; }), nt = cnt(function (a) { return a.st === 'plan' && a.due === today; }), nl = need.length - no - nt;
    out.meetings++; out.people += pics.length; out.open += no; out.today += nt; out.late += nl; if (o.dry) return;
    var head = [no ? no + ' việc chưa lên kế hoạch' : '', nt ? nt + ' việc đến hạn hôm nay' : '', nl ? nl + ' việc quá hạn' : ''].filter(Boolean).join(', ');
    pics.forEach(function (p) { var m = need.filter(function (a) { return mtgSame_(a.pic, p); }); craBell_(p, 'remind', 'Việc sau họp: ' + m.length + ' việc cần cập nhật', key + ' · ' + m.map(function (a) { return a.task || a.work; }).join(' · '), mfUrl_(mfCrm_(p) ? MF.CRM : MF.RH, x), 'MMH', ''); });
    if (!to.length) return;
    var stt = function (a) { return a.st === 'open' ? mstC_('Chưa lên kế hoạch', 'warn') : a.due < today ? mstC_('Quá hạn', 'bad') : mstC_('Đến hạn hôm nay', 'warn'); };
    var html = mstDoc_([mstP_('Dear ' + hubEsc(pics.join(', ')) + ','), mstP_('Sau <b>' + hubEsc(key) + '</b> ngày ' + mfD_(x.date) + ', còn <b>' + head + '</b>. Vui lòng cập nhật trong hôm nay.'),
      mstH_('1. VIỆC CẦN CẬP NHẬT'), mstTable_(['Người làm', 'Đoạn meeting note', 'Công việc', 'Deadline', 'Tình trạng'], need.map(function (a) { return [hubEsc(a.pic), mfNl_(a.work), a.task ? hubEsc(a.task) + (a.res ? '<br><span style="color:#555">' + mfNl_(a.res) + '</span>' : '') : '', a.due ? mfD_(a.due) : '', stt(a)]; }), { w: [80, 250, 180, 80, 110], bold: true }),
      mstUl_(pics.map(function (p) { return mfCount_(x.id, p) + '.'; })), mstH_('2. VIỆC CẦN LÀM'),
      mstUl_([mfLinks_(x), no ? 'Chưa lên kế hoạch: bấm <b>Lên kế hoạch</b>, đặt tên công việc và deadline.' : '', nt + nl ? 'Đến hạn hoặc quá hạn: ghi kết quả rồi bấm <b>Hoàn thành</b>. Cần thêm thời gian thì chọn deadline mới và ghi lý do, cả nhóm nhận được email.' : '']),
      mstSign_('Hệ thống MMH', 'Email tự động mỗi sáng làm việc, dừng khi các việc trên đã được cập nhật.')]);
    if (mfSend_({ to: to.join(','), cc: cc.join(',') || undefined, subject: '[Họp] ' + key + ': ' + head, htmlBody: html })) out.sent++;
  });
  try { if (!o.dry) P.setProperty('MF_LAST', JSON.stringify(out)); } catch (e) {} return out;
}
function mfApi_(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var op = hubNorm(p.op) || 'dry'; return { ok: true, op: op, run: mfTick_({ force: true, dry: op !== 'run' }), last: PropertiesService.getScriptProperties().getProperty('MF_LAST') || '' };
}
