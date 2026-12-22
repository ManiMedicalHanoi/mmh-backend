/**
 * MMH SOCIAL PULSE — lấy số liệu Meta (chỉ đọc) · v0.1 · 05/12/2026 (mốc M1)
 *
 * Khoá người dùng dài hạn (SP_META_USER_TOKEN) ⇒ /me/accounts ⇒ khoá từng trang (SP_PAGE_TOKENS, không hết hạn).
 * Quyền đã cấp (05/12/2026): pages_show_list · pages_read_engagement · pages_read_user_content · read_insights · ads_read.
 *
 * Lịch: spDaily 05:30 = chỉ số trang 3 ngày gần nhất (lần đầu 90 ngày) + bài 90 ngày + quảng cáo 3 ngày (lần đầu 90 ngày)
 *       spHourly 07–22h = bài 14 ngày (số tương tác) + bình luận (chưa trả lời, thời gian trả lời).
 * Mỗi lượt tự dừng ở 4,5 phút; việc còn lại lưu hàng chờ (tab ẩn _QUEUE), 1 phút sau chạy tiếp (spContinue).
 *
 * Tên chỉ số Page Insights: Meta đổi nhiều tên năm 2025 ⇒ mỗi ô lấy theo DANH SÁCH ỨNG VIÊN (cái đầu tiên Meta trả về được),
 * chỉ số Meta báo không hợp lệ được nhớ ở SP_BAD_METRICS (lượt sau bỏ qua), số gốc lưu cột "Chỉ số gốc (JSON)".
 * Ngày của Page Insights theo giờ Thái Bình Dương (Meta) — quy về ngày theo end_time − 1 giây.
 */

const SPM = {
  PAGE_METRICS: ['page_follows', 'page_daily_follows_unique', 'page_daily_follows', 'page_daily_unfollows_unique',
    'page_media_view', 'page_total_media_view_unique', 'page_impressions', 'page_impressions_unique', 'page_views_total', 'page_post_engagements'],
  PAGE_COLS: {                                    // ô ⇐ ứng viên theo thứ tự ưu tiên
    follows: ['page_daily_follows_unique', 'page_daily_follows'],
    unfollows: ['page_daily_unfollows_unique'],
    views: ['page_media_view', 'page_impressions', 'page_views_total'],
    viewers: ['page_total_media_view_unique', 'page_impressions_unique'],
    engage: ['page_post_engagements'],
    total: ['page_follows']
  },
  POST_METRICS: ['post_media_view', 'post_total_media_view_unique', 'post_impressions', 'post_impressions_unique', 'post_clicks', 'post_video_views'],
  POST_COLS: {
    views: ['post_media_view', 'post_impressions'],
    viewers: ['post_total_media_view_unique', 'post_impressions_unique'],
    clicks: ['post_clicks'],
    video: ['post_video_views']
  },
  RESULT_TYPES: ['onsite_conversion.messaging_conversation_started_7d', 'lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead',
    'link_click', 'landing_page_view', 'video_view', 'post_engagement', 'page_engagement'],
  FREQ_WARN: 3,
  DAYS_BACK: 3,
  GAP_MAX: 700,                                   // v0.8.1: bù khoảng trống tối đa ~23 tháng (Meta giữ chỉ số trang ~2 năm)
  FIRST_DAYS: 90,
  POST_DAYS: 90,
  HOUR_POST_DAYS: 14,
  COMMENT_MAX: 500,
  CONT_FN: 'spContinue'
};


// =====================================================================================
// GỌI GRAPH API
// =====================================================================================
let SP_CALLS_ = 0;
function spGraph_(path, params, token) {
  const v = spCfg_().graphV;
  let url = /^https:/.test(path) ? path : 'https://graph.facebook.com/' + v + '/' + path.replace(/^\//, '');
  if (!/^https:/.test(path) || !/access_token=/.test(url)) {
    const q = [];
    Object.keys(params || {}).forEach(function (k) { if (params[k] !== undefined && params[k] !== '') q.push(encodeURIComponent(k) + '=' + encodeURIComponent(params[k])); });
    if (token) q.push('access_token=' + encodeURIComponent(token));
    if (q.length) url += (url.indexOf('?') >= 0 ? '&' : '?') + q.join('&');
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    SP_CALLS_++;
    let res, body;
    try {
      res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { Accept: 'application/json' } });
      body = spJson_(res.getContentText(), null);
    } catch (e) {
      if (attempt === 0) { Utilities.sleep(1500); continue; }
      return { error: { code: 'NET', message: spRedact_(spMsg_(e)) } };
    }
    const http = res.getResponseCode();
    if (body && body.error) {
      const er = body.error;
      if (attempt === 0 && (http >= 500 || er.is_transient)) { Utilities.sleep(1500); continue; }
      return { error: { code: er.code, sub: er.error_subcode, message: spRedact_(er.message || ''), http: http } };
    }
    if (http >= 500 && attempt === 0) { Utilities.sleep(1500); continue; }
    if (!body) return { error: { code: 'HTTP', message: 'Phản hồi không đọc được (HTTP ' + http + ')', http: http } };
    return body;
  }
  return { error: { code: 'NET', message: 'Không gọi được Meta' } };
}

/** Lấy hết các trang dữ liệu (paging.next), dừng khi quá max dòng. */
function spGraphAll_(path, params, token, max) {
  let r = spGraph_(path, params, token), all = [];
  for (let guard = 0; guard < 50; guard++) {
    if (r.error) return { error: r.error, data: all };
    all = all.concat(r.data || []);
    if ((max && all.length >= max) || !r.paging || !r.paging.next) break;
    r = spGraph_(r.paging.next, null, null);
  }
  return { data: max ? all.slice(0, max) : all };
}

