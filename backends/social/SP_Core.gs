/**
 * MMH SOCIAL PULSE — máy chủ · lõi (cửa vào, đăng nhập, Google Sheet, nhật ký)
 * App: ManiMedicalHanoi/MMH-Social-Pulse · hồ sơ: docs/social-pulse/ (spec v0.3, plan v0.2, bộ test v0.1 đã khoá 03/12/2026).
 *
 * v0.1 · 05/12/2026 — mốc M1: lấy số liệu trang MANI + quảng cáo Meta vào Google Sheet "MMH Social Pulse" (SP_Meta.gs).
 *        Dự án Apps Script chủ mmh.product (bản sao 05/12/2026; bản đầu do Gmail cá nhân làm chủ ⇒ Google không cho mmh.product deploy).
 *        Khoá chẩn đoán = 8 ký tự cuối Script ID (T9mh4LBI).
 * v0.2 · 05/12/2026 — dữ liệu cho app (MMH-Social-Pulse): ảnh + video bài (full_picture, attachments), quảng cáo theo TỪNG BÀI
 *        (POSTS cột QC, việc postAds), nhóm bài tạm theo từ khoá (Sản phẩm / Sự kiện & đào tạo / Khác — spGroup_) trong spBoot.
 *        Claude gắn nhãn + bản tin sáng: mốc sau.
 * v0.3 · 05/12/2026 — xem theo KHOẢNG THỜI GIAN bất kỳ (người dùng yêu cầu): spRun op=backfill&from=yyyy-MM-dd lấy bù dữ liệu cũ
 *        (mặc định 01/09/2024, Meta giữ chỉ số trang ~2 năm; mốc lưu SP_FROM), spBoot {from, to} = bài trong khoảng + số liệu trang / quảng cáo
 *        mọi ngày (app tự lọc, so kỳ trước), quảng cáo theo tuổi / tỉnh cộng theo tháng; spMedia {ids} = ảnh mới cho bài cũ (link ảnh Meta hết hạn).
 * v0.4 · 06/12/2026 — gần thời gian thực (người dùng: đăng bài mới mà app chưa thấy): lịch spQuick 15 phút / lần 06–22h (bài 3 ngày + quảng cáo hôm nay,
 *        chạy thẳng, không qua hàng chờ), spFresh {tk} = người dùng bấm "Lấy bài mới ngay" (≤ 1 lần / 60 giây cả hệ thống), spGen {tk} = thế hệ dữ liệu
 *        (app hỏi mỗi phút, đổi ⇒ tải lại). spBoot trả thêm `base` (mọi bài 365 ngày, dạng gọn) để app so sánh với mức thường của chính trang,
 *        `sync` (lượt lấy số liệu cuối) + `gen`. Lịch tự cài khi app mở (spTrigTick_, ≤ 1 lần / 6 giờ).
 * v0.5 · 06/12/2026 — TIN NHẮN MESSENGER (người dùng yêu cầu; quyền pages_messaging cấp 06/12/2026): SP_Msg.gs, tab MSGS, đọc 15 phút / lần,
 *        Claude Haiku 5.5 phân tích (chủ đề, sản phẩm, nhu cầu, tóm tắt, cần gọi lại). Không lưu tên / ảnh / mã Facebook khách. Khoá trang lấy thêm
 *        theo mã trang khi /me/accounts thiếu (trang thuộc Business portfolio).
 * v0.9 · 06/12/2026 — người dùng duyệt rà soát ("Làm hết đi"): ① thế hệ dữ liệu SP_BOOT_GEN chỉ đổi khi Sheet THẬT SỰ đổi (spUpsert_ so từng ô,
 *        bỏ cột "Cập nhật lúc") ⇒ app không tải lại thừa; đổi xong dựng sẵn bản đệm spBoot 90 ngày (spBootWarm_), đệm 6 giờ; spBoot đọc POSTS / PAGE_DAILY 1 lần,
 *        cờ admin không còn nằm trong bản đệm chung. ② spMsgs không trả cả nội dung (chỉ tin cuối ≤ 160 ký tự) ⇒ spMsgTx {tk, id} khi mở 1 cuộc trò chuyện.
 *        ③ Claude gắn nhãn từng bài (SP_Label.gs ▸ tab AI_LABELS: chủ đề, góc nội dung, nhóm sản phẩm, tóm tắt) ⇒ spBoot `lab`.
 *        ④ spAsk (SP_Ask.gs): hỏi Claude về số liệu đang xem. ⑤ Cảnh báo (SP_Alert.gs): khách nhu cầu cao chờ trả lời > 2 giờ, bài lan toả gấp 3 mức thường
 *        chưa chạy quảng cáo, chiến dịch tần suất > 3 ⇒ spGen `al` + RH_Notify (App social) cho nhóm Marketing + Admin.
 *        ⑥ Bản tin tuần sáng thứ Hai (SP_Weekly.gs): Claude so tuần trước ⇒ email qua hàng chờ mmh.notify (MMH_MailRelay.gs) + RH_Notify.
 * v1.0 · 06/12/2026 — KHÁCH HÀNG & LỊCH SỬ CHĂM SÓC (người dùng yêu cầu, SP_Cust.gs): spCust (mọi khách gộp theo Mã khách: đợt tương tác, tín hiệu quan tâm,
 *        tình trạng chăm sóc) · spCustGet (hồ sơ: mọi cuộc trò chuyện + lịch sử chăm sóc) · spCareAdd / spCareDel (tab CARE, ghi nối tiếp, rid chống trùng).
 * v1.1 · 06/12/2026 — người dùng báo trang MANI Ophthalmic chỉ có 1 bài / 90 ngày (Meta có 12): lượt sáng + lượt lấy bù lỗi khoá trang ⇒ bài không bao giờ được lấy lại
 *        (lượt giờ chỉ 14 ngày). Nay lượt sáng lấy bài từ LẦN LẤY ĐỦ CUỐI (SP_SYNC_OK posts|<trang>, ≥ 90 ngày); Meta từ chối giữa chừng ⇒ hỏi lại ít bài / lần.
 *        spDiag op=postsrc = đối chiếu bài đã lưu với /posts · /published_posts · /feed · /video_reels · /videos (reels có trong /posts).
 *        spRun op=posts&pg=<id>&from=yyyy-MM-dd = lấy lại toàn bộ bài của trang.
 * v0.8 · 06/12/2026 — spDigest nhận subj (nhóm sản phẩm / chủ đề / góc nội dung) ⇒ đánh giá riêng nhóm + 3–4 ý tưởng bài; khoá đệm theo subj.
 * v0.7.1 · 06/12/2026 — người dùng: người trả lời tin nhắn gọi là "nhân viên", không "trang" (lời dặn Claude, AI_VER 3 phân tích lại, khoá đệm bản tin spdg3_).
 * v0.7 · 06/12/2026 — tin nhắn: tên khách (chỉ người có quyền), nguồn (quảng cáo / bình luận / nút trang / tự nhắn) + chiến dịch, bài đăng,
 *        Claude: khía cạnh quan tâm, chi tiết nhu cầu, từ khoá, loại khách (SP_Msg.gs). spDiag op=msgai chạy ngay.
 * v0.6.1 · 06/12/2026 — sửa màn Tin nhắn trống (người dùng báo): Google Sheet tự đổi cột "Tin đầu / Tin cuối" (chữ yyyy-MM-dd HH:mm) của tab MSGS
 *        sang kiểu ngày ⇒ spMsgs so chuỗi "Sun Dec 06…" với "2026-…" ⇒ bỏ hết 301 cuộc trò chuyện. Nay đọc bằng spDT_ (ngày ⇒ chữ) và ghi 2 cột đó
 *        dạng chữ ('…). Khoá đệm spMsgs / spDigest đổi (bỏ kết quả trống đã đệm). spDiag op=msgs (đếm, không nội dung) · op=dgtest (thử bản tin).
 *
 * KHOÁ (chỉ ở Script Properties, KHÔNG bao giờ trả về app / ghi LOG / email):
 *   SP_META_USER_TOKEN  khoá người dùng dài hạn (Graph API Explorer ▸ Extend). Máy chủ tự đổi sang khoá từng trang (/me/accounts)
 *                       ⇒ SP_PAGE_TOKENS (khoá trang không hết hạn).
 *   SP_CLAUDE_KEY       khoá Anthropic (mốc M2).
 * Cấu hình (Script Properties, có giá trị mặc định trong SP.*): SP_PAGES (id trang, cách dấu phẩy) · SP_ADS (id tài khoản quảng cáo) · SP_GRAPH_V.
 *
 * Action (GET / JSONP callback= · hoặc POST JSON text/plain):
 *   ping (công khai)
 *   spDiag {key | tk Admin, op: status|me|metrics}  — chẩn đoán, chỉ đọc (key = 8 ký tự cuối Script ID)
 *   spRun  {key | tk Admin, op: daily|hourly|continue|pages|posts (pg, from)} — chạy ngay 1 lượt lấy số liệu
 *   spSetup {tk Admin, pages, ads, graphV, metaToken, claudeKey} — lưu cấu hình / khoá (POST)
 *   spBoot {tk, from, to} — dữ liệu mở app (đệm 10 phút / khoảng)
   spGen {tk} — thế hệ dữ liệu + giờ lấy số liệu cuối (app hỏi mỗi phút)
   spAdSum {tk, from, to} — quảng cáo CẢ KHOẢNG theo chiến dịch + tổng tài khoản (tiếp cận không đếm trùng ⇒ MIR đúng), đệm 20 phút
   spFresh {tk} — lấy bài mới ngay (bài 3 ngày + quảng cáo hôm nay), ≤ 1 lần / 60 giây
   spMedia {tk, ids} — ảnh / video mới của tối đa 50 bài (đệm 6 giờ)
   spMsgs {tk, from, to} — tin nhắn Messenger (v0.5, SP_Msg.gs): số liệu + phân tích Claude; nội dung đã ẩn tên chỉ cho Admin / GĐ / HOD / Marketing
   spDigest {tk, from, to, page, label, data, force} (POST) — bản tin phân tích (v0.6, SP_Digest.gs): Claude đọc bảng số app gửi ⇒ tóm tắt + nhận định + việc nên làm
   spMsgOpen {tk, id} — đọc thẳng Meta 1 cuộc trò chuyện (tên + nội dung gốc), không lưu, chỉ người có quyền
 * v1.4 · 08/12/2026 (người dùng rà soát app): ① TẮT mọi phân tích tự động bằng Claude, app có nút bật / tắt (SP_AiSwitch.gs ▸ spAiSet, Script Property SP_AI_ON,
 *        mặc định tắt); khi tắt app phân tích theo quy tắc (spMsgRule_ ⇒ spMsgs `rl`, spCust fallback). ② Tải lại TOÀN BỘ lịch sử tin nhắn từ 01/09/2024
 *        (SP_MsgBack.gs ▸ việc msgsBack; trước chỉ 90 ngày ⇒ 304 cuộc trò chuyện). ③ spBoot `br` thêm loại chiến dịch (Event / Product / Khác) để app đánh giá
 *        đối tượng quảng cáo theo loại bài. ④ spDiag op=audit (&ym=) rà soát số liệu 1 tháng · op=msgback trạng thái tải lịch sử.
 *   spAiSet {tk, on} — bật / tắt phân tích bằng Claude (Admin · Giám đốc · HOD)
 * v1.6 · 16/12/2026 (người dùng: "không muốn mất phí, dùng Sonnet trên gói đăng ký qua GitHub"): SP_Bot.gs — máy chủ KHÔNG gọi Claude API nữa khi có SP_BOT_KEY;
 *        mọi việc Claude (bản tin, hỏi đáp, gắn nhãn bài, phân tích tin nhắn) vào hàng chờ tab AI_JOBS ⇒ workflow social-ai.yml (Claude Code, Sonnet,
 *        CLAUDE_CODE_OAUTH_TOKEN) làm và trả kết quả. spDigest / spAsk trả code QUEUED khi đang chờ; spAskGet {id}; spBotKey (Admin); bản tin kèm snap (số lúc viết).
 *   spBotJobs {key: SP_BOT_KEY, n} · spBotDone {key, results} (POST) · spBotKey {tk Admin, renew} · spAskGet {tk, id}
 * v1.7 · 22/12/2026 (người dùng cần số người tiếp cận từng bài): cột POSTS "Người xem" trước luôn = 0 vì Meta trả post_total_media_view_unique 2 dòng (lifetime + day),
 *        máy chủ lấy dòng day ⇒ nay lấy lifetime. spBoot: posts[].rc và base[16] = NGƯỜI tiếp cận (không trùng); posts[].v, base[4], báo cáo, cảnh báo = LƯỢT xem như cũ
 *        (spPostViews_) — không trộn 2 loại số. Điền lại bài cũ: spRun {op: posts, from: 2025-01-01}.
 * v1.8 · 28/12/2026: báo cáo tuần / tháng so đúng kỳ (SP_Weekly.gs) + file HTML trực quan đính kèm (SP_WeeklyViz.gs).
 * Lần đầu: chủ script (mmh.product) mở trình soạn ▸ chạy spCapQuyen ▸ Allow ⇒ tạo Sheet + cài lịch chạy.
 */

