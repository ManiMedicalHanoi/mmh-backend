# Bot hồ sơ thiết bị y tế trên cổng Bộ Y tế

Người dùng yêu cầu 23 → 25/12/2026: lấy toàn bộ hồ sơ đăng ký sản phẩm của các công ty trúng thầu lớn ngành nhãn khoa và nha khoa, tải tài liệu, đọc rồi viết mô tả từng sản phẩm, lưu Drive theo công ty, đưa vào Google Sheet; sau đó bot tự cập nhật.

| Phần | Ở đâu |
|---|---|
| Bot | `tools/vimda/bot.py`, workflow **Hồ sơ Bộ Y tế — bot tải + viết mô tả** (`vimda.yml`) |
| Công ty theo dõi | `tools/vimda/congty.json` |
| Quy tắc viết mô tả (lời dặn Claude) | `tools/vimda/quy_tac_mo_ta.md` |
| Phân nhóm, chuẩn hoá hãng | `phan_nhom.py`, `hang.py` |
| Che thông tin cá nhân | `che.py` |
| Ghi Sheet, Drive | `backends/tender-info/MMH_Vimda.gs` ▸ `botVm` |
| Google Sheet | "Danh mục hàng đăng ký Bộ Y tế · nhà thầu nhãn khoa, nha khoa" (`VM.BOOK`), thư mục tài liệu cạnh file |

Kho này công khai: chỉ để quy tắc và mã chạy. Tài liệu, mô tả, dữ liệu nằm ở Drive.

## Lịch và cách chạy
- 05:20 giờ VN ngày 02 → 06 hằng tháng. Tháng đã xong (`VM_THANG`) thì các lượt sau dừng ngay; chạy nhiều ngày vì lịch GitHub hay bỏ lượt và cổng hay quá tải (503).
- Chạy ngay: workflow ▸ Run workflow. `dry` = chỉ xem. `cty` = vài công ty. `lai` = mã hồ sơ cần viết lại mô tả (ô người dùng đã sửa vẫn giữ). Thử có ghi: tạo bản sao Sheet tên bắt đầu bằng "THỬ" trong 1 thư mục riêng, đưa ID vào `book`, `gia` = 1 hoặc 2.
- Mỗi tháng khoảng 35 đến 55 hồ sơ mới. Claude Haiku viết mô tả, mục chưa đạt hỏi lại 1 lần bằng Sonnet; trần 1 USD / lượt (`VM_USD`), dùng chung khoá `ANTHROPIC_API_KEY` với bot thầu.
- Đẩy nhánh `claude/**` có sửa `tools/vimda` ⇒ workflow tự kiểm quy tắc + chạy thử 2 công ty, không ghi gì.
- Xem số đếm: ping `tender-info?action=botVm&op=stat&key=<8 ký tự cuối Script ID>`.

## Quy tắc lấy hồ sơ
- 39 công ty = top 20 nhãn khoa + top 20 nha khoa theo giá trị trúng thầu công lập (Khánh Huyền đứng ở cả hai). Tìm theo tên trên cổng rồi lọc đúng pháp nhân bằng `phap_nhan`; công ty trùng tên lọc thêm mã doanh nghiệp `dn` (Nguyễn Hoàng, Minh Đức, IM8, Hoàn Mỹ, Nguyễn Việt Tiên).
- Bỏ hồ sơ xét nghiệm (IVD), đủ điều kiện mua bán / sản xuất, quảng cáo, CFS, nghiên cứu khoa học.
- Chuyên khoa "Khác" (không phải nhãn khoa, nha khoa): vẫn ghi 1 dòng, không tải tài liệu, không viết mô tả.
- Công ty quét được dưới 90% số hồ sơ đã có ⇒ coi là cổng trả thiếu, không kết luận gì. Hồ sơ đã có mà không còn hiện trên cổng ⇒ chỉ ghi vào Nhật ký, không xoá dòng.
- Cổng: chỉ GET, 2 đến 4 luồng, gặp 5xx thì chờ lâu dần. Không tắt kiểm tra TLS (`inter.pem` bù chứng chỉ trung gian cổng gửi thiếu).

