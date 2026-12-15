/* ════════════════════════════════════════════════════════════════════
   MMH KPI FY68  ·  RH_KpiView.gs  (v1.0 — 07/10/2026)
   Cổng ĐỌC KPI cho MMH Report Hub (tab KPI). CHỈ ĐỌC — không ghi, không đổi logic KPI Sync / TurnoverLink.
   ────────────────────────────────────────────────────────────────────
   GET ?action=rhKpi&tk=<phiên đăng nhập Report Hub>&callback=…
     · Đọc sheet "5. Member KPI Monthly" (Target / Actual / Weight / % / % x W theo FY, quý, tháng)
       + "0. Staff List" (họ tên, phòng ban, nhóm, HOD / Team Leader).
     · Xác thực phiên email của Report Hub: khoá ký + danh sách người dùng ở file Training Master
       (sheet ẩn RH_Secret, RH_Users — do Training Hub tạo).
     · Phạm vi xem: Director thấy tất cả · HOD thấy cả phòng ban · Team Leader thấy nhóm mình · PIC chỉ thấy mình.
     · Đệm 60 giây (KPI Sync cập nhật ~1 phút / lần).
   ════════════════════════════════════════════════════════════════════ */

var RKV = {
  VERSION: '1.4',
  TRAINING_MASTER: '1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ',
  SHEET: '5. Member KPI Monthly',
  STAFF: '0. Staff List',
  HEADER_ROW: 4,
  TTL: 300
};