const SP = {
  VERSION: '1.8 · 28/12/2026',
  MASTER_ID: '1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ',     // Training Master (RH_Users + RH_Secret) — kiểm phiên đăng nhập
  BOOK_NAME: 'MMH Social Pulse',
  TZ: 'Asia/Ho_Chi_Minh',
  GRAPH_V: 'v27.0',
  PAGES: {                                                     // người dùng chọn 05/12/2026: theo dõi 2 trang này (khoá đọc được thêm Myanmar, Thailand)
    '713970812079942': 'MANI Dental',
    '102687952050022': 'MANI Ophthalmic'
  },
  ADS: ['815578757969266', '1434513577751743'],                // Adsplus 5.3 - Nhakhoamani_1 · MANI Dental (Ads account)
  BUDGET_MS: 270000,                                           // tự dừng ở 4,5 phút (giới hạn 6 phút / lượt)
  WHO_TTL: 1800,
  BOOT_TTL: 21600,                                             // v0.9: khoá đệm có thế hệ dữ liệu ⇒ giữ 6 giờ an toàn
  LOG_MAX: 3000,
  TABS: {
    PAGE_DAILY: ['Khoá', 'Ngày', 'Trang ID', 'Trang', 'Người theo dõi', 'Theo dõi mới', 'Bỏ theo dõi', 'Lượt xem', 'Người xem', 'Tương tác', 'Chỉ số gốc (JSON)', 'Phiên bản API', 'Cập nhật lúc'],
    POSTS: ['Bài ID', 'Trang ID', 'Trang', 'Ngày đăng', 'Loại', 'Nội dung', 'Link', 'Người xem', 'Lượt xem', 'Cảm xúc', 'Bình luận', 'Chia sẻ', 'Nhấp', 'Xem video', 'Có quảng cáo', 'Chỉ số gốc (JSON)', 'Phiên bản API', 'Cập nhật lúc',
      'Ảnh · video (JSON)', 'QC · chi phí', 'QC · tiếp cận', 'QC · hiển thị', 'QC · nhấp', 'QC · kết quả', 'QC · chiến dịch', 'QC · cập nhật lúc'],   // v0.2: cột QC do việc postAds ghi
    COMMENTS_STATS: ['Bài ID', 'Trang ID', 'Tổng bình luận', 'Chưa trả lời', 'Chưa trả lời > 24 giờ', 'Thời gian trả lời TB (giờ)', 'Bình luận mới nhất', 'Cập nhật lúc'],
    ADS: ['Khoá', 'Ngày', 'Tài khoản', 'Chiến dịch ID', 'Chiến dịch', 'Chi phí', 'Tiền tệ', 'Tiếp cận', 'Hiển thị', 'Tần suất', 'Nhấp', 'CPM', 'CTR (%)', 'Kết quả', 'Loại kết quả', 'Chi phí / kết quả', 'Cảnh báo', 'Hành động (JSON)', 'Phiên bản API', 'Cập nhật lúc'],
    ADS_BREAKDOWN: ['Khoá', 'Ngày', 'Tài khoản', 'Chiến dịch ID', 'Chiến dịch', 'Nhóm', 'Giá trị', 'Chi phí', 'Tiếp cận', 'Hiển thị', 'Nhấp', 'Kết quả', 'Cập nhật lúc'],
    WATCHLIST: ['Tên trang', 'Link', 'Loại (đối thủ / BV / KOL / hiệp hội)', 'Nhóm (nha / nhãn khoa)', 'Ghi chú', 'Đang theo dõi', 'Người thêm', 'Thêm lúc'],
    MARKET_POSTS: ['Link', 'Trang', 'Ngày đăng', 'Nội dung', 'Ảnh (Drive)', 'Cảm xúc', 'Bình luận', 'Chia sẻ', 'Là quảng cáo', 'Ngày bắt đầu chạy', 'Người lưu', 'Lưu lúc', 'Mã gửi (rid)', 'Cập nhật lúc'],
    AI_LABELS: ['Bài ID / Link', 'Nguồn bài', 'Loại', 'Sản phẩm', 'Góc nội dung', 'Nguồn', 'Cảm xúc', 'Tóm tắt', 'Ý nghĩa với MANI', 'Mức quan trọng', 'Nhắc MANI', 'Sửa tay', 'Người sửa', 'Lần chạy', 'Token vào', 'Token ra', 'Số lần thử', 'Lỗi', 'Cập nhật lúc'],
    MSGS: ['Hội thoại ID', 'Trang ID', 'Trang', 'Tin đầu', 'Tin cuối', 'Số tin', 'Tin khách', 'Tin trang', 'Phản hồi đầu (phút)', 'Phản hồi TB (phút)', 'Chưa trả lời',
      'Mã khách (băm)', 'Nội dung (đã ẩn tên, SĐT · JSON)', 'Dấu nội dung', 'Cập nhật lúc', 'AI · chủ đề', 'AI · sản phẩm', 'AI · nhu cầu', 'AI · tóm tắt', 'AI · cần gọi lại', 'AI · dấu', 'AI · lúc', 'AI · số lần lỗi',
      'Tên khách', 'Nguồn (Meta)', 'AI · nguồn', 'AI · chiến dịch', 'AI · khía cạnh', 'AI · chi tiết nhu cầu', 'AI · từ khoá', 'AI · loại khách'],   // v0.5 · v0.7: tên, nguồn, khía cạnh
    DIGESTS: ['Mã', 'Loại', 'Kỳ', 'Nội dung', 'Đã gửi email', 'Tạo lúc'],
    CARE: ['Mã', 'Mã khách', 'Hội thoại ID', 'Trang ID', 'Lúc', 'Người ghi', 'Hình thức', 'Nội dung', 'Tình trạng', 'Hẹn lần sau', 'Liên hệ (SĐT / email)', 'Đã xoá', 'Mã gửi (rid)', 'Cập nhật lúc'],   // v1.0: lịch sử chăm sóc khách
    AI_JOBS: ['Mã', 'Loại', 'Trạng thái', 'Tạo lúc', 'Bắt đầu lúc', 'Xong lúc', 'Số lần', 'Người hỏi', 'Khoá', 'Meta (JSON)', 'Lỗi', 'Kết quả (JSON)', 'Lời dặn', 'Lược đồ (JSON)', 'Đầu vào'],   // v1.6: hàng chờ bot Claude (SP_Bot.gs)
    LOG: ['Thời điểm', 'Việc', 'Kết quả', 'Chi tiết']
  }
};


