/* ════════════════════════════════════════════════════════════════════
   MMH KPI FY68  ·  KpiThaiEventsTab.gs                          v1.0 (02/12/2026)
   Tab "KPI" trong 2 file sự kiện của nhóm Thái — CÙNG BỐ CỤC tab KPI của các backend khác ("9. TARGET & KPI" của CRM,
   "KPI MKT Offline" / "KPI MKT Online" / "KPI Back Office" — kg8Build_ ở KpiGroupSheets.gs), bản tiếng Anh.
     · th_dent  "2. Thailand - Marketing Online and offline report FY68"  ⇒ Sui + Man (mọi mã KPI của 2 người)
     · th_surg  "4. Thailand - Surgical - Marketing Offline FY67-FY68"     ⇒ Dao + Miew
   Người dùng yêu cầu 02/12/2026 (Sui: "please recheck this link … every content should be counted not just the product content.
   The KPI can be confused if Ha san rechecks the KPI and this link does not match"): sheet KPI tự dựng trong file Dental (gid 680004)
   tính riêng bằng công thức (C17-07 chỉ Content Type = Product, C16-00 cộng cột Actual Participant, C14-00 không cộng buổi PRODUCT
   PRESENTATION…) ⇒ lệch file MMH KPI FY68. Nay tab "KPI" = ĐÚNG số của file KPI:
     · Target 12 tháng + Actual 12 tháng = 3. Detail KPI (sau khi KpiSyncCenter vừa ghi) · trọng số = 5. Member KPI Monthly (FY68 Weight)
     · PIC = người có mã KPI lấy số từ file sự kiện này (KSC_THEV.CODES), mỗi người đủ mọi mã của mình (doanh số F, CRM, KBI…)
     · Phần D = dữ liệu nguồn: sự kiện (tính / không tính, vào mã nào), buổi PRODUCT PRESENTATION của CRM, bài đăng online, bài test.
   Lần đầu ở file Dental: sheet "KPI" cũ (tự dựng) được sao lưu thành sheet ẨN "OLD · KPI (manual)", rồi ghi đè TẠI CHỖ (giữ gid ⇒ link
   cũ của Sui vẫn mở đúng tab). Công thức ở sheet khác trỏ "KPI!G12…S12" (C17-07 cũ: CALENDAR dòng "Product published vs KPI C17-07",
   DIRECTION dòng C17-07) được đổi sang ô Target C17-07 của bố cục mới + bỏ điều kiện Content Type = "Product" (KPI tính mọi bài).
   Tab được ghi lại: mỗi lượt đồng bộ nguồn th_dent / th_surg, và (≤ 1 lần / 10 phút) sau lượt Turnover / KBI / CRM Thái
   (kscThevTabSoon_) để số doanh số / KBI / CRM trong tab luôn bằng file KPI. Nội dung không đổi ⇒ chỉ cập nhật ô "Last sync".
   ════════════════════════════════════════════════════════════════════ */
