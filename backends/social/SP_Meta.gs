/* MMH Social Pulse — lấy số liệu Meta (CHỈ ĐỌC, khoá System User; khoá gửi bằng header, không bao giờ nằm trên URL).
   Tên chỉ số Page Insights / bài đăng đổi được bằng Script Property SP_PAGE_METRICS / SP_POST_METRICS (JSON {tên cột: chỉ số}),
   vì Meta đổi tên nhiều chỉ số năm 2025 — chốt khi có khoá thật. Mỗi dòng ghi phiên bản API. */
var SP_PAGE_METRICS = {
  'Người theo dõi': 'page_follows', 'Theo dõi mới': 'page_daily_follows_unique', 'Bỏ theo dõi': 'page_daily_unfollows_unique',
  'Lượt xem': 'page_media_view', 'Người xem': 'page_total_media_view_unique', 'Tương tác': 'page_post_engagements'
};
var SP_POST_METRICS = { 'Lượt xem': 'post_media_view', 'Người xem': 'post_total_media_view_unique', 'Nhấp': 'post_clicks', 'Xem video': 'post_video_views' };
var SP_POST_FIELDS = 'id,created_time,message,permalink_url,status_type,full_picture,attachments{media_type,type},shares,'
  + 'reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)';
var SP_AD_FIELDS = 'campaign_id,campaign_name,objective,spend,reach,impressions,frequency,clicks,actions,account_currency,date_start,date_stop';
/* "kết quả" theo mục tiêu chiến dịch — lấy loại hành động đầu tiên có trong actions; nhãn theo loại hành động */
var SP_RESULT = [
  [/LEAD/i, ['lead', 'onsite_conversion.lead_grouped', 'leadgen_grouped', 'offsite_conversion.fb_pixel_lead']],
  [/MESSAG/i, ['onsite_conversion.messaging_conversation_started_7d']],
  [/ENGAGEMENT/i, ['onsite_conversion.messaging_conversation_started_7d', 'post_engagement', 'page_engagement']],
  [/TRAFFIC|LINK_CLICK/i, ['link_click', 'landing_page_view']],
  [/VIDEO/i, ['video_view']],
  [/AWARENESS|REACH|BRAND/i, []],
  [/./, ['lead', 'onsite_conversion.messaging_conversation_started_7d', 'post_engagement', 'link_click']]
];
var SP_RESULT_NAME = { 'lead': 'Đăng ký', 'onsite_conversion.lead_grouped': 'Đăng ký', 'leadgen_grouped': 'Đăng ký', 'offsite_conversion.fb_pixel_lead': 'Đăng ký',
  'onsite_conversion.messaging_conversation_started_7d': 'Tin nhắn', 'post_engagement': 'Tương tác', 'page_engagement': 'Tương tác',
  'link_click': 'Nhấp link', 'landing_page_view': 'Xem trang đích', 'video_view': 'Xem video' };
var SP_PTOK = {};   // khoá trang trong lượt chạy (chỉ ở bộ nhớ, không lưu)

function spCfg_() {
  var pm = {}, qm = {}, k;
  for (k in SP_PAGE_METRICS) pm[k] = SP_PAGE_METRICS[k];
  for (k in SP_POST_METRICS) qm[k] = SP_POST_METRICS[k];
  var pm2 = spJson_('SP_PAGE_METRICS', {}), qm2 = spJson_('SP_POST_METRICS', {});
  for (k in pm2) if (pm2[k]) pm[k] = pm2[k]; else delete pm[k];
  for (k in qm2) if (qm2[k]) qm[k] = qm2[k]; else delete qm[k];
  return { pages: spJson_('SP_PAGES', []), acts: spJson_('SP_ACTS', []), pm: pm, qm: qm };
}
function spApiV_() { return spProp_('SP_META_V', SP.API_V); }
function spMetaTok_() { var t = spProp_('SP_META_TOKEN', ''); if (!t) throw new Error('Chưa có khoá Meta — Admin dán khoá ở app ▸ Cài đặt.'); return t; }
function spPage_(pid) { var p = spCfg_().pages.filter(function (x) { return String(x.id) === String(pid); })[0]; return p || { id: pid, name: pid }; }

