---
name: gpt-soat-chu
description: BẮT BUỘC, không đợi người dùng nhắc, với MỌI việc làm ra chữ cho người khác đọc (app, slide, email, bài đăng, báo cáo, tài liệu, thông báo, khảo sát, ấn phẩm) - ChatGPT đề xuất bố cục và viết câu chữ, Claude dựng và kiểm. Gọi trước khi dựng, soát lại sau khi dựng. Chạy ngay trong phiên Claude trên web, điện thoại bằng gói ChatGPT của người dùng, không cần khoá API. Cũng dùng khi người dùng nói "GPT soát chữ", "nhờ ChatGPT viết lại", "câu chữ dở", "trình bày xấu", "đổi thuật ngữ", "nối ChatGPT".
---

# ChatGPT viết chữ, Claude dựng

Người dùng yêu cầu (29/12/2026): mỗi lần dựng app, slide hay bất cứ thứ gì có chữ thì gọi ChatGPT để gợi ý bố cục và câu chữ, vì chữ và cách trình bày do Claude tự nghĩ không đạt.
Chia việc: **ChatGPT** đề xuất thứ tự nội dung, cách trình bày, viết câu chữ. **Claude** chuẩn bị đề bài, dựng, kiểm số liệu và nghĩa, chạy thử, đẩy GitHub. ChatGPT không đụng vào mã.

`G=<thư mục của skill này>/scripts/gpt.py`

**Phong cách người dùng đã chốt** nằm ở `references/phong-cach.md`, script tự gửi kèm mọi đề bài. Người dùng góp ý thêm về cách diễn đạt ⇒ ghi thêm vào tệp đó, không để góp ý trôi mất.

## Không cần gọi
Sửa lỗi kỹ thuật không đổi chữ, sửa một lỗi chính tả, câu trả lời trong khung chat, hoặc người dùng nói "khỏi cần GPT".

## 1. Đầu việc: nối ChatGPT (một lần mỗi phiên mới, khoảng 1 phút)
`python3 $G kiem`. Chưa nối ⇒ `python3 $G noi`, **gửi ngay đường dẫn, mã và giờ hết hạn cho người dùng** (mở trên điện thoại cũng được), chạy nền `python3 $G doi` để được báo ngay lúc nối xong, rồi làm tiếp phần không cần chữ trong lúc chờ.
- `noi` gọi lại khi mã còn hạn thì in lại đúng mã đó, không làm hỏng mã người dùng đang nhập; `--moi` mới bỏ mã cũ. **Không tự chạy `codex login --device-auth`**: lệnh đó gặp một nhịp mạng chập chờn (504) là thoát, người dùng nhập xong không còn ai nhận (đã xảy ra 30/12/2026).
- Người dùng bảo đã nhập mà chưa nối ⇒ xem `kiem` trước khi kết luận họ chưa nhập; hỏi trang đăng nhập hiện chữ gì.
- Dùng gói ChatGPT của người dùng (Plus trở lên). Không hỏi mật khẩu, không xin khoá API.
- Tới lúc cần chữ mà vẫn chưa nối: làm bằng chữ của Claude, ghi rõ "câu chữ chưa qua ChatGPT", nối được thì soát lại. Không được nói là ChatGPT viết khi chưa gọi.
- Bị chặn mạng ⇒ xin mở `auth.openai.com`, `chatgpt.com`, `api.openai.com` cho môi trường. Dòng báo chặn `ab.chatgpt.com`, `*.oaiusercontent.com` không ảnh hưởng.
- Trang đăng nhập báo chưa cho phép mã thiết bị ⇒ người dùng bật trong ChatGPT ▸ Settings ▸ Security.

