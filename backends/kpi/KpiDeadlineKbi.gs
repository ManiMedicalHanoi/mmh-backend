/* ════════════════ TRỄ HẠN CÔNG VIỆC ⇒ TRỪ ĐIỂM HÀNH VI (KBI) — v1.0 (02/12/2026) ════════════════
   Thông báo của Giám đốc 02/12/2026 "Cập nhật báo cáo và tuân thủ thời hạn công việc":
     · Từ 04/12/2026 việc quá hạn trên Report Hub được tự động ghi nhận vào Key Behaviour.
     · Mỗi DÒNG VIỆC trễ hạn (Key task / Sub-task) trừ 1 điểm, ghi vào file "Key Behavioral Indicators Report"
       ▸ sheet Detail report, đúng dòng PIC + tháng, cột Minus + lý do ở Detail minus.
   Nguồn: sổ ẨN _DEADLINE_MISS của 2 file Report Hub (Marketing · Back office — Management đã gộp vào Back office 28/12/2026) — Training Hub
     RH_TaskKick.gs ghi mỗi sáng 07:00 (T2–T7): mọi việc chưa xong mà đã qua hạn ⇒ 1 dòng / việc / hạn (Last seen = lần thấy gần nhất).
   Luật tính (KDK):
     · Việc còn quá hạn ở 1 lần kiểm từ ngày 04/12/2026 trở đi (Last seen ≥ KDK.FROM). Việc cũ quá hạn từ trước mà vẫn chưa
       cập nhật đến 04/12 cũng bị tính (tính vào tháng 12/2026).
     · Tháng trừ điểm = tháng của hạn (hạn trước 04/12/2026 ⇒ tháng 12/2026).
     · 1 dòng việc chỉ trừ 1 điểm / tháng (đổi hạn rồi lại trễ trong cùng tháng vẫn 1 điểm).
     · KHÔNG trừ: đã gửi xin gia hạn TRƯỚC / ĐÚNG ngày hạn và yêu cầu được duyệt (đang chờ duyệt ⇒ tạm chưa trừ, bị từ chối ⇒ trừ);
       người quản lý ghi lý do ở cột K "Không trừ KBI (lý do)" của sổ _DEADLINE_MISS; PIC "TEST".
   Ghi vào Detail report (không xoá chữ người khác ghi): dòng đầu tiên của PIC + tháng ⇒
     Minus = phần nhập tay + (− số việc), Detail minus = phần nhập tay + 1 dòng
     "- Trễ hạn công việc trên Report Hub (tự động · n việc): <việc> (hạn dd/mm); …". Lượt sau đọc lại số n trong dòng đó để thay đúng phần tự động.
     Ô Total point by month có công thức ⇒ để nguyên; là số gõ tay ⇒ cộng trừ đúng phần chênh lệch.
     PIC + tháng chưa có dòng mà PIC có trong sheet Master ⇒ tự thêm 1 dòng cuối khối tháng đó (chép định dạng + công thức); không có trong Master (vd. Giám đốc) ⇒ báo noRow.
   Chạy: kscTick ▸ kdkTick_ (≤ 1 lần / 60 phút, 07:30–22:00 giờ VN). Sửa file KBI ⇒ nguồn KBI của KPI Sync tự đọc lại (L3-xx).
   v1.2 (17/12/2026, người dùng yêu cầu): việc CRM có HẠN trước KDK.CRM_FROM (việc cũ sales chưa đóng từ trước khi có luật)
     KHÔNG trừ điểm (skip.crmOld); dòng tự động đã ghi cho các việc đó được lượt chạy kế tiếp tự gỡ / ghi lại.
   v1.3 (25/12/2026, người dùng yêu cầu): việc REPORT HUB có HẠN trước KDK.RH_DUE_FROM cũng KHÔNG trừ điểm (skip.rhOld), mọi nhân sự,
     dòng tự động đã ghi cho các việc đó được lượt chạy kế tiếp tự gỡ / ghi lại. Không xoá task, không xoá sổ _DEADLINE_MISS.
   v1.4 (25/12/2026, người dùng đính chính): mốc Report Hub = 04/12/2026 (ngày luật bắt đầu), KHÔNG phải 15/12; CRM giữ mốc 15/12/2026.
   v1.5 (29/12/2026): lý do miễn trừ ở cột K áp dụng cho CẢ các dòng khác của cùng việc Report Hub (cùng PIC + tên việc + hạn): số No. của việc
     đổi khi có việc mới chèn vào ⇒ sổ ghi thêm dòng mới chưa có lý do, trước đây điểm trừ quay lại.
   v1.6 (29/12/2026, người dùng yêu cầu): số No. của việc đổi khi có việc mới chèn vào ⇒ sổ có thêm dòng cho CÙNG một việc và trước đây bị trừ 2 điểm.
     Nay gộp bằng kdkMerge_ (cùng PIC + tên việc + Key task + hạn, thời gian quá hạn không chồng nhau) ⇒ 1 điểm. Hai dòng cùng quá hạn trong cùng một ngày
     là hai việc thật ⇒ vẫn 2 điểm (trừ khi cùng vị trí trong Key task cùng tên: số Key task đổi đi rồi đổi lại). Lượt đi khách trên CRM (số W…) cố định ⇒ không gộp. Yêu cầu gia hạn đã duyệt cũng khớp theo tên việc + hạn.
   Thử / chạy tay: ?action=kbiMiss&key=<8 ký tự cuối ID file KPI>&op=status|dry|run[&brief=1 chỉ số đếm][&full=1] (status = cấu trúc + 30 dòng miss gần nhất). */