function spUserToken_() {
  const t = spS_(spProps_().getProperty('SP_META_USER_TOKEN'));
  if (!t) throw new Error('Chưa có khoá Meta (Script Properties ▸ SP_META_USER_TOKEN).');
  return t;
}

/** Khoá từng trang ⇐ /me/accounts. Chỉ trả về tên + id (không bao giờ trả khoá ra ngoài). */
function spPageTokens_(force) {
  const P = spProps_();
  let map = spJson_(P.getProperty('SP_PAGE_TOKENS'), {});
  if (force || !Object.keys(map).length) {
    const r = spGraphAll_('me/accounts', { fields: 'id,name,access_token', limit: 100 }, spUserToken_(), 300);
    if (r.error) throw new Error('Không lấy được danh sách trang từ Meta: ' + r.error.message);
    map = {};
    r.data.forEach(function (pg) { if (pg.access_token) map[pg.id] = { t: pg.access_token, n: pg.name || '' }; });
    // v0.5: trang thuộc Business portfolio có thể không hiện ở /me/accounts ⇒ hỏi thẳng theo mã trang
    Object.keys(spCfg_().pages).forEach(function (id) {
      if (map[id]) return;
      const x = spGraph_(id, { fields: 'id,name,access_token' }, spUserToken_());
      if (x && !x.error && x.access_token) map[id] = { t: x.access_token, n: x.name || '' };
    });
    P.setProperty('SP_PAGE_TOKENS', JSON.stringify(map));
  }
  return { map: map, list: Object.keys(map).map(function (id) { return { id: id, name: map[id].n }; }) };
}

function spPageToken_(id) {
  let m = spPageTokens_(false).map;
  if (!m[id]) m = spPageTokens_(true).map;
  if (!m[id]) throw new Error('Khoá Meta không có quyền trang ' + id + ' (' + (SP.PAGES[id] || '') + ') — lấy lại khoá và tích trang này.');
  return m[id].t;
}

function spMetaMe_() {
  const t = spUserToken_();
  const me = spGraph_('me', { fields: 'id,name' }, t);
  const perms = spGraph_('me/permissions', {}, t);
  const ads = spGraphAll_('me/adaccounts', { fields: 'name,account_id,account_status,currency', limit: 50 }, t, 100);
  let pages = [];
  try { pages = spPageTokens_(true).list; } catch (e) { pages = [{ error: spMsg_(e) }]; }
  return {
    me: me.error ? me.error : { id: me.id, name: me.name },
    perms: perms.error ? perms.error : (perms.data || []).map(function (x) { return x.permission + ':' + x.status; }),
    pages: pages,
    adAccounts: ads.error ? ads.error : ads.data
  };
}


// =====================================================================================
// CHỈ SỐ INSIGHTS — thử theo danh sách, nhớ chỉ số Meta báo không hợp lệ
// =====================================================================================
function spBad_() { return spJson_(spProps_().getProperty('SP_BAD_METRICS'), {}); }
function spMarkBad_(m, why) {
  const b = spBad_(); b[m] = spToday_() + ' ' + spS_(why).slice(0, 80);
  spProps_().setProperty('SP_BAD_METRICS', JSON.stringify(b));
}

/** ⇒ { values: { metric: [{end_time, value}] }, errors: [] } */
function spInsights_(objId, metrics, token, params) {
  const bad = spBad_();
  const want = metrics.filter(function (m) { return !bad[m]; });
  const out = { values: {}, errors: [] };
  if (!want.length) return out;
  // v1.7: chỉ số của BÀI (không truyền period) có thể về 2 dòng cùng tên: lifetime (tổng) + day (riêng hôm đó, thường 0).
  //       Trước lấy dòng cuối ⇒ người xem mọi bài = 0. Nay ưu tiên dòng lifetime (dòng không ghi period coi như lifetime).
  const perObj = !(params && params.period);
  const life = {};
  const take = function (r) { (r.data || []).forEach(function (x) {
    if (perObj && x.period && x.period !== 'lifetime') { if (life[x.name] || out.values[x.name] || /_unique$/.test(x.name)) return; }   // số người theo ngày không phải tổng ⇒ thà để trống
    else life[x.name] = 1;
    out.values[x.name] = x.values || [];
  }); };
  const base = Object.assign({}, params || {});
  let r = spGraph_(objId + '/insights', Object.assign({ metric: want.join(',') }, base), token);
  if (!r.error) { take(r); return out; }
  if (String(r.error.code) !== '100' && !(perObj && String(r.error.code) === '1')) { out.errors.push(r.error.message); return out; }   // v1.7: mã 1 = 1 chỉ số của bài lỗi ⇒ cũng thử từng cái
  want.forEach(function (m) {                                  // 1 chỉ số sai làm hỏng cả lệnh ⇒ thử từng chỉ số
    const r1 = spGraph_(objId + '/insights', Object.assign({ metric: m }, base), token);
    if (r1.error) {
      if (String(r1.error.code) === '100') spMarkBad_(m, r1.error.message); else out.errors.push(m + ': ' + r1.error.message);
    } else take(r1);
  });
  return out;
}

function spPick_(vals, cands) {
  for (let i = 0; i < cands.length; i++) if (vals[cands[i]] !== undefined && vals[cands[i]] !== null) return vals[cands[i]];
  return '';
}

