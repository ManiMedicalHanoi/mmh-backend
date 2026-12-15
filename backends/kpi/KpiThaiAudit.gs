/* ════════════════ RÀ SOÁT KPI NHÓM THÁI (chỉ đọc) — 30/11/2026 ════════════════
   Người dùng yêu cầu: liệt kê mọi KPI của nhân sự Thái (Surgical + Dental), mã nào đã tự động, nguồn nào, số tháng 11,
   mã tự động mà đang = 0 / trống thì vì sao; điểm hành vi (KBI) của Yong / Man chưa có.
   ?action=thAudit&key=<8 ký tự cuối ID file KPI>&part=<phần>[&full=2]
     · m5   — sheet 5. Member KPI Monthly: dòng của nhân sự Thái (all=1 ⇒ MỌI nhân sự, per=Q1 ⇒ chỉ cột kỳ đó — 15/12/2026, đối chiếu báo cáo KPI quý FM02) (kỳ 202609 · 202610 · 202611 · Q1 · FY68: Target · Actual · Weight · % · % x W) + dòng TOTAL
     · d3   — 3. Detail KPI: dòng mã KPI của nhân sự Thái (tên, Members involved, đơn vị, Agg, file tham chiếu, Target / Actual / loại ô theo tháng)
     · src  — nguồn tự động của từng mã (Script Property KSC_CODES / KSC_SOURCES / KSC_SRCINFO_*) + 3B. KPI Source Map + 5A trọng số
     · kbi  — file Key Behavioral Indicators Report: các sheet, dòng tiêu đề, PIC có trong Detail report theo tháng, danh sách chọn PIC,
              ô có tên nhân sự Thái ở các sheet khác
     · crm&team=thai|thaid — tab KPI của CRM Thái: mã · key · PIC · Target / Actual 12 tháng · nguồn
     · why  — dữ liệu gốc của các mã = 0 / bất thường (CUSTOMER TASK theo PIC × loại, ngày co-visit, NEW ACCOUNT & SKU, PRODUCT TEST,
              REPORT_EVENT 2 file sự kiện, PRODUCT PRESENTATION, dòng SUM TURNOVER của Thái / Hook / Forceps)
   Không ghi gì — TRỪ part=kbiadd&op=run (người dùng yêu cầu 30/11/2026: thêm Yong · Man vào luồng KBI):
     · kbiadd[&op=dry] — PIC có mã L3 ở 3. Detail KPI mà file KBI ▸ Detail report chưa có dòng nào (Yong, Man, Miew…) + dòng mẫu (ref=Sui)
     · kbiadd&op=run[&pics=Yong,Man][&ref=Sui][&eval=1] — mỗi tháng FY: chèn dòng ngay dưới dòng của PIC mẫu (chép định dạng + công thức
       Total point by month, PIC mới, điểm trừ / cộng trống) · thêm tên vào cột D sheet Master · eval=1: chèn dòng ở KPI FY67- Evaluation
       (chép công thức dòng PIC mẫu) · rồi chạy lại nguồn KBI ⇒ L3 của PIC mới = 100 (không vi phạm). */