var KDK = {
  VER: '1.6',
  FROM: '2026-12-04',
  SRC: [
    { k: 'marketing',  lb: 'Marketing',   id: '14xyRkzhpTLy0IbTzgFx2pobzgNN9TdYUGtOuSW0rrw8' },
    { k: 'backoffice', lb: 'Back office', id: '1ciXlWLsoP0iYJkv1At84Cj90T4C1CCeHYcAt_z8yspA' },
    /* 28/12/2026: Management đã gộp vào Back office — sổ miss + yêu cầu gia hạn đã chép sang file Back office (MMH_MgmtMerge.gs) */
    /* v1.1 (11/12/2026): việc CRM chưa cập nhật — sổ _DEADLINE_MISS trong file CRM (MMH_CrmMiss.gs, ghi lúc 7:00 qua Training Hub) */
    { k: 'crm-dental',   lb: 'CRM Dental',   id: '13aLqhO4H7he4LeHWNCdwNRhGXcIzieuNtFcA0BJJJj0', crm: 1 },
    { k: 'crm-surgical', lb: 'CRM Surgical', id: '16ke8ZRvmbG6TUte-oDLFSGzKbW9_PA98EJnLo5LoauM', crm: 1 },
    { k: 'crm-eyeless',  lb: 'CRM Eyeless',  id: '1FxMj1uWZBi6yimnAlPCOG0dh2OF0dFfWIQntFXVduZA', crm: 1 }
  ],
  CRM_FROM: '2026-12-15',                                                /* ngày bắt đầu trừ KBI việc CRM (Script Property KDK_CRM_FROM để đổi) */
  RH_DUE_FROM: '2026-12-04',                                             /* v1.4: việc Report Hub có hạn trước ngày này không trừ (Script Property KDK_RH_DUE_FROM để đổi) */
  MISS: '_DEADLINE_MISS',
  REQ: '_DEADLINE_REQUESTS',
  EXCL_HDR: 'Không trừ KBI (lý do)',
  LINE: '- Trễ hạn công việc trên Report Hub (tự động · ',
  LINE_CRM: '- Trễ hạn công việc trên Report Hub / CRM (tự động · ',
  LINE_RE: /^- Trễ hạn công việc trên (?:Report Hub|Report Hub \/ CRM|CRM) \(tự động · (\d+) việc\)/,
  MAX_LIST: 8,
  EVERY_MIN: 60
};
function kdkS_(v) { return String(v == null ? '' : v).trim(); }
function kdkIso_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var s = kdkS_(v), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}
function kdkDm_(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : ''; }
function kdkFrom_() { if (KDK._from) return KDK._from; try { return kdkIso_(PropertiesService.getScriptProperties().getProperty('KDK_FROM')) || KDK.FROM; } catch (e) { return KDK.FROM; } }
function kdkCrmFrom_() { if (KDK._from) return KDK._from; try { return kdkIso_(PropertiesService.getScriptProperties().getProperty('KDK_CRM_FROM')) || KDK.CRM_FROM; } catch (e) { return KDK.CRM_FROM; } }
function kdkRhDue_() { if (KDK._from) return KDK._from; try { return kdkIso_(PropertiesService.getScriptProperties().getProperty('KDK_RH_DUE_FROM')) || KDK.RH_DUE_FROM; } catch (e) { return KDK.RH_DUE_FROM; } }
function kdkTab_(ss, name) {
  var sh = ss.getSheetByName(name); if (!sh || sh.getLastRow() < 2) return { sh: sh, hd: [], rows: [] };
  var V = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), hd = V[0].map(kdkS_);
  return { sh: sh, hd: hd, rows: V.slice(1).map(function (r, i) { var o = { _row: i + 2, _r: r }; hd.forEach(function (h, j) { if (h) o[h] = r[j]; }); return o; }) };
}