## Quy tắc phân nhóm
- **Thiết bị**: máy, hệ thống, bàn ghế, bộ đo khám. **Dụng cụ**: cầm tay, dùng lại sau tiệt khuẩn. **Vật tư**: dùng 1 lần, tiêu hao, cấy ghép.
- Bảng quy tắc xếp trước theo tên + công dụng; Claude đọc tài liệu xong được sửa nhóm / loại khi tài liệu ghi rõ. Loại chỉ chọn trong danh sách đang có ở Sheet.
- Máy chốt lại sau Claude (`mo_ta.py ▸ chot`): loại mà cả danh mục đang có đều là Thiết bị thì luôn là Thiết bị (vỏ bọc dùng một lần không biến cảm biến X-quang thành vật tư); dao dùng lại sang "Dụng cụ phẫu thuật mắt cầm tay", loại "Dao phẫu thuật mắt" chỉ còn dao dùng một lần.
- Đo 25/12/2026: bảng quy tắc khớp 2.028 / 2.043 hồ sơ đã rà. 15 hồ sơ lệch là loại xếp tay sau khi mở tài liệu (tên hồ sơ không nói dùng cho mắt): hồ sơ mới kiểu này sẽ vào "Khác", sửa tay ở cột Chuyên khoa.
- Hãng = chủ sở hữu trên hồ sơ, viết theo đúng cách đang có trong Sheet.

## Quy tắc tài liệu
- Lấy hướng dẫn sử dụng (≤ 12 file), tài liệu kỹ thuật (≤ 6), tài liệu khác (≤ 6), phụ lục mã, bản thông tin công bố (chỉ khi không có 2 loại đầu). Nhiều link thì lấy rải đều, gặp 2 file liền nhau trùng nội dung thì dừng.
- Không lấy giấy ủy quyền, ISO, CFS, bảo hành, nhãn, giấy đăng ký kinh doanh.
- **Che thông tin cá nhân trước khi đưa lên Drive** (24/12/2026: phát hiện số căn cước, địa chỉ nhà của người đại diện trong văn bản công bố, giấy đăng ký kinh doanh, giấy ủy quyền, trang công chứng): bỏ trắng trang giấy đăng ký, che dòng số giấy tờ; không định vị được thì bỏ cả trang. Bot đọc mọi trang, riêng tài liệu ảnh quét chỉ đọc 60 trang đầu ⇒ chia sẻ thư mục ra ngoài công ty thì rà lại.
- Mỗi hồ sơ 1 PDF có mục lục, gộp theo công ty + hãng, tên "… · bổ sung MM-yyyy · n hồ sơ".

## Quy tắc mô tả
Xem `quy_tac_mo_ta.md`. Cốt lõi: chỉ dùng điều có trong hồ sơ, không hiểu biết riêng, không quảng cáo, 60 đến 230 ký tự; phụ lục mã dài phải đọc rải đều (đọc phần đầu ⇒ thiếu dòng sản phẩm, 150 / 864 hồ sơ nha khoa từng phải sửa). Máy soát: độ dài, mọi con số phải có trong hồ sơ, chữ không dùng, loại có thật. Không đạt 2 lần ⇒ để "Chưa đọc tài liệu", lượt sau làm lại.

## Quy tắc ghi Google Sheet
- Chỉ thêm dòng ở cuối và điền dòng "Chưa đọc tài liệu". Không xoá, không sắp xếp, không thêm lại hồ sơ người dùng đã xoá.
- Cột vàng người dùng sửa được. Tab ẩn `_Bản máy ghi` giữ giá trị máy ghi lần trước: ô đang có khác giá trị đó = người dùng đã sửa ⇒ giữ. Dòng "Bạn đã kiểm tra" không đụng.
- Các tab tổng hợp là công thức vùng mở, tự tính. Tên cột dò theo dòng tiêu đề (dòng 4): đổi tên cột ⇒ sửa `MMH_Vimda.gs` + `bot.py ▸ dong`.
- Ngày ghi bằng số ngày của Sheet. Không `copyTo` (lỗi khi đang lọc ẩn dòng).

## Thêm công ty
Thêm 1 dòng vào `congty.json`: `ten` (đúng tên trong Sheet), `mang` mat | rang, `hang`, `tim` (chữ gõ ô tìm kiếm của cổng), `phap_nhan` (biểu thức khớp tên đầy đủ), `dn` nếu trùng tên. Thêm dòng ở tab Top 20 thì link thư mục tự gắn. Lần đầu nhiều hồ sơ: chạy tay vài lượt, mỗi lượt 120.
