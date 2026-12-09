# Cách lấy dữ liệu Facebook cho FB Pulse

## Định dạng chuẩn (`research/fb/posts.jsonl`, mỗi dòng 1 bài)
```json
{"post_url":"https://www.facebook.com/…/posts/…","page":"Nha khoa ABC","page_url":"https://www.facebook.com/nhakhoaabc",
 "time":"2026-11-20T09:15:00+07:00","text":"…","type":"photo|video|reel|text|link|album",
 "reactions":120,"comments":14,"shares":3,"views":null,"media":2,"via":"apify|browser|import","collected_at":"2026-12-08T10:00:00+07:00"}
```
`ingest` nhận cả kiểu Apify (`url, time, text, likes, comments, shares, pageName, facebookUrl, viewsCount…`) và kiểu trên; trùng `post_url` ⇒ giữ bản lấy sau (số tương tác mới hơn).
Nguồn trong `sources.csv` được khớp theo `page_url` (bỏ `www.`, `m.`, dấu `/` cuối, tham số) để gắn `loai_nguon` / `chuyen_khoa`.

## A. Apify (khuyến nghị để quét nhiều trang)
- Actor `apify/facebook-posts-scraper`: đọc trang công khai KHÔNG cần đăng nhập, trả số reaction / bình luận / chia sẻ / lượt xem video.
- Chi phí tham khảo: vài USD / 1.000 bài; gói miễn phí có ~5 USD tín dụng / tháng (đủ ~1.000–2.000 bài). 100 trang × 30 ngày ≈ 1.000–3.000 bài.
- Khoá: người dùng tạo tài khoản Apify ▸ Settings ▸ API & Integrations ▸ Personal API token. Trong phiên Claude cloud: `request_credential` host `api.apify.com`, kiểu bearer — proxy tự gắn khoá. Ở máy khác: biến môi trường `APIFY_TOKEN`.
- Lệnh: `fb_pulse.py apify --spec nha --days 30 [--max-per-page 60] [--only "url1,url2"]` ⇒ chạy actor (chờ tới 20 phút), lưu `raw/apify_<ngày>.jsonl`, tự `ingest`.
- Muốn chạy định kỳ: workflow GitHub Actions gọi cùng lệnh, secret `APIFY_TOKEN` (chưa làm — hỏi người dùng trước).

## B. Trình duyệt của người dùng (miễn phí, chậm)
Cần máy người dùng gắn vào phiên (Claude in Chrome hoặc trình duyệt của app Claude desktop), Facebook đã đăng nhập sẵn bằng tài khoản của họ (tài khoản riêng cho nghiên cứu như tài liệu mục 3.1 — không dùng tài khoản quản trị trang MANI).
1. Lấy danh sách: `sources.csv`, `trang_thai = theo_doi`, đúng chuyên khoa, xếp `muc_do_uu_tien` tăng dần, ≤ 40 trang / phiên.
2. Mỗi trang: mở `url` ▸ tab Bài viết ▸ cuộn tới khi gặp bài cũ hơn mốc ngày ▸ đọc chữ trang. Với mỗi bài: link bài (mở "…" ▸ Sao chép liên kết hoặc link ở mốc thời gian), ngày giờ, nội dung (≤ 1.500 ký tự), số cảm xúc / bình luận / chia sẻ / lượt xem nếu có, loại (ảnh / video / reel).
3. Ghi mỗi bài 1 dòng JSON (định dạng chuẩn, `via:"browser"`) vào `research/fb/raw/browser_<yyyymmdd>.jsonl`.
4. Nghỉ 20–60 giây trước trang kế. Checkpoint / "Bạn đang dùng tính năng quá nhanh" / yêu cầu đăng nhập lại ⇒ dừng ngay, báo người dùng.
5. Xong ⇒ `fb_pulse.py ingest research/fb/raw/browser_<ngày>.jsonl`.
Nhóm công khai: chỉ đọc bài trong nhóm đã là thành viên hoặc nhóm công khai; không tự bấm tham gia nhóm.

## C. Người dùng gửi file
JSON / JSONL / CSV có các cột gần giống định dạng chuẩn (tên cột tiếng Anh của Apify, hoặc `link, ngay, noi_dung, cam_xuc, binh_luan, chia_se`) ⇒ `ingest <file>`.

## D. Meta Graph API (chính thức, dài hạn)
Tính năng "Page Public Content Access" cho app Meta của MMH (app đang dùng ở backend `social`) — cần xác minh doanh nghiệp + Meta duyệt app. Có rồi thì `GET /{page-id}/posts?fields=message,created_time,permalink_url,reactions.summary(1),comments.summary(1),shares` cho từng trang trong `sources.csv`.
