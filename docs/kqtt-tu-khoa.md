# Tải KQTT theo từ khoá từ muasamcong ("Hỗ trợ lập giá dự thầu") — quy tắc + prompt làm việc

> Ghi 11/12/2026 theo yêu cầu người dùng, chốt lựa chọn cùng ngày. Phần A = **quy tắc** (cách người dùng đang tải tay, giữ đúng).
> Phần B = **prompt** dán vào phiên Claude mới để xây luồng tự động.
>
> **ĐÃ LÀM 11/12/2026**: tender-info `MMH_WatchKqtt.gs` + tiện ích "MMH Tải hồ sơ thầu" v1.8 (popup ▸ KQTT THEO TỪ KHOÁ). Chi tiết kỹ thuật: CLAUDE.md của kho này (mục 11/12/2026).

---

## A. QUY TẮC — luồng tải tay (giữ đúng khi tự động hoá)

1. Trình duyệt **đăng nhập muasamcong.mpi.gov.vn bằng TÀI KHOẢN NHÀ THẦU** của MMH (góc phải: mã `vn…`, vai "Nhà thầu").
   Đăng nhập = Tên đăng nhập + Mật khẩu + reCAPTCHA "I'm not a robot" + mã 6 số Google Authenticator. **Người dùng luôn TỰ đăng nhập** (không tự động hoá bước này).
2. **Trang cá nhân ▸ Hỗ trợ lập giá dự thầu**.
3. Tab **Hàng hóa** ▸ tab con **Thiết bị, vật tư y tế** (không phải "Hàng hóa ngoài thuốc…", không phải tab thuốc).
4. Ô **Từ khóa**: gõ **1 từ khoá mỗi lần**. Chế độ khớp: Khớp tất cả từ (phân biệt dấu) — mặc định · Khớp từ hoặc một số từ · Khớp chính xác cụm từ.
   Các ô khác để trống (Không chứa từ · Chủ đầu tư · Nhà thầu · Số quyết định · Ngày ban hành quyết định).
5. **Thời gian đăng tải KQLCNT**: từ ngày — đến ngày (dd/mm/yyyy).
6. **Tìm kiếm** ⇒ "Tìm thấy N kết quả" + bảng (Tên thiết bị, vật tư y tế · Đơn vị tính · Khối lượng · Xuất xứ · Mã HS · Ký mã hiệu · Nhãn hiệu ·
   Hãng sản xuất · Chủng loại (model) · Số lưu hành / giấy phép nhập khẩu · Năm sản xuất · Cấu hình …).
7. **Xuất Excel** ⇒ file .xlsx. Ví dụ: "Dao", 01/01/2024 → 01/05/2024 ⇒ 830 kết quả.

**Từ khoá** = mọi "từ gốc" của 14 nhóm sản phẩm trong `WTT_KWDEF` (`backends/tender-info/MMH_WatchTarget.gs`, cột 3); bản người dùng sửa:
tab **"Từ khoá"** của Sheet "Tổng hợp tài liệu thầu đã tải" (`wttKwLoad_`).

**Lựa chọn người dùng đã chốt (11/12/2026)**
- **Không làm lượt tải đầu**: người dùng ĐÃ tải tay, đã có sẵn danh sách / file. Luồng mới chỉ tải **tiếp** từ ngày cuối đã có.
- **1 file Google Sheet = 1 SẢN PHẨM** (nhóm sản phẩm), **mỗi tab = 1 từ khoá** có thể liên quan sản phẩm đó.
- **Đăng nhập: người dùng tự làm** (không lưu mật khẩu / khoá Authenticator ở đâu cả).
- **Chạy 1 tháng 1 lần**: tới lịch ⇒ **email nhắc** "Hãy đăng nhập muasamcong để hệ thống tự tải KQTT" ⇒ người dùng đăng nhập ⇒ hệ thống tự tải.
  Ngoài ra có nút **"Cập nhật KQTT mới nhất"** để chạy bất kỳ lúc nào.
- **Không tải trùng**: mỗi từ khoá nhớ "đã có dữ liệu tới ngày nào" ⇒ chỉ tải từ ngày đó tới hôm nay.

---

## B. PROMPT cho phiên làm việc mới (dán nguyên phần dưới)

