---
name: fb-pulse
description: Quét bài đăng công khai trên Facebook của các trang nha khoa / nhãn khoa (phòng khám, bệnh viện công lập và tư nhân, bệnh viện Răng Hàm Mặt, bệnh viện Mắt, hội chuyên ngành, cơ quan y tế) trong khoảng thời gian gần (mặc định 30 ngày) rồi phân tích theo một CHỦ ĐỀ / TỪ KHOÁ (nội nha, implant, chỉnh nha, glôcôm, phaco, khúc xạ…) ⇒ nhóm nội dung nào hot nhất, bài nào nhiều tương tác nhất, trang nào đăng nhiều nhất, loại nguồn nào sôi động, xu hướng theo tuần, gợi ý cho MMH. Dùng khi người dùng nói "trên Facebook dạo này nội nha có gì hot", "bên nào đăng nhiều về implant", "quét Facebook các phòng khám nha khoa", "nghe ngóng Facebook", "social listening", "thêm trang Facebook để theo dõi", hoặc gửi danh sách / link trang Facebook cần theo dõi — kể cả khi không nhắc tên skill.
---

# FB Pulse — nghe ngóng Facebook theo chủ đề (nha khoa · nhãn khoa)

Căn cứ tài liệu "Tổng hợp yêu cầu & quy trình thu thập dữ liệu với Claude Code" (người dùng gửi 08/12/2026), mục 3.
Chỉ đọc **trang và nhóm CÔNG KHAI**. Kết quả chỉ dùng nội bộ (kho riêng tư `mmh-backend`, thư mục `research/fb/`) — không đưa lên kho công khai.

