# Market Competition — kho nghiên cứu đối thủ (11/12/2026)

App **Tender Result ▸ Đối thủ**: chọn nhóm sản phẩm ⇒ chọn hãng ⇒ hồ sơ cạnh tranh. Phần số liệu thầu (thị phần, giá, cơ sở đổi hãng) app tự tính.
Phần **nghiên cứu sâu** (hồ sơ hãng, thông số từng mã so với MANI, vì sao trượt, điểm MANI còn yếu, hình ảnh, tài liệu) do một **phiên Claude** làm
theo tài liệu này mỗi khi người dùng bấm **Cập nhật nghiên cứu**. Không gọi API trả phí: phiên chạy bằng gói thuê bao của người dùng (Routine).

Máy chủ: Training Hub ▸ `backends/training/RH_MarketComp.gs` (lệnh `mc*`). Kết quả + hình ảnh + tài liệu nằm ở Google Drive **Market Competition**
(`<Chuyên khoa> ▸ <Hãng> ▸ <Nhóm sản phẩm> ▸ Hình ảnh · Tài liệu · nghien-cuu <ngày giờ>.json`), danh mục ở sổ "Market Competition · Danh mục nghiên cứu".
Kho này công khai ⇒ **không ghi kết quả nghiên cứu, giá MANI bán nhà phân phối, số liệu nội bộ vào kho**.

## 1. Thiết lập một lần (người dùng làm)

**Đã tạo 11/12/2026** (Claude tạo theo yêu cầu người dùng): Routine `trig_015Tx9btqz26PAwxMxxd8orT` "MMH Market Competition" (Opus 5.5, chỉ chạy khi được gọi, không lịch)
trên môi trường riêng **MMH Market Competition** `env_01VXNSX6K7swksuYFfceKTi1` (mạng MỞ mọi trang từ 12/12/2026 — phiên đọc được website hãng, muasamcong, wiki; phiên tự clone kho công khai, `add_repo` kho mmh-library).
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

Tin nhắn mở phiên có JSON `{id, kind, sp, g, gname, brand}`: `id` = mã yêu cầu (MC…), `kind` = `brand` (hãng × nhóm sản phẩm, mục 4) hoặc `vendor` (nhà thầu, mục 7).
`sp` = mat | rang | ngoai | nt, `g` = mã nhóm sản phẩm (vd. `MK-DAO`; nhà thầu = `NT`), `gname` = tên nhóm, `brand` = hãng đối thủ hoặc tên nhà thầu. Mỗi phiên CHỈ một yêu cầu.
Tin nhắn có thể đến ngay SAU lời dặn của Routine: đọc cả hai rồi mới bắt đầu, không kết luận "chạy thử" khi đã có tin nhắn kèm.

## 3. Công cụ và nguồn dữ liệu (phiên chạy ở môi trường mở mạng, gọi thẳng được mọi trang)

**Máy chủ Training Hub** (tiến độ, lưu tệp, kết quả): URL = `backends.json ▸ training.url`, `key` = 8 ký tự cuối `training.scriptId`. POST dạng form: `curl -sS -L "$URL" --data-urlencode action=… --data-urlencode key=… …`.

| Lệnh | Dùng khi | Tham số |
|---|---|---|
| `mcStep` | bắt đầu mỗi bước | `id`, `step` (câu ngắn, hiện trên app), `pct` 0–99, `session` (link phiên, lần đầu) |
| `mcFolder` | cần thư mục Drive | `id` ⇒ `prod`, `img`, `doc` (id + link) |
| `mcFile` | lưu 1 hình ảnh / tài liệu | `id`, `kind` img \| doc, `name`, `mime`, `b64`, `src` = URL nguồn (bắt buộc) ⇒ `url` để ghi vào kết quả |
| `mcFile` kind `out` | lưu tệp KẾT QUẢ do phiên tự dựng (file Excel so sánh đầy đủ; JSON kết quả lớn) | `id`, `kind=out`, `name` (vd. `MANI so voi <Hãng> - <nhóm>.xlsx`), `mime`, `b64` (không cần `src`) ⇒ `url` (link tải), `view`, `id` |
| `mcPut` | gửi kết quả | `id`, `data` = chuỗi JSON (mục 5 / 7). Thiếu nguồn ⇒ mã `SRC`; thiếu bước ⇒ mã `DEPTH` kèm danh sách ⇒ làm tiếp rồi gửi lại |
| `mcFail` | không làm được | `id`, `error` (1 câu, nói rõ thiếu gì) |

