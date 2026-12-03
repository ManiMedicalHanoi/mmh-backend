# MMH Social Pulse — PLAN v0.2 + CHECKLIST (đã duyệt)

Bước 3 · PLAN (AI viết ⇒ Claude tự soát) · Bước 4 · CHECKLIST (AI ⇒ **PO / QA duyệt**) · 03/12/2026
Dựa trên SPEC v0.3.

---

# PHẦN A · PLAN

## A1. Thành phần và nơi đặt code

| Thành phần | Nơi đặt | Ghi chú |
|---|---|---|
| Máy chủ | Backend mới **`social`** trong kho riêng tư `mmh-backend` (dự án Apps Script độc lập, có web app) | Deploy tự động như các backend khác. Lần đầu chủ script mở trình soạn, chạy 1 hàm để cấp quyền |
| Kho dữ liệu | Google Sheet "MMH Social Pulse" trong Drive của MMH | Máy chủ tự tạo tab lần đầu |
| App | Kho mới **`ManiMedicalHanoi/MMH-Social-Pulse`** (công khai, GitHub Pages miễn phí) | Chỉ chứa giao diện, không có dữ liệu thật. **Cần PO đồng ý tạo kho** (checklist C-12) |
| Tiện ích "Lưu vào MMH" | Thư mục `tien-ich/` trong kho app, cài bằng Load unpacked | Theo mẫu tiện ích "MMH Tải hồ sơ thầu" đang dùng |
| Đăng nhập | Phiên Training Hub `mmh_tk` (email công ty) | Máy chủ kiểm chữ ký phiên như Report Hub / CRM |
| Email sáng | Hàng chờ email tự động `mmhAutoMail_` ⇒ hộp thư **mmh.notify** ⇒ nhân sự phòng Marketing (lấy theo RH_Users) | Đã có, miễn phí |

## A2. Lịch chạy (trigger Apps Script)

| Giờ | Việc |
|---|---|
| 05:30 mỗi ngày | Lấy số liệu trang (Page Insights) + quảng cáo (Ads Insights) ngày hôm trước, lấy bù 3 ngày gần nhất (Meta hay cập nhật trễ) |
| Mỗi giờ 07:00–22:00 | Lấy bài mới + số tương tác của 2 trang MANI; đếm bình luận chưa trả lời; gom bài cần phân tích ⇒ gọi Claude theo lô |
| 06:30 mỗi ngày | Claude viết bản tin sáng ⇒ lưu tab `DIGESTS` ⇒ email |
| 06:00 thứ Hai | Claude viết báo cáo tuần ⇒ lưu tab `DIGESTS` (xem trong app) |
| Khi có bài lưu mới | Đưa vào hàng chờ phân tích của lượt mỗi giờ gần nhất |

Mỗi lượt tự dừng ở 4,5 phút (giới hạn 6 phút của Apps Script) và làm tiếp ở lượt sau.

## A3. Meta API (chỉ đọc)

- Khoá: System User, quyền `pages_show_list`, `pages_read_engagement`, `pages_read_user_content` (đọc bình luận), `read_insights`, `ads_read`, `business_management`.
- Trang: `/{page-id}/insights` (chỉ số người theo dõi, người xem, tương tác theo ngày) · `/{page-id}/posts` + insights từng bài · `/{post-id}/comments` (chữ bình luận + đã trả lời chưa).
- Quảng cáo: `/act_{id}/insights` cấp chiến dịch, thêm breakdown tuổi · giới · tỉnh.
- **Tên chỉ số Page Insights chốt khi có khoá thật** (Meta đổi tên nhiều chỉ số năm 2025). Máy chủ ghi phiên bản API vào mỗi dòng dữ liệu.

## A4. Claude tự phân tích

- **Mô hình:** `claude-haiku-5-5`, gọi thẳng HTTP từ Apps Script (không có SDK cho Apps Script), độ sâu suy nghĩ `low` cho gắn nhãn và `medium` cho bản tin.
- **Đầu ra cố định** bằng structured outputs (JSON schema):
  `loai` (Khuyến mãi · Sản phẩm · Sự kiện · Ca lâm sàng · Đào tạo · Hoạt động BV · Khác) · `san_pham[]` (theo danh mục MMH) · `uu_dai` · `nguon` · `cam_xuc` {tích cực, trung tính, tiêu cực} · `tom_tat` · `y_nghia_MANI` · `muc_quan_trong` 1–3 · `nhac_MANI` có / không.