/** Thử mọi ứng viên trên 1 trang ⇒ cái nào dùng được (cho bước chốt tên chỉ số). */
function spMetricProbe_(p) {
  const cfg = spCfg_(), id = spS_(p.page) || Object.keys(cfg.pages)[0];
  const tok = spPageToken_(id), out = { page: id, page_metrics: {}, post_metrics: {} };
  const since = spDayAdd_(spToday_(), -3), until = spToday_();
  SPM.PAGE_METRICS.forEach(function (m) {
    const r = spGraph_(id + '/insights', { metric: m, period: 'day', since: since, until: until }, tok);
    out.page_metrics[m] = r.error ? 'LỖI ' + r.error.code + ': ' + r.error.message : (r.data && r.data[0] ? (r.data[0].values || []).map(function (v) { return v.value; }) : 'trống');
  });
  const posts = spGraph_(id + '/posts', { fields: 'id,created_time', limit: 1 }, tok);
  const pid = posts.data && posts.data[0] && posts.data[0].id;
  if (pid) {
    SPM.POST_METRICS.forEach(function (m) {
      const r = spGraph_(pid + '/insights', { metric: m }, tok);
      out.post_metrics[m] = r.error ? 'LỖI ' + r.error.code + ': ' + r.error.message : (r.data || []).map(function (x) { return [x.period || '', (x.values || []).map(function (v) { return v.value; })]; });   // v1.7: mọi dòng + period
    });
  }
  out.post = pid || (posts.error ? posts.error.message : 'không có bài');
  return out;
}


// =====================================================================================
// HÀNG CHỜ + LƯỢT CHẠY (tự dừng 4,5 phút, làm tiếp đúng chỗ)
// =====================================================================================
function spDaily() { return spRun_('daily', {}); }
function spHourly() {
  const h = Number(Utilities.formatDate(new Date(), SP.TZ, 'H'));
  if (h < 7 || h > 22) return { ok: true, skip: 'ngoài giờ' };
  return spRun_('hourly', {});
}
function spContinue() { return spRun_('continue', {}); }

function spBuildTasks_(kind) {
  const cfg = spCfg_(), P = spProps_(), tasks = [];
  const pages = Object.keys(cfg.pages);
  if (kind === 'daily') {
    const first = !P.getProperty('SP_FIRST_DONE');
    const back = first ? SPM.FIRST_DAYS : SPM.DAYS_BACK;
    // v0.8.1: lấy bù khoảng trống (lần lấy thành công cuối ⇒ hôm nay) — trước chỉ lấy 3 ngày ⇒ trang lỗi khoá 1 thời gian bị trống mãi
    pages.forEach(function (id) { tasks.push({ t: 'page', id: id, back: spGapBack_('page|' + id, back) }); });
    pages.forEach(function (id) { tasks.push({ t: 'posts', id: id, days: spGapBack_('posts|' + id, SPM.POST_DAYS), full: 1 }); });   // v1.1: lượt lấy đủ bài cuối lỗi ⇒ lấy lại từ đó
    cfg.ads.forEach(function (a) { tasks.push({ t: 'ads', id: a, back: spGapBack_('ads|' + a, back) }); });
    cfg.ads.forEach(function (a) { tasks.push({ t: 'adsBreak', id: a, back: spGapBack_('adsBreak|' + a + '|age,gender', back), b: 'age,gender' }); });
    cfg.ads.forEach(function (a) { tasks.push({ t: 'adsBreak', id: a, back: spGapBack_('adsBreak|' + a + '|region', back), b: 'region' }); });
    if (cfg.ads.length) tasks.push({ t: 'postAds' });
    tasks.push({ t: 'firstDone' });
  } else {
    pages.forEach(function (id) { tasks.push({ t: 'page', id: id, back: spGapBack_('page|' + id, 2) }); });   // v0.8.1: chỉ số trang mỗi giờ (hôm qua + hôm nay, bù khoảng trống)
    pages.forEach(function (id) { tasks.push({ t: 'posts', id: id, days: SPM.HOUR_POST_DAYS, comments: 1 }); });
    if (cfg.ads.length) tasks.push({ t: 'postAds' });                // v0.4: quảng cáo theo bài cập nhật mỗi giờ
  }
  pages.forEach(function (id) { tasks.push({ t: 'msgs', id: id }); }); // v0.5: tin nhắn
  if (kind === 'daily') { try { spMsgBackTasks_(SPB.FROM).forEach(function (t) { tasks.push(t); }); } catch (e) {} }   // v1.4: tải lại lịch sử tin nhắn tới khi đủ
  if (spAiOn_() || spBotOn_()) { tasks.push({ t: 'msgAi' }); tasks.push({ t: 'postAi' }); }       // v1.4: Claude chỉ chạy khi bật công tắc (SP_AI_ON)
  return tasks;
}

/** v0.8.1: số ngày cần lấy lại = từ lần lấy thành công cuối (Script Property SP_SYNC_OK) tới hôm nay, tối thiểu `min`, tối đa SPM.GAP_MAX.
    Chưa có mốc ⇒ ngày mới nhất đã lưu trong bảng (PAGE_DAILY / ADS / ADS_BREAKDOWN theo trang / tài khoản). */