function spQs_(q) {
  return Object.keys(q || {}).filter(function (k) { return q[k] !== undefined && q[k] !== null && q[k] !== ''; })
    .map(function (k) { var v = q[k]; return encodeURIComponent(k) + '=' + encodeURIComponent(typeof v === 'object' ? JSON.stringify(v) : v); }).join('&');
}
function spUrl_(path, q) { var s = spQs_(q); return SP.GRAPH + '/' + spApiV_() + '/' + path + (s ? '?' + s : ''); }
function spReq_(url, tok) {
  url = String(url).replace(/([?&])access_token=[^&]*&?/g, '$1').replace(/[?&]$/, '');
  return { url: url, method: 'get', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + tok } };
}
function spParse_(resp) {
  var code = resp.getResponseCode(), txt = resp.getContentText(), j = null;
  try { j = JSON.parse(txt); } catch (e) { j = null; }
  if (code >= 200 && code < 300 && j && !j.error) return j;
  var er = (j && j.error) || {};
  var e2 = new Error('Meta ' + code + (er.code ? ' #' + er.code : '') + ': ' + spScrub_(er.message || txt || '').slice(0, 300));
  e2.metaCode = er.code || code;
  throw e2;
}
/** Gọi Graph API (path hoặc URL đầy đủ của paging.next). Lỗi / hết giờ ⇒ ném lỗi đã bỏ khoá. */
function spGraph_(path, q, tok) {
  var url = /^https:/.test(path) ? path : spUrl_(path, q);
  var resp;
  try { resp = UrlFetchApp.fetch(url, spReq_(url, tok || spMetaTok_())); }
  catch (e) { throw new Error('Không gọi được Meta: ' + spScrub_(e && e.message || e)); }
  return spParse_(resp);
}
function spGraphAll_(reqs, tok) {
  var rs;
  try { rs = UrlFetchApp.fetchAll(reqs.map(function (u) { return spReq_(u, tok); })); }
  catch (e) { throw new Error('Không gọi được Meta: ' + spScrub_(e && e.message || e)); }
  return rs.map(function (r) { try { return spParse_(r); } catch (e) { return { _err: e.message }; } });
}
/** Khoá trang (Page token) lấy từ khoá System User — chỉ giữ trong bộ nhớ lượt chạy. */
function spPageTok_(pid) {
  if (SP_PTOK[pid]) return SP_PTOK[pid];
  var j = spGraph_(String(pid), { fields: 'access_token' });
  if (!j.access_token) throw new Error('Khoá System User chưa được gán trang ' + spPage_(pid).name);
  SP_PTOK[pid] = j.access_token;
  return j.access_token;
}
function spSumVal_(v) { if (v && typeof v === 'object') { var s = 0; for (var k in v) s += spN_(v[k]); return s; } return spN_(v); }
function spPauseIf_(ms) { if (spLeft_() < (ms || 15000)) { var e = new Error('tạm dừng'); e.spPause = true; throw e; } }

/* ───────── F1 · chỉ số trang theo ngày (lấy bù SP.BACKFILL ngày) ───────── */
function spTaskPd_(pid) {
  var cfg = spCfg_(), page = spPage_(pid), tok = spPageTok_(pid);
  var until = spDay_(), since = spAddDays_(until, -SP.BACKFILL), rows = {}, bad = [];
  Object.keys(cfg.pm).forEach(function (col) {
    var m = cfg.pm[col];
    spPauseIf_(12000);
    try {
      var j = spGraph_(pid + '/insights', { metric: m, period: 'day', since: since, until: spAddDays_(until, 1) }, tok);
      (j.data || []).forEach(function (d) {
        (d.values || []).forEach(function (v) {
          var day = spAddDays_(String(v.end_time || '').slice(0, 10), -1);
          if (day < since || day > until) return;
          (rows[day] = rows[day] || {})[col] = spSumVal_(v.value);
        });
      });
    } catch (e) { if (e.spPause) throw e; bad.push(m + ' — ' + e.message); }
  });
  if (!rows[until] || rows[until]['Người theo dõi'] === undefined) {
    try { var f = spGraph_(String(pid), { fields: 'followers_count' }, tok); if (f.followers_count !== undefined) (rows[until] = rows[until] || {})['Người theo dõi'] = spN_(f.followers_count); } catch (e) {}
  }
  var objs = Object.keys(rows).map(function (day) {
    var o = { 'Khoá': day + '|' + pid, 'Ngày': day, 'Trang ID': String(pid), 'Trang': page.name, 'Phiên bản API': spApiV_(), 'Cập nhật lúc': spStamp_() };
    for (var c in rows[day]) o[c] = rows[day][c];
    return o;
  });
  spUpsert_('PAGE_DAILY', objs);
  if (bad.length) spLog_('chỉ số trang · ' + page.name, 'thiếu chỉ số', bad.join(' · '), 0);
  if (!objs.length && bad.length) throw new Error('Không lấy được chỉ số nào của ' + page.name + ' — giữ số cũ, lượt sau thử lại.');
  return { days: objs.length, bad: bad.length };
}

