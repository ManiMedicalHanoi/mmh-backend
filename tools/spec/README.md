# tools/spec — kho thông số kỹ thuật đối thủ (dao + chỉ khâu nhãn khoa)

Tài liệu luồng + mẫu dữ liệu: `docs/spec-store.md`. Máy chủ: `backends/training/RH_SpecStore.gs` (lệnh `ts*`).
Kho này công khai ⇒ thư mục này **chỉ có mã**, không có kết quả nghiên cứu, bộ tiêu chí hay dữ liệu thầu đã xử lý.

| File | Việc |
|---|---|
| `brands.json` | Bảng chuẩn hoá tên hãng (tên chuẩn dùng trong kho thông số + biểu thức nhận diện) và danh sách hãng / tên hàng nhiễu. Hãng mới có nhiều cách viết ⇒ thêm 1 dòng `alias`. |
| `watch.mjs` | Đọc tab Mặt hàng của kho Thị trường thầu (botMarket, cần `WT_BOT_KEY`) ⇒ gom hãng × nhóm ⇒ `tsNew` (hãng chưa có trong kho ⇒ máy chủ mở phiên nghiên cứu). Chạy sau mỗi lượt `market-build` và workflow **Kho thông số — hãng mới**. `SPEC_DRY=1` chỉ in · `SPEC_SEED=1` ghi nhận, không mở phiên · quá `SPEC_MAX` (4) hãng mới 1 lượt ⇒ tự chuyển sang chỉ ghi nhận. |
| `load.mjs` | Nạp file kết quả nghiên cứu (JSON theo mẫu docs/spec-store.md mục 4, 1 hãng hoặc mảng nhiều hãng) vào kho: `node tools/spec/load.mjs <file.json>…` ⇒ `tsPutBrand`. |
| `proto/` | Bản mẫu đã dùng để dựng **bản xem thử** 2 màn hình "Tiêu chí kỹ thuật" + "Chủ đầu tư" ngày 12/12/2026 (chạy trong 1 thư mục làm việc ngoài kho): `collect.mjs` + `brands.py` (dòng trúng thầu từ KQTT + mã), `base.py` (ghép dữ liệu Tender Result + danh sách nhà thầu `botComp op=lots` + lý do trượt), `build_demo.py` (quy tắc đáp ứng / không đáp ứng từng tiêu chí, phân khúc giá, cơ hội theo chủ đầu tư ⇒ `data.json` + `demo.html` từ `tpl.html`; bộ tiêu chí đọc `criteria.json` ngoài kho; `demo/app.css` = khối `<style>` của Tender-Result ▸ `kqtt/index.html`), `shot.cjs` (chụp kiểm tra máy tính 1500 px + điện thoại 390 px, báo tràn ngang). Bản mẫu lần 2 (12/12/2026, sau góp ý): bố cục 2 cột như tab Nhà thầu, không chữ diễn giải, lọc từ ngày đến ngày ở mọi màn hình. Bộ dựng chính thức (đọc `tsGet`, gửi `hsPut kind=ts`) viết lại từ các file này sau khi người dùng duyệt giao diện. |
