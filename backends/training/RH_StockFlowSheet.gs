/**
 * MMH StockFlow — ghi đơn từ app sang 2 file Sheet thật + đọc lại trạng thái (v1.5, 08/12/2026, người dùng yêu cầu)
 *
 *  • File của Đàm Hà "Order Processing Tracking" (backend order-ha, SFS.HA_ID):
 *      - 1.Detail PO           : mỗi mã hàng × thùng 1 dòng — E Order Number · F giờ nhận đơn từ Sales support (= lúc Đàm Việt xin ngày giao)
 *                                · G ngày giờ dự kiến xong (= ngày giao Đàm Hà xác nhận, 17:00) · I mã hàng · J SL · K thùng
 *                                · V giờ phản hồi Sales support (= lúc Đàm Hà xác nhận) · W giờ xong kiểm đóng thùng.
 *      - 3. Detail Action by PIC: mỗi thùng × nhóm hàng × công đoạn 1 dòng — B · C · D · E · F · G (giống tab ref detail action) · I ngày làm
 *                                · J PIC · P giờ làm thực tế · R tỉ lệ xong (1 = 100%).
 *    Chỉ ghi khi đơn ĐÃ có ngày giao do Đàm Hà xác nhận (trước đó đơn chưa tới kho).
 *  • File của Đàm Việt "Distributor Actual and forecast order" (backend order-viet, SFS.VIET_ID) ▸ ORDER TRACKING LIST: 1 dòng / đơn —
 *      C FY · D Quý · E Tháng · F Segment · G Country · H Distributor · I Order Number · Q link app · R giờ nhận PO · S giờ gửi xác nhận + PI
 *      · T On time / Late (≤ 3 giờ làm việc) · Y Payment status · Z Payment date · AA Amount confirmation.
 *
 *  Luật ghi (không làm hỏng file của người khác):
 *   - Chỉ ghi đơn có cờ `o.sheet = 1` (tạo bằng email công ty, có tích "Ghi vào file Sheet thật") — dữ liệu mẫu / mã thử không bao giờ ghi.
 *   - Chỉ ghi cột nhập tay; ô đang có CÔNG THỨC không bao giờ bị ghi. Dòng mới chép định dạng, ô chọn và công thức từng dòng của dòng trên.
 *   - Ô đã có chữ khác với lần app ghi trước (người dùng sửa tay trên Sheet) ⇒ KHÔNG ghi đè, ghi vào danh sách "ô sửa tay" (`kept`).
 *   - Không xoá dòng. Mã hàng bị bỏ khỏi đơn ⇒ xoá nội dung các ô app đã ghi của dòng đó.
 *   - Cột tìm theo TÊN tiêu đề (chèn cột không làm ghi sai chỗ); không thấy tiêu đề ⇒ không ghi sheet đó, báo lỗi.
 *  Trạng thái từng đơn: tab ẩn SHEET SYNC trong Sheet dữ liệu thử (chữ ký nội dung + giá trị đã ghi từng ô).
 *  Chạy: sau mỗi lệnh lưu có liên quan (trigger 1 lần ~20 giây, `sfsSoon_`) + hwWarm 5 phút (`sfsTick_`). Tắt: Script Property SF_SHEET_ON = 0.
 *  Action `sfSheet` op = view (oid) · status · run (oid tuỳ chọn) · dry (oid) — xem `apiSfSheet`.
 */
