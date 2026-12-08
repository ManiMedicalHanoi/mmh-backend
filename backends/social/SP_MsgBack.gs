/**
 * MMH SOCIAL PULSE — TẢI LẠI TOÀN BỘ LỊCH SỬ TIN NHẮN + RÀ SOÁT SỐ LIỆU · v1.4 · 08/12/2026
 *
 * Người dùng báo (08/12/2026): từ 09/2024 tới nay chỉ có ~300 cuộc trò chuyện — sai. Nguyên nhân: lượt đọc tin nhắn chỉ đọc 90 ngày gần nhất
 * (SPMS.FIRST_DAYS) và ≤ 300 cuộc trò chuyện / lượt (SPMS.MAX_CONV). Tab MSGS ngày 08/12 có 304 dòng, cũ nhất 10/09/2026.
 *
 * Việc `msgsBack` (mỗi trang 1 việc): đọc /conversations theo con trỏ `after` (mới ⇒ cũ) tới khi updated_time < `from`
 * (mặc định 01/09/2024 = đầu FY66), ghi MSGS từng 100 cuộc trò chuyện (gộp với tin đã lưu, cùng cách ẩn tên / SĐT như spMsgRow_),
 * hết giờ ⇒ lưu con trỏ trong hàng chờ, 1 phút sau chạy tiếp. Xong ⇒ Script Property SP_MSG_BACK_<trang> = {from, n, at}.
 * Lượt sáng tự thêm việc này cho trang chưa xong. Chạy ngay: spRun op=msgback (&from=yyyy-MM-dd, &pg=<id trang>, &redo=1 làm lại).
 * KHÔNG gọi Claude (công tắc SP_AI_ON quyết định phân tích sau).
 *
 * spDiag op=audit (&ym=yyyy-MM) — rà soát số liệu 1 tháng (chỉ đọc, không tên khách): cộng từng cột PAGE_DAILY, người xem bài (tổng / trả phí / tự nhiên),
 * 10 bài nhiều người xem nhất (người xem · lượt xem · QC tiếp cận), số cuộc trò chuyện theo tháng — để đối chiếu với Meta Business Suite.
 */

const SPB = { FROM: '2024-09-01', FLUSH: 100, LIMITS: [25, 10, 5] };

function spMsgBackDone_(id) { return spJson_(spProps_().getProperty('SP_MSG_BACK_' + id), null); }

/** Việc tải lại lịch sử cho các trang chưa xong (lượt sáng + spRun op=msgback). */
function spMsgBackTasks_(from, onlyPg, redo) {
  const cfg = spCfg_(), out = [];
  Object.keys(cfg.pages).forEach(function (id) {
    if (onlyPg && onlyPg !== id) return;
    const d = spMsgBackDone_(id);
    if (!redo && d && d.from <= from) return;
    out.push({ t: 'msgsBack', id: id, from: from });
  });
  return out;
}

/** task = { t:'msgsBack', id, from, after?, n? } */
function spTaskMsgsBack_(task, deadline) {
  const id = task.id, tok = spPageToken_(id), cfg = spCfg_(), name = cfg.pages[id] || '';
  const F = 'id,updated_time,participants{id,name},messages.limit(' + SPMS.KEEP_MSG + '){id,message,created_time,from,sticker,tags,attachments{mime_type}}';
  const old = {};
  spRead_('MSGS').forEach(function (x) { old[spS_(x[0])] = x; });
  const stopAt = task.from + 'T00:00:00+0700';
  let out = [], rows = 0, done = false, err = '', oldest = '';
  const flush = function () { if (!out.length) return; const u = spUpsert_('MSGS', out, { keep: true }); rows += u.add + u.upd; out = []; };
  for (let guard = 0; guard < 400; guard++) {
    if (Date.now() > deadline - 25000) break;
    let r = null;
    for (let li = 0; li < SPB.LIMITS.length; li++) {       // Meta có thể báo "giảm lượng dữ liệu" ⇒ hỏi ít cuộc trò chuyện / lần
      r = spGraph_(id + '/conversations', { fields: F, limit: SPB.LIMITS[li], after: task.after || '' }, tok);
      if (!r.error) break;
    }
    if (r.error) { err = 'Tin nhắn cũ ' + name + ': ' + r.error.message; break; }
    const data = r.data || [];
    for (let i = 0; i < data.length; i++) {
      const c = data[i];
      if (new Date(c.updated_time).getTime() < new Date(stopAt).getTime()) { done = true; break; }
      oldest = c.updated_time;
      const row = spMsgRow_(c, id, name, old[c.id]);
      if (row) { out.push(row); task.n = (task.n || 0) + 1; }
    }
    if (out.length >= SPB.FLUSH) flush();
    const nx = r.paging && r.paging.cursors && r.paging.cursors.after;
    if (done || !r.paging || !r.paging.next || !nx) { done = true; break; }
    task.after = nx;
  }
  flush();
  if (oldest) task.oldest = oldest.slice(0, 10);
  if (done) spProps_().setProperty('SP_MSG_BACK_' + id, JSON.stringify({ from: task.from, n: task.n || 0, oldest: task.oldest || '', at: spNow_() }));
  else if (!err) spProps_().setProperty('SP_MSG_BACK_RUN_' + id, JSON.stringify({ from: task.from, n: task.n || 0, oldest: task.oldest || '', at: spNow_() }));
  return { rows: { 'MSGS (lịch sử)': rows }, partial: !done && !err, error: err };
}

