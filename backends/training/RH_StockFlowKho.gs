/**
 * ============================================================================
 *  MMH StockFlow — v1.4 (08/12/2026): MÃ ĐĂNG NHẬP KHO + NHẬT KÝ VIỆC KHO
 *  Người dùng yêu cầu: Đàm Hà thêm người (nhân viên chính thức, part-time, nhân sự MMH hỗ trợ) ⇒ mỗi người 1 MÃ SỐ để vào app;
 *  người vào bằng mã chỉ thấy việc của mình (Việc của tôi + Giờ làm), báo hoàn thành. Mọi việc kho xong / báo sự cố ghi 1 dòng
 *  vào tab "NHẬT KÝ VIỆC KHO" (thống kê theo ngày bất kỳ, theo người, theo đơn).
 *
 *  Tab "MÃ KHO": Mã · Tên · Loại · Trạng thái (Đang dùng | Đã khoá) · Tạo lúc · Người tạo · Dùng lần cuối.
 *  sfCode {op: list | new | off, name, type, reset} — chỉ Đàm Hà (ql), Admin, Trưởng phòng, Giám đốc (hoặc mã thử với vai đó).
 *  Đăng nhập bằng mã: sfLogin {sc} ⇒ me {who, role:'nv', type}; mọi lệnh sau gửi `sc` (thay pin / tk).
 *  Phiên mã: sfBoot chỉ trả việc của người đó + đơn liên quan (bỏ số tiền, chứng từ) + hồ sơ của chính họ + sự cố / thông báo gửi họ;
 *  sfSave chỉ nhận việc của họ (không đổi người làm) và giờ làm / dừng nhận việc của chính họ.
 * ============================================================================
 */
