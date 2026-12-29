/* ════════════════════════════════════════════════════════════════════
   MMH_CrossTask.gs v1.0 (28/12/2026) — GIỐNG HỆT ở marketing / backoffice (sửa 1 nơi ⇒ chép sang nơi kia).
   Giám đốc yêu cầu: Sales & Marketing giao việc cho người Back Office (ghi ở file Sales & Marketing) thì người Back Office thấy + cập nhật được ngay trong
   phần Back Office, và ngược lại. Việc chỉ nằm ở 1 file (file người giao), không chép sang file kia ⇒ không bao giờ có 2 bản lệch nhau.
   crossTasks (chỉ đọc) { home: marketing | backoffice, since } ⇒ việc của file NÀY có người thuộc phòng `home` phụ trách:
     · Key task do người phòng đó phụ trách ⇒ cả key · còn lại ⇒ chỉ các sub-task của họ (fxN = tổng sub-task, fxPct = tiến độ thật của cả key)
     · việc đang mở, hoặc có hạn / xong trong CT.DAYS ngày gần đây. Bỏ dòng đồng bộ tự động (công tác, bài đăng, đi địa bàn).
   since = v lần trước ⇒ không đổi thì trả { same:true }. App ghi thẳng vào file gốc bằng lệnh update… như bình thường.
   ════════════════════════════════════════════════════════════════════ */
var CT = { VER: '1.0', DAYS: 120 };
/* phòng của 1 người: Giám đốc thuộc Back Office (phần Management đã gộp vào Back Office) */
function ctHome_(u){ if(!u) return ''; if(u.level === 'director' || /back.?office/i.test(u.dept)) return 'backoffice'; return /sales\s*&\s*marketing/i.test(u.dept) ? 'marketing' : ''; }
function ctPeople_(home){ var m = {}; for(var e in USER_MAP) if(ctHome_(USER_MAP[e]) === home) m[String(USER_MAP[e].pic).trim().toLowerCase()] = 1; return m; }
function ctPct_(subs){
  var L = subs.filter(function(s){ return !/cancel/i.test(String(s.status || '')); }), t = 0; if(!L.length) return 0;
  L.forEach(function(s){ var st = String(s.status || ''), p = pct100(s.progress); t += /complet/i.test(st) ? 100 : (/progress/i.test(st) && !p ? 25 : p); });
  return Math.round(t / L.length);
}
function crossTasks_(p){
  var home = String(p.home || '').trim();
  if(!/^(marketing|backoffice)$/.test(home) || home === SOURCE) return { ok:false, error:'home' };
  var v = dataVersion().v + '|' + todayISO(); if(p.since && String(p.since) === v) return { ok:true, source:SOURCE, same:true, v:v };
  var who = ctPeople_(home), cut = addDaysISO(todayISO(), -CT.DAYS), out = [];
  var has = function(x){ return !!who[String(x.pic || '').trim().toLowerCase()]; };
  var live = function(x){ return !/complet|cancel/i.test(String(x.status || '')) || String(x.actual || x.revised || x.planned || x.start || '').slice(0, 10) >= cut; };
  var sync = function(x){ return !!String(x.vSrc || '').trim(); };
  readWeekly().forEach(function(k){
    if(sync(k)) return;
    var subs = (k.subs || []).filter(function(s){ return !sync(s); }), mine = has(k);
    var keep = mine ? (live(k) || subs.some(live) ? subs : []) : subs.filter(function(s){ return has(s) && live(s); });  /* key của người phòng đó ⇒ đủ mọi sub-task */
    if(!keep.length && !(mine && live(k))) return;
    var c = {}; for(var f in k) if(f !== 'subs') c[f] = k[f];
    c.subs = keep; c.fxN = subs.length; c.fxPct = subs.length ? ctPct_(subs) : pct100(k.progress);
    out.push(c);
  });
  return { ok:true, source:SOURCE, keyTasks:out, v:v };
}