var KTT = {
  TAB: 'KPI', OLD: 'OLD · KPI (manual)', LANG: 'en',
  TITLE: { th_dent: 'TARGETS & KPI — DENTAL THAILAND · T&E EVENTS · ONLINE CONTENT', th_surg: 'TARGETS & KPI — SURGICAL THAILAND · EVENTS' },
  COLOR: { th_dent: '#3A5CAA', th_surg: '#2E7D32' },
  /* cách tính bằng tiếng Anh (bản tiếng Việt: KSC_THEV.RULES) */
  RULE: {
    'C13-00' : 'Events of the Surgical event file (REPORT_EVENT) led by KOLs (KOL/PIC not "MMH …") + exhibitions (Exhibition, Booth activity) · by Month · Action Status = As planned / Additional / Change schedule.',
    'C11-01' : 'Events of the Surgical event file led by MMH members (KOL/PIC = "MMH …", not exhibitions) · by Month · Action Status = As planned / Additional / Change schedule.',
    'C11-01a': 'Same as C11-01, only events whose Target product contains Manipler.',
    'C14-00' : 'Counted events of T&E REPORT (KOL / MMH / exhibition — duplicate rows counted once) · by Month · Action Status = As planned / Additional / Change schedule · + PRODUCT PRESENTATION sessions of CRM Dental Thailand (Actual > 0, date ≤ today) not on the same day as an event.',
    'C11-02' : 'T&E REPORT events with KPI Event Type = "T&E by MMH …" (or KOL/PIC = an MMH member) + every event with KOL/PIC = Man (incl. exhibitions) · Action Status counted · by Month · + PRODUCT PRESENTATION sessions of CRM Dental Thailand not on the same day as an event.',
    'C16-00' : 'Number of rows in sheet T&E Participant with Checked customer (1 row = 1 participant), by the Month column of the list.',
    'C17-07' : 'Number of rows in sheet ONLINE REPORT with Actual on-air (date ≤ today) — EVERY content type (Event · Product · Seasonal …), by the month of Actual on-air.',
    'C11-03' : 'Σ reps passed ÷ Σ reps tested (T&E REPORT · Product test columns), rows from September up to the month (cumulative) · months without a test stay empty.'
  },
  OTHER: function (code, ref) {
    if (/^F/.test(code)) return 'MMH Turnover Report ▸ SUM TURNOVER (USD, cumulative from September) — KPI file.';
    if (/^L3-/.test(code)) return 'Key Behavioural Indicators Report (100 + bonus − penalty points of the month) — KPI file.';
    if (/^(C2|C4)-/.test(code)) return 'CRM Thailand ▸ tab TARGET & KPI (counted from CUSTOMER TASK / NEW ACCOUNT & SKU / ACCOUNT TRACKING) — KPI file.';
    return ref ? 'Reference: ' + ref + ' — KPI file.' : 'Number of the KPI file (3. Detail KPI).';
  },
  SOON_SEC: 600
};

/* PIC của file + mọi mã của từng PIC (5. Member KPI Monthly) ⇒ [{pic, role, rows:[item]}] */
function kttPics_(ctx, src, months) {
  var L = ctx.L, d = rkvData_(), fyIdx = d.periods.indexOf(L.fy), mine = {};
  Object.keys(KSC_THEV.CODES).forEach(function (c) { if (KSC_THEV.CODES[c][0] === src) mine[c] = 1; });
  var order = [], by = {};
  d.rows.forEach(function (r) { if (mine[r.code] && order.indexOf(r.member) < 0) order.push(r.member); });
  var refC = null; Object.keys(L.H).forEach(function (k) { if (refC == null && /^reference file/.test(k)) refC = L.H[k]; });
  order.forEach(function (m) {
    var st = d.staff[m] || {};
    by[m] = { pic: m, role: st.title || st.role || '', rows: [] };
    d.rows.forEach(function (r) {
      if (r.member !== m) return;
      var w = fyIdx >= 0 && r.v[fyIdx] ? r.v[fyIdx][2] : null;
      var ref = L.rows[r.code] != null && refC != null ? String(L.V[L.rows[r.code]][refC] || '').trim() : '';
      var it = kg8Item_(L, r.code, ctx.curYm, months, { w: w, src: KTT.RULE[r.code] || KTT.OTHER(r.code, ref) });
      if (!it.name) it.name = r.name;
      by[m].rows.push(it);
    });
  });
  return order.map(function (m) { return by[m]; }).filter(function (p) { return p.rows.length; });
}

/* sheet "KPI" tự dựng cũ (không phải bố cục kg8) ⇒ sao lưu thành sheet ẩn, trả true nếu vừa đổi bố cục */
function kttBackupOld_(ss) {
  var sh = ss.getSheetByName(KTT.TAB); if (!sh) return false;
  var a1 = ''; try { a1 = String(sh.getRange(1, 1).getValue()); } catch (e) {}
  if (a1 === KG8_LAYOUT) return false;
  if (!ss.getSheetByName(KTT.OLD) && sh.getLastRow() > 0) {
    var cp = sh.copyTo(ss); cp.setName(KTT.OLD);
    try { cp.hideSheet(); } catch (e) {}
  }
  return true;
}

/* đổi tham chiếu KPI!<cột>12 (C17-07 cũ của sheet tự dựng: G = FY, H…S = 09…08) ở các sheet khác sang ô Target C17-07 mới,
   và bỏ điều kiện Content Type = "Product" ở các dòng / cột đó (C17-07 = mọi bài đăng) */