```md
# Việc cần làm: luồng tự động "Cập nhật KQTT mới nhất" — tải kết quả trúng thầu theo từ khoá từ muasamcong, 1 tháng / lần

Trả lời bằng tiếng Việt. Đọc trước: mmh-backend ▸ CLAUDE.md, docs/kqtt-tu-khoa.md (phần A = quy tắc tải tay + lựa chọn đã chốt, giữ đúng),
backends/tender-info/MMH_WatchTarget.gs (WTT_KWDEF, wttKwLoad_, tab "Từ khoá"), MMH_WatchExt.gs (lệnh của tiện ích, phiên email),
MMH_WatchMerge.gs (đọc Excel muasamcong ⇒ Google Sheet, khớp cột theo TÊN: wtmParse_ / wtmMatch_), training ▸ RH_MailRelay.gs +
MMH_MailStyle.gs (email tự động qua mmh.notify), và kho Tender-Result ▸ theo-doi/tien-ich/ (tiện ích Chrome "MMH Tải hồ sơ thầu":
bg.js điều phối, page.js chạy trong trang muasamcong; app Theo dõi gói thầu gửi `postMessage {mmhExt:'kick'}`).

## Bối cảnh
Người dùng đang tải tay: tài khoản NHÀ THẦU trên muasamcong ▸ Trang cá nhân ▸ Hỗ trợ lập giá dự thầu ▸ Hàng hóa ▸ Thiết bị, vật tư y tế ▸
gõ 1 từ khoá ▸ Thời gian đăng tải KQLCNT (từ – đến) ▸ Tìm kiếm ▸ Xuất Excel. Người dùng ĐÃ tải dữ liệu cũ và có danh sách / file sẵn ⇒
KHÔNG làm lượt tải đầu; chỉ tải TIẾP từ ngày cuối đã có tới hôm nay.

## Mục tiêu
1. **Tự hẹn 1 tháng / lần** (ngày + giờ hỏi người dùng, gợi ý 8:30 ngày 01, ngày nghỉ ⇒ ngày làm việc kế tiếp theo lịch MMH RPL_CAL):
   máy chủ đánh dấu "đến lượt cập nhật KQTT tháng yyyy-mm" ⇒ gửi **email nhắc** (MMH_MailStyle, hàng chờ mmh.notify) + chuông RH_Notify:
   "Hãy đăng nhập muasamcong bằng tài khoản nhà thầu trên Chrome đã cài tiện ích để hệ thống tự tải kết quả trúng thầu theo từ khoá",
   kèm link trang đăng nhập + link app. Chưa xong sau 2 ngày làm việc ⇒ nhắc lại 1 lần. Người nhận: Script Property (hỏi người dùng).
2. Tiện ích (đang mở trên Chrome) thấy lượt tháng chưa xong + trình duyệt ĐÃ có phiên nhà thầu ⇒ **tự chạy**, không cần bấm thêm.
   Chưa đăng nhập ⇒ chờ, kiểm lại mỗi vài phút; popup tiện ích hiện "Cần đăng nhập muasamcong".
3. Nút **"Cập nhật KQTT mới nhất"** (popup tiện ích — xem mục Giao diện dưới; app Theo dõi gói thầu gửi `postMessage {mmhExt:'kqtt'}`) chạy ngay bất kỳ lúc nào.
4. Mỗi từ khoá: đọc "đã có tới ngày X" ⇒ tìm X − 2 ngày → hôm nay ⇒ Xuất Excel ⇒ ghi vào đúng tab ⇒ bỏ dòng trùng ⇒ cập nhật nhật ký.
5. Xong lượt ⇒ email tóm tắt ngắn cho người dùng: số từ khoá, số dòng mới từng sản phẩm, từ khoá lỗi; link từng file Sheet.

## Giao diện trong popup tiện ích "MMH Tải hồ sơ thầu" (bắt buộc — người dùng yêu cầu 11/12/2026)
Popup hiện có (v1.7.0): dòng trạng thái Agent · số gói chờ tải · nút Tải ngay / Bật lại / Mở app · Tên máy · nhật ký. Thêm 1 khối
**"KQTT theo từ khoá"** ngay trong popup đó (không làm popup / tiện ích riêng):
1. Dòng trạng thái: phiên nhà thầu muasamcong (Đã đăng nhập · tài khoản vn… / Chưa đăng nhập) · lượt tháng (Đến lượt / Đã xong dd/mm) ·
   tiến độ "đang tải từ khoá x / y · <từ khoá> · <khoảng ngày>".
2. Nút **"Đăng nhập muasamcong"** ⇒ mở trang đăng nhập muasamcong trong 1 TAB THƯỜNG (không thu nhỏ) để người dùng tự làm đủ bước
   (tên đăng nhập, mật khẩu, reCAPTCHA, mã Google Authenticator). Tiện ích theo dõi tab đó: thấy đã vào được Trang cá nhân / có phiên nhà thầu
   ⇒ TỰ KÍCH HOẠT: soát dữ liệu hiện có (đọc "đã có tới ngày" của mọi từ khoá từ nhật ký / tab cũ) ⇒ tải tiếp tự động TẤT CẢ từ khoá tới hôm nay.
   Không cần bấm thêm. Email nhắc hằng tháng cũng dẫn tới đúng bước này.
3. Nút **"Cập nhật KQTT mới nhất"** (khi đã có phiên) = chạy ngay như bước 2; **"Tạm dừng"** giữ chỗ dở.
4. **Thêm từ khoá mới**: ô nhập + chọn sản phẩm (file Sheet) ⇒ tiện ích hỏi máy chủ `kqttKwCheck` xem từ khoá ĐÃ CÓ chưa
   (so với mọi tab của mọi file sản phẩm + tab "Từ khoá"; so cả bỏ dấu / hoa thường / bỏ "*" để báo "gần giống: …", nhưng tìm trên trang vẫn
   theo đúng chữ có dấu người dùng gõ vì trang phân biệt dấu):
   - Đã có ⇒ báo "Đã có ở <sản phẩm> ▸ tab <từ khoá>, dữ liệu tới dd/mm/yyyy" ⇒ nút "Tải tiếp tới hôm nay".
   - Chưa có ⇒ gợi ý khoảng **01/01/2024 → hôm nay** (sửa được), chọn chế độ khớp (gợi ý theo số chữ) ⇒ "Thêm & tải" ⇒ máy chủ tạo tab mới
     trong file sản phẩm đã chọn + dòng nhật ký + thêm vào tab "Từ khoá" (nhóm tương ứng) ⇒ tải ngay, ghi log; các lượt tháng sau tự tải tiếp.
5. Nhật ký popup có dòng riêng cho KQTT (✓ <từ khoá>: +n dòng (từ – đến) · ! lỗi …); chi tiết đầy đủ ở tab "NHẬT KÝ TẢI".
6. Việc tải hồ sơ thầu cũ (gói chờ tải, file cần Agent) và việc KQTT chạy LẦN LƯỢT, không chạy cùng lúc trên 1 máy; KQTT đang chạy ⇒ tạm nhường.

## Đăng nhập
- **Người dùng tự đăng nhập** (mật khẩu + reCAPTCHA + Google Authenticator). KHÔNG lưu mật khẩu / khoá Authenticator ở đâu, KHÔNG tự
  điền / vượt reCAPTCHA.
- Tiện ích kiểm phiên trước mỗi từ khoá. Hết phiên giữa chừng ⇒ dừng, giữ chỗ dở (từ khoá + khoảng ngày), báo "Cần đăng nhập lại";
  đăng nhập lại ⇒ tự chạy tiếp đúng chỗ.

## Lưu dữ liệu (người dùng chốt)
- **1 file Google Sheet = 1 SẢN PHẨM** (14 nhóm của WTT_KWDEF: Dao phẫu thuật · Chỉ khâu · Kim khâu (Eyeless) · Kìm/kẹp/panh · Móc ·
  Trocar · Ghim da · Kéo · Trâm nội nha · Mũi khoan · Composite · Bond · Tẩy trắng · Đánh bóng/mài kẽ), **mỗi tab = 1 từ khoá**.
- **Trước hết tìm file người dùng đã có** (hỏi link thư mục Drive / danh sách file; dùng connector Google Drive / Sheets để đọc):
  dùng lại đúng các file + tab đó, không tạo trùng. Nếu file cũ không theo cấu trúc trên ⇒ đề xuất cách chuyển, hỏi trước khi sửa.
  Từ khoá chưa có tab ⇒ tạo tab mới; sản phẩm chưa có file ⇒ tạo file mới (mmh.product làm chủ, cạnh thư mục "Tự động tải thông tin thầu"),
  ID file theo sản phẩm lưu ở Script Property.
- Mốc "đã có tới ngày": lấy từ dữ liệu cũ (ngày đăng tải KQLCNT lớn nhất trong tab; tab không có cột ngày ⇒ hỏi người dùng ngày đã tải tới).
  Ghi vào tab **"NHẬT KÝ TẢI"** (trong từng file hoặc 1 file chung — đề xuất): Từ khoá · Sản phẩm · Chế độ khớp · Đã có tới ngày ·
  Lượt cuối (giờ, khoảng ngày, số dòng mới) · Trạng thái (Xong / Đang tải / Lỗi + lý do). Chỉ đẩy "đã có tới ngày" khi khoảng đó ghi xong.
- Cột tab: giữ nguyên cột của file Excel muasamcong (khớp theo TÊN tiêu đề, không theo vị trí, như MMH_WatchMerge.gs) + "Ngày tải" +
  "Khoá dòng" (ẩn). Tab cũ không có Khoá dòng ⇒ tính khoá cho dòng cũ 1 lần.
- **Chống trùng**: khoá = băm (tên hàng + ký mã hiệu + hãng + khối lượng + đơn giá/thành tiền + số TBMT/số QĐ/chủ đầu tư nếu có);
  đã có ⇒ bỏ. Lùi 2 ngày mỗi lượt để không sót, khoá dòng lo phần lặp.
- File Excel gốc lưu Drive: "Tự động tải thông tin thầu ▸ KQTT theo từ khoá ▸ <sản phẩm> ▸ <từ khoá>_<từ>_<đến>.xlsx".

## Cách chạy kỹ thuật
- Chạy TRONG Chrome của người dùng ⇒ thêm 1 loại việc mới vào **tiện ích hiện có** (không viết tiện ích thứ 2). Máy phiên Claude bị
  muasamcong chặn; GitHub Actions không có phiên nhà thầu.
- Trước khi code: nhờ người dùng lưu **HAR** (DevTools ▸ Network) của 1 lần Tìm kiếm + Xuất Excel trên trang Hỗ trợ lập giá dự thầu ⇒
  xem API (URL, tham số từ khoá / chế độ khớp / ngày / tab Thiết bị vật tư y tế, phân trang, giới hạn số dòng xuất, token ở cookie hay header).
  Gọi được API trong trang (page.js, cùng phiên) ⇒ gọi API; không được ⇒ bấm giao diện như người và bắt file tải xuống.
- Từ gốc có "*" (blade*, suture*, forcep*…) ⇒ bỏ "*" (trang không hiểu); cụm nhiều chữ ⇒ "Khớp chính xác cụm từ"; 1 chữ ⇒ "Khớp tất cả từ".
  Từ khoá đã có tab cũ ⇒ dùng đúng chế độ khớp người dùng đã dùng (hỏi nếu không rõ). Ghi chế độ vào nhật ký.
- Từ rất chung (dao, chỉ, file, bond, kéo, kẹp, strip…): vẫn tải đủ; thêm cột "Loại trừ?" theo cụm loại trừ cột 4 WTT_KWDEF, KHÔNG xoá dòng.
- Kết quả quá nhiều / xuất Excel bị giới hạn ⇒ chia khoảng ngày nhỏ hơn; kiểm số dòng Excel = "Tìm thấy N kết quả".
- Nghỉ 3–8 giây giữa 2 lần tìm, chạy tuần tự (~1 từ khoá / phút) để không quá tải trang, tránh khoá tài khoản.
- Máy chủ tender-info: lệnh mới thêm vào WTX.ACTIONS (phiên email như tiện ích), vd. `kqttKwList` (từ khoá + sản phẩm + đã có tới ngày +
  lượt tháng đang mở) · `kqttKwPut` (file/dòng của 1 từ khoá + khoảng ngày, chia khúc như botFile) · `kqttKwDone` · `kqttKwCheck` (từ khoá đã có chưa + gần giống) · `kqttKwAdd` (tạo tab + nhật ký + thêm vào tab "Từ khoá"). Lịch tháng + email nhắc:
  trigger có sẵn (wtTick) hoặc Training Hub hwWarm, email qua `mmhAutoMail_`. ScriptLock ngắn, đọc file trước khi giữ khoá.
- Quy trình kho: backend PR → gộp → Deploy xanh, rồi tiện ích (tăng phiên bản + zip `theo-doi/MMH_Tai_ho_so_thau.zip`) / app;
  cập nhật CLAUDE.md mmh-backend + docs/kqtt-tu-khoa.md. Thử: máy chủ giả + trang muasamcong giả (như Tender-Result tools/ext-test/run.mjs).

## Hỏi người dùng trước khi code (gom 1 lần)
1. Link thư mục / danh sách các file KQTT đã tải (file nào là sản phẩm nào, tab nào là từ khoá nào, chế độ khớp đã dùng).
2. File HAR của 1 lần Tìm kiếm + Xuất Excel.
3. Ngày + giờ chạy hằng tháng; email người nhận nhắc đăng nhập + email tóm tắt.
4. Từ khoá có trong file cũ mà không có trong tab "Từ khoá" (và ngược lại) ⇒ thêm vào tab "Từ khoá" hay chỉ tải theo file cũ?
```

