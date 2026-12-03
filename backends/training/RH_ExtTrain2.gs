/* ════════════════════════════════════════════════════════════════════════════════════════
   RH_ExtTrain2.gs — v1.0 (03/12/2026, người dùng: "thiếu 1 buổi đào tạo đại lý nha khoa, bổ sung")
   Buổi đào tạo NPP S.P.I và đại lý ngày 21/11/2026 (trainer Giang, bài kiểm tra đối tác 'nha-khoa-3'): ghi 1 dòng Training Report
   như buổi Meci 17/11 (RH_ExtTrain.gs): External · Customer Training · Completed · cột T&E · thư mục trong "Customer Training".
   Người tham dự + kết quả = tab KET_QUA của Sheet kết quả bài kiểm tra đối tác (lượt điểm cao nhất mỗi SĐT, KHÔNG ghi SĐT).
   Ping: training?action=rhExtTrain2&key=<8 ký tự cuối Script ID>&op=dry|run|status&full=1   (run chỉ ghi 1 lần, Script Property EXT1121_SID)
   ════════════════════════════════════════════════════════════════════════════════════════ */
var EXT1121 = {
  PROP: 'EXT1121_SID', BOOK: '18PuIGqsglswkcq4okVxtdKt1IjqloLXYCBMgiRd5Dd0', TAB: 'KET_QUA', B: 'nha-khoa-3', PASS: 6,
  date: '2026-11-21', team: 'dental', pic: 'Giang',
  topic: 'Đào tạo đại lý NPP S.P.I: Danh mục nha khoa MANI và hai sản phẩm mới (Carbide Bur 1559L, IPR-01EF)',
  purpose: 'Giúp NPP S.P.I và đại lý nắm tổng quan danh mục nha khoa MANI (dụng cụ, JIZAI) và vật liệu MMG (composite), ' +
           'đặc điểm và cách dùng an toàn Carbide Bur 1559L, thiết kế và chỉ định IPR-01EF; kiểm tra kiến thức bằng bài kiểm tra 10 câu.',
  product: 'Danh mục nha khoa MANI · JIZAI · Composite MMG · Carbide Bur 1559L · IPR-01EF',
  folderAud: 'NPP S.P.I và đại lý'
};

function apiRhExtTrain2(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return {ok: false, code: 'KEY'};
  var op = hubNorm(p.op) || 'status', P = PropertiesService.getScriptProperties(), E = EXT1121;
  if (op === 'status') return ext1117Status_(P.getProperty(E.PROP), op);
  var d = ext1121Data_();
  if (!d.ok) return d;
  if (op === 'dry') return d;
  if (op !== 'run') return {ok: false, error: 'op = status | dry | run'};
  if (P.getProperty(E.PROP)) return ext1117Status_(P.getProperty(E.PROP), 'run (đã ghi trước đó)');
  var r = ext1121Write_(d);
  if (!r.ok) return r;
  P.setProperty(E.PROP, r.sid);
  hubLog('INFO', 'rhExtTrain2', r.sid + ' row ' + r.row + ' (Completed)', E.topic);
  var st = ext1117Status_(r.sid, 'run'); st.write = r; return st;
}

