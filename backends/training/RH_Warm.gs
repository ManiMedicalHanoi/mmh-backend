/* ════════════════════════════════════════════════════════════════════
   Training Hub · RH_Warm.gs  (v1.1 — 15/10/2026: bỏ khoá ghi — v1.0 làm thao tác ghi báo "bận")
   GIỮ BỘ NHỚ ĐỆM LUÔN "NÓNG" — người dùng mở app / mở khoá học không phải chờ máy chủ đọc Sheet / Drive.
   · Trigger hwWarm mỗi 5 phút (tự cài 1 lần qua hwTick_ trong hubDispatch, Script Property HW_TRIG):
       ① đọc lại các bảng dùng chung (buổi đào tạo, người dùng, ghi danh, tiến độ, bài KT, video, nhóm sản phẩm)
          rồi ghi đệm mới — sửa tay trên Sheet hiện lên app chậm nhất ~5 phút;
       ② danh sách tài liệu Drive của các khoá đang dùng (120 ngày trước → 45 ngày tới, không Cancel)
          — chỉ đọc khoá chưa có trong đệm, tối đa HW.MAT_MAX khoá / lượt.
   · Không đổi dữ liệu, không gửi email. Mọi thao tác GHI vẫn tự xoá đệm như trước (hubCacheClear).
   · Chạy tay trong trình soạn: hwWarm() — trả về tóm tắt.
   ════════════════════════════════════════════════════════════════════ */

var HW = { VER: '1', EVERY_MIN: 5, BUDGET_MS: 90000, MAT_MAX: 12, PAST_DAYS: 120, NEXT_DAYS: 45 };

/** Các bảng dùng chung: [khoá đệm, hàm đọc] */
function hwTables_() {
  return [
    ['sessions', function(){ return hubReadSessions(); }],
    ['users', function(){ return hubReadUsers(); }],
    ['enroll', function(){ return hubReadEnrollment(); }],
    ['progress', function(){ return hubReadProgress(); }],
    ['qcfg', function(){ return hubReadQuizConfigAll(); }],
    ['videos', function(){ return typeof hubReadVideos_ === 'function' ? hubReadVideos_() : null; }],
    ['smeta', function(){ return typeof hubMetaAll_ === 'function' ? hubMetaAll_() : null; }]
  ];
}

