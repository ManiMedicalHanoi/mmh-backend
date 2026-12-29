/*************************************************************************************************
 * MMH — MKT_EventHubGate.gs   (Event Hub v1.8 · 17/11/2026) — TUYỂN SINH · ĐỐI TÁC / NPP · THÔNG BÁO ĐỐI TÁC · 5 CỔNG KIỂM SOÁT
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 * Người dùng (họp MA 11/2026, mục "Tiến độ cải tiến event"): thông báo đối tác đi từ Thương, cần xem tiến độ tuyển sinh trước mỗi sự kiện
 * để báo kịp thời; luật nhắc đặt theo từng sự kiện, gửi tới các đối tác / NPP cùng tổ chức; quản lý thấy nhanh tiến độ mọi sự kiện và đang tắc ở đâu;
 * NPP + các sếp cũng nắm được tình hình tuyển sinh.
 *
 * ① TUYỂN SINH (tab REG: eventId · readAt · json) — mỗi sự kiện:
 *    nguồn 1 = file đăng ký riêng (EVENTS.regUrl = link Google Sheet câu trả lời của Form; dò cột theo tên: Dấu thời gian · SĐT · Họ tên · NPP / Nguồn · Xác nhận),
 *    nguồn 2 = CUSTOMER LIST của file MKT Offline (số đếm đã có ở MKT_LINK). Lưu SỐ ĐẾM (không lưu họ tên / SĐT): tổng, xác nhận, theo ngày, theo nguồn / NPP,
 *    lịch sử từng ngày (hist) ⇒ đường tích luỹ so với nhịp cần đạt (EHG.PACE: D−21 30% · D−14 50% · D−7 80% · D−3 100% mục tiêu).
 *    ehgRegTick_ trong ehSyncTick_ (≤ 1 lần / 20 phút; file đăng ký chỉ đọc lại khi Drive báo đã sửa).
 * ② ĐỐI TÁC / NPP (tab PARTNERS): tên, loại, người liên hệ, email, cc, chỉ tiêu, từ khoá nguồn (khớp cột NPP của file đăng ký), mã trang theo dõi (token).
 * ③ LUẬT THÔNG BÁO (EVENTS.rules JSON, theo từng sự kiện): prog = cập nhật tuyển sinh ở các mốc D−n · low = nhắc NPP chưa đạt nhịp · final = nhắc lịch D−1
 *    · int = báo nội bộ (Owner + quản lý) khi tuyển sinh chậm. mode confirm = tạo "Chờ gửi" (tab PNOTICE) + báo Owner (Thương) bấm Gửi trên app;
 *    auto = gửi luôn. Email gửi qua mmhMail_ (miền @manimedicalhanoi.com), tên người gửi = Owner, Reply-To + CC = Owner (thông báo đi từ Thương).
 * ④ 5 CỔNG KIỂM SOÁT (ehgGates_, app tính giống hệt) theo Quy trình tổ chức sự kiện 21/10/2026: G1 Chốt kế hoạch · mở tuyển sinh (D−30) · G2 Ấn phẩm & hậu cần (D−7)
 *    · G3 Chốt danh sách · họp NPP (D−3) · G4 Tổ chức & check-in (D+1) · G5 Báo cáo & đóng (D+14).
 *    Cổng quá mốc mà thiếu điều kiện ⇒ "đang tắc" ⇒ email 1 lần (Owner + quản lý) + RH_Notify; thứ Hai: bảng tổng hợp tuyển sinh + cổng cho quản lý.
 * ⑤ TRANG ĐỐI TÁC: action ehPartner&k=<token> (không cần đăng nhập) — CHỈ số đếm của sự kiện + của chính đối tác đó (app: doi-tac.html?k=…).
 * Không thêm dịch vụ / quyền mới (SpreadsheetApp, DriveApp, mmhMail_ đã có).
 *************************************************************************************************/
var EHG = {
  VER: '1.8',
  EVERY: 1200,
  PACE: [[30, 0], [21, .3], [14, .5], [7, .8], [3, 1]],   /* mở tuyển sinh D−1 tháng (quy trình) */
  RULES: [
    { id: 'prog',  on: true, at: 'D-21,D-14,D-7,D-3', to: 'all',      mode: 'confirm' },
    { id: 'low',   on: true, at: 'D-14,D-7',          to: 'below',    mode: 'confirm' },
    { id: 'final', on: true, at: 'D-1',               to: 'all',      mode: 'confirm' },
    { id: 'int',   on: true, at: 'D-21,D-14,D-7,D-3', to: 'internal', mode: 'auto' }
  ],
  RULE_VI: { prog: 'Cập nhật tuyển sinh', low: 'Thông báo đối tác chưa đạt chỉ tiêu', final: 'Thông báo lịch sự kiện', int: 'Báo nội bộ khi tuyển sinh chậm', manual: 'Thông báo gửi tay', thieu: 'Thông báo số khách còn thiếu' },
  KINDS: ['NPP', 'Đại lý', 'Trường / Viện', 'Hội / Bệnh viện', 'KOL', 'Khác'],
  APP_P: 'https://manimedicalhanoi.github.io/MMH-Event-MKTOnline/doi-tac.html'
};
EH.COLS.PARTNERS = ['id', 'eventId', 'name', 'kind', 'contact', 'email', 'cc', 'quota', 'srcKey', 'token', 'active', 'note', 'by', 'at', 'sample'];
EH.COLS.PNOTICE  = ['id', 'key', 'eventId', 'ruleId', 'partnerId', 'to', 'cc', 'subject', 'mode', 'status', 'due', 'sentAt', 'by', 'note', 'sample', 'snap', 'body', 'lot'];   /* v2.8: snap = số liệu lúc gửi, body = nội dung thư, lot = cùng một lần bấm gửi */
EH.COLS.REG      = ['eventId', 'readAt', 'json'];

