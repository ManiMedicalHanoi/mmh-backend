/* ════════════════════════════════════════════════════════════════════
   MMH Social Pulse — máy chủ (backend `social`, 03/12/2026). Hồ sơ: docs/social-pulse/ (spec v0.3, kế hoạch v0.2, bộ test đã khoá).
   Theo dõi 2 trang Facebook MANI Dental / MANI Ophthalmic + tài khoản quảng cáo Meta (CHỈ ĐỌC, khoá System User),
   lưu bài thị trường do nhân sự tự lưu (không tự cào Facebook), Claude tự gắn nhãn + tóm tắt (M2).
   - Khoá Meta / Claude CHỈ ở Script Properties (SP_META_TOKEN / SP_CLAUDE_KEY), Admin dán qua app ▸ Cài đặt — không bao giờ trả về app, LOG, email.
   - Mọi lệnh (trừ ping) cần phiên email công ty (Training Hub, như Report Hub / CRM). Admin = RH_Users cột Admin hoặc SP.ADMINS.
   - Không lưu tên / ảnh người bình luận.
   - Dữ liệu: Google Sheet "MMH Social Pulse" tự tạo lần đầu (Script Property SP_BOOK).
   ════════════════════════════════════════════════════════════════════ */
var SP = {
  VER: '0.1',
  MASTER: '1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ',      // Training Master (RH_Secret, RH_Users)
  BOOK_NAME: 'MMH Social Pulse',
  GRAPH: 'https://graph.facebook.com',
  API_V: 'v23.0',                       // đổi bằng Script Property SP_META_V
  TZ: 'Asia/Ho_Chi_Minh',
  ADMINS: ['mmh.product'],              // + RH_Users cột Admin
  BUDGET_MS: 270000,                    // 4,5 phút / lượt chạy (Apps Script dừng ở 6 phút)
  WHO_TTL: 1800,
  FREQ_WARN: 3,                         // tần suất quảng cáo > 3 ⇒ cảnh báo
  POST_DAYS: 90,                        // lấy bài 90 ngày gần nhất
  INS_DAYS: 30,                         // cập nhật chỉ số bài ≤ 30 ngày
  CM_DAYS: 14,                          // đếm bình luận bài ≤ 14 ngày
  BACKFILL: 3,                          // lấy bù 3 ngày chỉ số trang / quảng cáo
  MAX_POSTS: 300
};

function doGet(e) { var p = (e && e.parameter) || {}; return spOut_(spRoute_(p.action || 'ping', p), p.callback); }
function doPost(e) {
  var p = {};
  try { if (e && e.postData && e.postData.contents) p = JSON.parse(e.postData.contents); } catch (x) { p = {}; }
  var q = (e && e.parameter) || {};
  Object.keys(q).forEach(function (k) { if (p[k] === undefined) p[k] = q[k]; });
  return spOut_(spRoute_(p.action || 'ping', p), q.callback);
}
function spOut_(o, cb) {
  var s = JSON.stringify(o);
  if (cb && /^[A-Za-z_$][\w$.]{0,80}$/.test(cb)) return ContentService.createTextOutput(cb + '(' + s + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.JSON);
}

var SP_ROUTES = {
  spBoot: function (p, me) { return spBoot_(p, me); },
  spPosts: function (p, me) { return spPosts_(p, me); },
  spMarket: function (p, me) { return spMarket_(p, me); },
  spSave: function (p, me) { return spRid_(p, function () { return spSave_(p, me); }); },
  spWatch: function (p, me) { if (!me.isAdmin) return spDeny_(); return spRid_(p, function () { return spWatch_(p, me); }); },
  spSetup: function (p, me) { return spSetup_(p, me); },
  spDiag: function (p, me) { return spDiag_(p, me); }
};
/* lệnh được gọi bằng khoá (8 ký tự cuối Script ID) thay phiên — chỉ chẩn đoán / chạy ngay, không đọc / ghi khoá bí mật */
var SP_KEY_OK = { spDiag: 1, spSetup: 1 };