- **Lô:** tối đa 15 bài / lượt gọi. Phần hướng dẫn cố định (danh mục sản phẩm MMH, tên chuẩn, quy tắc gắn nhãn) để đầu câu lệnh để tận dụng bộ nhớ đệm.
- **Không gửi** tên / ảnh đại diện người bình luận; chỉ gửi chữ bình luận.
- Kết quả bị từ chối hoặc JSON lỗi ⇒ bỏ qua bài đó, thử lại lượt sau (tối đa 3 lần), ghi `LOG`.
- **Chi phí:** đọc số token trong mỗi phản hồi, cộng dồn theo tháng. Chạm 80% trần riêng 3 USD ⇒ chỉ phân tích bài thị trường + bài MANI có tương tác cao; chạm 100% ⇒ dừng tới tháng sau.
- Nhãn người dùng sửa tay: không bị ghi đè, được đưa vào câu lệnh làm ví dụ cho lần sau.

## A5. Lưu bài thị trường

- **Tiện ích trình duyệt:** người dùng mở bài trên Facebook hoặc Thư viện quảng cáo ⇒ bấm "Lưu vào MMH" ⇒ tiện ích đọc **đúng bài đang mở**: link, tên trang, chữ, số tương tác đang hiện, ảnh chụp vùng bài ⇒ gửi máy chủ. Tiện ích **không** tự cuộn, không tự mở trang, không chạy nền.
- **Trong app (điện thoại):** dán link + chép nội dung + chọn trang nguồn + đính ảnh chụp màn hình (tuỳ chọn).
- Trùng link ⇒ cập nhật số tương tác, không thêm dòng mới.

## A6. Tab Google Sheet

| Tab | Mỗi dòng là | Cột chính |
|---|---|---|
| `PAGE_DAILY` | 1 trang × 1 ngày | ngày, trang, theo dõi, mới, bỏ, người xem, tương tác, phiên bản API |
| `POSTS` | 1 bài MANI | id, trang, ngày, loại, chữ, người xem, cảm xúc, bình luận, chia sẻ, nhấp, xem video, có quảng cáo |
| `COMMENTS_STATS` | 1 bài | tổng bình luận, chưa trả lời, chưa trả lời > 24 giờ, thời gian trả lời trung bình (không lưu tên) |
| `ADS` / `ADS_BREAKDOWN` | 1 chiến dịch × 1 ngày / × nhóm tuổi · giới · tỉnh | chi phí, tiếp cận, hiển thị, nhấp, kết quả |
| `WATCHLIST` | 1 trang theo dõi | tên, link, loại (đối thủ / BV / KOL / hiệp hội), nhóm (nha / nhãn khoa) |
| `MARKET_POSTS` | 1 bài / quảng cáo đã lưu | link, trang, ngày, chữ, ảnh (link Drive), số tương tác, người lưu, là quảng cáo, ngày bắt đầu chạy |
| `AI_LABELS` | 1 bài | các trường Claude trả về, sửa tay, lần chạy, token |
| `DIGESTS` | 1 bản tin / báo cáo | loại, kỳ, nội dung, đã gửi email |
| `LOG` | 1 lượt chạy | giờ, việc, kết quả, lỗi |

## A7. Lệnh máy chủ (app gọi)

`spBoot` (dữ liệu mở app, đệm 10 phút) · `spPosts` · `spMarket` · `spSave` (lưu bài thị trường) · `spLabelFix` (sửa nhãn) · `spWatch` (sửa danh sách trang, Admin) · `spDigest` (bản tin / báo cáo) · `spSetup` (Admin dán khoá Meta, khoá Claude) · `spDiag` (chẩn đoán, chỉ đọc).
Mọi lệnh cần phiên email công ty; lệnh ghi có `rid` chống gửi trùng.

## A8. Kiểm thử (bước 7)

