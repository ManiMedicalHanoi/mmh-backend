# Tải KQTT theo từ khoá từ muasamcong ("Hỗ trợ lập giá dự thầu") — quy tắc + prompt làm việc

> Ghi ngày 11/12/2026 theo yêu cầu của người dùng. Phần A là **quy tắc** (cách người dùng đang làm tay, phải giữ đúng).
> Phần B là **prompt** để dán vào một phiên Claude mới để xây luồng tự động. Phần C là các điểm cần hỏi lại người dùng.

---

## A. QUY TẮC — luồng tải tay hiện nay (giữ đúng khi tự động hoá)

1. Trình duyệt **đăng nhập muasamcong.mpi.gov.vn bằng TÀI KHOẢN NHÀ THẦU** của MMH (góc phải: mã `vn…`, vai "Nhà thầu").
   Đăng nhập = Tên đăng nhập + Mật khẩu + **reCAPTCHA "I'm not a robot"** + **mã 6 số Google Authenticator** (xác thực 2 lớp).
   Cách khác trên trang: "Đăng nhập bằng tài khoản định danh điện tử" (VNeID — cần điện thoại, không tự động được).
2. Vào **Trang cá nhân ▸ Hỗ trợ lập giá dự thầu**.
3. Chọn tab **Hàng hóa** ▸ tab con **Thiết bị, vật tư y tế** (KHÔNG phải "Hàng hóa ngoài thuốc…", không phải các tab thuốc).
4. Ô **Từ khóa** (tên hàng hóa, mã HS, xuất xứ, ký hiệu, hãng sản xuất): gõ **1 từ khoá mỗi lần**. Chế độ khớp có 3 lựa chọn:
   Khớp tất cả từ (phân biệt dấu) — mặc định · Khớp từ hoặc một số từ · Khớp chính xác cụm từ.
   Các ô khác để trống: Không chứa từ · Chủ đầu tư · Nhà thầu · Số quyết định · Ngày ban hành quyết định.
5. **Thời gian đăng tải KQLCNT**: từ ngày — đến ngày (dd/mm/yyyy).
6. Bấm **Tìm kiếm** ⇒ trang hiện "Tìm thấy N kết quả" + "Số lượng nhà thầu tham dự trung bình" + bảng
   (STT · Tên thiết bị, vật tư y tế · Đơn vị tính · Khối lượng · Xuất xứ · Mã HS · Ký mã hiệu · Nhãn hiệu · Hãng sản xuất · Chủng loại (model) ·
   Số lưu hành hoặc số giấy phép nhập khẩu · Năm sản xuất · Cấu hình … và các cột bên phải).
7. Bấm **Xuất Excel** ⇒ tải file .xlsx kết quả.
   Ví dụ người dùng đã làm: từ khoá "Dao", 01/01/2024 → 01/05/2024 ⇒ 830 kết quả.

**Danh sách từ khoá cần tải = TOÀN BỘ "từ gốc" của 14 nhóm sản phẩm** trong `WTT_KWDEF`
(`backends/tender-info/MMH_WatchTarget.gs`, cột 3) — bản người dùng đang sửa nằm ở tab **"Từ khoá"** của Sheet
"Tổng hợp tài liệu thầu đã tải" (đọc bằng `wttKwLoad_`). Nhóm: Dao phẫu thuật · Chỉ khâu · Kim khâu (Eyeless) · Kìm / kẹp / panh ·
Móc (Trabeculotomy Hook) · Trocar · Ghim da (Manipler) · Kéo · Trâm nội nha · Mũi khoan · Composite · Bond · Tẩy trắng · Đánh bóng / mài kẽ (IPR).

**Không tải trùng**: mỗi từ khoá có nhật ký "đã tải tới ngày nào" ⇒ lần sau chỉ tải từ ngày đó tới hôm nay.

---

## B. PROMPT cho phiên làm việc mới (dán nguyên phần dưới)

