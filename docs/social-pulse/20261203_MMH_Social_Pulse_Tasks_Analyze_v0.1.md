# MMH Social Pulse — TASKS + ANALYZE v0.1

Bước 5 · TASKS (AI tự làm) · Bước 6 · ANALYZE (AI tự làm) · 03/12/2026
Dựa trên SPEC v0.3 + PLAN v0.2.

---

# PHẦN A · TASKS (chia việc nhỏ)

Ký hiệu: **PO** = anh/chị làm · **AI** = Claude làm. Mỗi việc ghi chức năng spec (F) và mốc (M).

## M0 · Chuẩn bị (PO làm, Claude gửi hướng dẫn từng bước)

| # | Việc | Ai | Cần trước |
|---|---|---|---|
| T01 | Tạo kho `ManiMedicalHanoi/MMH-Social-Pulse` (Public, trống) và cho Claude GitHub App truy cập kho này | PO | — |
| T02 | Bằng tài khoản mmh.product: tạo ứng dụng Meta + System User, gán 2 trang + tài khoản quảng cáo, tạo khoá chỉ đọc | PO | — |
| T03 | Dán khoá Meta và khoá Claude vào app ▸ Cài đặt (chỉ Admin thấy, lưu ở máy chủ) | PO | T05, T15 |

## M1 · Lấy số liệu trang MANI và quảng cáo

| # | Việc | F | Ai | Cần trước |
|---|---|---|---|---|
| T04 | Tạo backend `social` trong mmh-backend (web app mới, quyền Sheet · gọi API ngoài · Drive · lịch chạy); chủ script cấp quyền 1 lần | — | AI + PO bấm cấp quyền | — |
| T05 | Tự tạo Google Sheet + 10 tab; lệnh `spSetup`, `spDiag` | — | AI | T04 |
| T06 | Kiểm phiên email công ty (như Report Hub / CRM); mọi người xem, Admin cài đặt | — | AI | T04 |
| T07 | Chỉ số trang theo ngày, lấy bù 3 ngày, ghi phiên bản API | F1 | AI | T02, T05 |
| T08 | Bài đăng + chỉ số từng bài | F2 | AI | T07 |
| T09 | Bình luận: đếm, chưa trả lời, thời gian trả lời (không lưu tên) | F3 | AI | T08 |
| T10 | Quảng cáo: chiến dịch theo ngày + theo tuổi · giới · tỉnh; cảnh báo tần suất > 3 | F4 | AI | T05 |

## M2 · Claude tự phân tích và tóm tắt

| # | Việc | F | Ai | Cần trước |
|---|---|---|---|---|
| T11 | Hàm gọi Claude Haiku 5.5: JSON cố định, đếm token, trần 3 USD / tháng | F6 | AI | T05 |
| T12 | Hàng chờ phân tích, lô 15 bài, thử lại 3 lần, nhãn sửa tay không bị ghi đè | F6 | AI | T11 |
| T13 | **Chấm thử 50 bài**: Claude tự chọn và gắn nhãn; màn Chấm nhãn (Đúng / Sai) | F6 | AI làm, PO chấm | T12, T15 |
| T14 | Bản tin sáng 06:30 ⇒ tab DIGESTS + email mmh.notify tới nhân sự phòng Marketing | F7 | AI | T12 |
| T15 | Báo cáo tuần 06:00 thứ Hai (xem trong app) | F7 | AI | T12 |

## M3 · App

| # | Việc | F | Ai | Cần trước |
|---|---|---|---|---|
| T16 | Khung app: đăng nhập email, menu, mở nhanh bằng bản lưu trên máy, `spBoot` | — | AI | T01, T06 |
| T17 | Màn Trung tâm điều khiển (bản tin Claude, cần chú ý, 6 chỉ số, biểu đồ) | F1–F4, F7 | AI | T16 |
| T18 | Màn Bài đăng · Người theo dõi & tương tác · Quảng cáo | F2–F4 | AI | T16 |
| T19 | Màn Bảng tin thị trường · Đối thủ · Bệnh viện & KOL · Xu hướng | F5, F8 | AI | T16, T12 |
| T20 | Màn Bản tin & báo cáo tuần; sửa nhãn Claude | F6, F7 | AI | T16 |
| T21 | Nút "Tạo việc" ⇒ Report Hub | F9 | AI | T16 |
| T22 | Danh sách trang theo dõi (Admin thêm / sửa) | F5 | AI | T16 |