- **Máy chủ:** bộ giả lập Node (Sheet giả + phản hồi Meta giả + phản hồi Claude giả) chạy mọi lệnh và mọi trigger.
- **App:** Playwright + máy chủ giả, kiểm từng màn hình trên máy tính và điện thoại.
- **Chất lượng Claude ("bài chấm thử")**: sau M1, Claude tự lấy 50 bài thật (bài MANI + bài thị trường đã lưu, đủ các loại) và gắn nhãn. App có màn **Chấm nhãn**: người chấm xem từng bài, bấm Đúng / Sai (sai thì chọn nhãn đúng). Đạt khi ≥ 90% Đúng ⇒ mới bật chạy tự động. Mất khoảng 20 phút.
- Bộ test được khoá trước khi viết code (bước 7 trước bước 8).

## A9. Mốc giao

| Mốc | Nội dung | Cần trước |
|---|---|---|
| M1 | Máy chủ lấy số trang MANI + quảng cáo vào Sheet | Khoá System User (C-09) |
| M2 | Claude gắn nhãn + bản tin sáng qua email | Chấm thử 50 bài đạt ≥ 90% (C-10) |
| M3 | App: 8 màn hình theo bản demo (bỏ khung chat) | Kho app (C-12) |
| M4 | Tiện ích "Lưu vào MMH" + ô dán link | M3 |

## A10. Claude tự soát kế hoạch (vai Tech lead)

| Điểm soát | Kết quả |
|---|---|
| Mọi chức năng F1–F9 có nguồn dữ liệu và lệnh máy chủ | Đạt |
| Chỉ dùng công cụ miễn phí / đã có (trừ Claude trong trần 3 USD) | Đạt |
| Không có bước nào tự lướt Facebook | Đạt (tiện ích chỉ đọc bài người dùng đang mở) |
| Khoá chỉ ở máy chủ | Đạt |
| Giới hạn Apps Script (6 phút / lượt, 20.000 lệnh UrlFetch / ngày) | Đạt: ước tính < 500 lệnh / ngày, lượt tự cắt ở 4,5 phút |
| Rủi ro còn lại | Tên chỉ số Page Insights chưa chốt được cho tới khi có khoá thật · F3 cần quyền đọc bình luận (`pages_read_user_content`) — nếu Meta không cấp cho System User thì F3 chỉ còn số đếm |

---

# PHẦN B · CHECKLIST (bước 4 · PO / QA duyệt)

Tích ✓ nếu đồng ý, ghi chú nếu cần sửa.

| # | Điểm cần soát | Trạng thái | PO / QA |
|---|---|---|---|
| C-01 | Mục tiêu và người dùng đúng ý | Đủ | ✓ |
| C-02 | 9 chức năng F1–F9 đủ, không thiếu việc quan trọng | Đủ | ✓ |
| C-03 | Mỗi chức năng có tiêu chí đạt đo được | Đủ | ✓ |
| C-04 | Ngoài phạm vi (không bot, không trang cá nhân, không chatbot, không công cụ trả phí) | Đủ | ✓ |
| C-05 | Claude Haiku 5.5, trần riêng 3 USD / tháng | Đủ | ✓ |
| C-06 | Lưu bài: tiện ích + ô dán link | Đủ | ✓ |
| C-07 | Tóm tắt: trong app + email 06:30; báo cáo tuần chỉ trong app | Đủ | ✓ |
| C-08 | Người nhận email sáng | **Chỉ nhân sự phòng Marketing**, gửi từ mmh.notify | ✓ |
| C-09 | Admin 2 trang + tài khoản quảng cáo | **Tài khoản mmh.product** (Claude gửi hướng dẫn tạo khoá ở bước 8) | ✓ |
| C-10 | Bài chấm thử chất lượng Claude | Claude tự chọn 50 bài thật + gắn nhãn; PO bấm Đúng / Sai trên app (≈ 20 phút) | **Chờ PO xác nhận cách làm mới** |
| C-11 | Danh sách trang theo dõi (đối thủ, BV, KOL, hiệp hội) | **Chờ Marketing** (bắt đầu M1–M3 trước được) | Chờ |
| C-12 | Tạo kho `MMH-Social-Pulse` | PO đồng ý; **PO tạo kho trên GitHub** (phiên Claude không có quyền tạo kho trong tổ chức) | ✓ (chờ tạo) |
| C-13 | Instagram của MANI | Chưa làm ở bản đầu | ✓ |
| C-14 | Ai được xem app | **Mọi nhân sự có email công ty** | ✓ |
