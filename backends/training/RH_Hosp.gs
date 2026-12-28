/* ════════════════════════════════════════════════════════════════════
   RH_Hosp.gs v1.1 (10/12/2026, HUB v3.70 · v1.0 08/12/2026) — kho dữ liệu app MMH Hospital Intel (Bản đồ bệnh viện)
   Dữ liệu cào từ website bệnh viện (GitHub Actions ▸ mmh-backend ▸ hosp-crawl.yml, tools/hosp/) KHÔNG để ở kho công khai:
   workflow gửi bản gói (JSON nén gzip, base64) lên đây ⇒ lưu 1 file Drive (thư mục "MMH Hospital Intel · dữ liệu") ⇒ app đọc khi đã đăng nhập
   email công ty (phiên tk, như Report Hub / CRM / Tender Map).

   action (đi thẳng ở doGet / doPost, tiền tố hs):
     hsPut    {key, gen, i, n, part}   workflow gửi từng phần (≤ 2,5 MB) ⇒ phần cuối ghép lại, thay file chính       (key = 8 ký tự cuối Script ID)
     hsData   {tk, since}              ⇒ {ok, gen, at, gz: base64 gzip JSON} · since = gen app đang có ⇒ {same:true}
     hsFollow {tk, op: on|off|site|add, id, web, n, p, sp}  danh sách bệnh viện theo dõi (Script Property HS_FOLLOW), website người dùng sửa
     hsList   {key}                    ⇒ {follow, sites, add} cho workflow (bệnh viện ưu tiên + đang theo dõi)
     hsCrawl  {tk, ids}                ⇒ gọi workflow hosp-crawl.yml chạy ngay cho các bệnh viện vừa theo dõi (token WT_GH_TOKEN, ≤ 1 lần / 3 phút / người)
     hsStatus {key|tk}                 ⇒ lần nhận dữ liệu cuối, dung lượng, số bệnh viện theo dõi
   v1.1 (10/12/2026): hsPut / hsData nhận kind=mr ⇒ gói riêng của app MMH Market Radar (tools/radar/build.mjs: tin website + Facebook + thầu theo hãng),
     file "radar-bundle.gz.b64", Script Property HS_META_MR, đệm mrgz_. Không có kind ⇒ như cũ (Bản đồ bệnh viện).
   v1.2 (11/12/2026): kind=kq ⇒ gói dữ liệu app Tender Result 2.0 (Tender-Result ▸ kqtt/, tools/kqtt/push.mjs): file "kqtt-bundle.gz.b64", HS_META_KQ, đệm kqgz_.
   Lịch: hwWarm ▸ hsTick_ — 01:00–06:00 giờ VN chưa có lượt cào hôm nay ⇒ workflow_dispatch (cron GitHub hay trễ).
   ════════════════════════════════════════════════════════════════════ */
var HS = { DIR: 'MMH Hospital Intel · dữ liệu', FILE: 'hosp-bundle.gz.b64', WF: 'hosp-crawl.yml', TICK_FROM: 100, TICK_TO: 600 };

function hsRoute_(action, p) {
  try {
    switch (action) {
      case 'hsPut':    return hsPut_(p);
      case 'hsData':   return hsData_(p);
      case 'hsFollow': return hsFollow_(p);
      case 'hsList':   return hsList_(p);
      case 'hsCrawl':  return hsCrawl_(p);
      case 'hsStatus': return hsStatus_(p);
      case 'hsImgPut': return hsImgPut_(p);     // v1.4 (26/12/2026): kho ảnh bệnh viện công lập — RH_HospImg.gs
      case 'hsImgMap': return hsImgMap_(p);
      case 'hsImgStat': return hsImgStat_(p);
      case 'hsImgTake': return hsImgTake_(p);   // v1.5: nạp ảnh Sales chụp khi đi địa bàn từ 1 thư mục Drive
    }
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

function hsKey_(p) { return hubNorm(p.key) === ScriptApp.getScriptId().slice(-8); }
function hsWho_(p) { var r = (typeof dyRhCheck_ === 'function') ? dyRhCheck_(p.tk) : rhCheck(p.tk); return r.err ? null : r.u; }
function hsNow_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'); }
function hsDir_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('HS_DIR');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var f2 = DriveApp.createFolder(HS.DIR); P.setProperty('HS_DIR', f2.getId()); return f2;
}
function hsK_(p) { var k = String(p && p.kind || '');
  if (k === 'mr') return { file: 'radar-bundle.gz.b64', meta: 'HS_META_MR', part: 'mr_part_', gz: 'mrgz_' };
  if (k === 'kq') return { file: 'kqtt-bundle.gz.b64', meta: 'HS_META_KQ', part: 'kq_part_', gz: 'kqgz_' };   // v1.2: Tender Result 2.0 (tools/kqtt/push.mjs)
  if (k === 'ts') return { file: 'spec-bundle.gz.b64', meta: 'HS_META_TS', part: 'ts_part_', gz: 'tsgz_' };   // v1.3: Tiêu chí kỹ thuật + Chủ đầu tư (tools/spec, kho RH_SpecStore.gs)
  return { file: HS.FILE, meta: 'HS_META', part: 'hs_part_', gz: 'hsgz_' }; }
function hsJ_(k, d) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || '') || d; } catch (e) { return d; } }

