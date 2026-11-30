/* ════════════════ RÀ SOÁT KPI NHÓM THÁI (chỉ đọc) — 30/11/2026 ════════════════
   Người dùng yêu cầu: liệt kê mọi KPI của nhân sự Thái (Surgical + Dental), mã nào đã tự động, nguồn nào, số tháng 11,
   mã tự động mà đang = 0 / trống thì vì sao; điểm hành vi (KBI) của Yong / Man chưa có.
   ?action=thAudit&key=<8 ký tự cuối ID file KPI>&part=<phần>[&full=2]
     · m5   — sheet 5. Member KPI Monthly: dòng của nhân sự Thái (kỳ 202609 · 202610 · 202611 · Q1 · FY68: Target · Actual · Weight · % · % x W) + dòng TOTAL
     · d3   — 3. Detail KPI: dòng mã KPI của nhân sự Thái (tên, Members involved, đơn vị, Agg, file tham chiếu, Target / Actual / loại ô theo tháng)
     · src  — nguồn tự động của từng mã (Script Property KSC_CODES / KSC_SOURCES / KSC_SRCINFO_*) + 3B. KPI Source Map + 5A trọng số
     · kbi  — file Key Behavioral Indicators Report: các sheet, dòng tiêu đề, PIC có trong Detail report theo tháng, danh sách chọn PIC,
              ô có tên nhân sự Thái ở các sheet khác
     · crm&team=thai|thaid — tab KPI của CRM Thái: mã · key · PIC · Target / Actual 12 tháng · nguồn
   Không ghi gì. */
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
    var per = KTA.PER.filter(function (k) { return P[k]; });
    out.cols = meta.map(function (i) { return hd[i]; }); out.per = per;
    out.rows = [];
    for (var r = 1; r < V.length; r++) {
      var x = V[r], txt = meta.map(function (i) { return String(x[i] || '').trim(); });
      var line = txt.join(' | ');
      if (!line.replace(/[\s|]/g, '') || !isTh(line)) continue;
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
  return { ok: false, error: 'part = m5 | d3 | src | rule | kbi | crm' };
}