**Máy chủ dữ liệu thầu tender-info** — lệnh `botComp` (chỉ đọc): URL = `backends.json ▸ tender-info.url`, `key` = 8 ký tự cuối `tender-info.scriptId`. Lượt đầu có thể mất 30–90 giây.

| `op` | Trả về | Tham số |
|---|---|---|
| `status` | số dòng 2 file tổng (hàng hóa trúng thầu · nhà thầu tham dự), tên cột | |
| `brand` | mọi dòng hàng hóa trúng thầu có hãng / nhãn hiệu khớp: ký mã hiệu, model, xuất xứ, số lưu hành, cấu hình, SL, đơn giá, nhà thầu trúng, số TBMT, phần / lô | `q` = các cách viết tên hãng cách nhau `\|` (khớp chứa chuỗi, CÓ phân biệt dấu), `item` = lọc tên hàng (vd. `dao\|knife`), `off`, `n` ≤ 400 |
| `vendor` | 1 nhà thầu: `sum` (số phần dự · trúng · trượt · giá trị trúng · lý do trượt theo nhóm · theo năm · các cách viết tên · mã số thuế) + `bid` (từng phần đã dự: giá dự thầu, kết quả, lý do không đáp ứng) + `won` (hàng hóa đã trúng kèm nhóm sản phẩm MMH) | `q` = tên nhà thầu viết ĐÚNG DẤU như trên muasamcong, bỏ "Công ty TNHH…" (vd. `Legatek`, `Hùng Vĩ\|HUNG VI`), `off`, `n` |
| `lots` | MỌI nhà thầu tham dự + hàng hóa trúng của các gói ⇒ ai thắng ai, giá từng bên, lý do loại | `nos` = số TBMT cách dấu phẩy, ≤ 40 |
| `files` | hồ sơ đã tải của gói: HSMT, biên bản mở thầu, báo cáo đánh giá, quyết định (id + link); `agent` = tài liệu chưa tải được | `nos` |
| `blob` / `text` | nguyên file (base64) / chữ đã đọc của 1 tài liệu. PDF quét: dùng `blob` rồi tự `pdftotext` / `ocrmypdf -l vie` (`apt-get install -y poppler-utils ocrmypdf tesseract-ocr-vie`) | `id` |
| `stat` | tiến độ thật từng gói + tự đặt tải phần hồ sơ còn thiếu (kết quả tải về sau, không chờ) | `nos` |

