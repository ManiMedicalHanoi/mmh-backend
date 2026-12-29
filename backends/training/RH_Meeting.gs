/**
 * ============================================================================
 *  RH_Meeting.gs — v1.0 (26/12/2026, Giám đốc yêu cầu) — HỌP ĐỊNH KỲ: 1 người ghi meeting note, mọi thành viên cùng thấy
 * ============================================================================
 *  Mỗi tháng LUÔN CÓ SẴN (không ai phải tạo) các Key task họp:
 *    · mỗi nhóm (Marketing · Dental Sales · Surgical Sales · Back Office): Meeting 1 (giữa tháng) + Meeting 2 (cuối tháng)
 *    · toàn công ty: MMH Monthly Meeting (đầu tháng)
 *  Đúng ngày họp, NGƯỜI GHI meeting note của nhóm tạo sub-task "Meeting note" (1 cuộc họp chỉ có 1 sub-task) ⇒ mọi thành viên của nhóm tự có cuộc họp
 *  đó trong danh sách việc, lịch và báo cáo tuần của mình ở Report Hub + CRM, CHỈ XEM. Sửa / xoá: người ghi (người đã tạo hoặc người được phân công), Admin.
 *  Dữ liệu (Training Master, mọi backend đọc được):
 *    RH_Meetings     1 dòng / cuộc họp đã tạo (Slot = <nhóm>|<yyyyMM>|<0 công ty · 1 giữa tháng · 2 cuối tháng>), xoá = cột Deleted
 *    RH_MeetingTeams nhóm · người ghi meeting note · thành viên (cách nhau dấu phẩy; nhóm MMH = mọi nhóm + người ghi ở ô này). Chưa có người ghi ⇒ thành viên nào tạo trước thì người đó phụ trách.
 *  API (GET hoặc POST payload JSON, phiên email tk; đi thẳng ở doGet / doPost ▸ mtgRoute_):
 *    mtgBoot {since}                                       ⇒ {gen, me, teams, items, people (HOD / Giám đốc / Admin)} | {same:true}
 *    mtgSave {slot, id?, ver?, date, from, to, pics, note, acts?, rid} ⇒ {item} · lỗi: PERM · EXISTS · STALE · INPUT
 *    mtgDel  {id, ver, rid}                                ⇒ {id}
 *    mtgTeam {team, note:[PIC], members:[PIC]}             ⇒ {teams} (HOD / Giám đốc / Admin)
 *    mtgAct · mtgFollow                                    việc cần làm sau họp: RH_MeetFollow.gs
 *    mtgDiag {key}  key = 8 ký tự cuối Script ID ⇒ chỉ số đếm
 *  Backend phòng ban + CRM đọc 2 sheet này để đưa cuộc họp vào báo cáo tuần: MMH_Meeting.gs.
 * ============================================================================
 */