function ext1121Data_() {
  var E = EXT1121, sh = SpreadsheetApp.openById(E.BOOK).getSheetByName(E.TAB);
  if (!sh || sh.getLastRow() < 2) return {ok: false, error: 'Không đọc được tab ' + E.TAB};
  var best = {};
  sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues().forEach(function(r){
    if (String(r[1]) !== E.B) return;
    var ph = String(r[5]).replace(/\D/g, '') || hubKeyV(r[3]), o = {at: r[0], name: hubNorm(r[3]), dealer: hubNorm(r[4]), right: +r[6] || 0, n: +r[7] || 10, score: +r[8] || 0};
    if (!best[ph] || o.score > best[ph].score) best[ph] = o;
  });
  var L = Object.keys(best).map(function(k){ return best[k]; }).sort(function(a, b){ return b.score - a.score; });
  if (!L.length) return {ok: false, error: 'Chưa có lượt làm bài ' + E.B};
  var pass = L.filter(function(x){ return x.right >= E.PASS; }).length;
  var avg = Math.round(L.reduce(function(t, x){ return t + x.right; }, 0) / L.length * 10) / 10;
  var dealers = []; L.forEach(function(x){ if (x.dealer && dealers.map(hubKeyV).indexOf(hubKeyV(x.dealer)) < 0) dealers.push(x.dealer); });
  var t0 = L.map(function(x){ return x.at instanceof Date ? x.at.getTime() : 0; }).filter(Boolean);
  var fmtN = function(v){ return String(v).replace('.', ','); };
  var res = L.length + ' người làm bài, ' + pass + '/' + L.length + ' đạt (' + Math.round(pass * 100 / L.length) + '%), trung bình ' + fmtN(avg) + '/10 câu · đạt từ ' + E.PASS + '/10 câu';
  var review = [
    '-Số lượng tham dự thực tế: ' + L.length + ' người làm bài kiểm tra (' + dealers.join(', ') + ').',
    '-Tóm tắt hoạt động: Giới thiệu danh mục nha khoa MANI, JIZAI, composite MMG và hai sản phẩm mới Carbide Bur 1559L, IPR-01EF; ' +
      'bài kiểm tra 10 câu trên điện thoại, top 5 nhận túi cói. Kết quả: ' + res + '.',
    '-Phản hồi khách hàng: (chưa cập nhật)',
    '-Doanh số: Chưa ghi nhận tại buổi đào tạo.',
    '-Hành động tiếp theo: (chưa cập nhật)'
  ].join('\n');
  return {ok: true, n: L.length, pass: pass, avg: avg, dealers: dealers, result: res, review: review,
          firstAt: t0.length ? hubFmt(new Date(Math.min.apply(null, t0)), 'yyyy-MM-dd HH:mm') : '',
          people: L.map(function(x){ return [x.name, x.dealer, x.right]; })};
}

function ext1121Write_(d) {
  var E = EXT1121, date = hubToDate(E.date);
  var aud = d.people.map(function(a){ return {code: '', name: a[0], workplace: a[1]}; });
  var audText = 'Khách hàng: ' + E.folderAud + ' · ' + aud.map(function(a){ return a.name + (a.workplace ? ' (' + a.workplace + ')' : ''); }).join(' · ');
  return hubWithLock(function(){
    var sh = hubReportSheet(), C = HUB.COL;
    var dup = hubReadSessions().filter(function(s){ return s.date === E.date && hubKeyV(s.trainer) === hubKeyV(E.pic) && s.category === TE.CAT && s.status !== 'Cancel'; })[0];
    if (dup) return {ok: true, sid: dup.sid, row: dup.row, existed: true};
    var row = hubNextEmptyRow(sh), sid = hubSidOf(date, row);
    var ref = 0;
    for (var r = row - 1; r >= HUB.DATA_START_ROW; r--) { if (hubToDate(sh.getRange(r, C.DATE).getDisplayValue())) { ref = r; break; } }
    sh.getRange(row, C.DATE).setNumberFormat(ref ? sh.getRange(ref, C.DATE).getNumberFormat() : 'dd/MM/yyyy');
    sh.getRange(row, C.DATE, 1, C.SUMMARY - C.DATE + 1).setValues([[date, TE.TYPE, TE.CAT, E.topic, E.purpose, E.pic, audText, 'Completed', '', '', d.review]]);
    sh.getRange(row, C.ASSESSMENT, 1, 2).setValues([['https://docs.google.com/spreadsheets/d/' + E.BOOK + '/edit', 'Bài kiểm tra 1559L và IPR-01EF: ' + d.result]]);
    sh.getRange(row, C.SID).setValue(sid);
    var M = hubTeCols_(sh, true), vals = [E.team, E.product, '', d.n, d.n, d.review, JSON.stringify(aud)];
    TE.COLS.forEach(function(c, i){ sh.getRange(row, M[c]).setValue(vals[i]); });
    var folder = null;
    try { folder = hubEnsureFolder(sh, row, {sid: sid, date: date, type: TE.TYPE, category: TE.CAT, audience: E.folderAud, topic: E.topic}); }
    catch (e) { hubLog('ERROR', 'rhExtTrain2 folder', sid, e.message); }
    hubCacheClear('sessions');
    return {ok: true, sid: sid, row: row, folder: folder};
  });
}
