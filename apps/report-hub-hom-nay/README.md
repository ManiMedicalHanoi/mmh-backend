# Màn hình Hôm nay của Report Hub (bản mẫu bấm thử, 26/12/2026)

Bản mẫu của màn hình hiện ra khi mở Report Hub: việc chính hôm nay, việc được giao, được nhắc, tiến độ và KPI trên một màn hình 3D.
**Chưa nối dữ liệu thật**: mọi tên người, việc, số liệu trong `js/du-lieu.js` là hư cấu. Bản đang cho xem là artifact
"Report Hub · Màn hình Hôm nay (bản mẫu)" trong tài khoản Claude của người dùng, đang chờ góp ý trước khi làm thật.

## Đã chốt khi dựng

- Chỉ là lớp giao diện THÊM lúc mở app. Report Hub đầy đủ giữ nguyên, mở bằng một nút; không đổi cách ghi dữ liệu, email, báo cáo.
- Mỗi Key task = một đế tròn có đồ vật 3D đúng loại việc (13 loại, `js/do-vat.js`). Cung quanh đế = số việc con: xanh hoàn thành, vàng đang tới lượt,
  đỏ trễ hạn, xanh nhạt chờ duyệt, xám chưa tới. Người phụ trách đứng ở nấc đang làm; người nhắc đứng cạnh, đế có viền vàng.
- Vai: Nhân viên (Hôm nay · Tuần này) · Trưởng nhóm (+ Cả nhóm · Đã giao) · Trưởng bộ phận (+ Cả bộ phận · Đã giao) · Giám đốc (+ Phòng ban · Đã giao).
- Thêm việc = gõ một câu, `docCau()` tự chọn loại việc, hạn, giờ, người làm, Key task; sửa được trước khi thêm.
- Chữ trang trọng (Hoàn thành, Đang thực hiện, Chờ duyệt, Trễ hạn n ngày), không emoji, nền xanh thép như app Sự kiện MKT, vàng MANI chỉ cho điều cần làm ngay.
- Số nút và ô bấm thấy cùng lúc, vai nhân viên, đếm cùng một cách: Report Hub hiện tại 59 (máy tính) / 37 (điện thoại); bản mẫu 12 / 10.

## Khi nối thật (chưa làm)

| Trên màn hình | Nguồn đã có trong Report Hub |
|---|---|
| Key task, việc con, hạn, trạng thái, kết quả | `boot` / `weekly` của 3 backend Report Hub |
| Việc được giao, đã nhận, đã xong | sổ giao việc (`rhAssignList` / `rhAssignAdd` / `rhAssignDone` / `rhAssignReply`) |
| Được nhắc | hộp thông báo chung (`rhNotifyList`) + cờ ưu tiên của Giám đốc |
| Chờ duyệt | `tkfBoard` |
| KPI | `rhKpi` |
| Ảnh sự kiện, buổi đào tạo | app Sự kiện MKT, lịch đào tạo của Training Hub |
| Ghi | dùng lại lệnh ghi hiện có: `addKey` · `addSub` · `updateSub` · `updateStatus` · `updateResult` · `updateProgress` |

Loại việc suy từ cột Type + tên Key task (bảng `LOAI` trong `js/du-lieu.js`); cần chốt với người dùng trước khi làm thật.

## Tệp

- `js/man-hinh.js` nội dung từng vai, chỗ đặt theo cỡ màn hình, phiếu chi tiết, thêm việc · `js/canh.js` cảnh 3D · `js/do-vat.js` + `js/do-that.js` đồ vật ·
  `js/nguoi.js` + `js/nguoi-bo.js` nhân vật · `js/gop-y.js` giải thích 10 phần + góp ý · `giay-phep.txt` giấy phép thành phần bên ngoài.
- Không có WebGL hoặc đang tải: dùng ảnh nhỏ `img/dv-*.webp`, mọi thao tác vẫn chạy.
- Góp ý: lưu trên máy người xem; trang artifact có sổ chung thì lưu thêm vào đó (chủ trang thấy "Góp ý đã nhận").

## Thử

Chạy trong thư mục này, `export NODE_PATH=$(npm root -g)`:

```
node tools/luong.cjs 8994 1440x900          # 24 bước giữa các vai (cũng chạy 390x760, 1366x560)
node tools/giu.cjs 9021 a                    # giữ chữ đang gõ: a bàn phím · b cảnh 3D tải muộn · c trang có bản mới
node tools/goi.cjs 8996 390x760              # góp ý, sao chép
node tools/chong.cjs 9201 1366x560,390x700   # chữ chồng, tràn ở mọi vai và cách xem
node tools/cau.mjs                           # đọc câu gõ nhanh
node tools/chup.cjs 9011 anh-1 1440x900 "vai=gd&pv=cty"   # chụp có 3D
```

Phiếu góp ý PDF (Style M, A5 dọc, ô điền được): `tools/pdfanh.cjs` chụp ảnh ⇒ `tools/pdf.cjs` dựng trang ⇒ `tools/pdfo.py` gắn ô. File người dùng gửi lại: đọc bằng `pypdf` `get_fields()`.