## File dữ liệu trên Drive (tạo 11/12/2026, chủ sở hữu mmh.product)

Máy chủ tự nhớ ID ở Script Properties của tender-info: `KQ_CTRL` (file danh mục) và `KQ_FILES` (mã nhóm ⇒ ID file sản phẩm). Không xoá / đổi tên thư mục; mất ID ⇒ máy chủ tạo file mới.

- Thư mục "KQTT theo từ khoá" (trong "Tự động tải thông tin thầu"): https://drive.google.com/drive/folders/1IUWgE6kLPnVZqAwL_NroL3_x5s-h18EX
- Danh mục & nhật ký: https://docs.google.com/spreadsheets/d/1QHaP-B6gw_YLrVYNry54rkg7Jlq1Zq0lBxpsvDhuVRs/edit (tab Nhóm sản phẩm = link mọi file sản phẩm)
- Ví dụ file sản phẩm: Composite (MMG) `1XV_l43z4Sw-YvmZ0Yh7pxUTEqNoE2VngC5APtDlETuw` · Trâm nội nha cầm tay `15Vw6lee-ojA07ZpC7nNXoqRypVKAba2uj3CIKxMYBIE` · Kìm đính da (Manipler) `1zLqBkobPgOuk0SaHqfN6EQp448d9zcQHsJcG0IgoDP8`
- Xem đủ link: `botKqtt op=status` (trả `ctrl` + `files`).