var SFS = {
  HA_ID: '17sdhTuhvmdw4IJGqElNqp2iIi5gt03JQj2GEqk4CpM4', VIET_ID: '1HQhMGADEintu1xbU5gyXzEaFMsGPwDrdy0wBR-t2E4s',
  TAB: 'SHEET SYNC', TH: ['Đơn', 'Mã đơn', 'Chữ ký', 'Đã ghi (JSON)', 'Lúc', 'Kết quả'],
  STAGE: ['1 Prepare time', '2 Stamp time', '3 Check-Pack Time'],
  FIN_HM: '17:00',
  NPP: { 'Nam Dũng': 'NAM DUNG', 'S.P.I': 'SPI', 'Hùng Vĩ': 'HUNG VI', 'Việt Thái': 'VIET THAI', 'Meci': 'MECI', 'iCare': 'ICARE', 'An Tâm': 'AN TAM', 'MANI Thailand': 'AFTA-INNOTECH' },
  /* sheet ▸ dòng tiêu đề ▸ dòng dữ liệu đầu ▸ cột khoá ▸ cột: [cột mặc định (1 = A), cụm chữ trong tiêu đề, khớp nguyên ô?] */
  PO: { name: '1.Detail PO', hdr: 3, first: 5, key: 'order', cols: {
    order: [5, 'order number'], rcv: [6, 'received order'], fin: [7, 'estimated finish'], code: [9, 'product code'], qty: [10, 'qty', 1],
    ct: [11, 'carton'], resp: [22, 'actual response time'], done: [23, 'actual finish'] } },
  ACT: { name: '3. Detail Action by PIC', hdr: 4, first: 5, key: 'order', cols: {
    est: [2, 'estimated finish'], order: [3, 'order number'], ct: [4, 'carton'], type: [5, 'product type'], stage: [6, 'process stage'],
    plan: [7, 'time plan', 1], date: [9, 'working date'], pic: [10, 'pic', 1], act: [16, 'time actual'], st: [18, 'status', 1] } },
  OTL: { name: 'ORDER TRACKING LIST', hdr: 4, first: 6, key: 'order', cols: {
    fy: [3, 'fy', 1], q: [4, 'quater'], m: [5, 'month', 1], seg: [6, 'segment'], cty: [7, 'country', 1], npp: [8, 'distributor', 1],
    order: [9, 'order number'], link: [17, 'order detail link'], rcv: [18, 'received order from distributor'], resp: [19, 'response distributor'],
    rst: [20, 'status of response distributor'], pay: [25, 'payment status'], payd: [26, 'payment date'], amt: [27, 'amount confirmation'] } }
};
function sfsOn_() { return PropertiesService.getScriptProperties().getProperty('SF_SHEET_ON') !== '0'; }
function sfsIds_() {
  var P = PropertiesService.getScriptProperties();
  return { ha: P.getProperty('SF_HA_ID') || SFS.HA_ID, viet: P.getProperty('SF_VIET_ID') || SFS.VIET_ID };
}
function sfsNorm_(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
}
/** Tìm cột theo tên tiêu đề: cột mặc định đúng chữ ⇒ dùng; không thì dò cả dòng tiêu đề. Thiếu cột ⇒ null. */
function sfsCols_(hdrRow, spec) {
  var H = hdrRow.map(sfsNorm_), out = {}, miss = [];
  Object.keys(spec.cols).forEach(function (k) {
    var c = spec.cols[k], def = c[0] - 1, key = c[1], exact = !!c[2];
    var hit = function (h) { return exact ? h === key : h.indexOf(key) >= 0; };
    if (def < H.length && hit(H[def])) { out[k] = def; return; }
    for (var i = 0; i < H.length; i++) if (hit(H[i])) { out[k] = i; return; }
    miss.push(k);
  });
  return miss.length ? { miss: miss } : { idx: out };
}
/** Giá trị ⇒ chuỗi so sánh (ngày theo mili giây, số làm tròn 4 chữ số) */
function sfsKey_(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return 'd' + Math.round(v.getTime() / 60000);
  if (typeof v === 'number') return 'n' + Math.round(v * 10000) / 10000;
  if (typeof v === 'boolean') return 'b' + v;
  var s = String(v).trim(); if (!s) return '';
  if (/^-?\d+(\.\d+)?$/.test(s)) return 'n' + Math.round(+s * 10000) / 10000;   // mã hàng / thùng ghi dạng chữ hay số đều như nhau
  return 's' + s;
}
function sfsVal_(w) { return w && w.d != null ? new Date(w.d) : w; }   // giá trị lưu trong JSON ⇒ giá trị ghi vào ô
function sfsDay_(day, hm) { return Date.parse(day + 'T' + (hm || '00:00') + ':00+07:00'); }
function sfsVn_(ms) { return new Date(ms + 7 * 3600e3).toISOString(); }
function sfsNum_(s) { var x = String(s == null ? '' : s).trim(); return /^\d+$/.test(x) ? +x : x; }