function hwWarm() {
  var t0 = Date.now(), out = { tables: 0, mats: 0, matsCached: 0, errors: [] };
  /* ★ v1.1 — KHÔNG dùng LockService (khoá ghi): v1.0 giữ khoá tới 150 giây ⇒ thao tác ghi của người dùng (tạo buổi, lưu tiến độ…)
     chờ 25 giây rồi báo "Hệ thống đang bận". Chống chạy chồng bằng cờ CacheService. */
  var sc = CacheService.getScriptCache();
  if (sc.get('hw:run')) return 'Lượt làm nóng trước chưa xong — bỏ qua.';
  sc.put('hw:run', String(t0), 240);
  try {
    HUB_CTX = { test: false, tester: null };
    /* ① bảng dùng chung: xoá đệm cũ rồi đọc lại ⇒ đệm mới đủ hạn tới lượt sau */
    hwTables_().forEach(function(t){
      try { delete HUB_MEM[t[0]]; hubCacheBust(t[0]); t[1](); out.tables++; }
      catch (e) { out.errors.push(t[0] + ': ' + e); }
    });
    /* ② tài liệu Drive của các khoá đang dùng — mới nhất trước */
    var now = new Date(), from = new Date(now.getTime() - HW.PAST_DAYS * 864e5), to = new Date(now.getTime() + HW.NEXT_DAYS * 864e5);
    var fromS = hubFmt(from, 'yyyy-MM-dd'), toS = hubFmt(to, 'yyyy-MM-dd');
    var list = (hubReadSessions() || []).filter(function(s){
      return s && s.sid && s.date && s.date >= fromS && s.date <= toS && s.status !== 'Cancel' && (s.folderUrl || s.folderName);
    }).sort(function(a, b){ return Math.abs(new Date(a.date) - now) - Math.abs(new Date(b.date) - now); });
    for (var i = 0; i < list.length && out.mats < HW.MAT_MAX; i++) {
      if (Date.now() - t0 > HW.BUDGET_MS) break;
      var s = list[i];
      try {
        if (hubCacheGet('mats:' + s.sid)) { out.matsCached++; continue; }
        var m = hubMaterialsDrive_(s, { noWait: true });
        if (m && !m.pending) out.mats++;
      } catch (e) { out.errors.push(s.sid + ': ' + e); }
    }
  } finally { try { sc.remove('hw:run'); } catch (e) {} }
  try { out.wtk = wtkTick_(false); } catch (e) { out.errors.push('wtk: ' + e); }   // ★ v3.47 — đánh thức bot tải hồ sơ thầu
  try { out.fk = fkTick_(); } catch (e) { out.errors.push('fk: ' + e); }
  try { if (typeof craTick_ === 'function') out.cra = craTick_(); } catch (e) { out.errors.push('cra: ' + e); }   // ★ v3.74 — nhắc sáng việc giao trên CRM (RH_CrmAssign.gs)
  try { if (typeof mfTick_ === 'function') out.mf = mfTick_(); } catch (e) { out.errors.push('mf: ' + e); }   // ★ v3.92 — việc follow-up: email sáng (RH_MeetFollow.gs)
  try { out.tkk = tkkTick_(); } catch (e) { out.errors.push('tkk: ' + e); }
  try { out.mr = mrTick_(); } catch (e) { out.errors.push('mr: ' + e); }        // ★ v3.61 — hàng chờ email tự động mmh.notify (RH_MailRelay.gs)      // ★ v3.58 — email quá hạn 7:00 + tổng hợp tuần HOD (RH_TaskKick.gs)         // ★ v3.54 — đồng bộ / nhắc việc Theo dõi thầu CRM Surgical (RH_FuKick.gs)
  try { out.rhp = rhpTick_(false); } catch (e) { out.errors.push('rhp: ' + e); }   // ★ v3.62 — thông báo đẩy Tender Map (RH_TenderPush.gs)
  try { out.rhnm = rhnmTick_(); } catch (e) { out.errors.push('rhnm: ' + e); }
  try { if (typeof rhnmWkTick_ === 'function') out.rhnmWk = rhnmWkTick_(); } catch (e) { out.errors.push('rhnmWk: ' + e); }   // ★ 11/12/2026 — 2 email thầu tuần đúng giờ
  try { if (typeof vbkTick_ === 'function') out.vbk = vbkTick_(); } catch (e) { out.errors.push('vbk: ' + e); }   // ★ v3.75 — bot tổng hợp đi địa bàn 16:00 thứ Bảy (RH_VisitKick.gs)
  try { out.mkk = mkkTick_(); } catch (e) { out.errors.push('mkk: ' + e); }      // ★ v3.60 — dựng kho Thị trường thầu mỗi sáng (RH_MkKick.gs)   // ★ v3.56 — đánh thức email sáng Cập nhật thầu (RH_NotifyMail.gs)
  try { if (typeof thkTick_ === 'function') out.thk = thkTick_(); } catch (e) { out.errors.push('thk: ' + e); }   // ★ v3.88 — nhịp luồng thầu gần thời gian thực (RH_MkKick.gs)
  try { out.dk = dkTick_(); } catch (e) { out.errors.push('dk: ' + e); }
  try { out.dy = dyTick_(); } catch (e) { out.errors.push('dy: ' + e); }
  try { if (typeof sfTick_ === 'function') out.sf = sfTick_(); } catch (e) { out.errors.push('sf: ' + e); }
  try { if (typeof clmTick_ === 'function') out.clm = clmTick_(); } catch (e) { out.errors.push('clm: ' + e); }   // ★ v3.83 — nhắc hồ sơ Claim quá hạn 7:00 (RH_Claim.gs)
  try { if (typeof clfTick_ === 'function') out.clf = clfTick_(); } catch (e) { out.errors.push('clf: ' + e); }   // ★ v3.84 — Google Form CCF ⇒ hồ sơ Claim (RH_ClaimForm.gs)
  try { if (typeof mcTick_ === 'function') out.mc = mcTick_(); } catch (e) { out.errors.push('mc: ' + e); }   // ★ v3.78 — hàng chờ nghiên cứu đối thủ (RH_MarketComp.gs)
  try { if (typeof tsTick_ === 'function') out.ts = tsTick_(); } catch (e) { out.errors.push('ts: ' + e); }   // ★ v3.81 — hãng mới chờ nghiên cứu thông số (RH_SpecStore.gs)
  try { if (typeof hsTick_ === 'function') out.hs = hsTick_(); } catch (e) { out.errors.push('hs: ' + e); }   // ★ v3.70 — lượt cào website bệnh viện hằng đêm (RH_Hosp.gs)
  try { if (typeof sfsTick_ === 'function') out.sfs = sfsTick_(); } catch (e) { out.errors.push('sfs: ' + e); }   // ★ v3.69 — StockFlow ghi đơn sang 2 file Sheet thật (RH_StockFlowSheet.gs)   // ★ v3.67 — MMH StockFlow nhắc việc / leo thang (RH_StockFlow.gs)
  try { out.dyp = dypTick_(); } catch (e) { out.errors.push('dyp: ' + e); }        // ★ v3.51 — báo số podcast mới (RH_DailySocial.gs)             // ★ v3.50 — Chíp nhắc học (RH_DailyAcct.gs)            // ★ v3.49 — số MMH Daily Podcast mỗi sáng đúng giờ (RH_DailyKick.gs)
  try { if (typeof kaTick_ === 'function') out.ka = kaTick_(); } catch (e) { out.errors.push('ka: ' + e); }   // ★ v3.87 — dữ liệu quiz khách hàng trọng điểm 05:00–07:00 (RH_KeyAcc.gs)
  try { if (typeof monTick_ === 'function') out.mon = monTick_(); } catch (e) { out.errors.push('mon: ' + e); }   // ★ v3.82 — Giám sát hệ thống (RH_Monitor.gs)
  out.ms = Date.now() - t0;
  try { PropertiesService.getScriptProperties().setProperty('HW_LAST', JSON.stringify({ at: new Date().toISOString(), r: out })); } catch (e) {}
  if (out.errors.length) try { console.error('[hwWarm] ' + out.errors.join(' | ')); } catch (e) {}
  return out;
}

/** Cài trigger 1 lần (gọi từ hubDispatch, ≤ 1 lần thử / 10 phút) */
function hwTick_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('HW_TRIG') === HW.VER) return;
  var last = Number(P.getProperty('HW_TRY') || 0); if (Date.now() - last < 10 * 60000) return;
  P.setProperty('HW_TRY', String(Date.now()));
  ScriptApp.getProjectTriggers().forEach(function(t){ if (t.getHandlerFunction() === 'hwWarm') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('hwWarm').timeBased().everyMinutes(HW.EVERY_MIN).create();
  P.setProperty('HW_TRIG', HW.VER);
}