// =====================================================================================
// CỬA VÀO
// =====================================================================================
function doGet(e) {
  const p = (e && e.parameter) || {};
  return spOut_(spRoute_(p.action || 'ping', p), p.callback);
}

function doPost(e) {
  let p = {};
  try { if (e && e.postData && e.postData.contents) p = JSON.parse(e.postData.contents); } catch (x) { p = {}; }
  const q = (e && e.parameter) || {};
  Object.keys(q).forEach(function (k) { if (p[k] === undefined) p[k] = q[k]; });
  return spOut_(spRoute_(p.action || 'ping', p), q.callback);
}

function spOut_(o, cb) {
  const s = JSON.stringify(o);
  if (cb && /^[A-Za-z_$][\w$.]{0,80}$/.test(cb)) return ContentService.createTextOutput(cb + '(' + s + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.JSON);
}

function spRoute_(action, p) {
  try {
    if (action === 'ping') return { ok: true, app: 'social', v: SP.VERSION };
    if (action === 'spBotJobs') return spBotJobs_(p);        // v1.6: bot GitHub (khoá SP_BOT_KEY, không phải khoá 8 ký tự)
    if (action === 'spBotDone') return spBotDone_(p);
    const byKey = spKeyOk_(p.key);
    if (/^fp[A-Z]/.test(action)) return fpRoute_(action, p, byKey);   // FB Pulse (SP_FbPulse.gs)
    let me = null;
    if (!byKey || action === 'spSetup' || action === 'spBoot' || action === 'spMedia' || action === 'spGen' || action === 'spFresh' || action === 'spAdSum' || action === 'spMsgs' || action === 'spMsgOpen' || action === 'spDigest' || action === 'spMsgTx' || action === 'spAsk' || action === 'spAiSet' || /^sp(Cust|Care)/.test(action)) {
      me = spWho_(p);
      if (me.err) return { ok: false, code: 'AUTH', error: me.err };
    }
    const admin = byKey || (me && me.admin);
    if (action === 'spBoot') { spTrigTick_(); return spBoot_(me, p); }
    if (action === 'spGen') return spGen_(me);
    if (action === 'spAiSet') return spAiSet_(me, p);
    if (action === 'spMsgTx') return spMsgTx_(me, p);
    if (action === 'spCust') return spCust_(me, p);
    if (action === 'spCustGet') return spCustGet_(me, p);
    if (action === 'spCareAdd') return spCareAdd_(me, p);
    if (action === 'spCareDel') return spCareDel_(me, p);
    if (action === 'spAsk') return spAsk_(me, p);
    if (action === 'spAskGet') return spAskGet_(me, p);
    if (action === 'spBotKey') return spBotKey_(me, p);
    if (action === 'spFresh') return spFresh_(me);
    if (action === 'spAdSum') return spAdSum_(p);
    if (action === 'spMsgs') return spMsgs_(me, p);
    if (action === 'spDigest') return spDigest_(me, p);
    if (action === 'spMsgOpen') return spMsgOpen_(me, p);
    if (action === 'spMedia') return { ok: true, md: spMediaFresh_(spS_(p.ids).split(',').map(spS_).filter(function (x) { return /^\d+_\d+$/.test(x); }).slice(0, 50)) };
    if (action === 'spSetup') return me.admin ? spSetup_(me, p) : { ok: false, code: 'ADMIN', error: 'Chỉ Admin được đổi cài đặt.' };
    if (action === 'spDiag') return admin ? spDiag_(p) : { ok: false, code: 'ADMIN', error: 'Chỉ Admin được xem chẩn đoán.' };
    if (action === 'spRun') return admin ? spRunApi_(p) : { ok: false, code: 'ADMIN', error: 'Chỉ Admin được chạy tay.' };
    return { ok: false, error: 'Không có lệnh ' + action };
  } catch (e) {
    return { ok: false, error: spRedact_(spMsg_(e)) };
  }
}