function kttFixRefs_(ss, sh) {
  var lr = sh.getLastRow(), V = sh.getRange(1, 1, lr, KG8.NC).getValues(), row = 0;
  for (var i = 0; i < V.length && !row; i++) if (String(V[i][0]) === 'kpi:C17-07') row = i + 1;
  if (!row) return { fixed: 0 };
  var map = { G: kg8Col_(KG8.tFY) }; 'HIJKLMNOPQRS'.split('').forEach(function (c, k) { map[c] = kg8Col_(KG8.t0 + k); });
  var noProd = function (f) {
    return f.replace(/,\s*'ONLINE REPORT'!\$E\$7:\$E\$306\s*,\s*"Product"/g, '').replace(/'ONLINE REPORT'!\$E\$7:\$E\$306\s*=\s*"Product"\s*,\s*/g, '');
  };
  var n = 0, notes = [];
  ss.getSheets().forEach(function (s) {
    if (s.getSheetId() === sh.getSheetId() || s.getName() === KTT.OLD) return;
    var r0 = s.getLastRow(), c0 = s.getLastColumn(); if (r0 < 1 || c0 < 1) return;
    var rg = s.getRange(1, 1, r0, c0), F = rg.getFormulas(), T = rg.getDisplayValues(), rows = {}, cols = {};
    F.forEach(function (r, ri) { r.forEach(function (f, ci) { if (/\bKPI!\$?[G-S]\$?12\b/.test(f)) rows[ri] = 1; }); });
    /* cột "Product published" ngay cạnh cột "Product target (C17-07)" (DIRECTION) */
    T.forEach(function (r, ri) { r.forEach(function (t, ci) { if (/^product target \(c17-07\)$/i.test(String(t).trim()) && /^product published$/i.test(String(r[ci + 1] || '').trim())) cols[ci + 1] = ri; }); });
    if (!Object.keys(rows).length && !Object.keys(cols).length) return;
    F.forEach(function (r, ri) {
      r.forEach(function (f, ci) {
        if (!f) return;
        var g = f;
        if (rows[ri]) g = noProd(g.replace(/\bKPI!(\$?)([G-S])(\$?)12\b/g, function (m, d1, c, d2) { return 'KPI!' + d1 + map[c] + d2 + row; }));
        else if (cols[ci] != null && ri > cols[ci]) g = noProd(g);
        if (g !== f) { s.getRange(ri + 1, ci + 1).setFormula(g); n++; }
      });
      /* nhãn chữ trên cùng dòng: "Product published vs KPI C17-07" / "Product content published (C17-07)" */
      if (rows[ri]) r.forEach(function (f, ci) {
        var t = String(T[ri][ci] || ''); if (f || !/product (content )?published/i.test(t)) return;
        s.getRange(ri + 1, ci + 1).setValue(t.replace(/product (content )?published/i, 'Online posts published (all types)')); notes.push(s.getName() + '!' + kg8Col_(ci + 1) + (ri + 1));
      });
    });
    Object.keys(cols).forEach(function (ci) {
      var hr = cols[ci] + 1;
      try { s.getRange(hr, +ci).setValue('Target C17-07 (all posts)'); s.getRange(hr, +ci + 1).setValue('Posts published (all types)'); } catch (e) {}
    });
  });
  return { fixed: n, labels: notes };
}

