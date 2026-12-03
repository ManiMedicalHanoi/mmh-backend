# MMH Social Pulse — SPEC v0.3

Bước 1 · SPECIFY (AI viết ⇒ PO duyệt) · 03/12/2026
Trạng thái: **đã làm rõ + checklist đã duyệt (03/12/2026)** · còn chờ danh sách trang theo dõi (Marketing)

---

## 1. Mục tiêu

Một app nội bộ giúp Marketing và quản lý MMH:

1. **Theo dõi 2 trang của MANI** (MANI Dental, MANI Ophthalmic): bài đăng, người theo dõi, tương tác, quảng cáo Meta.
2. **Nghiên cứu thị trường qua Facebook**: bài đăng và quảng cáo của đối thủ, bệnh viện, trang công khai của bác sĩ (KOL), hiệp hội.
3. **Claude tự phân tích và tự tóm tắt**: không cần ai hỏi. Dữ liệu mới về ⇒ Claude đọc, gắn nhãn, viết tóm tắt và "ý nghĩa với MANI" ⇒ người dùng mở app hoặc email là thấy ngay.

## 2. Người dùng

| Vai | Làm gì trong app |
|---|---|
| Marketing | Xem mọi màn hình, lưu bài thị trường, xử lý cảnh báo (bình luận chưa trả lời, quảng cáo tần suất cao) |
| Product | Xem thị trường, đối thủ, sản phẩm đối thủ đang đẩy |
| Sales | Xem tab Bệnh viện & KOL (cơ hội), nhận việc chuyển sang Report Hub |
| HOD, Giám đốc | Xem tổng quan, nhận báo cáo tuần |
| Admin | Cài đặt nguồn, danh sách trang theo dõi, khoá API |

**Mọi nhân sự có email công ty đều xem được app** (phiên Training Hub `mmh_tk`, như Report Hub và CRM). Email bản tin sáng chỉ gửi nhân sự phòng Marketing.

## 3. Chức năng

| Mã | Chức năng | Nguồn dữ liệu | Tiêu chí đạt |
|---|---|---|---|
| F1 | Chỉ số 2 trang MANI: người theo dõi (mới / bỏ), người xem, tương tác, tỷ lệ tương tác, theo ngày | Meta Graph API · Page Insights | Số liệu khớp Meta Business Suite (lệch ≤ 2%), cập nhật trước 07:00 mỗi ngày |
| F2 | Bài đăng của MANI: người xem, cảm xúc, bình luận, chia sẻ, nhấp link, xem video; so với trung bình cùng nhóm | Graph API · post insights | Mọi bài 90 ngày gần nhất có đủ chỉ số |
| F3 | Bình luận trên trang MANI: chưa trả lời, thời gian trả lời, cảm xúc | Graph API · comments | Bình luận chưa trả lời > 24 giờ hiện trong mục Cần chú ý |
| F4 | Quảng cáo Meta của MMH: chi phí, tiếp cận, tần suất, CPM, CTR, kết quả, chi phí / kết quả; theo tuổi, giới, tỉnh | Marketing API · Ads Insights | Chiến dịch tần suất > 3 tự gắn cảnh báo |
| F5 | Lưu bài thị trường: bài đăng, quảng cáo của trang khác | Người dùng lưu (xem mục 10, câu 2) + Thư viện quảng cáo Meta | Lưu 1 bài ≤ 10 giây; quảng cáo đã tắt vẫn còn trong app |
| F6 | **Claude tự phân tích từng bài**: loại bài, sản phẩm, ưu đãi, nguồn (đối thủ / BV / KOL), cảm xúc bình luận, tóm tắt 1–2 câu, ý nghĩa với MANI, mức quan trọng | Claude API, chạy tự động | Bài mới được phân tích trong ≤ 1 giờ; người kiểm tra thấy đúng ≥ 90% trên 50 bài mẫu |
| F7 | **Tóm tắt tự động**: bản tin sáng hằng ngày (trong app + **email 06:30 từ mmh.notify tới nhân sự Marketing**), báo cáo tuần sáng thứ Hai (trong app), bài quan trọng (đối thủ khuyến mãi, nhắc MANI tiêu cực, bệnh viện có nhu cầu mới) đưa lên đầu bản tin và gắn nhãn đỏ trong app | Claude API | Không cần bấm hay hỏi gì; mọi nhận định có link bài gốc |
| F8 | Hồ sơ đối thủ, bệnh viện, KOL; xu hướng chủ đề; khoảng trống nội dung của MANI | Tổng hợp từ F2, F5, F6 | Cập nhật sau mỗi lượt phân tích |
| F9 | Chuyển việc: "Tạo việc cho Sales / Marketing" ⇒ Report Hub | Report Hub (có sẵn) | Việc hiện trên Report Hub của người được giao |