/* ① đọc sổ miss + yêu cầu gia hạn của 3 phòng ban ⇒ danh sách dòng việc bị trừ điểm */
function kdkCollect_() {
  var from0 = kdkFrom_(), rhDue = kdkRhDue_(), all = [], err = [], skip = { early: 0, req: 0, pend: 0, excl: 0, test: 0, crmOld: 0, rhOld: 0 };
  KDK.SRC.forEach(function (s) {
    var from = s.crm ? kdkCrmFrom_() : from0, fromYm = +from.slice(0, 7).replace('-', '');
    if (s.crm && kdkIso_(Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd')) < from && !KDK._from) { skip.crmWait = from; return; }
    var ss; try { ss = SpreadsheetApp.openById(s.id); } catch (e) { err.push(s.lb + ': ' + e); return; }
    var M = kdkTab_(ss, KDK.MISS), R = kdkTab_(ss, KDK.REQ);
    var exI = M.hd.indexOf(KDK.EXCL_HDR);                                /* cột K: người quản lý ghi lý do không trừ */
    if (exI < 0 && M.sh && M.hd.length) {
      exI = 0; M.hd.forEach(function (h, i) { if (h) exI = i + 1; });
      try { M.sh.getRange(1, exI + 1).setValue(KDK.EXCL_HDR).setFontWeight('bold'); } catch (eH) {}
    }
    var req = {}, rk = function (task, od) { return 't|' + kdkS_(task).toLowerCase().replace(/\s+/g, ' ') + '|' + od; };
    R.rows.forEach(function (r) {
      var no = kdkS_(r.No), od = kdkIso_(r['Old due']), at = kdkIso_(r.At), st = kdkS_(r.Status);
      if (!no || !od || !at || at > od) return;                       /* chỉ yêu cầu gửi trước / đúng ngày hạn cũ */
      [no + '|' + od].concat(kdkS_(r.Task) ? [rk(kdkS_(r.PIC) + '|' + kdkS_(r.Task), od)] : []).forEach(function (k) {
        if (st === 'Approved') req[k] = 'ok';
        else if (st === 'Pending' && req[k] !== 'ok') req[k] = 'wait';
      });
    });
    var exT = {}, exK = function (pic, task, due) { return pic.toLowerCase() + '|' + task.toLowerCase().replace(/\s+/g, ' ') + '|' + due; };
    if (exI >= 0 && !s.crm) M.rows.forEach(function (r) {                /* v1.5: miễn trừ theo việc, không theo số No. */
      if (kdkS_(r._r[exI]) && kdkS_(r.Task)) exT[exK(kdkS_(r.PIC), kdkS_(r.Task), kdkIso_(r.Due))] = 1;
    });
    M.rows.forEach(function (r) {
      var no = kdkS_(r.No), pic = kdkS_(r.PIC), due = kdkIso_(r.Due), last = kdkIso_(r['Last seen']), fst = kdkIso_(r['First seen']) || last, task = kdkS_(r.Task);
      if (!pic || !due) return;
      if (/^test/i.test(pic)) { skip.test++; return; }
      if (!last || last < from) { skip.early++; return; }
      if (s.crm && due < from) { skip.crmOld++; return; }                /* v1.2: việc CRM có hạn trước ngày áp dụng luật */
      if (!s.crm && due < rhDue) { skip.rhOld++; return; }               /* v1.4: việc Report Hub có hạn trước 04/12/2026 */
      if ((exI >= 0 && kdkS_(r._r[exI])) || exT[exK(pic, task, due)]) { skip.excl++; return; }
      var rq = req[no + '|' + due] || req[rk(pic + '|' + task, due)];
      if (rq === 'ok') { skip.req++; return; }
      if (rq === 'wait') { skip.pend++; return; }
      var ym = +((due < from ? from : due).slice(0, 7).replace('-', ''));
      if (ym < fromYm) ym = fromYm;
      all.push({ src: s.k, lb: s.lb, crm: !!s.crm, no: no, task: task, key: kdkS_(r['Key task']), pic: pic, due: due, first: fst, last: last, days: +r['Days late'] || 0, ym: ym });
    });
  });
  var list = kdkMerge_(all);
  return { from: from0, crmFrom: kdkCrmFrom_(), rhDueFrom: rhDue, list: list, err: err, skip: skip };
}

/* 1 việc ⇒ 1 điểm / tháng, kể cả khi số No. của việc đổi giữa hai lần kiểm (v1.6) */
function kdkMerge_(all) {
  var by = {}, list = [], nk = function (t) { return t.toLowerCase().replace(/\s+/g, ' '); }, tail = function (no) { var i = no.indexOf('.'); return i < 0 ? '' : no.slice(i + 1); };
  all.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : a.first < b.first ? -1 : a.first > b.first ? 1 : 0; }).forEach(function (x) {
    var k = x.src + '|' + nk(x.task) + '|' + x.ym, G = by[k] = by[k] || [], hit = null;
    var move = !(x.crm && /^W/i.test(x.no));                              /* lượt đi khách CRM: số cố định, không gộp theo tên */
    G.forEach(function (g) {
      if (hit) return;
      if (g.some(function (y) { return y.no === x.no; })) { hit = g; return; }                /* luật cũ: cùng số, đổi hạn rồi lại trễ */
      if (move && g.every(function (y) {
        return nk(y.pic) === nk(x.pic) && nk(y.key) === nk(x.key)
          && (y.due === x.due || (tail(x.no) && tail(x.no) === tail(y.no)))                   /* đổi cả hạn lẫn số ⇒ phải cùng vị trí trong Key task */
          && ((y.due === x.due && tail(x.no) && tail(x.no) === tail(y.no))                    /* chỉ số Key task đổi (có khi đổi đi rồi đổi lại) ⇒ cùng việc */
            || y.last < x.first || x.last < y.first);                                         /* cùng quá hạn một ngày ⇒ là hai việc khác nhau */
      })) hit = g;
    });
    if (hit) { hit.push(x); return; }
    G.push([x]); list.push(x);
  });
  return list;
}