// =====================================================================================
// TIỆN ÍCH
// =====================================================================================
function spS_(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function spMsg_(e) { return spS_(e && e.message ? e.message : e); }
function spProps_() { return PropertiesService.getScriptProperties(); }
function spNow_() { return Utilities.formatDate(new Date(), SP.TZ, 'yyyy-MM-dd HH:mm:ss'); }
function spDay_(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz || SP.TZ, 'yyyy-MM-dd');
  const s = spS_(v); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s;
}
/** Ô ngày giờ đọc từ Sheet (Sheet có thể tự đổi chữ "yyyy-MM-dd HH:mm" thành Date) ⇒ luôn chữ yyyy-MM-dd HH:mm. */
function spDT_(v) { return v instanceof Date ? Utilities.formatDate(v, SP.TZ, 'yyyy-MM-dd HH:mm') : spS_(v); }
function spDayAdd_(day, n) {
  const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function spToday_() { return Utilities.formatDate(new Date(), SP.TZ, 'yyyy-MM-dd'); }
function spU_(n) { const a = []; for (let i = 0; i < n; i++) a.push(undefined); return a; }   // n ô "giữ nguyên" cho spUpsert_ keep
function spNum_(v) { const n = Number(v); return isFinite(n) ? n : ''; }

/** Xoá mọi thứ trông giống khoá (khoá Meta EAA…, khoá Anthropic sk-ant-…, access_token=…) khỏi chữ sắp ghi LOG / trả về. */
function spRedact_(s) {
  return spS_(s)
    .replace(/access_token=[^&\s"']+/gi, 'access_token=***')
    .replace(/EAA[A-Za-z0-9]{20,}/g, 'EAA***')
    .replace(/sk-ant-[A-Za-z0-9_\-]{10,}/g, 'sk-ant-***');
}

function spKeyOk_(k) {
  k = spS_(k);
  if (k.length < 8) return false;
  let id = '';
  try { id = ScriptApp.getScriptId(); } catch (e) { return false; }
  return id.slice(-8) === k;
}


// =====================================================================================
// ĐĂNG NHẬP — phiên email công ty do Training Hub ký (như du-tru-npp ▸ dwWho_)
// =====================================================================================
function spLocal_(e) { return spS_(e).toLowerCase().split('@')[0]; }
function spTrue_(v) { return v === true || /^(true|1|x|yes|có)$/i.test(spS_(v)); }
function spSame_(a, b) { a = String(a || ''); b = String(b || ''); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

/** ⇒ { local, pic, level, admin, dept, title } hoặc { err } */
function spWho_(p) {
  const NEED = 'MMH Social Pulse chỉ dành cho nhân sự MMH — đăng nhập bằng email công ty.';
  const tk = spS_(p && p.tk), dot = tk.indexOf('.');
  if (dot < 10) return { err: NEED };
  const data = tk.substring(0, dot), sig = tk.substring(dot + 1);
  let t;
  try { t = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(data)).getDataAsString()); } catch (e) { return { err: 'Phiên đăng nhập không hợp lệ.' }; }
  if (!t || !t.x || Date.now() > t.x) return { err: 'Phiên đăng nhập đã hết hạn — đăng nhập lại.' };
  if (t.e && String(t.e).indexOf('@') >= 0 && !/@(manimedicalhanoi\.com|mani\.inc)$/i.test(String(t.e))) return { err: NEED };
  const c = CacheService.getScriptCache();
  const key = 'spw_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tk)).slice(0, 40);
  try { const hit = c.get(key); if (hit) return JSON.parse(hit); } catch (e) {}
  let book;
  try { book = SpreadsheetApp.openById(SP.MASTER_ID); } catch (e) { return { err: 'Máy chủ chưa đọc được Training Master để kiểm phiên đăng nhập.' }; }
  const sec = book.getSheetByName('RH_Secret'), s = sec ? spS_(sec.getRange(2, 1).getValue()) : '';
  const want = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(data, s)).replace(/=+$/, '');
  if (s.length < 32 || !spSame_(sig, want)) return { err: 'Phiên đăng nhập không hợp lệ.' };
  const us = book.getSheetByName('RH_Users');
  const V = us ? us.getRange(2, 1, Math.max(1, us.getLastRow() - 1), 12).getValues() : [];
  let u = null;
  V.forEach(function (r) { if (spLocal_(r[0]) && spLocal_(r[0]) === spLocal_(t.e)) u = r; });
  if (!u) return { err: 'Tài khoản không có trong danh sách người dùng (RH_Users).' };
  if (!(u[4] === '' || spTrue_(u[4]))) return { err: 'Tài khoản đã bị khoá.' };
  if ((t.s || 1) !== Math.max(1, parseInt(u[5], 10) || 1)) return { err: 'Phiên đăng nhập đã bị đăng xuất từ xa.' };
  const me = { local: spLocal_(t.e), pic: spS_(u[1]), level: spS_(u[2]).toLowerCase(), admin: spTrue_(u[3]), dept: spS_(u[10]), title: spS_(u[11]) };
  try { c.put(key, JSON.stringify(me), SP.WHO_TTL); } catch (e) {}
  return me;
}


// =====================================================================================
// GOOGLE SHEET "MMH Social Pulse" — tự tạo lần đầu + đủ 10 tab
// =====================================================================================
let SP_BOOK_ = null;
function spBook_() {
  if (SP_BOOK_) return SP_BOOK_;
  const P = spProps_();
  let id = P.getProperty('SP_BOOK'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(SP.BOOK_NAME);
    P.setProperty('SP_BOOK', ss.getId());
    try { ss.setSpreadsheetTimeZone(SP.TZ); } catch (e) {}
  }
  spEnsureTabs_(ss);
  SP_BOOK_ = ss;
  return ss;
}

function spEnsureTabs_(ss) {
  const names = Object.keys(SP.TABS);
  names.forEach(function (n) {
    const head = SP.TABS[n];
    let sh = ss.getSheetByName(n);
    if (!sh) {
      sh = ss.insertSheet(n);
      sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#CFE2F3');
      sh.setFrozenRows(1);
      return;
    }
    const cur = sh.getRange(1, 1, 1, head.length).getValues()[0];
    let diff = false;
    for (let i = 0; i < head.length; i++) if (spS_(cur[i]) !== head[i]) { diff = true; break; }
    if (diff) sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#CFE2F3');
  });
  // bỏ tab trống mặc định của file mới ("Sheet1" / "Trang tính1")
  ss.getSheets().forEach(function (sh) {
    if (names.indexOf(sh.getName()) < 0 && /^(Sheet|Trang tính)\s?1$/i.test(sh.getName()) && sh.getLastRow() === 0 && ss.getSheets().length > 1) {
      try { ss.deleteSheet(sh); } catch (e) {}
    }
  });
}

function spSheet_(name) { return spBook_().getSheetByName(name); }

/** Ghi / cập nhật theo cột khoá (cột 1): khoá đã có ⇒ ghi đè dòng đó, chưa có ⇒ thêm cuối. Không bao giờ trùng khoá.
 *  opt.keep: ô undefined trong dòng gửi vào ⇒ giữ giá trị cũ · opt.only: chỉ cập nhật khoá đã có, không thêm dòng. */
let SP_CHG_ = 0;                                                // v0.9: số dòng THẬT SỰ đổi trong lượt chạy (bỏ cột "Cập nhật lúc")
/** Chuẩn hoá ô để so: ngày ⇒ yyyy-MM-dd[ HH:mm], số ⇒ làm tròn, chữ bỏ dấu ' đầu (Sheet tự bỏ khi ghi). */
function spCmp_(v) {
  let s;
  if (v instanceof Date) s = Utilities.formatDate(v, SP.TZ, 'yyyy-MM-dd HH:mm');
  else if (typeof v === 'number') return isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : '';
  else { s = v === null || v === undefined ? '' : String(v); if (s.charAt(0) === "'") s = s.slice(1); s = s.trim(); }
  if (/^-?\d+(\.\d+)?$/.test(s)) return String(Math.round(Number(s) * 1e6) / 1e6);
  const m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)(:\d\d)?$/.exec(s);
  if (m) return m[2] === '00:00' ? m[1] : m[1] + ' ' + m[2];
  return s;
}
function spSameRow_(a, b, skip) {
  for (let j = 0; j < a.length; j++) if (!skip[j] && spCmp_(a[j]) !== spCmp_(b[j])) return false;
  return true;
}

/** Ghi / cập nhật theo cột khoá (cột 1): khoá đã có ⇒ ghi đè dòng đó, chưa có ⇒ thêm cuối. Không bao giờ trùng khoá.
 *  opt.keep: ô undefined trong dòng gửi vào ⇒ giữ giá trị cũ · opt.only: chỉ cập nhật khoá đã có, không thêm dòng.
 *  v0.9: trả thêm chg = số dòng thật sự đổi (thêm mới hoặc khác ô nào đó ngoài cột "… lúc") ⇒ cộng vào SP_CHG_; không đổi gì ⇒ không ghi Sheet. */
function spUpsert_(name, rows, opt) {
  opt = opt || {};
  if (!rows || !rows.length) return { add: 0, upd: 0, chg: 0 };
  const sh = spSheet_(name), head = SP.TABS[name], w = head.length;
  const skip = head.map(function (h) { return /cập nhật lúc|^AI · lúc$/i.test(h); });
  const n = sh.getLastRow() - 1;
  const cur = n > 0 ? sh.getRange(2, 1, n, w).getValues() : [];
  const at = {};
  cur.forEach(function (r, i) { const k = spS_(r[0]); if (k) at[k] = i; });
  let add = 0, upd = 0, chg = 0, dirty = false;
  const adds = [];
  rows.forEach(function (r) {
    r = r.slice(0, w); while (r.length < w) r.push(opt.keep ? undefined : '');
    const k = spS_(r[0]);
    if (!k) return;
    if (at[k] !== undefined) {
      const i = at[k];
      if (i < cur.length) {
        const old = cur[i], nw = r.map(function (v, j) { return v === undefined ? old[j] : v; });
        if (!spSameRow_(old, nw, skip)) { chg++; dirty = true; cur[i] = nw; }
      } else { const a = adds[i - cur.length]; adds[i - cur.length] = r.map(function (v, j) { return v === undefined ? a[j] : v; }); }
      upd++;
    } else if (!opt.only) { at[k] = cur.length + adds.length; adds.push(r.map(function (v) { return v === undefined ? '' : v; })); add++; chg++; }
  });
  if (dirty && cur.length) sh.getRange(2, 1, cur.length, w).setValues(cur);
  if (adds.length) sh.getRange(cur.length + 2, 1, adds.length, w).setValues(adds);
  SP_CHG_ += chg;
  return { add: add, upd: upd, chg: chg };
}

function spRead_(name) {
  const sh = spSheet_(name), w = SP.TABS[name].length, n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, w).getValues() : [];
}

function spLog_(job, result, detail) {
  try {
    const sh = spSheet_('LOG');
    sh.appendRow([spNow_(), spS_(job), spRedact_(result).slice(0, 500), spRedact_(detail).slice(0, 5000)]);
    const n = sh.getLastRow() - 1;
    if (n > SP.LOG_MAX + 500) sh.deleteRows(2, n - SP.LOG_MAX);
  } catch (e) {}
}


// =====================================================================================
// CẤP QUYỀN LẦN ĐẦU + LỊCH CHẠY
// =====================================================================================
/** Chủ script chạy 1 lần trong trình soạn: cấp quyền, tạo Sheet, cài lịch chạy. */
function spCapQuyen() {
  const ss = spBook_();
  const t = spEnsureTriggers_();
  spLog_('spCapQuyen', 'OK', 'Sheet: ' + ss.getUrl() + ' · lịch chạy: ' + t.join(', '));
  Logger.log('Đã tạo / mở Sheet: ' + ss.getUrl());
  Logger.log('Lịch chạy: ' + t.join(', '));
  Logger.log('Khoá Meta: ' + (spProps_().getProperty('SP_META_USER_TOKEN') ? 'có' : 'CHƯA có (Script Properties ▸ SP_META_USER_TOKEN)'));
  Logger.log('Khoá Claude: ' + (spProps_().getProperty('SP_CLAUDE_KEY') ? 'có' : 'chưa có'));
  return ss.getUrl();
}