**Lịch sử trúng thầu 2023 → nay**: kho `Tender-Result` ▸ `raw/KQTT/<thư mục ngày mới nhất>/KQTT <từ khoá>.xlsx` (xuất nguyên trạng từ muasamcong) + `processed/`. `botComp op=brand` chỉ có gói bot đã tải (chủ yếu từ 2025) nhưng đủ cột và nối được với nhà thầu tham dự.
**Sản phẩm MANI**: kho riêng tư `mmh-library` — nạp công cụ `add_repo` (ToolSearch `select:mcp__claude-code-remote__add_repo`), gắn `ManiMedicalHanoi/mmh-library` rồi clone; KHÔNG dùng thư mục `Confidential/`, bảng giá đại lý. Không gắn được ⇒ wiki công khai https://manimedicalhanoi.github.io/mmh-library/ (mở từng trang sản phẩm, ghi URL trang).
**Website hãng, FDA, GUDID, cơ quan đăng ký**: mở TRANG THẬT bằng WebFetch / curl (không dừng ở đoạn trích của công cụ tìm kiếm). Một URL chỉ được ghi làm `src` khi phiên đã mở và đọc được nội dung ở đó.
**Kỹ năng**: `mmh-competitor-compare` (quy tắc ghép mã, phân loại lý do trượt `references/analysis-rules.md`, hồ sơ nhóm sản phẩm `product-profiles.md`). Phần "xuất dữ liệu qua GitHub Actions" của kỹ năng KHÔNG dùng ở đây — thay bằng `botComp`.
**Agent phụ**: nên chạy song song 2 agent cho phần web (một đọc thông số từng dòng sản phẩm, một đọc pháp nhân · chứng nhận · nhà phân phối · tin tức) trong lúc phiên chính xử lý dữ liệu thầu.

## 4. Nghiên cứu HÃNG × nhóm sản phẩm (`kind: brand`) — các bước, báo `mcStep` ở đầu mỗi bước

Một lượt đủ bước thường mất 30–60 phút. Xong dưới 15 phút gần như chắc chắn là thiếu bước; máy chủ sẽ từ chối (`DEPTH`).

| % | Bước (chữ hiện trên app) | Việc phải làm | Ghi vào `audit` |
|---|---|---|---|
| 5 | Đọc dữ liệu trúng thầu của hãng | KQTT lịch sử (Tender-Result) + `botComp op=brand`: mọi mã hãng đã trúng, SL, giá thấp / trung bình / cao theo mã, theo năm, chủ đầu tư, **nhà phân phối** (nhà thầu trúng), số lưu hành, xuất xứ kê khai | `kqtt_rows` |
| 20 | Đọc thông số trên trang của hãng | mở trang sản phẩm từng dòng, catalogue PDF, IFU, FDA 510(k) / GUDID, chứng nhận CE / ISO: thông số từng mã (kích thước, vật liệu, góc, lớp phủ, đóng gói, tiệt trùng, hạn dùng), pháp nhân, nhà máy, năm ra sản phẩm | `site_pages` = số trang đã mở đọc |
| 35 | Tải hình ảnh và tài liệu sản phẩm | ảnh từng dòng sản phẩm (ưu tiên ảnh hãng), catalogue, IFU, tờ rơi ⇒ `mcFile` (mỗi tệp kèm URL trang gốc) | `images`, `docs` |
| 50 | Ghép mã với sản phẩm MANI | thông số MANI từ MMH Library; mỗi mã hãng ghép mã MANI gần nhất (cùng loại, cùng cỡ), so TỪNG thông số + giá trúng hai bên; liệt kê mã hãng có mà MANI chưa có và ngược lại | `mani_src` = library \| wiki, `codes` = số mã đã ghép |
| 65 | Tìm các gói hãng trượt và lý do | với TỪNG nhà phân phối của hãng: `botComp op=vendor` ⇒ các phần đã dự thuộc nhóm sản phẩm này; phần trượt ⇒ `op=lots` xem ai trúng, giá chênh bao nhiêu %, lý do loại; phân loại giá / kỹ thuật / hồ sơ; phần hãng thắng nhà phân phối của MMH (Hùng Vĩ, I-Care, Meci, S.P.I, Nam Dũng, Việt Thái) | `dists` = số nhà phân phối đã xét, `bid_lots`, `lose_lots`, `lots_read` |
| 80 | Đọc yêu cầu kỹ thuật trong hồ sơ mời thầu | `op=files` cho các gói có phần trượt vì kỹ thuật + 3–5 gói lớn nhất hãng trúng ⇒ `op=blob` ⇒ đọc Chương V (yêu cầu kỹ thuật của đúng phần), tiêu chuẩn đánh giá, báo cáo đánh giá: thông số nào loại hãng, thông số nào viết theo cấu hình của hãng, MANI có đáp ứng không; trích NGUYÊN VĂN câu yêu cầu. Gói thiếu hồ sơ ⇒ `op=stat` để đặt tải, ghi vào `gaps` | `hsmt_docs` = số tài liệu đã đọc chữ |
| 86 | Dựng file Excel và các bảng chi tiết | **làm đúng Bước 7 + Bước 8 của kỹ năng `mmh-competitor-compare`**: đề xuất theo mã nhóm A → E, rồi dựng file Excel Style M bằng `scripts/xlsx_kit.py` với ĐỦ các tab của kỹ năng (So sánh theo mã · So sánh chung · Đề xuất theo mã · Đề xuất theo nhóm · Mã MANI có mà đối thủ chưa có · Đối thủ trượt — phần trọng tâm · Đối thủ trượt — tất cả · Trượt theo nhóm lý do × hãng trúng · HSMT — yêu cầu kỹ thuật và kết quả · Đối thủ thắng NPP của MMH · Hãng trúng theo cỡ / loại · Nguồn và giới hạn) ⇒ `mcFile kind=out` ⇒ ghi vào `files`. Cùng dữ liệu đó đưa vào `sheets` (mỗi tab 1 bảng: `name`, `title`, `note`, `head`, `rows`; mỗi dòng có cột Nguồn = URL) để app hiển thị ở trang xem toàn màn hình. Máy chủ giữ 400 dòng đầu mỗi bảng (file Excel giữ đủ) | `excel_tabs` |
| 92 | Viết kết luận và gửi kết quả | điểm MANI còn yếu (có số liệu), mã MANI nên chào theo nhóm A–E, dòng thời gian, `gaps` ⇒ `mcPut`. JSON lớn hơn ~1 MB: lưu `ket-qua.json` bằng `mcFile kind=out` (mime `application/json`) rồi gọi `mcPut` với `file=<id>` thay cho `data` | `minutes` |