/* ---------- dữ liệu mong muốn của 1 đơn (thuần JS, chạy được Node) ---------- */
function sfsWant_(o, tasks) {
  var S = o.steps || {}, W = { otl: {}, po: [], act: [] };
  var rcv = +o.rcv || +o.created || 0;
  if (rcv) {
    var v = new Date(rcv + 7 * 3600e3), y = v.getUTCFullYear(), m = v.getUTCMonth() + 1;
    var fy = m >= 9 ? y - 1958 : y - 1959, q = m >= 9 && m <= 11 ? 1 : (m === 12 || m <= 2) ? 2 : m <= 5 ? 3 : 4;
    W.otl.fy = 'FY' + fy; W.otl.q = 'Q' + q; W.otl.m = y * 100 + m; W.otl.rcv = { d: rcv };
  }
  W.otl.seg = sfsSeg_(o); W.otl.cty = o.export ? (/thai/i.test(o.npp || '') ? 'Thailand' : '') : 'Viet Nam';
  W.otl.npp = SFS.NPP[o.npp] != null ? SFS.NPP[o.npp] : sfsNorm_(o.npp).toUpperCase();
  W.otl.order = String(o.code || ''); W.otl.link = (SF && SF.APP ? SF.APP : '') + '#o=' + encodeURIComponent(o.id);
  if (S.pi && S.pi.done && S.pi.at) { W.otl.resp = { d: +S.pi.at }; if (S.pi.mins != null) W.otl.rst = +S.pi.mins <= 180 ? 'On time' : 'Late'; }
  var pays = (S.tt && S.tt.pays) || [], sum = 0, last = 0;
  pays.forEach(function (p) { sum += +p.amt || 0; last = Math.max(last, +p.at || 0); });
  if (S.tt && S.tt.done) W.otl.pay = 'Done'; else if (S.chot && S.chot.done) W.otl.pay = 'Not yet';
  if (last) W.otl.payd = { d: last };
  if (sum > 0) W.otl.amt = sum;
  /* kho: chỉ khi Đàm Hà đã xác nhận ngày giao */
  var ng = S.ngay || {};
  if (!(ng.done && ng.date)) return W;
  var fin = { d: sfsDay_(ng.date, SFS.FIN_HM) }, req = ng.req ? { d: +ng.req } : null, resp = ng.at ? { d: +ng.at } : null;
  var mine = (tasks || []).filter(function (t) { return t.oid === o.id && t.st !== 'cancel'; });
  var U = (o.units && o.units.length) ? o.units : [];
  var doneCk = sfsStageDoneAt_(U, mine, 2);
  var lines = {};
  (o.lines || []).forEach(function (l) { if (!l.code) return; var k = String(l.code) + '|' + String(l.ct || '1'); lines[k] = lines[k] || { code: String(l.code), ct: String(l.ct || '1'), qty: 0 }; lines[k].qty += +l.qty || 0; });
  Object.keys(lines).forEach(function (k) {
    var L = lines[k], r = { k: k, order: W.otl.order, code: L.code, qty: L.qty, ct: sfsNum_(L.ct), fin: fin };
    if (req) r.rcv = req; if (resp) r.resp = resp; if (doneCk) r.done = { d: doneCk };
    W.po.push(r);
  });
  U.forEach(function (u) {
    [0, 1, 2].forEach(function (s) {
      var plan = +(u.m || [])[s] || 0; if (plan <= 0) return;
      var r = { k: String(u.ct) + '|' + u.g + '|' + SFS.STAGE[s], order: W.otl.order, ct: sfsNum_(u.ct), type: String(u.g || ''), stage: SFS.STAGE[s], est: fin, plan: Math.round(plan / 60 * 1000) / 1000 };
      var f = 0, act = 0, who = [], day = '';
      mine.forEach(function (t) {
        if (+t.stage !== s) return;
        (t.units || []).forEach(function (x) {
          if (x[0] !== u.k) return;
          var part = +x[1] || 0;
          [t.who, t.pair].forEach(function (n) { if (n && who.indexOf(n) < 0) who.push(n); });
          if (!day && t.date) day = t.date;
          if (t.st === 'done') { f += part; var tp = +t.plan || 0, share = tp > 0 ? Math.min(1, part * plan / tp) : 1; act += (+t.used || +t.plan || 0) * share; }
        });
      });
      if (who.length) r.pic = who.join(',');
      if (day) r.date = { d: sfsDay_(day, '00:00') };
      if (f > 0) { r.st = Math.min(1, Math.round(f * 1000) / 1000); r.act = Math.round(act / 60 * 100) / 100; }
      W.act.push(r);
    });
  });
  return W;
}
function sfsStageDoneAt_(U, tasks, s) {
  var need = U.filter(function (u) { return +(u.m || [])[s] > 0; }); if (!need.length) return 0;
  var got = {}, at = 0;
  tasks.forEach(function (t) { if (+t.stage !== s || t.st !== 'done') return; (t.units || []).forEach(function (x) { got[x[0]] = (got[x[0]] || 0) + (+x[1] || 0); }); at = Math.max(at, +t.doneAt || 0); });
  return need.every(function (u) { return (got[u.k] || 0) >= 0.999; }) ? at : 0;
}
/** Segment theo nhóm hàng nhiều nhất (Surgical · Eyeless · MMG · Dental) */
function sfsSeg_(o) {
  var n = { Surgical: 0, Eyeless: 0, MMG: 0, Dental: 0 };
  (o.lines || []).forEach(function (l) {
    var g = sfsNorm_(l.g), q = +l.qty || 1;
    var k = /eyeless|kim khau/.test(g) ? 'Eyeless' : /dao|chi khau|ghim|manipler|kim vi phau|kep|moc|trocar|nhan khoa/.test(g) ? 'Surgical' : /composite|bond|tay trang|bleach|mmg/.test(g) ? 'MMG' : 'Dental';
    n[k] += q;
  });
  var best = 'Dental', bn = -1; Object.keys(n).forEach(function (k) { if (n[k] > bn) { bn = n[k]; best = k; } });
  return best;
}