function spEnsureTriggers_() {
  const have = {};
  ScriptApp.getProjectTriggers().forEach(function (t) { have[t.getHandlerFunction()] = true; });
  if (!have.spDaily) ScriptApp.newTrigger('spDaily').timeBased().atHour(5).nearMinute(30).everyDays(1).inTimezone(SP.TZ).create();
  if (!have.spHourly) ScriptApp.newTrigger('spHourly').timeBased().everyHours(1).create();
  if (!have.spQuick) ScriptApp.newTrigger('spQuick').timeBased().everyMinutes(15).create();
  return ['spDaily 05:30', 'spHourly mỗi giờ (07:00–22:00)', 'spQuick 15 phút (06:00–22:00)'];
}


// =====================================================================================
// CÀI ĐẶT (Admin) · CHẨN ĐOÁN · CHẠY TAY
// =====================================================================================
function spCfg_() {
  const P = spProps_();
  const pagesStr = spS_(P.getProperty('SP_PAGES'));
  const pages = {};
  if (pagesStr) pagesStr.split(/[,\s]+/).filter(String).forEach(function (id) { pages[id] = SP.PAGES[id] || ''; });
  else Object.keys(SP.PAGES).forEach(function (id) { pages[id] = SP.PAGES[id]; });
  const adsStr = spS_(P.getProperty('SP_ADS'));
  const ads = adsStr ? adsStr.split(/[,\s]+/).map(function (x) { return x.replace(/^act_/, ''); }).filter(String) : SP.ADS.slice();
  return { pages: pages, ads: ads, graphV: spS_(P.getProperty('SP_GRAPH_V')) || SP.GRAPH_V };
}

function spSetup_(me, p) {
  const P = spProps_(), done = [];
  if (p.pages !== undefined) { P.setProperty('SP_PAGES', spS_(p.pages)); done.push('trang'); }
  if (p.ads !== undefined) { P.setProperty('SP_ADS', spS_(p.ads)); done.push('tài khoản quảng cáo'); }
  if (p.graphV) { P.setProperty('SP_GRAPH_V', spS_(p.graphV)); done.push('phiên bản API'); }
  if (spS_(p.metaToken)) { P.setProperty('SP_META_USER_TOKEN', spS_(p.metaToken)); P.deleteProperty('SP_PAGE_TOKENS'); done.push('khoá Meta'); }
  if (spS_(p.claudeKey)) { P.setProperty('SP_CLAUDE_KEY', spS_(p.claudeKey)); done.push('khoá Claude'); }
  spLog_('spSetup', 'OK', (me.pic || me.local) + ' đổi: ' + done.join(', '));
  return { ok: true, saved: done, has: { meta: !!P.getProperty('SP_META_USER_TOKEN'), claude: !!P.getProperty('SP_CLAUDE_KEY') }, cfg: spCfg_() };
}

/** v1.7: LƯỢT xem của 1 dòng POSTS (cột I). Cột H "Người xem" là số NGƯỜI ⇒ chỉ dùng khi thiếu lượt xem, không cộng / so chung. */
function spPostViews_(r) { return Number(r[8]) || Number(r[7]) || 0; }

function spDiag_(p) {
  const P = spProps_(), op = spS_(p.op) || 'status';
  const cfg = spCfg_();
  const out = {
    ok: true, v: SP.VERSION, cfg: cfg,
    has: { meta: !!P.getProperty('SP_META_USER_TOKEN'), claude: !!P.getProperty('SP_CLAUDE_KEY'), pageTokens: Object.keys(spJson_(P.getProperty('SP_PAGE_TOKENS'), {})).length },
    book: P.getProperty('SP_BOOK') ? 'https://docs.google.com/spreadsheets/d/' + P.getProperty('SP_BOOK') + '/edit' : '',
    triggers: (function () { try { return ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }); } catch (e) { return ['?']; } })(),
    last: spJson_(P.getProperty('SP_LAST'), null),
    queue: (function () { try { const q = spQGet_(); return q ? q.tasks.length : 0; } catch (e) { return '?'; } })(),
    badMetrics: spJson_(P.getProperty('SP_BAD_METRICS'), {})
  };
  if (op === 'me') out.meta = spMetaMe_();
  if (op === 'metrics') out.metrics = spMetricProbe_(p);
  if (op === 'msg') { out.msg = spMsgProbe_(); out.ai = spAiUse_(); }
  if (op === 'msgs') out.msgs = spMsgCount_(p);
  if (op === 'cust') { const r = spCust_({ admin: true }, { fresh: 1 }), L = r.list;   // v1.0: đếm khách (không tên, không nội dung)
    out.cust = { n: L.length, rounds2: L.filter(function (c) { return c.rn >= 2; }).length, phone: L.filter(function (c) { return c.ph; }).length, ai: L.filter(function (c) { return c.ai; }).length,
      care: L.filter(function (c) { return c.cn; }).length, multiPage: L.filter(function (c) { return c.pg.length > 1; }).length, multiConv: L.filter(function (c) { return c.ids.length > 1; }).length }; }
  if (op === 'msgsrc') out.src = spMsgSrcProbe_(p);
  if (op === 'audit') out.audit = spAudit_(p);            // v1.4: rà soát số liệu 1 tháng (chỉ đọc)
  if (op === 'msgback') out.msgBack = spMsgBackState_();
  if (op === 'ai') out.ai = spAiState_({ admin: true });
  if (op === 'postsrc') out.postsrc = spPostSrcProbe_(p);   // v1.1: dò nguồn bài đăng (chỉ đọc)
  if (op === 'msgai') {   // chạy ngay: đọc lại tin nhắn (nếu cần) + Claude phân tích ≤ 64 cuộc trò chuyện
    const dl = Date.now() + 280000, res = {};
    Object.keys(cfg.pages).forEach(function (id) { try { res[id] = spTaskMsgs_({ t: 'msgs', id: id }, dl - 150000); } catch (e) { res[id] = { error: spMsg_(e) }; } });
    try { res.ai = spTaskMsgAi_({ t: 'msgAi' }, dl); } catch (e) { res.ai = { error: spMsg_(e) }; }
    spProps_().setProperty('SP_BOOT_GEN', String(Date.now()));
    out.run = res; out.msgs = spMsgCount_(p);
  }
  if (op === 'dgtest') out.dg = spDigest_({ admin: true, pic: 'Diag', local: 'diag' }, { from: spDayAdd_(spToday_(), -6), to: spToday_(), page: 'all', label: 'Thử',
    data: JSON.stringify({ so_lieu_chinh: { bai_dang: [3, 2], nguoi_xem_bai: [1200, 900], ghi_chu: 'Dữ liệu thử của chẩn đoán' } }), force: spS_(p.force) });
  if (op === 'pagedaily') {   // v0.8.1: chẩn đoán số liệu trang đã lưu (chỉ đọc)
    const by = {};
    spRead_('PAGE_DAILY').forEach(function (r, i) { const id = spS_(r[2]), d = spDay_(r[1]); const o = by[id] || (by[id] = { n: 0, min: '', max: '', zero: 0, last: [], types: {} });
      o.n++; if (!o.min || d < o.min) o.min = d; if (!o.max || d > o.max) o.max = d; if (!Number(r[7]) && !Number(r[8])) o.zero++;
      o.types[(r[1] instanceof Date ? 'date' : typeof r[1]) + '/' + typeof r[2]] = 1;
      if (d >= spDayAdd_(spToday_(), -6)) o.last.push([i + 2, d, r[4], r[5], r[7], r[8], r[9], spS_(r[12])]); });
    out.pageDaily = by;
    out.log = spRead_('LOG').slice(-12).map(function (r) { return [spS_(r[0]), spS_(r[1]), spS_(r[2]).slice(0, 160), spS_(r[3]).slice(0, 300)]; });
  }
  if (op === 'adacct') {   // v0.8.1: mọi tài khoản quảng cáo khoá Meta thấy ⇒ chi tiêu 24 tháng + chiến dịch chi nhiều nhất + trang được quảng cáo (chỉ đọc)
    const t = spUserToken_(), acc = spGraphAll_('me/adaccounts', { fields: 'name,account_id,account_status,currency', limit: 50 }, t, 100);
    const tr = JSON.stringify({ since: spDayAdd_(spToday_(), -729), until: spToday_() });
    out.adacct = (acc.data || []).map(function (a) {
      const r = spGraphAll_('act_' + a.account_id + '/insights', { level: 'campaign', time_range: tr, fields: 'campaign_name,spend', limit: 200 }, t, 400);
      const L = (r.data || []).map(function (x) { return [x.campaign_name, Math.round(Number(x.spend) || 0)]; }).sort(function (x, y) { return y[1] - x[1]; });
      const pg = spGraph_('act_' + a.account_id + '/promote_pages', { fields: 'id,name', limit: 20 }, t);
      return { id: a.account_id, name: a.name, st: a.account_status, cur: a.currency, inCfg: cfg.ads.indexOf(a.account_id) >= 0, spend: L.reduce(function (s, x) { return s + x[1]; }, 0), camps: L.length,
        top: L.slice(0, 6), pages: pg.error ? 'LỖI ' + pg.error.message : (pg.data || []).map(function (x) { return x.name; }), err: r.error ? r.error.message : '' };
    });
  }
  if (op === 'perf') {   // v0.8.1: đo tốc độ (chỉ đọc): mở app lần đầu (fresh) / lần sau (đệm), tin nhắn, quảng cáo cả khoảng
    const me = { admin: true, pic: 'Diag', local: 'diag', can: true }, T = function (f) { const t = Date.now(); let r; try { r = f(); } catch (e) { r = { error: spMsg_(e) }; } const j = JSON.stringify(r); return { ms: Date.now() - t, kb: Math.round(j.length / 1024), ok: !!(r && r.ok) }; };
    const f = spDayAdd_(spToday_(), -89), to = spToday_();
    out.perf = { bootCold: T(function () { return spBoot_(me, { from: f, to: to, fresh: '1' }); }), bootWarm: T(function () { return spBoot_(me, { from: f, to: to }); }),
      boot365: T(function () { return spBoot_(me, { from: spDayAdd_(to, -364), to: to, fresh: '1' }); }),
      msgs: T(function () { return spMsgs_(me, { from: f, to: to }); }), adSum: T(function () { return spAdSum_({ from: f, to: to }); }), gen: T(function () { return spGen_(); }),
      genAt: spS_(spProps_().getProperty('SP_BOOT_GEN')), log: spRead_('LOG').slice(-40).filter(function (r) { return /^run /.test(spS_(r[1])); }).map(function (r) { return spS_(r[0]).slice(16, 24) + ' ' + spS_(r[1]) + ' ' + spS_(r[3]).slice(0, 90); }) };
  }
  if (op === 'postai') { try { out.postai = spTaskPostAi_({ t: 'postAi', max: Number(p.n) || 200 }, Date.now() + 280000); } catch (e) { out.postai = { error: spMsg_(e) }; }
    if (SP_CHG_ > 0) spAfterChange_('postai'); }
  if (op === 'alerts') out.alerts = spAlertScan_({ dry: spS_(p.run) !== '1' });
  if (op === 'week' || op === 'month') { const w = spWeeklySend_({ dry: true, pdf: spS_(p.pdf) === '1', kind: op }); out.rpt = { ok: w.ok, error: w.error, aiErr: w.aiErr, subject: w.subject, dg: w.dg, kb: w.html ? Math.round(w.html.length / 1024) : 0, pdfKb: w.pdfKb, ads: w.data ? w.data.quang_cao.nhan_xet : null,
    to: (function () { const t = spRptTo_(); return { to: t.to.map(function (u) { return u.pic; }), cc: t.cc.map(function (u) { return u.pic; }), miss: t.miss }; })() }; if (spS_(p.html) === '1') out.rpt.html = w.html; if (spS_(p.data) === '1') out.rpt.data = w.data; }
  if (op === 'rptstate' || op === 'rptonce') { const P = spProps_();
    if (op === 'rptonce') {   // hẹn gửi 1 lần: at=yyyy-MM-dd HH:mm, kinds=week,month; hold=1 ⇒ không tự gửi báo cáo tuần hôm nay; clear=1 ⇒ huỷ hẹn
      if (spS_(p.clear) === '1') P.deleteProperty('SP_RPT_ONCE');
      else P.setProperty('SP_RPT_ONCE', JSON.stringify({ at: spS_(p.at), kinds: spS_(p.kinds || 'week,month').split(',').filter(String), done: [], by: 'spDiag ' + spNow_() }));
      if (spS_(p.hold) === '1') P.setProperty('SP_WEEK_SENT', spToday_()); }
    out.rpt = { today: spToday_(), weekSent: spS_(P.getProperty('SP_WEEK_SENT')), monthSent: spS_(P.getProperty('SP_MONTH_SENT')), once: spJson_(P.getProperty('SP_RPT_ONCE'), null),
      log: spRead_('LOG').slice(-300).filter(function (r) { return /weekly|monthly/.test(spS_(r[1])); }).slice(-8).map(function (r) { return [spS_(r[0]), spS_(r[1]), spS_(r[2]), spS_(r[3]).slice(0, 200)]; }) }; }
  if (op === 'weeksend' || op === 'monthsend') { const who = spS_(p.to), t0 = spRptTo_(), u = t0.to.concat(t0.cc).filter(function (x) { return x.pic === who; });
    out.rpt = u.length ? spWeeklySend_({ to: u, kind: op === 'monthsend' ? 'month' : 'week' }) : { ok: false, error: 'Không có ' + who + ' trong danh sách nhận báo cáo' }; if (out.rpt.html) delete out.rpt.html; if (out.rpt.data) delete out.rpt.data; }
  if (op === 'rows') {
    const tabs = {};
    Object.keys(SP.TABS).forEach(function (n) { try { tabs[n] = Math.max(0, spSheet_(n).getLastRow() - 1); } catch (e) { tabs[n] = '?'; } });
    out.rows = tabs;
  }
  return out;
}