function doGet(e) {
  var p = (e && e.parameter) || {}, out;
  try { out = rkvRoute_(p); } catch (err) { out = {ok: false, error: String((err && err.message) || err)}; }
  var json = JSON.stringify(out);
  if (p.callback) {
    var cb = String(p.callback).replace(/[^\w$.]/g, '');
    return ContentService.createTextOutput(cb + '(' + json + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/** POST (URLSearchParams action + payload JSON) — cho nội dung dài (soạn / xem trước / gửi email KPI) */
function doPost(e) {
  var p = (e && e.parameter) || {}, out;
  try {
    if (p.payload) { var x = JSON.parse(p.payload); for (var k in x) if (k !== 'action') p[k] = x[k]; }
    out = rkvRoute_(p);
  } catch (err) { out = {ok: false, error: String((err && err.message) || err)}; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function rkvRoute_(p) {
  /* ⭐ 13/10/2026 — MMH_TestMode.gs: Chế độ TEST của Admin ⇒ email KPI chỉ về Admin, tiêu đề [TEST] */
  var tmErr = (typeof tmBegin_ === 'function') ? tmBegin_(p) : null;
  if (tmErr) return tmErr;
  var out = rkvRoute0_(p);
  return (typeof tmScrub_ === 'function') ? tmScrub_(out) : out;
}
function rkvRoute0_(p) {
  var a = String(p.action || 'ping');
  if (/^tm[A-Z]/.test(a) && typeof tmRoute_ === 'function') { var t = tmRoute_(a, p); if (t) return t; }
  if (a === 'ping') return {ok: true, service: 'MMH KPI', version: RKV.VERSION};
  if (a === 'rhKpi') return rkvKpi_(p);
  if (a === 'rhKpiTotal') return rkvTotal_(p);
  if (a === 'rhKpiMail') return rkvMail_(p, 'data');
  if (a === 'rhKpiMailPreview') return rkvMail_(p, 'preview');
  if (a === 'rhKpiMailSend') return rkvMail_(p, 'send');
  if (a === 'rhSeSend') return rkvSeSend_(p);                     /* ⭐ 23/10/2026: email tự đánh giá quý (file Word) */
  if (a === 'rhKpiSent') return rkvSent_(p);                       /* ⭐ v1.5 (09/11/2026): người dùng bấm "Đã gửi" (tự gửi từ email của mình) ⇒ thống kê gửi báo cáo */
  if (a === 'thdKpi') return kscThdApi_(p);                    /* 11/11/2026: KPI Dental Thailand theo file 04/11/2026 của Owen san (KpiThdFix.gs) */
  if (a === 'thAudit') return kscThAudit_(p);                   /* 30/11/2026: rà soát KPI nhóm Thái (chỉ đọc, KpiThaiAudit.gs) */
  if (a === 'kbiMiss') return kdkApi_(p);                         /* 02/12/2026: trễ hạn Report Hub ⇒ trừ điểm KBI (KpiDeadlineKbi.gs) */
  if (a === 'thevTab') return kttApi_(p);                        /* 02/12/2026: tab KPI của file sự kiện Thái (KpiThaiEventsTab.gs) */
  if (a === 'mirFix') return kscMirFix_(p);                      /* 08/12/2026: Target MIR C17-01 / C17-02 + định dạng % (KpiMirFix.gs) */
  if (a === 'staleDiag') return kscStaleDiag_(p);                /* 15/12/2026: ô Actual lệch số nguồn (3. Detail KPI bị khoá), kết quả vào tab ẩn _STALE_DIAG (KpiStaleDiag.gs) */
  if (a === 'mirDiag') return kscMirDiag_(p);                    /* 10/12/2026: chẩn đoán MIR, chỉ đọc (KpiMirFix.gs) */
  if (a === 'capDiag') return kscCapDiag_(p);                    /* 19/11/2026: chẩn đoán giới hạn 130% (chỉ đọc, KpiCapDiag.gs) */
  if (a === 'trDiag') return kscTrainDiag_(p);                   /* 09/11/2026: chẩn đoán KPI đào tạo (chỉ đọc, KpiTrainDiag.gs) */
  if (a === 'rpLog') return rplApi_(p);                           /* ⭐ 23/10/2026: thống kê gửi báo cáo (MMH_ReportLog.gs) */
  return {ok: false, error: 'Không tìm thấy chức năng: ' + a};
}

// ── đệm CacheService chia mảnh (giới hạn 100KB / khoá) ──
function rkvCacheGet_(key) {
  var sc = CacheService.getScriptCache(), n = sc.get(key + ':n');
  if (!n) return null;
  var keys = []; for (var i = 0; i < +n; i++) keys.push(key + ':' + i);
  var got = sc.getAll(keys), s = '';
  for (var j = 0; j < keys.length; j++) { if (got[keys[j]] == null) return null; s += got[keys[j]]; }
  try { return JSON.parse(s); } catch (e) { return null; }
}
function rkvCachePut_(key, obj, ttl) {
  try {
    var s = JSON.stringify(obj), parts = {}, n = 0;
    for (var i = 0; i < s.length; i += 90000) parts[key + ':' + (n++)] = s.substring(i, i + 90000);
    parts[key + ':n'] = String(n);
    CacheService.getScriptCache().putAll(parts, ttl);
  } catch (e) {}
}

function rkvNum_(v) {
  if (v === '' || v === null || v === undefined) return null;
  var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, ''));
  if (isNaN(n)) return null;
  return n === 0 ? 0 : Number(n.toPrecision(10));   // 10/12/2026: giữ số thật (trước làm tròn 4 chữ số ⇒ MIR 0,0297% thành 0,03%); app tự làm tròn khi hiển thị
}
function rkvKey_(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, ''); }

/** Đọc toàn bộ dữ liệu KPI (đệm 60 giây) */
function rkvData_() {
  var hit = rkvCacheGet_('rkv:data');
  if (hit) return hit;
  var ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById('1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0');
  var sh = ss.getSheetByName(RKV.SHEET);
  if (!sh) throw new Error('Không tìm thấy sheet "' + RKV.SHEET + '".');
  var lastR = sh.getLastRow(), lastC = sh.getLastColumn();
  var vals = sh.getRange(RKV.HEADER_ROW, 1, Math.max(1, lastR - RKV.HEADER_ROW + 1), lastC).getValues();
  var hd = vals[0].map(function(x){ return String(x || '').trim(); });
  var col = function(name){ return hd.indexOf(name); };
  var C = {dept: col('Department'), member: col('Member'), pos: col('Position'), code: col('KPI Code'), group: col('KPI Group'),
           name: col('KPI name'), unit: col('Unit'), agg: col('Agg')};
  // kỳ: "FY68", "Q1".."Q4", "202609".. — mỗi kỳ 5 cột Target / Actual / Weight / % / % x W
  var periods = [], P = {};
  hd.forEach(function(h, i){
    var m = h.match(/^(.+?) (Target|Actual|Weight|%|% x W)$/);
    if (!m) return;
    if (!P[m[1]]) { P[m[1]] = {}; periods.push(m[1]); }
    P[m[1]][m[2]] = i;
  });
  var rows = [];
  for (var r = 1; r < vals.length; r++) {
    var v = vals[r], mem = String(v[C.member] || '').trim(), code = String(v[C.code] || '').trim();
    if (!mem || !code) continue;
    rows.push({
      dept: String(v[C.dept] || '').trim(), member: mem, pos: String(v[C.pos] || '').trim(), code: code,
      group: String(v[C.group] || '').trim(), name: String(v[C.name] || '').trim(), unit: String(v[C.unit] || '').trim(),
      agg: String(v[C.agg] || '').trim(),
      v: periods.map(function(k){ var c = P[k]; return [rkvNum_(v[c.Target]), rkvNum_(v[c.Actual]), rkvNum_(v[c.Weight]), rkvNum_(v[c['%']]), rkvNum_(v[c['% x W']])]; })
    });
  }
  // Staff List: KPI Name (key) · Full name · Job title · Mgmt/Role · Team · Department
  var staff = {};
  var st = ss.getSheetByName(RKV.STAFF);
  if (st) {
    var sv = st.getRange(4, 1, Math.max(1, st.getLastRow() - 3), Math.min(st.getLastColumn(), 14)).getValues();
    var sh2 = sv[0].map(function(x){ return String(x || '').replace(/\s+/g, ' ').trim(); });
    var ci = function(re){ for (var i = 0; i < sh2.length; i++) if (re.test(sh2[i])) return i; return -1; };
    var K = {key: ci(/^KPI Name/i), full: ci(/^Full name/i), title: ci(/^Job title/i), role: ci(/^Mgmt/i), team: ci(/^Team$/i), dept: ci(/^Department/i), level: ci(/^Job level/i)};
    for (var i = 1; i < sv.length; i++) {
      var k = String(sv[i][K.key] || '').trim(); if (!k) continue;
      staff[k] = {full: String(sv[i][K.full] || '').trim(), title: String(sv[i][K.title] || '').trim(), role: String(sv[i][K.role] || '').trim(),
                  team: String(sv[i][K.team] || '').trim(), dept: String(sv[i][K.dept] || '').trim(), level: String(sv[i][K.level] || '').trim()};
    }
  }
  var data = {periods: periods, rows: rows, staff: staff, sync: rkvSync_(ss), at: new Date().toISOString()};
  rkvCachePut_('rkv:data', data, RKV.TTL);
  return data;
}

/** Xác thực phiên Report Hub (cùng cách Training Hub ký — RH_Auth.gs) */
function rkvViewer_(tk) {
  tk = String(tk || '').trim();
  var dot = tk.indexOf('.');
  if (dot < 10) return {err: 'Chưa đăng nhập bằng email.'};
  var sc = CacheService.getScriptCache(), secret = sc.get('rkv:sec'), users = null;
  try { users = JSON.parse(sc.get('rkv:users') || 'null'); } catch (e) {}
  if (!secret || !users) {
    var tm = SpreadsheetApp.openById(RKV.TRAINING_MASTER);
    var ss = tm.getSheetByName('RH_Secret'), us = tm.getSheetByName('RH_Users');
    if (!ss || !us) return {err: 'Chưa có danh sách người dùng Report Hub.'};
    secret = String(ss.getRange(2, 1).getValue() || '');
    var uv = us.getLastRow() < 2 ? [] : us.getRange(2, 1, us.getLastRow() - 1, 6).getValues();
    users = uv.filter(function(r){ return r[0] && r[1]; }).map(function(r){
      var e = String(r[0]).toLowerCase(), at = e.indexOf('@');
      return {local: at < 0 ? e : e.substring(0, at), pic: String(r[1]).trim(), level: String(r[2] || 'pic').toLowerCase().trim(),
              admin: r[3] === true || /^(true|x|1)$/i.test(String(r[3])), active: r[4] === '' || r[4] === true || /^(true|x|1)$/i.test(String(r[4])),
              session: Math.max(1, parseInt(r[5], 10) || 1)};
    });
    if (secret.length >= 32) sc.put('rkv:sec', secret, 21600);
    sc.put('rkv:users', JSON.stringify(users), 600);
  }
  if (secret.length < 32) return {err: 'Chưa có khoá đăng nhập.'};
  var data = tk.substring(0, dot), sig = tk.substring(dot + 1);
  var calc = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(data, secret)).replace(/=+$/, '');
  if (calc !== sig) return {err: 'Phiên đăng nhập không hợp lệ.'};
  var t;
  try { t = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(data)).getDataAsString()); } catch (e) { return {err: 'Phiên đăng nhập không hợp lệ.'}; }
  if (!t || !t.x || Date.now() > t.x) return {err: 'Phiên đăng nhập đã hết hạn.'};
  var u = users.filter(function(x){ return x.local === t.e; })[0];
  if (!u || !u.active) return {err: 'Tài khoản không còn quyền dùng Report Hub.'};
  if ((t.s || 1) !== u.session) return {err: 'Phiên đăng nhập đã bị đăng xuất từ xa.'};
  return {u: u};
}

