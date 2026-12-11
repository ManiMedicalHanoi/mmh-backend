# Market Competition — kho nghiên cứu đối thủ (11/12/2026)

App **Tender Result ▸ Đối thủ**: chọn nhóm sản phẩm ⇒ chọn hãng ⇒ hồ sơ cạnh tranh. Phần số liệu thầu (thị phần, giá, cơ sở đổi hãng) app tự tính.
Phần **nghiên cứu sâu** (hồ sơ hãng, thông số từng mã so với MANI, vì sao trượt, điểm MANI còn yếu, hình ảnh, tài liệu) do một **phiên Claude** làm
theo tài liệu này mỗi khi người dùng bấm **Cập nhật nghiên cứu**. Không gọi API trả phí: phiên chạy bằng gói thuê bao của người dùng (Routine).

Máy chủ: Training Hub ▸ `backends/training/RH_MarketComp.gs` (lệnh `mc*`). Kết quả + hình ảnh + tài liệu nằm ở Google Drive **Market Competition**
(`<Chuyên khoa> ▸ <Hãng> ▸ <Nhóm sản phẩm> ▸ Hình ảnh · Tài liệu · nghien-cuu <ngày giờ>.json`), danh mục ở sổ "Market Competition · Danh mục nghiên cứu".
Kho này công khai ⇒ **không ghi kết quả nghiên cứu, giá MANI bán nhà phân phối, số liệu nội bộ vào kho**.

## 1. Thiết lập một lần (người dùng làm)

**Đã tạo 11/12/2026** (Claude tạo theo yêu cầu người dùng): Routine `trig_015Tx9btqz26PAwxMxxd8orT` "MMH Market Competition" (Opus 5.5, chỉ chạy khi được gọi, không lịch)
trên môi trường riêng **MMH Market Competition** `env_01VXNSX6K7swksuYFfceKTi1` (mạng thêm script.google.com + script.googleusercontent.com; phiên tự `add_repo` 3 kho).
Fire URL = `https://api.anthropic.com/v1/claude_code/routines/trig_015Tx9btqz26PAwxMxxd8orT/fire`. Token API: người dùng tạo ở claude.ai/code/routines ▸ Routine ▸ API, rồi Admin dán vào app (bước 2).
Cách tạo tay (khi cần làm lại):

1. Trên claude.ai ▸ Claude Code ▸ **Routines** ▸ tạo Routine "MMH Market Competition":
   - Mô hình: **Opus 5.5** (người dùng chốt 11/12/2026).
   - Kho gắn kèm: `mmh-backend`, `mmh-library`, `Tender-Result`. Môi trường: dùng môi trường của Routine MMH Daily (gọi được `script.google.com`).
   - Kết nối: Google Drive. Kỹ năng: `mmh-competitor-compare` (bản có mục "Kho nghiên cứu").
   - Lời dặn của Routine: `Làm theo docs/market-competition.md của kho mmh-backend với yêu cầu trong tin nhắn. Không hỏi lại người dùng.`
   - Bật **API trigger** ⇒ chép **Fire URL** và **token**.
2. Admin mở app **Tender Result ▸ Đối thủ** (chọn một hãng bất kỳ) ▸ nút **Kết nối phiên nghiên cứu** ⇒ dán Fire URL + token ⇒ Lưu (lệnh `mcSetup`, gửi POST, token không bao giờ trả về app, không đi qua nhật ký GitHub công khai). Đổi / gỡ: cùng nút (**Đổi phiên nghiên cứu**). Sau đó nút **Cập nhật nghiên cứu** chạy được.
3. Muốn thư mục "Market Competition" nằm trong Shared drive: tạo thư mục ở đó, cấp quyền sửa cho tài khoản chạy máy chủ, rồi `mcSetup root=<id thư mục>`.

## 2. Phiên nghiên cứu nhận gì