function spRunApi_(p) {
  const op = spS_(p.op) || 'daily';
  if (op === 'pages') return { ok: true, pages: spPageTokens_(true).list };
  if (op === 'backfill') {
    // lấy bù từ mốc `from` (mặc định 01/09/2024 = đầu FY66); Meta giữ chỉ số trang ~2 năm, quảng cáo ~37 tháng
    let from = spS_(p.from) || '2024-09-01';
    if (!/^\d{4}-\d\d-\d\d$/.test(from)) return { ok: false, error: 'from phải dạng yyyy-MM-dd' };
    const min = spDayAdd_(spToday_(), -730);
    if (from < min) from = min;
    if (from >= spDayAdd_(spToday_(), -SPM.POST_DAYS)) return { ok: true, note: 'Mốc nằm trong 90 ngày gần nhất, lượt sáng đã lấy.' };
    const q = spQGet_() || { kind: 'daily', at: spNow_(), tasks: [] };
    const add = spBackfillTasks_(from);
    q.tasks = q.tasks.concat(add);
    spQSet_(q);
    const old = spS_(spProps_().getProperty('SP_FROM'));
    if (!old || from < old) spProps_().setProperty('SP_FROM', from);
    const r = spRun_('continue', {});
    return { ok: true, from: from, tasks: add.length, run: r.summary || r };
  }
  if (op === 'posts') {
    // v1.1: lấy lại TOÀN BỘ bài của trang từ mốc `from` tới hôm nay (lượt trước lỗi khoá trang ⇒ thiếu bài), rồi quảng cáo theo bài + Claude gắn nhãn
    let from = spS_(p.from) || '2024-09-01';
    if (!/^\d{4}-\d\d-\d\d$/.test(from)) return { ok: false, error: 'from phải dạng yyyy-MM-dd' };
    const cfg = spCfg_(), ids = Object.keys(cfg.pages).filter(function (id) { return !p.pg || p.pg === id; });
    if (!ids.length) return { ok: false, error: 'Không có trang ' + p.pg };
    const q = spQGet_() || { kind: 'daily', at: spNow_(), tasks: [] };
    const add = ids.map(function (id) { return { t: 'posts', id: id, since: from, until: spDayAdd_(spToday_(), 1), full: 1 }; });
    if (cfg.ads.length) add.push({ t: 'postAds' });
    add.push({ t: 'postAi' });
    q.tasks = add.concat(q.tasks);
    spQSet_(q);
    const r = spRun_('continue', {});
    return { ok: true, from: from, pages: ids, run: r.summary || r };
  }
  if (op === 'msgback') {
    // v1.4: tải lại toàn bộ lịch sử tin nhắn từ mốc `from` (mặc định 01/09/2024); pg = 1 trang; redo=1 làm lại trang đã xong
    const from = /^\d{4}-\d\d-\d\d$/.test(spS_(p.from)) ? spS_(p.from) : SPB.FROM;
    const add = spMsgBackTasks_(from, spS_(p.pg), spS_(p.redo) === '1');
    if (!add.length) return { ok: true, note: 'Đã tải đủ lịch sử tin nhắn từ ' + from, state: spMsgBackState_() };
    const q = spQGet_() || { kind: 'daily', at: spNow_(), tasks: [] };
    q.tasks = add.concat(q.tasks);
    spQSet_(q);
    const r = spRun_('continue', {});
    return { ok: true, from: from, tasks: add.length, run: r.summary || r, state: spMsgBackState_() };
  }
  if (op === 'reset') { spQSet_(null); spProps_().deleteProperty('SP_BAD_METRICS'); return { ok: true, reset: true }; }
  return spRun_(op === 'continue' ? 'continue' : op === 'hourly' ? 'hourly' : 'daily', { force: true });
}

function spJson_(s, dflt) { try { return s ? JSON.parse(s) : dflt; } catch (e) { return dflt; } }