Quy tắc bắt buộc:
- **Mọi dữ kiện có đường dẫn nguồn** (`src` = URL đã mở được: trang hãng, FDA, file Drive đã lưu bằng `mcFile`, trang wiki MMH Library, trang gói thầu muasamcong `https://muasamcong.mof.gov.vn/…` hoặc link hồ sơ Drive từ `op=files`). Không có nguồn ⇒ không ghi dữ kiện; ghi "chưa tìm thấy" vào `gaps`.
- **Không bỏ bước.** Bước nào không làm được phải ghi lý do cụ thể (≥ 20 ký tự, nói đã thử gì) vào `audit.skipped.<tên số>`; không tự viết lý do chung chung để qua cổng.
- Không suy đoán, không viết kiểu quảng cáo. Số liệu thầu ghi kèm số TBMT. Thông số hai bên phải cùng đơn vị.
- Không đưa giá MANI bán nhà phân phối, số nội bộ vào kết quả. Giá trúng thầu là dữ liệu công khai, ghi được.
- KHÔNG commit, push, tạo PR ở bất kỳ kho nào. Tài liệu có bản quyền chỉ lưu vào Drive qua `mcFile`.
- Gặp lỗi không qua được ⇒ `mcFail` 1 câu nói rõ; quá 150 phút không báo tiến độ ⇒ máy chủ ghi "Quá giờ".

## 5. Mẫu kết quả hãng (`mcPut data`)

