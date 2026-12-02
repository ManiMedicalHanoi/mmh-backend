/* ════════════════════════════════════════════════════════════════════
   MMH KPI FY68  ·  KpiThaiEvents.gs                              v1.5 (30/11/2026)
   NGUỒN 9 · SỰ KIỆN THÁI LAN — đọc thẳng sheet REPORT_EVENT của 2 file sự kiện nhóm Thái
   (thay "KPI Hub" cũ: code đếm sự kiện Thái không còn trong project ⇒ C11 / C13 trống từ đầu FY68).
   ────────────────────────────────────────────────────────────────────
   File (cùng Shared Drive với file KPI ⇒ tài khoản chạy KpiSyncCenter đọc được, không cần cấp quyền mới):
     · th_surg  "4. Thailand - Surgical - Marketing Offline FY67-FY68"  ⇒ C13-00 · C11-01 (Dao) · C11-01a (Miew)
     · th_dent  "2. Thailand - Dental Event Report FY67"                ⇒ C14-00 (Sui) · C11-02 (Man)
     Đổi file: Script Property KSC_ID_THS / KSC_ID_THD.
   RULE (4. Rule nhóm 7 + 4B. Event Definitions + 3B. KPI Source Map — người dùng xác nhận 29/10/2026):
     · Phân loại theo NGƯỜI DẪN nội dung (cột KOL/PIC), mỗi sự kiện 1 loại, tính 1 lần:
         Type of event có Exhibition / Booth   ⇒ Triển lãm
         KOL/PIC bắt đầu bằng "MMH"            ⇒ Thành viên MMH dẫn
         còn lại (Dr. …)                        ⇒ KOL dẫn
     · Chỉ tính Action Status = As planned / Additional / Change schedule · theo cột Month.
     · Surgical: C13-00 = KOL + Triển lãm · C11-01 = MMH dẫn · C11-01a = MMH dẫn và Target product có "Manipler".
     · Dental:   C14-00 = mọi sự kiện (KOL + MMH + Triển lãm) · C11-02 = MMH dẫn.
   Ghi vào cột "<tháng> Actual" của 3. Detail KPI (tháng đã tới), tab KPI của CRM Thái tự nhận lại số (dòng event_hub).
   v1.1 (11/11/2026 — file KPI Dental Thailand của Owen san, họp 04/11/2026, chị Nguyen Ha yêu cầu áp dụng):
     · C11-02 (Man) = sự kiện MMH dẫn ở file sự kiện + buổi PRODUCT PRESENTATION của CRM Dental Thái (Actual > 0, ngày ≤ hôm nay)
       KHÔNG trùng ngày với 1 sự kiện của file sự kiện (trùng ngày ⇒ cùng 1 buổi, tính 1 lần).
     · C14-00 (Sui) = mọi sự kiện của file sự kiện + các buổi PRODUCT PRESENTATION không trùng ngày ("these events also count in C14-00").
     · C16-00 (Sui, thay "New product categories") = tổng cột Actual Participant của các sự kiện được tính (rule tạm, chờ xác nhận).
   v1.2 (27/11/2026 — Sui email 26/11, đã thống nhất với Owen san): C17-07 (Sui) = số bài đăng online ở sheet ONLINE CONTENT của file
     sự kiện Dental (backend thai-dental-mkt ▸ EV_Content.gs tạo sheet): dòng Status = Published + có link (http…), theo tháng của Date posted,
     ngày ≤ hôm nay; MỌI loại nội dung (KSC_THEV.CONTENT.SCOPE = 'all'; 'product' = chỉ Content type = Product). Chỉ ghi từ tháng đầu tiên
     có dòng trong sheet (sheet trống ⇒ không ghi, giữ ô nhập tay).
   v1.4 (30/11/2026 — người dùng gửi bố cục mới của file Dental "2. Thailand - Marketing Online and offline report FY68"):
     · Sự kiện đọc sheet "T&E REPORT" (ưu tiên, rồi REPORT_EVENT). Có cột "KPI Event Type (FY68 definition)" ⇒ phân loại theo cột đó
       (Exhibition ⇒ triển lãm · "T&E by MMH …" ⇒ MMH dẫn · "T&E by KOLs …" ⇒ KOL); ô trống ⇒ như cũ (Type of event + KOL/PIC).
       KOL/PIC = tên thành viên nhóm (Man, Sui, Yong… — KSC_THEV.MMH_PEOPLE) cũng là MMH dẫn (trước chỉ nhận "MMH …").
     · C11-02 (Man): sự kiện MMH dẫn + MỌI sự kiện có KOL/PIC là "Man" (kể cả triển lãm: Man giới thiệu sản phẩm ở sự kiện đó —
       người dùng yêu cầu 30/11/2026) + buổi PRODUCT PRESENTATION của CRM như v1.1.
     · C16-00: cột Actual Participant của T&E REPORT (= số khách ở sheet "T&E Participant" có Checked customer, công thức của file).
     · Dòng trùng (cùng Date + KPI Event Type + Target product, Action Status được tính) ⇒ tính 1 lần (kscThevRead_).
     · C17-07: sheet "ONLINE REPORT" (tiêu đề dòng 5, dữ liệu từ dòng 7) — dòng có Actual on-air (ngày ≤ hôm nay), Content Type = Product
       (đúng logic "PRODUCT POSTS PUBLISHED (KPI C17-07)" của file), theo tháng của Actual on-air. Đổi phạm vi: Script Property
       KSC_THD_C1707 = all (mọi loại bài) | product. Bật lại đếm tự động (CONTENT.ON = true). Sheet ONLINE CONTENT cũ vẫn đọc được.
   v1.5 (30/11/2026 — người dùng chốt):
     · C17-07 = MỌI loại bài đăng (như chốt 27/11: 6 bài / tháng) ⇒ SCOPE 'all' (ONLINE REPORT, có Actual on-air).
     · C11-03 (Man) chuyển hẳn sang file sự kiện: T&E REPORT cột "Product test · reps tested" (AG) / "reps passed" (AH) —
       Σ passed ÷ Σ tested của các dòng FY từ tháng 09 đến hết tháng (lũy kế, Agg LAST); tháng chưa có bài test ⇒ để trống.
       CRM Dental Thái không tự tính nữa (dòng C11-03 của tab KPI CRM nhận số từ file KPI).
     · C16-00 (30/11/2026, người dùng: số Actual Participant gõ tay lên tới hàng trăm, không đúng) = ĐẾM DÒNG sheet "T&E Participant":
       dòng có Checked customer (cột D, tự điền khi đủ tên + SĐT), theo cột Month của danh sách. Không có sheet ⇒ như cũ (tổng Actual Participant).
   v1.6 (02/12/2026 — Sui: sheet KPI trong file Dental không khớp file KPI): mỗi lượt ghi thêm tab "KPI" của file sự kiện theo bố cục chung
     (kg8, tiếng Anh) = đúng số file KPI — KpiThaiEventsTab.gs. Không đổi cách đếm.
   ════════════════════════════════════════════════════════════════════ */
