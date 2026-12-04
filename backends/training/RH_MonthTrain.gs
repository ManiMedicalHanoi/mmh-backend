/* ════════════════════════════════════════════════════════════════════════════════════════
   RH_MonthTrain.gs — v1.0 (04/12/2026, người dùng yêu cầu)
   TỔNG HỢP ĐÀO TẠO THEO THÁNG từ Training Master ⇒ báo cáo tháng Report Hub (mục "yyyyMM_Training" của Giang)
   ────────────────────────────────────────────────────────────────────────────────────────
   Action rhMonthTrain (rhKey của Report Hub HOẶC key = 8 ký tự cuối Script ID) · m = yyyyMM
     ⇒ {ok, m, counts, items[], text}: MỌI buổi của tháng (mọi trainer), theo bố cục báo cáo tháng 11/2026:
        I.  Đào tạo nội bộ (Training Type ≠ External / Coaching): Sản phẩm · Kỹ năng · SOP · Compliance · Khác
        II. Đào tạo NPP / đối tác (Type External hoặc Category Customer Training)
        III. Coaching
        mỗi buổi: ngày · chủ đề · trainer · đối tượng · mục tiêu · kết quả (Summary / kết quả bài kiểm tra; không có ⇒ chỉ mục tiêu)
        Status Plan ⇒ "Kế hoạch"; Cancel ⇒ cuối báo cáo "Huỷ / dời".
     marketing ▸ MMH_MonthTrain.gs đọc lệnh này và ghi vào ô Nội dung của mục tháng (sheet MONTH).
   Action rhMonthPlan (key = 8 ký tự cuối Script ID, op = status|run): ghi 4 buổi KẾ HOẠCH tháng 12/2026 của Giang
     (người dùng giao 04/12/2026; chống trùng theo chủ đề; không tạo thư mục — thư mục tạo khi gửi thư mời).
   Không dùng dịch vụ Google mới.
   ════════════════════════════════════════════════════════════════════════════════════════ */
var MTR = {
  CAT: [   /* nhóm đào tạo nội bộ: [khoá, tên hiển thị, mẫu so khớp Category (không dấu)] */
    ['product', 'Đào tạo sản phẩm', /product|sanpham|knowledge|kienthuc/],
    ['skill', 'Đào tạo kỹ năng', /skill|kynang|funtional|functional/],
    ['sop', 'Đào tạo SOP / quy trình', /^sop|quytrinh|procedure/],
    ['comp', 'Đào tạo Compliance', /compl|tuanthu/],
    ['other', 'Đào tạo khác', /./]
  ],
  MAXLINE: 260
};

function mtrKey_(s) { return hubKeyV(s); }
function mtrCut_(s, n) { s = hubNorm(s).replace(/\s+/g, ' '); n = n || MTR.MAXLINE; return s.length > n ? s.substring(0, n - 1) + '…' : s; }
function mtrGroup_(s) {
  var t = mtrKey_(s.type), c = mtrKey_(s.category);
  if (t === 'coaching') return 'coach';
  if (t.indexOf('external') >= 0 || t.indexOf('benngoai') >= 0 || hubIsCustTrain(s.category)) return 'ext';
  for (var i = 0; i < MTR.CAT.length; i++) if (MTR.CAT[i][2].test(c)) return MTR.CAT[i][0];
  return 'other';
}
/** Đối tượng: bỏ tiền tố "MMH - ", "Khách hàng: "; danh sách khách T&E ⇒ số người + nơi công tác */
function mtrAud_(s, te) {
  if (te && te.audience && te.audience.length) {
    var w = {}; te.audience.forEach(function(a){ var x = hubNorm(a.workplace); if (x) w[x] = 1; });
    var ws = Object.keys(w);
    var lead = hubNorm(s.audience).replace(/^khách hàng:\s*/i, '').split(' · ')[0];
    return mtrCut_((lead ? lead + ' · ' : '') + te.audience.length + ' người' + (ws.length ? ' (' + ws.join(', ') + ')' : ''), 200);
  }
  return mtrCut_(hubNorm(s.audience).replace(/^khách hàng:\s*/i, '').replace(/MMH\s*-\s*/g, '').split(/\s*·\s*/).slice(0, 6).join(' · '), 200);
}
/** Kết quả: Summary (review nhiều dòng ⇒ từng dòng) + kết quả bài kiểm tra; trống ⇒ [] */
function mtrResult_(s, te) {
  var out = [], rv = hubNorm((te && te.review) || s.summary);
  if (rv) rv.split(/\n+/).forEach(function(l){
    l = hubNorm(l).replace(/^[-+•]\s*/, '');
    if (!l || /:\s*$/.test(l) || /:\s*\(?\s*(chưa|không)\s*(ghi nhận|có|cập nhật)[^:]*\)?\.?$/i.test(l) || /:\s*(không|no|none|n\/a|-)\s*\.?$/i.test(l)) return;
    if (out.length < 5) out.push(mtrCut_(l));
  });
  if (te && te.actual && !rv) out.unshift(te.actual + ' người tham dự');
  if (hubNorm(s.assessmentResult)) out.push('Bài kiểm tra: ' + mtrCut_(s.assessmentResult));
  else if (hubNorm(s.completion)) out.push('Bài kiểm tra: ' + mtrCut_(s.completion));
  return out;
}
function mtrState_(s, today) {
  if (s.status === 'Completed') return 'done';
  if (s.status === 'Cancel') return 'cancel';
  return s.date && s.date < today ? 'late' : 'plan';
}