Tin nhắn mở phiên có JSON `{id, sp, g, gname, brand}`: `id` = mã yêu cầu (MC…), `sp` = mat | rang | ngoai, `g` = mã nhóm sản phẩm (vd. `MK-DAO`),
`gname` = tên nhóm, `brand` = hãng đối thủ. Mỗi phiên CHỈ một hãng × một nhóm sản phẩm.

## 3. Cách gọi máy chủ

- URL = `backends.json ▸ training.url`, `key` = 8 ký tự cuối `training.scriptId`. Gọi bằng POST dạng form (`action=…&key=…&id=…`).
- Không gọi thẳng được (mạng chặn) ⇒ dùng workflow **Kiểm tra** ▸ ping `training?action=mcStep&key=…&id=…&step=…&pct=…` cho các lệnh ngắn;
  kết quả lớn ⇒ tạo file JSON trong thư mục sản phẩm bằng kết nối Google Drive rồi ping `mcPut&id=…&file=<id file>`; hình ảnh / tài liệu ⇒ tải lên thư mục
  Hình ảnh / Tài liệu bằng kết nối Drive (id thư mục lấy từ `mcFolder`), mô tả file ghi "Nguồn: <URL>".

| Lệnh | Dùng khi | Tham số |
|---|---|---|
| `mcStep` | bắt đầu mỗi bước | `id`, `step` (câu ngắn, hiện trên app), `pct` 0–99, `session` (link phiên, lần đầu) |
| `mcFolder` | cần thư mục Drive | `id` ⇒ `prod`, `img`, `doc` (id + link) |
| `mcFile` | lưu 1 hình ảnh / tài liệu | `id`, `kind` img \| doc, `name`, `mime`, `b64`, `src` = URL nguồn (bắt buộc) ⇒ `url` để ghi vào kết quả |
| `mcPut` | gửi kết quả | `id`, `data` = chuỗi JSON (mục 5) hoặc `file` |
| `mcFail` | không làm được | `id`, `error` (1 câu, nói rõ thiếu gì) |

## 4. Các bước (báo `mcStep` ở đầu mỗi bước)

| % | Bước (chữ hiện trên app) | Việc |
|---|---|---|
| 5 | Đọc dữ liệu trúng thầu của hãng | KQTT: mã hãng đã trúng, SL, giá thấp / trung bình / cao, đại lý, số lưu hành (skill mmh-competitor-compare bước 1) |
| 20 | Đọc thông số trên trang của hãng | website hãng, catalogue, IFU, FDA 510(k), CE: thông số từng dòng sản phẩm, pháp nhân, chứng nhận, xuất xứ |
| 35 | Tải hình ảnh và tài liệu sản phẩm | ảnh sản phẩm, catalogue, IFU ⇒ `mcFile` (mỗi tệp kèm URL nguồn) |
| 50 | Ghép mã với sản phẩm MANI | thông số MANI CHỈ từ `mmh-library` (không dùng `Confidential/`); so từng thông số, giá trúng hai bên |
| 65 | Tìm các gói hãng trượt và lý do | danh sách nhà thầu + báo cáo đánh giá: trượt vì giá / kỹ thuật / hồ sơ; phần hãng thắng nhà phân phối của MMH |
| 80 | Đọc yêu cầu kỹ thuật trong hồ sơ mời thầu | thông số nào loại được hãng, thông số nào MANI không đáp ứng |
| 92 | Viết kết luận và gửi kết quả | điểm MANI còn yếu, mã MANI nên chào, dòng thời gian ⇒ `mcPut` |

Quy tắc bắt buộc:
- **Mọi dữ kiện có đường dẫn nguồn** (`src` = URL mở được: trang hãng, trang gói thầu muasamcong, FDA, file Drive đã lưu, trang wiki MMH Library…).
  Không có nguồn ⇒ không ghi dữ kiện đó; ghi "chưa tìm thấy" vào `gaps`. Máy chủ từ chối kết quả có mục thiếu `src` (mã `SRC`, kèm danh sách mục).