function spGapBack_(key, min) {
  const ok = spJson_(spProps_().getProperty('SP_SYNC_OK'), {});
  let last = ok[key] || '';
  if (!last && /^posts\|/.test(key)) return min;
  if (!last) {
    const parts = key.split('|'), tab = parts[0] === 'page' ? 'PAGE_DAILY' : parts[0] === 'ads' ? 'ADS' : 'ADS_BREAKDOWN';
    try { spRead_(tab).forEach(function (r) { if (spS_(r[2]) !== parts[1]) return; if (tab === 'ADS_BREAKDOWN' && (parts[2] === 'region') !== (spS_(r[5]) === 'Tỉnh')) return;
      const d = spDay_(r[1]); if (d > last) last = d; }); } catch (e) {}
    if (!last) return min;
  }
  const gap = Math.round((new Date(spToday_() + 'T00:00:00Z') - new Date(last + 'T00:00:00Z')) / 864e5) + 1;
  return Math.max(min, Math.min(SPM.GAP_MAX, gap));
}
function spSyncOk_(key) {
  const P = spProps_(), ok = spJson_(P.getProperty('SP_SYNC_OK'), {});
  ok[key] = spToday_(); P.setProperty('SP_SYNC_OK', JSON.stringify(ok));
}

/** opts.deadline (ms) cho test; opts.force = chạy dù đang có hàng chờ khác (vẫn tiếp hàng chờ trước). */
function spRun_(kind, opts) {
  opts = opts || {};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(2000)) return { ok: true, skip: 'đang có lượt khác chạy' };
  const t0 = Date.now(), deadline = t0 + (opts.budget || SP.BUDGET_MS);
  const P = spProps_();
  const sum = { kind: kind, done: 0, left: 0, rows: {}, errors: [], calls: 0 };
  SP_CALLS_ = 0; SP_CHG_ = 0;
  try {
    spBook_();
    let q = spQGet_();
    if (!q || !q.tasks || !q.tasks.length) {
      if (kind === 'continue') return { ok: true, skip: 'không còn việc' };
      q = { kind: kind, at: spNow_(), tasks: spBuildTasks_(kind) };
    } else if (kind !== 'continue' && q.kind === 'hourly' && kind === 'daily') {
      q.tasks = q.tasks.concat(spBuildTasks_('daily'));            // hàng chờ giờ còn dở ⇒ nối thêm việc ngày
      q.kind = 'daily';
    }
    while (q.tasks.length) {
      if (Date.now() > deadline) break;
      const task = q.tasks[0];
      let res;
      try { res = spTask_(task, deadline); }
      catch (e) { res = { error: spMsg_(e) }; }
      if (res && res.rows) Object.keys(res.rows).forEach(function (k) { sum.rows[k] = (sum.rows[k] || 0) + res.rows[k]; });
      if (res && res.error) sum.errors.push(task.t + ' ' + (task.id || '') + ': ' + spRedact_(res.error));
      if (res && res.partial) { spQSet_(q); break; }   // việc dài: đã lưu chỗ dừng trong task
      if (res && task.t === 'posts' && task.full && res.listOk) spSyncOk_('posts|' + task.id);   // v1.1: lấy đủ danh sách bài
      if (res && !res.error && !task.since && /^(page|ads|adsBreak)$/.test(task.t)) spSyncOk_(task.t + '|' + task.id + (task.t === 'adsBreak' ? '|' + task.b : ''));
      q.tasks.shift(); sum.done++;
      spQSet_(q);
    }
    sum.left = q.tasks.length;
    if (sum.left) spScheduleContinue_(); else { spQSet_(null); spClearContinue_(); }
  } catch (e) {
    sum.errors.push(spRedact_(spMsg_(e)));
  } finally {
    sum.calls = SP_CALLS_; sum.chg = SP_CHG_;
    sum.sec = Math.round((Date.now() - t0) / 1000);
    sum.at = spNow_();
    P.setProperty('SP_LAST', JSON.stringify(sum));
    spLog_('run ' + kind, sum.errors.length ? 'Có lỗi' : (sum.left ? 'Còn việc, chạy tiếp sau 1 phút' : 'OK'),
      'Việc xong ' + sum.done + ' · còn ' + sum.left + ' · dòng ' + JSON.stringify(sum.rows) + ' · lệnh Meta ' + sum.calls + ' · ' + sum.sec + ' giây' + (sum.errors.length ? ' · LỖI: ' + sum.errors.join(' | ') : ''));
    lock.releaseLock();
  }
  // v0.9: chỉ đổi thế hệ đệm spBoot khi Sheet thật sự đổi (trước: đổi sau MỌI lượt ⇒ app tải lại thừa, đệm luôn nguội ~15 giây)
  if (sum.chg > 0 || !P.getProperty('SP_BOOT_GEN')) spAfterChange_(kind);
  if (kind === 'hourly') { try { spWeeklyTick_(); } catch (e) { spLog_('weekly', 'Lỗi', spMsg_(e)); } }
  return { ok: !sum.errors.length, summary: sum };
}

/** Hàng chờ lưu ở tab ẩn _QUEUE (Script Properties chỉ chứa ≤ 9 KB / giá trị): JSON chia ô 45.000 ký tự ở cột A. */
function spQSheet_() {
  const ss = spBook_();
  let sh = ss.getSheetByName('_QUEUE');
  if (!sh) { sh = ss.insertSheet('_QUEUE'); try { sh.hideSheet(); } catch (e) {} }
  return sh;
}
function spQGet_() {
  const sh = spQSheet_(), n = sh.getLastRow();
  if (!n) return null;
  return spJson_(sh.getRange(1, 1, n, 1).getValues().map(function (r) { return spS_(r[0]); }).join(''), null);
}
function spQSet_(q) {
  const sh = spQSheet_();
  sh.clearContents();
  if (!q || !q.tasks || !q.tasks.length) return;
  const s = JSON.stringify(q), parts = [];
  for (let i = 0; i < s.length; i += 45000) parts.push(["'" + s.slice(i, i + 45000)]);
  sh.getRange(1, 1, parts.length, 1).setValues(parts);
}

