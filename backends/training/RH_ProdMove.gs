/* ════════════════════════════════════════════════════════════════════════════════════════
   RH_ProdMove.gs — v1.0 (29/12/2026) · ĐỔI TÊN + CHUYỂN THƯ MỤC tài liệu sản phẩm trên Shared Drive theo file danh mục
   (người dùng yêu cầu: Claude làm luôn, không để người dùng dán mã chạy tay).
   Việc cần làm nằm trong file danh mục PM.BOOK (tab Danh mục + Cần duyệt): dòng tick cột "Duyệt", cột "Trạng thái" trống.
   LỆNH đặt ở ô B1 tab "Điều khiển" của file đó (chỉ người có quyền sửa file mới ra lệnh được): KIỂM TRA | CHẠY | HOÀN TÁC | trống = dừng.
   Workflow "Kiểm tra" ▸ ping = training?action=pmMove&key=<8 ký tự cuối Script ID>&full=1 ⇒ chỉ đọc ô lệnh rồi hẹn trigger pmTick (URL không mang lệnh).
   CHẠY: làm thử 5 tệp trước, có tệp không làm được ⇒ dừng. Mỗi lượt ≤ 4,5 phút, còn việc ⇒ tự hẹn lượt sau. Bấm lại không làm 2 lần.
   Mỗi thay đổi ghi trước vào tab "Nhật ký" (tên + folder cũ) ⇒ HOÀN TÁC trả lại được. KHÔNG xoá tệp nào, giữ nguyên ngày sửa của tệp.
   LOG GITHUB CÔNG KHAI ⇒ lệnh chỉ trả số đếm. KHÔNG dùng khoá chung của Training Hub (LockService) vì lượt chạy dài — dùng PM_LEASE riêng.
   ════════════════════════════════════════════════════════════════════════════════════════ */
var PM = {
  BOOK: '1WGkk4FoSb7cp5A2Q0ZqC26EjO0xi_Oea55q_HSvIOrk', CTRL: 'Điều khiển', TABS: ['Danh mục', 'Cần duyệt'], LOG: 'Nhật ký',
  HEAD: ['Thời gian', 'Tab', 'ID', 'Loại', 'Tên trước', 'Tên sau', 'ID folder trước', 'ID folder sau', 'Kết quả'],
  API: 'https://www.googleapis.com/drive/v3/files', N: 10, RUN_MS: 270000, LEASE_MS: 400000
};

function apiPmMove(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return {ok: false, code: 'KEY'};
  var cmd = pmCmd_();
  if (cmd === 'KIỂM TRA') return pmCheck_();
  var busy = Number(PropertiesService.getScriptProperties().getProperty('PM_LEASE') || 0) > Date.now();   // đang chạy ⇒ không đụng trigger dự phòng
  if (!busy && (cmd === 'CHẠY' || cmd === 'HOÀN TÁC')) pmArm_(5 * 1000);
  var c = pmCount_(); c.ok = true; c.cmd = cmd ? 'có lệnh' : 'không có lệnh'; return c;
}

/* ── trigger ── */
function pmTick() {
  var P = PropertiesService.getScriptProperties(), now = Date.now();
  if (Number(P.getProperty('PM_LEASE') || 0) > now) return;
  P.setProperty('PM_LEASE', String(now + PM.LEASE_MS));
  var next = 0;
  try {
    var cmd = pmCmd_();
    if (cmd === 'CHẠY' || cmd === 'HOÀN TÁC') {
      pmArm_(8 * 60 * 1000);                       // phòng khi lượt này bị Google ngắt giữa chừng
      var r = cmd === 'CHẠY' ? pmRun_() : pmUndo_();
      if (r.stop) pmSay_(r.stop, '');
      else if (r.more) { next = r.wait ? 10 * 60 * 1000 : 30 * 1000; pmSay_((r.wait ? 'Google giới hạn tốc độ, tự chạy tiếp sau 10 phút. ' : 'Đang chạy. ') + pmText_()); }
      else pmSay_((cmd === 'CHẠY' ? 'Đã chạy hết. ' : 'Đã hoàn tác. ') + pmText_(), '');
    }
  } catch (e) {
    next = 10 * 60 * 1000; hubLog('ERROR', 'pmTick', String((e && e.message) || e), '');
    try { pmSay_('Lỗi, tự thử lại sau 10 phút: ' + String((e && e.message) || e).slice(0, 200)); } catch (e2) {}
  } finally {
    pmDisarm_(); if (next) pmArm_(next); P.deleteProperty('PM_LEASE');
  }
}
function pmDisarm_() { ScriptApp.getProjectTriggers().forEach(function(t){ if (t.getHandlerFunction() === 'pmTick') ScriptApp.deleteTrigger(t); }); }
function pmArm_(ms) { pmDisarm_(); ScriptApp.newTrigger('pmTick').timeBased().after(ms).create(); }

