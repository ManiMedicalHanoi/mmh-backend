---
name: fb-pulse
description: Quét bài đăng công khai trên Facebook của các trang nha khoa / nhãn khoa (phòng khám, bệnh viện công lập và tư nhân, bệnh viện Răng Hàm Mặt, bệnh viện Mắt, hội chuyên ngành, cơ quan y tế) trong khoảng thời gian gần (mặc định 30 ngày) rồi phân tích theo một CHỦ ĐỀ / TỪ KHOÁ (nội nha, implant, chỉnh nha, glôcôm, phaco, khúc xạ…) ⇒ nhóm nội dung nào hot nhất, bài nào nhiều tương tác nhất, trang nào đăng nhiều nhất, loại nguồn nào sôi động, xu hướng theo tuần, gợi ý cho MMH. Dùng khi người dùng nói "trên Facebook dạo này nội nha có gì hot", "bên nào đăng nhiều về implant", "quét Facebook các phòng khám nha khoa", "nghe ngóng Facebook", "social listening", "thêm trang Facebook để theo dõi", hoặc gửi danh sách / link trang Facebook cần theo dõi — kể cả khi không nhắc tên skill.
---

# FB Pulse — nghe ngóng Facebook theo chủ đề (nha khoa · nhãn khoa)

Căn cứ tài liệu "Tổng hợp yêu cầu & quy trình thu thập dữ liệu với Claude Code" (người dùng gửi 08/12/2026), mục 3.
Chỉ đọc **trang và nhóm CÔNG KHAI**. Kết quả chỉ dùng nội bộ (kho riêng tư `mmh-backend`, thư mục `research/fb/`) — không đưa lên kho công khai.

## 1. Dữ liệu
| File | Nội dung |
|---|---|
| `research/fb/sources.csv` | Danh mục nguồn theo đúng cột của tài liệu: `ten_nguon, loai_nguon, chuyen_khoa, khu_vuc, muc_do_uu_tien, url, trang_thai, ghi_chu`. `loai_nguon` ∈ bo_y_te · bv_cong_lap · bv_tu_nhan · rhm_nha_khoa · mat_nhan_khoa · phong_kham · hoi_chuyen_nganh · nhom_cong_khai · npp_dai_ly. `chuyen_khoa` ∈ nha · mat · chung. `trang_thai` ∈ theo_doi · tam_dung · loai |
| `research/fb/raw/*.jsonl` | Dữ liệu thô từng lượt lấy (mỗi kênh một kiểu) |
| `research/fb/posts.jsonl` | Bài đã chuẩn hoá, gộp trùng theo link bài (xem `references/collect.md` ▸ Định dạng) |
| `research/fb/reports/` | Báo cáo `yyyymmdd_<chủ đề>.md` + `.json` (+ `.xlsx`) |
| `references/topics.json` | Chủ đề ⇒ từ khoá (bỏ dấu khi so) + nhóm SP MMH; nhóm nội dung (ca lâm sàng, khuyến mãi, kiến thức…) |

Công cụ: `python3 -I .claude/skills/fb-pulse/scripts/fb_pulse.py <lệnh>` (chạy ở gốc kho `mmh-backend`):
`init` (tạo sources.csv mẫu) · `discover` (gợi ý nguồn từ danh mục Bản đồ bệnh viện) · `apify` (lấy bài qua Apify) · `ingest <file>` (chuẩn hoá file thô bất kỳ kênh nào) · `analyze --topic <mã> [--days 30] [--spec nha|mat] [--xlsx]` · `topics` (liệt kê mã chủ đề).