function spScheduleContinue_() {
  try {
    spClearContinue_();
    ScriptApp.newTrigger(SPM.CONT_FN).timeBased().after(60 * 1000).create();
  } catch (e) {}
}
function spClearContinue_() {
  try { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === SPM.CONT_FN) ScriptApp.deleteTrigger(t); }); } catch (e) {}
}

function spTask_(task, deadline) {
  if (task.t === 'page') return spTaskPage_(task);
  if (task.t === 'posts') return spTaskPosts_(task, deadline);
  if (task.t === 'ads') return spTaskAds_(task);
  if (task.t === 'adsBreak') return spTaskAdsBreak_(task);
  if (task.t === 'postAds') return spTaskPostAds_(task);
  if (task.t === 'msgs') return spTaskMsgs_(task, deadline);
  if (task.t === 'msgsBack') return spTaskMsgsBack_(task, deadline);
  if (task.t === 'msgAi') return (spAiOn_() || spBotOn_()) ? spTaskMsgAi_(task, deadline) : {};     // v1.4: hàng chờ cũ còn việc AI ⇒ bỏ qua khi tắt
  if (task.t === 'postAi') return (spAiOn_() || spBotOn_()) ? spTaskPostAi_(task, deadline) : {};
  if (task.t === 'firstDone') {                                // chỉ đánh dấu xong lần đầu khi đã có số liệu trang
    if (spSheet_('PAGE_DAILY').getLastRow() > 1) spProps_().setProperty('SP_FIRST_DONE', spNow_());
    return {};
  }
  return { error: 'việc lạ ' + task.t };
}


// =====================================================================================
// F1 · CHỈ SỐ TRANG THEO NGÀY
// =====================================================================================
function spInsightDay_(endTime) {
  // end_time của chỉ số ngày = 0h hôm sau (giờ Thái Bình Dương) ⇒ ngày = end_time − 1 giây theo giờ đó
  return Utilities.formatDate(new Date(new Date(endTime).getTime() - 1000), 'America/Los_Angeles', 'yyyy-MM-dd');
}

function spTaskPage_(task) {
  const id = task.id, tok = spPageToken_(id), cfg = spCfg_();
  const today = spToday_(), since = task.since || spDayAdd_(today, -task.back), until = task.until || today;
  const byDay = {};
  const errs = [];
  // Meta giới hạn 93 ngày / lệnh ⇒ chia khúc 30 ngày
  for (let s = since; s < until; s = spDayAdd_(s, 30)) {
    const u = spDayAdd_(s, 30) < until ? spDayAdd_(s, 30) : until;
    const r = spInsights_(id, SPM.PAGE_METRICS, tok, { period: 'day', since: s, until: u });
    errs.push.apply(errs, r.errors);
    Object.keys(r.values).forEach(function (m) {
      r.values[m].forEach(function (v) {
        const d = spInsightDay_(v.end_time);
        (byDay[d] = byDay[d] || {})[m] = typeof v.value === 'object' ? JSON.stringify(v.value) : v.value;
      });
    });
  }
  const info = spGraph_(id, { fields: 'name,followers_count,fan_count' }, tok);
  const name = (info && info.name) || cfg.pages[id] || '';
  const days = Object.keys(byDay).sort();
  const lastDay = days[days.length - 1];
  const rows = days.map(function (d) {
    const v = byDay[d];
    let total = spPick_(v, SPM.PAGE_COLS.total);
    if (total === '' && d === lastDay && info && !info.error) total = info.followers_count !== undefined ? info.followers_count : (info.fan_count || '');
    return [id + '|' + d, d, id, name, total, spPick_(v, SPM.PAGE_COLS.follows), spPick_(v, SPM.PAGE_COLS.unfollows), spPick_(v, SPM.PAGE_COLS.views),
      spPick_(v, SPM.PAGE_COLS.viewers), spPick_(v, SPM.PAGE_COLS.engage), JSON.stringify(v), cfg.graphV, spNow_()];
  });
  const w = spUpsert_('PAGE_DAILY', rows);
  return { rows: { PAGE_DAILY: w.add + w.upd }, error: errs.length ? errs.join(' | ') : '' };
}


