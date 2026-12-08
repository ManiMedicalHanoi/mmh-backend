---
name: hosp-intel
description: Phân tích sâu dữ liệu cào website bệnh viện của MMH Hospital Intel (Bản đồ bệnh viện) — tổng hợp xu hướng thủ thuật nhãn khoa / nha khoa / ngoại khoa, mua sắm, nghiên cứu, thay đổi nhân sự, cơ hội cho nhóm sản phẩm MMH theo bệnh viện, địa bàn, chuyên khoa hoặc khoảng thời gian; thêm bệnh viện vào danh sách cào; chạy lượt cào ngay. Dùng khi người dùng nói "tổng hợp tin bệnh viện", "xu hướng glôcôm / đục thủy tinh thể / implant…", "bệnh viện X dạo này có gì", "báo cáo thị trường từ website bệnh viện", "thêm bệnh viện để cào", "cào website bệnh viện", kể cả khi không nhắc tên skill.
---

# MMH Hospital Intel — phân tích sâu trong phiên Claude (không tốn Claude API)

Hệ thống 2 tầng (người dùng chốt 08/12/2026):
1. **Tự động hằng đêm** (GitHub Actions `hosp-crawl.yml`): cào website các bệnh viện ưu tiên + đang theo dõi ⇒ Claude Haiku 5.5 đọc bài MỚI đúng 1 lần (tóm tắt, luồng, chuyên khoa, nhóm thủ thuật, sản phẩm MMH, mức cơ hội) ⇒ app "Bản đồ bệnh viện".
2. **Phân tích sâu theo yêu cầu = skill này**: phiên Claude Code đọc dữ liệu đã tích luỹ (đã tóm tắt sẵn nên đọc được nhiều) và viết báo cáo. Không gọi API.

## Dữ liệu (kho riêng tư — KHÔNG chép sang kho công khai)
- `research/hosp/bundle.json` — bản gói mới nhất: `hosp[]` (hồ sơ: id, n, p, sp, own, site, addr, depts…), `posts[]` = `[hid, ngày, tiêu đề, url, ảnh, luồng, sp[], proc[], mmh[], tóm tắt, sig 0–3, lý do cơ hội, đã qua Claude, đoạn đầu]`,
  `staff[]` = `[hid, học hàm, tên, chức vụ, khoa, ảnh]`, `people[]` = `[hid, ngày, tên, chức vụ, sự kiện, url]`.
- `research/hosp/db/<id>.json` — dữ liệu gốc từng bệnh viện (mọi bài đã thấy, `lead` ≤ 1.800 ký tự, `ai`, cán bộ, trang tổ chức đã đọc).
- Mã luồng / thủ thuật / sản phẩm: `tools/hosp/taxonomy.mjs` (tên thủ thuật theo bộ thuật ngữ MMH). Danh mục ưu tiên: `tools/hosp/hospitals.json`.
- Kéo dữ liệu mới nhất trước khi phân tích: `git fetch origin <nhánh> && git checkout origin/<nhánh> -- research/hosp` (workflow ghi lên nhánh nó chạy; lịch đêm chạy trên `main`).

## Quy trình phân tích
1. Hỏi phạm vi nếu chưa rõ: chuyên khoa (Nhãn khoa · Nha khoa · Ngoại khoa) · bệnh viện / miền · khoảng thời gian · mục đích (họp nhóm, kế hoạch tháng, chuẩn bị đi địa bàn, báo cáo Giám đốc).
2. Lọc `posts` bằng script Node nhỏ (đếm theo `proc`, `s`, tháng, bệnh viện; lấy `sig ≥ 2`). Đọc `lead` của các bài quan trọng trong `db/` khi cần chi tiết.
3. Viết báo cáo tiếng Việt, mỗi nhận định kèm số và link bài gốc:
   - Xu hướng thủ thuật (tăng / giảm so với kỳ trước, bệnh viện dẫn đầu, kỹ thuật mới lần đầu triển khai).
   - Cơ hội cho sản phẩm MMH (ví dụ glôcôm góc mở ⇒ Móc mở vùng bè; phaco ⇒ dao phẫu thuật nhãn khoa; implant ⇒ mũi khoan phẫu thuật; nội nha ⇒ trâm tay / JIZAI).
   - Mua sắm (mời báo giá vật tư, kế hoạch lựa chọn nhà thầu) — đối chiếu Tender Map / Thông tin thầu MANI nếu cần.
   - Nghiên cứu, hội nghị, đào tạo (ai chủ trì, chủ đề) — cơ hội tài trợ / báo cáo viên.
   - Thay đổi nhân sự (bổ nhiệm giám đốc, trưởng khoa) — ai cần gặp.
4. Không bịa: chỉ nói điều có trong bài; bài chưa qua Claude (`ai` = 0) thì đọc `lead` trước khi kết luận.
5. Đầu ra mặc định: Markdown trong trả lời; báo cáo dài / gửi người khác ⇒ PPT / Word theo Style M (skill mmh-brand).

## Thêm bệnh viện / cào ngay
- Thêm vào danh mục ưu tiên: sửa `tools/hosp/hospitals.json` (id = mã cơ sở Tender Map / Working Map nếu có, `web` = các địa chỉ thử). Người dùng cũng tự thêm trên app (Theo dõi ▸ Thêm), lưu ở Training Hub (`HS_FOLLOW` / `HS_SITES` / `HS_ADD`).
- Cào ngay: workflow `hosp-crawl.yml` (`only` = mã, cách dấu phẩy; `mode=dry` = không gọi Claude, không gửi app). Từ app: nút Cào ngay ⇒ Training Hub `hsCrawl`.
- Website chặn IP nước ngoài (máy GitHub ở Mỹ) ⇒ báo người dùng; cần máy ở Việt Nam (như tiện ích tải hồ sơ thầu).

## Chi phí
Claude Haiku 5.5 ($0,10 / $0,50 mỗi triệu token), 10 bài / lần gọi, chỉ bài mới: ≈ 0,0003 USD / bài. Trần `HOSP_AI_MAX` (260 bài / lượt). Secret `ANTHROPIC_API_KEY` dùng chung với hệ thống đọc hồ sơ thầu (trần tổ chức ~20 USD / tháng).