/** Nhóm quản lý thêm (ngoài nhóm ghi trong Staff List) — Giang kiêm quản lý Surgical Sales */
var RKV_EXTRA_TEAMS = {Giang: ['Surgical Sales team']};
var RKV_DIRECTOR = 'Nguyễn Thị Thu Hà';

/** Phạm vi xem của 1 người (Director tất cả · HOD cả phòng · Team Leader nhóm mình · PIC chỉ mình) */
function rkvScope_(u, d) {
  var alias = {nguyenha: '', minhviet: 'Viet'}, mk = rkvKey_(u.pic);
  var myName = alias.hasOwnProperty(mk) ? alias[mk] : '';
  if (!myName) Object.keys(d.staff).forEach(function(k){ if (rkvKey_(k) === mk) myName = k; });
  var me = d.staff[myName] || {}, role = String(me.role || '').toLowerCase(), st = function(m){ return d.staff[m] || {}; };
  var scope, see;
  if (u.level === 'director' || /director/i.test(me.level || '') || mk === 'nguyenha') { scope = 'all'; see = function(){ return true; }; }
  else if (u.level === 'hod' || role === 'hod') { scope = 'dept'; var dp = rkvKey_(me.dept); see = function(m, dept){ return m === myName || (dp && rkvKey_(st(m).dept || dept) === dp); }; }
  else if (u.level === 'lead' || /team leader/.test(role)) {
    scope = 'team';
    var teams = [me.team].concat(RKV_EXTRA_TEAMS[myName] || []).filter(String).map(rkvKey_);
    see = function(m){ return m === myName || teams.indexOf(rkvKey_(st(m).team)) >= 0; };
  }
  else { scope = 'self'; see = function(m){ return m === myName; }; }
  return {myName: myName || u.pic, scope: scope, see: see};
}

