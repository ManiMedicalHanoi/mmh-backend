/* MMH_Fast.gs v1.0 (28/12/2026) — máy chủ CRM trả lời nhanh hơn. File GIỐNG HỆT ở crm-dental / crm-surgical / crm-eyeless.
   Đo thật trước khi sửa (Dental): version 14 đến 19 giây ở lượt đầu mỗi phút, 2,7 đến 3,4 giây các lượt khác · bundle 18,6 giây khi chưa có bản lưu tạm, 3,5 đến 5,3 giây khi có.
   ① version (mọi máy hỏi 15 giây / lần): app mới (gửi nt=1) hoặc vừa có lượt acTick ⇒ chỉ đọc Script Property. App cũ ⇒ vẫn dò Sheet như trước.
   ② acTick = afTick_: việc dò Sheet + dọn dẹp chạy riêng, app gọi ngầm khi version trả due = 1. File Sheet không đổi từ lượt trước (giờ sửa trên Drive) ⇒ xong ngay.
      Có đổi ⇒ đọc từng tab, so dấu nội dung (MD5): sửa tay trên Sheet, kể cả 1 ô, cũng được nhận ra (trước đây chỉ thấy khi số dòng đổi) ⇒ đổi phiên bản đúng tab đó
      + cất sẵn bản đọc của tab và gói mở app ⇒ người mở app sau không phải chờ đọc Sheet. Lượt nặng ⇒ tự giãn (nghỉ gấp 6 lần thời gian chạy, tối đa 5 phút).
   ③ Bản đọc nguyên tab (afRaw*): chỉ lệnh CHỈ XEM (AF.READ) dùng, theo đúng phiên bản tab; lệnh GHI luôn đọc thẳng Sheet.
   ④ Bản lưu tạm nén gzip (afPut_ / afGet_): trước đây khúc 90.000 chữ có dấu vượt 100 KB nên Google từ chối ⇒ danh sách lớn không bao giờ được lưu tạm.
      Mỗi tên 1 ô chứa (slot) ghi đè theo phiên bản, 2 bộ khúc thay phiên ⇒ số khoá không tăng mãi (Google chỉ giữ ~1.000 khoá, đầy thì bỏ khoá sắp hết hạn trước,
      trong đó có khoá chống ghi trùng).
   Tắt khẩn cấp: Script Property AF_OFF = 1 (mọi thứ quay về cách cũ). */
var AF = { V:'1.0', TABS:['weekly', 'order', 'customer', 'cbc', 'present'], on:false, GAP:55, KH:95000,
  READ:{ visitFeed:1, list:1, multi:1, bundle:1, customerIndex:1, customerDetail:1, account360:1, kpi:1, dashboard:1 } };