function spRoute_(action, p) {
  var t0 = spNow_();
  try {
    if (action === 'ping') return { ok: true, app: 'social', v: SP.VER };
    var fn = SP_ROUTES[action];
    if (!fn) return { ok: false, code: 'ACTION', error: 'Không nhận ra yêu cầu: ' + String(action).slice(0, 40) };
    var me = null;
    if (p.key && SP_KEY_OK[action] && spKeyOk_(p.key)) me = { local: 'key', pic: 'Hệ thống', isAdmin: false, byKey: true };
    else {
      me = spWho_(p);
      if (me.err) return { ok: false, code: 'AUTH', error: me.err };
    }
    var r = fn(p, me);
    if (r && typeof r === 'object' && r.ok === undefined) r.ok = true;
    return r;
  } catch (e) {
    var msg = spScrub_(e && e.message || e);
    spLog_('lệnh ' + action, 'lỗi', msg, spNow_() - t0);
    return { ok: false, code: 'ERR', error: msg };
  }
}
function spDeny_() { return { ok: false, code: 'DENY', error: 'Chỉ Admin được làm việc này.' }; }
function spKeyOk_(k) { var id = ''; try { id = ScriptApp.getScriptId(); } catch (e) {} return !!id && String(k) === id.slice(-8); }

/* ───────── tiện ích ───────── */
function spNow_() { return Date.now(); }
function spS_(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function spN_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function spLocal_(e) { return spS_(e).toLowerCase().split('@')[0]; }
function spTrue_(v) { return v === true || /^(true|1|x|yes|có)$/i.test(spS_(v)); }
function spSame_(a, b) { a = String(a || ''); b = String(b || ''); if (a.length !== b.length) return false; var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function spDay_(t) { return Utilities.formatDate(new Date(t === undefined ? spNow_() : t), SP.TZ, 'yyyy-MM-dd'); }
function spStamp_(t) { return Utilities.formatDate(new Date(t === undefined ? spNow_() : t), SP.TZ, 'yyyy-MM-dd HH:mm'); }
function spAddDays_(day, n) { var d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function spProps_() { return PropertiesService.getScriptProperties(); }
function spProp_(k, def) { var v = spProps_().getProperty(k); return v === null || v === undefined || v === '' ? def : v; }
function spJson_(k, def) { try { var v = spProps_().getProperty(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }

/** Bỏ mọi khoá bí mật khỏi chữ (lỗi, LOG, email). */
function spScrub_(s) {
  s = String(s === undefined || s === null ? '' : s);
  ['SP_META_TOKEN', 'SP_CLAUDE_KEY'].forEach(function (k) {
    var v = ''; try { v = spProps_().getProperty(k) || ''; } catch (e) {}
    if (v && v.length >= 8) s = s.split(v).join('[khoá]');
  });
  if (typeof SP_PTOK === 'object') for (var p in SP_PTOK) if (SP_PTOK[p] && SP_PTOK[p].length >= 8) s = s.split(SP_PTOK[p]).join('[khoá]');
  return s.replace(/(access_token=)[^&\s"']+/gi, '$1[khoá]').replace(/\bEAA[A-Za-z0-9]{16,}/g, '[khoá]')
    .replace(/sk-ant-[A-Za-z0-9_\-]+/g, '[khoá]').replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, '$1[khoá]');
}

/** Chống gửi trùng: cùng rid trong 6 giờ ⇒ trả lại kết quả cũ, không ghi lần 2. */
function spRid_(p, fn) {
  var rid = spS_(p.rid).slice(0, 80);
  var c = CacheService.getScriptCache(), k = rid ? 'sprid_' + rid : '';
  if (k) { try { var hit = c.get(k); if (hit) { var o = JSON.parse(hit); o.dup = true; return o; } } catch (e) {} }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận — thử lại sau ít giây.' };
  try {
    if (k) { try { var hit2 = c.get(k); if (hit2) { var o2 = JSON.parse(hit2); o2.dup = true; return o2; } } catch (e) {} }
    var r = fn();
    if (r && r.ok === undefined) r.ok = true;
    if (k && r && r.ok) { try { c.put(k, JSON.stringify(r), 21600); } catch (e) {} }
    return r;
  } finally { lock.releaseLock(); }
}

/* ───────── đăng nhập: phiên email công ty của Training Hub (giống du-tru-npp dwWho_) ───────── */
/** ⇒ { local, pic, level, admin, isAdmin, dept, title } hoặc { err } */
function spWho_(p) {
  var NEED = 'MMH Social Pulse chỉ dành cho nhân sự MMH — đăng nhập bằng email công ty.';
  var tk = spS_(p.tk), dot = tk.indexOf('.');
  if (dot < 10) return { err: NEED };
  var data = tk.substring(0, dot), sig = tk.substring(dot + 1), t;
  try { t = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(data)).getDataAsString()); } catch (e) { return { err: 'Phiên đăng nhập không hợp lệ.' }; }
  if (!t || !t.x || spNow_() > t.x) return { err: 'Phiên đăng nhập đã hết hạn — đăng nhập lại.' };
  if (t.e && String(t.e).indexOf('@') >= 0 && !/@(manimedicalhanoi\.com|mani\.inc)$/i.test(String(t.e))) return { err: NEED };
  var c = CacheService.getScriptCache();
  var key = 'spw_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tk)).slice(0, 40);
  try { var hit = c.get(key); if (hit) return JSON.parse(hit); } catch (e) {}
  var book;
  try { book = SpreadsheetApp.openById(SP.MASTER); } catch (e) { return { err: 'Máy chủ chưa đọc được Training Master để kiểm phiên đăng nhập.' }; }
  var sec = book.getSheetByName('RH_Secret'), s = sec ? spS_(sec.getRange(2, 1).getValue()) : '';
  var want = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(data, s)).replace(/=+$/, '');
  if (s.length < 32 || !spSame_(sig, want)) return { err: 'Phiên đăng nhập không hợp lệ.' };
  var us = book.getSheetByName('RH_Users');
  var V = us ? us.getRange(2, 1, Math.max(1, us.getLastRow() - 1), 12).getValues() : [];
  var u = null;
  V.forEach(function (r) { if (spLocal_(r[0]) && spLocal_(r[0]) === spLocal_(t.e)) u = r; });
  if (!u) return { err: 'Tài khoản không có trong danh sách người dùng (RH_Users).' };
  if (!(u[4] === '' || spTrue_(u[4]))) return { err: 'Tài khoản đã bị khoá.' };
  if ((t.s || 1) !== Math.max(1, parseInt(u[5], 10) || 1)) return { err: 'Phiên đăng nhập đã bị đăng xuất từ xa.' };
  var local = spLocal_(t.e), admins = SP.ADMINS.concat(spS_(spProp_('SP_ADMINS', '')).split(',').map(spLocal_).filter(String));
  var me = { local: local, pic: spS_(u[1]), level: spS_(u[2]).toLowerCase(), admin: spTrue_(u[3]), dept: spS_(u[10]), title: spS_(u[11]) };
  me.isAdmin = me.admin || admins.indexOf(local) >= 0;
  try { c.put(key, JSON.stringify(me), SP.WHO_TTL); } catch (e) {}
  return me;
}

/* ───────── nhật ký ───────── */
function spLog_(job, result, detail, ms) {
  try {
    var sh = spSh_('LOG');
    sh.appendRow([spStamp_(), spCell_(job), spCell_(result), spCell_(spScrub_(detail).slice(0, 1500)), ms || 0]);
    var n = sh.getLastRow();
    if (n > 3000) sh.deleteRows(2, n - 2500);
  } catch (e) { try { Logger.log(spScrub_(job + ' ' + result + ' ' + detail)); } catch (e2) {} }
}

/* ───────── cấp quyền lần đầu (chủ script chạy 1 lần trong trình soạn) ───────── */
function spCapQuyen() {
  var ss = spBook_();
  UrlFetchApp.fetch('https://graph.facebook.com/', { muteHttpExceptions: true });
  spTriggers_();
  spLog_('cấp quyền', 'xong', 'Sheet ' + ss.getUrl(), 0);
  Logger.log('Sheet: ' + ss.getUrl());
  return ss.getUrl();
}