- Không suy đoán, không viết kiểu quảng cáo. Số liệu thầu ghi kèm số TBMT.
- Không đưa giá MANI bán nhà phân phối, số nội bộ vào kết quả. Giá trúng thầu là dữ liệu công khai, ghi được.
- Tài liệu có bản quyền chỉ lưu vào thư mục Drive nội bộ, không đưa lên kho công khai.
- Gặp lỗi không qua được ⇒ `mcFail` với 1 câu nói rõ; không để phiên im lặng (quá 150 phút không báo tiến độ ⇒ máy chủ ghi "Quá giờ").

## 5. Mẫu kết quả (`mcPut data`)

```json
{
  "v": 1,
  "summary": "2–3 câu: hãng mạnh ở đâu, MANI hơn / kém ở đâu, việc nên làm.",
  "profile": { "maker": "Tên pháp nhân", "country": "Nước", "site": "https://…", "certs": ["CE", "FDA 510(k) K…"], "src": ["https://…"],
               "dist": [ { "name": "Nhà phân phối tại Việt Nam", "role": "nhập khẩu / dự thầu", "src": "https://…" } ] },
  "products": [ { "code": "Mã hãng", "name": "Tên", "type": "Loại", "img": "url từ mcFile", "src": "https://…",
                  "specs": [ { "k": "Thông số", "v": "Giá trị", "src": "https://…" } ] } ],
  "compare":  [ { "code": "Mã hãng", "mani": "Mã MANI tương ứng", "src": ["https://…"],
                  "rows": [ { "k": "Thông số", "them": "…", "mani": "…", "verdict": "hon | bang | kem | khac", "src": ["https://…", "https://…"] } ],
                  "price": { "them": 0, "mani": 0, "unit": "đ / cái, giá trúng trung bình" } } ],
  "general":  [ { "k": "Vật liệu / công nghệ / xuất xứ / chứng nhận", "them": "…", "mani": "…", "verdict": "…", "src": ["https://…"] } ],
  "wins":     [ { "tbmt": "IB…", "hosp": "Chủ đầu tư", "date": "yyyy-mm-dd", "item": "…", "qty": 0, "price": 0, "vs": "thắng nhà phân phối của MMH?", "src": "https://…" } ],
  "losses":   [ { "tbmt": "IB…", "hosp": "…", "date": "yyyy-mm-dd", "lot": "Phần / lô", "reason": "gia | ky_thuat | ho_so | khac",
                  "detail": "trích lý do", "winner": "hãng / nhà thầu trúng", "src": "https://…" } ],
  "weak":     [ { "point": "Điểm MANI còn yếu", "detail": "…", "src": ["https://…"] } ],
  "suggest":  [ { "mani": "Mã MANI nên chào", "group": "A | B | C | D | E", "why": "…", "action": "…", "src": ["https://…"] } ],
  "timeline": [ { "d": "yyyy-mm", "text": "Sự kiện (ra sản phẩm, đổi nhà phân phối, trúng gói lớn…)", "src": "https://…" } ],
  "images":   [ { "name": "…", "url": "url từ mcFile", "src": "https://… trang gốc" } ],
  "docs":     [ { "name": "Catalogue / IFU…", "url": "link Drive", "src": "https://… trang gốc" } ],
  "gaps":     [ "Điều chưa tìm thấy / chưa xác minh" ]
}
```

Mục nào không có dữ liệu thì để mảng rỗng. `verdict`: `hon` = MANI hơn · `bang` = tương đương · `kem` = MANI kém · `khac` = khác loại, không so được.

## 6. Kiểm tra

- Trạng thái hàng chờ: workflow **Kiểm tra** ▸ ping `training?action=mcStatus&key=<8 ký tự cuối Script ID>&full=1`.
- Mở lại yêu cầu đang chờ: `training?action=mcNext&key=…`.
- Tối đa 2 phiên chạy cùng lúc; yêu cầu thêm nằm trong hàng chờ và tự chạy khi có chỗ.
