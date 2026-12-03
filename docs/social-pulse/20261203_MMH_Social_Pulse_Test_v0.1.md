# MMH Social Pulse — BỘ TEST v0.1

Bước 7 · TEST (AI viết ⇒ **QA duyệt** ⇒ khoá lại) · 03/12/2026
Dựa trên SPEC v0.3 · PLAN v0.2 · TASKS v0.1. Bộ test đã duyệt thì khoá lại; bước 8 viết code tới khi mọi test đạt, không sửa test để cho qua.

---

## 1. Chấm thử 50 bài (chất lượng Claude, T13 · T27)

### Bài nào? (máy tự chọn, PO không phải chọn)

Chọn tự động khi đủ dữ liệu thật:

| Nhóm | Số bài | Lấy từ |
|---|---|---|
| Bài MANI Dental | 10 | 90 ngày gần nhất, đủ các loại: ảnh · video · Reel · sự kiện · ca lâm sàng |
| Bài MANI Ophthalmic | 10 | như trên |
| Bài đối thủ (cả quảng cáo đang chạy) | 15 | bài đã lưu vào app, ít nhất 5 bài khuyến mãi |
| Bài bệnh viện | 8 | bài đã lưu vào app |
| Bài KOL bác sĩ, hiệp hội | 7 | bài đã lưu vào app, ít nhất 2 bài có nhắc MANI (nếu có) |

- Thiếu bài thị trường (Marketing chưa lưu đủ 30 bài) ⇒ bù bằng bài MANI, ghi rõ trong kết quả.
- Tối đa 3 bài / 1 trang, để không lệch về 1 nguồn.
- Đủ dữ liệu khi: đã có khoá Meta (lấy được bài MANI) và Marketing đã lưu khoảng 30 bài thị trường trong tuần đầu.

### Chấm thế nào?

Màn **Chấm nhãn** trong app hiện từng bài: bài gốc bên trái, nhãn Claude bên phải. Người chấm bấm **Đúng** / **Sai** cho từng mục:

| Mục chấm | Tính là đúng khi |
|---|---|
| Loại bài | Đúng 1 trong 7 loại |
| Sản phẩm | Không thiếu sản phẩm chính, không có sản phẩm không nhắc tới |
| Có khuyến mãi / ưu đãi | Đúng có / không |
| Mức quan trọng | Lệch tối đa 1 mức và không sai giữa mức 1 ↔ 3 |
| Tóm tắt + ý nghĩa với MANI | Không sai sự thật, không thêm số liệu ngoài bài |

### Đạt khi

- **≥ 90% bài đúng cả 5 mục.**
- **Không bài nào** có tóm tắt sai sự thật hoặc tự thêm số liệu (sai 1 bài là không đạt).
- Không đạt ⇒ AI sửa hướng dẫn cho Claude, chấm lại 50 bài **mới** (không dùng lại bài cũ).
- Đạt ⇒ bật chạy tự động. Sau đó mỗi tháng máy tự chọn 10 bài để chấm lại (khoảng 5 phút).

## 2. Test máy chủ (T25 · chạy trên dữ liệu giả, không gọi Meta / Claude thật)