/* ── ô lệnh + trạng thái ── */
function pmBook_() { return hubCached('pmBook', function(){ return SpreadsheetApp.openById(PM.BOOK); }); }
function pmCmd_() { SpreadsheetApp.flush(); var s = pmBook_().getSheetByName(PM.CTRL); return s ? hubNorm(s.getRange('B1').getValue()).toUpperCase() : ''; }
function pmSay_(t, cmd) {
  var s = pmBook_().getSheetByName(PM.CTRL); if (!s) return;
  if (cmd !== undefined) s.getRange('B1').setValue(cmd);
  s.getRange('B2:B3').setValues([[t], [Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss')]]); SpreadsheetApp.flush();
}
function pmCount_() {
  var o = {tick: 0, xong: 0, xemLai: 0, cho: 0};
  PM.TABS.forEach(function(t){ pmRead_(t).rows.forEach(function(r){ if (!r.tick) return; o.tick++; if (r.st === 'Xong') o.xong++; else if (r.st) o.xemLai++; else o.cho++; }); });
  return o;
}
function pmText_() { var c = pmCount_(); return 'Xong ' + c.xong + '/' + c.tick + ', cần xem lại ' + c.xemLai + ', còn ' + c.cho + '.'; }

function pmRead_(tab) {
  var sh = pmBook_().getSheetByName(tab), n = sh.getLastRow(), V = sh.getRange(1, 1, n, sh.getLastColumn()).getDisplayValues(), c = {}, rows = [];
  V[0].forEach(function(h, i){ c[h] = i; });
  ['Duyệt', 'Trạng thái', 'Thao tác', 'Tên mới', 'Tên cũ', 'Thư mục con cần tạo', 'ID', 'ID folder đích'].forEach(function(h){ if (c[h] === undefined) throw new Error('Tab ' + tab + ' thiếu cột ' + h); });
  for (var i = 1; i < n; i++) {
    var r = V[i]; if (!r[c['ID']]) continue;
    rows.push({row: i + 1, tick: /^(TRUE|ĐÚNG)$/i.test(r[c['Duyệt']]), st: r[c['Trạng thái']], act: r[c['Thao tác']], moi: r[c['Tên mới']].trim(), cu: r[c['Tên cũ']],
      sub: r[c['Thư mục con cần tạo']].trim(), id: r[c['ID']].trim(), dich: r[c['ID folder đích']].trim()});
  }
  return {sh: sh, tab: tab, rows: rows, cSt: c['Trạng thái'] + 1, cId: c['ID'] + 1};
}
function pmSame_(a, b) { var f = function(s){ return String(s).normalize('NFC').replace(/\s+/g, ' ').trim(); }; return f(a) === f(b); }

/* ── Drive API: gọi song song, lỗi tạm thời ⇒ thử lại; vẫn bị giới hạn ⇒ {wait:true} ── */
function pmFetch_(reqs) {
  var out = reqs.map(function(){ return null; }), todo = reqs.map(function(x, i){ return i; }), tok = ScriptApp.getOAuthToken();
  for (var k = 0; k < 4 && todo.length; k++) {
    if (k) Utilities.sleep(3000 * Math.pow(2, k - 1));
    var R; try {
      R = UrlFetchApp.fetchAll(todo.map(function(i){
        var q = reqs[i], o = {url: q.url, method: q.method || 'get', headers: {Authorization: 'Bearer ' + tok}, muteHttpExceptions: true};
        if (q.body) { o.contentType = 'application/json; charset=utf-8'; o.payload = JSON.stringify(q.body); } return o;
      }));
    } catch (e) { continue; }
    todo = todo.filter(function(i, j){
      var code = R[j].getResponseCode(), j1 = {}; try { j1 = JSON.parse(R[j].getContentText()); } catch (e) {}
      var why = (((j1.error || {}).errors || [])[0] || {}).reason || '';
      if (code === 429 || code >= 500 || /rateLimit|quotaExceeded|dailyLimit/i.test(why)) return true;
      out[i] = {ok: code >= 200 && code < 300, code: code, why: why, msg: (j1.error || {}).message || '', j: j1}; return false;
    });
  }
  return out.map(function(x){ return x || {ok: false, wait: true}; });
}
function pmGetReq_(id) { return {url: PM.API + '/' + encodeURIComponent(id) + '?supportsAllDrives=true&fields=' + encodeURIComponent('id,name,mimeType,parents,trashed,modifiedTime')}; }
function pmPatchReq_(id, name, from, to, mt) {
  var u = PM.API + '/' + encodeURIComponent(id) + '?supportsAllDrives=true&fields=' + encodeURIComponent('id,name,parents');
  if (to !== from) u += '&addParents=' + encodeURIComponent(to) + (from ? '&removeParents=' + encodeURIComponent(from) : '');
  var b = {name: name}; if (mt) b.modifiedTime = mt;
  return {url: u, method: 'patch', body: b};
}
function pmWhy_(g) {
  if (g.code === 404) return 'Xem lại: không mở được tệp (bị xoá hoặc không có quyền)';
  if (g.code === 403) return 'Xem lại: tài khoản không đủ quyền (cần Người quản lý nội dung)';
  return 'Xem lại: ' + String(g.msg || ('lỗi ' + g.code)).slice(0, 140);
}
function pmSub_(parent, name, memo) {
  var k = parent + '|' + name; if (memo[k]) return memo[k];
  var q = "'" + parent + "' in parents and trashed=false and mimeType='application/vnd.google-apps.folder' and name='" + name.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  var a = pmFetch_([{url: PM.API + '?supportsAllDrives=true&includeItemsFromAllDrives=true&fields=' + encodeURIComponent('files(id)') + '&q=' + encodeURIComponent(q)}])[0];
  if (a.wait || !a.ok) return a;
  if ((a.j.files || []).length) return (memo[k] = a.j.files[0].id);
  var b = pmFetch_([{url: PM.API + '?supportsAllDrives=true&fields=id', method: 'post', body: {name: name, mimeType: 'application/vnd.google-apps.folder', parents: [parent]}}])[0];
  return b.ok ? (memo[k] = b.j.id) : b;
}

/* ── CHẠY ── */
function pmRun_() {
  var t0 = Date.now(), P = PropertiesService.getScriptProperties(), memo = {}, T = PM.TABS.map(pmRead_);
  var wait_ = function(r){ return r.tick && !r.st; };
  if (P.getProperty('PM_TRIAL') !== PM.BOOK) {
    var test = T[0].rows.filter(function(r){ return wait_(r) && r.act === 'Chuyển và đổi tên'; }).slice(0, 5), a = pmChunk_(T[0], test, memo);
    if (a.wait || a.moved) return {more: true, wait: a.wait};
    if (a.bad) return {stop: 'Dừng: ' + a.bad + '/' + test.length + ' tệp làm thử chưa được, lý do ở cột Trạng thái.'};
    P.setProperty('PM_TRIAL', PM.BOOK); test.forEach(function(r){ r.st = 'Xong'; });
  }
  for (var i = 0; i < T.length; i++) {
    var L = T[i].rows.filter(wait_);
    for (var k = 0, n = 0; k < L.length; k += PM.N, n++) {
      if (Date.now() - t0 > PM.RUN_MS) return {more: true};
      if (n % 5 === 4) { if (pmCmd_() !== 'CHẠY') return {stop: 'Đã dừng theo lệnh.'}; }
      var c = pmChunk_(T[i], L.slice(k, k + PM.N), memo);
      if (c.wait || c.moved) return {more: true, wait: c.wait};
    }
  }
  return {more: false};
}

function pmChunk_(T, rows, memo) {
  if (!rows.length) return {bad: 0};
  /* người khác sắp xếp / chèn dòng trong lúc chạy ⇒ đọc lại từ đầu, không ghi nhầm dòng */
  var a = rows[0].row, z = rows[rows.length - 1].row, ids = T.sh.getRange(a, T.cId, z - a + 1, 1).getDisplayValues();
  if (rows.some(function(r){ return hubNorm(ids[r.row - a][0]) !== r.id; })) return {moved: true};
  var G = pmFetch_(rows.map(function(r){ return pmGetReq_(r.id); })), J = [], wait = false;
  rows.forEach(function(r, i){
    var g = G[i]; r.res = null;
    if (g.wait) { wait = true; return; }
    if (!g.ok) { r.res = pmWhy_(g); return; }
    var f = g.j, folder = f.mimeType === 'application/vnd.google-apps.folder', move = /^Chuyển/.test(r.act), ren = /đổi tên/i.test(r.act), from = (f.parents || [])[0] || '', to = from;
    if (f.trashed) { r.res = 'Xem lại: tệp đang ở thùng rác'; return; }
    if (folder !== /thư mục/i.test(r.act)) { r.res = 'Xem lại: loại tệp không khớp danh mục'; return; }
    if (ren && !r.moi) { r.res = 'Xem lại: chưa có tên mới'; return; }
    if (ren && !pmSame_(f.name, r.cu) && !pmSame_(f.name, r.moi)) { r.res = 'Xem lại: tên trên Drive đã đổi thành "' + f.name + '"'; return; }
    if (move) {
      if (!r.dich) { r.res = 'Xem lại: thiếu folder đích'; return; }
      to = r.dich;
      if (r.sub) { to = pmSub_(r.dich, r.sub, memo); if (typeof to !== 'string') { if (to.wait) wait = true; else r.res = pmWhy_(to); return; } }
    }
    var name = ren ? r.moi : f.name;
    if (name === f.name && to === from) { r.res = 'Xong'; return; }
    J.push({r: r, id: r.id, folder: folder, n0: f.name, n1: name, p0: from, p1: to, mt: folder ? '' : f.modifiedTime});
  });
  if (J.length) {
    var at = pmLog_(T.tab, J), W = pmApply_(J);
    J.forEach(function(x, i){ if (W[i] === null) { wait = true; return; } x.r.res = W[i]; });
    pmLogRes_(at, J.map(function(x, i){ return W[i] === null ? 'Đang làm' : W[i]; }));
  }
  var bad = 0, done = rows.filter(function(r){ return r.res; });
  /* bảng bị sắp xếp đúng lúc đang gọi Drive ⇒ không ghi trạng thái nhầm dòng; lượt sau thấy tệp đã đúng thì tự ghi Xong */
  SpreadsheetApp.flush(); ids = T.sh.getRange(a, T.cId, z - a + 1, 1).getDisplayValues(); var moved = false;
  done.forEach(function(r){ r.st = r.res; if (r.res !== 'Xong') bad++; if (hubNorm((ids[r.row - a] || [])[0]) !== r.id) { moved = true; return; } T.sh.getRange(r.row, T.cSt).setValue(r.res); });
  SpreadsheetApp.flush();
  return {bad: bad, wait: wait, moved: moved};
}
/* đổi tên + chuyển trong CÙNG một lệnh ⇒ không có trạng thái làm dở. null = chưa biết, để lượt sau kiểm lại */
function pmApply_(J) {
  var ok = function(j, x){ return !!j && pmSame_(j.name, x.n1) && (!x.p1 || (j.parents || []).indexOf(x.p1) >= 0); };
  var W = pmFetch_(J.map(function(x){ return pmPatchReq_(x.id, x.n1, x.p0, x.p1, x.mt); }));
  var again = J.map(function(x, i){ return i; }).filter(function(i){ return !W[i].wait && W[i].code === 400 && J[i].mt; });
  if (again.length) pmFetch_(again.map(function(i){ var x = J[i]; return pmPatchReq_(x.id, x.n1, x.p0, x.p1, ''); })).forEach(function(w, k){ W[again[k]] = w; });
  var chk = J.map(function(x, i){ return i; }).filter(function(i){ return !W[i].wait && !(W[i].ok && ok(W[i].j, J[i])); });
  var C = chk.length ? pmFetch_(chk.map(function(i){ return pmGetReq_(J[i].id); })) : [], res = W.map(function(w){ return w.wait ? null : 'Xong'; });
  chk.forEach(function(i, k){ if (C[k].wait) res[i] = null; else if (C[k].ok && ok(C[k].j, J[i])) res[i] = 'Xong'; else res[i] = W[i].ok ? 'Xem lại: Drive chưa nhận thay đổi' : pmWhy_(W[i]); });
  return res;
}
function pmLog_(tab, J) {
  var ss = pmBook_(), sh = ss.getSheetByName(PM.LOG);
  if (!sh) { sh = ss.insertSheet(PM.LOG, ss.getNumSheets()); sh.getRange(1, 1, 1, PM.HEAD.length).setValues([PM.HEAD]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#2C4A5E'); sh.setFrozenRows(1); }
  var at = sh.getLastRow() + 1, now = new Date();
  sh.getRange(at, 1, J.length, PM.HEAD.length).setNumberFormat('@').setValues(J.map(function(x){ return [Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss'), tab, x.id, x.folder ? 'Thư mục' : 'Tệp', x.n0, x.n1, x.p0, x.p1, 'Đang làm']; }));
  SpreadsheetApp.flush(); return at;
}
function pmLogRes_(at, R) { pmBook_().getSheetByName(PM.LOG).getRange(at, PM.HEAD.length, R.length, 1).setValues(R.map(function(x){ return [x]; })); }

/* ── HOÀN TÁC: đi ngược nhật ký, chỉ trả lại phần đúng là do công cụ đổi ── */
function pmUndo_() {
  var t0 = Date.now(), sh = pmBook_().getSheetByName(PM.LOG), n = sh ? sh.getLastRow() : 0; if (n < 2) return {more: false};
  var V = sh.getRange(2, 1, n - 1, PM.HEAD.length).getDisplayValues(), L = [], map = {};
  V.forEach(function(r, i){ if (r[8] === 'Xong' || r[8] === 'Đang làm') L.unshift({row: i + 2, tab: r[1], id: r[2], folder: r[3] === 'Thư mục', a0: r[4], a1: r[5], b0: r[6], b1: r[7]}); });
  PM.TABS.forEach(function(t){ var T = pmRead_(t); map[t] = {T: T, at: {}}; T.rows.forEach(function(r){ map[t].at[r.id] = r.row; }); });
  PropertiesService.getScriptProperties().deleteProperty('PM_TRIAL');
  while (L.length) {
    if (Date.now() - t0 > PM.RUN_MS) return {more: true};
    if (pmCmd_() !== 'HOÀN TÁC') return {stop: 'Đã dừng theo lệnh.'};
    var X = [], seen = {}; while (L.length && X.length < PM.N && !seen[L[0].id]) { seen[L[0].id] = 1; X.push(L.shift()); }
    var G = pmFetch_(X.map(function(x){ return pmGetReq_(x.id); })), J = [];
    if (G.some(function(g){ return g.wait; })) return {more: true, wait: true};
    X.forEach(function(x, i){
      if (!G[i].ok) { x.res = pmWhy_(G[i]); return; }
      var f = G[i].j, p = (f.parents || [])[0] || '', name = pmSame_(f.name, x.a1) ? x.a0 : f.name, to = p === x.b1 && x.b0 ? x.b0 : p;
      if (name === f.name && to === p) { x.res = 'Đã hoàn tác'; return; }
      J.push({x: x, id: x.id, n0: f.name, n1: name, p0: p, p1: to, mt: x.folder ? '' : f.modifiedTime});
    });
    var W = J.length ? pmApply_(J) : [];
    J.forEach(function(j, i){ j.x.res = W[i] === null ? '' : W[i] === 'Xong' ? 'Đã hoàn tác' : W[i]; });
    X.forEach(function(x){
      if (!x.res) return; sh.getRange(x.row, PM.HEAD.length).setValue(x.res);
      var m = map[x.tab], r = m && m.at[x.id]; if (r && x.res === 'Đã hoàn tác' && hubNorm(m.T.sh.getRange(r, m.T.cId).getDisplayValue()) === x.id) m.T.sh.getRange(r, m.T.cSt).setValue('');
    });
    SpreadsheetApp.flush();
    if (X.some(function(x){ return !x.res; })) return {more: true, wait: true};
  }
  return {more: false};
}

/* ── KIỂM TRA (chỉ đọc): tài khoản máy chủ có đổi tên / chuyển được không ── */
function pmCheck_() {
  var R = []; PM.TABS.forEach(function(t){ R = R.concat(pmRead_(t).rows.filter(function(r){ return r.tick && !r.st; })); });
  var D = {}, step = Math.max(1, Math.floor(R.length / 40)); R.forEach(function(r){ if (r.dich) D[r.dich] = 1; });
  var S = R.filter(function(r, i){ return i === 0 || i % step === 0 || /thư mục/i.test(r.act); }).slice(0, 100), dest = Object.keys(D);
  var url = function(id){ return {url: PM.API + '/' + encodeURIComponent(id) + '?supportsAllDrives=true&fields=' + encodeURIComponent('id,trashed,capabilities(canRename,canMoveItemWithinDrive,canAddChildren)')}; };
  var all = S.map(function(r){ return url(r.id); }).concat(dest.map(url)), O = []; for (var i = 0; i < all.length; i += 20) O = O.concat(pmFetch_(all.slice(i, i + 20)));
  var c = {ok: true, cho: R.length, mau: S.length, mo: 0, doiTen: 0, chuyen: 0, dich: dest.length, dichOk: 0};
  O.forEach(function(g, k){ var q = g.ok ? (g.j.capabilities || {}) : null; if (k >= S.length) { if (q && q.canAddChildren && !g.j.trashed) c.dichOk++; return; } if (!q) return; c.mo++; if (q.canRename) c.doiTen++; if (q.canMoveItemWithinDrive) c.chuyen++; });
  pmSay_('Kiểm tra quyền: mở được ' + c.mo + '/' + c.mau + ' mục mẫu, đổi tên được ' + c.doiTen + ', chuyển được ' + c.chuyen + '; folder đích dùng được ' + c.dichOk + '/' + c.dich + '.', '');
  return c;
}