```md
# Việc cần làm: luồng tự động "Cập nhật KQTT mới nhất" — tải kết quả trúng thầu theo từ khoá từ muasamcong

Trả lời bằng tiếng Việt. Đọc trước: mmh-backend ▸ CLAUDE.md, docs/kqtt-tu-khoa.md (phần A = quy tắc tải tay, phải giữ đúng),
backends/tender-info/MMH_WatchTarget.gs (WTT_KWDEF, wttKwLoad_, tab "Từ khoá"), MMH_WatchExt.gs (lệnh của tiện ích),
MMH_WatchMerge.gs (đọc file Excel muasamcong ⇒ Google Sheet: wtmParse_ / wtmMatch_, khớp cột theo TÊN), và kho
Tender-Result ▸ theo-doi/tien-ich/ (tiện ích Chrome "MMH Tải hồ sơ thầu": bg.js điều phối, page.js chạy trong trang muasamcong).

## Mục tiêu
Người dùng bấm 1 nút **"Cập nhật KQTT mới nhất"** (app Theo dõi gói thầu, hoặc popup tiện ích) ⇒ hệ thống tự:
1. Lấy danh sách từ khoá = mọi "từ gốc" của 14 nhóm trong tab "Từ khoá" (mặc định WTT_KWDEF).
2. Với TỪNG từ khoá: đọc nhật ký "đã tải tới ngày X" ⇒ tìm trên muasamcong ▸ Trang cá nhân ▸ Hỗ trợ lập giá dự thầu ▸ Hàng hóa ▸
   Thiết bị, vật tư y tế, Thời gian đăng tải KQLCNT = X (lùi 2 ngày để chắc chắn) → hôm nay ⇒ Xuất Excel.
   Từ khoá chưa có nhật ký ⇒ bắt đầu từ ngày mặc định (hỏi người dùng, gợi ý 01/01/2024).
3. Ghi kết quả vào Google Sheet "dữ liệu theo từ khoá" (cấu trúc ở dưới), **bỏ dòng trùng**, rồi cập nhật nhật ký ngày đã tải.
4. Báo tiến độ: đang tải từ nào, bao nhiêu dòng mới, từ nào lỗi.

## Cách chạy (bắt buộc)
- Phải chạy TRONG TRÌNH DUYỆT CỦA NGƯỜI DÙNG đã đăng nhập tài khoản nhà thầu ⇒ làm bằng **tiện ích Chrome hiện có**
  (thêm 1 loại việc mới, không viết tiện ích thứ 2). Máy phiên Claude bị muasamcong chặn; GitHub Actions không có phiên đăng nhập nhà thầu.
- Trước khi viết code: nhờ người dùng mở DevTools ▸ Network trên trang "Hỗ trợ lập giá dự thầu", tìm 1 lần + bấm Xuất Excel, lưu **HAR**
  (hoặc chụp request) gửi cho bạn ⇒ xem trang gọi API nào (URL, tham số từ khoá / chế độ khớp / ngày / tab Thiết bị vật tư y tế,
  có giới hạn số dòng mỗi lần xuất không, token đăng nhập nằm ở cookie hay header). Nếu gọi được API ngay trong trang (page.js, cùng phiên)
  thì gọi API thay vì bấm giao diện; không được thì bấm giao diện như người (điền ô, chọn ngày, Tìm kiếm, Xuất Excel, bắt file tải xuống).
- Không đưa tài khoản / mật khẩu / mã Authenticator lên repo, máy chủ Apps Script hay chat.

## Đăng nhập — 2 cách
1. **Thủ công (làm trước, chắc chắn chạy)**: người dùng tự đăng nhập muasamcong trong Chrome. Tiện ích kiểm phiên trước mỗi lượt;
   hết phiên ⇒ dừng, giữ chỗ đang dở, báo "Cần đăng nhập lại muasamcong" (popup tiện ích + chuông RH_Notify / thông báo Chrome),
   đăng nhập lại xong bấm Tiếp tục là chạy tiếp đúng từ khoá đang dở. Đo xem phiên sống bao lâu; nếu ngắn, trong lượt tải giữ phiên
   bằng chính các lệnh tìm kiếm (không cần thêm gì).
2. **Bán tự động (đề xuất)**: tiện ích tự điền Tên đăng nhập + Mật khẩu (từ trình quản lý mật khẩu của Chrome, hoặc lưu MÃ HOÁ trong
   chrome.storage.local của máy người dùng) và **tự sinh mã 6 số Google Authenticator** từ "khoá bí mật" (TOTP seed — người dùng lấy khi
   quét lại mã QR bật 2 lớp, lưu CHỈ trên máy, chrome.storage.local; thuật toán TOTP RFC 6238 bằng Web Crypto). Người dùng chỉ còn
   tick "I'm not a robot" khi Google hiện. **Không** tìm cách vượt reCAPTCHA (không dùng dịch vụ giải captcha, không giả lập click để
   lách) — nếu reCAPTCHA đòi chọn ảnh thì báo người dùng làm. Hỏi người dùng có đồng ý lưu khoá Authenticator trên máy không (rủi ro:
   ai có máy là đăng nhập được) trước khi làm cách 2.

## Lưu dữ liệu
- Sheet (Google Sheet do mmh.product làm chủ, cạnh "Tự động tải thông tin thầu"; ID lưu Script Property): người dùng muốn
  **theo từng từ khoá**. Đề xuất rồi hỏi duyệt: 1 file "KQTT theo từ khoá", **1 tab / nhóm sản phẩm** (14 tab) có cột "Từ khoá tìm"
  — hoặc 1 tab / từ khoá (≈ 100+ tab, Google Sheet tối đa 10 triệu ô / file ⇒ có thể phải tách file theo nhóm).
- Cột: Từ khoá tìm · Nhóm sản phẩm · mọi cột của file Excel muasamcong (khớp theo TÊN tiêu đề như MMH_WatchMerge.gs, không theo vị trí) ·
  Ngày đăng tải KQLCNT / số TBMT / chủ đầu tư / nhà thầu trúng nếu file có · Ngày tải · Khoá dòng (ẩn).
- **Chống trùng**: khoá dòng = băm (từ khoá + số TBMT/số QĐ nếu có + tên hàng + ký mã hiệu + hãng + khối lượng + đơn giá);
  có rồi ⇒ bỏ qua. Lùi 2 ngày ở mỗi lượt là để không sót, chống trùng lo phần lặp.
- **Nhật ký** tab "NHẬT KÝ TẢI": Từ khoá · Nhóm · Chế độ khớp · Đã tải từ ngày · Đã tải tới ngày · Số dòng lượt cuối · Tổng dòng ·
  Lần chạy cuối · Trạng thái (Xong / Đang tải / Lỗi + lý do). Chỉ cập nhật "tới ngày" khi file của khoảng đó đã ghi xong vào Sheet.
- File Excel gốc: lưu thêm vào Drive "Tự động tải thông tin thầu ▸ KQTT theo từ khoá ▸ <từ khoá>" (đặt tên `<từ khoá>_<từ>_<đến>.xlsx`).

## Điểm kỹ thuật cần xử lý
- Từ gốc có "*" (blade*, suture*, forcep*…) ⇒ trang không hiểu "*": bỏ "*" và dùng "Khớp từ hoặc một số từ" / thử xem trang có khớp tiền tố không.
  Cụm nhiều chữ (mũi khoan, kim khâu, lưỡi dao…) ⇒ "Khớp chính xác cụm từ". Từ 1 chữ ⇒ "Khớp tất cả từ". Ghi chế độ đã dùng vào nhật ký.
- Từ rất chung (dao, chỉ, file, bond, kéo, kẹp, strip…) ra RẤT nhiều dòng nhiễu: vẫn tải đủ (dữ liệu gốc), lọc nhiễu sau bằng cụm loại trừ
  của nhóm (cột 4 WTT_KWDEF: "dao động", "chỉ định"…) ⇒ thêm cột "Loại trừ?" chứ không xoá dòng.
- Giới hạn của trang: nếu Xuất Excel bị giới hạn số dòng / kết quả quá nhiều ⇒ chia khoảng ngày (tháng ⇒ tuần) cho tới khi đủ;
  kiểm số dòng Excel = "Tìm thấy N kết quả".
- Nghỉ 3–8 giây giữa 2 lần tìm, tối đa ~1 từ khoá / phút, chạy tuần tự — không làm quá tải trang, tránh bị khoá tài khoản.
- Máy chủ tender-info: thêm lệnh mới vào WTX.ACTIONS (dùng phiên email như tiện ích): vd. `kwList` (từ khoá + ngày đã tải),
  `kwPut` (file / dòng của 1 từ khoá + khoảng ngày), `kwDone`. Ghi bằng ScriptLock ngắn, dữ liệu lớn chia khúc như wtUpload / botFile.
- Nút "Cập nhật KQTT mới nhất": app Theo dõi gói thầu ▸ `postMessage {mmhExt:'kqtt'}` (như nút Tải hiện nay `{mmhExt:'kick'}`) + nút trong popup tiện ích.
  Có thể hẹn tự chạy hằng ngày (vd. 7:00) khi máy + Chrome đang mở và còn phiên.
- Làm theo quy trình kho: backend PR → gộp → Deploy xanh, rồi tiện ích / app; tăng phiên bản tiện ích + zip `theo-doi/MMH_Tai_ho_so_thau.zip`;
  cập nhật CLAUDE.md mmh-backend + docs/kqtt-tu-khoa.md. Thử: máy chủ giả + trang muasamcong giả (như tools/ext-test/run.mjs).

## Trước khi code, hỏi người dùng (1 lần, gom lại)
1. Ngày bắt đầu cho lượt đầu (gợi ý 01/01/2024)? 2. Sheet: 1 tab / nhóm hay 1 tab / từ khoá? 3. Có đồng ý cách đăng nhập bán tự động
(lưu khoá Authenticator trên máy) không? 4. Gửi HAR của 1 lần tìm + Xuất Excel. 5. Có hẹn tự chạy hằng ngày không, mấy giờ?
```

---

## C. Ghi chú thêm

- Đây là luồng **KHÁC** luồng tải hồ sơ hiện tại (bot GitHub + tiện ích tải TBMT / HSMT / kết quả từng gói theo số TBMT, không cần đăng nhập):
  luồng này tìm theo **tên hàng hóa**, cần **tài khoản nhà thầu**, kết quả là bảng mặt hàng trúng thầu toàn quốc.
- Dữ liệu này dùng tiếp cho: kho Thị trường thầu (`tools/market/build.mjs`), Thông tin thầu MANI, Dashboard thị phần — nối sau khi có dữ liệu.