// =====================================================================================
// F2 · BÀI ĐĂNG + F3 · BÌNH LUẬN (không lưu tên / ảnh người bình luận)
// =====================================================================================
function spTaskPosts_(task, deadline) {
  const id = task.id, tok = spPageToken_(id), cfg = spCfg_();
  if (!task.list) {
    const since = task.since ? Math.floor(new Date(task.since + 'T00:00:00+07:00').getTime() / 1000) : Math.floor((Date.now() - task.days * 86400000) / 1000);
    const until = task.until ? Math.floor(new Date(task.until + 'T00:00:00+07:00').getTime() / 1000) : '';
    // v1.1: câu hỏi nhiều trường có thể bị Meta từ chối giữa chừng ("giảm lượng dữ liệu") ⇒ trước đây mất im lặng phần còn lại.
    //       Nay lỗi ⇒ hỏi lại với ít bài / lần (50 ⇒ 25 ⇒ 10); vẫn lỗi ⇒ báo lỗi (không đánh dấu đã lấy đủ).
    let r;
    for (let li = 0, lims = [50, 25, 10]; li < lims.length; li++) {
      r = spGraphAll_(id + '/posts', { fields: SP_POST_FULL_FIELDS, since: since, until: until, limit: lims[li] }, tok, task.since ? 5000 : 1500);
      if (!r.error) break;
    }
    if (r.error && !r.data.length) return { error: 'Bài đăng: ' + r.error.message };
    if (r.error) task.err = 'Bài đăng (lấy được ' + r.data.length + ' bài): ' + r.error.message;
    task.list = r.data.map(function (x) {
      const att = x.attachments && x.attachments.data && x.attachments.data[0];
      return { id: x.id, c: x.created_time, m: spS_(x.message).slice(0, 3000), u: x.permalink_url || '', ty: (att && att.media_type) || x.status_type || '',
        re: x.reactions && x.reactions.summary ? x.reactions.summary.total_count : '', co: x.comments && x.comments.summary ? x.comments.summary.total_count : '',
        sh: x.shares ? x.shares.count : 0, pic: spMedia_(x) };
    });
    task.i = 0;
  }
  const name = cfg.pages[id] || '';
  const rows = [], crow = [], errs = [];
  while (task.i < task.list.length) {
    if (Date.now() > deadline - 15000) break;
    const x = task.list[task.i];
    const ins = spInsights_(x.id, SPM.POST_METRICS, tok, {});
    const v = {};
    Object.keys(ins.values).forEach(function (m) { const a = ins.values[m]; v[m] = a.length ? a[a.length - 1].value : ''; });
    if (ins.errors.length && errs.length < 3) errs.push(ins.errors[0]);
    const pk = function (c) { const y = spPick_(v, c); return y === '' && ins.errors.length ? undefined : y; };   // v1.7: Meta lỗi ⇒ giữ số cũ, không ghi đè ô trống
    rows.push([x.id, id, name, Utilities.formatDate(new Date(x.c), SP.TZ, 'yyyy-MM-dd HH:mm'), x.ty, x.m, x.u,
      pk(SPM.POST_COLS.viewers), pk(SPM.POST_COLS.views), x.re, x.co, x.sh, pk(SPM.POST_COLS.clicks), pk(SPM.POST_COLS.video),
      undefined, ins.errors.length && !Object.keys(v).length ? undefined : JSON.stringify(v), cfg.graphV, spNow_(), x.pic || '']);          // cột "Có quảng cáo" + QC: việc postAds ghi, giữ nguyên
    if (task.comments && Number(x.co) > 0) {
      const cs = spCommentStats_(x.id, id, tok);
      if (cs.error) { if (errs.length < 3) errs.push('Bình luận: ' + cs.error); }
      else crow.push([x.id, id, cs.total, cs.open, cs.open24, cs.avgH, cs.latest, spNow_()]);
    }
    task.i++;
  }
  const w = spUpsert_('POSTS', rows, { keep: true }), w2 = spUpsert_('COMMENTS_STATS', crow);
  const partial = task.i < task.list.length;
  if (!partial) { delete task.list; }
  if (!partial && task.err) errs.unshift(task.err);
  return { rows: { POSTS: w.add + w.upd, COMMENTS_STATS: w2.add + w2.upd }, partial: partial, error: errs.join(' | '), listOk: !task.err };
}

/** Đếm bình luận gốc của người xem: chưa trả lời, chưa trả lời > 24 giờ, thời gian trả lời TB. Chỉ đọc id người viết để so với id trang. */
function spCommentStats_(postId, pageId, tok) {
  const r = spGraphAll_(postId + '/comments', { filter: 'toplevel', fields: 'created_time,from{id},comments.limit(25){created_time,from{id}}', limit: 100 }, tok, SPM.COMMENT_MAX);
  if (r.error && !r.data.length) return { error: r.error.message };
  return spCommentCount_(r.data, pageId, Date.now());
}

function spCommentCount_(list, pageId, now) {
  let total = 0, open = 0, open24 = 0, sumH = 0, nAns = 0, latest = '';
  list.forEach(function (c) {
    if (c.from && String(c.from.id) === String(pageId)) return;           // bình luận của chính trang
    total++;
    const t = new Date(c.created_time).getTime();
    if (!latest || c.created_time > latest) latest = c.created_time;
    const reps = (c.comments && c.comments.data) || [];
    let first = 0;
    reps.forEach(function (x) { if (x.from && String(x.from.id) === String(pageId)) { const tt = new Date(x.created_time).getTime(); if (!first || tt < first) first = tt; } });
    if (first) { nAns++; sumH += Math.max(0, first - t) / 3600000; }
    else { open++; if (now - t > 24 * 3600000) open24++; }
  });
  return { total: total, open: open, open24: open24, avgH: nAns ? Math.round(sumH / nAns * 10) / 10 : '',
    latest: latest ? Utilities.formatDate(new Date(latest), SP.TZ, 'yyyy-MM-dd HH:mm') : '' };
}


// =====================================================================================
// F4 · QUẢNG CÁO (chiến dịch × ngày + theo tuổi · giới · tỉnh)
// =====================================================================================
const SP_AD_FIELDS = 'campaign_id,campaign_name,spend,reach,impressions,frequency,clicks,cpm,ctr,actions,cost_per_action_type,account_currency';

function spAdRange_(back, task) {
  const today = spToday_();
  if (task && task.live) return JSON.stringify({ since: spDayAdd_(today, -(task.back || 2)), until: today });   // v0.4: gồm cả hôm nay (số tạm)
  if (task && task.since) return JSON.stringify({ since: task.since, until: task.until && task.until < today ? spDayAdd_(task.until, -1) : spDayAdd_(today, -1) });
  return JSON.stringify({ since: spDayAdd_(today, -back), until: spDayAdd_(today, -1) });
}

function spAdResult_(actions, cpa) {
  const a = {}; (actions || []).forEach(function (x) { a[x.action_type] = Number(x.value); });
  const c = {}; (cpa || []).forEach(function (x) { c[x.action_type] = Number(x.value); });
  for (let i = 0; i < SPM.RESULT_TYPES.length; i++) { const k = SPM.RESULT_TYPES[i]; if (a[k]) return { n: a[k], type: k, cost: c[k] || '' }; }
  return { n: '', type: '', cost: '' };
}