## 2. Trước khi dựng: bố cục và chữ
Viết `de-bai.md`: ai đọc, đọc ở đâu (điện thoại, máy chiếu), đọc xong phải làm gì, mọi nội dung đang có, từ đã chốt, điều không được đổi. Rồi:
```
python3 $G bo-cuc de-bai.md --loai slide|app|email|bai-dang|bao-cao [--dan "góp ý của người dùng"] --ra bo-cuc
```
Trả về thông điệp chính, từng phần (tiêu đề, chữ hoàn chỉnh, cách trình bày, lý do), phần nên bỏ, câu cần hỏi lại. **Dựng theo kết quả này**: giữ thứ tự và câu chữ, không tự viết lại theo ý Claude. Chỗ `{{cần bổ sung}}` thì tra nguồn hoặc hỏi người dùng, không tự điền.
Màu, font, khuôn mẫu vẫn theo quy chuẩn MMH của việc đó (mmh-brand, mmh-ppt-layout, quy tắc từng app).

## 3. Sau khi dựng: soát chữ và nhìn ảnh
```
python3 $G soat chu.xlsx --boi-canh boi-canh.md [--che-so] [--loc "Tổng quan"] --ra ket-qua     # .xlsx, .json hoặc .txt
python3 $G xem man-hinh.png slide-3.png --boi-canh boi-canh.md                                  # ảnh chụp thật, cả khổ điện thoại
```
- `boi-canh.md`: app làm gì, ai dùng, nghĩa từng khái niệm, từ người dùng đã chốt hoặc cấm. Thiếu tệp này ChatGPT đoán sai nghĩa.
- Sửa mọi mục "nặng", mục "vừa" nếu hợp lý, rồi xem lại một lần. Tối đa hai vòng.
- Claude đọc lại từng câu: câu nào **đổi nghĩa, sai số liệu, trái từ người dùng đã chốt** thì giữ câu cũ và nói rõ lý do. Từ người dùng đã duyệt luôn thắng đề xuất mới của ChatGPT. Ngược lại, từ do Claude tự đặt thì không được ghi vào bối cảnh là "đã chốt".
- Xuất chữ từ app Tender Result, Tender Map: `tools/i18n/lib.cjs ▸ scan`, bỏ chuỗi có `/*vi*/` đứng trước và chuỗi không dấu dùng để so khớp (đổi là hỏng dữ liệu).

## 4. Đưa vào sản phẩm
- Làm mới (slide, email, trang mới): dùng luôn chữ của ChatGPT, gửi bản dựng cho người dùng xem.
- App đang có người dùng: gửi bảng chữ cũ, chữ mới để duyệt, duyệt rồi mới đưa vào. Người dùng bảo "sửa luôn trên app" thì đưa thẳng vào, gửi ảnh trước và sau.
- Báo cáo cuối việc một dòng: ChatGPT viết phần nào, câu nào giữ chữ cũ và vì sao.

## 5. Không gửi sang ChatGPT
Giá MMH bán nhà phân phối, doanh số, KPI, tên và số điện thoại khách hàng, email nhân sự, tài liệu `Confidential/`. Chữ có số nội bộ ⇒ `--che-so` (số được thay bằng ký hiệu, nhận về tự điền lại); tên khách, tên người ⇒ thay bằng "Bệnh viện A", "Sales B" trong đề bài. Ảnh gửi đi phải chụp bằng dữ liệu giả.
Không ghi phiên đăng nhập (`~/.codex/auth.json`) hay câu trả lời có số nội bộ vào GitHub: kho này công khai.

## 6. Không nối được
`python3 $G de-bai chu.xlsx --boi-canh boi-canh.md` in đề bài để người dùng dán vào ChatGPT, dán câu trả lời về tệp rồi `python3 $G nhan chu.xlsx tra-loi.txt`.

Bản gốc của skill: kho `mmh-backend` ▸ `.claude/skills/gpt-soat-chu/`. Sửa ở đó, tăng `version` trong `dong-goi/plugin.json`, chạy `bash dong-goi/dong-goi.sh <thư mục ra>`, gửi tệp `.plugin` cho người dùng bấm Save plugin.