/* ② gom theo PIC + tháng ⇒ số điểm trừ + dòng lý do */
function kdkGroups_(list) {
  var g = {};
  list.forEach(function (x) { var k = x.pic.toLowerCase() + '|' + x.ym; (g[k] = g[k] || { pic: x.pic, ym: x.ym, items: [] }).items.push(x); });
  Object.keys(g).forEach(function (k) {
    var G = g[k], n = G.items.length, its = G.items.slice(0, KDK.MAX_LIST).map(function (x) {
      return '"' + x.task.replace(/\s+/g, ' ').slice(0, 80) + '" (hạn ' + kdkDm_(x.due) + (x.src !== 'marketing' ? ', ' + x.lb : '') + ')';
    });
    G.n = n;
    G.line = (G.items.some(function (x) { return x.crm; }) ? KDK.LINE_CRM : KDK.LINE) + n + ' việc): ' + its.join('; ') + (n > KDK.MAX_LIST ? '; và ' + (n - KDK.MAX_LIST) + ' việc khác' : '') + '.';
  });
  return g;
}

/* ③ ghi vào Detail report */
function kdkApply_(run, depth) {
  var C = kdkCollect_(), G = kdkGroups_(C.list), kss = SpreadsheetApp.openById(KSC_KBI.ID), K = kscKbiRead_(kss);
  var out = { ok: true, ver: KDK.VER, from: C.from, crmFrom: C.crmFrom, rhDueFrom: C.rhDueFrom, run: !!run, misses: C.list.length, skip: C.skip, err: C.err, groups: [], noRow: [], writes: 0 };
  if (K.err) { out.ok = false; out.error = K.err; return out; }
  var sh = K.sheet, lc = sh.getLastColumn(), hd = null, hr = 0;
  var top = sh.getRange(1, 1, Math.min(10, sh.getLastRow()), lc).getValues();
  top.forEach(function (r, i) { if (hd) return; var h = r.map(kscNorm_); if (h.indexOf('pic') >= 0 && h.indexOf('month') >= 0) { hd = h; hr = i + 1; } });
  var col = function (re) { var k = -1; hd.forEach(function (x, i) { if (k < 0 && re.test(x)) k = i; }); return k + 1; };
  var cMi = col(/^minus/), cDm = col(/^detail minus/), cT = col(/^total point/), cPl = col(/^plus/);
  if (!cMi || !cDm) { out.ok = false; out.error = 'Detail report thiếu cột Minus / Detail minus'; return out; }
  /* cột Total: có công thức mảng ở đầu cột hoặc công thức từng dòng ⇒ tự tính; không thì là số gõ tay */
  var tArr = false; if (cT) { try { sh.getRange(1, cT, hr + 1, 1).getFormulas().forEach(function (f) { if (/arrayformula|byrow|map\(/i.test(f[0])) tArr = true; }); } catch (eA) {} }
  out.totalCol = cT ? (tArr ? 'mảng' : 'từng dòng') : 'không có';
  var first = {}; K.rows.forEach(function (x) { var k = x.key + '|' + x.ym; if (!first[k]) first[k] = x.row; });
  /* mọi PIC + tháng từ tháng bắt đầu: có nhóm trừ điểm, hoặc ô đang có dòng tự động cũ (việc đã được miễn ⇒ gỡ) */
  var fromYm = +C.from.slice(0, 7).replace('-', ''), todo = {};
  Object.keys(G).forEach(function (k) { todo[kscNorm_(G[k].pic) + '|' + G[k].ym] = G[k]; });
  var rowsAll = sh.getRange(1, 1, sh.getLastRow(), lc);
  var V = rowsAll.getValues(), F = rowsAll.getFormulas();
  K.rows.forEach(function (x) {                                         /* dòng tự động cũ mà nay không còn việc trễ (được miễn) ⇒ gỡ */
    var k = x.key + '|' + x.ym;
    if (x.ym < fromYm || first[k] !== x.row || todo[k]) return;
    var has = String(V[x.row - 1][cDm - 1] || '').split('\n').some(function (l) { return KDK.LINE_RE.test(l.trim()); });
    if (has) todo[k] = { pic: x.pic, ym: x.ym, n: 0, line: '', items: [] };
  });
  var need = [];
  Object.keys(todo).forEach(function (k) {
    var g = todo[k], row = first[k];
    if (!row) { if (g.n) need.push(g); return; }
    var r = V[row - 1], txt = String(r[cDm - 1] || ''), lines = txt.split('\n'), prevN = 0;
    var keep = lines.filter(function (l) { var m = KDK.LINE_RE.exec(l.trim()); if (m) { prevN = +m[1]; return false; } return true; });
    var manualTxt = keep.join('\n').replace(/\s+$/, ''), curMi = kscNum_(r[cMi - 1]) || 0, manualMi = curMi + prevN;
    var newMi = manualMi - g.n, newTxt = (manualTxt ? manualTxt + (g.n ? '\n' : '') : '') + (g.n ? g.line : '');
    var rec = { pic: g.pic, ym: g.ym, row: row, n: g.n, prev: prevN, minus: newMi, line: g.line };
    out.groups.push(rec);
    if (prevN === g.n && txt === newTxt) return;                          /* không đổi */
    if (F[row - 1][cMi - 1]) { rec.skip = 'ô Minus là công thức'; return; }
    rec.change = true;
    if (!run) return;
    sh.getRange(row, cMi).setValue(newMi === 0 ? '' : newMi);
    sh.getRange(row, cDm).setValue(newTxt);
    if (cT && !tArr && !F[row - 1][cT - 1]) {                             /* Total là số gõ tay ⇒ cộng / trừ đúng phần chênh lệch */
      var tot = kscNum_(r[cT - 1]);
      sh.getRange(row, cT).setValue(tot == null ? KSC_KBI.BASE + newMi + (cPl ? kscNum_(r[cPl - 1]) || 0 : 0) : tot + (prevN - g.n));
    }
    out.writes++;
  });
  out.groups.sort(function (a, b) { return a.ym - b.ym || (a.pic < b.pic ? -1 : 1); });
  /* PIC + tháng chưa có dòng trong Detail report: PIC có trong sheet Master ⇒ thêm 1 dòng (chép định dạng + công thức dòng cuối cùng tháng) rồi chạy lại */
  if (need.length) {
    var master = {}; try { var ms = kss.getSheetByName('Master'); ms.getRange(1, 4, ms.getLastRow(), 1).getValues().forEach(function (x) { if (kdkS_(x[0])) master[kscNorm_(x[0])] = 1; }); } catch (eM) {}
    var lastOf = {}, partOf = {};
    K.rows.forEach(function (x) { if (!lastOf[x.ym] || x.row > lastOf[x.ym]) lastOf[x.ym] = x.row; if (x.part) partOf[x.key] = x.part; });
    var can = need.filter(function (g) { return master[kscNorm_(g.pic)] && lastOf[g.ym]; });
    need.filter(function (g) { return can.indexOf(g) < 0; }).forEach(function (g) { out.noRow.push(g.pic + ' ' + g.ym + ' (' + g.n + ' việc' + (master[kscNorm_(g.pic)] ? '' : ', không có trong Master') + ')'); });
    out.added = can.map(function (g) { return g.pic + ' ' + g.ym; });
    if (run && can.length && !depth) {
      var cPic = col(/^pic$/), cPart = col(/^mmh/), cDp = col(/^detail plus/);
      can.sort(function (a, b) { return lastOf[b.ym] - lastOf[a.ym]; }).forEach(function (g) {
        var t = lastOf[g.ym], src = sh.getRange(t, 1, 1, lc), R1 = src.getFormulasR1C1()[0], TV = src.getValues()[0];
        sh.insertRowsAfter(t, 1);
        var dst = sh.getRange(t + 1, 1, 1, lc);
        src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
        TV.forEach(function (v, j) {
          var c = j + 1, cell = sh.getRange(t + 1, c);
          if (R1[j]) { cell.setFormulaR1C1(R1[j]); return; }
          if (c === cPic) cell.setValue(g.pic);
          else if (c === cPart) cell.setValue(partOf[kscNorm_(g.pic)] || v);
          else if (c === cMi || c === cDm || c === cPl || c === cDp) cell.setValue('');
          else if (c === cT) cell.setValue(KSC_KBI.BASE);
          else cell.setValue(v);
        });
      });
      var again = kdkApply_(true, 1); again.added = out.added; again.writes += out.writes; return again;
    }
  }
  if (run) { try { PropertiesService.getScriptProperties().setProperty('KDK_LAST', JSON.stringify({ at: new Date().toISOString(), misses: out.misses, writes: out.writes, noRow: out.noRow.length })); } catch (eP) {} }
  return out;
}

/* ④ chạy định kỳ trong kscTick: ≤ 1 lần / 60 phút, 07:30–22:00 giờ VN, từ ngày bắt đầu */
function kdkTick_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('KDK_OFF') === '1') return;
  var now = new Date(), hm = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'HHmm'), today = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  if (today < kdkFrom_() || hm < '0730' || hm > '2200') return;
  var last = +(P.getProperty('KDK_AT') || 0); if (Date.now() - last < KDK.EVERY_MIN * 60000) return;
  P.setProperty('KDK_AT', String(Date.now()));
  try { kdkApply_(true); P.deleteProperty('KDK_ERR'); } catch (e) { P.setProperty('KDK_ERR', new Date().toISOString() + ' ' + String(e).slice(0, 300)); throw e; }
}