/* dựng + ghi tab "KPI" của 1 file sự kiện Thái */
function kscThevTab_(ctx, src, ss, X, more, force) {
  more = more || {};
  var L = ctx.L, cur = ctx.curYm, months = kg8Months_(L), fyM = {}; months.forEach(function (m) { fyM[m] = 1; });
  var pics = kttPics_(ctx, src, months);
  var items = []; pics.forEach(function (p) { p.rows.forEach(function (it) { if (!items.some(function (x) { return x.code === it.code; })) items.push(it); }); });
  var first = kttBackupOld_(ss), extra = [], KIND = { kol: 'KOL', mmh: 'MMH', exh: 'Exhibition' };
  var dent = src === 'th_dent', PL = dent ? kscThevPlist_(ss) : null, byEv = {};
  if (PL) PL.rows.forEach(function (x) { var k = kscNorm_(x.ev); byEv[k] = (byEv[k] || 0) + 1; });
  var evRows = (X.rows || []).filter(function (e) { return fyM[e.ym]; }).sort(function (a, b) { return a.ym - b.ym || a.row - b.row; }).map(function (e) {
    var codes = [], note = '';
    if (e.ym > cur) note = 'Month not reached';
    else if (e.dupOf) note = 'Duplicate of row ' + e.dupOf + ' — counted once';
    else if (!e.counted) note = 'Not counted (Action Status = ' + (e.status || 'empty') + ')';
    else Object.keys(KSC_THEV.CODES).forEach(function (c) { var x = KSC_THEV.CODES[c]; if (x[0] === src && x[1] && !(x[2] || {}).sum && !(x[2] || {}).plist && x[1](e)) codes.push(c); });
    var v = [e.ym, kscMoffDate_(e.date, e.ym), String(e.name || '').trim() || '(no name)', e.kpiType || '', e.type, e.kol, e.status, KIND[e.kind] || e.kind];
    if (dent) v.push(byEv[kscNorm_(e.name)] || 0);
    v.push(codes.join(', '), note, e.row);
    var o = { v: v, tone: {} }; o.tone[dent ? 9 : 8] = codes.length ? 'ok' : 'no';
    return o;
  });
  extra.push({ title: 'Events in ' + L.fy + ' (' + X.sheet.getName() + ') · column "Counted in" = the KPI codes the event is added to', empty: '(no event in ' + L.fy + ')',
    head: ['Month', 'Date', 'Event name', 'KPI Event Type', 'Type of event', 'KOL / PIC', 'Action Status', 'Led by'].concat(dent ? ['Checked participants (T&E Participant)'] : []).concat(['Counted in', 'Note', 'Row']),
    rows: evRows });
  if (dent) {
    var PR = more.pr || { rows: [] }, only = {}; (more.presOnly || []).forEach(function (x) { only[x.row] = 1; });
    extra.push({ title: 'PRODUCT PRESENTATION sessions of CRM Dental Thailand (Actual > 0, date ≤ today) · counted in C14-00 and C11-02 when not on the same day as an event',
      empty: PR.err ? '⚠ ' + PR.err : '(no session)',
      head: ['Month', 'Date', 'Account', 'PIC', 'Actual participants', 'Counted?', 'Row'],
      rows: (PR.rows || []).filter(function (x) { return fyM[x.ym]; }).map(function (x) {
        return { v: [x.ym, x.day, x.acc, x.pic, x.actual, only[x.row] ? 'Yes · C14-00, C11-02' : 'No — same day as an event', x.row], tone: { 5: only[x.row] ? 'ok' : 'no' } };
      }) });
    var CT = more.ct || { all: [], rows: [] }, okRow = {}; (CT.rows || []).forEach(function (x) { okRow[x.row] = 1; });
    extra.push({ title: 'Online posts (' + (CT.sheet ? CT.sheet.getName() : 'ONLINE REPORT') + ') · C17-07 counts every content type with Actual on-air ≤ today',
      empty: CT.err ? '⚠ ' + CT.err : '(no post)',
      head: ['Month', 'Actual on-air', 'Content Type', 'Topic', 'Page', 'Status', 'Post link?', 'Counted in C17-07?', 'Row'],
      rows: (CT.all || []).filter(function (x) { return fyM[x.ym]; }).map(function (x) {
        return { v: [x.ym, x.day, x.type, x.title, x.channel, x.status, x.link ? 'Yes' : '', okRow[x.row] ? 'Yes' : 'No', x.row], tone: { 7: okRow[x.row] ? 'ok' : 'no' } };
      }) });
    var tests = (X.rows || []).filter(function (e) { return fyM[e.ym] && e.tested > 0; });
    if (tests.length) extra.push({ title: 'Product knowledge tests (T&E REPORT · reps tested / passed) ⇒ C11-03 (cumulative pass rate)',
      head: ['Month', 'Date', 'Event name', 'Reps tested', 'Reps passed', 'Row'],
      rows: tests.map(function (e) { return { v: [e.ym, kscMoffDate_(e.date, e.ym), e.name, e.tested, Math.min(e.passed, e.tested), e.row] }; }) });
  }
  var res = kg8Render_(ss, KTT.TAB, {
    lang: KTT.LANG, title: KTT.TITLE[src], fy: L.fy, months: months, kpiUrl: kg8KpiUrl_(ctx),
    guide: 'Each row = 1 KPI code of the PIC, the SAME numbers as the MMH KPI file ' + L.fy + ' (3. Detail KPI · weights 5. Member KPI Monthly). ' +
      'Actual of the event / online codes is counted by the KPI Sync Center from this file (see Part D); sales (F…), CRM codes and KBI come from their own sources. Do not type here.',
    srcText: ss.getName() + ' ▸ ' + X.sheet.getName() + (dent ? ' · T&E Participant · ONLINE REPORT · CRM PRODUCT PRESENTATION' : '') + ' ⇒ KPI Sync Center ⇒ MMH KPI file (3. Detail KPI) ⇒ this tab',
    pics: pics, groups: kg8Groups_(L, items), extra: extra
  }, { key: 'thev_' + src + '_' + ss.getId(), force: force || first, tabColor: KTT.COLOR[src], index: 0 });
  if (first && dent) { try { res.refs = kttFixRefs_(ss, ss.getSheetByName(KTT.TAB)); } catch (eR) { res.refs = { err: String(eR && eR.message || eR) }; } }
  if (first) res.backup = KTT.OLD;
  return res;
}