function afOff_(){ if (AF.off == null) { try { AF.off = props_().getProperty('AF_OFF') === '1'; } catch (x) { AF.off = false; } } return AF.off; }
function afPlain_(){ return !(typeof sbOn_ === 'function' && sbOn_()) && !(typeof tmOn_ === 'function' && tmOn_()); }
/* gọi ở đầu handle: trả lời ngay lệnh nhẹ, bật chế độ chỉ xem. null ⇒ đi tiếp như cũ */
function afRoute_(action, p){
  AF.on = false;
  if (!afPlain_()) return null;
  if (action === 'acTick') return afOff_() ? { ok:true, skip:'off' } : afTick_(p);
  if (afOff_()) return null;
  if (action === 'version') return afVersion_(p);
  AF.on = !!AF.READ[action];
  return null;
}
/* việc dọn dẹp trước đây chạy kèm mọi lần mở app / hỏi phiên bản: nay chỉ kèm ping, boot (và khi tắt chế độ nhanh / hộp cát) */
function afMaint_(action){ return /^(ping|boot)$/.test(action) || (/^(bundle|version)$/.test(action) && (!afPlain_() || afOff_())); }
function afVersion_(p){
  var c = null, due = 0;
  try { c = CacheService.getScriptCache(); } catch (x) {}
  if (String((p && p.nt) || '') !== '1') { var ran = null; try { ran = c && c.get('af_ok'); } catch (x) {} if (!ran) return null; }   /* app cũ, chưa có máy nào chạy app mới ⇒ cách cũ */
  else try { if (c && !c.get('af_due')) { c.put('af_due', '1', AF.GAP); due = 1; } } catch (x) {}
  var o = verAll_(), out = { ok:true, ver:String(o._all), vers:o };
  if (due) out.due = 1;
  return out;
}
/* ───────── bản lưu tạm nén: slot|H = {v: phiên bản, a: mốc phiên bản chung, g: bộ khúc 0|1, n: số khúc, l: độ dài} ───────── */
function afPack_(s){ return Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(s, 'application/json')).getBytes()); }
function afUnpack_(b){ return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(b), 'application/x-gzip')).getDataAsString('UTF-8'); }
function afHead_(slot){ try { var h = CacheService.getScriptCache().get(slot + '|H'); return h ? JSON.parse(h) : null; } catch (x) { return null; } }
function afGet_(slot, ver){
  try {
    var h = afHead_(slot); if (!h || h.v !== ver || !(h.n > 0)) return null;
    var ks = [], b = ''; for (var i = 0; i < h.n; i++) ks.push(slot + '|' + h.g + '|' + i);
    var g = CacheService.getScriptCache().getAll(ks);
    for (var j = 0; j < h.n; j++) { var q = g[ks[j]]; if (q == null) return null; b += q; }
    return b.length === h.l ? afUnpack_(b) : null;
  } catch (x) { return null; }                                    /* 2 lượt cùng ghi ⇒ khúc lẫn nhau, gzip báo lỗi ⇒ coi như chưa có */
}
function afPut_(slot, ver, s, ttl, md){
  try {
    var c = CacheService.getScriptCache(), h = afHead_(slot), a = Number(verAll_()._all) || 0;
    if (h && Number(h.a) > a) return true;                        /* đã có bản mới hơn của lượt khác */
    if (md && h && h.v === ver && h.md === md) return true;       /* đã cất đúng bản này */
    var b = afPack_(s), n = Math.ceil(b.length / AF.KH), g = h && h.g === 0 ? 1 : 0, m = {};
    if (n > 40) return false;
    for (var i = 0; i < n; i++) m[slot + '|' + g + '|' + i] = b.substr(i * AF.KH, AF.KH);
    c.putAll(m, ttl || CACHE_TTL); c.put(slot + '|H', JSON.stringify({ v:ver, a:a, g:g, n:n, l:b.length, md:md || '' }), ttl || CACHE_TTL); return true;
  } catch (x) { return false; }
}
/* thay cacheGet_ / cachePut_ trong cachedFor_ (kết quả dạng JSON) */
function afCacheOn_(){ return afPlain_() && !afOff_(); }
function afCacheGet_(name, ver){ var s = afGet_('D4|' + name, ver); if (!s) return null; try { return JSON.parse(s); } catch (x) { return null; } }
function afCachePut_(name, ver, obj){ try { afPut_('D4|' + name, ver, JSON.stringify(obj), /^BUNDLE\|/.test(name) ? 21600 : 3600); } catch (x) {} }
/* ───────── bản đọc nguyên tab: giữ nguyên kiểu ngày ───────── */
function afEnc_(vals){
  return JSON.stringify(vals.map(function(r){ return r.map(function(v){ return v && typeof v === 'object' && typeof v.getTime === 'function' ? '\u0001' + v.getTime() : v; }); }));
}
function afDec_(s){
  var L = JSON.parse(s);
  for (var i = 0; i < L.length; i++) for (var r = L[i], k = 0; k < r.length; k++) if (typeof r[k] === 'string' && r[k].charCodeAt(0) === 1) r[k] = new Date(Number(r[k].slice(1)));
  return L;
}
function afRawVer_(key){ return tabVersion([key]) + '|' + lastColOf(key); }
function afRawOn_(key){ return AF.on && AF.TABS.indexOf(key) >= 0 && afPlain_() && !afOff_(); }
function afRawGet_(key){ if (!afRawOn_(key)) return null; try { var s = afGet_('RAW|' + key, afRawVer_(key)); return s ? afDec_(s) : null; } catch (x) { return null; } }
function afRawPut_(key, vals){ if (!afRawOn_(key)) return; try { var e = afEnc_(vals); afPut_('RAW|' + key, afRawVer_(key), e, 0, afMd5_(e)); } catch (x) {} }
/* lệnh lưu cần xem trạng thái cũ của 1 dòng: đọc đúng dòng đó trên Sheet (trước đây đọc cả tab). Kết quả giống readTab(key) lọc theo dòng. */
function afRow_(key, row){
  if (afOff_() || _RAW[key]) return readTab(key).filter(function(x){ return x._row === row; })[0] || null;
  var s = sh(key); if (row < DATA_ROW || row > s.getLastRow()) return null;
  var v = s.getRange(row, 1, 1, Math.min(lastColOf(key), s.getMaxColumns())).getValues()[0]; if (!rowHasData_(v, presenceCols_(key))) return null;
  var o = toObj(v, COL[key], row); if (typeof tmKeep_ === 'function' && !tmKeep_(o)) return null;
  fixDerived_(key, [o]); return o;
}
/* nhật ký hoạt động 60 dòng trong gói mở app: đệm 90 giây (trước đây mỗi lần mở đều phải mở file Sheet) */
function afActivity_(n){
  if (!afCacheOn_()) return readActivity(n);
  var c = CacheService.getScriptCache(), k = 'af_act' + n, h = null;
  try { h = c.get(k); if (h) return JSON.parse(h); } catch (x) {}
  var v = readActivity(n); try { c.put(k, JSON.stringify(v), 90); } catch (x) {}
  return v;
}
/* ───────── lượt chạy riêng ───────── */
function afMd5_(s){ return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)); }
function afSaved_(){ try { return DriveApp.getFileById(ss().getId()).getLastUpdated().getTime() || 0; } catch (x) { return 0; } }
function afKey_(p){
  var k = String((p && p.key) || ''), ids = [];
  try { ids.push(String(ScriptApp.getScriptId()).slice(-8)); } catch (x) {} try { ids.push(String(ss().getId()).slice(-8)); } catch (x) {}
  return k.length === 8 && ids.indexOf(k) >= 0;
}
function afTick_(p){
  var c = CacheService.getScriptCache(), t0 = Date.now(), P = props_(), force = String((p && p.force) || '') === '1' && afKey_(p);
  if (c.get('af_run')) return { ok:true, skip:'run' };
  if (c.get('af_done') && !force) return { ok:true, skip:'done' };
  c.put('af_run', '1', 330); c.put('af_ok', '1', 180);
  var st = {}, L = [], ch = [], warm = [];
  try { st = JSON.parse(P.getProperty('AF_SIG') || '{}') || {}; } catch (x) { st = {}; }
  var err = function(n, x){ L.push(n + ': ' + String(x && x.message || x).slice(0, 80)); };
  try {
    /* mỗi hàm dọn dẹp tự giới hạn số lần chạy */
    [['migrate', typeof crmMigrateMaybe_ === 'function' && crmMigrateMaybe_], ['datefix', typeof dfMaybe_ === 'function' && dfMaybe_], ['visit', typeof k68VisitPatch_ === 'function' && k68VisitPatch_],
     ['order', typeof ordNoHeal_ === 'function' && ordNoHeal_], ['meet', typeof mtaTick_ === 'function' && mtaTick_]].forEach(function(f){ if (f[1]) try { f[1](); } catch (x) { err(f[0], x); } });
    _VER = null; _RAW = {}; AF.on = false; try { ordX_(); } catch (x) {}
    var up = afSaved_(), sig = st.sig || {}, full = true;
    AF.TABS.forEach(function(k){
      try {
        _VER = null; var v0 = tabVersion([k]), h = afHead_('RAW|' + k), has = !!(h && h.v === afRawVer_(k));
        if (up && up === st.up && has) return;                                            /* file không đổi, bản cất còn */
        if (Date.now() - t0 > 120000) { full = false; return; }
        delete _RAW[k]; var enc = afEnc_(rawValues(k)), md = afMd5_(enc);
        _VER = null; if (tabVersion([k]) !== v0) { full = false; return; }                /* vừa có người lưu trong lúc đọc ⇒ để lượt sau */
        /* nội dung đổi mà phiên bản chưa đổi = sửa tay trên Sheet, hoặc công thức tính lại sau khi lưu ⇒ đổi phiên bản đúng tab đó */
        var o = sig[k] || {}, dif = (has && h.md && h.md !== md) || (o.s && o.s !== md && o.v === v0), n = dif ? (o.n || 0) + 1 : 0;
        if (dif && n > 6) L.push(k + ': nội dung tự đổi liên tục (công thức theo giờ?)');              /* tránh mọi máy tải lại mỗi phút */
        else if (dif) { bumpVersion(bumpTabsFor_(k)); ch.push(k); }
        sig[k] = { s:md, v:tabVersion([k]), n:n };
        if (afPut_('RAW|' + k, afRawVer_(k), enc, 0, md)) warm.push(k); else L.push(k + ': quá lớn');
      } catch (x) { full = false; err(k, x); }
    });
    st.sig = sig; st.up = full ? up : 0; P.setProperty('AF_SIG', JSON.stringify(st));
    /* gói mở app của năm tài chính hiện tại */
    try { _VER = null; _RAW = {}; AF.on = true; var b = bundle({}, {}); if (b && b.cachedAt === 'fresh') warm.push('bundle'); } catch (x) { err('bundle', x); }
    AF.on = false; _RAW = {};
    if (ch.length) try { k68PushQuick_(); } catch (x) { err('kpi', x); }
  } finally { c.remove('af_run'); }
  var ms = Date.now() - t0;
  try { c.put('af_done', '1', Math.max(AF.GAP - 5, Math.min(300, Math.round(ms * 6 / 1000)))); } catch (x) {}
  if (warm.length || ch.length || L.length) try { P.setProperty('AC_TICK_LAST', JSON.stringify({ at:Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM HH:mm:ss'), ms:ms, ch:ch, warm:warm, err:L.slice(0, 5) })); } catch (x) {}
  return { ok:true, ms:ms, changed:ch, warm:warm, err:L };
}