var KSC_THEV = {
  SHEET     : 'REPORT_EVENT',
  SHEETS    : ['T&E REPORT', 'REPORT_EVENT'],
  /* tên thành viên MMH Thái: KOL/PIC là 1 trong các tên này ⇒ MMH dẫn (so nguyên từ) */
  MMH_PEOPLE: ['man', 'sui', 'yong', 'dao', 'owen', 'miew'],
  MAN_RE    : /(^|[^a-z])man([^a-z]|$)/,
  OK_STATUS : ['as planned', 'additional', 'change schedule'],
  EXHIBIT_RE: /exhibit|booth/,
  MMH_RE    : /^mmh([\s_\-.:]|$)/,
  FILES: {
    th_surg: { id: '1s6ny0CSsF0WECR_8Zu41eU2kCFrmYHYbEa3GIWSbO1M', prop: 'KSC_ID_THS', label: 'Sự kiện Surgical Thái' },
    th_dent: { id: '12GnjS0esEOfW3_uWTrTwe0AQgOtAVsIuqDiSSCea308', prop: 'KSC_ID_THD', label: 'Sự kiện Dental Thái' }
  },
  /* mã KPI ⇒ [nguồn, điều kiện] */
  CODES: {
    'C13-00' : ['th_surg', function (e) { return e.kind !== 'mmh'; }],
    'C11-01' : ['th_surg', function (e) { return e.kind === 'mmh'; }],
    'C11-01a': ['th_surg', function (e) { return e.kind === 'mmh' && /manipler/.test(e.prodKey); }],
    'C14-00' : ['th_dent', function (e) { return true; }, { pres: true }],
    'C11-02' : ['th_dent', function (e) { return e.kind === 'mmh' || e.man; }, { pres: true }],
    'C16-00' : ['th_dent', function (e) { return true; }, { sum: 'pp', plist: true }],
    'C17-07' : ['th_dent', null, { content: true }],
    'C11-03' : ['th_dent', null, { test: true }]
  },
  RULES: {
    'C13-00' : 'Số sự kiện Surgical Thái do KOL dẫn (cột KOL/PIC không phải "MMH …") cộng triển lãm (Exhibition, Booth activity) · REPORT_EVENT theo Month · Action Status = As planned / Additional / Change schedule.',
    'C11-01' : 'Số sự kiện Surgical Thái do thành viên MMH dẫn (cột KOL/PIC = "MMH …", không phải triển lãm) · REPORT_EVENT theo Month · Action Status = As planned / Additional / Change schedule.',
    'C11-01a': 'Như C11-01, chỉ sự kiện có Target product chứa Manipler.',
    'C14-00' : 'Số sự kiện Dental Thái (KOL dẫn, MMH dẫn và triển lãm) · REPORT_EVENT theo Month · Action Status = As planned / Additional / Change schedule · cộng các buổi PRODUCT PRESENTATION của CRM Dental Thái (Actual > 0) không trùng ngày với sự kiện nào của file sự kiện.',
    'C11-02' : 'Buổi giới thiệu sản phẩm / demo / case demo do thành viên MMH dẫn: sự kiện T&E REPORT có KPI Event Type = "T&E by MMH …" (hoặc KOL/PIC là thành viên MMH) + mọi sự kiện có KOL/PIC là Man (kể cả triển lãm — Man giới thiệu sản phẩm) · Action Status = As planned / Additional / Change schedule · cộng buổi PRODUCT PRESENTATION của CRM Dental Thái (Actual > 0, ngày ≤ hôm nay) không trùng ngày với sự kiện của file sự kiện · theo Month.',
    'C16-00' : 'Số người tham dự sự kiện T&E Dental Thái = số dòng ở sheet T&E Participant có Checked customer (1 dòng = 1 người tham dự), theo cột Month của danh sách.',
    'C17-07' : 'Số bài đăng online của Dental Thái = số dòng ở sheet ONLINE REPORT có Actual on-air (ngày ≤ hôm nay), MỌI loại nội dung (Event · Product · Seasonal…), theo tháng của Actual on-air · mục tiêu 6 bài / tháng (chốt 27/11/2026).',
    'C11-03' : 'Tỉ lệ đạt bài kiểm tra kiến thức sản phẩm của sales NPP = Σ số người đạt (Product test · reps passed) ÷ Σ số người làm bài (reps tested) ở T&E REPORT, các dòng từ đầu FY đến hết tháng (lũy kế) · tháng chưa có bài test để trống.'
  },
  /* v1.2 — sheet ONLINE CONTENT của file sự kiện Dental (EV_Content.gs của thai-dental-mkt) */
  CONTENT: { sheet: 'ONLINE CONTENT', SHEETS: ['ONLINE REPORT', 'ONLINE CONTENT'], SCOPE: 'all', ON: true },   /* v1.5 — ONLINE REPORT, mọi loại bài (Script Property KSC_THD_C1707 = product ⇒ chỉ Product) */
  /* v1.1 — buổi PRODUCT PRESENTATION của CRM Dental Thái (cột cố định B…M: No · Account · PIC · Province · Area · FY · Month · Day · Folder · Review · Target · Actual) */
  PRES: { team: 'thaid', sheet: 'PRODUCT PRESENTATION', row0: 4, col0: 2, n: 12 }
};
function kscThevId_(src) {
  var f = KSC_THEV.FILES[src], v = '';
  try { v = PropertiesService.getScriptProperties().getProperty(f.prop) || ''; } catch (e) {}
  return v || f.id;
}
/* ngày bắt đầu của 1 sự kiện (Date · 20261007 · "20261021-23" · dd/MM/yyyy) ⇒ yyyy-MM-dd */
function kscThevDay_(v) {
  if (kscIsDate_(v) && !isNaN(v.getTime())) return Utilities.formatDate(v, KSC.TZ, 'yyyy-MM-dd');
  var s = String(v == null ? '' : v).trim(), m;
  if ((m = /^(\d{4})(\d{2})(\d{2})/.exec(s.replace(/\.0+$/, '')))) return m[1] + '-' + m[2] + '-' + m[3];
  if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(s))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
  return '';
}
/* v1.1 — buổi PRODUCT PRESENTATION của CRM Dental Thái: đã diễn ra (ngày ≤ hôm nay) và có Actual > 0 */
function kscThevPres_(ctx) {
  var P = KSC_THEV.PRES, link = null, today = Utilities.formatDate(new Date(), KSC.TZ, 'yyyy-MM-dd');
  kscLinks_(ctx.ss).forEach(function (l) { if (l.team === P.team) link = l; });
  if (!link || !link.id) return { err: 'chưa có link file CRM ' + P.team, rows: [] };
  var css = SpreadsheetApp.openById(link.id), sh = css.getSheetByName(P.sheet);
  if (!sh) return { err: 'file CRM không có sheet ' + P.sheet, rows: [] };
  var lr = sh.getLastRow(); if (lr < P.row0) return { rows: [], url: kscUrl_(css, sh) };
  var V = sh.getRange(P.row0, P.col0, lr - P.row0 + 1, P.n).getValues(), out = [];
  V.forEach(function (x, i) {
    var acc = String(x[1] || '').trim(); if (!acc) return;
    var day = kscThevDay_(x[7]), ym = kscYm_(null, x[6]) || (day ? Number(day.slice(0, 4) + day.slice(5, 7)) : 0);
    var act = kscNum_(x[11]) || 0;
    if (!ym || (day && day > today) || !(act > 0)) return;
    out.push({ row: P.row0 + i, ym: ym, day: day, acc: acc.split('/')[0].trim(), pic: String(x[2] || '').trim(), actual: act });
  });
  var url = ''; try { url = kscUrl_(css, sh); } catch (e) {}
  return { rows: out, url: url, file: css.getName() };
}
/* buổi PRODUCT PRESENTATION không trùng ngày với sự kiện được tính nào của file sự kiện (trùng ngày ⇒ cùng 1 buổi, đã tính ở file sự kiện) */
function kscThevPresOnly_(pres, events) {
  var days = {}; events.forEach(function (e) { if (e.counted) { var d = kscThevDay_(e.date); if (d) days[d] = 1; } });
  return pres.filter(function (x) { return !(x.day && days[x.day]); });
}
/* v1.2 — bài đăng online (sheet ONLINE CONTENT): Published + link, ngày ≤ hôm nay */
function kscThevContent_(ss) {
  var C = KSC_THEV.CONTENT, sh = null, today = Utilities.formatDate(new Date(), KSC.TZ, 'yyyy-MM-dd'), scope = C.SCOPE;
  try { var sp = String(PropertiesService.getScriptProperties().getProperty('KSC_THD_C1707') || '').toLowerCase(); if (sp === 'all' || sp === 'product') scope = sp; } catch (e) {}
  (C.SHEETS || [C.sheet]).forEach(function (n) { if (!sh) sh = ss.getSheetByName(n); });
  if (!sh) return { err: 'file chưa có sheet "' + (C.SHEETS || [C.sheet]).join('" / "') + '"', rows: [], all: [] };
  var lr = sh.getLastRow(); if (lr < 2) return { rows: [], all: [], sheet: sh };
  var V = sh.getRange(1, 1, lr, Math.min(Math.max(sh.getLastColumn(), 9), 30)).getValues(), hr = -1, H = {};
  for (var i = 0; i < Math.min(8, V.length) && hr < 0; i++) {
    var h = V[i].map(kscNorm_);
    var oldH = h.indexOf('date posted') >= 0 && h.indexOf('link') >= 0, newH = h.indexOf('actual on-air') >= 0 && h.indexOf('content type') >= 0;
    if (oldH || newH) { hr = i; h.forEach(function (x, k) { if (x && H[x] == null) H[x] = k; }); }
  }
  if (hr < 0) return { err: 'sheet "' + sh.getName() + '" không có dòng tiêu đề (Actual on-air + Content Type, hoặc Date posted + Link)', rows: [], all: [] };
  var isNew = H['actual on-air'] != null;
  function g(x, n) { return H[n] == null ? '' : x[H[n]]; }
  var all = [], rows = [];
  for (var r = hr + 1; r < V.length; r++) {
    var x = V[r], d = isNew ? g(x, 'actual on-air') : g(x, 'date posted'), link = String(g(x, isNew ? 'post link' : 'link') || '').trim(),
        title = String(isNew ? (g(x, 'topic') || g(x, 'event (from t&e report) / campaign')) : g(x, 'title / topic') || '').trim(),
        type = String(g(x, 'content type') || '').trim();
    if (!d && !link && !title && !type) continue;
    if (/^(auto|input|select)/i.test(String(g(x, 'content type') || '')) && !kscIsDate_(d)) continue;   /* dòng hướng dẫn */
    var day = kscThevDay_(d), ym = day ? Number(day.slice(0, 4) + day.slice(5, 7)) : 0;
    var st = kscNorm_(g(x, isNew ? 'status (auto)' : 'status'));
    var o = { row: r + 1, ym: ym, day: day, title: title, link: link, channel: String(g(x, isNew ? 'page' : 'channel') || '').trim(),
              type: type, status: st };
    all.push(o);
    if (!ym || day > today) continue;
    if (isNew) { if (/^(overdue|scheduled|date tbc)$/.test(st)) continue; }                   /* có Actual on-air = đã đăng */
    else if (st !== 'published' || !/^https?:\/\//i.test(link)) continue;
    if (scope === 'product' && kscNorm_(type) !== 'product') continue;
    rows.push(o);
  }
  return { rows: rows, all: all, sheet: sh, scope: scope };
}
/* v1.5 — C16-00: danh sách người tham dự (sheet T&E Participant): dòng có Checked customer, theo Month */
function kscThevPlist_(ss) {
  var sh = ss.getSheetByName('T&E Participant'); if (!sh) return null;
  var lr = sh.getLastRow(); if (lr < 3) return { rows: [], sheet: sh };
  var V = sh.getRange(1, 1, lr, Math.min(sh.getLastColumn(), 30)).getValues(), hr = -1, H = {};
  for (var i = 0; i < 6 && hr < 0; i++) { var h = V[i].map(kscNorm_); if (h.indexOf('checked customer') >= 0 && h.indexOf('month') >= 0) { hr = i; h.forEach(function (x, k) { if (x && H[x] == null) H[x] = k; }); } }
  if (hr < 0) return null;
  var cE = null; Object.keys(H).forEach(function (x) { if (cE == null && /^event name/.test(x)) cE = H[x]; });
  var out = [];
  for (var r = hr + 1; r < lr; r++) {
    var x = V[r], ck = String(x[H['checked customer']] || '').trim(); if (!ck || /^(auto|input)/i.test(ck)) continue;
    var ym = kscYm_(null, x[H['month']]); if (!ym) continue;
    out.push({ row: r + 1, ym: ym, ev: cE == null ? '' : String(x[cE] || '').trim() });
  }
  return { rows: out, sheet: sh };
}
function kscThevKind_(typeKey, kolKey, kpiKey) {
  /* v1.4 — cột "KPI Event Type (FY68 definition)" (4B. Event Definitions) quyết định khi có */
  if (kpiKey) {
    if (/^exhibit/.test(kpiKey)) return 'exh';
    if (/^t&e by mmh/.test(kpiKey)) return 'mmh';
    if (/^t&e by kol/.test(kpiKey)) return 'kol';
  }
  if (KSC_THEV.EXHIBIT_RE.test(typeKey)) return 'exh';
  if (KSC_THEV.MMH_RE.test(kolKey)) return 'mmh';
  if (!/^dr\.?\s?/.test(kolKey) && KSC_THEV.MMH_PEOPLE.some(function (n) { return new RegExp('(^|[^a-z])' + n + '([^a-z]|$)').test(kolKey); })) return 'mmh';
  return 'kol';
}
/* đọc REPORT_EVENT: mọi dòng có Month, kèm loại + có được tính không */
/* v1.3 (30/11/2026): file sự kiện Dental Thái đổi tên + đổi tên sheet ("2. Thailand - Marketing Online and offline report FY68" — không còn
   sheet REPORT_EVENT) ⇒ C11-02 / C14-00 / C16-00 đứng từ 17/11. Tìm sheet theo tên REPORT_EVENT, không có thì sheet có dòng tiêu đề
   (10 dòng đầu) gồm Month + Type of event + KOL/PIC + Action Status (ưu tiên tên có "report" / "event", không lấy "plan"). */
function kscThevSheet_(ss) {
  for (var q = 0; q < KSC_THEV.SHEETS.length; q++) { var s0 = ss.getSheetByName(KSC_THEV.SHEETS[q]); if (s0) return s0; }
  var best = null, bs = -1;
  ss.getSheets().forEach(function (s) {
    var n = kscNorm_(s.getName()), lr = Math.min(s.getLastRow(), 10), lc = Math.min(s.getLastColumn(), 40);
    if (lr < 1 || lc < 4) return;
    var V = s.getRange(1, 1, lr, lc).getValues(), ok = V.some(function (r) { var h = r.map(kscNorm_);
      return h.indexOf('month') >= 0 && h.some(function (x) { return x.indexOf('type of event') === 0; }) && h.some(function (x) { return /^kol/.test(x); }) && h.some(function (x) { return x.indexOf('action status') === 0; }); });
    if (!ok) return;
    var sc = (/report/.test(n) ? 2 : 0) + (/event/.test(n) ? 1 : 0) - (/plan/.test(n) ? 3 : 0);
    if (sc > bs) { bs = sc; best = s; }
  });
  return best;
}
function kscThevRead_(ss) {
  var sh = kscThevSheet_(ss);
  if (!sh) return { err: 'File không có sheet "' + KSC_THEV.SHEET + '" (cũng không có sheet nào có cột Month, Type of event, KOL/PIC, Action Status)' };
  var lr = sh.getLastRow(), lc = Math.min(sh.getLastColumn(), 40);
  if (lr < 2) return { rows: [], sheet: sh };
  var V = sh.getRange(1, 1, lr, lc).getValues(), hr = -1, C = {};
  for (var i = 0; i < Math.min(lr, 10) && hr < 0; i++) {
    var h = V[i].map(kscNorm_);
    if (h.indexOf('month') >= 0 && h.some(function (x) { return x.indexOf('type of event') === 0; })) { hr = i; h.forEach(function (x, k) { if (x && C[x] == null) C[x] = k; }); }
  }
  if (hr < 0) return { err: 'Sheet ' + KSC_THEV.SHEET + ' không có dòng tiêu đề (Month, Type of event)' };
  function col(re) { var k = null; Object.keys(C).forEach(function (x) { if (k == null && re.test(x)) k = C[x]; }); return k; }
  var cM = C['month'], cD = col(/^date$/), cN = col(/^event name/), cT = col(/^type of event/), cP = col(/^target product/),
      cK = col(/^kol/), cS = col(/^action status/), cL = col(/^detail event folder/), cPp = col(/^actual participant/), cE = col(/^kpi event type/),
      cTt = col(/reps tested/), cTp = col(/reps passed/);
  if ([cM, cT, cK, cS].some(function (x) { return x == null; })) return { err: 'Sheet ' + KSC_THEV.SHEET + ' thiếu cột (Month, Type of event, KOL/ PIC, Action Status)' };
  var rows = [];
  for (var r = hr + 1; r < lr; r++) {
    var x = V[r], ym = kscIsDate_(x[cM]) ? kscYm_(x[cM]) : kscYm_(null, x[cM]); if (!ym) continue;
    var name = cN == null ? '' : String(x[cN] || '').trim(), type = String(x[cT] || '').trim(), kol = String(x[cK] || '').trim();
    if (!name && !type && !kol) continue;
    var st = String(x[cS] || '').trim(), typeKey = kscNorm_(type), kolKey = kscNorm_(kol), kpiKey = cE == null ? '' : kscNorm_(x[cE]);
    rows.push({ row: r + 1, ym: ym, date: cD == null ? '' : x[cD], name: name, type: type, kol: kol, status: st,
      prodKey: cP == null ? '' : kscNorm_(x[cP]), link: cL == null ? '' : String(x[cL] || '').trim(), pp: cPp == null ? 0 : (kscNum_(x[cPp]) || 0),
      kind: kscThevKind_(typeKey, kolKey, kpiKey), kpiType: cE == null ? '' : String(x[cE] || '').trim(),
      man: KSC_THEV.MAN_RE.test(kolKey),
      tested: cTt == null ? 0 : (kscNum_(x[cTt]) || 0), passed: cTp == null ? 0 : (kscNum_(x[cTp]) || 0), counted: KSC_THEV.OK_STATUS.indexOf(kscNorm_(st)) >= 0 });
  }
  /* v1.4 — cùng 1 sự kiện nhập 2 dòng (cùng ô Date + KPI Event Type / Type of event + Target product) ⇒ chỉ tính 1 lần,
     giữ dòng có Actual Participant lớn hơn (vd. triển lãm Lào 20261106-07: No 65 "Man" và No 72 "MMH Man") */
  var seen = {};
  rows.forEach(function (e) {
    if (!e.counted) return;
    var k = String(e.date instanceof Date ? kscThevDay_(e.date) : e.date).replace(/\s+/g, '') + '|' + (kscNorm_(e.kpiType) || kscNorm_(e.type)) + '|' + e.prodKey;
    var o = seen[k];
    if (!o) { seen[k] = e; return; }
    var drop = (e.pp > o.pp) ? o : e; if (drop === o) seen[k] = e;
    drop.counted = false; drop.dupOf = seen[k].row;
    if (drop.man) seen[k].man = true;
  });
  return { rows: rows, sheet: sh };
}
/* chạy 1 nguồn (th_surg / th_dent) */
function kscThev_(ctx, src, why) {
  var id = kscThevId_(src), ss = SpreadsheetApp.openById(id), L = ctx.L;
  var out = { title: kscLabel_(src), file: ss.getName(), sheet: KSC_THEV.SHEET, rules: {}, codeUrls: {} };
  var X = kscThevRead_(ss);
  if (X.err) { out.status = 'error'; out.msg = X.err; return out; }
  out.sheet = X.sheet.getName();
  try { out.url = kscUrl_(ss, X.sheet); } catch (eu) {}
  var codes = Object.keys(KSC_THEV.CODES).filter(function (c) { return KSC_THEV.CODES[c][0] === src && L.rows[c] != null && !((KSC_THEV.CODES[c][2] || {}).content && !KSC_THEV.CONTENT.ON); });
  var fyRows = X.rows.filter(function (r) { return L.months.indexOf(r.ym) >= 0; });
  if (!fyRows.length) { out.status = 'error'; out.codes = []; out.msg = 'File "' + ss.getName() + '" ▸ ' + X.sheet.getName() + ' chưa có sự kiện nào thuộc ' + L.fy + ' ⇒ chưa ghi số.'; return out; }
  var months = L.months.filter(function (m) { return m <= ctx.curYm; }), data = {};
  /* v1.1 — Dental: buổi PRODUCT PRESENTATION của CRM (C11-02 · C14-00) */
  var PR = null, presOnly = [];
  if (codes.some(function (c) { return (KSC_THEV.CODES[c][2] || {}).pres; })) {
    try { PR = kscThevPres_(ctx); } catch (eP) { PR = { err: String(eP && eP.message || eP), rows: [] }; }
    presOnly = kscThevPresOnly_(PR.rows || [], X.rows);
  }
  /* v1.2 — C17-07: bài đăng online (sheet ONLINE CONTENT) */
  var CT = null, ctMsg = '';
  if (codes.some(function (c) { return (KSC_THEV.CODES[c][2] || {}).content; })) {
    try { CT = kscThevContent_(ss); } catch (eC) { CT = { err: String(eC && eC.message || eC), rows: [], all: [] }; }
    var ctAll = CT.all.filter(function (x) { return L.months.indexOf(x.ym) >= 0; }), ctFirst = ctAll.length ? Math.min.apply(null, ctAll.map(function (x) { return x.ym; })) : 0;
    ctMsg = CT.err ? ' · bài đăng online: ⚠ ' + CT.err : ' · ' + CT.sheet.getName() + ': ' + CT.rows.length + ' bài đã đăng' + (CT.scope === 'product' ? ' (Content Type = Product)' : '') + (ctFirst ? ' (ghi từ ' + ctFirst + ')' : ' — sheet trống, chưa ghi C17-07');
  }
  codes.forEach(function (c) {
    var fn = KSC_THEV.CODES[c][1], o = KSC_THEV.CODES[c][2] || {}; data[c] = {};
    if (o.test) {   /* v1.5 — C11-03: lũy kế từ đầu FY */
      out.rules[c] = KSC_THEV.RULES[c]; out.codeUrls[c] = out.url || '';
      months.forEach(function (m) {
        var t = 0, p = 0;
        X.rows.forEach(function (e) { if (L.months.indexOf(e.ym) >= 0 && e.ym <= m && e.tested > 0) { t += e.tested; p += Math.min(e.passed, e.tested); } });
        data[c][m] = t > 0 ? p / t : KSC_CLEAR;
      });
      return;
    }
    if (o.content) {
      out.rules[c] = KSC_THEV.RULES[c];
      try { out.codeUrls[c] = CT && CT.sheet ? kscUrl_(ss, CT.sheet) : (out.url || ''); } catch (eU) { out.codeUrls[c] = out.url || ''; }
      if (!CT || CT.err || !ctFirst) return;
      months.forEach(function (m) { if (m >= ctFirst) data[c][m] = CT.rows.filter(function (x) { return x.ym === m; }).length; });
      return;
    }
    if (o.plist) { var PL = kscThevPlist_(ss); if (PL) {
      out.rules[c] = KSC_THEV.RULES[c]; try { out.codeUrls[c] = kscUrl_(ss, PL.sheet); } catch (eU2) { out.codeUrls[c] = out.url || ''; }
      months.forEach(function (m) { data[c][m] = PL.rows.filter(function (x) { return x.ym === m; }).length; });
      return;
    } }
    months.forEach(function (m) {
      var ev = fyRows.filter(function (e) { return e.ym === m && e.counted && fn(e); });
      var v = o.sum ? ev.reduce(function (a, e) { return a + (Number(e[o.sum]) || 0); }, 0) : ev.length;
      if (o.pres) v += presOnly.filter(function (x) { return x.ym === m; }).length;
      data[c][m] = v;
    });
    out.rules[c] = KSC_THEV.RULES[c];
    out.codeUrls[c] = out.url || '';
  });
  out.codes = codes;
  var st = kscWrite_(ctx, src, data, { why: why });
  var tabMsg = '';                                               /* v1.6 (02/12/2026) — tab "KPI" của file sự kiện (KpiThaiEventsTab.gs) */
  try { var tb = kscThevTab_(ctx, src, ss, X, { pr: PR, presOnly: presOnly, ct: CT }, why === 'manual');
        tabMsg = ' · tab "' + tb.tab + '" ' + (tb.changed ? 'đã cập nhật' : 'không đổi') + (tb.backup ? ' (sheet cũ lưu ở "' + tb.backup + '")' : '') + (tb.refs ? ' · đổi ' + (tb.refs.fixed || 0) + ' công thức trỏ KPI!…12' + (tb.refs.err ? ' ⚠ ' + tb.refs.err : '') : ''); }
  catch (eTab) { tabMsg = ' · ⚠ chưa ghi được tab KPI: ' + (eTab && eTab.message || eTab); }
  var skip = fyRows.filter(function (e) { return !e.counted && !e.dupOf && months.indexOf(e.ym) >= 0; }).length,
      dups = fyRows.filter(function (e) { return e.dupOf && months.indexOf(e.ym) >= 0; });
  var last = months.slice(-2).map(function (m) {
    var ev = fyRows.filter(function (e) { return e.ym === m && e.counted; });
    var n = function (k) { return ev.filter(function (e) { return e.kind === k; }).length; };
    return m + ': ' + ev.length + ' sự kiện (KOL ' + n('kol') + ' · MMH ' + n('mmh') + ' · triển lãm ' + n('exh') + ')';
  }).join(' | ');
  var prMsg = PR ? ' · PRODUCT PRESENTATION: ' + (PR.err ? '⚠ ' + PR.err : (PR.rows || []).length + ' buổi đã diễn ra, ' + presOnly.length + ' buổi không trùng ngày sự kiện') : '';
  return kscResult_(out, st, 'File "' + ss.getName() + '" · ' + fyRows.length + ' dòng ' + L.fy + ' · ' + last + (skip ? ' · ' + skip + ' dòng không tính (Action Status khác)' : '') + (dups.length ? ' · ' + dups.length + ' dòng trùng chỉ tính 1 lần (dòng ' + dups.map(function (e) { return e.row + '=' + e.dupOf; }).join(', ') + ')' : '') + prMsg + ctMsg + tabMsg);
}
function kscThevSrcOf_(code) { var x = KSC_THEV.CODES[code]; return x ? x[0] : ''; }
function kscThevRule_(code) { return KSC_THEV.RULES[code] || ''; }
/* câu giải thích cho PDF: liệt kê sự kiện được tính trong kỳ */
function kscThevExplain_(code, X, R, reach, A) {
  var src = kscThevSrcOf_(code); if (!src) return [A != null ? A + ' sự kiện' + reach + '.' : 'Chưa có số trong kỳ.'];
  var ss, Y;
  try { ss = SpreadsheetApp.openById(kscThevId_(src)); Y = kscThevRead_(ss); } catch (e) { Y = { err: String(e && e.message || e) }; }
  X.label = KSC_THEV.FILES[src].label; X.sheet = Y.sheet ? Y.sheet.getName() : KSC_THEV.SHEET;
  if (Y.err) return ['Chưa đọc được file sự kiện (' + Y.err + ').'];
  try { X.url = kscUrl_(ss, Y.sheet); } catch (eu) {}
  var fn = KSC_THEV.CODES[code][1], o = KSC_THEV.CODES[code][2] || {}, KIND = { kol: 'KOL', mmh: 'MMH', exh: 'triển lãm' };
  if (o.plist) { var PL2 = kscThevPlist_(ss); if (PL2) {
    try { X.url = kscUrl_(ss, PL2.sheet); } catch (eu3) {} X.sheet = 'T&E Participant';
    var pl = PL2.rows.filter(function (x) { return R.eff.indexOf(x.ym) >= 0; }), byE = {};
    pl.forEach(function (x) { byE[x.ev] = (byE[x.ev] || 0) + 1; });
    var l2 = [(pl.length ? pl.length + ' người tham dự (sheet T&E Participant)' : 'Chưa có người tham dự nào trong danh sách') + reach + (pl.length ? ':' : '.')];
    Object.keys(byE).slice(0, 12).forEach(function (k) { l2.push('• ' + (k.replace(/^\s*\d{8}(-\d{1,2})?\s*/, '') || '(chưa ghi sự kiện)') + ': ' + byE[k] + ' người'); });
    return l2;
  } }
  if (o.test) {
    var tr = Y.rows.filter(function (e) { return R.eff.indexOf(e.ym) >= 0 && e.tested > 0; });
    var tt = tr.reduce(function (a, e) { return a + e.tested; }, 0), pp = tr.reduce(function (a, e) { return a + Math.min(e.passed, e.tested); }, 0);
    var ln = [tt ? pp + ' / ' + tt + ' sales NPP đạt bài kiểm tra sản phẩm' + reach + ':' : 'Chưa có bài kiểm tra sản phẩm nào' + reach + '.'];
    tr.slice(0, 12).forEach(function (e) { ln.push('• ' + kscMoffDate_(e.date, e.ym) + ': ' + (String(e.name || '').replace(/^\s*\d{8}(-\d{1,2})?\s*/, '') || '(chưa ghi tên)') + ' · ' + Math.min(e.passed, e.tested) + ' / ' + e.tested + ' đạt'); });
    return ln;
  }
  if (o.content) {
    var CT2; try { CT2 = kscThevContent_(ss); } catch (eC) { CT2 = { err: String(eC && eC.message || eC), rows: [] }; }
    if (CT2.err) return ['Chưa đọc được bài đăng online (' + CT2.err + ').'];
    try { X.url = kscUrl_(ss, CT2.sheet); } catch (eu2) {} X.sheet = CT2.sheet ? CT2.sheet.getName() : KSC_THEV.CONTENT.sheet;
    var po = CT2.rows.filter(function (x) { return R.eff.indexOf(x.ym) >= 0; }), lines = [(po.length ? po.length + ' bài đăng online' : 'Chưa có bài đăng online nào được tính') + reach + (po.length ? ':' : '.')];
    po.slice(0, 12).forEach(function (x) { lines.push('• ' + x.day.slice(8, 10) + '/' + x.day.slice(5, 7) + ': ' + (x.title || '(chưa ghi tiêu đề)') + (x.channel ? ' (' + x.channel + (x.type ? ' · ' + x.type : '') + ')' : '')); });
    if (po.length > 12) lines.push('và ' + (po.length - 12) + ' bài khác.');
    return lines;
  }
  var ev = Y.rows.filter(function (e) { return R.eff.indexOf(e.ym) >= 0 && e.counted && fn(e); }), out = [];
  var pr = [];
  if (o.pres) { try { var ctx0 = { ss: SpreadsheetApp.getActive() }; pr = kscThevPresOnly_(kscThevPres_(ctx0).rows || [], Y.rows).filter(function (x) { return R.eff.indexOf(x.ym) >= 0; }); } catch (eP) {} }
  if (o.sum) out.push((ev.length ? kscFmtNum_(ev.reduce(function (a, e) { return a + (Number(e.pp) || 0); }, 0)) + ' người tham dự ở ' + ev.length + ' sự kiện' : 'Chưa có sự kiện nào được tính') + reach + (ev.length ? ':' : '.'));
  else out.push((ev.length + pr.length ? (ev.length + pr.length) + ' buổi' + (pr.length ? ' (' + ev.length + ' sự kiện + ' + pr.length + ' buổi PRODUCT PRESENTATION)' : '') : 'Chưa có sự kiện nào được tính') + reach + (ev.length + pr.length ? ':' : '.'));
  ev.slice(0, 12).forEach(function (e) {
    out.push('• ' + kscMoffDate_(e.date, e.ym) + ': ' + (String(e.name || '').replace(/^\s*\d{8}(-\d{1,2})?\s*/, '') || '(chưa ghi tên)') +
      ' (' + (e.type || 'chưa ghi loại') + ' · ' + KIND[e.kind] + (e.kol ? ' · ' + e.kol : '') + ')' + (e.pp ? ', ' + kscFmtNum_(e.pp) + ' người tham dự' : ''));
  });
  if (ev.length > 12) out.push('và ' + (ev.length - 12) + ' sự kiện khác.');
  pr.slice(0, 8).forEach(function (x) { out.push('• ' + (x.day ? x.day.slice(8, 10) + '/' + x.day.slice(5, 7) : String(x.ym)) + ': PRODUCT PRESENTATION · ' + x.acc + (x.pic ? ' · ' + x.pic : '') + ', ' + kscFmtNum_(x.actual) + ' người tham dự'); });
  if (pr.length > 8) out.push('và ' + (pr.length - 8) + ' buổi PRODUCT PRESENTATION khác.');
  return out;
}
