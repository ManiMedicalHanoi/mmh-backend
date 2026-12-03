/* MMH Social Pulse — lịch chạy + chạy tiếp đúng chỗ.
   05:30 hằng ngày (spDaily): chỉ số trang + quảng cáo (lấy bù 3 ngày) · mỗi giờ 07–22 (spHourly): bài đăng, chỉ số bài, bình luận.
   Mỗi lượt dừng ở 4,5 phút (SP.BUDGET_MS); việc còn lại lưu ở Script Property SP_CUR ⇒ lượt sau (hẹn 1 phút, hoặc giờ kế) làm tiếp từ việc chưa xong.
   Mỗi việc làm lại được nhiều lần không sinh dòng trùng (ghi theo Khoá). */
var SP_T0 = 0;
function spLeft_() { return SP.BUDGET_MS - (spNow_() - (SP_T0 || spNow_())); }

function spPlan_(job) {
  var cfg = spCfg_(), t = [];
  if (job === 'daily') {
    cfg.pages.forEach(function (p) { t.push(['pd', String(p.id)]); });
    cfg.acts.forEach(function (a) {
      t.push(['adpost', a]); t.push(['adsd', a]); t.push(['ads7', a]);
      ['age', 'gender', 'region'].forEach(function (d) { t.push(['adsb', a, d]); });
    });
  } else if (job === 'hourly') {
    cfg.pages.forEach(function (p) { t.push(['posts', String(p.id)]); t.push(['pins', String(p.id)]); });
    t.push(['cmplan']);
  }
  return t;
}
function spExec_(t) {
  switch (t[0]) {
    case 'pd': return spTaskPd_(t[1]);
    case 'posts': return spTaskPosts_(t[1]);
    case 'pins': return spTaskPins_(t[1]);
    case 'cmplan': return { more: spCmPlan_() };
    case 'cm': return spTaskCm_(t[1], t[2]);
    case 'adpost': return spTaskAdPosts_(t[1]);
    case 'adsd': return spTaskAdsDay_(t[1]);
    case 'ads7': return spTaskAds7_(t[1]);
    case 'adsb': return spTaskAdsBd_(t[1], t[2]);
  }
  throw new Error('Việc lạ: ' + t[0]);
}
function spSaveCur_(st) { st.at = spNow_(); spProps_().setProperty('SP_CUR', JSON.stringify(st)); }

/** Chạy 1 lượt: làm tiếp lượt còn dở (nếu có) rồi tới `job`. ⇒ { done:[…], paused?, i, total } */
function spRun_(job) {
  /* KHÔNG giữ ScriptLock suốt lượt (4,5 phút) — lệnh lưu bài của app sẽ báo bận. Chống chạy chồng bằng cờ CacheService. */
  var c = CacheService.getScriptCache(), lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận.' };
  try { if (c.get('sp_run')) return { ok: false, code: 'BUSY', error: 'Đang có lượt chạy khác.' }; c.put('sp_run', '1', 330); }
  finally { lock.releaseLock(); }
  SP_T0 = spNow_();
  var done = [];
  try {
    if (!spProp_('SP_META_TOKEN', '')) return { ok: false, code: 'NOKEY', error: 'Chưa có khoá Meta — Admin dán khoá ở app ▸ Cài đặt.' };
    var st = spJson_('SP_CUR', null);
    if (st && spNow_() - (st.at || 0) > 12 * 3600e3) { spLog_('lượt ' + st.job, 'bỏ', 'lượt dở quá 12 giờ', 0); st = null; }
    if (!st && job) st = { job: job, tasks: spPlan_(job), i: 0, err: 0, start: spNow_() };
    while (st) {
      while (st.i < st.tasks.length) {
        if (spLeft_() < 15000) return spPause_(st, done);
        var t = st.tasks[st.i], t1 = spNow_();
        try {
          var r = spExec_(t);
          if (r && r.more && r.more.length) st.tasks = st.tasks.concat(r.more);
        } catch (e) {
          if (e && e.spPause) return spPause_(st, done);
          st.err++;
          spLog_('việc ' + t.join(' '), 'lỗi', e && e.message || e, spNow_() - t1);
        }
        st.i++;
        spSaveCur_(st);
      }
      spProps_().deleteProperty('SP_CUR');
      spProps_().setProperty('SP_LAST_' + st.job, JSON.stringify({ at: spNow_(), n: st.tasks.length, err: st.err }));
      spLog_('lượt ' + st.job, st.err ? 'xong, ' + st.err + ' việc lỗi' : 'xong', st.tasks.length + ' việc', spNow_() - (st.start || SP_T0));
      done.push(st.job);
      st = (job && done.indexOf(job) < 0) ? { job: job, tasks: spPlan_(job), i: 0, err: 0, start: spNow_() } : null;
    }
    return { ok: true, done: done };
  } finally { c.remove('sp_run'); }
}
function spPause_(st, done) {
  spSaveCur_(st);
  spResumeSoon_();
  spLog_('lượt ' + st.job, 'tạm dừng', 'xong ' + st.i + '/' + st.tasks.length + ' việc — lượt sau làm tiếp', spNow_() - SP_T0);
  return { ok: true, done: done, paused: true, job: st.job, i: st.i, total: st.tasks.length };
}

/* ───────── trigger ───────── */
function spHourly() {
  var h = Number(Utilities.formatDate(new Date(spNow_()), SP.TZ, 'H'));
  if (h >= 7 && h <= 22) spRun_('hourly'); else if (spProp_('SP_CUR', '')) spRun_(null);
}
function spDaily() { spRun_('daily'); }
function spResume() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'spResume') ScriptApp.deleteTrigger(t); });
  spRun_(null);
}
function spResumeSoon_() {
  try {
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'spResume'; });
    if (!has) ScriptApp.newTrigger('spResume').timeBased().after(60 * 1000).create();
  } catch (e) {}
}
/** Cài 2 trigger cố định (không trùng). */
function spTriggers_() {
  var have = {};
  ScriptApp.getProjectTriggers().forEach(function (t) { have[t.getHandlerFunction()] = (have[t.getHandlerFunction()] || 0) + 1; });
  if (!have.spHourly) ScriptApp.newTrigger('spHourly').timeBased().everyHours(1).create();
  if (!have.spDaily) ScriptApp.newTrigger('spDaily').timeBased().atHour(5).nearMinute(30).everyDays(1).inTimezone(SP.TZ).create();
  return Object.keys(have);
}
