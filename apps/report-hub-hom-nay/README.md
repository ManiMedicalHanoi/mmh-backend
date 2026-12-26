# Màn hình Hôm nay của Report Hub (bản mẫu bấm thử, 26/12/2026)

Bản mẫu của màn hình hiện ra khi mở Report Hub: danh sách việc hôm nay theo hạn, cảnh 3D của việc đang chọn, cập nhật kết quả, theo dõi nhóm, phòng ban và việc đã giao.
**Chưa nối dữ liệu thật**: mọi tên người, việc, số liệu trong `js/du-lieu.js` là hư cấu. Bản đang cho xem là artifact
"Report Hub · Màn hình Hôm nay (bản mẫu)" trong tài khoản Claude của người dùng, đang chờ góp ý trước khi làm thật.

## Đã chốt khi dựng

- Chỉ là lớp giao diện THÊM lúc mở app. Report Hub đầy đủ giữ nguyên, mở bằng một nút; không đổi cách ghi dữ liệu, email, báo cáo.
- **Bố cục và câu chữ (người dùng chọn 26/12/2026)**: danh sách việc bên trái, việc đang chọn bên phải (cảnh 3D ở trên, phần cập nhật ở dưới); điện thoại: danh sách trước, chạm vào việc thì mở chi tiết.
  Dùng chữ "sub-task" (không "việc con"), trạng thái: đã xong, đang làm, chờ duyệt, trễ hạn, chưa nhận, chưa đến lượt. Mỗi phần giải thích chỉ một đoạn ngắn.
- Mỗi loại việc có đồ vật 3D riêng (13 loại, `js/do-vat.js`). Vòng quanh đế = số sub-task: xanh lá đã xong, vàng đang làm, xanh dương chờ duyệt, đỏ trễ hạn, xám chưa đến lượt.
  Người phụ trách đứng ở phần đang làm; người nhắc đứng cạnh, đế có viền vàng. Poster, standee, bìa kế hoạch trong cảnh ghi đúng tên Key task (`hinh` trong `js/du-lieu.js`).
- Vai: Nhân viên (Hôm nay · Tuần này) · Trưởng nhóm (+ Nhóm · Đã giao) · Trưởng bộ phận (+ Bộ phận · Đã giao) · Giám đốc (+ Phòng ban · Đã giao).
- Thêm việc = gõ một câu, `docCau()` tự chọn loại việc, hạn, giờ, người làm, Key task; sửa được trước khi thêm.
- Không emoji, nền xanh thép như app Sự kiện MKT, vàng MANI chỉ cho điều cần làm ngay.
- **Laptop màn thấp** (chiều cao app < 680 px, lớp `thap`): cảnh 3D đứng cạnh phần cập nhật để nút Hoàn thành luôn thấy được. Màn hẹp hoặc thấp: khung Góp ý nằm đè lên cột không được khoanh, màn hình phía sau giữ nguyên bề ngang.

## Khi nối thật (chưa làm)

| Trên màn hình | Nguồn đã có trong Report Hub |
|---|---|
| Key task, sub-task, hạn, trạng thái, kết quả | `boot` / `weekly` của 3 backend Report Hub |
| Việc được giao, đã nhận, đã xong | sổ giao việc (`rhAssignList` / `rhAssignAdd` / `rhAssignDone` / `rhAssignReply`) |
| Được nhắc | hộp thông báo chung (`rhNotifyList`) + cờ ưu tiên của Giám đốc |
| Chờ duyệt | `tkfBoard` |
| KPI | `rhKpi` |
| Ảnh sự kiện, buổi đào tạo | app Sự kiện MKT, lịch đào tạo của Training Hub |
| Ghi | dùng lại lệnh ghi hiện có: `addKey` · `addSub` · `updateSub` · `updateStatus` · `updateResult` · `updateProgress` |

Loại việc suy từ cột Type + tên Key task (bảng `LOAI` trong `js/du-lieu.js`); cần chốt với người dùng trước khi làm thật.

## Tệp

- `js/man-hinh.js` danh sách theo vai, phần chi tiết, thêm việc · `js/canh.js` cảnh 3D · `js/do-vat.js` + `js/do-that.js` đồ vật ·
  `js/nguoi.js` + `js/nguoi-bo.js` nhân vật · `js/gop-y.js` 10 phần góp ý · `giay-phep.txt` giấy phép thành phần bên ngoài.
- Không có WebGL hoặc đang tải: dùng ảnh nhỏ nền trong suốt `img/nh-<loại>[-<hinh>].webp`, mọi thao tác vẫn chạy. Đổi đồ vật hoặc ấn phẩm ⇒ vẽ lại ảnh nhỏ bằng `tools/nhnho.cjs`.
- Góp ý: lưu trên máy người xem; trang artifact có sổ chung (`gopy/<mã người xem>`, khai `db` + `user`) thì lưu thêm vào đó. Chủ trang bấm Góp ý ▸ Xem tất cả ⇒ "Góp ý đã nhận: n người"; người khác không thấy góp ý của nhau.

## Thử

Chạy trong thư mục này, `export NODE_PATH=$(npm root -g)`:

```
node tools/luong.cjs 8994 1440x900              # 38 bước giữa các vai (cũng chạy 390x760, 1366x560, 1024x700)
node tools/giu.cjs 9021 a                       # giữ chữ đang gõ: a bàn phím · b cảnh 3D tải muộn · c trang có bản mới · d sổ góp ý chung
node tools/goi.cjs 8996 390x760                 # góp ý, sao chép
node tools/bo.cjs 9201 1366x560,390x700 [gy] [them]   # bố cục ở mọi vai và cách xem: chữ chạm, tràn, nút bị khuất (gy = mở khung Góp ý, them = đang gõ việc mới)
node tools/cau.mjs                              # đọc câu gõ nhanh
node tools/gy.cjs 9011 1366x625 3,4,5           # chụp từng phần góp ý
node tools/chup.cjs 9012 anh-1 1440x900 "vai=gd&pv=cty"   # chụp có 3D
```

Phiếu góp ý PDF (Style M, A5 dọc, ô điền được, cùng câu chữ với bản mẫu): `tools/pdfanh.cjs` chụp ảnh ⇒ `tools/pdf.cjs` dựng trang ⇒ `tools/pdfo.py` gắn ô. File người dùng gửi lại: đọc bằng `pypdf` `get_fields()`.
