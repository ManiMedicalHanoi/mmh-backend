# Claude cho Social Pulse qua gói đăng ký (không tốn phí API)

Từ máy chủ Social v1.6 (16/12/2026). Máy chủ không gọi thẳng API Claude (trả phí theo lượt) nữa mà xếp việc vào tab **AI_JOBS**;
workflow `.github/workflows/social-ai.yml` chạy **Claude Code (Sonnet)** bằng gói đăng ký Claude của công ty để làm việc trong hàng chờ.

| Việc | Ai tạo | Kết quả về đâu |
|---|---|---|
| `digest` bản tin phân tích (Tổng quan, Khách hàng ▸ tin nhắn) | người dùng mở app | DIGESTS + đệm, app hiện ở lần mở sau |
| `subj` ý tưởng bài theo nhóm sản phẩm | bấm "Claude gợi ý" | DIGESTS |
| `ask` Hỏi Claude | người dùng hỏi | DIGESTS, app tự hỏi lại `spAskGet` mỗi 2 phút |
| `label` gắn nhãn bài (chủ đề, góc, sản phẩm) | việc nền sau khi lấy bài | AI_LABELS |
| `msg` phân tích tin nhắn (đã ẩn tên, SĐT) | việc nền sau khi lấy tin nhắn | MSGS |

Lời dặn Claude: `chung.md` (bối cảnh marketing MMH, cách đọc số, quy định viết) + `digest.md` / `subj.md` / `ask.md`.
Việc `label` / `msg` mang lời dặn riêng từ máy chủ (SP_Label.gs / SP_Msg.gs). Sửa lời dặn ⇒ chỉ cần sửa file ở đây, lần chạy sau dùng ngay.

## Cài đặt (1 lần)

1. Trên máy đã đăng nhập Claude Code bằng tài khoản có gói đăng ký: `claude setup-token` ⇒ chép mã ⇒
   GitHub `mmh-backend` ▸ Settings ▸ Secrets and variables ▸ Actions ▸ New secret **`CLAUDE_CODE_OAUTH_TOKEN`**.
2. Admin mở app Social Pulse ▸ menu tài khoản ▸ **Khoá bot Claude** ⇒ chép khoá ⇒ secret **`SP_BOT_KEY`**.
   (Tạo khoá = bật chế độ bot. Đổi khoá ⇒ cập nhật lại secret.)
3. Actions ▸ "Social Pulse — Claude (gói đăng ký)" ▸ Run workflow để thử.

Tắt bot: xoá Script Property `SP_BOT_KEY` (hoặc tắt workflow). Muốn quay lại API trả phí: Script Property `SP_AI_MODE = api` + `SP_AI_ON = 1`.

## Vận hành

- Chạy mỗi 15 phút, 7h đến 23h giờ Việt Nam. Không có việc ⇒ dừng sau 1 lần hỏi (khoảng 20 giây), không cài Claude Code.
- Mỗi lần chạy tối đa 35 phút; việc chưa làm kịp trả về hàng chờ. Một việc lỗi được thử lại tối đa 3 lần.
- Chạm giới hạn lượt dùng của gói ⇒ dừng ngay, trả việc về hàng chờ, lần sau làm tiếp. Bot dùng chung lượt với người dùng gói đó.
- Bản tin được dựng lại khi cũ hơn 8 giờ hoặc người dùng bấm "Viết lại".
- **Kho công khai**: `bot.mjs` chỉ ghi ra log mã việc, loại việc, độ dài, thời gian; không ghi nội dung, không lưu artifact.
  Dữ liệu gửi Claude đã bỏ tên khách, SĐT, email (máy chủ lọc trước khi xếp việc).

Thử trên máy: `SP_URL=<máy giả> SP_BOT_KEY=<24 ký tự> CLAUDE_BIN=<script giả> node tools/social/ai/bot.mjs`.
