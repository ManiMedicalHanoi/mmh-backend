/**
 * GANTT TIẾN TRÌNH XỬ LÝ ĐƠN - Backend API (v5 — giờ còn lại = G × (100% − Status))
 * File "Order Processing Tracking", sheet "3. Detail Action by PIC".
 *
 * TĂNG TỐC:
 *  - Kết quả được TÍNH SẴN và lưu vào bộ nhớ đệm 6 tiếng.
 *  - Trigger chạy ngầm mỗi 5 phút tính lại -> người xem chỉ đọc kết quả có sẵn.
 *  - Chỉ đọc các cột cần dùng (B..G và R).
 *  - Gọi kèm ?fresh=1 (nút "Làm mới" trên trang) để bắt tính lại ngay.
 *
 * CÀI ĐẶT 1 LẦN: chọn hàm setupTrigger -> bấm Run (cấp quyền nếu được hỏi).
 *
 * Quy tắc dữ liệu (giữ nguyên v3):
 *   B: Time Estimated finish order | C: Order Number | E: Product Type
 *   F: Process stage | G: Time Plan (giờ còn lại) | R: Status (% của DÒNG)
 *   Dòng chưa xong = Status trống hoặc < 100%. Chỉ trả đơn còn dòng chưa xong.
 */

var SHEET_NAME = '3. Detail Action by PIC';
var CACHE_PREFIX = 'gantt_v4_';
var CACHE_TTL = 21600;      // 6 tiếng (tối đa của CacheService)
var CHUNK = 90000;          // mỗi khóa cache tối đa ~100KB -> chia nhỏ

var STAGE_ORDER = ['1 Prepare time', '2 Stamp time', '3 Check-Pack Time'];
var STAGE_LABEL = { '1 Prepare time': 'Lấy', '2 Stamp time': 'Dán', '3 Check-Pack Time': 'Kiểm' };

// ================== API ==================
function doGet(e) {
  try {
    var fresh = e && e.parameter && e.parameter.fresh;
    var json = fresh ? null : readCache();
    if (!json) json = refreshCache();
    return out(json, e);
  } catch (err) {
    return out(JSON.stringify({ ok: false, error: String(err) }), e);
  }
}

// Tính lại và lưu cache (trigger 5 phút gọi hàm này)
function refreshCache() {
  var json = JSON.stringify({ ok: true, updated: new Date().toISOString(), orders: buildOrders() });
  var cache = CacheService.getScriptCache();
  var parts = {}, n = Math.ceil(json.length / CHUNK);
  for (var i = 0; i < n; i++) parts[CACHE_PREFIX + i] = json.substr(i * CHUNK, CHUNK);
  parts[CACHE_PREFIX + 'n'] = String(n);
  cache.putAll(parts, CACHE_TTL);
  return json;
}

function readCache() {
  var cache = CacheService.getScriptCache();
  var n = cache.get(CACHE_PREFIX + 'n');
  if (!n) return null;
  var keys = [];
  for (var i = 0; i < +n; i++) keys.push(CACHE_PREFIX + i);
  var got = cache.getAll(keys), s = '';
  for (var k = 0; k < keys.length; k++) { if (got[keys[k]] == null) return null; s += got[keys[k]]; }
  return s;
}

// Chạy 1 lần để bật tính sẵn mỗi 5 phút
function setupTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'refreshCache') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('refreshCache').timeBased().everyMinutes(5).create();
  refreshCache();
  Logger.log('Đã bật tính sẵn mỗi 5 phút.');
}