## 2. Quy trình khi người dùng hỏi một chủ đề
1. **Xác định chủ đề**: khớp câu hỏi với `topics.json` (`python3 … topics`). Từ khoá lạ ⇒ dùng `--kw "từ 1,từ 2"` và đề xuất thêm vào `topics.json`. Hỏi lại chỉ khi không rõ chuyên khoa / khoảng thời gian (mặc định 30 ngày, mọi loại nguồn của chuyên khoa đó).
2. **Kiểm dữ liệu đã có**: `analyze` in số bài trong khoảng + ngày lấy gần nhất của từng nguồn. Đủ mới (≤ 3 ngày) ⇒ phân tích luôn. Thiếu ⇒ bước 3.
3. **Lấy dữ liệu** theo kênh có sẵn (chi tiết `references/collect.md`):
   - **A. Apify** (nhanh nhất, chạy được ở phiên cloud và GitHub Actions; trả phí theo bài, gói miễn phí ~5 USD / tháng): `fb_pulse.py apify --spec nha --days 30`. Chưa có khoá ⇒ gọi `request_credential` host `api.apify.com` (Bearer) — KHÔNG xin khoá trong chat.
   - **B. Trình duyệt của chính người dùng** (Claude in Chrome / trình duyệt của app Claude desktop, đã đăng nhập Facebook của họ): đọc từng trang tuần tự theo nhịp người thường (mục 3), ghi bài vào `research/fb/raw/browser_<ngày>.jsonl`, rồi `ingest`.
   - **C. Người dùng tự gửi** file xuất / bản sao trang ⇒ `ingest`.
   - **D. (dài hạn) Meta Graph API — Page Public Content Access**: cần app MMH được Meta duyệt tính năng; khi có thì thêm vào backend `social`.
4. **Phân tích**: `fb_pulse.py analyze --topic noi-nha --days 30 --spec nha --xlsx` ⇒ số liệu: bài khớp chủ đề, nhóm nội dung xếp theo tổng tương tác, bài hot (điểm tương tác + mức vượt trung bình của chính trang), trang đăng nhiều nhất / tương tác cao nhất, theo loại nguồn, theo tuần, cụm từ hay gặp.
5. **Đọc kỹ top bài** (file `.json` của báo cáo, ≤ 40 bài) rồi viết câu trả lời tiếng Việt:
   - 3–5 nhóm nội dung hot nhất (mỗi nhóm: số bài, tổng tương tác, 1–2 bài tiêu biểu kèm link, vì sao hút).
   - Trang / bên đăng nhiều nhất và bên có tương tác cao nhất (khác nhau thì nói rõ).
   - Loại nguồn nào sôi động (phòng khám tư vs bệnh viện công vs hội chuyên ngành).
   - Gợi ý cho MMH: nhóm SP liên quan (`topics.json ▸ mmh`), đề tài bài đăng cho trang MANI Dental / MANI Ophthalmic, bên nên tiếp cận (KOL, phòng khám chuỗi).
   - Ghi rõ giới hạn: số nguồn đã quét, khoảng ngày, kênh lấy dữ liệu; Facebook không cho biết lượt xem bài ảnh ⇒ "nhiều người xem nhất" = nhiều tương tác nhất (video thì có lượt xem).
   Không bịa: mọi nhận định có số và link bài. Báo cáo dài / gửi người khác ⇒ Word / PPT Style M (skill mmh-brand).

## 3. Nguyên tắc an toàn (theo tài liệu mục 3.1, 3.5)
- Chỉ trang / nhóm công khai. Không đăng nhập hộ, không xin mật khẩu / cookie Facebook trong chat, không vượt checkpoint, không tạo hay "làm ấm" tài khoản tự động.
- Kênh B: mở từng trang một, nghỉ 20–60 giây giữa các trang, ≤ 40 trang / phiên, chỉ cuộn tới hết khoảng ngày cần (không vét lịch sử nhiều năm), gặp checkpoint / cảnh báo ⇒ DỪNG và báo người dùng.
- Không lưu tên / ảnh người bình luận; chỉ lưu số đếm và nội dung bài của trang.
- Bài nhóm công khai có thể chứa thông tin bệnh nhân ⇒ chỉ tóm tắt chủ đề, không trích tên người.

## 4. Thêm / cập nhật nguồn
- Người dùng gửi link trang ⇒ thêm dòng vào `sources.csv` (đoán `loai_nguon` theo tên, hỏi lại nếu không chắc), `trang_thai = theo_doi`.
- Tìm nguồn mới: `discover` (bệnh viện mắt / RHM trong `tools/hosp/hospitals.json` chưa có link Facebook ⇒ danh sách cần tìm) + tìm trên web (`site:facebook.com "nha khoa" <tỉnh>`) hoặc trong trình duyệt (Facebook ▸ Tìm ▸ Trang). Kiểm tra theo mục 3.4 của tài liệu: tên rõ ràng, có địa chỉ / website / SĐT, dấu xác minh, bài đăng gần đây; loại trang rác / mạo danh.
- Mức ưu tiên 1–5 (1 = cao nhất): hội chuyên ngành, bệnh viện RHM / Mắt tuyến trung ương, chuỗi nha khoa lớn = 1–2; phòng khám nhỏ = 3–4; nhóm công khai hỏi đáp = 3.