/** KPI theo phạm vi người xem (+ danh bạ tổ chức gọn để điền form Setting Expectation) */
function rkvKpi_(p) {
  var vw = rkvViewer_(p.tk);
  if (vw.err) return {ok: false, code: 'AUTH', error: vw.err};
  var d = rkvData_(), sc = rkvScope_(vw.u, d);
  var rows = d.rows.filter(function(r){ return sc.see(r.member, r.dept); }), staff = {};
  rows.forEach(function(r){ if (d.staff[r.member]) staff[r.member] = d.staff[r.member]; });
  var org = Object.keys(d.staff).map(function(k){ var s = d.staff[k]; return {key: k, full: s.full, role: s.role, team: s.team, dept: s.dept, level: s.level}; });
  if (!org.some(function(o){ return /director/i.test(o.level || '') || /director/i.test(o.role || ''); })) org.push({key: '', full: RKV_DIRECTOR, role: 'Director', level: 'Director'});
  return {ok: true, me: sc.myName, scope: sc.scope, periods: d.periods, rows: rows, staff: staff, org: org, sync: d.sync || [], total: rkvCanTotal_(vw.u, sc), at: d.at, v: RKV.VERSION};
}

/** Email báo cáo KPI tháng — dùng nguyên mẫu email của KpiSyncCenter (kscMailData / kscMailHtml_ / kscMailSend) */
function rkvMail_(p, mode) {
  var vw = rkvViewer_(p.tk);
  if (vw.err) return {ok: false, code: 'AUTH', error: vw.err};
  var d = rkvData_(), sc = rkvScope_(vw.u, d), pic = String(p.pic || sc.myName).trim(), month = String(p.month || '').trim();
  if (!d.rows.some(function(r){ return r.member === pic; })) return {ok: false, error: 'Không có KPI của ' + pic + '.'};
  if (!sc.see(pic)) return {ok: false, code: 'FORBIDDEN', error: 'Bạn không xem được KPI của ' + pic + '.'};
  if (!/^\d{6}$/.test(month)) return {ok: false, error: 'Tháng không hợp lệ.'};
  if (mode === 'data') {
    var md = kscMailData(pic, month);
    if (!md.ok) return md;
    if (typeof mmhAddr_ === 'function') { md.to = mmhAddr_(md.to); md.cc = mmhAddr_(md.cc); }   /* 20/11/2026: nhân sự MMH ⇒ @mani.inc */
    return {ok: true, data: md};
  }
  /* ⭐ v1.4 (02/11/2026) — Biểu mẫu FM01 (MMHSOP_009): lý do đạt/chưa đạt từng KPI, hành động tháng tới, điểm nổi bật, khó khăn, hỗ trợ cần thiết + file Word đính kèm */
  var clip = function(v, n){ return String(v == null ? '' : v).slice(0, n); };
  var mapOf = function(v){ var o = v; if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { o = {}; } } var out = {};
    Object.keys(o || {}).slice(0, 60).forEach(function(k){ out[clip(k, 20)] = clip(o[k], 1500); }); return out; };
  var f = {pic: pic, month: month, greeting: String(p.greeting || ''), intro: String(p.intro || ''), showQ: String(p.showQ) !== '0',
           analysis: String(p.analysis || ''), highlights: String(p.highlights || ''), sign: String(p.sign || ''),
           reasons: mapOf(p.reasons), names: mapOf(p.names), next: clip(p.next, 3000), high: clip(p.high, 3000), chal: clip(p.chal, 3000), supp: clip(p.supp, 2000),
           subject: String(p.subject || ''), to: String(p.to || ''), cc: String(p.cc || ''), lang: p.lang === 'en' ? 'en' : '', by: vw.u.pic || ''};
  if (mode !== 'preview' && p.attB64) { f.attB64 = String(p.attB64); f.attName = clip(p.attName, 160); }
  else if (p.attName) f.attName = clip(p.attName, 160);
  if (mode !== 'preview' && vw.u.local) f.replyTo = vw.u.local + '@manimedicalhanoi.com';
  if (mode === 'preview') return kscMailPreview(f);
  /* ⭐ v1.5 (09/11/2026, người dùng yêu cầu): hệ thống KHÔNG gửi báo cáo KPI cho người khác nữa — chỉ gửi bản soạn sẵn (email + file Word)
     về email của CHÍNH người đăng nhập; người đó tự chuyển tiếp từ hộp thư của mình tới Trưởng bộ phận / Tổng Giám đốc / Kế toán. */
  var me = rkvMyMail_(vw.u);
  if (!me) return {ok: false, code: 'AUTH', error: f.lang === 'en' ? 'Your e-mail is unknown — sign in again.' : 'Chưa xác định được email của bạn — đăng nhập lại.'};
  var fwd = rkvFwd_(p, f.lang === 'en');
  f.to = me; f.cc = ''; f.self = true; f.fwdHtml = fwd.html; f.replyTo = '';
  if (/^\[TEST\]/i.test(f.subject)) f.subject = f.subject.replace(/^\[TEST\]\s*/i, '');
  var r = kscMailSend(f);
  if (r && r.ok) r.msg = (f.lang === 'en' ? 'Copy sent to ' + me + ' — send the official e-mail yourself' : 'Đã gửi bản sao về ' + me + ' — hãy tự gửi email chính thức từ hộp thư của bạn') + '.';
  if (r && r.ok) { r.message = r.msg; try { console.log('[rhKpiMailSend] ' + vw.u.pic + ' gửi KPI ' + pic + ' ' + month); } catch (e) {} }
  return r;
}