function apiRhMonthTrain(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) hubRhKeyOk(p);
  var m = hubNorm(p.m).replace(/\D/g, '').slice(0, 6);
  if (!/^\d{6}$/.test(m)) { var d0 = new Date(); m = hubFmt(d0, 'yyyyMM'); }
  return mtrBuild_(m);
}
function mtrBuild_(m) {
  var today = hubFmt(new Date(), 'yyyy-MM-dd');
  var ym = m.substring(0, 4) + '-' + m.substring(4, 6);
  var all = hubReadSessions().filter(function(s){ return s.date && s.date.substring(0, 7) === ym && !/^TEST/i.test(hubNorm(s.trainer)) && !/^\[TEST\]/.test(s.topic); });
  var teBy = {};
  try { if (all.some(function(s){ return hubIsCustTrain(s.category); })) hubTeRows_(hubReportSheet()).forEach(function(x){ teBy[x.sid] = x; }); } catch (e) {}
  all.sort(function(a, b){ return (a.date + (a.timeFrom || '')).localeCompare(b.date + (b.timeFrom || '')); });
  var items = all.map(function(s){
    var te = teBy[s.sid] || null;
    return {sid: s.sid, date: s.date, dd: s.date.substring(8, 10) + '/' + s.date.substring(5, 7), group: mtrGroup_(s), state: mtrState_(s, today),
            type: s.type, category: s.category, topic: mtrCut_(s.topic, 200), trainer: s.trainer, audience: mtrAud_(s, te),
            purpose: mtrCut_(s.purpose), result: mtrResult_(s, te), status: s.status};
  });
  var live = items.filter(function(x){ return x.state !== 'cancel'; });
  var cnt = function(f){ return live.filter(f).length; };
  var counts = {total: live.length, done: cnt(function(x){ return x.state === 'done'; }), plan: cnt(function(x){ return x.state === 'plan'; }),
                late: cnt(function(x){ return x.state === 'late'; }), cancel: items.length - live.length,
                internal: cnt(function(x){ return x.group !== 'ext' && x.group !== 'coach'; }), ext: cnt(function(x){ return x.group === 'ext'; }),
                coach: cnt(function(x){ return x.group === 'coach'; })};
  MTR.CAT.forEach(function(c){ counts[c[0]] = cnt(function(x){ return x.group === c[0]; }); });
  return {ok: true, m: m, at: hubFmt(new Date(), 'dd/MM/yyyy HH:mm'), counts: counts, items: items, text: mtrText_(m, items, counts)};
}