/* ---------- đọc / ghi 1 sheet (dùng chung 3 sheet) ---------- */
function sfsOpen_(ss, spec) {
  var sh = ss.getSheetByName(spec.name); if (!sh) return { err: 'Không thấy sheet "' + spec.name + '"' };
  var lastC = sh.getLastColumn(), hdr = sh.getRange(spec.hdr, 1, 1, lastC).getValues()[0], c = sfsCols_(hdr, spec);
  if (c.miss) return { err: 'Sheet "' + spec.name + '" thiếu cột: ' + c.miss.join(', ') };
  var idx = c.idx, keyC = idx[spec.key] + 1, last = sh.getLastRow(), n = Math.max(0, last - spec.first + 1);
  var V = n ? sh.getRange(spec.first, 1, n, lastC).getValues() : [], F = n ? sh.getRange(spec.first, 1, n, lastC).getFormulas() : [];
  var lastData = spec.first - 1;
  for (var i = V.length - 1; i >= 0; i--) if (String(V[i][keyC - 1]).trim() !== '') { lastData = spec.first + i; break; }
  return { sh: sh, spec: spec, idx: idx, lastC: lastC, V: V, F: F, lastData: lastData, added: 0 };
}
function sfsRowsOf_(T, order) {
  var out = [], k = T.idx[T.spec.key];
  T.V.forEach(function (r, i) { if (String(r[k]).trim() === order) out.push(T.spec.first + i); });
  return out;
}
function sfsCell_(T, row, col) { var i = row - T.spec.first; return i >= 0 && i < T.V.length ? T.V[i][col] : ''; }
function sfsFml_(T, row, col) { var i = row - T.spec.first; return i >= 0 && i < T.F.length ? T.F[i][col] : ''; }
/** Thêm 1 dòng cuối vùng dữ liệu: chép định dạng, ô chọn, công thức từng dòng (trừ cột app ghi) của dòng dữ liệu cuối */
function sfsAppend_(T, own) {
  var sh = T.sh, row = T.lastData + 1, tpl = T.lastData;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 5);
  if (tpl >= T.spec.first) {
    var src = sh.getRange(tpl, 1, 1, T.lastC), dst = sh.getRange(row, 1, 1, T.lastC);
    src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
    var R1 = src.getFormulasR1C1()[0];
    R1.forEach(function (f, j) {
      if (!f || own.indexOf(j) >= 0) return;
      if (tpl === T.spec.first && /arrayformula/i.test(f)) return;   // dòng dữ liệu đầu giữ công thức mảng trải xuống ⇒ không chép
      sh.getRange(row, j + 1).setFormulaR1C1(f);
    });
  }
  T.lastData = row; T.added++;
  var blank = []; for (var c = 0; c < T.lastC; c++) blank.push('');
  T.V.push(blank); T.F.push(blank.slice());
  return row;
}
/**
 * Ghi 1 ô theo luật: ô có công thức ⇒ bỏ; ô trống hoặc đúng giá trị app ghi lần trước ⇒ ghi; khác ⇒ người dùng sửa tay, giữ nguyên.
 * prev / next: { logicalKey: giá trị đã ghi } (JSON). Trả 'w' (ghi) · 's' (giống, bỏ qua) · 'k' (giữ chữ sửa tay) · 'f' (công thức).
 */