/* ── nhịp tuyển sinh: tỉ lệ mục tiêu lẽ ra đã đạt ở ngày `iso` (nội suy giữa các mốc D−n) ── */
function ehgPace_(e, iso){
  var s = ehS_(e.start); if (!s) return 0;
  var n = ehDays_(iso, s), P = EHG.PACE;   /* n = số ngày còn lại tới D */
  if (n >= P[0][0]) return 0; if (n <= P[P.length - 1][0]) return 1;
  for (var i = 1; i < P.length; i++){
    if (n >= P[i][0]){ var a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (a[0] - n) / (a[0] - b[0]); }
  }
  return 1;
}
function ehgNum_(v){ var n = parseFloat(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return isNaN(n) ? 0 : n; }
function ehgRules_(e){
  var r = null; try { r = JSON.parse(ehS_(e.rules) || 'null'); } catch(x){}
  var list = EHG.RULES.map(function(d){ var o = {}; for (var k in d) o[k] = d[k]; var c = r && r.list && r.list.filter(function(x){ return x.id === d.id; })[0]; if (c) ['on', 'at', 'mode'].forEach(function(k){ if (k in c) o[k] = c[k]; }); return o; });
  return { on: !r || r.on !== false, list: list };
}

/* ══════════ ① TUYỂN SINH ══════════ */
var EHG_TT_ = /^(tien trinh|trang thai|tinh trang)\b/, EHG_COL = {
  time: /^(dau thoi gian|timestamp|thoi gian|thoi gian dang ky|ngay dang ky|ngay gio dang ky|ngay)$/,
  phone: /(so dien thoai|^sdt|dien thoai|phone|^tel|mobile|zalo)/,
  name: /(ho ten|ho va ten|full name|^name$|ten bac si|ten khach|^ten$)/,
  src: /(nha phan phoi|\bnpp\b|dai ly|distributor|\bnguon\b|gioi thieu|sales phu trach|nguoi phu trach|kenh dang ky|don vi moi|qua ai|partner|biet den|dang ky ho|nguoi dang ky)/,
  conf: /(xac nhan tham du|^xac nhan|check ?in|confirm|^tham du)/,
  tt: EHG_TT_
};
/* đọc file đăng ký (Google Sheet) ⇒ số đếm. Chỉ trả SỐ, không trả tên / SĐT. v3.1: lọc theo EVENT NAME, khoảng ngày (MKT_EventHubDangKy.gs) */
function ehgRegRead_(url, P, e, events, force){ return ehrDem_(e || {}, url, P, events, force); }
function ehgRegTick_(force, only){   /* only = chỉ đọc lại một sự kiện (vừa đổi nguồn), sự kiện khác giữ số cũ */
  var c = CacheService.getScriptCache(); if (!force && c.get('ehg_tick')) return null; if (!only) c.put('ehg_tick', '1', EHG.EVERY); EHR_NHO = {};
  var ss = ehBook_(), today = ehIso_(new Date()), events = ehRead_(ss, 'EVENTS'), link = {}, old = {}, rows = [], rep = { read: 0, kept: 0, issues: 0 };
  try { link = ehLinkGet_(ss); } catch(e){}
  var AU = null, dau = ehrDau_(events), modT = '', PP = {}; try { modT = String(+DriveApp.getFileById(EH_REG_MASTER).getLastUpdated()); } catch(e){}
  ehRead_(ss, 'PARTNERS').forEach(function(p){ if (ehS_(p.active) !== 'Không') (PP[ehS_(p.eventId)] = PP[ehS_(p.eventId)] || []).push(p); });
  ehRead_(ss, 'REG').forEach(function(r){ try { old[ehS_(r.eventId)] = JSON.parse(r.json); } catch(e){} });
  events.forEach(function(e){
    var id = ehS_(e.id), o = old[id] || {}, x = { hist: o.hist || {} }, url = ehS_(e.regUrl), tim = null, cu = (link[id] || {}).cust, en = ehS_(e.end || e.start);
    var live = ehS_(e.start) && ehDays_(today, ehS_(e.start)) <= 150 && (!en || ehDays_(en, today) <= 30) && ehS_(e.state) !== 'Huỷ';
    if (only && id !== only){ if (old[id]) rows.push({ eventId: id, readAt: o.at || '', json: JSON.stringify(o) }); return; }
    if (!live && !old[id]) return;
    if (!live){ rows.push({ eventId: id, readAt: o.at || '', json: JSON.stringify(o) }); rep.kept++; return; }
    if (ehrTat_(e)){ rows.push({ eventId: id, readAt: ehNow_(), json: JSON.stringify({ hist: o.hist || {}, off: 1, reg: 0, conf: 0, via: '', at: ehNow_() }) }); return; }   /* v3.1: sự kiện không cần tuyển sinh */
    var coDk = ehxCo_(e), lk = [EHR.VER, dau, ehS_(e.regLoc), coDk ? 1 : 0].join('|');
    var docFile = function(){
      var mod = ''; try { var fm = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(url); if (fm) mod = String(+DriveApp.getFileById(fm[1]).getLastUpdated()); } catch(er){} if (mod && coDk && url.indexOf(EH_REG_MASTER) < 0) mod += '|' + modT;   /* v3.2: có link đăng ký chung ⇒ file tổng đổi cũng đọc lại */
      if (!force && o.url === url && mod && o.mod === mod && o.lk === lk && o.f && o.f.kh){ x.f = o.f; ehtLai_(x.f.kh, PP[id]); }
      else { var r = ehgRegRead_(url, PP[id], e, events); rep.read++; if (r.issue){ x.issue = r.issue; rep.issues++; if (o.f && o.url === url) x.f = o.f; } else x.f = r; }
      x.url = url; x.mod = mod; x.lk = lk;
    };
    if (url) docFile();
    if (!url && !ehS_(e.sample)){   /* v1.9: chưa dán link riêng ⇒ file Data đăng ký tổng (MKT_EventHubForm.gs), chỉ số đếm */
      var mm = null; if (!force && modT && o.mt === modT && o.lk === lk && (!o.f || o.auto || (o.f.master && o.f.kh))){ if (o.f && o.f.master){ mm = o.f; ehtLai_(mm.kh, PP[id]); } }   /* file tổng và tên sự kiện không đổi ⇒ giữ số đã đọc */
      else try { var lt = ehrLoc_(e.regLoc); if (lt.e === '*') lt.e = ''; mm = ehrDem_(e, ehrTongUrl_(), PP[id], events, false, lt); } catch(er){}
      x.mt = modT; x.lk = lk; if (mm && !mm.issue && (mm.loc.ten || mm.loc.dk || coDk)){ mm.master = 1; mm.file = 'Data đăng ký sự kiện (tổng)'; x.f = mm; rep.master = (rep.master || 0) + 1; }
    }
    if (!url && !x.f && !ehS_(e.sample)){   /* v2.9: file câu trả lời của Form tự tìm theo tên sự kiện (MKT_EventHubTuTim.gs) */
      if (AU === null) AU = ehaTim_(events, today, force); tim = AU[id];
      if (tim){ url = tim.url; docFile(); if (x.issue && !x.f){ delete x.issue; delete x.url; delete x.mod; rep.issues--; } else { x.auto = 1; delete x.issue; rep.auto = (rep.auto || 0) + 1; if (!o.auto || o.url !== url) try { ehLog_(ss, { pic: 'Hệ thống' }, 'Tự nối file đăng ký', id, '', tim.ten); } catch(er){} } }
    }
    if (ehS_(e.sample)) x.f = ehgSampleReg_(e, today);
    if (cu) x.c = { reg: +cu.reg || 0, conf: +cu.conf || 0, ok: +cu.ok || 0 };
    var off = (link[id] || {}).off; if (off && +off.tPart) x.tgt = +off.tPart;
    var reg = x.f ? x.f.reg : x.c ? x.c.reg : 0, conf = x.f && x.f.conf != null ? x.f.conf : x.c ? x.c.conf : 0;
    x.reg = Math.max(reg, x.c ? x.c.reg : 0); x.conf = conf; x.via = x.f ? 'file' : x.c ? 'cust' : '';
    if (x.via){ x.hist[today] = x.reg; var hk = Object.keys(x.hist).sort(); if (hk.length > 150) hk.slice(0, hk.length - 150).forEach(function(k){ delete x.hist[k]; }); }
    x.at = ehNow_();
    rows.push({ eventId: id, readAt: x.at, json: JSON.stringify(x).slice(0, 48000) });
  });
  if (only){ var rO = rows.filter(function(r){ return r.eventId === only; })[0], rC = rO && ehRead_(ss, 'REG').filter(function(r){ return ehS_(r.eventId) === only; })[0]; if (rO && rC){ rO._r = rC._r; ehPut_(ss, 'REG', EH.COLS.REG, rO); } else if (rO) ehAppend_(ss, 'REG', EH.COLS.REG, [rO]); }   /* v3.2: đếm lại một sự kiện thì chỉ ghi dòng của nó */
  else ehRewrite_(ss, 'REG', EH.COLS.REG, rows);
  try { var rM = {}; rows.forEach(function(r){ if (!only || r.eventId === only) try { rM[r.eventId] = JSON.parse(r.json); } catch(er){} }); ehxLam_(only ? events.filter(function(e){ return ehS_(e.id) === only; }) : events, ehRead_(ss, 'PARTNERS'), rM); } catch(er){}
  CacheService.getScriptCache().remove('eh_reg'); ehBust_();
  rep.events = rows.length; PropertiesService.getScriptProperties().setProperty('EHG_LAST', JSON.stringify({ at: ehNow_(), rep: rep }));
  return rep;
}
function ehgRegGet_(ss){
  var hit = ehBigGet_('eh_reg'); if (hit) return hit;
  var out = {}; try { ehRead_(ss || ehBook_(), 'REG').forEach(function(r){ try { var x = JSON.parse(r.json); delete x.mod; delete x.lk; delete x.mt; out[ehS_(r.eventId)] = x; } catch(e){} }); } catch(e){}
  ehBigPut_('eh_reg', out, 1200); return out;
}
/* số mẫu cho sự kiện mẫu (cột sample = x): đăng ký rải theo ngày, 3 NPP */
function ehgSampleReg_(e, today){
  var tgt = +e.target || 60, st = ehDate_(ehS_(e.start)); if (!st) return null;
  var out = { reg: 0, conf: 0, days: {}, src: {}, cols: ['time', 'phone', 'name', 'src', 'conf'], sheet: 'Câu trả lời biểu mẫu 1', file: 'Đăng ký (mẫu)' };
  var NPP = ['NPP Miền Bắc (mẫu)', 'NPP Miền Trung (mẫu)', 'Đăng ký trực tiếp'], seed = String(e.id).split('').reduce(function(a, ch){ return a + ch.charCodeAt(0); }, 0);
  for (var k = 34; k >= 0; k--){
    var d = new Date(st.getTime() - k * 864e5), iso = ehIso_(d); if (iso > today) break;
    var n = Math.max(0, Math.round(tgt * (k > 21 ? .012 : k > 7 ? .03 : .045) + ((seed + k) % 3) - 1)); if (!n) continue;
    out.days[iso] = n; out.reg += n; for (var j = 0; j < n; j++){ var s = NPP[(seed + k + j) % 3]; out.src[s] = (out.src[s] || 0) + 1; }
  }
  var past = ehS_(e.end || e.start) < today; out.kh = { tt: 1, ck: 1, ng: Object.keys(out.src).map(function(k){ var n = out.src[k], ok = Math.round(n * (past ? .8 : .65)); return [k, 'n', ok, n - ok, 0, Math.floor((n - ok) / 3)]; }) }; ehtLai_(out.kh, [{ name: 'Đăng ký trực tiếp', kind: 'Khác' }]);
  out.conf = out.kh.ng.reduce(function(a, x){ return a + x[2]; }, 0);
  return out;
}

/* ── số liệu tuyển sinh của 1 sự kiện (dùng cho email + trang đối tác) ── */
function ehgStats_(e, R, partners, today){
  var x = R || {}, tgt = +e.target || +x.tgt || 0, reg = +x.reg || 0, pace = ehgPace_(e, today);   /* mục tiêu: app → file MKT Offline (Target participant) */
  var src = (x.f && x.f.src) || {}, P = (partners || []).filter(function(p){ return ehS_(p.eventId) === ehS_(e.id) && ehS_(p.active) !== 'Không'; });
  var byP = P.map(function(p){
    var key = ehNorm_(ehS_(p.srcKey) || ehS_(p.name)), n = null;
    if (key && x.f && x.f.cols && x.f.cols.indexOf('src') >= 0){ n = 0; Object.keys(src).forEach(function(s){ var k = ehNorm_(s); if (k && (k.indexOf(key) >= 0 || key.indexOf(k) >= 0)) n += src[s]; }); }
    return { id: ehS_(p.id), name: ehS_(p.name), quota: +p.quota || 0, n: n };
  });
  return { target: tgt, reg: reg, conf: +x.conf || 0, pct: tgt ? Math.round(reg / tgt * 100) : 0, paceN: Math.round(tgt * pace), pacePct: Math.round(pace * 100),
           dleft: ehS_(e.start) ? ehDays_(today, ehS_(e.start)) : null, byP: byP, via: x.via || '', at: x.at || '' };
}

/* ══════════ ④ 5 CỔNG KIỂM SOÁT (app index.html ▸ gates() tính giống hệt) ══════════ */
var EHG_GATES = [   /* theo "Quy trình tổ chức sự kiện" (20261021_MMH_Quy_trinh_to_chuc_su_kien.docx, thư mục Event FY68) */
  { k: 'G1', name: 'Chốt kế hoạch · mở tuyển sinh', phase: 'Lập kế hoạch', off: -30 },
  { k: 'G2', name: 'Ấn phẩm & hậu cần sẵn sàng', phase: 'Chuẩn bị', off: -7 },
  { k: 'G3', name: 'Chốt danh sách · họp NPP', phase: 'Tuyển sinh & chốt', off: -3 },
  { k: 'G4', name: 'Tổ chức & check-in', phase: 'Ngày D', off: 1, end: true },
  { k: 'G5', name: 'Báo cáo & đóng', phase: 'Sau sự kiện', off: 14, end: true }
];
function ehgGates_(e, tasks, R, partners, today, X){   /* X = ehEvidCtx_(ss): bằng chứng ở file nguồn (v2.6) */
  var own1 = {}; own1[ehS_(e.id)] = e; tasks = ehQuaList_(tasks.filter(function(t){ return ehS_(t.eventId) === ehS_(e.id); }), own1, today);   /* v2.6.1: sự kiện đã qua ⇒ việc coi như hoàn thành */
  tasks = tasks.filter(function(t){ return !ehIsTpl_(t) && !ehS_(t.noteId); });   /* v2.6: việc theo mẫu chưa ai xác nhận, việc sau họp không quyết định cổng */
  var L = tasks.filter(function(t){ return ehS_(t.eventId) === ehS_(e.id) && ehS_(t.parentId) && ehS_(t.status) !== 'Bỏ qua'; });
  if (!L.length) L = tasks.filter(function(t){ return ehS_(t.eventId) === ehS_(e.id) && ehS_(t.status) !== 'Bỏ qua'; });
  var doneAll = function(arr){ return arr.length ? arr.every(function(t){ return ehS_(t.status) === 'Xong'; }) : null; };
  /* v2.5: việc theo Master v3 (có cột type) dò bằng re3 vì tên việc khác mẫu cũ; label3 = tên hiện khi khớp việc v3 */
  var task = function(label, re, re3, label3){ var a = L.filter(function(t){ return (re3 && ehS_(t.type) ? re3 : re).test(ehNorm_(t.title)); }), d = doneAll(a);
    return d === null ? null : { t: label3 && a.some(function(t){ return ehS_(t.type); }) ? label3 : label, ok: d }; };
  var st = ehEvidStats_(ehgStats_(e, R, partners, today), e, X), roles = EH.ROLES.filter(function(r){ return ehS_(e[r]); }).length;
  var dS = ehDate_(ehS_(e.start)), dE = ehDate_(ehS_(e.end || e.start));
  var at = function(g){ var b = g.end ? dE : dS; if (!b) return ''; var d = new Date(b.getTime() + g.off * 864e5); return ehIso_(d); };
  var before = function(n, role){ if (!dS) return 0; var lim = ehIso_(new Date(dS.getTime() - n * 864e5)); return L.filter(function(t){ return ehS_(t.due) && ehS_(t.due) <= lim && ehS_(t.status) !== 'Xong' && (!role || ehS_(t.role) === role); }).length; };
  var left = function(n, role, lab){ var k = before(n, role); return { t: k ? k + ' việc ' + lab + ' (hạn ≤ D−' + n + ') chưa xong' : 'Việc ' + lab + ' đến D−' + n + ' đã xong', ok: !k }; };
  var npp = ehS_(e.npp), nP = (partners || []).filter(function(p){ return ehS_(p.eventId) === ehS_(e.id); }).length, web = /webinar|online|zoom/.test(ehNorm_(ehS_(e.type) + ' ' + ehS_(e.format)));
  var EV = ehEvid_(e, L, X, R, st, today), can = ehrCan_(e);   /* v3.1: sự kiện không cần tuyển sinh ⇒ bỏ các điều kiện về đăng ký */
  var C = {
    G1: [{ t: 'Đủ đội sự kiện (phụ trách chính và ít nhất 2 vai trò)', ok: !!ehS_(e.Owner) && roles >= 3 }, can ? { t: 'Có mục tiêu số khách', ok: st.target > 0 } : null,
         task('File kế hoạch tổng quan', /ke hoach tong quan|file ke hoach/, /^hop duyet ke hoach/, 'Họp duyệt kế hoạch tổng thể'),
         task('Chốt KOL (hợp đồng, lịch di chuyển)', /hop dong kol/), task('Phân công công việc', /phan cong cong viec|chia viec/, /^phan cong nhan su|^phan chia nhiem vu|^thong nhat phuong an/, 'Phân công nhân sự, chia việc với đối tác'),
         can ? (ehxMoRoi_(e) ? { t: 'Form đăng ký (khảo sát trước, đồng ý dữ liệu)', ok: true } : task('Form đăng ký (khảo sát trước, đồng ý dữ liệu)', /form dang ky/)) : null, !can ? null : { t: 'Kết nối file đăng ký (ghi rõ nguồn từng khách)', ok: !!(R && R.via === 'file') || ehxMoRoi_(e) },
         npp || nP ? { t: 'Khai báo đối tác / NPP nhận thông báo', ok: nP > 0 } : null],
    G2: [left(7, 'Design', 'ấn phẩm & in ấn'), web ? null : left(7, 'Trade', 'hậu cần (địa điểm, đồ MKT, gửi đồ)')],
    G3: [task('Họp với NPP (muộn nhất D−3)', /hop voi npp/), task('Rà soát dữ liệu khách', /ra soat danh sach|ra soat du lieu/),
         can && st.target && R && R.via === 'file' ? { t: 'Đăng ký ≥ 80% mục tiêu (' + st.reg + '/' + st.target + ')', ok: st.reg >= st.target * .8 } : null, left(3, '', 'chuẩn bị')],
    G4: [task(web ? 'Báo cáo người tham dự Zoom' : 'Check-in có chữ ký', /check in|check-in/, /^check in|^thu lead/, ehgExpo_(e) ? 'Thu lead có đồng ý dữ liệu' : ''), task('Khảo sát sau sự kiện', /khao sat/, /^khao sat|khach lam khao sat/), { t: 'Có số khách tham dự', ok: (+e.actual || 0) > 0 || st.conf > 0 }],
    G5: [task('Đối chiếu dữ liệu khách', /doi chieu du lieu/), task('Báo cáo sự kiện', /bao cao su kien/, /^lap bao cao/), task('Email báo cáo toàn MMH', /email bao cao/),
         L.some(function(t){ return /follow|chuyen doi|lien he lan dau/.test(ehNorm_(t.title)); }) ? { t: 'Số follow-up khách đã nhập', ok: L.some(function(t){ return ehgNum_(t.fuTotal) > 0; }) || (EV.past && L.every(function(t){ return !/follow|chuyen doi|lien he lan dau/.test(ehNorm_(t.title)) || ehS_(t.status) === 'Xong'; })) } : null,
         { t: 'Phụ trách chính đóng sự kiện', ok: !!ehS_(e.closedAt) }]
  };
  var prev = true;
  return EHG_GATES.map(function(g){
    var crit = ehGateEvid_(g.k, C[g.k].filter(Boolean), EV, L); if (EV.past && /^G[123]$/.test(g.k)) crit.forEach(function(c){ c.ok = true; });   /* đã diễn ra ⇒ các cổng trước sự kiện coi như đã qua */
    var miss = crit.filter(function(c){ return !c.ok; }), due = at(g), pass = !miss.length && crit.length > 0;
    var s = pass ? 'pass' : (due && due < today ? 'late' : due && ehDays_(today, due) <= 5 ? 'risk' : 'open');
    var o = { k: g.k, name: g.name, phase: g.phase, due: due, state: s, crit: crit, miss: miss.map(function(c){ return c.t; }), cur: prev && !pass };
    if (!pass) prev = false;
    return o;
  });
}
function ehgExpo_(e){ return /trien lam|exhibition|booth/.test(ehNorm_(ehS_(e.type) + ' ' + ehS_(e.name))); }   /* triển lãm: không bắt buộc file đăng ký */
function ehgStuck_(G){ return G.filter(function(g){ return g.state === 'late'; })[0] || null; }

/* ══════════ ②③ LƯU: đối tác · luật · nguồn đăng ký · thông báo ══════════ */
function ehgTok_(){ return Utilities.getUuid().replace(/-/g, '').slice(0, 16); }
function ehSave4_(ss, me, op, d, events, evBy, now){
  if (!/^(partner|rules|reg|notice|dk)\./.test(op)) return null;
  var ensure = function(n){ if (!ss.getSheetByName(n)){ var sh = ss.insertSheet(n); sh.getRange(1, 1, 1, EH.COLS[n].length).setValues([EH.COLS[n]]).setFontWeight('bold').setBackground('#2C4A5E').setFontColor('#FFFFFF'); sh.setFrozenRows(1); } };
  ['PARTNERS', 'PNOTICE', 'REG'].forEach(ensure);
  var ev = evBy[ehS_(d.eventId || d.id)];
  if (op === 'notice.send' || op === 'notice.skip' || op === 'notice.preview'){
    var N = ehRead_(ss, 'PNOTICE'), n = d.nid ? N.filter(function(x){ return ehS_(x.id) === ehS_(d.nid); })[0] : null;
    if (n) ev = evBy[ehS_(n.eventId)];
  }
  if (!ev) return { ok:false, error:'Không thấy sự kiện.' };
  if (!ehCanEv_(me, ev)) return { ok:false, code:'PERM', error:'Chỉ phụ trách chính của sự kiện hoặc quản lý được làm việc này.' };
  if (op === 'dk.save') return ehxSave_(ss, me, d, ev, now);   /* v3.2 — link đăng ký dùng chung (MKT_EventHubGhiDanh.gs) */
  var P = ehRead_(ss, 'PARTNERS');
  if (op === 'partner.save'){
    var name = ehS_(d.name); if (!name) return { ok:false, error:'Cần tên đối tác.' };
    var em = ehS_(d.email).replace(/[;\s]+/g, ',').replace(/^,|,$/g, ''), cc = ehS_(d.cc).replace(/[;\s]+/g, ',').replace(/^,|,$/g, '');
    if (em && !em.split(',').every(function(x){ return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x); })) return { ok:false, error:'Email chưa đúng.' };
    var p = d.pid ? P.filter(function(x){ return ehS_(x.id) === ehS_(d.pid); })[0] : null, isNew = !p;
    if (!p) p = { id: 'P' + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase(), eventId: ev.id, token: ehgTok_(), sample: ehS_(ev.sample) ? 'x' : '' };
    p.name = name; p.kind = ehS_(d.kind) || 'NPP'; p.contact = ehS_(d.contact); p.email = em; p.cc = cc; p.quota = ehgNum_(d.quota) || ''; p.srcKey = ehS_(d.srcKey); p.active = ehS_(d.active) === 'Không' ? 'Không' : 'Có'; p.note = ehS_(d.note); p.by = me.pic; p.at = now;
    if (isNew) ehAppend_(ss, 'PARTNERS', EH.COLS.PARTNERS, [p]); else ehPut_(ss, 'PARTNERS', EH.COLS.PARTNERS, p);
    ehLog_(ss, me, isNew ? 'Thêm đối tác' : 'Sửa đối tác', ev.id, '', name + (p.quota ? ' · chỉ tiêu ' + p.quota : ''));
    return { ok:true, partner: ehClean2_(p) };
  }
  if (op === 'partner.delete'){
    var px = P.filter(function(x){ return ehS_(x.id) === ehS_(d.pid); })[0]; if (!px) return { ok:true };
    ss.getSheetByName('PARTNERS').deleteRow(px._r); ehLog_(ss, me, 'Xoá đối tác', ev.id, '', ehS_(px.name));
    return { ok:true };
  }
  if (op === 'rules.save'){
    var cur = ehgRules_(ev), inp = d.rules || {};
    if ('on' in inp) cur.on = inp.on !== false && inp.on !== 'false';
    (inp.list || []).forEach(function(x){ var r = cur.list.filter(function(y){ return y.id === x.id; })[0]; if (!r) return;
      if ('on' in x) r.on = x.on === true || x.on === 'true'; if (x.mode === 'auto' || x.mode === 'confirm') r.mode = x.mode;
      if ('at' in x){ var at = String(x.at).toUpperCase().replace(/\s+/g, '').split(',').filter(function(s){ return /^D-\d{1,3}$/.test(s) || s === 'WEEKLY'; }).join(','); if (at) r.at = at.replace('WEEKLY', 'weekly'); } });
    ev.rules = JSON.stringify({ on: cur.on, list: cur.list.map(function(r){ return { id: r.id, on: r.on, at: r.at, mode: r.mode }; }) });
    ev.updatedAt = now; ev.updatedBy = me.pic; ehPut_(ss, 'EVENTS', EH.COLS.EVENTS, ev); ehLog_(ss, me, 'Luật thông báo', ev.id, '', ev.rules.slice(0, 400));
    return { ok:true, event: ehClean2_(ev) };
  }
  if (op === 'reg.save'){
    var ch = [];
    if ('regUrl' in d && ehS_(d.regUrl) !== ehS_(ev.regUrl)){ ev.regUrl = ehS_(d.regUrl); ch.push('Nguồn đăng ký'); }
    if ('target' in d && ehgNum_(d.target) !== ehgNum_(ev.target)){ ev.target = ehgNum_(d.target) || ''; ch.push('Mục tiêu ' + ev.target); }
    if ('regOn' in d && /^(Có|Không|)$/.test(ehS_(d.regOn)) && ehS_(d.regOn) !== ehS_(ev.regOn)){ ev.regOn = ehS_(d.regOn); ch.push(ev.regOn === 'Không' ? 'Không cần tuyển sinh' : 'Có tuyển sinh'); ehrBoCho_(ss, ev, me, now); }
    if ('regLoc' in d){ var lm = ehrChu_(ehrLoc_(d.regLoc)); if (lm !== ehrChu_(ehrLoc_(ev.regLoc))){ ev.regLoc = lm; var lo = ehrLoc_(lm); ch.push('Lọc đăng ký: ' + (lo.e === '*' ? 'cả tab' : lo.e || 'tự khớp tên') + (lo.t ? ', từ ' + ehD2_(lo.t) : '') + (lo.d ? ', đến ' + ehD2_(lo.d) : '')); } }
    if (ch.length){ ev.updatedAt = now; ev.updatedBy = me.pic; ehPut_(ss, 'EVENTS', EH.COLS.EVENTS, ev); ehLog_(ss, me, 'Tuyển sinh', ev.id, '', ch.join(' · ')); }
    EHR_NHO = {}; try { ehgRegTick_(true, ehS_(ev.id)); } catch(e){} CacheService.getScriptCache().remove('ehg_' + ehS_(ev.id));
    var R = ehgRegGet_(ss)[ev.id] || null, uD = ehS_(ev.regUrl) || (ehrLoc_(ev.regLoc).e ? ehrTongUrl_() : ''), chk = uD && !ehrTat_(ev) ? ehrTra_(ehrDem_(ev, uD, P.filter(function(q){ return ehS_(q.eventId) === ehS_(ev.id) && ehS_(q.active) !== 'Không'; }), events), uD) : null;
    return { ok:true, event: ehClean2_(ev), reg: R, check: chk };
  }
  /* ── thông báo ── */
  if (op === 'notice.many') return ehtGui_(ss, me, d, ev, now);   /* v2.8 — MKT_EventHubTuyen.gs */
  var NT = ehRead_(ss, 'PNOTICE'), R2 = ehgRegGet_(ss)[ev.id] || {}, today = ehIso_(new Date());
  if (op === 'notice.preview' || op === 'notice.send'){
    var nn = d.nid ? NT.filter(function(x){ return ehS_(x.id) === ehS_(d.nid); })[0] : null;
    var pid = nn ? ehS_(nn.partnerId) : ehS_(d.pid), rule = nn ? ehS_(nn.ruleId) : (ehS_(d.ruleId) || 'manual');
    var pt = P.filter(function(x){ return ehS_(x.id) === pid; })[0];
    if (!pt && op === 'notice.preview' && d.pt && ehS_(d.pt.name)) pt = { id: '', eventId: ev.id, name: ehS_(d.pt.name).slice(0, 80), kind: ehS_(d.pt.kind) || 'NPP', contact: ehS_(d.pt.contact), email: ehS_(d.pt.email), cc: '', quota: '', srcKey: '', token: 'xem-truoc', active: 'Có' };   /* v2.8: xem trước thư cho nơi nhận chưa lưu */
    if (!pt) return { ok:false, error:'Không thấy đối tác.' };
    var st2 = ehgStats_(ev, R2, P, today), m = ehgMail_(ev, pt, rule, st2, d.intro, R2), snap = JSON.stringify(ehtSo_(st2, R2));
    if (op === 'notice.preview') return { ok:true, mail: m };
    if (d.self){   /* Owner tự gửi từ hộp thư của mình ⇒ chỉ ghi nhận */
      if (nn){ nn.status = 'Tự gửi'; nn.sentAt = now; nn.by = me.pic; nn.snap = snap; nn.body = m.text; ehPut_(ss, 'PNOTICE', EH.COLS.PNOTICE, nn); }
      else ehAppend_(ss, 'PNOTICE', EH.COLS.PNOTICE, [{ id: 'PN' + ehgTok_().slice(0, 10), key: '', eventId: ev.id, ruleId: rule, partnerId: pid, to: m.to, cc: m.cc, subject: m.subject, mode: 'self', status: 'Tự gửi', due: today, sentAt: now, by: me.pic, note: '', sample: ehS_(ev.sample) ? 'x' : '', snap: snap, body: m.text }]);
      ehLog_(ss, me, 'Thông báo đối tác', ev.id, '', 'Tự gửi: ' + ehS_(pt.name) + ' · ' + m.subject);
      return { ok:true, notices: ehRead_(ss, 'PNOTICE').filter(function(x){ return ehS_(x.eventId) === ev.id; }).map(ehtNt_) };
    }
    var res = ehgSend_(ev, pt, m, me);
    if (nn){ nn.status = res.ok ? 'Đã gửi' : 'Lỗi'; nn.sentAt = now; nn.by = me.pic; nn.note = res.err || ''; nn.to = m.to; nn.cc = m.cc; nn.subject = m.subject; nn.snap = snap; nn.body = m.text; ehPut_(ss, 'PNOTICE', EH.COLS.PNOTICE, nn); }
    else ehAppend_(ss, 'PNOTICE', EH.COLS.PNOTICE, [{ id: 'PN' + ehgTok_().slice(0, 10), key: '', eventId: ev.id, ruleId: rule, partnerId: pid, to: m.to, cc: m.cc, subject: m.subject, mode: 'manual', status: res.ok ? 'Đã gửi' : 'Lỗi', due: today, sentAt: now, by: me.pic, note: res.err || '', sample: ehS_(ev.sample) ? 'x' : '', snap: snap, body: m.text }]);
    ehLog_(ss, me, 'Thông báo đối tác', ev.id, '', (res.ok ? 'Đã gửi: ' : 'Lỗi gửi: ') + ehS_(pt.name) + ' · ' + m.subject);
    if (!res.ok) return { ok:false, error: res.err };
    return { ok:true, sent: res.note || 'Đã gửi', notices: ehRead_(ss, 'PNOTICE').filter(function(x){ return ehS_(x.eventId) === ev.id; }).map(ehtNt_) };
  }
  if (op === 'notice.skip'){
    var ns = NT.filter(function(x){ return ehS_(x.id) === ehS_(d.nid); })[0]; if (!ns) return { ok:true };
    ns.status = 'Bỏ qua'; ns.by = me.pic; ns.sentAt = now; ehPut_(ss, 'PNOTICE', EH.COLS.PNOTICE, ns);
    return { ok:true, notices: ehRead_(ss, 'PNOTICE').filter(function(x){ return ehS_(x.eventId) === ev.id; }).map(ehtNt_) };
  }
  return { ok:false, error:'Không rõ thao tác ' + op };
}

