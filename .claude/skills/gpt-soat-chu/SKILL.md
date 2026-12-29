---
name: gpt-soat-chu
description: Nhờ ChatGPT viết lại, soát câu chữ, thuật ngữ, bố cục nội dung tiếng Việt cho app, email, bài đăng, tài liệu MMH, chạy ngay trong phiên Claude trên web hoặc điện thoại bằng gói ChatGPT của người dùng (Codex CLI), không cần mở máy tính, không cần khoá API. Dùng khi người dùng nói "GPT soát chữ", "nhờ ChatGPT viết lại câu chữ", "đừng dùng chữ của Claude", "đổi thuật ngữ", "câu chữ chưa hay", "nối ChatGPT".
---

# GPT soát chữ

Chia việc: **ChatGPT viết câu chữ**, **Claude lo phần còn lại** (xuất chữ ra khỏi app, kiểm từng câu, đưa chữ mới vào mã, thử app, đẩy lên GitHub). ChatGPT không đụng vào mã và không có quyền GitHub.
Kho này công khai: không ghi mã đăng nhập, không chép tệp `~/.codex/auth.json`, không lưu câu trả lời có số liệu nội bộ.

## 1. Nối ChatGPT (một lần mỗi phiên mới, khoảng 1 phút)
```
G=.claude/skills/gpt-soat-chu/scripts/gpt.py
python3 $G kiem      # đã nối thì bỏ qua bước này
python3 $G noi       # in đường dẫn + mã; gửi người dùng, họ mở trên điện thoại cũng được, mã sống 15 phút
```
- Dùng gói ChatGPT của người dùng (Plus trở lên). Không hỏi mật khẩu, không xin khoá API.
- Mạng của phiên phải mở `auth.openai.com`, `chatgpt.com`, `api.openai.com` (môi trường Default của người dùng đã mở 29/12/2026). Bị chặn ⇒ `update_environment` thêm 3 địa chỉ này. Các dòng báo chặn `ab.chatgpt.com`, `*.oaiusercontent.com` không ảnh hưởng.
- Trang đăng nhập báo chưa cho phép mã thiết bị ⇒ nhờ người dùng bật trong ChatGPT ▸ Settings ▸ Security.
- Phiên đám mây bị xoá sau một thời gian nên lần đăng nhập không giữ lâu dài. Không cất phiên đăng nhập vào GitHub.

## 2. Soát chữ của một app
1. **Xuất chữ** ra `.xlsx` (cột Mã · Nằm ở · Chữ hiện tại) hoặc `.json` `[{id, o, chu}]`. Câu thuật ngữ đặt `o` = "Thuật ngữ chung": lô đầu chốt thuật ngữ, các lô sau dùng theo.
   Tender Result, Tender Map: lấy bằng `tools/i18n/lib.cjs ▸ scan`, bỏ chuỗi có `/*vi*/` đứng trước (chữ gửi máy chủ, dùng so khớp, đổi là hỏng dữ liệu).
2. **Tệp bối cảnh** `boi-canh.md`: app làm gì, ai dùng, nghĩa của từng khái niệm, từ người dùng đã chốt hoặc cấm. Thiếu tệp này ChatGPT đoán sai nghĩa.
3. Chạy (đề dài thì chạy nền):
```
python3 $G soat chu.xlsx --boi-canh boi-canh.md [--dan "góp ý của người dùng"] [--loc "Tổng quan"] --ra ket-qua
```
4. Máy tự loại câu hỏng: thiếu câu, mất ký hiệu `{1}`, dài quá, mất tên riêng, đổi con số, có từ cấm. Claude đọc lại các câu còn lại: câu nào **đổi nghĩa** thì giữ câu cũ và nói rõ. Không tự sửa thành văn của mình rồi vẫn nói là ChatGPT viết.
5. Gửi người dùng bảng trước, sau (`ket-qua.xlsx`) để duyệt. **Chưa duyệt thì chưa đưa vào app.**
6. Đưa vào mã, dựng lại bản tiếng Anh, chạy bài thử của kho đó, chụp ảnh, PR theo luật của từng kho.

## 3. Bố cục nội dung, email, bài đăng
Viết đề bài vào tệp `.md` (mục tiêu, người đọc, các khối đang có theo thứ tự, điều không được đổi) rồi `python3 $G hoi de-bai.md --ra tra-loi.md`. ChatGPT chỉ đề xuất, Claude kiểm với nguồn và làm.

## 4. Không gửi sang ChatGPT
Giá MMH bán nhà phân phối, doanh số, KPI, tên và số điện thoại khách hàng, email nhân sự, tài liệu `Confidential/`. Chỉ gửi câu chữ và mô tả khái niệm.

## 5. Không nối được
`python3 $G de-bai chu.xlsx --boi-canh boi-canh.md` in đề bài để người dùng dán vào ChatGPT, dán câu trả lời về tệp rồi `python3 $G nhan chu.xlsx tra-loi.txt`. Hoặc làm tiếp bằng chữ của Claude và nói rõ câu chữ chưa qua ChatGPT.