```json
{
  "v": 2,
  "summary": "2–3 câu: hãng mạnh ở đâu, MANI hơn / kém ở đâu, việc nên làm.",
  "audit": { "kqtt_rows": 0, "site_pages": 0, "images": 0, "docs": 0, "mani_src": "library", "codes": 0, "dists": 0, "bid_lots": 0, "lose_lots": 0, "lots_read": 0, "hsmt_docs": 0, "minutes": 0,
             "skipped": { "hsmt_docs": "lý do cụ thể nếu bỏ bước" } },
  "profile": { "maker": "Tên pháp nhân", "country": "Nước", "site": "https://…", "certs": ["CE", "FDA 510(k) K…"], "src": ["https://…"],
               "dist": [ { "name": "Nhà phân phối tại Việt Nam", "role": "nhập khẩu / dự thầu", "lots": 0, "win": 0, "src": "https://…" } ] },
  "products": [ { "code": "Mã hãng", "name": "Tên", "type": "Loại", "img": "url từ mcFile", "src": "https://…",
                  "specs": [ { "k": "Thông số", "v": "Giá trị", "src": "https://…" } ] } ],
  "compare":  [ { "code": "Mã hãng", "mani": "Mã MANI tương ứng", "src": ["https://…"],
                  "rows": [ { "k": "Thông số", "them": "…", "mani": "…", "verdict": "hon | bang | kem | khac", "src": ["https://…", "https://…"] } ],
                  "price": { "them": 0, "mani": 0, "unit": "đ / cái, giá trúng trung bình" } } ],
  "general":  [ { "k": "Vật liệu / công nghệ / xuất xứ / chứng nhận", "them": "…", "mani": "…", "verdict": "…", "src": ["https://…"] } ],
  "wins":     [ { "tbmt": "IB…", "hosp": "Chủ đầu tư", "date": "yyyy-mm-dd", "item": "…", "qty": 0, "price": 0, "vs": "thắng nhà phân phối của MMH?", "src": "https://…" } ],
  "losses":   [ { "tbmt": "IB…", "hosp": "…", "date": "yyyy-mm-dd", "lot": "Phần / lô", "reason": "gia | ky_thuat | ho_so | khac",
                  "detail": "trích lý do, % chênh giá", "winner": "hãng / nhà thầu trúng", "src": "https://…" } ],
  "hsmt":     [ { "tbmt": "IB…", "hosp": "…", "lot": "…", "quote": "câu yêu cầu kỹ thuật nguyên văn", "note": "loại hãng nào / MANI đáp ứng không", "src": "https://… link hồ sơ" } ],
  "weak":     [ { "point": "Điểm MANI còn yếu", "detail": "…", "src": ["https://…"] } ],
  "suggest":  [ { "mani": "Mã MANI nên chào", "group": "A | B | C | D | E", "why": "…", "action": "…", "src": ["https://…"] } ],
  "timeline": [ { "d": "yyyy-mm", "text": "Sự kiện (ra sản phẩm, đổi nhà phân phối, trúng gói lớn…)", "src": "https://…" } ],
  "images":   [ { "name": "…", "url": "url từ mcFile", "src": "https://… trang gốc" } ],
  "docs":     [ { "name": "Catalogue / IFU…", "url": "link Drive", "src": "https://… trang gốc" } ],
  "files":    [ { "name": "MANI so voi <Hãng> - <nhóm>.xlsx", "url": "url từ mcFile kind=out", "view": "view từ mcFile", "tabs": 12 } ],
  "sheets":   [ { "name": "1 So sánh theo mã", "title": "SO SÁNH THEO MÃ", "note": "phạm vi, cách đọc, nguồn", "head": ["Mã hãng", "Mã MANI", "…", "Nguồn"], "rows": [["…", "…", "…", "https://…"]] } ],
  "gaps":     [ "Điều chưa tìm thấy / chưa xác minh" ]
}
```

`sheets` = đúng các tab của file Excel (cùng tên, cùng cột); số để dạng số, không ghi kèm đơn vị trong ô. App hiển thị các bảng này ở trang **Xem toàn trang** và có nút **Tải Excel** trỏ tới `files[0].url`.
Mục nào không có dữ liệu thì để mảng rỗng. `verdict`: `hon` = MANI hơn · `bang` = tương đương · `kem` = MANI kém · `khac` = khác loại, không so được.
Cổng độ sâu (`DEPTH`): cần `kqtt_rows` ≥ 1, `site_pages` ≥ 3, `bid_lots` ≥ 1, `hsmt_docs` ≥ 1, `images` ≥ 1, `docs` ≥ 1, `mani_src`, `compare` không rỗng, có `losses` khi `lose_lots` > 0, `files` có ≥ 1 file Excel đã lưu bằng `mcFile kind=out`, `sheets` ≥ 6 bảng — hoặc lý do ở `audit.skipped`.