/* ── email gửi đối tác (thư thường, tiếng Việt trang trọng; tên người gửi = Owner) ── */
function ehgMail_(ev, pt, rule, st, intro, R){
  var U = ehUsers_(), ow = ehS_(ev.Owner) || 'Marketing', owMail = U[ow] ? U[ow].email : '', title = U[ow] && U[ow].title ? U[ow].title : 'Marketing';
  var when = ehgDmy_(ev.start) + (ehS_(ev.end) && ev.end !== ev.start ? ' – ' + ehgDmy_(ev.end) : '');
  var where = [ehS_(ev.venue), ehS_(ev.city)].filter(String).join(', ');
  var link = EHG.APP_P + '?k=' + encodeURIComponent(ehS_(pt.token));
  var rows = [];
  rows.push(['Sự kiện', ehS_(ev.name)], ['Thời gian', when + (st.dleft != null && st.dleft >= 0 ? ' (còn ' + st.dleft + ' ngày)' : '')]);
  if (where) rows.push(['Địa điểm', where]);
  var tat = ehrTat_(ev); if (!tat) rows = rows.concat(ehtDong_(ev, pt, st, R));   /* v3.1: sự kiện không cần tuyển sinh ⇒ thư chỉ báo lịch, không có số khách */
    /* v2.8: hoàn tất / chưa hoàn tất, MMH mời / nhà phân phối mời, còn thiếu */
  var lead = intro ? String(intro) :
    rule === 'final' ? (st.dleft === 1 ? 'MANI Medical Hanoi xin thông báo sự kiện diễn ra vào ngày mai, thông tin chi tiết như sau:' : 'MANI Medical Hanoi xin thông báo lịch sự kiện, thông tin chi tiết như sau:') :
    rule === 'thieu' ? 'MANI Medical Hanoi xin thông báo số khách đăng ký hiện chưa đạt mục tiêu của sự kiện, thông tin chi tiết như sau:' :
    rule === 'low' ? 'MANI Medical Hanoi xin thông báo số khách đăng ký qua Quý đối tác hiện chưa đạt chỉ tiêu đã thống nhất, thông tin chi tiết như sau:' :
    'MANI Medical Hanoi xin gửi Quý đối tác cập nhật tuyển sinh của sự kiện như sau:';
  var td = 'padding:5px 14px 5px 0;vertical-align:top;border-bottom:1px solid #E3EAF2';
  var html = '<div style="font-family:Aptos,Calibri,Arial,sans-serif;font-size:14px;line-height:1.55;color:#232C36">' +
    '<p>Kính gửi Quý đối tác ' + ehH_(ehS_(pt.name)) + (ehS_(pt.contact) ? ' (' + ehH_(pt.contact) + ')' : '') + ',</p><p>' + ehH_(lead).replace(/\n/g, '<br>') + '</p>' +
    '<table style="border-collapse:collapse;margin:4px 0 14px">' + rows.map(function(r){ return '<tr><td style="' + td + ';color:#4F5B68">' + ehH_(r[0]) + '</td><td style="' + td + ';font-weight:600">' + ehH_(r[1]) + '</td></tr>'; }).join('') + '</table>' +
    (tat ? '' : '<p>Quý đối tác có thể xem số đăng ký cập nhật hằng ngày tại: <a href="' + link + '">' + link + '</a></p>') +
    '<p>Mọi trao đổi xin vui lòng phản hồi email này.</p><p>Trân trọng,<br><b>' + ehH_(ow) + '</b><br>' + ehH_(title) + ' · MANI Medical Hanoi</p></div>';
  var text = 'Kính gửi Quý đối tác ' + ehS_(pt.name) + ',\n\n' + lead + '\n\n' + rows.map(function(r){ return '- ' + r[0] + ': ' + r[1]; }).join('\n') +
    (tat ? '' : '\n\nXem số đăng ký cập nhật hằng ngày: ' + link) + '\n\nTrân trọng,\n' + ow + '\n' + title + ' · MANI Medical Hanoi';
  var subj = (rule === 'final' ? 'Thông báo lịch sự kiện' : rule === 'thieu' || rule === 'low' ? 'Thông báo số khách còn thiếu' : 'Cập nhật tuyển sinh') + ': ' + ehS_(ev.name) + ' (' + when + ')';
  var cc = [ehS_(pt.cc), owMail].filter(String).join(',');
  return { to: ehS_(pt.email), cc: cc, subject: subj, html: html, text: text, from: ow };
}
var EHG_DOW = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
function ehgDmy_(iso){ var d = ehDate_(iso); return d ? EHG_DOW[d.getDay()] + ', ' + Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy') : ''; }
function ehgSend_(ev, pt, m, me){
  if (!m.to) return { ok:false, err:'Đối tác chưa có email.' };
  if (ehS_(ev.sample)) return { ok:true, note:'Dữ liệu mẫu — không gửi email thật' };
  var U = ehUsers_(), owMail = U[ehS_(ev.Owner)] ? U[ehS_(ev.Owner)].email : '';
  try {
    var msg = { to: m.to, subject: m.subject, body: m.text, htmlBody: m.html, name: (ehS_(ev.Owner) || 'Marketing') + ' · MANI Medical Hanoi' };
    if (m.cc) msg.cc = m.cc; if (owMail) msg.replyTo = owMail;
    mmhMail_(msg); return { ok:true };
  } catch(e){ return { ok:false, err: String(e && e.message || e).slice(0, 200) }; }
}

/* ══════════ ③④ HẰNG NGÀY: luật thông báo + cổng tắc (gọi ở trigger ehDaily) ══════════ */
function ehgDaily_(opt){
  opt = opt || {};
  var ss = ehBook_(), today = ehIso_(new Date()), now = ehNow_(), dow = new Date().getDay();
  var pr0 = PropertiesService.getScriptProperties();
  if (!opt.dry && !opt.force){ if (pr0.getProperty('EHG_DAY') === today) return { ok:true, skip:'Đã chạy hôm nay' }; pr0.setProperty('EHG_DAY', today); }
  ['PARTNERS', 'PNOTICE', 'REG'].forEach(function(n){ if (!ss.getSheetByName(n)) ehEnsureTabs_(ss); });
  var events = ehRead_(ss, 'EVENTS'), P = ehRead_(ss, 'PARTNERS'), NT = ehRead_(ss, 'PNOTICE'), T = ehRead_(ss, 'TASKS'), REG = ehgRegGet_(ss);
  T = T.filter(function(t){ return ehTaskFix_(t.title) !== null; }); events = events.filter(function(e){ var st = ehS_(e.start).slice(0, 10); return !st || st >= EH.FY_FROM; });   /* v2.4 */
  var have = {}; NT.forEach(function(n){ if (ehS_(n.key)) have[ehS_(n.key)] = 1; });
  var add = [], sent = 0, owners = {}, internal = [], U = ehUsers_(), mgrs = ehMgrs_(ss), feed = [];
  events.forEach(function(e){
    if (ehS_(e.state) === 'Huỷ' || ehS_(e.follow) === 'Không' || ehS_(e.closedAt) || !ehS_(e.start)) return;
    var dl = ehDays_(today, ehS_(e.start)); if (dl < 0) return;
    var RU = ehgRules_(e); if (!RU.on) return;
    var st = ehgStats_(e, REG[e.id], P, today), pace = ehgPace_(e, today);
    RU.list.forEach(function(r){
      if (!r.on || (r.id !== 'final' && !ehrCan_(e) && !st.reg)) return;   /* v3.1: không tuyển sinh ⇒ chỉ còn thông báo lịch */
      var hit = String(r.at).split(',').some(function(a){ return a === 'weekly' ? (dow === 1 && dl <= 35 && dl > 1) : ('D-' + dl) === a; }); if (!hit) return;
      if (r.to === 'internal'){
        if (st.target && st.via === 'file' && st.reg < st.target * pace * .9) internal.push({ e: e, st: st });   /* CUSTOMER LIST thường chỉ đủ sau sự kiện ⇒ không kết luận chậm */
        return;
      }
      st.byP.forEach(function(bp){
        var pt = P.filter(function(x){ return ehS_(x.id) === bp.id; })[0]; if (!pt || !ehS_(pt.email)) return;
        if (r.to === 'below' && !(bp.quota && bp.n != null && bp.n < bp.quota * pace * .9)) return;
        var key = e.id + '|' + r.id + '|' + bp.id + '|' + today; if (have[key]) return; have[key] = 1;
        var m = ehgMail_(e, pt, r.id, st, '', REG[e.id]), row = { id: 'PN' + ehgTok_().slice(0, 10), key: key, eventId: e.id, ruleId: r.id, partnerId: bp.id, to: m.to, cc: m.cc, subject: m.subject,
          mode: r.mode, status: 'Chờ gửi', due: today, sentAt: '', by: 'Hệ thống', note: '', sample: ehS_(e.sample) ? 'x' : '' };
        if (r.mode === 'auto' && !opt.dry){ var res = ehgSend_(e, pt, m, null); row.status = res.ok ? 'Đã gửi' : 'Lỗi'; row.sentAt = now; row.note = res.err || res.note || ''; row.snap = JSON.stringify(ehtSo_(st, REG[e.id])); row.body = m.text; if (res.ok) sent++; }
        else if (ehS_(e.Owner)) (owners[ehS_(e.Owner)] = owners[ehS_(e.Owner)] || []).push({ e: e, pt: pt, row: row });
        add.push(row);
      });
    });
  });
  /* cổng quá mốc chưa đạt ⇒ báo 1 lần / cổng (Owner + quản lý) */
  var pr = PropertiesService.getScriptProperties(), seen = {}, first = !pr.getProperty('EHG_LATE'); try { seen = JSON.parse(pr.getProperty('EHG_LATE') || '{}'); } catch(e){}
  var stuck = [], X6 = ehEvidCtx_(ss);   /* lần chạy đầu: chỉ ghi nhận các cổng đang tắc (không dồn email), từ hôm sau mới báo cổng MỚI tắc */
  events.forEach(function(e){
    if (ehS_(e.sample) || ehS_(e.state) === 'Huỷ' || ehS_(e.follow) === 'Không' || ehS_(e.closedAt) || !ehS_(e.start) || !ehActive_(e, today)) return;
    var G = ehgGates_(e, T, REG[e.id], P, today, X6), g = ehgStuck_(G); if (!g) return;
    var k = e.id + '|' + g.k; if (seen[k]) return; seen[k] = today; if (!first) stuck.push({ e: e, g: g });
  });
  var out = { ok: true, dry: !!opt.dry, notices: add.length, sent: sent, owners: Object.keys(owners), internal: internal.length, stuck: stuck.map(function(x){ return x.e.name + ' · ' + x.g.k + ' ' + x.g.name + ': ' + x.g.miss.join(', '); }) };
  if (opt.dry) return out;
  if (add.length) ehAppend_(ss, 'PNOTICE', EH.COLS.PNOTICE, add);
  pr.setProperty('EHG_LATE', JSON.stringify(seen));
  var mail = function(pic, subj, paras, url, kind, lines){
    var u = U[pic]; if (u && u.email){ var L = ehLetter_(pic, paras); try { mmhMail_({ to: u.email, subject: subj, body: L.text, htmlBody: L.html, name: 'Sự kiện MKT · MMH' }); } catch(e){} }
    feed.push(['N' + ehgTok_().slice(0, 12), new Date(), pic, 'event', kind, subj.replace(/^\[Sự kiện MKT\]\s*/, '').slice(0, 300), lines.join('\n').slice(0, 900), url, 'Hệ thống', '', '', '']);
  };
  Object.keys(owners).forEach(function(ow){
    var L = owners[ow].filter(function(x){ return !ehS_(x.e.sample); }); if (!L.length) return;
    var evs = {}; L.forEach(function(x){ evs[x.e.id] = x.e; });
    var lines = L.map(function(x){ return '• ' + ehS_(x.pt.name) + ' — ' + EHG.RULE_VI[x.row.ruleId] + ' · ' + ehS_(x.e.name); });
    mail(ow, '[Sự kiện MKT] ' + L.length + ' thông báo đối tác chờ bạn gửi', [{ html: '<p>Đến mốc gửi thông báo cho đối tác / NPP theo luật đã đặt. Mở app, xem trước nội dung rồi bấm <b>Gửi</b> (email đi tên bạn, đối tác trả lời về hộp thư của bạn):</p><ul style="padding-left:20px">' +
      Object.keys(evs).map(function(id){ return '<li><a href="' + EH.APP_URL + '#ev-' + encodeURIComponent(id) + '/partners">' + ehH_(ehEvLine_(evs[id])) + '</a> — ' + L.filter(function(x){ return x.e.id === id; }).map(function(x){ return ehH_(x.pt.name); }).join(', ') + '</li>'; }).join('') + '</ul>',
      text: lines.join('\n') }], EH.APP_URL + '#ev-' + encodeURIComponent(L[0].e.id) + '/partners', 'partner', lines);
  });
  if (internal.length || stuck.length){
    var to = {}; mgrs.forEach(function(m){ to[m] = 1; }); internal.concat(stuck).forEach(function(x){ if (ehS_(x.e.Owner)) to[ehS_(x.e.Owner)] = 1; });
    Object.keys(to).forEach(function(pic){
      var mineI = internal.filter(function(x){ return mgrs.indexOf(pic) >= 0 || ehS_(x.e.Owner) === pic; }), mineS = stuck.filter(function(x){ return mgrs.indexOf(pic) >= 0 || ehS_(x.e.Owner) === pic; });
      if (!mineI.length && !mineS.length) return;
      var paras = [], lines = [];
      if (mineI.length){ paras.push({ html: '<p><b>Tuyển sinh chậm so với nhịp cần đạt</b>:</p><ul style="padding-left:20px">' + mineI.map(function(x){ return '<li><a href="' + EH.APP_URL + '#ev-' + encodeURIComponent(x.e.id) + '/reg">' + ehH_(ehS_(x.e.name)) + '</a> — ' + x.st.reg + '/' + x.st.target + ' đăng ký (' + x.st.pct + '%), lẽ ra ≈ ' + x.st.paceN + ' · còn ' + x.st.dleft + ' ngày</li>'; }).join('') + '</ul>', text: '' });
        mineI.forEach(function(x){ lines.push('• Tuyển sinh chậm: ' + ehS_(x.e.name) + ' ' + x.st.reg + '/' + x.st.target); }); }
      if (mineS.length){ paras.push({ html: '<p><b>Sự kiện đang tắc ở cổng kiểm soát</b> (đã quá mốc mà chưa đủ điều kiện):</p><ul style="padding-left:20px">' + mineS.map(function(x){ return '<li><a href="' + EH.APP_URL + '#ev-' + encodeURIComponent(x.e.id) + '">' + ehH_(ehS_(x.e.name)) + '</a> — ' + x.g.k + ' ' + ehH_(x.g.name) + ' (mốc ' + ehD2_(x.g.due) + '): thiếu ' + ehH_(x.g.miss.join('; ')) + '</li>'; }).join('') + '</ul>', text: '' });
        mineS.forEach(function(x){ lines.push('• Tắc ' + x.g.k + ' ' + x.g.name + ': ' + ehS_(x.e.name)); }); }
      paras.forEach(function(p){ p.text = lines.join('\n'); });
      mail(pic, '[Sự kiện MKT] ' + [mineI.length ? mineI.length + ' sự kiện tuyển sinh chậm' : '', mineS.length ? mineS.length + ' sự kiện đang tắc' : ''].filter(String).join(' · '), [paras[0]].concat(paras.slice(1)), EH.APP_URL + '#board', 'gate', lines);
    });
  }
  if (feed.length) ehFeed_(feed);
  ehBust_();
  return out;
}
/* thứ Hai — bảng tuyển sinh + cổng cho quản lý (nối vào email tổng hợp tuần của ehDaily_) */
function ehgWeekly_(events, T, today){
  var ss = ehBook_(), REG = ehgRegGet_(ss), P = ehRead_(ss, 'PARTNERS'), rows = [], X6 = ehEvidCtx_(ss);
  events.filter(function(e){ return !ehS_(e.sample) && ehActive_(e, today) && ehS_(e.start) && ehDays_(today, ehS_(e.start)) <= 45; })
    .sort(function(a, b){ return a.start < b.start ? -1 : 1; }).forEach(function(e){
      var st = ehgStats_(e, REG[e.id], P, today), G = ehgGates_(e, T, REG[e.id], P, today, X6), cur = G.filter(function(g){ return g.cur; })[0], sk = ehgStuck_(G);
      rows.push({ e: e, st: st, cur: cur, sk: sk });
    });
  if (!rows.length) return { html: '', text: '' };
  var td = 'padding:6px 10px;border-bottom:1px solid #E3EAF2;text-align:left;vertical-align:top';
  return { html: '<p><b>Tuyển sinh & cổng kiểm soát</b> (sự kiện 45 ngày tới)</p><table style="border-collapse:collapse;font-size:13.5px;margin:0 0 12px"><tr><th style="' + td + '">Sự kiện</th><th style="' + td + '">Đăng ký / mục tiêu</th><th style="' + td + '">Nhịp cần đạt</th><th style="' + td + '">Giai đoạn</th><th style="' + td + '">Đang tắc</th></tr>' +
    rows.map(function(r){ var low = !ehrTat_(r.e) && r.st.target && r.st.via === 'file' && r.st.reg < r.st.paceN * .9;
      return '<tr><td style="' + td + '"><a href="' + EH.APP_URL + '#ev-' + encodeURIComponent(r.e.id) + '/reg">' + ehH_(r.e.name) + '</a><br><span style="color:#4F5B68">' + ehD2_(r.e.start) + '</span></td><td style="' + td + (low ? ';color:#B83A2E;font-weight:600' : '') + '">' + (ehrTat_(r.e) ? 'Không cần tuyển sinh' : r.st.reg + (r.st.target ? ' / ' + r.st.target + ' (' + r.st.pct + '%)' : '')) + '</td><td style="' + td + '">' + (r.st.target && !ehrTat_(r.e) ? '≈ ' + r.st.paceN : '—') +
        '</td><td style="' + td + '">' + (r.cur ? ehH_(r.cur.k + ' · ' + r.cur.name) : 'Đã qua mọi cổng') + '</td><td style="' + td + (r.sk ? ';color:#B83A2E' : ';color:#888') + '">' + (r.sk ? ehH_(r.sk.miss.join('; ')) : '—') + '</td></tr>'; }).join('') + '</table>',
    text: 'Tuyển sinh & cổng kiểm soát:\n' + rows.map(function(r){ return '- ' + r.e.name + ' · ' + r.st.reg + (r.st.target ? '/' + r.st.target : '') + (r.sk ? ' · tắc ' + r.sk.k + ': ' + r.sk.miss.join('; ') : ''); }).join('\n') };
}

/* ══════════ ⑤ TRANG ĐỐI TÁC (không đăng nhập — chỉ số đếm) ══════════ */
function ehPartner_(p){
  var k = String(p.k || '').trim(); if (!/^[a-f0-9]{16}$/.test(k)) return { ok:false, error:'Link không hợp lệ.' };
  var c = CacheService.getScriptCache(), hit = c.get('ehp_' + k); if (hit) try { return JSON.parse(hit); } catch(e){}
  var ss = ehBook_(), P = ehRead_(ss, 'PARTNERS'), pt = P.filter(function(x){ return ehS_(x.token) === k; })[0];
  if (!pt || ehS_(pt.active) === 'Không') return { ok:false, error:'Link đã hết hiệu lực. Vui lòng liên hệ MANI Medical Hanoi.' };
  var ev = ehRead_(ss, 'EVENTS').filter(function(e){ return ehS_(e.id) === ehS_(pt.eventId); })[0]; if (!ev) return { ok:false, error:'Không thấy sự kiện.' };
  var today = ehIso_(new Date()), R = ehgRegGet_(ss)[ev.id] || {}, st = ehgStats_(ev, R, P, today), mine = st.byP.filter(function(x){ return x.id === ehS_(pt.id); })[0] || {};
  var days = {}; if (R.f && R.f.days && Object.keys(R.f.days).length) days = R.f.days; else { var prev = 0; Object.keys(R.hist || {}).sort().forEach(function(d){ days[d] = Math.max(0, R.hist[d] - prev); prev = R.hist[d]; }); }
  var out = { ok: true, partner: { name: ehS_(pt.name), quota: mine.quota || 0, n: mine.n }, event: { name: ehS_(ev.name), start: ehS_(ev.start), end: ehS_(ev.end || ev.start), city: ehS_(ev.city), venue: ehS_(ev.venue), type: ehS_(ev.type), format: ehS_(ev.format) },
    can: ehrTat_(ev) ? 0 : 1, target: st.target, reg: st.reg, conf: st.conf, pct: st.pct, paceN: st.paceN, dleft: st.dleft, days: days, at: R.at || '', owner: ehS_(ev.Owner), sample: !!ehS_(ev.sample) };
  try { c.put('ehp_' + k, JSON.stringify(out), 600); } catch(e){}
  return out;
}
/* chẩn đoán / chạy tay: action ehGate&key=…&op=status|reg|daily (dry) */
function ehGateApi_(p){
  if (String(p.key || '') !== ehKey_()) return { ok:false, error:'Sai khoá' };
  var op = String(p.op || 'status');
  if (op === 'reg') return ehgRegTick_(true);
  if (op === 'daily') return ehgDaily_({ dry: String(p.run || '') !== '1' });
  var last = {}; try { last = JSON.parse(PropertiesService.getScriptProperties().getProperty('EHG_LAST') || '{}'); } catch(e){}
  return { ok:true, ver: EHG.VER, last: last };
}