function sfsPut_(T, row, field, val, prev, next, lk, res) {
  var col = T.idx[field]; if (col == null) return;
  if (sfsFml_(T, row, col)) { res.f++; return; }
  var cur = sfsCell_(T, row, col), want = sfsVal_(val), ck = sfsKey_(cur), wk = sfsKey_(want), pk = prev[lk] !== undefined ? sfsKey_(sfsVal_(prev[lk])) : null;
  if (ck === wk) { if (wk) next[lk] = val; res.s++; return; }
  if (ck === '' || (pk !== null && ck === pk)) {
    T.sh.getRange(row, col + 1).setValue(want === '' ? '' : want);
    var i = row - T.spec.first; if (i >= 0 && i < T.V.length) T.V[i][col] = want;
    if (wk) next[lk] = val; res.w++; return;
  }
  res.k++; res.kept.push(T.spec.name + ' ▸ ' + T.sh.getRange(row, col + 1).getA1Notation());
  if (prev[lk] !== undefined) next[lk] = prev[lk];
}
function sfsOwn_(T, fields) { return fields.map(function (f) { return T.idx[f]; }).filter(function (x) { return x != null; }); }

/* ---------- đồng bộ 1 đơn vào các sheet đã mở ---------- */
function sfsSyncOrder_(o, tasks, X, prev, res) {
  var W = sfsWant_(o, tasks), next = {};
  /* Đàm Việt ▸ ORDER TRACKING LIST */
  if (X.otl && !X.otl.err && W.otl.order) {
    var T = X.otl, rows = sfsRowsOf_(T, W.otl.order), f = ['fy', 'q', 'm', 'seg', 'cty', 'npp', 'order', 'link', 'rcv', 'resp', 'rst', 'pay', 'payd', 'amt'];
    var row = rows[0] || sfsAppend_(T, sfsOwn_(T, f));
    f.forEach(function (k) { if (W.otl[k] !== undefined) sfsPut_(T, row, k, W.otl[k], prev, next, 'otl|' + k, res); });
    res.otlRow = row;
  }
  /* Đàm Hà ▸ 1.Detail PO (mã × thùng) */
  if (X.po && !X.po.err && W.po.length) {
    var T2 = X.po, have = {}, f2 = ['order', 'rcv', 'fin', 'code', 'qty', 'ct', 'resp', 'done'];
    sfsRowsOf_(T2, W.otl.order).forEach(function (r) { var k = String(sfsCell_(T2, r, T2.idx.code)).trim() + '|' + String(sfsCell_(T2, r, T2.idx.ct)).trim(); if (!have[k]) have[k] = r; });
    var keep = {};
    W.po.forEach(function (L) {
      var row = have[L.k] || sfsAppend_(T2, sfsOwn_(T2, f2)); keep[row] = 1;
      f2.forEach(function (k) { if (L[k] !== undefined) sfsPut_(T2, row, k, L[k], prev, next, 'po|' + L.k + '|' + k, res); });
    });
    Object.keys(prev).forEach(function (lk) {   // mã bị bỏ khỏi đơn ⇒ xoá ô app đã ghi
      var m = /^po\|(.+\|.+)\|(\w+)$/.exec(lk); if (!m || W.po.some(function (L) { return L.k === m[1]; })) return;
      var r = have[m[1]]; if (r && !keep[r]) sfsPut_(T2, r, m[2], '', prev, next, lk, res);
    });
    res.poRows = W.po.length;
  }
  /* Đàm Hà ▸ 3. Detail Action by PIC (thùng × nhóm × công đoạn) */
  if (X.act && !X.act.err && W.act.length) {
    var T3 = X.act, h3 = {}, f3 = ['est', 'order', 'ct', 'type', 'stage', 'plan', 'date', 'pic', 'act', 'st'];
    sfsRowsOf_(T3, W.otl.order).forEach(function (r) {
      var k = String(sfsCell_(T3, r, T3.idx.ct)).trim() + '|' + String(sfsCell_(T3, r, T3.idx.type)).trim() + '|' + String(sfsCell_(T3, r, T3.idx.stage)).trim(); if (!h3[k]) h3[k] = r;
    });
    W.act.forEach(function (A) {
      var row = h3[A.k], isNew = !row; if (isNew) row = sfsAppend_(T3, sfsOwn_(T3, f3));
      f3.forEach(function (k) {
        if (A[k] === undefined) return;
        if (k === 'plan' && !isNew && prev['act|' + A.k + '|plan'] === undefined) return;   // dòng do Đàm Hà / tab ref tạo ⇒ giữ định mức của họ
        sfsPut_(T3, row, k, A[k], prev, next, 'act|' + A.k + '|' + k, res);
      });
    });
    res.actRows = W.act.length;
  }
  return next;
}
function sfsSig_(o, tasks) {
  var W = sfsWant_(o, tasks);
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(W), Utilities.Charset.UTF_8)).slice(0, 22);
}
function sfsTab_() {
  var ss = sfBook_(), sh = ss.getSheetByName(SFS.TAB);
  if (!sh) { sh = ss.insertSheet(SFS.TAB); sh.getRange(1, 1, 1, SFS.TH.length).setValues([SFS.TH]); try { sh.hideSheet(); } catch (e) {} }
  return sh;
}
function sfsState_() {
  var sh = sfsTab_(), last = sh.getLastRow(), m = {};
  if (last >= 2) sh.getRange(2, 1, last - 1, SFS.TH.length).getValues().forEach(function (r, i) {
    if (r[0]) m[String(r[0])] = { row: i + 2, sig: String(r[2]), done: sfJ_(String(r[3]), {}) || {}, at: r[4], res: sfJ_(String(r[5]), {}) || {} };
  });
  return { sh: sh, m: m };
}