var KTA = {
  NAMES: ['Dao', 'Miew', 'Yong', 'Man', 'Sui', 'Owen'],
  PER  : ['202609', '202610', '202611', '202612', 'Q1', 'FY68']
};
function kscThAudit_(p) {
  var KEY = '1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0';
  if (String(p.key || '') !== KEY.slice(-8)) return { ok: false, error: 'key' };
  var ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(KEY), part = String(p.part || 'm5');
  var r4 = function (v) { var n = rkvNum_(v); return n == null ? (v === '' || v == null ? null : String(v).slice(0, 40)) : Math.round(n * 10000) / 10000; };
  var isTh = function (s) { s = String(s || ''); return /thai/i.test(s) || KTA.NAMES.some(function (n) { return new RegExp('(^|[^a-z])' + n + '([^a-z]|$)', 'i').test(s); }); };
  var out = { ok: true, part: part, at: Utilities.formatDate(new Date(), KSC.TZ, 'dd/MM/yyyy HH:mm') };

  if (part === 'm5') {
    var sh = ss.getSheetByName(RKV.SHEET), hr = RKV.HEADER_ROW;
    var V = sh.getRange(hr, 1, sh.getLastRow() - hr + 1, sh.getLastColumn()).getValues();
    var hd = V[0].map(function (x) { return String(x || '').trim(); }), P = {}, meta = [];
    hd.forEach(function (h, i) { var m = h.match(/^(.+?) (Target|Actual|Weight|%|% x W)$/); if (m) { (P[m[1]] = P[m[1]] || {})[m[2]] = i; } else if (h) meta.push(i); });
    var all = String(p.all || '') === '1', perQ = String(p.per || '').split(',').filter(String);
    var per = (perQ.length ? perQ : KTA.PER).filter(function (k) { return P[k]; });
    out.cols = meta.map(function (i) { return hd[i]; }); out.per = per;
    out.rows = [];
    for (var r = 1; r < V.length; r++) {
      var x = V[r], txt = meta.map(function (i) { return String(x[i] || '').trim(); });
      var line = txt.join(' | ');
      if (!line.replace(/[\s|]/g, '') || (!all && !isTh(line))) continue;
      out.rows.push({ r: r + hr, m: txt, v: per.map(function (k) { var c = P[k]; return ['Target', 'Actual', 'Weight', '%', '% x W'].map(function (n) { return c[n] == null ? null : r4(x[c[n]]); }); }) });
    }
    return out;
  }

  if (part === 'd3') {
    var ctx = kscCtx_(ss), L = ctx.L, H = L.H, keep = {};
    var cMem = H['members involved'], cName = H['detail kpi'], cUnit = H['unit'], cAgg = H['agg'], cRef = H['reference file for calculation'];
    out.hdr = Object.keys(H);
    out.months = L.months.filter(function (m) { return m <= ctx.curYm; });
    out.rows = [];
    Object.keys(L.rows).forEach(function (code) {
      var r = L.rows[code], mem = cMem == null ? '' : String(L.V[r][cMem] || '');
      var all = L.V[r].slice(0, Math.min(L.V[r].length, 12)).join(' | ');
      if (!isTh(mem) && !isTh(all) && String(p.codes || '').split(',').indexOf(code) < 0) return;
      out.rows.push({ code: code, name: cName == null ? '' : String(L.V[r][cName] || '').replace(/\s+/g, ' ').trim(), mem: mem,
        unit: cUnit == null ? '' : L.V[r][cUnit], agg: cAgg == null ? '' : L.V[r][cAgg], ref: cRef == null ? '' : String(L.V[r][cRef] || '').slice(0, 200),
        m: out.months.map(function (m) { var tc = L.tCol[m], ac = L.aCol[m]; return [r4(L.V[r][tc]), r4(L.V[r][ac]), kscKind_(L.F[r][ac]), String(L.F[r][ac] || '').slice(0, 80)]; }),
        fy: [L.fyT < 0 ? null : r4(L.V[r][L.fyT]), L.fyA < 0 ? null : r4(L.V[r][L.fyA])] });
    });
    return out;
  }

  if (part === 'src') {
    var PP = PropertiesService.getScriptProperties();
    var S = JSON.parse(PP.getProperty('KSC_SOURCES') || '{}'), C = JSON.parse(PP.getProperty('KSC_CODES') || '{}');
    var codes = String(p.codes || '').split(',').filter(String);
    out.codes = {}; codes.forEach(function (c) { out.codes[c] = C[c] || null; });
    out.sources = {};
    ['turnover', 'kbi', 'th_surg', 'th_dent', 'crm:thai', 'crm:thaid'].forEach(function (s) {
      var x = S[s] || {}, info = {}; try { info = JSON.parse(PP.getProperty('KSC_SRCINFO_' + s) || '{}'); } catch (e) {}
      out.sources[s] = { t: x.t, why: x.why, status: x.status, msg: x.msg, file: x.file, sheet: x.sheet, cells: x.cells, codes: x.codes, url: info.url || '',
        codeUrls: info.codeUrls || {}, rules: Object.keys(info.rules || {}).filter(function (c) { return !codes.length || codes.indexOf(c) >= 0; }).reduce(function (a, c) { a[c] = info.rules[c]; return a; }, {}) };
    });
    var grab = function (name, hdrRe, max) {
      var s = ss.getSheetByName(name); if (!s) return { err: 'không có sheet ' + name };
      var V = s.getRange(1, 1, s.getLastRow(), Math.min(s.getLastColumn(), max || 14)).getValues(), rows = [], hdr = null;
      V.forEach(function (x, i) {
        var line = x.map(function (y) { return String(y == null ? '' : y).replace(/\s+/g, ' ').trim().slice(0, 300); });
        if (!hdr && hdrRe.test(line.join('|'))) { hdr = line; return; }
        if (codes.some(function (c) { return line.join('|').indexOf(c) >= 0; }) || isTh(line.join(' '))) rows.push([i + 1].concat(line));
      });
      return { url: kscUrl_(ss, s), hdr: hdr, rows: rows.slice(0, 80) };
    };
    out.map3b = grab('3B. KPI Source Map', /KPI Code/i, 10);
    out.w5a = grab('5A. KPI Weight Input', /KPI Code|Member/i, 14);
    out.detailUrl = kscUrl_(ss, ss.getSheetByName(KSC.DETAIL));
    out.m5Url = kscUrl_(ss, ss.getSheetByName(RKV.SHEET));
    var rs = ss.getSheetByName('4. Rule'); out.ruleUrl = rs ? kscUrl_(ss, rs) : '';
    out.kpiFile = ss.getUrl();
    return out;
  }

  if (part === 'rule') {                                             /* khối rule của 4. Rule có mã Thái */
    var RG = kscRuleGroups_(ss), want = String(p.codes || '').split(',').filter(String);
    out.url = RG.url;
    out.groups = RG.groups.filter(function (g) { return g.codes.some(function (c) { return want.indexOf(c) >= 0; }) || /thai/i.test(g.text + g.title); })
      .map(function (g) { return { no: g.no, row: g.row, title: g.title, codes: g.codes.join(','), text: g.text.slice(0, Number(p.n || 1500)), ref: g.ref.slice(0, 200) }; });
    return out;
  }

  if (part === 'kbi') {
    var kss = SpreadsheetApp.openById(KSC_KBI.ID);
    out.file = kss.getName(); out.url = kss.getUrl(); out.sheets = [];
    kss.getSheets().forEach(function (s) {
      var lr = s.getLastRow(), lc = s.getLastColumn(), o = { name: s.getName(), gid: s.getSheetId(), rows: lr, cols: lc, hidden: s.isSheetHidden() };
      if (lr && lc) {
        var V = s.getRange(1, 1, Math.min(lr, 600), Math.min(lc, 30)).getValues();
        o.head = V.slice(0, 5).map(function (x) { return x.map(function (y) { return String(y == null ? '' : y).replace(/\s+/g, ' ').trim().slice(0, 40); }).join(' | ').replace(/( \| )+$/, ''); });
        o.hits = [];
        V.forEach(function (x, i) { x.forEach(function (y, j) {
          var t = String(y == null ? '' : y).trim();
          if (t && t.length <= 60 && KTA.NAMES.some(function (n) { return new RegExp('(^|[^a-z])' + n + '([^a-z]|$)', 'i').test(t); }) && o.hits.length < 30) o.hits.push(kscColL_(j + 1) + (i + 1) + '=' + t);
        }); });
        try {
          var dv = [], seen = {};
          s.getRange(1, 1, Math.min(lr + 5, 60), Math.min(lc, 20)).getDataValidations().forEach(function (row, i) { row.forEach(function (d, j) {
            if (!d) return; var c = d.getCriteriaType(), a = d.getCriteriaValues(), k = String(c) + JSON.stringify(a).slice(0, 200);
            if (seen[k]) return; seen[k] = 1;
            var vals = c == SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST ? a[0] : c == SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE ? (a[0].getSheet().getName() + '!' + a[0].getA1Notation()) : a;
            if (dv.length < 8) dv.push(kscColL_(j + 1) + (i + 1) + ' ' + String(c) + ' ' + JSON.stringify(vals).slice(0, 300));
          }); });
          o.dv = dv;
        } catch (eD) { o.dv = ['err ' + eD]; }
      }
      out.sheets.push(o);
    });
    var K = kscKbiRead_(kss);
    if (K.err) out.detailErr = K.err;
    else {
      var by = {};
      K.rows.forEach(function (x) { var k = x.pic; by[k] = by[k] || {}; by[k][x.ym] = (by[k][x.ym] || 0) + 1; });
      out.detail = by;
      out.thRows = K.rows.filter(function (x) { return isTh(x.pic); }).slice(-40).map(function (x) { return [x.row, x.pic, x.ym, x.minus, x.plus, x.total, String(x.dMinus).slice(0, 80)]; });
    }
    try { var ctx2 = kscCtx_(ss); out.targets = kscKbiTargets_(ctx2.L); } catch (eT) { out.targetsErr = String(eT); }
    return out;
  }


  if (part === 'why') {                                              /* dữ liệu gốc giải thích các mã = 0 / bất thường */
    var ctx3 = kscCtx_(ss), m0 = Number(p.from || 202609), m1 = ctx3.curYm, inM = function (ym) { return ym >= m0 && ym <= m1; };
    var today = new Date();
    var crm = function (team) {
      var o = kscCrmEvOpen_(ctx3, team); if (o.err) return { err: o.err };
      var r = { file: o.file }, T = o.tab(KSC_CRMEV.WEEKLY), W = KSC_CRMEV.WK;
      if (T) {
        var by = {}, day = {};
        T.V.forEach(function (x) {
          var d = kscCell_(x, W.start); if (!kscIsDate_(d)) return; var ym = kscYm_(d); if (!inM(ym)) return;
          var pic = String(kscCell_(x, W.pic)).trim(), ty = String(kscCell_(x, W.action)).trim() || '(trống)', st = String(kscCell_(x, W.status)).trim() || '(trống)';
          var k = ym + '|' + pic + '|' + ty + '|' + (d > today ? 'future' : st); by[k] = (by[k] || 0) + 1;
          if (/^co-visit/i.test(ty) && d <= today && !/^(not started|cancel)/i.test(st)) { var dk = pic + '|' + Utilities.formatDate(d, KSC.TZ, 'yyyy-MM-dd'); day[dk] = (day[dk] || 0) + 1; }
        });
        r.tasks = by; r.covisitDays = day; r.taskSheet = T.name; r.taskUrl = T.url;
      }
      var link = null; kscLinks_(ss).forEach(function (l) { if (l.team === team) link = l; });
      var css = SpreadsheetApp.openById(link.id);
      ['NEW ACCOUNT & SKU', '23. NEW ACCOUNT & SKU'].forEach(function (n) {
        var sh = css.getSheetByName(n); if (!sh || r.na) return;
        var lr = sh.getLastRow(); r.naSheet = n; r.naUrl = kscUrl_(css, sh); r.na = [];
        if (lr < 4) return;
        sh.getRange(4, 1, lr - 3, Math.min(sh.getLastColumn(), 30)).getValues().forEach(function (x, i) {
          var pic = String(x[3] || '').trim(); if (!pic) return;
          r.na.push([i + 4, pic, String(x[6] || ''), String(x[11] || '').slice(0, 30), String(x[26] || ''), String(x[2] || '').slice(0, 40)]);
        });
        r.na = r.na.slice(-40);
      });
      var pt = css.getSheetByName('PRODUCT TEST');
      if (pt) { r.ptUrl = kscUrl_(css, pt); r.ptRows = Math.max(0, pt.getLastRow() - 3);
        r.pt = pt.getLastRow() < 4 ? [] : pt.getRange(4, 1, pt.getLastRow() - 3, 12).getValues().filter(function (x) { return String(x[3] || '').trim(); })
          .slice(-30).map(function (x) { return [kscIsDate_(x[2]) ? Utilities.formatDate(x[2], KSC.TZ, 'yyyy-MM-dd') : String(x[2]), String(x[3]), String(x[9])]; }); }
      var at = css.getSheetByName('ACCOUNT TRACKING');
      if (at && at.getLastRow() > 1) { r.atUrl = kscUrl_(css, at); r.keyAcc = at.getRange(2, 13, at.getLastRow() - 1, 1).getValues().filter(function (x) { return /^yes$/i.test(String(x[0]).trim()); }).length; }
      return r;
    };
    out.thaid = crm('thaid'); out.thai = crm('thai');
    ['th_surg', 'th_dent'].forEach(function (src) {
      var es = SpreadsheetApp.openById(kscThevId_(src)), X = kscThevRead_(es);
      out[src] = X.err ? { err: X.err } : { file: es.getName(), url: kscUrl_(es, X.sheet), rows: X.rows.filter(function (e) { return inM(e.ym); })
        .map(function (e) { return [e.row, e.ym, kscThevDay_(e.date), String(e.name).slice(0, 60), String(e.type).slice(0, 30), String(e.kol).slice(0, 30), e.status, e.kind, e.counted ? 1 : 0, e.pp, e.prodKey.slice(0, 30)]; }) };
    });
    try { var PR = kscThevPres_(ctx3); out.pres = { url: PR.url, err: PR.err, rows: (PR.rows || []).filter(function (x) { return inM(x.ym); }).map(function (x) { return [x.row, x.ym, x.day, x.acc.slice(0, 40), x.pic, x.actual]; }) }; } catch (eP) { out.pres = { err: String(eP) }; }
    try {
      var tss = SpreadsheetApp.openById(KSC.TURNOVER_ID), tsh = tss.getSheetByName(KSC.TURNOVER_SUM), V = tsh.getRange(1, 1, tsh.getLastRow(), Math.min(tsh.getLastColumn(), 30)).getValues(), hr = -1, C = {};
      for (var i = 0; i < 10 && hr < 0; i++) { var h = V[i].map(kscNorm_); if (h.indexOf('type') >= 0 && h.indexOf('month') >= 0) { hr = i; h.forEach(function (x, k) { if (x && C[x] == null) C[x] = k; }); } }
      var cA = null; Object.keys(C).forEach(function (x) { if (cA == null && /^actual usd/.test(x)) cA = C[x]; });
      var prods = {}, th = {};
      for (var r = hr + 1; r < V.length; r++) {
        var x = V[r], m = Number(String(x[C['month']]).replace(/\.0+$/, '')) || 0; if (!inM(m)) continue;
        var t = kscNorm_(x[C['type']]), pr = String(x[C['products']] || '').trim(), c = kscNorm_(x[C['country']]), a = Number(x[cA]) || 0;
        if (t === '1 turnover') prods[pr] = (prods[pr] || 0) + 1;
        if (/thai|myanmar/.test(c) || /forcep|hook/i.test(pr)) { var k = t + '|' + m + '|' + c + '|' + kscNorm_(x[C['segment report']]) + '|' + String(x[C['distributor']]).trim() + '|' + pr; th[k] = Math.round(((th[k] || 0) + a) * 100) / 100; }
      }
      out.turnover = { url: kscUrl_(tss, tsh), products: prods, th: th };
    } catch (eT) { out.turnover = { err: String(eT) }; }
    return out;
  }

  if (part === 'kbiadd') {                                           /* thêm PIC còn thiếu vào file KBI (op=dry mặc định | run) */
    var kss2 = SpreadsheetApp.openById(KSC_KBI.ID), K2 = kscKbiRead_(kss2), sh2 = K2.sheet, ctx4 = kscCtx_(ss);
    var lc2 = sh2.getLastColumn(), run = String(p.op || '') === 'run', ref = String(p.ref || 'Sui');
    var have = {}; K2.rows.forEach(function (x) { have[x.key] = 1; });
    var want = String(p.pics || '').split(',').map(function (x) { return x.trim(); }).filter(String);
    var miss = kscKbiTargets_(ctx4.L).filter(function (t) { return !have[t.key] && (!want.length || want.indexOf(t.pic) >= 0); }).map(function (t) { return t.pic; });
    out.missing = miss; out.ref = ref; out.months = ctx4.L.months;
    var plan = [];
    ctx4.L.months.forEach(function (m) {
      var tpl = K2.rows.filter(function (x) { return x.ym === m && x.key === kscNorm_(ref); })[0];
      if (tpl) plan.push({ m: m, row: tpl.row });
      else plan.push({ m: m, row: 0 });
    });
    out.plan = plan;
    var t0 = plan.filter(function (x) { return x.row; })[0];
    if (t0) { var rg = sh2.getRange(t0.row, 1, 1, lc2); out.tplValues = rg.getValues()[0].map(String); out.tplR1C1 = rg.getFormulasR1C1()[0]; }
    /* sheet Master (danh sách PIC cột D) + bảng tổng hợp có ô PIC = ref */
    var ms = kss2.getSheetByName('Master'), mv = ms ? ms.getRange(1, 1, ms.getLastRow(), 4).getValues() : [];
    out.masterPics = mv.map(function (x) { return String(x[3] || '').trim(); }).filter(String);
    var ev = kss2.getSheetByName('KPI FY67- Evaluation'), evRow = 0;
    if (ev) { ev.getRange(1, 11, ev.getLastRow(), 1).getValues().forEach(function (x, i) { if (String(x[0]).trim() === ref) evRow = i + 1; });
      if (evRow) { out.evRow = evRow; out.evR1C1 = ev.getRange(evRow, 1, 1, Math.min(ev.getLastColumn(), 20)).getFormulasR1C1()[0]; out.evVals = ev.getRange(evRow, 1, 1, 20).getValues()[0].map(String); } }
    if (!run || !miss.length) { out.dry = true; return out; }
    var lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      var done = [], HD = sh2.getRange(3, 1, 1, lc2).getValues()[0].map(kscNorm_);
      plan.filter(function (x) { return x.row; }).sort(function (a, b) { return b.row - a.row; }).forEach(function (x) {
        var src = sh2.getRange(x.row, 1, 1, lc2), F = src.getFormulasR1C1()[0], Vv = src.getValues()[0];
        sh2.insertRowsAfter(x.row, miss.length);
        miss.forEach(function (pic, i) {
          var r = x.row + 1 + i;
          src.copyTo(sh2.getRange(r, 1, 1, lc2), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
          var row = Vv.map(function (v, j) {
            if (F[j]) return F[j];
            var h = HD[j];
            if (h === 'pic') return pic;
            if (/^(minus|detail minus|plus|detail plus|pluses|detail pluses)/.test(h)) return '';
            return v;
          });
          var tgt = sh2.getRange(r, 1, 1, lc2);
          row.forEach(function (v, j) { var c = tgt.getCell(1, j + 1); if (F[j]) c.setFormulaR1C1(v); else c.setValue(v); });
          done.push(pic + ' ' + x.m + ' → dòng ' + r);
        });
      });
      out.inserted = done.length; out.sample = done.slice(0, 6);
      if (ms) { var last = 0; mv.forEach(function (x, i) { if (String(x[3] || '').trim()) last = i + 1; });
        miss.forEach(function (pic, i) { if (out.masterPics.indexOf(pic) < 0) ms.getRange(last + 1 + i, 4).setValue(pic); }); out.masterAdded = miss.filter(function (pic) { return out.masterPics.indexOf(pic) < 0; }); }
      if (ev && evRow && String(p.eval || '') === '1') {
        var er = ev.getRange(evRow, 1, 1, ev.getLastColumn()), EF = er.getFormulasR1C1()[0], EV = er.getValues()[0];
        ev.insertRowsAfter(evRow, miss.length);
        miss.forEach(function (pic, i) {
          var tr = ev.getRange(evRow + 1 + i, 1, 1, EF.length);
          er.copyTo(tr, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
          EF.forEach(function (f, j) { var c = tr.getCell(1, j + 1); if (f) c.setFormulaR1C1(f); else c.setValue(j === 10 ? pic : EV[j]); });
        });
        out.evalAdded = miss.length;
      }
    } finally { lock.releaseLock(); }
    kscLog_(ss, 'kbiadd', 'insert', out.inserted + ' dòng Detail report: ' + miss.join(', '));
    try { var r6 = kscRunSource_(kscCtx_(ss), 'kbi', 'manual'); out.kbiSync = r6.msg; } catch (eS) { out.kbiSync = String(eS); }
    return out;
  }


  if (part === 'sheets') {                                           /* danh sách sheet + 4 dòng đầu của 1 file (id) — chỉ đọc */
    var fs = SpreadsheetApp.openById(String(p.id || kscThevId_('th_dent')));
    out.file = fs.getName(); out.url = fs.getUrl();
    out.sheets = fs.getSheets().map(function (s) {
      var lr = Math.min(s.getLastRow(), Number(p.n || 4)), lc = Math.min(s.getLastColumn(), 30);
      return { name: s.getName(), gid: s.getSheetId(), rows: s.getLastRow(), cols: s.getLastColumn(), hidden: s.isSheetHidden(),
        head: lr && lc ? s.getRange(1, 1, lr, lc).getValues().map(function (x) { return x.map(function (y) { return String(y == null ? '' : y).replace(/\s+/g, ' ').trim().slice(0, 30); }).join(' | ').replace(/( \| )+$/, ''); }) : [] };
    });
    try { var ev = kscThevSheet_(fs); out.eventSheet = ev ? ev.getName() : ''; } catch (e) {}
    return out;
  }

  if (part === 'crm') {
    var team = String(p.team || 'thaid'), link = null;
    kscLinks_(ss).forEach(function (l) { if (l.team === team) link = l; });
    if (!link) return { ok: false, error: 'no link ' + team };
    var css = SpreadsheetApp.openById(link.id), kt = kscCrmTab_(css, link);
    out.file = css.getName(); out.url = kscUrl_(css, kt); out.tab = kt.getName();
    var v = kt.getRange(1, 1, kt.getLastRow(), 41).getValues(), months = null;
    v.forEach(function (x) { if (String(x[0]).trim() === 'months') months = x.slice(8, 20); });
    out.months = months; out.rows = [];
    v.forEach(function (x, i) {
      var tg = String(x[0] || '').trim(); if (!/^kpi:/.test(tg)) return;
      out.rows.push({ r: i + 1, key: tg.slice(4), code: x[1], pic: x[2], name: String(x[3]).slice(0, 90), unit: x[4], w: r4(x[5]), agg: x[6],
        t: x.slice(8, 20).map(r4), a: x.slice(21, 33).map(r4), src: String(x[40] || '').slice(0, 260) });
    });
    return out;
  }
  return { ok: false, error: 'part = m5 | d3 | src | rule | kbi | crm | why | kbiadd' };
}