/* ── workflow gửi dữ liệu ── */
function hsPut_(p) {
  if (!hsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var gen = String(p.gen || '').replace(/[^\w-]/g, ''), i = +p.i || 0, n = +p.n || 1, part = String(p.part || '');
  if (!gen || !part) return { ok: false, error: 'Thiếu gen / part.' };
  var K = hsK_(p), dir = hsDir_();
  dir.createFile(K.part + gen + '_' + ('00' + i).slice(-3), part, 'text/plain');
  if (i < n - 1) return { ok: true, got: i };
  var parts = [], it = dir.getFiles(), del = [];
  while (it.hasNext()) { var f = it.next(), nm = f.getName(); if (nm.indexOf(K.part + gen + '_') === 0) { parts.push([nm, f]); } else if (nm.indexOf(K.part) === 0) del.push(f); }
  if (parts.length !== n) return { ok: false, error: 'Thiếu phần: có ' + parts.length + ' / ' + n };
  parts.sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
  var all = parts.map(function (x) { return x[1].getBlob().getDataAsString(); }).join('');
  var it2 = dir.getFilesByName(K.file), main = it2.hasNext() ? it2.next() : null;
  if (main) main.setContent(all); else main = dir.createFile(K.file, all, 'text/plain');
  parts.concat(del.map(function (f) { return [0, f]; })).forEach(function (x) { try { x[1].setTrashed(true); } catch (e) {} });
  var meta = { gen: gen, at: hsNow_(), size: all.length, stat: p.stat ? JSON.parse(p.stat) : null };
  PropertiesService.getScriptProperties().setProperty(K.meta, JSON.stringify(meta));
  try { CacheService.getScriptCache().remove('hs_meta'); hsGzPut_(gen, all, K.gz); } catch (e) {}
  return { ok: true, saved: all.length, gen: gen };
}

/* ── app đọc dữ liệu ── */
function hsData_(p) {
  var u = hsWho_(p); if (!u) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' };
  var K = hsK_(p), meta = hsJ_(K.meta, null);
  if (!meta) return { ok: true, empty: true, run: hsRunAt_(), follow: hsJ_('HS_FOLLOW', {}) };
  if (p.since && String(p.since) === meta.gen) return { ok: true, same: true, gen: meta.gen, at: meta.at, follow: hsJ_('HS_FOLLOW', {}) };
  var gz = hsGzGet_(meta.gen, K.gz);   // v3.71: đệm chia mảnh theo gen ⇒ không đọc Drive mỗi lần mở app
  if (!gz) { var it = hsDir_().getFilesByName(K.file); if (!it.hasNext()) return { ok: true, empty: true, run: hsRunAt_() }; gz = it.next().getBlob().getDataAsString(); hsGzPut_(meta.gen, gz, K.gz); }
  return { ok: true, gen: meta.gen, at: meta.at, gz: gz, follow: hsJ_('HS_FOLLOW', {}), me: u.pic || '' };
}
function hsRunAt_() { var r = hsJ_('HS_RUN', null); return r && r.at ? r.at : ''; }
function hsGzGet_(gen, pf) {
  pf = pf || 'hsgz_';
  try { var c = CacheService.getScriptCache(), h = c.get(pf + gen); if (!h) return ''; var n = +h, keys = []; for (var i = 0; i < n; i++) keys.push(pf + gen + '_' + i);
    var m = c.getAll(keys), out = []; for (var j = 0; j < n; j++) { if (m[keys[j]] == null) return ''; out.push(m[keys[j]]); } return out.join(''); } catch (e) { return ''; }
}
function hsGzPut_(gen, gz, pf) {
  pf = pf || 'hsgz_';
  try { var c = CacheService.getScriptCache(), o = {}, n = Math.ceil(gz.length / 90000); if (n > 90) return;
    for (var i = 0; i < n; i++) o[pf + gen + '_' + i] = gz.slice(i * 90000, (i + 1) * 90000); c.putAll(o, 21600); c.put(pf + gen, String(n), 21600); } catch (e) {}
}

/* ── theo dõi bệnh viện ── */
function hsFollow_(p) {
  var u = hsWho_(p); if (!u) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' };
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var P = PropertiesService.getScriptProperties(), F = hsJ_('HS_FOLLOW', {}), S = hsJ_('HS_SITES', {}), A = hsJ_('HS_ADD', {});
    var id = String(p.id || '').slice(0, 40), op = String(p.op || 'on'), who = u.pic || u.local || '';
    if (op === 'add') {                                   // bệnh viện / phòng khám chưa có trong danh mục
      var n = String(p.n || '').trim().slice(0, 160); if (!n) return { ok: false, error: 'Thiếu tên cơ sở.' };
      id = 'U' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, n + '|' + (p.p || ''))).slice(0, 9);
      A[id] = { n: n, p: String(p.p || '').slice(0, 60), sp: String(p.sp || '').slice(0, 20), by: who, at: hsNow_() };
      P.setProperty('HS_ADD', JSON.stringify(A)); op = 'on';
    }
    if (!id) return { ok: false, error: 'Thiếu mã bệnh viện.' };
    if (p.web) { var w = String(p.web).trim(); if (!/^https?:\/\//.test(w)) w = 'https://' + w; S[id] = { web: w.slice(0, 200), by: who, at: hsNow_() }; P.setProperty('HS_SITES', JSON.stringify(S)); }
    if (op === 'on') { F[id] = F[id] || { by: [], at: hsNow_() }; if (F[id].by.indexOf(who) < 0) F[id].by.push(who); }
    if (op === 'off' && F[id]) { F[id].by = F[id].by.filter(function (x) { return x !== who; }); if (!F[id].by.length) delete F[id]; }
    P.setProperty('HS_FOLLOW', JSON.stringify(F));
    return { ok: true, id: id, follow: F, sites: S, add: A };
  } finally { lock.releaseLock(); }
}