var SFK = {
  TAB: 'MÃ KHO', H: ['Mã', 'Tên', 'Loại', 'Trạng thái', 'Tạo lúc', 'Người tạo', 'Dùng lần cuối'],
  LOG: 'NHẬT KÝ VIỆC KHO',
  LH: ['Ghi lúc', 'Ngày', 'Nhân viên', 'Loại nhân sự', 'Cặp với', 'Đơn', 'NPP', 'Công đoạn', 'Thùng', 'Hàng (nhóm · số cái)', 'Bắt đầu', 'Kết thúc',
    'Định mức (phút)', 'Thực tế (phút)', 'Chênh (phút)', 'Kết quả', 'Sự cố', 'Ghi chú sự cố', 'Người giao', 'Ảnh', 'Mã việc'],
  STAGE: ['Lấy hàng', 'Dán tem, đóng gói', 'Kiểm, đóng thùng'],
  TYPE: { full: 'Chính thức', part: 'Part-time', help: 'Nhân sự MMH hỗ trợ' },
  MGR: { ql: 1, admin: 1, hod: 1, gd: 1 }, FAIL_MAX: 40
};
function sfkSh_(n) {
  var ss = sfBook_(), sh = ss.getSheetByName(n);
  if (!sh) {
    sh = ss.insertSheet(n);
    var H = n === SFK.TAB ? SFK.H : SFK.LH;
    sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
/** danh sách mã đang dùng {mã: {name, type, row}} — đệm 5 phút */
function sfkCodes_(fresh) {
  var C = CacheService.getScriptCache(), hit = !fresh && C.get('sf:codes');
  if (hit) { var h = sfJ_(hit, null); if (h) return h; }
  var sh = sfkSh_(SFK.TAB), last = sh.getLastRow(), m = {};
  if (last >= 2) sh.getRange(2, 1, last - 1, 4).getDisplayValues().forEach(function (r, i) {
    var c = String(r[0]).trim(); if (c && String(r[3]).indexOf('Đang dùng') === 0) m[c] = { name: String(r[1]).trim(), type: String(r[2]).trim(), row: i + 2 };
  });
  try { C.put('sf:codes', JSON.stringify(m), 300); } catch (e) {}
  return m;
}
function sfkTypeKey_(t) { t = String(t || ''); if (/hỗ trợ|help/i.test(t)) return 'help'; if (/part/i.test(t)) return 'part'; return 'full'; }
/** xác thực bằng mã (gọi từ sfAuth_) */
function sfkAuth_(p) {
  var sc = hubNorm(p.sc).replace(/\D/g, ''), C = CacheService.getScriptCache(), fk = 'sf:cfail';
  var fails = +(C.get(fk) || 0); if (fails >= SFK.FAIL_MAX) return { err: 'Nhập sai mã quá nhiều lần. Thử lại sau 10 phút.', code: 'CODE' };
  var m = sfkCodes_(), x = sc && m[sc];
  if (!x) { C.put(fk, String(fails + 1), 600); return { err: 'Mã đăng nhập không đúng hoặc đã bị khoá. Hỏi Đàm Hà.', code: 'CODE' }; }
  return { real: 0, code: 1, who: x.name, role: 'nv', type: sfkTypeKey_(x.type), sc: sc, row: x.row };
}
function sfkIsMgr_(A) { return !A.err && !A.code && (SFK.MGR[A.role] || A.admin); }
function sfkNewCode_(used) {
  for (var i = 0; i < 200; i++) { var c = String(100000 + Math.floor(Math.random() * 900000)); if (!used[c]) return c; }
  throw new Error('Không tạo được mã mới.');
}
/** tạo mã cho 1 người (không khoá mã cũ nếu đã có, trừ khi reset) — gọi trong khoá ghi */
function sfkMake_(name, type, by, reset) {
  var sh = sfkSh_(SFK.TAB), last = sh.getLastRow(), V = last >= 2 ? sh.getRange(2, 1, last - 1, 4).getDisplayValues() : [], used = {}, cur = '';
  V.forEach(function (r, i) {
    used[String(r[0])] = 1;
    if (String(r[1]).trim() === name && String(r[3]).indexOf('Đang dùng') === 0) {
      if (reset) sh.getRange(i + 2, 4).setValue('Đã khoá ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm'));
      else cur = String(r[0]);
    }
  });
  if (cur) return cur;
  var c = sfkNewCode_(used);
  sh.appendRow(["'" + c, name, SFK.TYPE[type] || SFK.TYPE.full, 'Đang dùng', new Date(), by, '']);
  CacheService.getScriptCache().remove('sf:codes');
  return c;
}
function apiSfCode(p) {
  var A = sfAuth_(p); if (!sfkIsMgr_(A)) return { ok: false, code: 'AUTH', error: 'Chỉ Đàm Hà hoặc quản lý cấp mã đăng nhập.' };
  var op = hubNorm(p.op) || 'list', name = hubNorm(p.name).slice(0, 40), type = hubNorm(p.type) || 'full';
  if (op === 'new') {
    if (!name) return { ok: false, error: 'Thiếu tên.' };
    var c = hubWithLock(function () { return sfkMake_(name, type, A.who, hubNorm(p.reset) === '1'); });
    return { ok: true, code: c, name: name, list: sfkList_() };
  }
  if (op === 'off') {
    if (!name) return { ok: false, error: 'Thiếu tên.' };
    hubWithLock(function () {
      var sh = sfkSh_(SFK.TAB), last = sh.getLastRow(); if (last < 2) return;
      sh.getRange(2, 1, last - 1, 4).getDisplayValues().forEach(function (r, i) {
        if (String(r[1]).trim() === name && String(r[3]).indexOf('Đang dùng') === 0) sh.getRange(i + 2, 4).setValue('Đã khoá ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm'));
      });
      CacheService.getScriptCache().remove('sf:codes');
    });
    return { ok: true, list: sfkList_() };
  }
  return { ok: true, list: sfkList_() };
}
function sfkList_() {
  var sh = sfkSh_(SFK.TAB), last = sh.getLastRow(); if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 7).getDisplayValues().filter(function (r) { return String(r[3]).indexOf('Đang dùng') === 0; })
    .map(function (r) { return { code: String(r[0]), name: String(r[1]), type: sfkTypeKey_(r[2]), at: String(r[4]), last: String(r[6]) }; });
}
function sfkTouch_(A) {
  try { var C = CacheService.getScriptCache(), k = 'sf:ctouch:' + A.sc; if (C.get(k)) return; C.put(k, '1', 1800);
    sfkSh_(SFK.TAB).getRange(A.row, 7).setValue(new Date()); } catch (e) {}
}
/** gói dữ liệu cho phiên mã: chỉ việc của chính người đó */
function sfkBoot_(A, v) {
  var who = A.who;
  var tasks = sfRows_('TASKS').rows.map(function (x) { return x.o; }).filter(function (t) { return t.who === who || t.pair === who; });
  var oids = {}; tasks.forEach(function (t) { oids[t.oid] = 1; });
  var orders = sfRows_('ORDERS').rows.map(function (x) { return x.o; }).filter(function (o) { return oids[o.id]; }).map(function (o) {
    var st = {}; Object.keys(o.steps || {}).forEach(function (k) { st[k] = { done: o.steps[k] && o.steps[k].done ? 1 : 0, at: o.steps[k] && o.steps[k].at || 0 }; });
    return { id: o.id, code: o.code, npp: o.npp, due: o.due || '', wish: o.wish || '', units: o.units || [], lines: (o.lines || []).map(function (l) { return { code: l.code, name: l.name, g: l.g, qty: l.qty, ct: l.ct }; }), export: o.export || false, kind: o.kind || '', steps: st, _ver: o._ver, lite: 1 };
  });
  var staff = sfRows_('STAFF').rows.map(function (x) { return x.o; }).filter(function (s) { return s.name === who; });
  var events = sfEvents_(160).filter(function (e) { return e.by === who || (e.to || []).indexOf(who) >= 0; }).slice(0, 60);
  sfkTouch_(A);
  return { ok: true, ver: v, orders: orders, tasks: tasks, staff: staff, events: events, links: {}, lite: 1, me: { who: who, type: A.type } };
}
/** kiểm lệnh ghi của phiên mã; trả lỗi (chuỗi) hoặc '' — it._cur đã gán */
function sfkCheck_(A, it) {
  var who = A.who, cur = it._cur && it._cur.o;
  if (it.k === 'o') return 'Bạn chỉ cập nhật được việc của mình.';
  if (it.del) return 'Bạn không xoá được dữ liệu.';
  if (it.k === 't') {
    if (!cur) return 'Không tìm thấy việc.';
    if (cur.who !== who && cur.pair !== who) return 'Việc này không phải của bạn.';
    if (it.obj.who !== cur.who || (it.obj.pair || '') !== (cur.pair || '') || it.obj.oid !== cur.oid || +it.obj.stage !== +cur.stage) return 'Bạn không đổi được người làm / đơn của việc.';
    return '';
  }
  if (it.k === 's') {
    if (!cur || cur.name !== who) return 'Bạn chỉ khai giờ làm của chính mình.';
    var keep = JSON.parse(JSON.stringify(cur)); delete keep._ver;   // chỉ nhận giờ làm + dừng nhận việc
    keep.avail = it.obj.avail || {}; keep.stop = it.obj.stop || {}; it.obj = keep;
    return '';
  }
  return 'Dữ liệu không hợp lệ.';
}
/** ghi nhật ký việc kho khi 1 việc vừa xong / vừa báo sự cố (gọi trong khoá ghi của sfSave) */
function sfkLog_(saved, prev, by) {
  var rows = [], ords = null, staff = null;
  saved.forEach(function (x) {
    if (x.k !== 't' || x.del || !x.obj) return;
    var t = x.obj, p = prev[t.id] || null, kind = '';
    if (t.st === 'done' && (!p || p.st !== 'done')) kind = t.part ? 'Hoàn thành một phần' : 'Hoàn thành';
    else if (t.st === 'issue' && (!p || p.st !== 'issue')) kind = 'Báo sự cố';
    if (!kind) return;
    if (!ords) { ords = {}; sfRows_('ORDERS').rows.forEach(function (r) { ords[r.o.id] = r.o; }); staff = {}; sfRows_('STAFF').rows.forEach(function (r) { staff[r.o.name] = r.o; }); }
    var o = ords[t.oid] || {}, U = {}; (o.units || []).forEach(function (u) { U[u.k] = u; });
    var gs = {}; (t.units || []).forEach(function (a) { var u = U[a[0]]; if (u && u.g) gs[u.g] = (gs[u.g] || 0) + Math.round((+u.qty || 0) * (+a[1] || 0)); });
    var hang = Object.keys(gs).map(function (g) { return g + (gs[g] ? ' · ' + gs[g] : ''); }).join('; ');
    var fmt = function (ms) { return ms ? Utilities.formatDate(new Date(+ms), 'Asia/Ho_Chi_Minh', 'HH:mm') : ''; };
    var endAt = kind === 'Báo sự cố' ? (t.issue && t.issue.at) || Date.now() : t.doneAt || Date.now();
    var used = kind === 'Báo sự cố' ? Math.round((+t.spent || 0) / 60) : (+t.used || 0);
    var is = t.issue || null, s = staff[t.who] || {};
    rows.push([new Date(), Utilities.formatDate(new Date(+endAt), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), t.who || '', SFK.TYPE[s.type] || SFK.TYPE.full, t.pair || '',
      t.code || o.code || '', o.npp || '', SFK.STAGE[+t.stage] || '', (t.cartons || []).join(', '), hang, fmt(t.start), fmt(endAt),
      Math.round((+t.plan || 0) * 10) / 10, used, used ? Math.round((used - (+t.plan || 0)) * 10) / 10 : '', kind,
      is ? (is.type || 'Có') : '', is ? String(is.note || '').slice(0, 300) : '', t.by || '', t.photo && t.photo.url || '', t.id]);
  });
  if (!rows.length) return 0;
  var sh = sfkSh_(SFK.LOG), last = sh.getLastRow();
  sh.getRange(last + 1, 1, rows.length, SFK.LH.length).setValues(rows);
  return rows.length;
}
/** phiên mã báo hoàn thành ⇒ khâu đó của đơn xong 100%? ⇒ báo Đàm Hà / Đàm Việt + người làm khâu sau (giống app của quản lý) */
function sfkStageEv_(saved, prev) {
  var out = [], tasks = null, ords = null, hm = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm');
  saved.forEach(function (x) {
    if (x.k !== 't' || x.del || !x.obj) return; var t = x.obj, p = prev[t.id];
    if (t.st !== 'done' || (p && p.st === 'done')) return;
    if (!tasks) { tasks = sfRows_('TASKS').rows.map(function (r) { return r.o; }); ords = {}; sfRows_('ORDERS').rows.forEach(function (r) { ords[r.o.id] = r.o; }); }
    var o = ords[t.oid], st = +t.stage; if (!o || !sfStageDone_(o, tasks, st)) return;
    var E = function (k, ti, b, to, lv, s2) { return { k: k, o: o.code, oid: o.id, t: ti, b: b, to: to, lv: lv, st: s2 || SFK.STAGE[st] }; };
    out.push(E('stage', o.code + ' · ' + SFK.STAGE[st] + ' xong 100%', 'Hoàn tất lúc ' + hm + '.', ['ql', 'ss', 'admin'], st === 2 ? 1 : 0));
    if (st < 2) { var nx = {}; tasks.forEach(function (y) { if (y.oid === o.id && +y.stage === st + 1 && y.st !== 'done' && y.st !== 'cancel' && y.who) nx[y.who] = 1; });
      Object.keys(nx).forEach(function (w) { out.push(E('turn', 'Đến lượt bạn · ' + o.code + ' · ' + SFK.STAGE[st + 1], SFK.STAGE[st] + ' đã xong, có thể bắt đầu.', [w], 2, SFK.STAGE[st + 1])); }); }
    if (st === 2) out.push(sfDone_(o, 'tt') ? E('readyShip', 'Giao được · ' + o.code + ' · đã đóng thùng + đủ tiền', 'Đàm Hà xếp xe giao; Đàm Việt báo ' + o.npp + ' thời gian giao thực tế.', ['ql', 'ss'], 2, 'Sẵn sàng giao')
      : E('needpay', o.code + ' đã đóng thùng · chờ tiền về', 'Hàng sẵn sàng, kho chỉ giao khi Kế toán xác nhận đủ tiền.', ['kt', 'ss'], 2, 'Kiểm, đóng thùng ⇒ Xác nhận thanh toán'));
  });
  return out.slice(0, 6);
}
function sfkLogLink_() {
  try { var sh = sfBook_().getSheetByName(SFK.LOG); if (!sh) return ''; return 'https://docs.google.com/spreadsheets/d/' + sfBook_().getId() + '/edit#gid=' + sh.getSheetId(); } catch (e) { return ''; }
}
/** tạo lại dữ liệu mẫu ⇒ mỗi nhân viên mẫu có sẵn mã */
function sfkSeedCodes_(staff, by) {
  (staff || []).forEach(function (s) { if (s && s.name) try { sfkMake_(String(s.name).slice(0, 40), s.type || 'full', by, false); } catch (e) {} });
}