var MTG = {
  FROM: '202701', /* 29/12/2026 — người dùng chốt: áp dụng từ họp công ty đầu tháng 01/2027 */ T: { m: 'RH_Meetings', t: 'RH_MeetingTeams' },
  H: ['Id', 'Slot', 'Month', 'Team', 'Date', 'From', 'To', 'NoteTaker', 'Attendees', 'Note', 'CreatedAt', 'UpdatedAt', 'UpdatedBy', 'Ver', 'Deleted', 'MailAt'],
  HT: ['Team', 'Name', 'NoteTaker', 'Members', 'UpdatedAt', 'UpdatedBy'],
  TEAMS: [
    ['MKT', 'Marketing', '', 'Thuong, Minh Trang, Duc Anh, Trang, Giang, Tuyen'],
    ['DENTAL', 'Dental Sales', '', 'Viet, Vinh, Phuong, Tuyen'],
    ['SURG', 'Surgical Sales', '', 'Giang, Viet Ha, Khang, Thang, Tuyen'],
    ['BO', 'Back Office', '', 'Hoa, Dam Ha, Hau, Ngoc, Dam Viet, Mai'],
    ['MMH', 'MMH', 'Trang', 'Nguyen Ha']
  ], MAX_NOTE: 20000,
  /* danh sách mặc định cũ đã ghi sẵn vào sheet mà chưa ai phân công lại ⇒ dùng mặc định mới (29/12/2026: nhóm MKT thêm Giang) */
  OLD: { MKT: 'Thuong, Minh Trang, Duc Anh, Trang, Tuyen' }
};
var MTG_MEM = {};
function mtgTz_() { return 'Asia/Ho_Chi_Minh'; }
function mtgToday_() { return Utilities.formatDate(new Date(), mtgTz_(), 'yyyy-MM-dd'); }
function mtgNow_() { return Utilities.formatDate(new Date(), mtgTz_(), 'yyyy-MM-dd HH:mm'); }
function mtgS_(v) {   /* ô Sheet có thể đã bị đổi thành Date */
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : v.getFullYear() < 1905 ? Utilities.formatDate(v, mtgTz_(), 'HH:mm') : Utilities.formatDate(v, mtgTz_(), 'yyyy-MM-dd');
  return hubNorm(v);
}
function mtgSame_(a, b) { return hubNorm(a).toLowerCase() === hubNorm(b).toLowerCase(); }
function mtgHas_(list, pic) { return (list || []).some(function (x) { return mtgSame_(x, pic); }); }
function mtgList_(v) {
  if (typeof v === 'string' && /^\s*\[/.test(v)) { try { v = JSON.parse(v); } catch (e) {} }
  var out = []; (Array.isArray(v) ? v : String(v == null ? '' : v).split(/[,;\n]/)).forEach(function (x) { x = hubNorm(x); if (x && !mtgHas_(out, x)) out.push(x); }); return out;
}
function mtgSh_(k) {
  var sh = hubSS().getSheetByName(MTG.T[k]); if (sh) return sh;
  return hubWithLock(function () {
    var again = hubSS().getSheetByName(MTG.T[k]); if (again) return again;
    sh = hubEnsureHeader(hubSheet(MTG.T[k], true), k === 'm' ? MTG.H : MTG.HT);
    if (k === 't') sh.getRange(2, 1, MTG.TEAMS.length, 4).setValues(MTG.TEAMS);
    return sh;
  });
}
/* nhóm: {id, name, note:[người ghi], members:[…]} — thành viên MMH = mọi nhóm + ô Members */
function mtgTeams_() {
  if (MTG_MEM.t) return MTG_MEM.t;
  var sh = mtgSh_('t'), last = sh.getLastRow(), by = {};
  if (last > 1) sh.getRange(2, 1, last - 1, 5).getValues().forEach(function (r) { var k = hubNorm(r[0]).toUpperCase(); if (!hubNorm(r[4]) && MTG.OLD[k] && hubNorm(r[3]) === MTG.OLD[k]) r[3] = MTG.TEAMS.filter(function (d) { return d[0] === k; })[0][3]; by[hubNorm(r[0]).toUpperCase()] = { note: mtgList_(r[2]), members: mtgList_(r[3]) }; });
  var all = [], out = MTG.TEAMS.map(function (d) {
    var x = by[d[0]] || { note: mtgList_(d[2]), members: mtgList_(d[3]) };
    var t = { id: d[0], name: d[1], note: x.note, members: x.members };
    if (d[0] === 'MMH') { t.extra = x.members; t.members = all.concat(x.members.filter(function (p) { return !mtgHas_(all, p); })); }
    else x.members.forEach(function (p) { if (!mtgHas_(all, p)) all.push(p); });
    return t;
  });
  return (MTG_MEM.t = out);
}
function mtgTeam_(id) { return mtgTeams_().filter(function (t) { return t.id === id; })[0] || null; }
function mtgSlot_(s) {
  var m = /^(MKT|DENTAL|SURG|BO|MMH)\|(20\d{2})(0[1-9]|1[0-2])\|([012])$/.exec(hubNorm(s)); if (!m || (m[1] === 'MMH') !== (m[4] === '0')) return null;
  return { slot: m[0], team: m[1], ym: m[2] + m[3], n: +m[4] };
}
function mtgRows_() {
  if (MTG_MEM.m) return MTG_MEM.m;
  var sh = mtgSh_('m'), last = sh.getLastRow(), out = [];
  if (last > 1) sh.getRange(2, 1, last - 1, MTG.H.length).getValues().forEach(function (r, i) {
    var sl = mtgSlot_(r[1]); if (!hubNorm(r[0]) || !sl) return;
    out.push({ row: i + 2, id: hubNorm(r[0]), slot: sl.slot, team: sl.team, ym: sl.ym, n: sl.n, date: mtgS_(r[4]).slice(0, 10), from: mtgS_(r[5]), to: mtgS_(r[6]), by: hubNorm(r[7]),
               pics: mtgList_(r[8]), note: String(r[9] == null ? '' : r[9]).trim(), at: mtgS_(r[11]), upBy: hubNorm(r[12]), ver: +r[13] || 1, del: !!hubNorm(r[14]), mail: hubNorm(r[15]) });
  });
  return (MTG_MEM.m = out);
}
function mtgFind_(id) { id = hubNorm(id); return mtgRows_().filter(function (x) { return x.id === id && !x.del; })[0] || null; }
function mtgAt_(slot) { return mtgRows_().filter(function (x) { return x.slot === slot && !x.del; })[0] || null; }
function mtgGen_() { return PropertiesService.getScriptProperties().getProperty('MTG_GEN') || '0'; }
function mtgBust_() { MTG_MEM = {}; PropertiesService.getScriptProperties().setProperty('MTG_GEN', String(Math.max(Date.now(), (+mtgGen_() || 0) + 1))); }
/* người đang đăng nhập */
function mtgWho_(p) {
  var c = rhCheck(p.tk); if (c.err) return { err: c.err };
  return { pic: c.u.pic, admin: !!c.u.admin, boss: !!c.u.admin || /^(director|hod)$/i.test(c.u.level || '') };
}
/* được tạo cuộc họp của nhóm: Admin · người ghi được phân công · (nhóm chưa phân công) mọi thành viên */
function mtgCan_(me, t) { return me.admin || (t.note.length ? mtgHas_(t.note, me.pic) : mtgHas_(t.members, me.pic)); }
/* được sửa cuộc họp đã tạo: Admin · người đã tạo · người ghi được phân công */
function mtgEdit_(me, x) { var t = mtgTeam_(x.team); return me.admin || mtgSame_(x.by, me.pic) || !!(t && mtgHas_(t.note, me.pic)); }
function mtgOut_(x, me) {
  var see = me.boss || mtgHas_(x.pics, me.pic) || mtgHas_((mtgTeam_(x.team) || {}).members, me.pic) || mtgSame_(x.by, me.pic);
  var o = { id: x.id, slot: x.slot, team: x.team, ym: x.ym, n: x.n, date: x.date, from: x.from, to: x.to, by: x.by, pics: x.pics, note: see ? x.note : '', done: !!x.note, at: x.at, ver: x.ver, mail: x.mail || '' };
  if (!see) o.hid = 1; o.acts = see && typeof mfOf_ === 'function' ? mfOf_(x.id).map(mfOut_) : []; return o;
}

/* ------------------------------------------------------------------ API */
function mtgRoute_(action, p) {
  try {
    if (action === 'mtgDiag') return mtgDiag_(p);
    if (action === 'mtgFollow') return mfApi_(p);
    var me = mtgWho_(p); if (me.err) return { ok: false, code: 'AUTH', error: me.err };
    if (action === 'mtgBoot') return mtgBoot_(p, me);
    if (hubNorm(p.tm) === '1') return { ok: false, code: 'TEST', error: 'Chế độ TEST không ghi vào họp định kỳ.' };
    if (action === 'mtgSave') return mtgRid_(p, function () { return mtgSave_(p, me); });
    if (action === 'mtgAct') return mtgRid_(p, function () { var r = mfAct_(p, me); if (r.ok) mfFlush_(); return r; });   /* việc cần follow sau họp: RH_MeetFollow.gs */
    if (action === 'mtgMail') return mtgRid_(p, function () { return mfMail_(p, me); });
    if (action === 'mtgDel') return mtgRid_(p, function () { return mtgDel_(p, me); });
    if (action === 'mtgTeam') return mtgTeamSave_(p, me);
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) {
    var m = String(e && e.message || e), busy = /đang bận/.test(m);
    if (!busy) hubLog('ERROR', action, m, String(e && e.stack || ''));
    return { ok: false, code: busy ? 'BUSY' : 'ERR', error: m };
  }
}
function mtgRid_(p, fn) {
  var rid = hubNorm(p.rid), sc = hubSC(); if (rid) { try { var hit = sc.get('mtg:rid:' + rid); if (hit) return JSON.parse(hit); } catch (e) {} }
  var out = fn(); if (rid && out && out.ok) try { sc.put('mtg:rid:' + rid, JSON.stringify(out), 21600); } catch (e) {} return out;
}
function mtgPeople_() { return rhUsers().filter(function (u) { return u.active && !/^test/i.test(u.pic) && !/thai|\bTH\b/i.test(u.dept || '') && !/^manithailand/i.test(u.local || '') && !/^owen/i.test(u.local || ''); }).map(function (u) { return u.pic; }); }
function mtgBoot_(p, me) {
  var gen = mtgGen_(), key = 'v2|' + gen + '|' + mtgToday_().slice(0, 7) + '|' + (me.boss ? 1 : 0) + (me.admin ? 1 : 0);
  if (hubNorm(p.since) && hubNorm(p.since) === key) return { ok: true, same: true, gen: key };
  var items = mtgRows_().filter(function (x) { return !x.del; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 140).map(function (x) { return mtgOut_(x, me); });
  var out = { ok: true, gen: key, from: MTG.FROM, today: mtgToday_(), me: me, items: items,
    teams: mtgTeams_().map(function (t) { return { id: t.id, name: t.name, note: t.note, members: t.members, extra: t.extra }; }) };
  if (me.boss) out.people = mtgPeople_();
  return out;
}
function mtgHm_(v) { var m = /^(\d{1,2}):(\d{2})$/.exec(hubNorm(v)); return m && +m[1] < 24 && +m[2] < 60 ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }
function mtgShift_(iso, n) { var d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n, 12); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function mtgBad_(sl, d) {
  if (sl.ym < MTG.FROM) return 'Họp định kỳ trên hệ thống bắt đầu từ tháng ' + MTG.FROM.slice(4) + '/' + MTG.FROM.slice(0, 4) + '.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || mtgShift_(d.date, 0) !== d.date) return 'Chọn ngày họp.';
  var a = sl.ym.slice(0, 4) + '-' + sl.ym.slice(4) + '-01', b = mtgShift_(a.slice(0, 8) + '28', 13);   /* họp cuối tháng có thể lùi sang đầu tháng sau */
  if (d.date < mtgShift_(a, -5) || d.date > b) return 'Ngày họp phải thuộc tháng ' + sl.ym.slice(4) + '/' + sl.ym.slice(0, 4) + '.';
  if (d.to && (!d.from || d.to <= d.from)) return 'Giờ kết thúc phải sau giờ bắt đầu.';
  if (!d.pics.length) return 'Chọn người tham dự.';
  if (d.note.length > MTG.MAX_NOTE) return 'Meeting note dài quá ' + MTG.MAX_NOTE + ' ký tự. Đưa phần chi tiết vào file rồi dán link.';
  return '';
}
function mtgWrite_(row, x, created) {
  var sh = mtgSh_('m'), rg = sh.getRange(row, 1, 1, MTG.H.length), txt = function (s) { return /^[=+]/.test(s) ? ' ' + s : s; };   /* chữ bắt đầu bằng = không thành công thức */
  rg.setNumberFormat('@');   /* mọi ô là chữ ⇒ Sheet không tự đổi ngày, giờ, "=…" */
  rg.setValues([[x.id, x.slot, x.ym, x.team, x.date, x.from, x.to, x.by, x.pics.join(', '), txt(x.note), created, x.at, x.upBy, String(x.ver), x.del ? 'x' : '', x.mail || '']]);
}
function mtgSave_(p, me) {
  var id = hubNorm(p.id), sl = mtgSlot_(p.slot);
  return hubWithLock(function () {
    MTG_MEM = {};
    var cur = id ? mtgFind_(id) : null;
    if (id && !cur) return { ok: false, code: 'STALE', error: 'Cuộc họp này đã được xoá ở nơi khác.' };
    if (cur) sl = mtgSlot_(cur.slot); if (!sl) return { ok: false, code: 'INPUT', error: 'Không rõ cuộc họp.' };
    var t = mtgTeam_(sl.team);
    if (cur ? !mtgEdit_(me, cur) : !mtgCan_(me, t)) return { ok: false, code: 'PERM', error: 'Chỉ người ghi meeting note' + (cur ? ' (' + cur.by + ')' : t.note.length ? ' (' + t.note.join(', ') + ')' : ' của nhóm') + ' được cập nhật cuộc họp này.' };
    if (!cur) { var ex = mtgAt_(sl.slot); if (ex) return { ok: false, code: 'EXISTS', error: ex.by + ' đã tạo meeting note của cuộc họp này.', item: mtgOut_(ex, me) }; }
    if (cur && hubNorm(p.ver) && +p.ver !== cur.ver) return { ok: false, code: 'STALE', error: 'Meeting note vừa được sửa ở nơi khác.', item: mtgOut_(cur, me) };
    var pics = mtgList_(p.pics).filter(function (x) { return mtgHas_(t.members, x) || (cur && mtgHas_(cur.pics, x)); }), by = cur ? cur.by : me.pic;
    if (!hubNorm(p.pics)) pics = t.members.slice();
    if (mtgHas_(t.members, by) && !mtgHas_(pics, by)) pics.unshift(by);
    var x = { id: cur ? cur.id : 'MT' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), slot: sl.slot, team: sl.team, ym: sl.ym, n: sl.n, date: hubNorm(p.date), from: mtgHm_(p.from), to: mtgHm_(p.to), by: by, pics: pics,
      note: String(p.note == null ? '' : p.note).replace(/\r/g, '').trim(), at: mtgNow_(), upBy: me.pic, ver: cur ? cur.ver + 1 : 1, mail: cur ? cur.mail : '' };
    var bad = mtgBad_(sl, x); if (bad) return { ok: false, code: 'INPUT', error: bad };
    var fu = p.acts == null ? '' : mfSync_(x, p.acts, me); if (typeof fu === 'string' && fu) return { ok: false, code: 'INPUT', error: fu };
    var sh = mtgSh_('m'), row = cur ? cur.row : Math.max(2, sh.getLastRow() + 1);
    mtgWrite_(row, x, cur ? mtgS_(sh.getRange(row, 11).getValue()) : x.at);
    if (fu) fu(); mtgBust_(); return { ok: true, item: mtgOut_(x, me) };
  });
}
function mtgDel_(p, me) {
  return hubWithLock(function () {
    MTG_MEM = {}; var x = mtgFind_(p.id); if (!x) return { ok: true, id: hubNorm(p.id), gone: 1 };
    if (!mtgEdit_(me, x)) return { ok: false, code: 'PERM', error: 'Chỉ người ghi meeting note (' + x.by + ') được xoá.' };
    if (hubNorm(p.ver) && +p.ver !== x.ver) return { ok: false, code: 'STALE', error: 'Meeting note vừa được sửa ở nơi khác.', item: mtgOut_(x, me) };
    var sh = mtgSh_('m'); x.del = true; x.ver++; x.at = mtgNow_(); x.upBy = me.pic; mtgWrite_(x.row, x, mtgS_(sh.getRange(x.row, 11).getValue())); mfDrop_(x.id, me);
    mtgBust_(); return { ok: true, id: x.id };
  });
}
function mtgTeamSave_(p, me) {
  if (!me.boss) return { ok: false, code: 'PERM', error: 'Chỉ Trưởng bộ phận, Giám đốc, Admin phân công người ghi meeting note.' };
  return hubWithLock(function () {
    MTG_MEM = {}; var t = mtgTeam_(hubNorm(p.team).toUpperCase()); if (!t) return { ok: false, code: 'INPUT', error: 'Không rõ nhóm.' };
    var ppl = mtgPeople_(), ok = function (x) { return mtgHas_(ppl, x) || mtgHas_(t.members, x); }, mem = p.members == null ? (t.extra || t.members) : mtgList_(p.members).filter(ok), note = mtgList_(p.note).filter(ok).slice(0, 3);
    if (t.id !== 'MMH' && !mem.length) return { ok: false, code: 'INPUT', error: 'Nhóm cần ít nhất 1 thành viên.' };
    if (t.id !== 'MMH') note.forEach(function (x) { if (!mtgHas_(mem, x)) mem.push(x); });
    var sh = mtgSh_('t'), last = sh.getLastRow(), row = 0; if (last > 1) sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r, i) { if (hubNorm(r[0]).toUpperCase() === t.id) row = i + 2; });
    sh.getRange(row || last + 1, 1, 1, MTG.HT.length).setValues([[t.id, t.name, note.join(', '), mem.join(', '), mtgNow_(), me.pic]]);
    mtgBust_(); var b = mtgBoot_({}, me); return b;
  });
}
function mtgDiag_(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var act = {}; rhUsers().forEach(function (u) { if (u.active) act[u.pic.toLowerCase()] = 1; });
  return { ok: true, teams: mtgTeams_().map(function (t) { return { id: t.id, note: t.note.length, members: t.members.length, unknown: t.members.concat(t.note).filter(function (x) { return !act[x.toLowerCase()]; }).length }; }),
    meetings: mtgRows_().filter(function (x) { return !x.del; }).length, people: mtgPeople_().length, gen: mtgGen_() };
}