// ================== TÍNH DỮ LIỆU ==================
function buildOrders() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Không tìm thấy sheet "' + SHEET_NAME + '"');
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return [];

  // Chỉ đọc 2 vùng cần thiết: B..G (6 cột) và R (1 cột)
  var bg = sh.getRange(1, 2, lastRow, 6).getValues();   // [B,C,D,E,F,G]
  var rr = sh.getRange(1, 18, lastRow, 1).getValues();  // [R]
  var B = 0, C = 1, E = 3, F = 4, G = 5;

  var start = 4;
  for (var h = 0; h < Math.min(bg.length, 15); h++) {
    if (String(bg[h][C]).trim().toLowerCase() === 'order number') { start = h + 1; break; }
  }

  var map = {}, seq = [];
  for (var i = start; i < bg.length; i++) {
    var row = bg[i];
    var code = String(row[C] || '').trim();
    var stage = String(row[F] || '').trim();
    if (!code || !stage) continue;

    var dt = fmtDate(row[B]);
    var key = code + ' ‖ ' + dt;
    var o = map[key];
    if (!o) { o = map[key] = { code: code, datetime: dt, ptypes: {}, stages: {}, stSum: 0, stN: 0, open: 0 }; seq.push(key); }

    var pt = String(row[E] || '').trim();
    if (pt) o.ptypes[pt] = true;

    var st = pct(rr[i][0]);
    var stVal = st === null ? 0 : Math.min(st, 100);
    o.stSum += stVal; o.stN++;

    var s = o.stages[stage] || (o.stages[stage] = { remaining: 0, openRows: 0 });
    if (stVal < 100) { s.openRows++; s.remaining += num(row[G]) * (100 - stVal) / 100; o.open++; }   // giờ còn lại = G × (100% − Status)
  }

  var result = [];
  for (var k = 0; k < seq.length; k++) {
    var o = map[seq[k]];
    if (o.open === 0) continue;
    var stages = [], total = 0;
    for (var si = 0; si < STAGE_ORDER.length; si++) {
      var name = STAGE_ORDER[si], s = o.stages[name];
      if (!s) { stages.push({ label: STAGE_LABEL[name], remaining: 0, has: false, done: false }); continue; }
      stages.push({ label: STAGE_LABEL[name], remaining: round1(s.remaining), has: true, done: s.openRows === 0 });
      total += s.remaining;
    }
    result.push({
      code: o.code, datetime: o.datetime,
      ptype: Object.keys(o.ptypes).join(', '),
      statusPct: o.stN ? Math.round(o.stSum / o.stN) : 0,
      totalRemaining: round1(total), stages: stages
    });
  }
  result.sort(function (a, b) { return (parseDT(a.datetime) || 9e15) - (parseDT(b.datetime) || 9e15); });
  return result;
}

// ================== HELPERS ==================
function num(v) {
  if (v === '' || v === null || v === undefined) return 0;
  if (typeof v === 'number') return v;
  var n = parseFloat(String(v).replace(',', '.').replace(/[^0-9.\-]/g, ''));
  return isNaN(n) ? 0 : n;
}
function pct(v) {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') return v <= 1 ? Math.round(v * 100) : Math.round(v);
  var s = String(v).replace('%', '').replace(',', '.').trim();
  if (s === '') return null;
  var n = parseFloat(s);
  if (isNaN(n)) return null;
  return n <= 1 ? Math.round(n * 100) : Math.round(n);
}
function round1(n) { return Math.round(n * 10) / 10; }
function fmtDate(v) {
  if (v === null || v === undefined || v === '') return '';
  if (v instanceof Date && !isNaN(v.getTime())) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'MM/dd/yyyy HH:mm');
  return String(v).trim();
}
function parseDT(s) {
  var m = String(s).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/);
  return m ? new Date(+m[3], +m[1] - 1, +m[2], +m[4], +m[5]).getTime() : null;
}
function out(json, e) {
  var cb = e && e.parameter && e.parameter.callback;
  if (cb) return ContentService.createTextOutput(cb + '(' + json + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
function testGantt() {
  var t = Date.now(); var r = buildOrders();
  Logger.log('Số đơn chưa xong: ' + r.length + ' | tính mất ' + (Date.now() - t) + ' ms');
  Logger.log(JSON.stringify(r.slice(0, 3), null, 2));
}