/**
 * MMH SOCIAL PULSE — dò nguồn bài đăng (chẩn đoán, chỉ đọc) · 06/12/2026
 * Người dùng báo: trang MANI Ophthalmic chỉ có 1 bài trong 90 ngày trên app, trong khi trang đăng khá nhiều.
 * spDiag op=postsrc [&days=90] [&pg=<id trang>]: mỗi trang ⇒ số bài đã lưu (tab POSTS) + số bài Meta trả ở từng đường
 * (posts · published_posts · feed · video_reels · videos), loại bài, lỗi, số bài Meta có mà app chưa lưu.
 * Chỉ trả số đếm + ngày + loại bài (không nội dung bài).
 */
const SP_POST_FULL_FIELDS = 'id,created_time,message,permalink_url,status_type,full_picture,attachments{media_type,type,url,target{id},media{image{src}},subattachments.limit(8){media_type,type,target{id},media{image{src}}}},shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)';

function spPostSrcProbe_(p) {
  const cfg = spCfg_(), days = Math.min(400, Number(p.days) || 90), out = { days: days, sync: spJson_(spProps_().getProperty('SP_SYNC_OK'), {}) };
  const since = Math.floor((Date.now() - days * 864e5) / 1000), from = spDayAdd_(spToday_(), -days);
  const stored = {};
  spRead_('POSTS').forEach(function (r) {
    const id = spS_(r[1]), d = spDay_(r[3]);
    const o = stored[id] || (stored[id] = { all: 0, inRange: 0, min: '', max: '', ids: {} });
    o.all++; if (!o.min || d < o.min) o.min = d; if (!o.max || d > o.max) o.max = d;
    if (d >= from) { o.inRange++; o.ids[spS_(r[0])] = 1; }
  });
  Object.keys(cfg.pages).forEach(function (id) {
    if (p.pg && p.pg !== id) return;
    const o = out[id] = { name: cfg.pages[id], stored: stored[id] ? { all: stored[id].all, inRange: stored[id].inRange, min: stored[id].min, max: stored[id].max } : null, api: {} };
    let tok;
    try { tok = spPageToken_(id); } catch (e) { o.tokenError = spMsg_(e); return; }
    const have = stored[id] ? stored[id].ids : {};
    const sum = function (L, getDay, getType, getPost) {
      const types = {}, days = {}; let miss = 0, min = '', max = '';
      L.forEach(function (x) {
        const d = getDay(x); if (!d || d < from) return;
        const t = getType(x) || '?'; types[t] = (types[t] || 0) + 1; days[d] = 1;
        if (!min || d < min) min = d; if (!max || d > max) max = d;
        const pid = getPost(x); if (pid && !have[pid]) miss++;
      });
      return { types: types, nDays: Object.keys(days).length, min: min, max: max, notStored: miss };
    };
    const dayOf = function (t) { return t ? Utilities.formatDate(new Date(t), SP.TZ, 'yyyy-MM-dd') : ''; };
    ['posts', 'published_posts', 'feed'].forEach(function (ep) {
      const r = spGraphAll_(id + '/' + ep, { fields: 'id,created_time,status_type,from{id}', since: since, limit: 100 }, tok, 1500);
      const L = (r.data || []).filter(function (x) { return ep !== 'feed' || !x.from || x.from.id === id; });
      o.api[ep] = Object.assign({ n: L.length, error: r.error ? r.error.message : '' },
        sum(L, function (x) { return dayOf(x.created_time); }, function (x) { return x.status_type; }, function (x) { return x.id; }));
    });
    // đúng câu hỏi app đang dùng (trường nặng, limit 50) — xem có lỗi "giảm lượng dữ liệu" không
    const full = spGraphAll_(id + '/posts', { fields: SP_POST_FULL_FIELDS, since: since, limit: 50 }, tok, 1500);
    o.api.postsFull = { n: (full.data || []).length, error: full.error ? full.error.message : '' };
    const full25 = spGraphAll_(id + '/posts', { fields: SP_POST_FULL_FIELDS, since: since, limit: 25 }, tok, 1500);
    o.api.postsFull25 = { n: (full25.data || []).length, error: full25.error ? full25.error.message : '' };
    // reels + video: có thể KHÔNG nằm trong /posts
    const rl = spGraphAll_(id + '/video_reels', { fields: 'id,created_time,updated_time,post_id,permalink_url', limit: 50 }, tok, 600);
    o.api.video_reels = Object.assign({ n: (rl.data || []).length, error: rl.error ? rl.error.message : '' },
      sum(rl.data || [], function (x) { return dayOf(x.created_time || x.updated_time); }, function () { return 'reel'; }, function (x) { return x.post_id ? (String(x.post_id).indexOf('_') > 0 ? x.post_id : id + '_' + x.post_id) : ''; }));
    o.api.video_reels.sample = (rl.data || []).slice(0, 3).map(function (x) { return { id: x.id, post_id: x.post_id || '', at: x.created_time || '', link: x.permalink_url || '' }; });
    const vd = spGraphAll_(id + '/videos', { fields: 'id,created_time,post_id,permalink_url', limit: 50 }, tok, 600);
    o.api.videos = Object.assign({ n: (vd.data || []).length, error: vd.error ? vd.error.message : '' },
      sum(vd.data || [], function (x) { return dayOf(x.created_time); }, function () { return 'video'; }, function (x) { return x.post_id ? (String(x.post_id).indexOf('_') > 0 ? x.post_id : id + '_' + x.post_id) : ''; }));
    o.api.videos.sample = (vd.data || []).slice(0, 3).map(function (x) { return { id: x.id, post_id: x.post_id || '', at: x.created_time || '' }; });
  });
  out.log = spRead_('LOG').slice(-60).filter(function (r) { return /Bài đăng|posts/.test(spS_(r[3])); }).slice(-8).map(function (r) { return [spS_(r[0]), spS_(r[1]), spS_(r[3]).slice(0, 400)]; });
  return out;
}