/* ⭐ v1.5 (09/11/2026) — POST rhKpiSent { tk, pic, kind: 'm' (month = yyyyMM) | 'q' (fy, q), to, lang } — người dùng tự gửi email báo cáo từ hộp thư
   của mình rồi bấm "Đã gửi" ⇒ ghi _MMH_REPORT_LOG (opt = user) để Thống kê gửi báo cáo tính đúng hạn / muộn. Chỉ chính người đó (hoặc người xem được KPI của pic). */
function rkvSent_(p) {
  var vw = rkvViewer_(p.tk);
  if (vw.err) return {ok: false, code: 'AUTH', error: vw.err};
  var d = rkvData_(), sc = rkvScope_(vw.u, d), pic = String(p.pic || sc.myName).trim();
  if (!sc.see(pic)) return {ok: false, code: 'FORBIDDEN', error: 'Bạn không xem được KPI của ' + pic + '.'};
  var en = p.lang === 'en', note = String(p.to || '').slice(0, 300);
  if (typeof rplAdd_ !== 'function') return {ok: true, logged: false};
  if (p.kind === 'q') {
    var fy = String(p.fy || '').replace(/\D/g, ''), q = String(p.q || '').toUpperCase();
    if (!fy || !/^Q[1-4]$/.test(q)) return {ok: false, error: 'Kỳ đánh giá không hợp lệ.'};
    rplAdd_('quarter', pic, 'FY' + fy + '-' + q, {by: vw.u.pic || '', opt: 'user', cal: en ? 'TH' : 'VN', note: note});
  } else {
    var m = String(p.month || '');
    if (!/^\d{6}$/.test(m)) return {ok: false, error: 'Tháng không hợp lệ.'};
    rplAdd_('kpi', pic, m, {by: vw.u.pic || '', opt: 'user', cal: en ? 'TH' : 'VN', note: note});
  }
  return {ok: true, logged: true};
}