function spFreqWarn_(f) { return Number(f) > SPM.FREQ_WARN ? 'Tần suất > ' + SPM.FREQ_WARN : ''; }

function spTaskAds_(task) {
  const act = 'act_' + task.id, cfg = spCfg_();
  const r = spGraphAll_(act + '/insights', { level: 'campaign', time_increment: 1, time_range: spAdRange_(task.back, task), fields: SP_AD_FIELDS, limit: 200 }, spUserToken_(), 20000);
  if (r.error && !r.data.length) return { error: 'Quảng cáo ' + task.id + ': ' + r.error.message };
  const rows = r.data.map(function (x) {
    const res = spAdResult_(x.actions, x.cost_per_action_type);
    return [x.date_start + '|' + task.id + '|' + x.campaign_id, x.date_start, task.id, x.campaign_id, x.campaign_name || '', spNum_(x.spend), x.account_currency || '',
      spNum_(x.reach), spNum_(x.impressions), spNum_(x.frequency), spNum_(x.clicks), spNum_(x.cpm), spNum_(x.ctr), res.n, res.type, res.cost,
      spFreqWarn_(x.frequency), JSON.stringify(x.actions || []), cfg.graphV, spNow_()];
  });
  const w = spUpsert_('ADS', rows);
  return { rows: { ADS: w.add + w.upd }, error: r.error ? r.error.message : '' };
}

function spTaskAdsBreak_(task) {
  const act = 'act_' + task.id;
  const r = spGraphAll_(act + '/insights', { level: 'campaign', time_increment: 1, time_range: spAdRange_(task.back, task), breakdowns: task.b,
    fields: 'campaign_id,campaign_name,spend,reach,impressions,clicks,actions', limit: 500 }, spUserToken_(), 50000);
  if (r.error && !r.data.length) return { error: 'Quảng cáo theo ' + task.b + ' ' + task.id + ': ' + r.error.message };
  const grp = task.b === 'region' ? 'Tỉnh' : 'Tuổi · Giới';
  const rows = r.data.map(function (x) {
    const val = task.b === 'region' ? spS_(x.region) : spS_(x.age) + ' · ' + spS_(x.gender);
    const res = spAdResult_(x.actions, null);
    return [[x.date_start, task.id, x.campaign_id, grp, val].join('|'), x.date_start, task.id, x.campaign_id, x.campaign_name || '', grp, val,
      spNum_(x.spend), spNum_(x.reach), spNum_(x.impressions), spNum_(x.clicks), res.n, spNow_()];
  });
  const w = spUpsert_('ADS_BREAKDOWN', rows);
  return { rows: { ADS_BREAKDOWN: w.add + w.upd }, error: r.error ? r.error.message : '' };
}


// =====================================================================================
// F2 + F4 · QUẢNG CÁO THEO TỪNG BÀI (v0.2) — bài nào đang / đã chạy quảng cáo, chi phí, tiếp cận trả phí
// =====================================================================================
/** Quảng cáo ⇒ bài gốc qua creative.effective_object_story_id (= "trangID_bàiID" như Bài ID của POSTS); số liệu cấp quảng cáo,
 *  cộng dồn từ mốc SP_FROM (mặc định 90 ngày) mọi tài khoản. Tiếp cận cộng các quảng cáo của cùng 1 bài là số gần đúng (1 người có thể thấy 2 quảng cáo).
 *  Chỉ cập nhật bài đã có trong POSTS; bài không còn quảng cáo ⇒ để trống cột QC. */
function spTaskPostAds_(task) {
  const cfg = spCfg_(), tok = spUserToken_(), agg = {}, errs = [];
  const range = JSON.stringify({ since: spFrom_(), until: spToday_() });     // v0.3: cộng dồn từ mốc lấy bù (SP_FROM), không chỉ 90 ngày
  cfg.ads.forEach(function (acct) {
    const act = 'act_' + acct;
    const ads = spGraphAll_(act + '/ads', { fields: 'id,campaign{name},creative{effective_object_story_id,object_story_id}', limit: 200 }, tok, 3000);
    if (ads.error && !ads.data.length) { errs.push('Quảng cáo ' + acct + ': ' + ads.error.message); return; }
    const story = {}, camp = {};
    ads.data.forEach(function (a) {
      const c = a.creative || {};
      const sid = spS_(c.effective_object_story_id || c.object_story_id);
      if (sid) story[a.id] = sid;
      if (a.campaign && a.campaign.name) camp[a.id] = a.campaign.name;
    });
    const ins = spGraphAll_(act + '/insights', { level: 'ad', time_range: range, fields: 'ad_id,ad_name,campaign_name,spend,reach,impressions,clicks,actions', limit: 500 }, tok, 5000);
    if (ins.error && !ins.data.length) { errs.push('Quảng cáo theo bài ' + acct + ': ' + ins.error.message); return; }
    ins.data.forEach(function (x) {
      const sid = story[x.ad_id];
      if (!sid) return;
      const g = agg[sid] || (agg[sid] = { sp: 0, re: 0, im: 0, cl: 0, n: 0, camps: {} });
      g.sp += Number(x.spend) || 0; g.re += Number(x.reach) || 0; g.im += Number(x.impressions) || 0; g.cl += Number(x.clicks) || 0;
      const r = spAdResult_(x.actions, null); g.n += Number(r.n) || 0;
      const cn = spS_(x.campaign_name || camp[x.ad_id]); if (cn) g.camps[cn] = 1;
    });
  });
  if (errs.length && !Object.keys(agg).length) return { error: errs.join(' | ') };
  const rows = [], now = spNow_();
  spRead_('POSTS').forEach(function (r) {
    const id = spS_(r[0]), g = agg[id];
    const hadAd = spS_(r[19]) !== '';
    if (!g && !hadAd) return;
    if (!g) { rows.push([id].concat(spU_(13), ['Không'], spU_(4), ['', '', '', '', '', '', now])); return; }
    rows.push([id].concat(spU_(13), ['Có'], spU_(4), [Math.round(g.sp), g.re, g.im, g.cl, g.n || '', Object.keys(g.camps).join(' · '), now]));

  });
  const w = spUpsert_('POSTS', rows, { keep: true, only: true });
  return { rows: { 'POSTS (QC)': w.upd }, error: errs.join(' | ') };
}