---

## C. BỘ TỪ KHOÁ GHIM DA + SỐ CA MỔ (24/12/2026, người dùng yêu cầu)

Mục đích: ① không sót dòng ghim da nào · ② đếm số ca mổ của các chuyên khoa có thể đóng da bằng ghim, từ mặt hàng mà **mỗi ca dùng đúng 1 cái / 1 bộ**.
Trang tìm đúng từng chữ có dấu ⇒ dùng từ gốc 1 chữ. Từ mới tải từ 01/01/2024.

| Nhóm (1 file Sheet) | Từ khoá | Dùng để |
|---|---|---|
| `NG-MANIPLER` Kìm đính da | da · bấm · Skin · Staple · Staples · Manipler · đóng vết · vết mổ | phủ đủ tên ghim da + cách đóng da khác (keo, băng dán); đã có sẵn: Ghim · Stapler · Khâu da · Đính da · kìm · kẹp |
| `NG-KHOP` Thay khớp háng, gối | háng · khớp · gối · chỏm · chuôi · cối · xi măng | 1 bộ khớp háng / gối = 1 ca |
| `NG-CTCH` Kết hợp xương | nẹp · đinh | 1 nẹp hoặc 1 đinh nội tủy ≈ 1 ca |
| `NG-CK` Chuyên khoa khác | sống · đĩa đệm · đa trục | mổ cột sống |
| | sọ · não · vá màng | mổ sọ não (1 miếng vá màng cứng / 1 bộ vá sọ ≈ 1 ca) |
| | phổi · van tim · mạch nhân tạo | mổ tim hở (1 phổi nhân tạo = 1 ca) |
| | khâu nối · thoát vị · bụng | mổ bụng mở, thoát vị (1 lưới = 1 ca) |
| | đẻ · lấy thai · sanh · sản khoa | mổ lấy thai (bộ khăn mổ lấy thai) |
| | bỏng | ghép da (ghép / lấy da đã có trong "da") |
| | khăn · săng · toan | bộ khăn mổ theo chuyên khoa (1 bộ = 1 ca) — con số đối chiếu chung |
| | dẫn lưu | bộ dẫn lưu vết mổ kín ≈ 1 ca mổ lớn |

Không thêm: **vít** (mỗi ca nhiều vít, không suy ra số ca; vít cột sống đã có trong "sống" / "đa trục") · đùi, chày (đã có trong "nẹp", "đinh", "xương") · tim, vú, giáp, áp lực (nhiều dòng không liên quan).
Khi phân tích: một mặt hàng nằm ở nhiều tab ⇒ gộp theo số TBMT + tên hàng + nhà thầu trước khi cộng; số ca suy ra là **ước tính** từ hàng trúng thầu của bệnh viện công lập.

**Tải theo lượt ngắn + email khi xong (máy chủ v1.3)**: tiện ích tự bỏ lượt chạy quá 3 giờ ⇒ `op=list` chỉ bật số từ khoá vừa ~60 khoảng ngày, xong lượt tiện ích tự hỏi lại và chạy tiếp.
`op=batch {title, kws}` = bộ tải trước mọi từ khoá khác; đủ bộ ⇒ 1 email (số dòng từng từ khoá + link file), KHÔNG đánh dấu tháng. Đặt bộ: workflow **KQTT theo từ khoá — áp dụng bộ từ khoá** ▸ mode `run`, batch `1`; xem còn chờ gì: `op=batch` không tham số.