/* ⭐ v1.5 (09/11/2026) — email của chính người đăng nhập (phiên Report Hub ghi phần trước @) + khung "chuyển tiếp tới" đặt đầu email */
function rkvMyMail_(u) { var l = String((u && u.local) || '').trim().toLowerCase(); return l ? (l.indexOf('@') > 0 ? l : l + '@manimedicalhanoi.com') : ''; }
function rkvFwd_(p, en) {
  var clean = function(s){ return String(s || '').split(/[,;\s]+/).map(function(e){ return e.trim(); }).filter(function(e){ return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); }).slice(0, 12).join(', '); };
  var to = clean(p.fwdTo), cc = clean(p.fwdCc);
  var esc = function(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var t1 = en ? 'Reference copy from the MMH system — NOT sent to anyone else. Send the official e-mail yourself from YOUR OWN mailbox' : 'Bản sao tham khảo từ hệ thống MMH — KHÔNG gửi cho ai khác. Hãy tự gửi email chính thức từ HỘP THƯ CỦA BẠN';
  var t2 = en ? 'Copy the content / Word file from here if you need them.' : 'Có thể sao chép nội dung / file Word từ email này.';
  var html = '<div style="font-family:Aptos,Calibri,Arial,sans-serif;font-size:12px;color:#5B4A12;background:#FFF8E1;border:1px solid #E8C86A;border-radius:6px;padding:8px 12px;margin:0 0 14px">' +
             '<b>' + esc(t1) + '</b><br>' + (to ? 'To: <b>' + esc(to) + '</b>' : '') + (cc ? ' &nbsp;·&nbsp; CC: <b>' + esc(cc) + '</b>' : '') + (to || cc ? '<br>' : '') + esc(t2) + '</div>';
  var text = t1 + '\n' + (to ? 'To: ' + to : '') + (cc ? ' · CC: ' + cc : '') + '\n' + t2 + '\n\n';
  return {to: to, cc: cc, html: html, text: text};
}

/* ════ v1.3 (07/10/2026) — TRẠNG THÁI NGUỒN DỮ LIỆU + TOTAL KPI (Admin / Director / HOD) ════
   · rhKpi trả thêm sync[]: bảng "A. NGUỒN DỮ LIỆU" của sheet KPI SYNC STATUS (Turnover, Training, KBI, MKT, CRM…) để app
     ghi rõ "doanh số tháng chưa chốt" thay vì để trống.
   · rhKpiTotal: dữ liệu màn Total KPI — 1. Objective & Strategy (mục tiêu chiến lược theo 4 góc nhìn F / C / P / L, KPI liên kết),
     3. Detail KPI (mọi mã KPI công ty: target / actual từng tháng, FY), 4. Rule (cách tính theo nhóm KPI + quy định vận hành),
     6. Member KPI Summarize (kết quả từng người theo FY / quý / tháng). Chỉ Admin, Director, HOD (phạm vi all / dept). */