// =====================================================================================
// DỮ LIỆU MỞ APP (bản đầu — app M3 sẽ dùng)
// =====================================================================================
function spBoot_(me, p) {
  // v0.3: bài đăng theo khoảng [from, to] app chọn (mặc định 90 ngày); số liệu trang / quảng cáo trả MỌI ngày đã có (gọn) để app tự lọc + so kỳ trước
  const today = spToday_(), re = /^\d{4}-\d\d-\d\d$/;
  let from = re.test(spS_(p.from)) ? spS_(p.from) : spDayAdd_(today, -90);
  let to = re.test(spS_(p.to)) ? spS_(p.to) : today;
  if (to < from) { const t = to; to = from; from = t; }
  let out = null;
  if (spS_(p.fresh) !== '1') { try { const hit = spBigGet_(spBootKey_(from, to)); if (hit) { out = JSON.parse(hit); out.cached = true; } } catch (e) {} }
  if (!out) out = spBootBuild_(from, to);
  out.admin = !!(me && me.admin);                 // v0.9: cờ riêng từng người, không nằm trong bản đệm chung
  out.ai = spAiState_(me);                        // v1.4: công tắc phân tích bằng Claude
  return out;
}
function spBootKey_(from, to) { return 'spboot_v5_' + from + '_' + to + '_' + spS_(spProps_().getProperty('SP_BOOT_GEN')); }

/** Dựng dữ liệu mở app cho [from, to] + ghi đệm (6 giờ, khoá có thế hệ dữ liệu). Đọc mỗi tab 1 lần. */
function spBootBuild_(from, to) {
  const today = spToday_(), cfg = spCfg_(), P = spProps_();
  const PD = spRead_('PAGE_DAILY');
  const page = PD.map(function (r) { return [spDay_(r[1]), spS_(r[2]), spNum_(r[4]), spNum_(r[5]), spNum_(r[6]), spNum_(r[7]), spNum_(r[8]), spNum_(r[9])]; });
  const cm = {};
  spRead_('COMMENTS_STATS').forEach(function (r) { cm[spS_(r[0])] = [spNum_(r[2]), spNum_(r[3]), spNum_(r[4]), spNum_(r[5])]; });
  const PO = spRead_('POSTS'), b365 = spDayAdd_(today, -365), posts = [], base = [];
  PO.forEach(function (r) {
    const d = r[3] instanceof Date ? Utilities.formatDate(r[3], SP.TZ, 'yyyy-MM-dd HH:mm') : spS_(r[3]), d10 = d.slice(0, 10);
    if (d10 < b365 && (d10 < from || d10 > to)) return;
    const m = spS_(r[5]), md = spJson_(spS_(r[18]), {}) || {};
    if (d10 >= from && d10 <= to) posts.push({ id: spS_(r[0]), pg: spS_(r[1]), d: d, t: spS_(r[4]),
      m: m.slice(0, 2500), u: spS_(r[6]), v: spNum_(r[8]) || spNum_(r[7]), im: spNum_(r[8]), rc: spNum_(r[7]), re: spNum_(r[9]), co: spNum_(r[10]), sh: spNum_(r[11]),
      cl: spNum_(r[12]), vv: spNum_(r[13]), cs: cm[spS_(r[0])] || null, g: spGroup_(m),
      md: { p: md.p || '', t: md.t || '', v: md.v || '', im: md.im || [] },
      ad: spS_(r[19]) === '' ? null : { sp: spNum_(r[19]), re: spNum_(r[20]), im: spNum_(r[21]), cl: spNum_(r[22]), n: spNum_(r[23]), c: spS_(r[24]) } });
    // v0.4: nền so sánh = mọi bài 365 ngày, dạng gọn [id, trang, ngày giờ, loại, lượt xem, cảm xúc, bình luận, chia sẻ, nhấp, xem video, nhóm, QC chi phí, QC tiếp cận, QC kết quả, 400 ký tự đầu]
    if (d10 >= b365) base.push([spS_(r[0]), spS_(r[1]), d, md.t || spS_(r[4]), spNum_(r[8]) || spNum_(r[7]), spNum_(r[9]), spNum_(r[10]), spNum_(r[11]), spNum_(r[12]), spNum_(r[13]),
      spGroup_(m), spNum_(r[19]), spNum_(r[20]), spNum_(r[23]), m.slice(0, 400), spNum_(r[21]), spNum_(r[7])]);   // v1.4.1: [15] = QC hiển thị (tách lượt xem tự nhiên) · v1.7: [16] = người tiếp cận (không trùng, tính từ lúc đăng)
  });
  const ids = {}; posts.forEach(function (x) { ids[x.id] = 1; }); base.forEach(function (x) { ids[x[0]] = 1; });
  const ads = spRead_('ADS')
    .map(function (r) { return [spDay_(r[1]), spS_(r[2]), spS_(r[3]), spS_(r[4]), spNum_(r[5]), spS_(r[6]), spNum_(r[7]), spNum_(r[8]), spNum_(r[9]), spNum_(r[10]), spNum_(r[13]), spS_(r[14]), spS_(r[16])]; });
  // quảng cáo theo tuổi · giới / tỉnh: cộng THEO THÁNG (app cộng các tháng trong khoảng chọn): [yyyy-MM, nhóm, giá trị, chi phí, tiếp cận, hiển thị, nhấp, kết quả]
  const br = {};
  spRead_('ADS_BREAKDOWN').forEach(function (r) {
    const ym = spDay_(r[1]).slice(0, 7);
    if (!ym) return;
    const kd = spCampKind_(r[4]);                  // v1.4: loại chiến dịch (Event / Product / Khác) ⇒ app đánh giá đối tượng theo loại bài
    const k = ym + '|' + spS_(r[5]) + '|' + spS_(r[6]) + '|' + kd;
    const g = br[k] || (br[k] = [ym, spS_(r[5]), spS_(r[6]), 0, 0, 0, 0, 0, kd]);
    g[3] += Number(r[7]) || 0; g[4] += Number(r[8]) || 0; g[5] += Number(r[9]) || 0; g[6] += Number(r[10]) || 0; g[7] += Number(r[11]) || 0;
  });
  const fol = {};
  PD.forEach(function (r) { const n = Number(r[4]); if (n) fol[spS_(r[2])] = n; });
  const last = spJson_(P.getProperty('SP_LAST'), null), q0 = spJson_(P.getProperty('SP_QUICK'), null);
  const sync = { at: last && last.at || '', kind: last && last.kind || '', quick: q0 && q0.at || '' };
  const min = page.reduce(function (m, r) { return r[0] && (!m || r[0] < m) ? r[0] : m; }, '');
  const out = { ok: true, v: SP.VERSION, at: spNow_(), from: from, to: to, min: min, base: base, sync: sync, gen: spS_(P.getProperty('SP_BOOT_GEN')), pages: cfg.pages, fol: fol, page: page, posts: posts, ads: ads,
    br: Object.keys(br).map(function (k) { return br[k]; }), lab: spLabMap_(ids),
    warn: last && last.errors && last.errors.length ? last.errors.map(function (e) { return spRedact_(e); }).slice(0, 5) : [] };
  try { spBigPut_(spBootKey_(from, to), JSON.stringify(out), SP.BOOT_TTL); } catch (e) {}
  return out;
}

/** v0.9: số liệu vừa đổi ⇒ đổi thế hệ + dựng sẵn bản đệm của khoảng app mở mặc định (90 ngày tới hôm nay) để lần mở app sau nhanh. */
function spAfterChange_(why) {
  const P = spProps_();
  try { P.setProperty('SP_BOOT_GEN', String(Date.now())); } catch (e) {}
  try { spAlertScan_(); } catch (e) { spLog_('alert', 'Lỗi', spMsg_(e)); }
  try { const t = spToday_(); spBootBuild_(spDayAdd_(t, -89), t); } catch (e) { spLog_('warm', 'Lỗi', spMsg_(e)); }
}

/** Nhóm bài tạm theo từ khoá (Claude gắn nhãn sẽ thay ở mốc sau): sp = Sản phẩm · ev = Sự kiện & đào tạo · kh = Khác. */
const SP_EV_RE = /(hội thảo|hội nghị|workshop|webinar|seminar|sự kiện|triển lãm|khoá học|khóa học|đào tạo|hands[- ]?on|livestream|đăng ký tham dự|báo cáo viên|lớp học|symposium|congress|chuyên đề|tập huấn)/i;
const SP_SP_RE = /(jizai|trâm|k-?file|h-?file|mũi khoan|dia-?burs|carbide|composite|bond|tẩy trắng|bleach|ipr|dao |dao phẫu|chỉ khâu|suture|eyeless|manipler|kìm|móc mở|sản phẩm|ưu đãi|khuyến mãi|kim khâu)/i;
function spGroup_(m) { m = spS_(m); if (SP_EV_RE.test(m)) return 'ev'; if (SP_SP_RE.test(m)) return 'sp'; return 'kh'; }
/** v1.4: loại chiến dịch theo tên (cách đặt tên MMH "d.m.yyyy - Event|Product - …"), GIỐNG app ▸ campKind. */
function spCampKind_(n) { n = spS_(n); return /\bevent\b|sự kiện|workshop|hội thảo|webinar/i.test(n) ? 'Event' : /\bproduct\b|sản phẩm/i.test(n) ? 'Product' : 'Khác'; }