var MTR_ST = {done: 'Đã thực hiện', plan: 'Kế hoạch', late: 'Chưa cập nhật kết quả (đã qua ngày)'};
function mtrOne_(x, i) {
  var L = [(i + 1) + '. ' + x.dd + ': ' + x.topic + (x.state !== 'done' ? ' [' + MTR_ST[x.state] + ']' : '')];
  if (x.trainer) L.push('  - Trainer: ' + x.trainer);
  if (x.audience) L.push('  - Đối tượng: ' + x.audience);
  if (x.purpose) L.push('  - Mục tiêu: ' + x.purpose);
  if (x.result.length) {
    if (x.result.length === 1) L.push('  - Kết quả: ' + x.result[0]);
    else { L.push('  - Kết quả:'); x.result.forEach(function(r){ L.push('    • ' + r); }); }
  }
  return L.join('\n');
}
function mtrNum_(n) { return (n < 10 ? '0' : '') + n; }
function mtrText_(m, items, c) {
  var mm = m.substring(4, 6) + '/' + m.substring(0, 4), out = [];
  if (!c.total && !c.cancel) return 'Tháng ' + mm + ': chưa có buổi đào tạo nào trên Training Master.';
  var head = 'Tổng: ' + mtrNum_(c.total) + ' buổi';
  var parts = [];
  if (c.done) parts.push('đã thực hiện ' + mtrNum_(c.done));
  if (c.plan) parts.push('kế hoạch ' + mtrNum_(c.plan));
  if (c.late) parts.push('chưa cập nhật kết quả ' + mtrNum_(c.late));
  if (c.cancel) parts.push('huỷ / dời ' + mtrNum_(c.cancel));
  out.push(head + (parts.length ? ' (' + parts.join(' · ') + ')' : ''));
  var live = items.filter(function(x){ return x.state !== 'cancel'; });
  /* I. nội bộ */
  var inner = MTR.CAT.filter(function(k){ return c[k[0]]; });
  if (c.internal) {
    out.push('');
    out.push('I. Đào tạo nội bộ: ' + mtrNum_(c.internal) + ' buổi (' + inner.map(function(k){ return k[1].replace(/^Đào tạo /, '') + ' ' + mtrNum_(c[k[0]]); }).join(' · ') + ')');
    inner.forEach(function(k, gi){
      var xs = live.filter(function(x){ return x.group === k[0]; });
      out.push('');
      out.push((gi + 1) + ') ' + k[1] + ': ' + mtrNum_(xs.length) + ' buổi');
      xs.forEach(function(x, i){ out.push(mtrOne_(x, i)); });
    });
  }
  var RO = ['I', 'II', 'III', 'IV'], ri = c.internal ? 1 : 0;
  if (c.ext) {
    out.push('');
    out.push(RO[ri++] + '. Đào tạo NPP / đại lý / đối tác: ' + mtrNum_(c.ext) + ' buổi');
    live.filter(function(x){ return x.group === 'ext'; }).forEach(function(x, i){ out.push(mtrOne_(x, i)); });
  }
  if (c.coach) {
    out.push('');
    out.push(RO[ri++] + '. Coaching: ' + mtrNum_(c.coach) + ' buổi');
    live.filter(function(x){ return x.group === 'coach'; }).forEach(function(x, i){ out.push(mtrOne_(x, i)); });
  }
  var cx = items.filter(function(x){ return x.state === 'cancel'; });
  if (cx.length) {
    out.push('');
    out.push('Huỷ / dời: ' + mtrNum_(cx.length) + ' buổi');
    cx.forEach(function(x){ out.push('- ' + x.dd + ': ' + x.topic + (x.trainer ? ' (Trainer: ' + x.trainer + ')' : '')); });
  }
  return out.join('\n');
}