function rkvStr_(v) { return String(v == null ? '' : v).replace(/\s+$/, '').replace(/^\s+/, ''); }
function rkvSync_(ss) {
  try {
    var sh = ss.getSheetByName('KPI SYNC STATUS'); if (!sh) return [];
    var v = sh.getRange(1, 1, Math.min(40, sh.getLastRow()), 9).getValues(), out = [], on = false;
    for (var i = 0; i < v.length; i++) {
      var a = rkvStr_(v[i][0]);
      if (/^Nguồn$/i.test(a)) { on = true; continue; }
      if (!on) continue;
      if (!a || /^B\./.test(a)) break;
      out.push({src: a, file: rkvStr_(v[i][1]), codes: rkvStr_(v[i][3]), mode: rkvStr_(v[i][4]), at: rkvStr_(v[i][5]), status: rkvStr_(v[i][6]), note: rkvStr_(v[i][8]).substring(0, 400)});
    }
    return out;
  } catch (e) { return []; }
}
function rkvCanTotal_(u, sc) { return !!(u && (u.admin || u.level === 'director' || u.level === 'hod')) || (sc && (sc.scope === 'all' || sc.scope === 'dept')); }
function rkvTotalData_() {
  var hit = rkvCacheGet_('rkv:total');
  if (hit) return hit;
  var ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById('1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0');
  var out = {head: [], persp: [], kpi: [], months: [], rules: [], guide: [], members: [], mperiods: [], colors: []};
  // 1. Objective & Strategy
  var s1 = ss.getSheetByName('1. Objective & Strategy');
  if (s1) {
    var v1 = s1.getRange(1, 1, Math.min(s1.getLastRow(), 80), 8).getValues();
    for (var r = 0; r < v1.length; r++) {
      if (/BUDGET|ACTUAL|GROWTH|RELAUNCH/i.test(rkvStr_(v1[r][1]) + rkvStr_(v1[r][4])) && !out.head.length) {
        [1, 4, 5, 6].forEach(function(c){ var l = rkvStr_(v1[r][c]); if (l) out.head.push({label: l, value: rkvStr_((v1[r + 1] || [])[c]), sub: rkvStr_((v1[r + 2] || [])[c])}); });
      }
      var b = rkvStr_(v1[r][1]), c2 = rkvStr_(v1[r][2]);
      if (/^[FCPL]$/.test(b) && c2) { out.persp.push({k: b, title: c2, obj: []}); continue; }
      if (/^[FCPL]\d+$/.test(c2) && out.persp.length) {
        out.persp[out.persp.length - 1].obj.push({code: c2, obj: rkvStr_(v1[r][3]), init: rkvStr_(v1[r][4]), link: rkvStr_(v1[r][5]), anchor: rkvStr_(v1[r][6])});
      }
    }
  }
  // 3. Detail KPI
  var s3 = ss.getSheetByName('3. Detail KPI');
  if (s3) {
    var v3 = s3.getRange(4, 1, Math.max(1, s3.getLastRow() - 3), s3.getLastColumn()).getValues(), h = v3[0].map(rkvStr_);
    var ix = function(n){ return h.indexOf(n); };
    var C = {code: ix('KPI Code'), parent: ix('Parent'), level: ix('Level'), gc: ix('Group code'), persp: ix('Perspective'), group: ix('KPI Group'),
             seg: ix('Segment · Country'), name: ix('Detail KPI'), unit: ix('Unit'), agg: ix('Agg'), ref: ix('Reference file for calculation'),
             fy67: ix('FY67 Actual'), tgt: ix('FY68 Target'), act: ix('FY68 Actual'), pct: ix('FY68 %'), mem: ix('Members involved')};
    var mT = [], mA = [];
    h.forEach(function(x, i){ var m = x.match(/^(\d{6}) (Target|Actual)$/); if (!m) return; if (m[2] === 'Target') { mT.push(i); out.months.push(m[1]); } else mA.push(i); });
    for (var i = 1; i < v3.length; i++) {
      var row = v3[i], code = rkvStr_(row[C.code]); if (!code) continue;
      out.kpi.push({code: code, parent: rkvStr_(row[C.parent]), level: rkvStr_(row[C.level]), gc: rkvStr_(row[C.gc]), p: rkvStr_(row[C.persp]),
        group: rkvStr_(row[C.group]), seg: rkvStr_(row[C.seg]), name: rkvStr_(row[C.name]), unit: rkvStr_(row[C.unit]), agg: rkvStr_(row[C.agg]),
        ref: rkvStr_(row[C.ref]), fy67: rkvNum_(row[C.fy67]), tgt: rkvNum_(row[C.tgt]), act: rkvNum_(row[C.act]), pct: rkvNum_(row[C.pct]),
        mem: rkvStr_(row[C.mem]), t: mT.map(function(c){ return rkvNum_(row[c]); }), a: mA.map(function(c){ return rkvNum_(row[c]); })});
    }
  }
  // 4. Rule
  var s4 = ss.getSheetByName('4. Rule');
  if (s4) {
    var v4 = s4.getRange(1, 1, Math.min(s4.getLastRow(), 80), 7).getValues(), part = '';
    for (var k = 0; k < v4.length; k++) {
      var bb = rkvStr_(v4[k][1]);
      if (/^A\./.test(bb)) { part = 'A'; continue; }
      if (/^B\./.test(bb)) { part = 'B'; continue; }
      if (part === 'A' && /^\d/.test(bb) && rkvStr_(v4[k][2])) out.rules.push({group: rkvStr_(v4[k][2]), kpis: rkvStr_(v4[k][3]).substring(0, 1500), vi: rkvStr_(v4[k][5]).substring(0, 3500), en: rkvStr_(v4[k][4]).substring(0, 3500), ref: rkvStr_(v4[k][6])});
      else if (part === 'B' && bb) out.guide.push(bb.substring(0, 600));
    }
  }
  // 6. Member KPI Summarize
  var s6 = ss.getSheetByName('6. Member KPI Summarize');
  if (s6) {
    var v6 = s6.getRange(3, 1, Math.max(2, s6.getLastRow() - 2), Math.min(s6.getLastColumn(), 26)).getValues(), h6 = v6[1].map(rkvStr_);
    out.colors = [2, 3, 4, 5].map(function(c){ return rkvStr_(v6[0][c]); });
    var f6 = h6.indexOf('FY68 TOTAL'); if (f6 < 0) f6 = 5;
    out.mperiods = h6.slice(f6).filter(String);
    for (var q = 2; q < v6.length; q++) {
      var mm = rkvStr_(v6[q][2]); if (!mm) continue;
      out.members.push({dept: rkvStr_(v6[q][1]), member: mm, full: rkvStr_(v6[q][3]), pos: rkvStr_(v6[q][4]),
        v: out.mperiods.map(function(_, j){ return rkvNum_(v6[q][f6 + j]); })});
    }
  }
  out.at = new Date().toISOString();
  rkvCachePut_('rkv:total', out, RKV.TTL);
  return out;
}
function rkvTotal_(p) {
  var vw = rkvViewer_(p.tk);
  if (vw.err) return {ok: false, code: 'AUTH', error: vw.err};
  var d = rkvData_(), sc = rkvScope_(vw.u, d);
  if (!rkvCanTotal_(vw.u, sc)) return {ok: false, code: 'FORBIDDEN', error: 'Total KPI chỉ dành cho Admin, Director và quản lý phòng ban.'};
  var t = rkvTotalData_();
  return {ok: true, v: RKV.VERSION, me: sc.myName, scope: sc.scope, sync: d.sync || [], head: t.head, persp: t.persp, kpi: t.kpi, months: t.months,
          rules: t.rules, guide: t.guide, members: t.members, mperiods: t.mperiods, colors: t.colors, at: t.at};
}