/** Ảnh / video của bài ⇒ JSON gọn lưu cột "Ảnh": {p: ảnh đại diện, t: photo|video|album|link|text, v: id video, im: [ảnh album ≤ 8]}.
 *  Link ảnh scontent của Meta có hạn vài ngày ⇒ được ghi lại mỗi lượt lấy bài (giờ: 14 ngày, sáng: 90 ngày). */
function spMedia_(x) {
  const att = x.attachments && x.attachments.data && x.attachments.data[0];
  const o = { p: x.full_picture || '', t: 'text', v: '', im: [] };
  if (att) {
    const mt = spS_(att.media_type || att.type).toLowerCase();
    o.t = /video|reel/.test(mt) ? 'video' : /album/.test(mt) ? 'album' : /photo/.test(mt) ? 'photo' : /link|share/.test(mt) ? 'link' : (mt || 'text');
    if (o.t === 'video' && att.target && att.target.id) o.v = String(att.target.id);
    const subs = att.subattachments && att.subattachments.data || [];
    subs.forEach(function (s2) {
      const src = s2.media && s2.media.image && s2.media.image.src;
      if (src && o.im.length < 8) o.im.push(src);
      if (!o.v && /video/i.test(spS_(s2.media_type)) && s2.target && s2.target.id) { o.v = String(s2.target.id); }
    });
    if (subs.length > 1) o.t = o.t === 'video' ? 'video' : 'album';
  } else if (o.p) o.t = 'photo';
  return JSON.stringify(o);
}


// =====================================================================================
// v0.3 · LẤY BÙ DỮ LIỆU CŨ + ẢNH BÀI CŨ
// =====================================================================================
/** Mốc dữ liệu sớm nhất đã lấy bù (yyyy-MM-dd); chưa lấy bù ⇒ 90 ngày trước. */
function spFrom_() {
  const f = spS_(spProps_().getProperty('SP_FROM'));
  const d90 = spDayAdd_(spToday_(), -SPM.POST_DAYS);
  return f && f < d90 ? f : d90;
}

/** Việc lấy bù từ mốc `from` tới 90 ngày trước (phần 90 ngày gần nhất lượt sáng đã lấy): chia khúc 90 ngày
 *  (chỉ số trang · quảng cáo · quảng cáo theo tuổi / tỉnh), bài đăng 1 việc (tự chạy tiếp khi hết giờ), cuối cùng quảng cáo theo bài. */
function spBackfillTasks_(from) {
  const cfg = spCfg_(), pages = Object.keys(cfg.pages), tasks = [];
  const end = spDayAdd_(spToday_(), -SPM.POST_DAYS + 1);
  for (let s = from; s < end; s = spDayAdd_(s, 90)) {
    const u = spDayAdd_(s, 90) < end ? spDayAdd_(s, 90) : end;
    pages.forEach(function (id) { tasks.push({ t: 'page', id: id, since: s, until: u }); });
    cfg.ads.forEach(function (a) {
      tasks.push({ t: 'ads', id: a, since: s, until: u });
      tasks.push({ t: 'adsBreak', id: a, since: s, until: u, b: 'age,gender' });
      tasks.push({ t: 'adsBreak', id: a, since: s, until: u, b: 'region' });
    });
  }
  pages.forEach(function (id) { tasks.push({ t: 'posts', id: id, since: from, until: end }); });
  if (cfg.ads.length) tasks.push({ t: 'postAds' });
  return tasks;
}

/** Ảnh / video mới cho bài cũ (link ảnh của Meta hết hạn sau vài ngày). ids ≤ 50, cùng hoặc khác trang ⇒ {id: media}. Đệm 6 giờ / bài. */
function spMediaFresh_(ids) {
  const c = CacheService.getScriptCache(), out = {}, need = {};
  ids.forEach(function (id) {
    const hit = c.get('spmd_' + id);
    if (hit) { out[id] = spJson_(hit, null); return; }
    const pg = id.split('_')[0];
    if (spCfg_().pages[pg]) (need[pg] = need[pg] || []).push(id);
  });
  Object.keys(need).forEach(function (pg) {
    const tok = spPageToken_(pg);
    if (!tok) return;
    const r = spGraph_('', { ids: need[pg].join(','), fields: 'full_picture,attachments{media_type,type,url,target{id},media{image{src}},subattachments.limit(8){media_type,type,target{id},media{image{src}}}}' }, tok);
    if (!r || r.error) return;
    need[pg].forEach(function (id) {
      if (!r[id]) return;
      const md = spJson_(spMedia_(r[id]), null);
      if (!md) return;
      out[id] = md;
      try { c.put('spmd_' + id, JSON.stringify(md), 21600); } catch (e) {}
    });
  });
  return out;
}