/* ════════════ KẾ HOẠCH ĐÀO TẠO THÁNG 12/2026 CỦA GIANG (người dùng giao 04/12/2026) ════════════ */
var MTP = {
  PROP: 'MTP_202612',
  rows: [
    {date: '2026-12-10', kind: 'int', cat: 'skill', team: '', aud: 'MMH - Sales team',
     topic: 'Kỹ năng quản lý địa bàn trọng điểm (key account)',
     purpose: 'Sales hiểu vì sao quản lý địa bàn trọng điểm quan trọng, nắm các yếu tố chính cần quan tâm khi quản lý thông tin một địa bàn và quy trình làm việc với khách hàng trọng điểm.'},
    {date: '2026-12-15', kind: 'ext', team: 'dental', aud: 'Khách hàng: NPP Nam Dũng và các đại lý',
     topic: 'Đào tạo NPP Nam Dũng và đại lý: line up sản phẩm nha khoa',
     product: 'Composite MMG · Mũi khoan kim cương DIA-BURS',
     purpose: 'Giới thiệu line up sản phẩm nha khoa, đặc tính công nghệ và lợi ích chính của các dòng sản phẩm chủ lực, gồm composite và mũi khoan kim cương DIA-BURS.'},
    {date: '2026-12-17', kind: 'int', cat: 'product', team: '', aud: 'MMH - Sales Surgical',
     topic: 'Phẫu thuật dịch kính võng mạc và nhóm sản phẩm MANI đáp ứng',
     purpose: 'Sales Ngoại khoa (Surgical) nắm kiến thức về phẫu thuật dịch kính võng mạc và các nhóm sản phẩm MANI có thể đáp ứng trong nhóm phẫu thuật này.'},
    {date: '2026-12-21', kind: 'ext', team: 'surgical', aud: 'Khách hàng: NPP Hùng Vĩ (đội sales)',
     topic: 'Đào tạo NPP Hùng Vĩ: Kìm vi phẫu MANI, định vị cạnh tranh và phân tích cơ hội',
     product: 'Kìm vi phẫu MANI (Micro Forceps)',
     purpose: 'Đội sales Hùng Vĩ nắm định vị cạnh tranh của Kìm vi phẫu MANI và phân tích cơ hội tại các bệnh viện để lên kế hoạch tiếp cận.'}
  ]
};
/** Nhãn Training Type / Category đang dùng trong sheet (giữ đúng cách viết sẵn có, vd. "Funtional skills") */
function mtpLabel_(all, field, re, dflt) {
  var c = {};
  all.forEach(function(s){ var v = hubNorm(s[field]); if (v && re.test(hubKeyV(v))) c[v] = (c[v] || 0) + 1; });
  var best = '', n = 0; for (var k in c) if (c[k] > n) { best = k; n = c[k]; }
  return best || dflt;
}
function apiRhMonthPlan(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return {ok: false, code: 'KEY'};
  var op = hubNorm(p.op) || 'status', P = PropertiesService.getScriptProperties(), out = {ok: true, op: op, rows: []};
  if (op === 'run') {
    var r = hubWithLock(function(){
      hubCacheClear('sessions');
      var sh = hubReportSheet(), C = HUB.COL, all = hubReadSessions(), done = [];
      var tInt = mtpLabel_(all, 'type', /^internal|noibo/, 'Internal');
      var cat = {skill: mtpLabel_(all, 'category', /skill/, 'Funtional skills'), product: mtpLabel_(all, 'category', /^product/, 'Product')};
      var fmtRef = '';
      for (var i = all.length - 1; i >= 0 && !fmtRef; i--) { try { fmtRef = sh.getRange(all[i].row, C.DATE).getNumberFormat(); } catch (e) {} }
      MTP.rows.forEach(function(x){
        var dup = all.filter(function(s){ return hubNorm(s.topic) === x.topic && s.status !== 'Cancel'; })[0];
        if (dup) { done.push({sid: dup.sid, row: dup.row, existed: true, topic: x.topic}); return; }
        var row = hubNextEmptyRow(sh), date = hubToDate(x.date), sid = hubSidOf(date, row);
        var type = x.kind === 'ext' ? TE.TYPE : tInt, category = x.kind === 'ext' ? TE.CAT : cat[x.cat];
        var cell = sh.getRange(row, C.DATE);
        if (fmtRef) cell.setNumberFormat(fmtRef);
        sh.getRange(row, C.DATE, 1, C.STATUS - C.DATE + 1).setValues([[date, type, category, x.topic, x.purpose, 'Giang', x.aud, 'Plan']]);
        sh.getRange(row, C.SID).setValue(sid);
        if (x.kind === 'ext') {
          try { var M = hubTeCols_(sh, true); sh.getRange(row, M['T&E Team']).setValue(x.team); if (x.product) sh.getRange(row, M['T&E Product']).setValue(x.product); }
          catch (e) { hubLog('WARN', 'rhMonthPlan te', sid, e.message); }
        }
        all.push({topic: x.topic, status: 'Plan', row: row, sid: sid});
        done.push({sid: sid, row: row, topic: x.topic, date: x.date, type: type, category: category});
      });
      hubCacheClear('sessions');
      return {ok: true, rows: done, tInt: tInt, cat: cat, fmt: fmtRef};
    });
    if (!r.ok) return r;
    P.setProperty(MTP.PROP, JSON.stringify(r.rows.map(function(x){ return x.sid; })));
    hubLog('INFO', 'rhMonthPlan', r.rows.map(function(x){ return x.sid + (x.existed ? '(có sẵn)' : ''); }).join(', '), '202612 Giang');
    out.write = r;
  } else if (op === 'purpose') {             // ghi lại cột Mục tiêu (I) theo MTP.rows
    out.purpose = hubWithLock(function(){
      var sh = hubReportSheet(), n = 0;
      hubCacheClear('sessions');
      hubReadSessions().forEach(function(s){
        var x = MTP.rows.filter(function(r){ return r.topic === hubNorm(s.topic); })[0];
        if (x && hubNorm(s.purpose) !== x.purpose) { sh.getRange(s.row, HUB.COL.PURPOSE).setValue(x.purpose); n++; }
      });
      hubCacheClear('sessions');
      return n;
    });
  } else if (op === 'fix') {
    out.fix = mtpFixDates_(JSON.parse(P.getProperty(MTP.PROP) || '[]'));
  } else if (op !== 'status') return {ok: false, error: 'op = status | run | fix'};
  hubCacheClear('sessions');
  var mine = hubReadSessions().filter(function(s){ return MTP.rows.some(function(x){ return x.topic === hubNorm(s.topic); }); });
  out.rows = mine.map(function(s){ return {sid: s.sid, row: s.row, date: s.date, type: s.type, category: s.category, topic: s.topic, trainer: s.trainer, audience: s.audience, status: s.status}; });
  out.saved = P.getProperty(MTP.PROP) || '';
  return out;
}