| # | Kiểm | Đạt khi |
|---|---|---|
| S-01 | Lần chạy đầu tự tạo Sheet + 10 tab đúng tên cột | Đủ tab, đủ cột |
| S-02 | Không có phiên email / phiên giả / phiên hết hạn | Mọi lệnh trả lỗi đăng nhập, không trả dữ liệu |
| S-03 | Người không phải Admin gọi `spSetup`, `spWatch` | Bị từ chối |
| S-04 | Khoá Meta, khoá Claude | Không bao giờ xuất hiện trong phản hồi, LOG, email |
| S-05 | Lấy chỉ số trang 2 lần cùng ngày | Không trùng dòng; số mới ghi đè số cũ |
| S-06 | Meta trả lỗi / hết giờ / sai tên chỉ số | Ghi LOG, không xoá dữ liệu cũ, lượt sau thử lại |
| S-07 | Bài mới + bài cũ đổi số tương tác | Bài mới thêm dòng, bài cũ cập nhật số |
| S-08 | Bình luận | Không lưu tên / ảnh người bình luận; đếm đúng chưa trả lời > 24 giờ |
| S-09 | Quảng cáo tần suất 3,4 | Có cảnh báo; 2,9 thì không |
| S-10 | Claude trả JSON đúng | Ghi đủ trường vào AI_LABELS |
| S-11 | Claude trả JSON lỗi / từ chối / hết giờ | Bỏ qua bài đó, thử lại tối đa 3 lần, không chặn bài khác |
| S-12 | Nhãn đã sửa tay | Lượt phân tích sau không ghi đè |
| S-13 | Chi phí Claude đạt 80% / 100% trần 3 USD | 80%: chỉ phân tích bài quan trọng · 100%: dừng tới tháng sau, báo Admin |
| S-14 | Nội dung gửi Claude | Không có tên, email, số điện thoại người bình luận |
| S-15 | Bản tin sáng | Có 5–7 ý, mỗi ý có link bài gốc; email chỉ tới nhân sự phòng Marketing, gửi qua mmh.notify |
| S-16 | Ngày không có bài mới | Vẫn có bản tin ngắn "Không có gì mới", không lỗi |
| S-17 | Báo cáo tuần thứ Hai | Có đủ 5 mục; không gửi email |
| S-18 | Lưu cùng 1 link 2 lần (`spSave`) | 1 dòng, cập nhật số tương tác; gửi trùng `rid` không thêm dòng |
| S-19 | Lượt chạy dài | Tự dừng ở 4,5 phút, lượt sau làm tiếp đúng chỗ |

## 3. Test app (T26 · Playwright, máy tính 1440 px + điện thoại 390 px)

| # | Kiểm | Đạt khi |
|---|---|---|
| U-01 | Chưa đăng nhập | Chỉ thấy màn đăng nhập email công ty |
| U-02 | Đăng nhập bằng phiên có sẵn (Report Hub / CRM) | Vào thẳng, không hỏi lại |
| U-03 | Mở app lần 2 | Hiện dữ liệu đã lưu trên máy < 1 giây, rồi cập nhật |
| U-04 | 8 màn hình + màn Chấm nhãn | Mở được, không lỗi, không tràn chữ trên điện thoại |
| U-05 | Bộ lọc Cả 2 trang / Dental / Ophthalmic · 7 / 28 / 90 ngày | Mọi số liệu đổi theo |
| U-06 | Số trên thẻ chỉ số | Bằng số trong Sheet giả |
| U-07 | Không có khung chat "Hỏi Claude" | Không có |
| U-08 | Lưu bài bằng ô dán link (điện thoại) | Hiện ngay trong Bảng tin với nhãn "Đang chờ Claude" |
| U-09 | Sửa nhãn Claude | Lưu được, hiện dấu "đã sửa tay" |
| U-10 | Người không phải Admin | Không thấy Cài đặt, danh sách trang theo dõi |
| U-11 | Mất mạng khi đang lưu bài | Lưu lại trên máy, tự gửi khi có mạng |
| U-12 | Nút "Tạo việc" | Gửi đúng lệnh sang Report Hub (giả lập) |
| U-13 | Chấm nhãn | Đúng / Sai từng mục, đếm % đạt đúng |
| U-14 | Tiện ích "Lưu vào MMH" | Chỉ đọc bài đang mở; ảnh chụp không có phần bình luận; không tự cuộn, không chạy nền |

## 4. Kiểm trên dữ liệu thật (bước 9 · CONVERGE)

| # | Kiểm | Đạt khi |
|---|---|---|
| R-01 | So 7 ngày chỉ số trang với Meta Business Suite | Lệch ≤ 2% |
| R-02 | So chi phí, kết quả 3 chiến dịch với Ads Manager | Khớp |
| R-03 | Email sáng 3 ngày liên tiếp | Tới đúng người, đúng giờ (06:30 ± 15 phút) |
| R-04 | Chi phí Claude tháng đầu | ≤ 3 USD |

---

**QA duyệt:** ✓ Đã duyệt và khoá ngày 03/12/2026