/** Trạng thái tải lịch sử (cho spDiag / app). */
function spMsgBackState_() {
  const cfg = spCfg_(), o = {};
  Object.keys(cfg.pages).forEach(function (id) {
    o[id] = { done: spMsgBackDone_(id), run: spJson_(spProps_().getProperty('SP_MSG_BACK_RUN_' + id), null) };
  });
  return o;
}

/** spDiag op=audit — rà soát số liệu 1 tháng (mặc định tháng trước). Chỉ đọc. */
function spAudit_(p) {
  const ym = /^\d{4}-\d\d$/.test(spS_(p.ym)) ? spS_(p.ym) : spDayAdd_(spToday_().slice(0, 7) + '-01', -1).slice(0, 7);
  const cfg = spCfg_(), out = { ym: ym, pages: {} };
  Object.keys(cfg.pages).forEach(function (id) { out.pages[id] = { name: cfg.pages[id], days: 0, follows: 0, views: 0, viewers_sum: 0, viewers_max: 0, engage: 0, posts: 0,
    post_viewers: 0, post_views: 0, post_ad_reach: 0, post_viewers_noad: 0, ad_posts: 0, top: [] }; });
  spRead_('PAGE_DAILY').forEach(function (r) {
    const d = spDay_(r[1]), o = out.pages[spS_(r[2])]; if (!o || d.slice(0, 7) !== ym) return;
    o.days++; o.follows += Number(r[5]) || 0; o.views += Number(r[7]) || 0; o.viewers_sum += Number(r[8]) || 0; o.viewers_max = Math.max(o.viewers_max, Number(r[8]) || 0); o.engage += Number(r[9]) || 0;
  });
  spRead_('POSTS').forEach(function (r) {
    const d = spDT_(r[3]), o = out.pages[spS_(r[1])]; if (!o || d.slice(0, 7) !== ym) return;
    const v = Number(r[7]) || 0, w = Number(r[8]) || 0, ar = Number(r[20]) || 0;
    o.posts++; o.post_viewers += v; o.post_views += w;
    if (spS_(r[19]) !== '' && Number(r[19]) > 0) { o.ad_posts++; o.post_ad_reach += ar; } else o.post_viewers_noad += v;
    o.top.push([d.slice(0, 16), v, w, Number(r[19]) || 0, ar, spS_(r[5]).replace(/\s+/g, ' ').slice(0, 60)]);
  });
  Object.keys(out.pages).forEach(function (id) { const o = out.pages[id]; o.top.sort(function (a, b) { return b[1] - a[1]; }); o.top = o.top.slice(0, 10); });
  const bym = {};
  spRead_('MSGS').forEach(function (r) { const m = spDT_(r[3]).slice(0, 7); if (m) bym[m] = (bym[m] || 0) + 1; });
  out.msgs_by_month_start = bym;
  out.msgBack = spMsgBackState_();
  out.ai = spAiState_({ admin: true });
  return out;
}