/** Ô ngày (E) của dòng mới bị trống sau khi ghi ⇒ ghi lại: định dạng d/m/yyyy + giá trị ngày; vẫn không đọc được ⇒ ghi chữ dd/MM/yyyy (như dòng 117) */
function mtpFixDates_(sids) {
  return hubWithLock(function(){
    var sh = hubReportSheet(), C = HUB.COL, last = sh.getLastRow(), out = [];
    var ids = sh.getRange(HUB.DATA_START_ROW, C.SID, last - HUB.DATA_START_ROW + 1, 1).getValues();
    MTP.rows.forEach(function(x){
      var row = 0;
      for (var i = 0; i < ids.length; i++) { var v = hubNorm(ids[i][0]); if (sids.indexOf(v) >= 0 && v.indexOf('S' + x.date.replace(/-/g, '')) === 0) { row = HUB.DATA_START_ROW + i; break; } }
      if (!row) { out.push({date: x.date, error: 'không thấy dòng'}); return; }
      var cell = sh.getRange(row, C.DATE), before = {v: String(cell.getValue()), d: cell.getDisplayValue(), nf: cell.getNumberFormat()};
      var d = hubToDate(x.date);
      if (!hubToDate(cell.getDisplayValue())) { cell.setNumberFormat('d/m/yyyy'); cell.setValue(d); SpreadsheetApp.flush(); }
      if (!hubToDate(cell.getDisplayValue())) { cell.setValue(hubFmt(d, 'dd/MM/yyyy')); SpreadsheetApp.flush(); }
      out.push({row: row, date: x.date, before: before, after: {v: String(cell.getValue()), d: cell.getDisplayValue(), nf: cell.getNumberFormat()}});
    });
    hubCacheClear('sessions');
    return out;
  });
}