**Bỏ so với bản demo:** khung "Hỏi Claude" dạng chat (theo yêu cầu, Claude chỉ tự tóm tắt).

## 4. Ngoài phạm vi

- Thu thập tự động (scraping, bot tự lướt Facebook): Meta cấm, dễ bị khoá trang và tài khoản quảng cáo.
- Trang cá nhân riêng tư của khách hàng: dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP).
- Chi phí, tiếp cận, nhắm mục tiêu quảng cáo của đối thủ: Meta không công bố.
- Công cụ trả phí (Fanpage Karma, Socialinsider…).
- Chatbot hỏi đáp.

## 5. Ràng buộc

**Miễn phí.** Chỉ dùng hệ thống miễn phí hoặc đã có. Ngoại lệ duy nhất là Claude API: dùng khoá đã có của MMH, trong hạn mức chi phí tháng (xem mục 10, câu 1).

**An toàn, không bị chặn:**
- Chỉ dùng API chính thức của Meta, khoá **System User chỉ đọc**. Khoá này không hết hạn, không gắn với tài khoản cá nhân, nên nghỉ việc / đổi mật khẩu không làm mất kết nối.
- Không chạy bot trên Facebook ⇒ không có lý do để Meta chặn.
- Khoá Meta và khoá Claude chỉ nằm ở máy chủ (Script Properties), không có trong code, không gửi qua chat.
- Dữ liệu ở Google Sheet của MMH. App công khai trên GitHub Pages chỉ chứa giao diện; dữ liệu chỉ trả về khi có phiên email công ty.
- Gửi Claude chỉ nội dung bài đăng công khai và số liệu trang MANI. Không gửi tên, số điện thoại người bình luận.

**Kỹ thuật:** theo cách làm của mmh-backend (sửa code ⇒ PR ⇒ tự deploy), giao diện tiếng Việt.

## 6. Kiến trúc miễn phí (đề xuất, chốt ở bước 3 · PLAN)

| Thành phần | Công cụ | Chi phí |
|---|---|---|
| Lấy số trang MANI, quảng cáo | Meta Graph API + Marketing API | Miễn phí |
| Quảng cáo đối thủ | Thư viện quảng cáo Meta (xem trên web, lưu vào app) | Miễn phí |
| Máy chủ, lịch chạy | Google Apps Script (backend mới `social` trong mmh-backend), trigger mỗi giờ / mỗi sáng | Miễn phí |
| Kho dữ liệu | Google Sheet "MMH Social Pulse" | Miễn phí |
| App | GitHub Pages, đăng nhập Training Hub | Miễn phí |
| Lưu bài thị trường | Tiện ích trình duyệt (giống tiện ích "MMH Tải hồ sơ thầu") hoặc ô dán link trong app | Miễn phí |
| Phân tích, tóm tắt | Claude API · **Claude Haiku 5.5**, gọi theo lô từ Apps Script | Dưới 1 USD/tháng, đặt trần riêng 3 USD/tháng |
| Thông báo | Email sáng từ hộp thư hệ thống mmh.notify | Miễn phí |

## 7. Dữ liệu (tab Google Sheet)

`PAGE_DAILY` · `POSTS` · `COMMENTS_STATS` (chỉ số đếm, không lưu tên) · `ADS` · `ADS_BREAKDOWN` · `WATCHLIST` (trang theo dõi) · `MARKET_POSTS` (bài thị trường đã lưu) · `AI_LABELS` (kết quả Claude từng bài) · `DIGESTS` (bản tin ngày, báo cáo tuần) · `LOG`