function hsList_(p) {
  if (!hsKey_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  PropertiesService.getScriptProperties().setProperty('HS_RUN', JSON.stringify({ at: hsNow_() }));   // v3.71: app báo "lượt đọc bắt đầu lúc …"
  return { ok: true, follow: hsJ_('HS_FOLLOW', {}), sites: hsJ_('HS_SITES', {}), add: hsJ_('HS_ADD', {}) };
}

/* ── cào ngay (bệnh viện vừa theo dõi) ── */
function hsCrawl_(p) {
  var u = hsWho_(p); if (!u) return { ok: false, code: 'AUTH', error: 'Vui lòng đăng nhập bằng email công ty.' };
  var c = CacheService.getScriptCache(), k = 'hsc_' + (u.local || u.pic);
  if (c.get(k)) return { ok: false, code: 'WAIT', error: 'Vừa yêu cầu cào, vui lòng chờ vài phút.' };
  if (typeof wtkGh_ !== 'function' || !wtkTok_()) return { ok: false, error: 'Chưa có token GitHub (WT_GH_TOKEN).' };
  var ids = String(p.ids || '').split(',').map(function (x) { return x.trim(); }).filter(String).slice(0, 12).join(',');
  var d = wtkGh_('post', '/actions/workflows/' + HS.WF + '/dispatches', { ref: 'main', inputs: { only: ids, mode: 'run' } });
  if (d.code !== 204) return { ok: false, error: 'Không gọi được lượt cào (' + d.code + ').' };
  c.put(k, '1', 180);
  return { ok: true, ids: ids, note: 'Đã xếp lượt cào. Dữ liệu mới thường có sau 10–30 phút.' };
}

function hsStatus_(p) {
  if (!hsKey_(p) && !hsWho_(p)) return { ok: false, code: 'AUTH' };
  var F = hsJ_('HS_FOLLOW', {});
  return { ok: true, meta: hsJ_('HS_META', null), radar: hsJ_('HS_META_MR', null), follow: Object.keys(F).length, last: hsJ_('HS_LAST', null) };
}

/* ── hwWarm: lượt cào hằng đêm ── */
function hsTick_() {
  var P = PropertiesService.getScriptProperties(), now = new Date();
  var day = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), hm = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'Hmm');
  if (hm < HS.TICK_FROM || hm > HS.TICK_TO) return { skip: 'ngoài giờ' };
  if (P.getProperty('HS_DAY') === day) return { skip: 'đã có lượt hôm nay' };
  if (typeof wtkTok_ !== 'function' || !wtkTok_()) return { skip: 'chưa có token GitHub' };
  var out = { at: hsNow_() };
  var r = wtkGh_('get', '/actions/workflows/' + HS.WF + '/runs?per_page=5');
  if (r.code !== 200) { out.skip = 'không đọc được lượt chạy (' + r.code + ')'; P.setProperty('HS_LAST', JSON.stringify(out)); return out; }
  var today = (r.json.workflow_runs || []).filter(function (x) { return Utilities.formatDate(new Date(x.created_at), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') === day; });
  if (today.length) { out.skip = 'đã có lượt hôm nay'; P.setProperty('HS_DAY', day); }
  else {
    var d = wtkGh_('post', '/actions/workflows/' + HS.WF + '/dispatches', { ref: 'main', inputs: { mode: 'run', only: '' } });
    out.kick = d.code; if (d.code === 204) P.setProperty('HS_DAY', day);
  }
  P.setProperty('HS_LAST', JSON.stringify(out));
  return out;
}