## 1. Hệ thống (08/12/2026, người dùng chọn cách MIỄN PHÍ)
- **Lấy bài = tiện ích Chrome "MMH FB Pulse"** (`MMH-Social-Pulse/fb-pulse/ext/`, cài: chrome://extensions ▸ Developer mode ▸ Load unpacked) chạy trên máy người dùng,
  dùng Facebook ĐÃ ĐĂNG NHẬP (nên là tài khoản riêng cho nghiên cứu) + phiên email công ty (`mmh_tk`, lấy khi mở 1 app MMH). Mỗi 2 giờ (8:00–21:00) hoặc bấm "Đọc ngay":
  ≤ 8 trang / lượt, ≤ 40 trang / ngày, nghỉ 25–60 giây, chỉ bài 30 ngày; Facebook hỏi đăng nhập / chặn ⇒ tự dừng. Nút "Đọc trang đang mở" = đọc tay 1 trang.
- **Kho = Google Sheet "MMH FB Pulse — Facebook nhãn khoa & nha khoa"** (backend `social` ▸ `SP_FbPulse.gs`, Script Property `FP_BOOK`):
  tab **TRANG** (link page · tên · cơ sở · quốc gia · lĩnh vực · loại nguồn · ưu tiên · Theo dõi · người theo dõi · lần đọc cuối · số bài 30 ngày · ghi chú) ·
  **BÀI** (link bài · ngày đăng · page · quốc gia · lĩnh vực · loại nguồn · hình thức · cảm xúc · bình luận · chia sẻ · lượt xem · điểm tương tác · nội dung · chủ đề / nhóm nội dung (từ khoá) · Claude · chủ đề / tóm tắt / SP MMH) · **NHẬT KÝ**.
- **Danh sách trang**: `tools/fb/find_pages.mjs` (workflow **FB Pulse — dò trang Facebook bệnh viện / hội**): link Facebook gắn trên website chính thức ⇒ tìm web ⇒ kiểm og: ⇒ `research/fb/pages_found.{json,md}`.
  Nguồn cơ sở: `tools/hosp/hospitals.json` (bệnh viện mắt / RHM, chuỗi, hội, hội quốc tế) + `tools/fb/extra.json` (khoa Mắt / RHM của BV lớn, chuỗi mắt / nha khoa, hội chuyên sâu). Trang thêm tay: `research/fb/pages_extra.json`
  (mảng `[link, tên page, cơ sở, quốc gia, lĩnh vực mat|nha, loại, khu vực, ưu tiên, nguồn, theo dõi]`).
- **Cầu nối kho ⇄ Sheet**: workflow **FB Pulse — đồng bộ Google Sheet** (`tools/fb/sync.mjs`; máy Claude không gọi được Apps Script): `pages` (danh sách trang ⇒ TRANG) · `pull` (BÀI ⇒ `research/fb/posts.jsonl` + gắn chủ đề / nhóm nội dung theo từ khoá ⇒ Sheet; tự chạy 22:17) · `push` (`research/fb/labels_ai.json` ⇒ cột Claude).
  Chạy từ phiên: ghi việc vào `research/fb/run.txt` (pages | pull) rồi push nhánh, hoặc push `labels_ai.json`.
- Công cụ phân tích: `python3 -I .claude/skills/fb-pulse/scripts/fb_pulse.py analyze --topic <mã> [--days 30] [--spec nha|mat] [--xlsx]` · `topics` · `rules` · `ingest`. Apify (`apify`) chỉ còn là dự phòng trả phí.

## 2. Quy trình khi người dùng hỏi một chủ đề
1. Khớp câu hỏi với `references/topics.json` (`fb_pulse.py topics`); từ khoá lạ ⇒ `--kw "a,b"` và đề xuất thêm vào topics.json.
2. Lấy bài mới nhất về kho: `echo pull > research/fb/run.txt` ⇒ commit + push ⇒ chờ workflow xong ⇒ `git pull`. Ít bài / trang chưa đọc ⇒ nhắc người dùng bấm "Đọc ngay" trên tiện ích.
3. `fb_pulse.py analyze --topic … --xlsx` ⇒ đọc file `.json` (≤ 40 bài hot) ⇒ trả lời: 3–5 nhóm nội dung hot (số bài, tương tác, bài tiêu biểu + link), trang đăng nhiều nhất / tương tác cao nhất,
   loại nguồn sôi động, xu hướng tuần, gợi ý cho MMH (`topics.json ▸ mmh`), giới hạn dữ liệu (số trang đã đọc, khoảng ngày; Facebook chỉ cho lượt xem của video).
4. **Phân tích dần bằng Claude** (không tốn API): đọc bài chưa có cột Claude trong `posts.jsonl` ⇒ ghi `research/fb/labels_ai.json` = `[{u, at: chủ đề, as: tóm tắt ≤ 2 câu, am: SP MMH liên quan}]` ⇒ commit + push ⇒ workflow đẩy lên Sheet.
   Không bịa: mọi nhận định có số + link. Báo cáo dài ⇒ Word / PPT Style M (skill mmh-brand).

## 3. Nguyên tắc an toàn (theo tài liệu mục 3.1, 3.5)
- Chỉ trang / nhóm công khai. Không đăng nhập hộ, không xin mật khẩu / cookie Facebook trong chat, không vượt checkpoint, không tạo hay "làm ấm" tài khoản tự động.
- Tiện ích / Claude in Chrome: mở từng trang một, nghỉ 20–60 giây giữa các trang, ≤ 40 trang / phiên, chỉ cuộn tới hết khoảng ngày cần (không vét lịch sử nhiều năm), gặp checkpoint / cảnh báo ⇒ DỪNG và báo người dùng.
- Không lưu tên / ảnh người bình luận; chỉ lưu số đếm và nội dung bài của trang.
- Bài nhóm công khai có thể chứa thông tin bệnh nhân ⇒ chỉ tóm tắt chủ đề, không trích tên người.

## 4. Thêm / cập nhật nguồn
- Người dùng gửi link trang ⇒ thêm dòng vào `sources.csv` (đoán `loai_nguon` theo tên, hỏi lại nếu không chắc), `trang_thai = theo_doi`.
- Tìm nguồn mới: `discover` (bệnh viện mắt / RHM trong `tools/hosp/hospitals.json` chưa có link Facebook ⇒ danh sách cần tìm) + tìm trên web (`site:facebook.com "nha khoa" <tỉnh>`) hoặc trong trình duyệt (Facebook ▸ Tìm ▸ Trang). Kiểm tra theo mục 3.4 của tài liệu: tên rõ ràng, có địa chỉ / website / SĐT, dấu xác minh, bài đăng gần đây; loại trang rác / mạo danh.
- Mức ưu tiên 1–5 (1 = cao nhất): hội chuyên ngành, bệnh viện RHM / Mắt tuyến trung ương, chuỗi nha khoa lớn = 1–2; phòng khám nhỏ = 3–4; nhóm công khai hỏi đáp = 3.