## 6. Kiểm tra

- Trạng thái hàng chờ: `training?action=mcStatus&key=<8 ký tự cuối Script ID>&full=1`. Mở lại yêu cầu đang chờ: `mcNext`.
- Tối đa 2 phiên chạy cùng lúc; yêu cầu thêm nằm trong hàng chờ và tự chạy khi có chỗ.
- Thử dữ liệu thầu: `tender-info?action=botComp&key=<8 ký tự cuối Script ID tender-info>&op=status`.

## 7. Nghiên cứu NHÀ THẦU (`kind: vendor`, `g` = `NT`, `brand` = tên nhà thầu)

App: tab **Nhà thầu** (xếp hạng, hồ sơ, lịch sử trúng thầu theo năm, mặt hàng MANI đã trúng, bản đồ địa bàn) ▸ **Nghiên cứu nhà thầu**; bấm tên nhà thầu ở mọi danh sách cũng mở hồ sơ này.
Liên hệ chỉ lấy thông tin CÔNG KHAI của doanh nghiệp (trang công ty, đăng ký doanh nghiệp); không lấy số điện thoại / email cá nhân từ mạng xã hội. Thư mục Drive: `Nhà thầu ▸ <tên> ▸ Hồ sơ nhà thầu`.

| % | Bước | Việc phải làm | `audit` |
|---|---|---|---|
| 5 | Đọc lịch sử dự thầu của nhà thầu | `botComp op=vendor` (đọc hết các trang `bid`, `won`): tổng số phần đã dự, trúng, trượt, giá trị trúng, theo năm; các cách viết tên, mã số thuế | `bid_lots`, `win_lots`, `lose_lots` |
| 25 | Phân tích mặt hàng và hãng | từ `won` + KQTT lịch sử (lọc cột nhà thầu trúng): tỉ trọng theo chuyên khoa (nhãn khoa · nha khoa · ngoại khoa · khác) và theo nhóm sản phẩm MMH, hãng họ phân phối (SL, giá trị), có bán hàng MANI không, bán hãng nào cạnh tranh với MANI | |
| 45 | Phân tích khách hàng và địa bàn | chủ đầu tư mua nhiều nhất, tỉnh / miền, gói lớn nhất, hợp đồng còn hiệu lực | |
| 60 | Xem đối thủ cùng dự và lý do trượt | `op=lots` cho ≥ 3 gói (gói lớn nhất + gói trượt gần đây + gói đối đầu nhà phân phối của MMH): ai cùng dự, họ thắng / thua ai, chênh giá, lý do loại hay gặp | `lots_read` |
| 80 | Đọc thông tin công ty | mở trang công ty (trang Liên hệ), trang đăng ký doanh nghiệp / mã số thuế, trang nhà thầu trên muasamcong, tin tức: năm thành lập, địa chỉ, **điện thoại, email công ty** (thông tin liên hệ công khai của doanh nghiệp; đầu mối phòng thầu / kinh doanh nếu trang công ty có ghi), người đại diện, ngành nghề, quy mô, hãng công bố là nhà phân phối | `web_pages` |
| 88 | Dựng file Excel hồ sơ nhà thầu | `scripts/xlsx_kit.py` của kỹ năng: Tổng quan · Theo năm · Theo nhóm hàng · Hãng phân phối · Khách hàng · Các phần đã dự (đủ dòng, có giá dự thầu, kết quả, lý do) · Hàng đã trúng · Đối thủ cùng dự · Nguồn ⇒ `mcFile kind=out` ⇒ `files`; các bảng đó cũng đưa vào `sheets` | `excel_tabs` |
| 92 | Viết kết luận và gửi kết quả | nhà thầu này là đối tác, đối thủ hay cả hai với MMH; nên làm gì | `minutes` |