## 8. Claude tự chạy như thế nào

1. **Mỗi giờ:** bài mới (của MANI, hoặc vừa được lưu) ⇒ Claude trả về JSON cố định: `loai, san_pham[], uu_dai, nguon, cam_xuc, tom_tat, y_nghia_MANI, muc_quan_trong 1–3` ⇒ ghi `AI_LABELS`. Bài mức 3 ⇒ cảnh báo ngay.
2. **06:30 mỗi ngày:** gom mọi bài và số liệu 24 giờ ⇒ bản tin sáng (5–7 ý, mỗi ý có link bài gốc).
3. **06:00 thứ Hai:** báo cáo tuần (tóm tắt, trang MANI, đối thủ, bệnh viện & KOL, việc đề xuất).
4. Claude **chỉ dùng dữ liệu đã thu thập**, không tự thêm số liệu. Nhận định về sản phẩm MANI phải khớp tên chuẩn (mmh-term-translator).

## 9. Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Meta đổi tên / bỏ chỉ số trang | Máy chủ ghi phiên bản API; số liệu cũ và mới không trộn |
| Ít người lưu bài thị trường ⇒ thiếu dữ liệu | Danh sách trang theo dõi + nhắc lưu bài hằng tuần; đếm số bài đã lưu theo người |
| Claude gắn nhãn sai | Người dùng sửa nhãn trong app; nhãn sửa tay không bị ghi đè; dùng làm ví dụ cho lần sau |
| Vượt hạn mức chi phí Claude | Đếm chi phí từng lượt, chạm 80% hạn mức thì chỉ phân tích bài mức quan trọng cao |

## 10. Đã làm rõ (bước 2 · CLARIFY)

| # | Câu hỏi | Trả lời của PO |
|---|---|---|
| 1 | Mô hình Claude | **Claude Haiku 5.5** (dưới 1 USD/tháng) |
| 2 | Cách lưu bài thị trường | **Cả hai**: tiện ích trình duyệt (máy tính) + ô dán link trong app (điện thoại) |
| 3 | Nhận tóm tắt ở đâu | **Trong app + email sáng hằng ngày** (không dùng chuông Nhắc tôi; báo cáo tuần xem trong app) |
| 4 | Vai trong luồng | **PO: anh/chị · Tech lead: Claude tự soát · QA: anh/chị** |
| 5 | Danh sách trang theo dõi | Chờ Marketing gửi |
| 6 | Instagram của MANI | Chưa làm ở bản đầu |
| 7 | Admin 2 trang + tài khoản quảng cáo | **Tài khoản mmh.product** |
| 8 | Người nhận email sáng | **Nhân sự phòng Marketing**, gửi từ hộp thư **mmh.notify** |
| 9 | Ai xem được app | **Mọi nhân sự có email công ty** |

## 11. Luồng làm việc

| Bước | Việc | Người làm ⇒ người duyệt |
|---|---|---|
| 1 SPECIFY | Spec này | AI ⇒ PO ✓ |
| 2 CLARIFY | Trả lời mục 10 | AI hỏi ⇒ PO ✓ |
| 3 PLAN | Kiến trúc, API, tab Sheet, lịch chạy, câu lệnh cho Claude | AI ⇒ Claude tự soát ✓ |
| 4 CHECKLIST | Soát spec đủ và rõ chưa | AI ⇒ PO / QA ✓ |
| 5 TASKS | Chia việc nhỏ | AI tự làm |
| 6 ANALYZE | Soát spec, kế hoạch, việc có lệch nhau không | AI tự làm |
| 7 TEST | Viết bộ test (dữ liệu giả + 50 bài mẫu cho Claude) ⇒ khoá lại | AI ⇒ QA |
| 8 IMPLEMENT | Viết code tới khi test xanh | AI tự làm |
| 9 CONVERGE | So code với spec, thiếu thì làm tiếp | AI tự làm |