/* ════ 23/10/2026 — EMAIL TỰ ĐÁNH GIÁ QUÝ (Setting Expectation) ════
   ⭐ 02/11/2026: = Báo cáo KPI Quý (Biểu mẫu MMHSOP_009-FM02). Hạn: ngày 05 tháng đầu quý kế tiếp; To Trưởng bộ phận + Tổng Giám đốc, CC Kế toán (rhKpiMail).
   POST rhSeSend { tk, pic, fy (68), q ('Q1'..'Q4'), to, cc, subject, body (chữ thường), name (tên file), b64 (file Word), test, lang }
   · Người gửi phải xem được KPI của pic (cùng phạm vi rhKpi). Chỉ gửi tới email công ty.
   · Gửi thật ⇒ ghi nhận "quarter" FYxx-Qn vào _MMH_REPORT_LOG (MMH_ReportLog.gs) để thống kê đúng hạn / muộn. Bản thử ([TEST]) không ghi. */
function rkvSeSend_(p) {
  var vw = rkvViewer_(p.tk);
  if (vw.err) return {ok: false, code: 'AUTH', error: vw.err};
  var d = rkvData_(), sc = rkvScope_(vw.u, d), pic = String(p.pic || sc.myName).trim();
  if (!sc.see(pic)) return {ok: false, code: 'FORBIDDEN', error: 'Bạn không gửi được tự đánh giá của ' + pic + '.'};
  var fy = String(p.fy || '').replace(/\D/g, ''), q = String(p.q || '').toUpperCase();
  if (!fy || !/^Q[1-4]$/.test(q)) return {ok: false, error: 'Kỳ đánh giá không hợp lệ.'};
  var split = function(s){ return String(s || '').split(/[,;\s]+/).map(function(x){ return x.trim(); }).filter(function(x){ return x; }); };
  /* ⭐ v1.5 (09/11/2026): chỉ gửi về email của chính người đăng nhập (xem rkvMail_) */
  var me = rkvMyMail_(vw.u), test = String(p.test) === '1';
  if (!me) return {ok: false, code: 'AUTH', error: p.lang === 'en' ? 'Your e-mail is unknown — sign in again.' : 'Chưa xác định được email của bạn — đăng nhập lại.'};
  var fwd = rkvFwd_(p, p.lang === 'en'), to = [me], cc = [];
  var b64 = String(p.b64 || '');
  if (!b64 || b64.length > 7000000) return {ok: false, error: 'Thiếu file Word (hoặc file quá lớn).'};
  var en = p.lang === 'en', per = 'FY' + fy + ' ' + q;
  var name = String(p.name || (pic.replace(/\s+/g, '_') + '-Setting_Expectation-Term_' + fy + '_' + q + '.docx')).replace(/[\\\/:*?"<>|]+/g, '_');
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', name);
  var subject = String(p.subject || (en ? 'Quarterly KPI Report ' + per + ' (MMHSOP_009-FM02) · ' + pic : 'Báo cáo KPI Quý ' + per + ' (MMHSOP_009-FM02) · ' + pic));
  if (test && !/^\[TEST\]/.test(subject)) subject = '[TEST] ' + subject;
  var esc = function(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var body = String(p.body || '');
  var html = fwd.html + '<div style="font-family:Aptos,Calibri,Arial,sans-serif;font-size:11pt;color:#1A2340;line-height:1.55">' +
             esc(body).split(/\r?\n/).map(function(l){ return l ? '<div>' + l + '</div>' : '<div>&nbsp;</div>'; }).join('') + '</div>';
  var full = (d.staff[pic] && d.staff[pic].full) || pic, reply = vw.u.local ? vw.u.local + '@manimedicalhanoi.com' : '';
  if (test) subject = subject.replace(/^\[TEST\]\s*/, '');
  mmhMail_({to: me, subject: subject, htmlBody: html, body: fwd.text + body, attachments: [blob], name: full});
  return {ok: true, self: true, sent: {to: [me], cc: [], fwdTo: fwd.to, fwdCc: fwd.cc, at: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm')},
          message: (en ? 'Copy ' + per + ' sent to ' + me + ' — send the official e-mail yourself' : 'Đã gửi bản sao ' + per + ' về ' + me + ' — hãy tự gửi email chính thức từ hộp thư của bạn') + '.'};
}