/** Đệm chuỗi lớn: chia mảnh ≤ 90.000 ký tự (giới hạn 100 KB / khoá của CacheService). */
function spBigPut_(key, s, ttl) {
  const c = CacheService.getScriptCache(), n = Math.ceil(s.length / 90000), o = {};
  for (let i = 0; i < n; i++) o[key + '_' + i] = s.slice(i * 90000, (i + 1) * 90000);
  o[key] = JSON.stringify({ n: n, len: s.length });
  if (c.putAll) c.putAll(o, ttl); else Object.keys(o).forEach(function (k) { c.put(k, o[k], ttl); });
}
function spBigGet_(key) {
  const c = CacheService.getScriptCache(), h = spJson_(c.get(key), null);
  if (!h || !h.n) return null;
  let s = '';
  for (let i = 0; i < h.n; i++) { const part = c.get(key + '_' + i); if (part === null || part === undefined) return null; s += part; }
  return s.length === h.len ? s : null;
}


// =====================================================================================
// v0.4 · GẦN THỜI GIAN THỰC
// =====================================================================================
/** Thế hệ dữ liệu (đổi sau mỗi lượt lấy số liệu) — app hỏi mỗi phút, khác bản đang có ⇒ tải lại spBoot. */
function spGen_(me) {
  const P = spProps_(), last = spJson_(P.getProperty('SP_LAST'), null), q = spJson_(P.getProperty('SP_QUICK'), null);
  const out = { ok: true, gen: spS_(P.getProperty('SP_BOOT_GEN')), at: last && last.at || '', quick: q && q.at || '' };
  out.al = spAlertsFor_(me);   // v0.9: cảnh báo đang mở (nhỏ, đọc từ Script Property)
  out.ai = spAiState_(me);     // v1.4: công tắc phân tích bằng Claude
  return out;
}

/** Lịch 15 phút (06–22h): bài 3 ngày gần nhất + quảng cáo hôm nay. */
function spQuick() {
  const h = Number(Utilities.formatDate(new Date(), SP.TZ, 'H'));
  if (h < 6 || h > 22) return { ok: true, skip: 'ngoài giờ' };
  return spQuickRun_('lịch 15 phút', 120000);
}

/** Người dùng bấm "Lấy bài mới ngay": ≤ 1 lần / 60 giây cho cả hệ thống (lượt vừa chạy ⇒ trả kết quả lượt đó). */
function spFresh_(me) {
  const c = CacheService.getScriptCache();
  if (c.get('sp_fresh')) return { ok: true, recent: true, gen: spS_(spProps_().getProperty('SP_BOOT_GEN')) };
  c.put('sp_fresh', '1', 60);
  const r = spQuickRun_('bấm tay · ' + (me && me.pic || ''), 25000);
  r.gen = spS_(spProps_().getProperty('SP_BOOT_GEN'));
  return r;
}

/** Chạy thẳng (không qua hàng chờ của lượt ngày / lấy bù): bài 3 ngày mỗi trang + quảng cáo hôm nay. */
function spQuickRun_(who, budget) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return { ok: true, busy: true, note: 'Máy chủ đang lấy số liệu (lượt khác), dữ liệu sẽ có sau ít phút.' };
  const t0 = Date.now(), deadline = t0 + budget, cfg = spCfg_(), rows = {}, errs = [];
  SP_CALLS_ = 0; SP_CHG_ = 0;
  try {
    spBook_();
    const tasks = [];
    Object.keys(cfg.pages).forEach(function (id) { tasks.push({ t: 'posts', id: id, days: 3 }); });
    cfg.ads.forEach(function (a) { tasks.push({ t: 'ads', id: a, live: 1, back: 2 }); });
    Object.keys(cfg.pages).forEach(function (id) { tasks.push({ t: 'msgs', id: id }); });   // v0.5: tin nhắn mới
    if (budget >= 60000 && (spAiOn_() || spBotOn_())) tasks.push({ t: 'msgAi', max: 16 });                    // v0.7: Claude phân tích ngay ≤ 16 cuộc trò chuyện (v1.4: chỉ khi bật)
    if (budget >= 60000 && (spAiOn_() || spBotOn_())) tasks.push({ t: 'postAi', max: 15 });                   // v0.9: Claude gắn nhãn bài mới (v1.4: chỉ khi bật)
    for (let i = 0; i < tasks.length; i++) {
      if (Date.now() > deadline - 4000) { errs.push('Hết giờ, còn ' + (tasks.length - i) + ' việc (lượt 15 phút sau làm tiếp)'); break; }
      let res;
      try { res = spTask_(tasks[i], deadline); } catch (e) { res = { error: spMsg_(e) }; }
      if (res && res.rows) Object.keys(res.rows).forEach(function (k) { rows[k] = (rows[k] || 0) + res.rows[k]; });
      if (res && res.error) errs.push(tasks[i].t + ' ' + tasks[i].id + ': ' + spRedact_(res.error));
    }
  } catch (e) { errs.push(spRedact_(spMsg_(e))); }
  finally {
    const sum = { at: spNow_(), who: who, rows: rows, chg: SP_CHG_, errors: errs, calls: SP_CALLS_, sec: Math.round((Date.now() - t0) / 1000) };
    try { spProps_().setProperty('SP_QUICK', JSON.stringify(sum)); } catch (e) {}
    lock.releaseLock();
    if (SP_CHG_ > 0 || !spProps_().getProperty('SP_BOOT_GEN')) spAfterChange_('quick');   // v0.9: chỉ đổi thế hệ khi số liệu thật sự đổi
    else { try { spAlertScan_(); } catch (e) {} }                                         // cảnh báo theo thời gian (khách chờ > 2 giờ) vẫn quét
    return { ok: !errs.length || !!Object.keys(rows).length, summary: sum };
  }
}

/** Cài lịch còn thiếu (spQuick mới có ở v0.4) — gọi khi app mở, ≤ 1 lần / 6 giờ. */
function spTrigTick_() {
  try {
    const c = CacheService.getScriptCache();
    if (c.get('sp_trig')) return;
    c.put('sp_trig', '1', 21600);
    spEnsureTriggers_();
  } catch (e) {}
}

/** v0.4: quảng cáo cả khoảng [from, to] gọi thẳng Meta (level campaign + account, không chia ngày) ⇒ tiếp cận / tần suất / MIR đúng như Ads Manager.
 *  MIR = Kết quả ÷ Tiếp cận (định nghĩa KPI MMH C17-01 / C17-02, MKT_AdsImport.gs). Đệm 20 phút / khoảng + thế hệ dữ liệu. */
function spAdSum_(p) {
  const re = /^\d{4}-\d\d-\d\d$/, today = spToday_();
  let from = re.test(spS_(p.from)) ? spS_(p.from) : spDayAdd_(today, -27), to = re.test(spS_(p.to)) ? spS_(p.to) : today;
  if (to > today) to = today;
  if (from > to) return { ok: true, from: from, to: to, camps: [], acct: [] };
  const key = 'spad_' + from + '_' + to + '_' + spS_(spProps_().getProperty('SP_BOOT_GEN')).slice(-6);
  const c = CacheService.getScriptCache();
  try { const hit = c.get(key); if (hit) return JSON.parse(hit); } catch (e) {}
  const cfg = spCfg_(), tok = spUserToken_(), range = JSON.stringify({ since: from, until: to }), camps = [], acct = [], errs = [];
  const F = 'campaign_id,campaign_name,objective,spend,reach,impressions,frequency,clicks,actions,cost_per_action_type,account_currency';
  cfg.ads.forEach(function (a) {
    const r = spGraphAll_('act_' + a + '/insights', { level: 'campaign', time_range: range, fields: F, limit: 200 }, tok, 500);
    if (r.error && !r.data.length) { errs.push(a + ': ' + r.error.message); return; }
    r.data.forEach(function (x) {
      const res = spAdResult_(x.actions, x.cost_per_action_type);
      camps.push({ acct: a, id: x.campaign_id, name: x.campaign_name || '', obj: x.objective || '', sp: spNum_(x.spend), re: spNum_(x.reach), im: spNum_(x.impressions),
        fq: spNum_(x.frequency), cl: spNum_(x.clicks), n: spNum_(res.n), type: res.type, cur: x.account_currency || '' });
    });
    const t = spGraph_('act_' + a + '/insights', { level: 'account', time_range: range, fields: 'spend,reach,impressions,frequency,clicks,actions' }, tok);
    if (t && t.data && t.data[0]) { const x = t.data[0], res = spAdResult_(x.actions, null);
      acct.push({ acct: a, sp: spNum_(x.spend), re: spNum_(x.reach), im: spNum_(x.impressions), fq: spNum_(x.frequency), cl: spNum_(x.clicks), n: spNum_(res.n) }); }
  });
  const out = { ok: !errs.length || camps.length > 0, from: from, to: to, camps: camps, acct: acct, error: errs.map(spRedact_).join(' | ') };
  try { if (out.ok) c.put(key, JSON.stringify(out), 3600); } catch (e) {}
  return out;
}