/* đọc lại file sự kiện + ghi tab (không ghi file KPI) — dùng sau lượt Turnover / KBI / CRM Thái */
function kscThevTabRun_(ctx, src, force) {
  var ss = SpreadsheetApp.openById(kscThevId_(src)), X = kscThevRead_(ss);
  if (X.err) return { tab: KTT.TAB, changed: false, err: X.err };
  var more = {};
  if (src === 'th_dent') {
    try { more.pr = kscThevPres_(ctx); } catch (eP) { more.pr = { err: String(eP && eP.message || eP), rows: [] }; }
    more.presOnly = kscThevPresOnly_(more.pr.rows || [], X.rows);
    try { more.ct = kscThevContent_(ss); } catch (eC) { more.ct = { err: String(eC && eC.message || eC), rows: [], all: [] }; }
  }
  return kscThevTab_(ctx, src, ss, X, more, force);
}
/* sau lượt đồng bộ nguồn khác (doanh số / KBI / CRM Thái): ghi lại tab KPI của file sự kiện liên quan, ≤ 1 lần / 10 phút / file */
function kscThevTabSoon_(ctx, trig) {
  var srcs = trig === 'crm:thaid' ? ['th_dent'] : trig === 'crm:thai' ? ['th_surg'] : ['th_dent', 'th_surg'], C = CacheService.getScriptCache(), out = [];
  srcs.forEach(function (s) {
    if (C.get('ktt_soon_' + s)) return;
    C.put('ktt_soon_' + s, '1', KTT.SOON_SEC);
    try { var r = kscThevTabRun_(ctx, s, false); out.push(s + ':' + (r.changed ? 'updated' : 'same')); } catch (e) { out.push(s + ': ⚠ ' + (e && e.message || e)); }
  });
  return out;
}

/* ?action=thevTab&key=<8 ký tự cuối ID file KPI>&src=th_dent|th_surg&op=dry|run — dry: PIC + mã + trọng số + số tháng (chỉ đọc) · run: ghi tab ngay */
function kttApi_(p) {
  var KEY = '1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0';
  if (String(p.key || '') !== KEY.slice(-8)) return { ok: false, error: 'key' };
  var ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(KEY), ctx = kscCtx_(ss), src = p.src === 'th_surg' ? 'th_surg' : 'th_dent';
  if (String(p.op || 'dry') === 'run') {
    var lock = LockService.getScriptLock(); try { lock.waitLock(20000); } catch (e) { return { ok: false, error: 'busy' }; }
    try { var r = kscThevTabRun_(ctx, src, true); return { ok: true, src: src, res: r }; } finally { lock.releaseLock(); }
  }
  var months = kg8Months_(ctx.L), pics = kttPics_(ctx, src, months);
  return { ok: true, src: src, months: months, pics: pics.map(function (pp) {
    return { pic: pp.pic, role: pp.role, rows: pp.rows.map(function (it) { return { code: it.code, name: it.name, w: it.w, agg: it.agg, t: it.t.slice(0, 4), a: it.a.slice(0, 4), src: String(it.src).slice(0, 80) }; }) };
  }) };
}
