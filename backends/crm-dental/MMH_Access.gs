/* MMH_Access.gs v1.0 (28/12/2026) — ĐẾM lệnh gọi máy chủ CRM không kèm phiên đăng nhập + ĐO thời gian từng lệnh. File GIỐNG HỆT ở 5 backend CRM.
   v1.0 CHỈ ĐẾM, không chặn ai (người dùng duyệt 28/12/2026). Chặn thật = bước sau, phải hỏi lại người dùng.
   · acRun_(e, method, fn): bọc doGet / doPost ⇒ đo thời gian máy chủ làm (không gồm thời gian Google khởi động).
   · acGate_(p, e): gọi ngay sau khi đọc tham số. Có phiên còn hạn (tk), vé dịch vụ của bot (svc) hoặc khoá file (key) ⇒ bỏ qua.
     Còn lại ⇒ cộng 1 vào sổ đếm "lệnh|tên người dùng". Không đọc Sheet, không đổi kết quả của lệnh nào; lỗi thì bỏ qua.
   · Sổ: CacheService 'ac_n', 5 phút ghi Script Property AC_N_<ngày> 1 lần, giữ 14 ngày.
   · action acStat (key = 8 ký tự cuối ID Sheet hoặc Script ID): số đếm + thời gian 7 ngày gần nhất. Chỉ số, không có dữ liệu khách.
   · Vé svc: tender-info ▸ botSvc cấp cho bot GitHub (khoá WT_BOT_KEY), hạn 3 giờ, gửi ở tham số svc. */
var AC = { V:'1.0', FREE:{ ping:1, sheetInfo:1, bumpCache:1, acStat:1, acTick:1 }, MAX:120, a:'', k:'' };
function acS_(v){ return v == null ? '' : String(v); }
/* phần đầu của phiên / vé: chỉ xem còn hạn hay không, KHÔNG kiểm chữ ký (v1.0 chỉ đếm) */
function acLive_(tk){
  tk = acS_(tk); var dot = tk.indexOf('.'); if (dot < 10) return '';
  try {
    var t = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(tk.substring(0, dot))).getDataAsString());
    return t && t.x && Date.now() < t.x ? 'ok' : 'het-han';
  } catch (e) { return 'hong'; }
}
function acGate_(p, e){
  try {
    p = p || {}; var q = (e && e.parameter) || {}, a = acS_(p.action || q.action || 'boot').slice(0, 24);
    AC.a = a; AC.k = '';
    if (AC.FREE[a]) return null;
    var k = acLive_(p.tk || q.tk); if (k === 'ok') return null;
    if (acLive_(p.svc || q.svc) === 'ok' || acS_(p.key || q.key)) return null;
    AC.k = a + '|' + (acS_(p.actor || p.pic || q.pic).replace(/\|/g, ' ').slice(0, 24) || '-') + (k ? '|' + k : '');
  } catch (x) {}
  return null;
}
function acRun_(e, method, fn){
  AC.a = ''; AC.k = '';
  var t0 = Date.now(), r = fn(e, method);
  try { acAdd_(AC.a || 'boot', Date.now() - t0, AC.k); } catch (x) {}
  return r;
}
function acDay_(ms){ return Utilities.formatDate(new Date(ms || Date.now()), 'Asia/Ho_Chi_Minh', 'yyyyMMdd'); }
function acAdd_(a, ms, k){
  var c = CacheService.getScriptCache(), d = acDay_(), o = null;
  try { o = JSON.parse(c.get('ac_n') || 'null'); } catch (x) {}
  if (!o || o.d !== d) { if (o) acFlush_(o); o = { d:d, f:Date.now(), n:{}, t:{} }; }
  if (k) o.n[k] = (o.n[k] || 0) + 1;
  var t = o.t[a] || [0, 0, 0]; o.t[a] = [t[0] + 1, t[1] + ms, Math.max(t[2], ms)];
  if (Date.now() - (o.f || 0) > 300000) { acFlush_(o); o = { d:d, f:Date.now(), n:{}, t:{} }; }
  c.put('ac_n', JSON.stringify(o), 21600);
}
function acFlush_(o){
  var P = PropertiesService.getScriptProperties(), key = 'AC_N_' + o.d, all = {};
  try { all = JSON.parse(P.getProperty(key) || '{}') || {}; } catch (x) {}
  all.n = all.n || {}; all.t = all.t || {};
  Object.keys(o.n || {}).forEach(function(k){ all.n[k] = (all.n[k] || 0) + o.n[k]; });
  Object.keys(o.t || {}).forEach(function(k){ var x = all.t[k] || [0, 0, 0], y = o.t[k]; all.t[k] = [x[0] + y[0], x[1] + y[1], Math.max(x[2], y[2])]; });
  var out = { n:{}, t:{} };                                       /* 1 Script Property tối đa 9 KB */
  Object.keys(all.n).sort(function(a, b){ return all.n[b] - all.n[a]; }).slice(0, AC.MAX).forEach(function(k){ out.n[k] = all.n[k]; });
  Object.keys(all.t).sort(function(a, b){ return all.t[b][1] - all.t[a][1]; }).slice(0, 60).forEach(function(k){ out.t[k] = all.t[k]; });
  P.setProperty(key, JSON.stringify(out));
  try { P.deleteProperty('AC_N_' + acDay_(Date.now() - 15 * 864e5)); } catch (x) {}
}
function acStat_(p){
  var ids = [], C = CacheService.getScriptCache(), P = PropertiesService.getScriptProperties(), days = {};
  try { ids.push(String(ScriptApp.getScriptId()).slice(-8)); } catch (x) {}
  try { ids.push(String((typeof ss_ === 'function' ? ss_() : ss()).getId()).slice(-8)); } catch (x) {}
  var k = acS_(p && p.key); if (!k || ids.indexOf(k) < 0) return { ok:false, code:'KEY', error:'key?' };
  try { var o = JSON.parse(C.get('ac_n') || 'null'); if (o) { acFlush_(o); C.put('ac_n', JSON.stringify({ d:acDay_(), f:Date.now(), n:{}, t:{} }), 21600); } } catch (x) {}
  for (var i = 0; i < 7; i++){
    var d = acDay_(Date.now() - i * 864e5), v = P.getProperty('AC_N_' + d); if (!v) continue;
    var m = JSON.parse(v), act = {}, pic = {}, n = 0, t = {};
    Object.keys(m.n || {}).forEach(function(x){ var q = x.split('|'), g = q[0] + (q[2] ? ' (' + q[2] + ')' : ''), c = m.n[x]; act[g] = (act[g] || 0) + c; pic[q[1]] = (pic[q[1]] || 0) + c; n += c; });
    Object.keys(m.t || {}).forEach(function(x){ var y = m.t[x]; t[x] = { n:y[0], tb:Math.round(y[1] / y[0] / 100) / 10, max:Math.round(y[2] / 100) / 10 }; });
    days[d] = { thieu:n, lenh:act, ai:pic, giay:t };
  }
  return { ok:true, v:AC.V, mode:'count', days:days, tick:P.getProperty('AC_TICK_LAST') || '' };
}