/* ⑤ API: ?action=kbiMiss&key=<8 ký tự cuối ID file KPI>&op=status|dry|run */
function kdkApi_(p) {
  var out = kdkApi0_(p);
  if (kdkS_(p.brief) !== '1' || !out || !out.ok) return out;
  /* brief=1: chỉ số đếm, không tên người / tên việc (nhật ký GitHub công khai) */
  var P = PropertiesService.getScriptProperties(), g = out.groups || [];
  return { ok: true, ver: out.ver, misses: out.misses, skip: out.skip, err: (out.err || []).length, writes: out.writes || 0, noRow: (out.noRow || []).length,
    changed: g.filter(function (x) { return x.change; }).length, given: g.reduce(function (a, x) { return a + (x.change ? x.prev - x.n : 0); }, 0),
    last: P.getProperty('KDK_LAST'), tick: P.getProperty('KDK_AT') ? new Date(+P.getProperty('KDK_AT')).toISOString() : null, tickErr: P.getProperty('KDK_ERR') || null };
}
function kdkApi0_(p) {
  var KEY = '1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0';
  if (kdkS_(p.key) !== KEY.slice(-8)) return { ok: false, error: 'key' };
  var op = kdkS_(p.op) || 'status';
  if (op !== 'run' && kdkIso_(p.from)) KDK._from = kdkIso_(p.from);       /* thử trước ngày bắt đầu: &from=2026-11-01 (chỉ status / dry) */
  if (op === 'dry') return kdkApply_(false);                            /* xem trước: không cần khoá (kscTick giữ khoá mỗi phút) */
  if (op === 'run') {
    var lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) return { ok: false, error: 'busy — thử lại sau 1 phút' };
    try { return kdkApply_(true); } finally { lock.releaseLock(); }
  }
  var C = kdkCollect_(), kss = SpreadsheetApp.openById(KSC_KBI.ID), sh = kss.getSheetByName(KSC_KBI.SHEET), info = {};
  try {
    var lc = sh.getLastColumn(); info.head = sh.getRange(1, 1, 5, lc).getValues().map(function (r) { return r.map(kdkS_).join(' | '); });
    info.headF = sh.getRange(1, 1, 5, lc).getFormulas().map(function (r) { return r.join(' | '); });
    info.rowF = sh.getRange(264, 1, 1, lc).getFormulas()[0].join(' | ');
  } catch (e) { info.err = String(e); }
  var last = null; try { last = JSON.parse(PropertiesService.getScriptProperties().getProperty('KDK_LAST') || 'null'); } catch (e2) {}
  return { ok: true, ver: KDK.VER, from: C.from, last: last, skip: C.skip, err: C.err, misses: C.list.length,
    sample: C.list.slice(-30).map(function (x) { return [x.src, x.no, x.pic, x.due, x.last, x.ym, x.task.slice(0, 50)]; }), kbi: info };
}