## M4 · Lưu bài thị trường

| # | Việc | F | Ai | Cần trước |
|---|---|---|---|---|
| T23 | Ô dán link + nội dung + ảnh trong app (điện thoại) | F5 | AI | T16 |
| T24 | Tiện ích "Lưu vào MMH" cho Chrome / Edge: bài Facebook + Thư viện quảng cáo, chỉ bài đang mở | F5 | AI | T23 |

## Kiểm thử (bước 7, làm trước khi viết code)

| # | Việc | Ai |
|---|---|---|
| T25 | Bộ giả lập máy chủ (Sheet giả, phản hồi Meta giả, phản hồi Claude giả) + test cho T05–T15 | AI ⇒ PO duyệt |
| T26 | Test giao diện (Playwright, máy tính + điện thoại) cho T16–T24 | AI ⇒ PO duyệt |
| T27 | Tiêu chí chấm thử 50 bài (T13) | AI ⇒ PO duyệt |

---

# PHẦN B · ANALYZE (soát spec · kế hoạch · việc có lệch nhau không)

| # | Kiểm | Kết quả | Xử lý |
|---|---|---|---|
| A-01 | Mọi chức năng F1–F9 đều có việc thực hiện | Đạt: F1 T07 · F2 T08 · F3 T09 · F4 T10 · F5 T22–T24 · F6 T11–T13 · F7 T14–T15 · F8 T19 · F9 T21 | — |
| A-02 | Mọi tiêu chí đạt trong spec đều có test | Đạt, trừ "khớp Meta Business Suite ≤ 2%" (F1): chỉ kiểm được bằng số thật | Thêm vào bước 9: so 7 ngày số liệu với Business Suite |
| A-03 | Spec "mọi nhân sự email công ty xem được" ⇔ kế hoạch quyền | Lệch nhỏ: kế hoạch chưa nói ai được **lưu bài thị trường** | Mặc định: mọi người xem được thì cũng lưu được bài; chỉ Admin sửa cài đặt, danh sách trang |
| A-04 | Email từ mmh.notify ⇔ kế hoạch | Đạt: dùng hàng chờ email tự động đã có. Backend `social` cần chép thêm `MMH_MailRelay.gs` (ghi hàng chờ vào Training Master) | Đã gộp vào T14 |
| A-05 | Người nhận email = nhân sự phòng Marketing | Đạt: lấy theo cột phòng ban trong RH_Users, không ghi email vào code | Ở bước 7 gửi danh sách để PO xác nhận |
| A-06 | Báo cáo tuần: spec v0.3 chỉ trong app ⇔ kế hoạch | Đạt | — |
| A-07 | An toàn: khoá chỉ ở máy chủ | Đạt (T03 dán qua app, lưu Script Properties) | — |
| A-08 | Ảnh chụp bài thị trường có thể lộ ảnh đại diện / tên người bình luận | Rủi ro mới | T24 chỉ chụp vùng nội dung bài, không chụp phần bình luận |
| A-09 | Quyền đọc chữ bình luận (`pages_read_user_content`) | Chưa chắc Meta cấp cho System User | Nếu không có: F3 chỉ còn số đếm, cảm xúc bình luận bỏ trống. Báo PO khi làm T09 |
| A-10 | Kho app: spec ghi "công khai" ⇔ phiên Claude không tạo được kho | Lệch | T01 chuyển sang PO |
| A-11 | Thứ tự phụ thuộc | Đạt: M1 không cần kho app; có thể bắt đầu T04–T10 ngay khi có khoá Meta | — |

**Kết luận bước 6:** spec, kế hoạch và danh sách việc khớp nhau sau 3 chỉnh sửa (A-02, A-03, A-08). Sang bước 7 · TEST khi PO xác nhận cách chấm thử 50 bài (C-10).