/** Đồng bộ mọi đơn có cờ sheet (hoặc 1 đơn). opt: {oid, force, dry} */
function sfsRun_(opt) {
  opt = opt || {};
  if (!sfsOn_() && !opt.force) return { ok: true, off: 1 };
  var sc = CacheService.getScriptCache();
  if (!opt.dry) { if (sc.get('sfs:run')) return { ok: true, busy: 1 }; sc.put('sfs:run', '1', 300); }
  try {
    var orders = sfRows_('ORDERS').rows.map(function (x) { return x.o; }).filter(function (o) { return +o.sheet === 1 && !o.hist && (!opt.oid || o.id === opt.oid); });
    if (!orders.length) return { ok: true, n: 0 };
    var tasks = sfRows_('TASKS').rows.map(function (x) { return x.o; });
    var St = sfsState_(), todo = orders.filter(function (o) { var s = St.m[o.id]; return opt.force || opt.dry || !s || s.sig !== sfsSig_(o, tasks); });
    if (!todo.length) return { ok: true, n: orders.length, changed: 0 };
    var ids = sfsIds_(), X = {}, errs = [];
    try { var ha = SpreadsheetApp.openById(ids.ha); X.po = sfsOpen_(ha, SFS.PO); X.act = sfsOpen_(ha, SFS.ACT); } catch (e) { errs.push('File Đàm Hà: ' + String(e.message || e).slice(0, 120)); }
    try { var vi = SpreadsheetApp.openById(ids.viet); X.otl = sfsOpen_(vi, SFS.OTL); } catch (e) { errs.push('File Đàm Việt: ' + String(e.message || e).slice(0, 120)); }
    ['po', 'act', 'otl'].forEach(function (k) { if (X[k] && X[k].err) errs.push(X[k].err); });
    if (opt.dry) {
      return { ok: true, dry: 1, errs: errs, orders: todo.map(function (o) { return { id: o.id, code: o.code, want: sfsWant_(o, tasks) }; }) };
    }
    var out = [];
    todo.forEach(function (o) {
      var s = St.m[o.id], res = { w: 0, s: 0, k: 0, f: 0, kept: [], errs: errs.slice(0, 4) };
      try { var done = sfsSyncOrder_(o, tasks, X, s ? s.done : {}, res); }
      catch (e) { res.errs.push(String(e.message || e).slice(0, 160)); done = s ? s.done : {}; }
      SpreadsheetApp.flush();
      res.kept = res.kept.slice(0, 30);
      var rowV = [o.id, o.code, errs.length || res.errs.length ? 'x' : sfsSig_(o, tasks), JSON.stringify(done), new Date(), JSON.stringify(res)];
      if (s) St.sh.getRange(s.row, 1, 1, rowV.length).setValues([rowV]); else St.sh.appendRow(rowV);
      out.push({ id: o.id, code: o.code, w: res.w, k: res.k, errs: res.errs });
    });
    PropertiesService.getScriptProperties().setProperty('SF_SHEET_LAST', JSON.stringify({ at: new Date().toISOString(), n: out.length, errs: errs }));
    return { ok: true, n: orders.length, changed: out.length, out: out, errs: errs };
  } finally { if (!opt.dry) try { sc.remove('sfs:run'); } catch (e) {} }
}
/** Sau lệnh lưu: có đơn / việc liên quan ⇒ hẹn chạy 1 lần sau ~20 giây (trigger), không làm chậm lệnh lưu */
function sfsSoon_(items) {
  if (!sfsOn_()) return;
  var hit = (items || []).some(function (it) { return it && !it.del && it.obj && (it.k === 't' || (it.k === 'o' && +it.obj.sheet === 1)); });
  if (!hit) return;
  var sc = CacheService.getScriptCache(); if (sc.get('sfs:trig')) return; sc.put('sfs:trig', '1', 90);
  try { ScriptApp.newTrigger('sfsRunTrig').timeBased().after(20 * 1000).create(); } catch (e) {}
}
function sfsRunTrig() {
  try { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sfsRunTrig') ScriptApp.deleteTrigger(t); }); } catch (e) {}
  try { CacheService.getScriptCache().remove('sfs:trig'); } catch (e) {}
  return sfsRun_({});
}
/** hwWarm 5 phút: đơn đổi mà lượt hẹn chưa chạy được ⇒ chạy bù (giờ làm việc rộng 6:00–22:00) */
function sfsTick_() {
  if (!sfsOn_()) return 'tắt';
  var h = new Date(Date.now() + 7 * 3600e3).getUTCHours(); if (h < 6 || h >= 22) return 'ngoài giờ';
  var r = sfsRun_({}); return r.busy ? 'đang chạy' : (r.changed || 0) + '/' + (r.n || 0);
}

/* ---------- đọc lại: đơn trên 2 file Sheet (cho app hiện cạnh dấu tích) ---------- */
function sfsView_(o) {
  var ids = sfsIds_(), out = { on: sfsOn_(), sheet: +o.sheet === 1, ha: null, viet: null, links: {} };
  var St = sfsState_(), s = St.m[o.id]; if (s) out.last = { at: s.at ? new Date(s.at).getTime() : 0, res: s.res };
  var code = String(o.code || '');
  try {
    var ha = SpreadsheetApp.openById(ids.ha), po = sfsOpen_(ha, SFS.PO), act = sfsOpen_(ha, SFS.ACT), H = { po: [], act: [] };
    var stCol = null;
    if (!po.err) {
      var hdr = po.sh.getRange(SFS.PO.hdr, 1, 1, po.lastC).getValues()[0].map(sfsNorm_); stCol = hdr.indexOf('status');
      sfsRowsOf_(po, code).forEach(function (r) {
        var i = r - SFS.PO.first, d = po.sh.getRange(r, 1, 1, po.lastC).getDisplayValues()[0];
        H.po.push({ row: r, code: d[po.idx.code], qty: d[po.idx.qty], ct: d[po.idx.ct], st: stCol >= 0 ? d[stCol] : '', resp: d[po.idx.resp], done: d[po.idx.done] });
      });
      out.links.po = 'https://docs.google.com/spreadsheets/d/' + ids.ha + '/edit#gid=' + po.sh.getSheetId() + (H.po.length ? '&range=A' + H.po[0].row : '');
    } else H.err = po.err;
    if (!act.err) {
      sfsRowsOf_(act, code).forEach(function (r) {
        var d = act.sh.getRange(r, 1, 1, act.lastC).getDisplayValues()[0];
        H.act.push({ row: r, ct: d[act.idx.ct], type: d[act.idx.type], stage: d[act.idx.stage], date: d[act.idx.date], pic: d[act.idx.pic], act: d[act.idx.act], st: d[act.idx.st] });
      });
      out.links.act = 'https://docs.google.com/spreadsheets/d/' + ids.ha + '/edit#gid=' + act.sh.getSheetId() + (H.act.length ? '&range=A' + H.act[0].row : '');
    } else H.err = (H.err ? H.err + ' · ' : '') + act.err;
    out.ha = H;
  } catch (e) { out.ha = { err: 'Chưa mở được file Đàm Hà: ' + String(e.message || e).slice(0, 120) }; }
  try {
    var vi = SpreadsheetApp.openById(ids.viet), otl = sfsOpen_(vi, SFS.OTL);
    if (otl.err) out.viet = { err: otl.err };
    else {
      var rows = sfsRowsOf_(otl, code), V = { row: rows[0] || 0 };
      if (V.row) {
        var hd = otl.sh.getRange(SFS.OTL.hdr, 1, 1, otl.lastC).getDisplayValues()[0], dv = otl.sh.getRange(V.row, 1, 1, otl.lastC).getDisplayValues()[0];
        V.cells = []; for (var c = 7; c < Math.min(otl.lastC, 28); c++) if (String(hd[c]).trim()) V.cells.push([String(hd[c]).replace(/\s+/g, ' ').trim(), dv[c]]);
      }
      out.links.otl = 'https://docs.google.com/spreadsheets/d/' + ids.viet + '/edit#gid=' + otl.sh.getSheetId() + (V.row ? '&range=A' + V.row : '');
      out.viet = V;
    }
  } catch (e) { out.viet = { err: 'Chưa mở được file Đàm Việt: ' + String(e.message || e).slice(0, 120) }; }
  return out;
}
/**
 * action sfSheet: op=view&oid (người đăng nhập, không phải phiên mã kho) · op=run[&oid] (Admin / Sales support / Đàm Hà / Kế toán hoặc key)
 * · op=status (key / Admin: quyền mở 2 file, lượt chạy cuối) · op=dry&oid (key: xem dữ liệu sẽ ghi, không ghi) · op=on|off (key / Admin)
 */
function apiSfSheet(p) {
  var op = hubNorm(p.op) || 'view', key = sfKey_(p), A = key ? { role: 'admin', who: 'key' } : sfAuth_(p);
  if (!key && (A.err || A.code || !A.real)) return { ok: false, code: A.code || 'AUTH', error: A.err || 'Cần đăng nhập bằng email công ty.' };
  var P = PropertiesService.getScriptProperties();
  if (op === 'status') {
    if (!key && !A.admin && A.role !== 'admin') return { ok: false, code: 'DENY' };
    var ids = sfsIds_(), st = { ok: true, on: sfsOn_(), last: sfJ_(P.getProperty('SF_SHEET_LAST'), null), ids: ids };
    [['ha', ids.ha, [SFS.PO, SFS.ACT]], ['viet', ids.viet, [SFS.OTL]]].forEach(function (x) {
      try { var ss = SpreadsheetApp.openById(x[1]); st[x[0]] = { name: ss.getName(), tabs: x[2].map(function (sp) { var T = sfsOpen_(ss, sp); return T.err ? T.err : sp.name + ': dòng cuối ' + T.lastData; }) }; }
      catch (e) { st[x[0]] = { err: String(e.message || e).slice(0, 160) }; }
    });
    st.flagged = sfRows_('ORDERS').rows.filter(function (r) { return +r.o.sheet === 1; }).length;
    return st;
  }
  if (op === 'on' || op === 'off') {
    if (!key && A.role !== 'admin') return { ok: false, code: 'DENY' };
    P.setProperty('SF_SHEET_ON', op === 'on' ? '1' : '0'); return { ok: true, on: op === 'on' };
  }
  var oid = hubNorm(p.oid);
  if (op === 'dry') { if (!key && A.role !== 'admin') return { ok: false, code: 'DENY' }; return sfsRun_({ oid: oid, dry: 1 }); }
  if (op === 'run') {
    if (!key && ['admin', 'ss', 'ql', 'kt'].indexOf(A.role) < 0) return { ok: false, code: 'DENY', error: 'Chỉ Sales support, Đàm Hà, Kế toán hoặc Admin.' };
    var r = sfsRun_({ oid: oid, force: !!oid });
    if (oid && r.ok && !r.busy) { var o0 = sfRows_('ORDERS').rows.filter(function (x) { return x.id === oid; })[0]; if (o0) r.view = sfsView_(o0.o); }
    return r;
  }
  var o = sfRows_('ORDERS').rows.filter(function (x) { return x.id === oid; })[0];
  if (!o) return { ok: false, error: 'Không thấy đơn.' };
  return { ok: true, view: sfsView_(o.o) };
}