```json
{
  "v": 2, "kind": "vendor",
  "summary": "2–3 câu: quy mô, mạnh ở đâu, quan hệ với MMH (đang bán hàng MANI / bán hãng cạnh tranh), việc nên làm.",
  "audit": { "bid_lots": 0, "win_lots": 0, "lose_lots": 0, "lots_read": 0, "web_pages": 0, "minutes": 0, "skipped": {} },
  "profile": { "name": "Tên pháp nhân đầy đủ", "tax": "Mã số thuế", "addr": "…", "phone": ["số điện thoại công ty"], "email": ["email công ty"], "founded": "yyyy", "site": "https://…", "scale": "vốn, nhân sự nếu có", "src": ["https://…"],
               "contacts": [ { "name": "Đầu mối (nếu trang công ty công bố)", "role": "Phòng thầu / kinh doanh", "phone": "…", "email": "…", "src": "https://…" } ],
               "people": [ { "name": "Người đại diện", "role": "…", "src": "https://…" } ] },
  "stats": { "lots": 0, "pkgs": 0, "win": 0, "lose": 0, "winRate": 0, "winVnd": 0, "from": "yyyy", "to": "yyyy" },
  "years":    [ { "y": "2026", "lots": 0, "win": 0, "lose": 0, "winVnd": 0, "src": "https://…" } ],
  "groups":   [ { "sp": "Nhãn khoa | Nha khoa | Ngoại khoa | Khác", "group": "nhóm sản phẩm", "items": 0, "qty": 0, "vnd": 0, "share": 0, "src": "https://…" } ],
  "brands":   [ { "brand": "Hãng", "group": "…", "items": 0, "vnd": 0, "mani": "là hàng MANI / cạnh tranh với MANI / không liên quan", "src": "https://…" } ],
  "customers":[ { "hosp": "Chủ đầu tư", "prov": "Tỉnh", "pkgs": 0, "vnd": 0, "src": "https://…" } ],
  "rivals":   [ { "name": "Nhà thầu cùng dự", "met": 0, "beat": 0, "lostTo": 0, "note": "…", "src": "https://…" } ],
  "wins":     [ { "tbmt": "IB…", "hosp": "…", "date": "yyyy-mm-dd", "item": "…", "brand": "…", "vnd": 0, "src": "https://…" } ],
  "losses":   [ { "tbmt": "IB…", "hosp": "…", "lot": "…", "reason": "gia | ky_thuat | ho_so | khac", "detail": "…", "winner": "…", "src": "https://…" } ],
  "timeline": [ { "d": "yyyy-mm", "text": "…", "src": "https://…" } ],
  "news":     [ { "d": "yyyy-mm-dd", "text": "…", "src": "https://…" } ],
  "docs": [], "images": [],
  "files": [ { "name": "Ho so nha thau <tên>.xlsx", "url": "url từ mcFile kind=out", "view": "…", "tabs": 9 } ],
  "sheets": [ { "name": "Các phần đã dự", "title": "…", "note": "…", "head": ["…"], "rows": [["…"]] } ],
  "gaps": [ "Điều chưa tìm thấy" ]
}
```

Cổng độ sâu nhà thầu: `bid_lots` ≥ 1, `lots_read` ≥ 3, `web_pages` ≥ 2, `groups` không rỗng, có `wins` / `losses` khi số tương ứng > 0 — hoặc lý do ở `audit.skipped`.
Số liệu trong `stats` là của dữ liệu bot đã tải (ghi rõ khoảng thời gian `from`–`to`), không phải toàn bộ lịch sử của nhà thầu trên muasamcong.