/* ───────── F2 · bài đăng (90 ngày, tối đa 300 bài / trang) ───────── */
function spPostType_(p) {
  var a = (p.attachments && p.attachments.data && p.attachments.data[0]) || {}, mt = spS_(a.media_type).toLowerCase(), ty = spS_(a.type).toLowerCase();
  if (/\/reel\//.test(spS_(p.permalink_url)) || /reel/.test(ty)) return 'Reel';
  if (mt === 'video' || /video/.test(ty)) return 'Video';
  if (mt === 'album' || /album/.test(ty)) return 'Album';
  if (mt === 'photo' || /photo/.test(ty)) return 'Ảnh';
  if (mt === 'event' || /event/.test(ty)) return 'Sự kiện';
  if (mt === 'link' || /share|link/.test(ty)) return 'Link';
  return 'Chữ';
}
function spKeys_(tab) { var o = {}; spObjs_(tab).forEach(function (r) { o[spS_(r['Khoá'])] = r; }); return o; }
function spTaskPosts_(pid) {
  var page = spPage_(pid), tok = spPageTok_(pid), have = spKeys_('POSTS'), adSet = {};
  spJson_('SP_AD_POSTS', []).forEach(function (id) { adSet[id] = 1; });
  var since = Math.floor((spNow_() - SP.POST_DAYS * 864e5) / 1000), out = [];
  var j = spGraph_(pid + '/posts', { fields: SP_POST_FIELDS, since: since, limit: 50 }, tok), guard = 0;
  while (j) {
    (j.data || []).forEach(function (p) {
      var k = spS_(p.id), o = {
        'Khoá': k, 'Trang ID': String(pid), 'Trang': page.name, 'Ngày đăng': spStamp_(Date.parse(p.created_time) || spNow_()),
        'Loại': spPostType_(p), 'Chữ': spS_(p.message).slice(0, 2000), 'Link': spS_(p.permalink_url), 'Ảnh': spS_(p.full_picture).slice(0, 900),
        'Cảm xúc': spN_(p.reactions && p.reactions.summary && p.reactions.summary.total_count),
        'Bình luận': spN_(p.comments && p.comments.summary && p.comments.summary.total_count),
        'Chia sẻ': spN_(p.shares && p.shares.count), 'Có quảng cáo': adSet[k] ? 'Có' : 'Không',
        'Phiên bản API': spApiV_(), 'Cập nhật lúc': spStamp_()
      };
      if (!have[k]) o['Lần đầu thấy'] = spStamp_();
      out.push(o);
    });
    var next = j.paging && j.paging.next;
    if (!next || out.length >= SP.MAX_POSTS || ++guard > 10) break;
    spPauseIf_(20000);
    j = spGraph_(next, null, tok);
  }
  var r = spUpsert_('POSTS', out);
  return { posts: out.length, add: r.add };
}

/* ───────── F2 · chỉ số từng bài (≤ 30 ngày) — tên chỉ số sai ⇒ thử từng chỉ số, bỏ chỉ số lỗi, ghi LOG ───────── */
function spTaskPins_(pid) {
  var cfg = spCfg_(), tok = spPageTok_(pid), cols = Object.keys(cfg.qm);
  if (!cols.length) return { posts: 0 };
  var from = spStamp_(spNow_() - SP.INS_DAYS * 864e5);
  var posts = spObjs_('POSTS').filter(function (r) { return spS_(r['Trang ID']) === String(pid) && spS_(r['Ngày đăng']) >= from; });
  var bad = {}, out = [];
  for (var i = 0; i < posts.length; i += 20) {
    spPauseIf_(20000);
    var chunk = posts.slice(i, i + 20), ok = cols.filter(function (c) { return !bad[cfg.qm[c]]; });
    var metrics = ok.map(function (c) { return cfg.qm[c]; }).join(',');
    var res = spGraphAll_(chunk.map(function (r) { return spUrl_(spS_(r['Khoá']) + '/insights', { metric: metrics }); }), tok);
    chunk.forEach(function (r, x) {
      var j = res[x], o = { 'Khoá': spS_(r['Khoá']), 'Cập nhật lúc': spStamp_() };
      if (j._err) {   // thử từng chỉ số
        var one = spGraphAll_(ok.map(function (c) { return spUrl_(o['Khoá'] + '/insights', { metric: cfg.qm[c] }); }), tok);
        one.forEach(function (j1, y) { if (j1._err) bad[cfg.qm[ok[y]]] = j1._err; else spInsPut_(o, j1, cfg.qm); });
      } else spInsPut_(o, j, cfg.qm);
      out.push(o);
    });
  }
  spUpsert_('POSTS', out);
  var b = Object.keys(bad);
  if (b.length) spLog_('chỉ số bài · ' + spPage_(pid).name, 'thiếu chỉ số', b.map(function (m) { return m + ' — ' + bad[m]; }).join(' · '), 0);
  return { posts: out.length, bad: b.length };
}
function spInsPut_(o, j, qm) {
  var byName = {};
  (j.data || []).forEach(function (d) { byName[d.name] = spSumVal_(d.values && d.values[0] && d.values[0].value); });
  for (var c in qm) if (byName[qm[c]] !== undefined) o[c] = byName[qm[c]];
}

/* ───────── F3 · bình luận: chỉ ĐẾM (không lưu tên / ảnh / chữ người bình luận) ───────── */
function spCmPlan_() {
  var from = spStamp_(spNow_() - SP.CM_DAYS * 864e5);
  return spObjs_('POSTS').filter(function (r) { return spS_(r['Ngày đăng']) >= from && spN_(r['Bình luận']) > 0; })
    .map(function (r) { return ['cm', spS_(r['Trang ID']), spS_(r['Khoá'])]; });
}
function spCmStats_(list, pid, now) {
  var tot = 0, un = 0, un24 = 0, sum = 0, nr = 0;
  list.forEach(function (c) {
    if (c.from && String(c.from.id) === String(pid)) return;     // bình luận của chính trang
    tot++;
    var t0 = Date.parse(c.created_time) || now, first = 0;
    ((c.comments && c.comments.data) || []).forEach(function (r) {
      if (r.from && String(r.from.id) === String(pid)) { var t = Date.parse(r.created_time) || 0; if (t && (!first || t < first)) first = t; }
    });
    if (first) { sum += Math.max(0, first - t0); nr++; } else { un++; if (now - t0 > 864e5) un24++; }
  });
  return { tot: tot, un: un, un24: un24, avg: nr ? Math.round(sum / nr / 60000) : '' };
}
function spTaskCm_(pid, postId) {
  var tok = spPageTok_(pid), list = [], guard = 0;
  var j = spGraph_(postId + '/comments', { filter: 'toplevel', limit: 100, fields: 'created_time,from{id},comments.limit(50){created_time,from{id}}' }, tok);
  while (j) {
    (j.data || []).forEach(function (c) { list.push({ created_time: c.created_time, from: c.from ? { id: c.from.id } : null, comments: c.comments }); });
    var next = j.paging && j.paging.next;
    if (!next || ++guard >= 5) break;
    spPauseIf_(12000);
    j = spGraph_(next, null, tok);
  }
  var s = spCmStats_(list, pid, spNow_());
  var post = spKeys_('POSTS')[postId] || {};
  spUpsert_('COMMENTS_STATS', [{ 'Khoá': postId, 'Trang ID': String(pid), 'Ngày đăng': spS_(post['Ngày đăng']), 'Tổng bình luận': s.tot, 'Chưa trả lời': s.un,
    'Chưa trả lời > 24 giờ': s.un24, 'Thời gian trả lời TB (phút)': s.avg, 'Cập nhật lúc': spStamp_() }]);
  return s;
}

/* ───────── F4 · quảng cáo ───────── */
function spResult_(objective, actions) {
  var by = {};
  (actions || []).forEach(function (a) { by[a.action_type] = spN_(a.value); });
  for (var i = 0; i < SP_RESULT.length; i++) {
    if (!SP_RESULT[i][0].test(spS_(objective))) continue;
    var types = SP_RESULT[i][1];
    for (var t = 0; t < types.length; t++) if (by[types[t]] !== undefined) return { n: by[types[t]], type: SP_RESULT_NAME[types[t]] || types[t] };
    return { n: '', type: types.length ? '' : 'Tiếp cận' };
  }
  return { n: '', type: '' };
}
function spFreqWarn_(f) { return spN_(f) > SP.FREQ_WARN ? 'Tần suất cao (' + (Math.round(spN_(f) * 10) / 10) + ' lần / người) — nên đổi nội dung hoặc mở rộng đối tượng' : ''; }
function spAdRow_(act, d, ky, day) {
  var r = spResult_(d.objective, d.actions);
  return {
    'Kỳ': ky, 'Ngày': day, 'Tài khoản': spS_(act), 'Chiến dịch ID': spS_(d.campaign_id), 'Chiến dịch': spS_(d.campaign_name), 'Mục tiêu': spS_(d.objective),
    'Chi phí': spN_(d.spend), 'Tiền tệ': spS_(d.account_currency), 'Tiếp cận': spN_(d.reach), 'Hiển thị': spN_(d.impressions),
    'Tần suất': Math.round(spN_(d.frequency) * 100) / 100, 'Nhấp': spN_(d.clicks), 'Kết quả': r.n, 'Loại kết quả': r.type,
    'Cảnh báo': spFreqWarn_(d.frequency), 'Phiên bản API': spApiV_(), 'Cập nhật lúc': spStamp_()
  };
}
function spAdPages_(path, q) {
  var out = [], j = spGraph_(path, q), guard = 0;
  while (j) { out = out.concat(j.data || []); var nx = j.paging && j.paging.next; if (!nx || ++guard > 20) break; spPauseIf_(12000); j = spGraph_(nx); }
  return out;
}
function spTaskAdsDay_(act) {
  var until = spDay_(), since = spAddDays_(until, -SP.BACKFILL);
  var rows = spAdPages_(act + '/insights', { level: 'campaign', time_increment: 1, time_range: { since: since, until: until }, fields: SP_AD_FIELDS, limit: 500 });
  spUpsert_('ADS', rows.map(function (d) { var o = spAdRow_(act, d, 'Ngày', spS_(d.date_start)); o['Khoá'] = 'd|' + o['Ngày'] + '|' + o['Chiến dịch ID']; return o; }));
  return { rows: rows.length };
}
function spTaskAds7_(act) {
  var rows = spAdPages_(act + '/insights', { level: 'campaign', date_preset: 'last_7d', fields: SP_AD_FIELDS, limit: 500 });
  spUpsert_('ADS', rows.map(function (d) { var o = spAdRow_(act, d, '7 ngày', spDay_()); o['Khoá'] = '7d|' + o['Chiến dịch ID']; return o; }));
  return { rows: rows.length, warn: rows.filter(function (d) { return spN_(d.frequency) > SP.FREQ_WARN; }).length };
}
function spTaskAdsBd_(act, dim) {
  var rows = spAdPages_(act + '/insights', { level: 'campaign', date_preset: 'last_28d', breakdowns: dim, fields: SP_AD_FIELDS, limit: 500 });
  var pre = '28d|' + act + '|' + dim + '|';
  var objs = rows.map(function (d) {
    var r = spResult_(d.objective, d.actions), val = spS_(d[dim]);
    return { 'Khoá': pre + spS_(d.campaign_id) + '|' + val, 'Kỳ': '28 ngày đến ' + spDay_(), 'Tài khoản': spS_(act), 'Chiến dịch ID': spS_(d.campaign_id),
      'Chiến dịch': spS_(d.campaign_name), 'Chiều': dim, 'Giá trị': val, 'Chi phí': spN_(d.spend), 'Tiếp cận': spN_(d.reach),
      'Hiển thị': spN_(d.impressions), 'Nhấp': spN_(d.clicks), 'Kết quả': r.n, 'Cập nhật lúc': spStamp_() };
  });
  spDropKeys_('ADS_BREAKDOWN', function (k) { return k.indexOf(pre) === 0; });    // chỉ xoá bộ cũ SAU khi lấy bộ mới thành công
  spUpsert_('ADS_BREAKDOWN', objs);
  return { rows: objs.length };
}
/** Bài MANI nào đang / từng được chạy quảng cáo (effective_object_story_id của mẫu quảng cáo). */
function spTaskAdPosts_(act) {
  var ads = spAdPages_(act + '/ads', { fields: 'creative{effective_object_story_id}', effective_status: ['ACTIVE', 'PAUSED'], limit: 200 });
  var set = {}; spJson_('SP_AD_POSTS', []).forEach(function (id) { set[id] = 1; });
  ads.forEach(function (a) { var id = a.creative && a.creative.effective_object_story_id; if (id) set[id] = 1; });
  var ids = Object.keys(set).slice(-300);
  spProps_().setProperty('SP_AD_POSTS', JSON.stringify(ids));
  return { posts: ids.length };
}
