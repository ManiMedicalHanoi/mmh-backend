# Kho thông số kỹ thuật đối thủ — dao + chỉ khâu nhãn khoa (12/12/2026) · ghim da · nha khoa (14/12/2026)

Người dùng yêu cầu: gom thông số kỹ thuật, xuất xứ, chứng nhận của **mọi hãng đã trúng thầu công lập** (dao phẫu thuật nhãn khoa + chỉ khâu nhãn khoa, từ 2024),
đọc từ **trang chính thức của hãng**, chia theo đúng bộ tiêu chí của file thông số MANI (16/11/2026) ⇒ biết hãng nào đáp ứng / không đáp ứng tiêu chí nào,
tiêu chí nào đã từng loại hãng nào trong thực tế (lý do trượt thầu), và ở từng chủ đầu tư MANI nên so với hãng nào.
Hãng **mới** xuất hiện trong dữ liệu trúng thầu ⇒ hệ thống tự mở một phiên Claude nghiên cứu hãng đó theo tài liệu này.

Kho này công khai ⇒ **không ghi kết quả nghiên cứu, bộ tiêu chí đề xuất, giá MANI bán nhà phân phối vào kho git**. Dữ liệu nằm ở:

- Google Sheet **"Kho thông số kỹ thuật đối thủ · dao & chỉ khâu nhãn khoa"** (thư mục Drive Market Competition; Script Property `TS_BOOK` của Training Hub) —
  tab HÃNG · CHỨNG NHẬN · THÔNG SỐ · MÃ · TÀI LIỆU · TIÊU CHÍ · ĐÁP ỨNG · NHẬT KÝ. Người dùng sửa tay được: tab ĐÁP ỨNG có cột "Sửa tay (ai · lý do)" — dòng có chữ ở cột này không bị bộ dựng ghi đè.
- Gói dữ liệu của app (Training Hub `hsPut kind=ts` ⇒ app Tender Result đọc `hsData kind=ts` sau khi đăng nhập email công ty).

Máy chủ: Training Hub ▸ `backends/training/RH_SpecStore.gs` (lệnh `ts*`). Công cụ: `tools/spec/` (xem `tools/spec/README.md`).

## 1. Luồng

1. Bộ dựng kho thị trường thầu (`tools/market/build.mjs`, 6 lượt / ngày) ghi tab **Mặt hàng** — mọi dòng hàng trúng thầu, gồm kết quả bot vừa tải.
2. Ngay sau đó `tools/spec/watch.mjs` đọc tab Mặt hàng (dao + chỉ khâu nhãn khoa, từ 2024), gom theo hãng × nhóm (số dòng, số lượng, mã đã trúng, tên hàng, nhà thầu)
   ⇒ `tsNew`. Hãng chưa có trong kho ⇒ dòng mới ở tab HÃNG, trạng thái **Chờ nghiên cứu** ⇒ máy chủ mở phiên Claude (Routine "MMH Market Competition", tối đa 2 phiên cùng lúc, 6 phiên / ngày).
3. Phiên làm theo mục 3 ⇒ `tsPutBrand` ⇒ trạng thái **Đã nghiên cứu**.
4. Bộ dựng gói app đọc `tsGet` + dữ liệu thầu ⇒ tính đáp ứng / không đáp ứng từng tiêu chí, lịch sử trượt thầu, hồ sơ chủ đầu tư ⇒ `tsPutTable` (tab ĐÁP ỨNG) + `hsPut kind=ts`.
5. Người dùng bấm **Cập nhật thông số hãng** trên app ⇒ `tsReq` ⇒ mở phiên nghiên cứu lại hãng đó.

## 2. Lệnh máy chủ (Training Hub: URL = `backends.json ▸ training.url`, `key` = 8 ký tự cuối `training.scriptId`)

POST dạng form: `curl -sS -L "$URL" --data-urlencode action=… --data-urlencode key=… …`

| Lệnh | Dùng khi | Tham số |
|---|---|---|
| `tsStatus` | xem số dòng từng tab, hãng đang chờ / đang nghiên cứu, link Sheet | `key` hoặc phiên `tk` |
| `tsGet` | đọc mọi bảng | `key` |
| `tsStep` | phiên báo tiến độ (mỗi bước 1 lần) | `key`, `brand`, `g`, `step` (câu ngắn) |
| `tsPutBrand` | ghi kết quả 1 hãng × nhóm (thay bản cũ) | `key`, `data` = chuỗi JSON mục 4, `by` |
| `tsReq` | yêu cầu nghiên cứu (lại) 1 hãng | `key` hoặc `tk`, `brand`, `g` |
| `tsNew` | danh sách hãng × nhóm đang có trong dữ liệu trúng thầu | `key`, `items` = JSON `[{brand, g, rows, qty, codes[], names[], bidders[], origin}]`, `seed=1` = chỉ ghi nhận, không mở phiên |
| `tsPutTable` | bộ dựng ghi tab TIÊU CHÍ / ĐÁP ỨNG | `key`, `tab`, `rows` = JSON mảng dòng |

`tsPutBrand` bỏ mọi thông số / chứng nhận "yes" **không có URL nguồn** và trả `dropped` = số mục đã bỏ.

## 3. Phiên nghiên cứu một hãng (tin nhắn có `kind: "spec"`)

Tin nhắn mở phiên có JSON `{kind:"spec", brand, g, gname, origin, rows, qty, codes, names, bidders}`: `g` = `MK-DAO` (dao phẫu thuật nhãn khoa), `MK-CHI` (chỉ khâu nhãn khoa) hoặc `NG-MANIPLER` (ghim da · kìm đính da dùng một lần),
`codes` = mã đã trúng thầu, `names` = tên hàng trong hồ sơ, `bidders` = nhà thầu đã chào hãng này. Mỗi phiên chỉ một hãng × nhóm. Không hỏi lại người dùng.

1. `tsStep` "Tìm trang chính thức của hãng". Tìm địa chỉ bằng công cụ tìm kiếm rồi **mở trang thật** (WebFetch hoặc `curl -sL --max-time 40 -A "Mozilla/5.0"`).
   PDF: tải về thư mục tạm riêng rồi `pdftotext -layout`. Chưa rõ hãng (tên lạ, chỉ có tên nhà thầu) ⇒ `botComp op=brand` (docs/market-competition.md mục 3) xem ký mã hiệu, xuất xứ, số lưu hành trong hồ sơ thầu để lần ra nhà sản xuất.
2. Đọc trang sản phẩm / catalogue / IFU / technical data sheet của các **dòng đã trúng thầu** (theo `codes` + `names`), ghi thông số theo danh sách khoá ở mục 5.
3. Giải mã các mã đã trúng (dao: loại, bề rộng, góc; chỉ: chất liệu, cỡ USP, kiểu kim, dài kim, độ cong, dài chỉ).
4. Pháp nhân, nước đặt trụ sở, **nhà máy** (nước, thành phố), quan hệ OEM / nhãn riêng khi có bằng chứng (vd. hai hãng dùng cùng hệ mã — ghi là quan sát, không khẳng định).
5. Chứng nhận, tra tận nguồn:
   - ISO 13485 (tổ chức cấp, số, hạn).
   - CE (MDD hay MDR, số tổ chức chứng nhận).
   - FDA Hoa Kỳ: 510(k) `https://api.fda.gov/device/510k.json?search=applicant:"…"&limit=20`; đăng ký cơ sở + danh mục `https://api.fda.gov/device/registrationlisting.json?search=registration.name:"…"&limit=5`.
     Ghim da tháo được = mã GDT (class I) hoặc GAG / GDW (510(k)).
     Dao nhãn khoa = mã HNN (class I, miễn 510(k)); chỉ khâu = class II, cần 510(k) (GAR nylon, GAW polypropylene, GAT polyester, GAM PGA…). Ghi rõ 510(k) phủ cỡ chỉ nào (vd. chỉ tới 6-0 trong khi trúng thầu 10-0).
   - Nhật Bản (MHLW / PMDA): số 承認 / 認証 / 届出 trong 添付文書 ở `https://www.pmda.go.jp/PmdaSearch/kikiSearch/` hoặc trang 一般的名称. Hãng ngoài Nhật chỉ đạt khi có số lưu hành tại Nhật đứng tên một công ty Nhật — không có bằng chứng thì ghi `unknown`.
   - Khác nếu thấy: MDSAP, CDSCO, NMPA, KFDA, TGA.
6. `tsPutBrand` (mục 4). Trả `dropped` > 0 ⇒ bổ sung nguồn cho mục bị bỏ rồi gửi lại. Không tìm được gì đáng tin ⇒ vẫn gửi pháp nhân + `gaps` nói rõ đã thử gì.

Quy tắc:

- **Không suy đoán.** Không tìm thấy ⇒ không ghi thông số đó, đưa vào `gaps`. Không lấy thông số của hãng khác / dòng khác gán sang.
- Giá trị ghi **nguyên văn** (giữ tiếng gốc + đơn vị), `vi` = diễn giải ngắn tiếng Việt.
- Chỉ ghi URL đã mở và đọc được nội dung. Trang nhà phân phối / trang bán hàng / hồ sơ thầu nước khác = nguồn phụ, `"tier":"secondary"`.
- Sản phẩm MANI để đối chiếu: kho riêng tư `mmh-library` (không dùng thư mục `Confidential/`, bảng giá đại lý).
- Không ghi kết quả vào kho git nào.
- **Mọi link nguồn phải mở được và đúng nội dung** (người dùng phát hiện link chết / trang không liên quan 14/12/2026). Bộ dựng gói app mở lại từng link bằng trình duyệt thật
  (vượt trang xác nhận nhân viên y tế, chụp màn hình), đối chiếu chữ trên trang với giá trị ghi; link chết ⇒ thông số hạ về "Chưa xác minh". Trang tra FDA (accessdata) chặn máy ⇒
  đối chiếu bằng openFDA tương ứng. Nguồn là ảnh / PDF quét ⇒ ghi nhãn "nguồn yếu" trên app.

## 4. Mẫu JSON của `tsPutBrand`

```json
{
  "brand": "tên hãng đúng như tin nhắn", "group": "MK-DAO | MK-CHI",
  "company": {"legal": "", "hq_country": "", "sites": [{"country": "", "city": "", "role": "manufacturing | HQ | legal manufacturer"}],
              "owner": "", "oem_note": "", "website": "", "src": ["url"]},
  "certs": [{"k": "ISO13485 | CE | FDA | MHLW | MDSAP | CDSCO | NMPA | other", "status": "yes | no | unknown",
             "detail": "số, tổ chức cấp, hạn, K-number, mã sản phẩm, phạm vi", "src": "url", "tier": "primary | secondary"}],
  "lines": [{"line": "tên dòng sản phẩm của hãng",
             "type": "stab15 | slit | crescent | mvr | pterygium | lri | other (dao) · nylon | polypropylene | polyester | pga | polyglactin | silk | other (chỉ)",
             "specs": [{"k": "khoá mục 5", "v": "nguyên văn", "vi": "diễn giải ngắn", "src": "url", "tier": "primary | secondary"}],
             "codes": [{"code": "", "desc": "giải mã", "src": "url"}]}],
  "docs": [{"name": "Catalogue / IFU / TDS", "url": ""}],
  "images": [{"name": "", "url": ""}],
  "notes": "điều đáng chú ý khi so với MANI",
  "gaps": ["điều chưa tìm thấy + đã thử gì"]
}
```

Chỉ khâu: mỗi chất liệu (nylon, polypropylene, PGA…) là một `line` riêng — bộ dựng chỉ dùng dòng **nylon** để đối chiếu với bộ tiêu chí chỉ nylon của MANI.

## 5. Khoá thông số (dùng đúng các khoá này; có thêm thì `other_<tên>`)

**Dao**: `blade_material` (mác thép / tiêu chuẩn: SUS, AISI, 300 / 400 series, kim cương…) · `blade_coating` · `anti_glare` · `reflectance` · `blade_thickness` · `bevel` (1 mặt / 2 mặt vát)
· `blade_angle` · `widths` · `width_tolerance` · `tip_to_bend` · `depth_marks` · `handle_material` · `handle_length` · `safety_guard` · `packaging` (Tyvek / blister / khay) · `pcs_per_box`
· `sterilization` (EO / gamma) · `shelf_life` · `single_use` · `edge_tech` · `sharpness_claim`.

**Chỉ khâu**: `thread_material` (Nylon 6 / 6.6…) · `structure_color` · `usp_sizes` · `thread_length` · `armed` (1 kim / 2 kim) · `needle_type` (spatula, hình thang, side cutting…)
· `needle_length` · `needle_diameter` · `needle_curvature` · `needle_material` (mác thép) · `needle_coating` · `pcs_per_box` · `sterilization` · `shelf_life` · `standards` (USP / EP) · `absorption_profile` · `tensile`.

**Ghim da** (`NG-MANIPLER`, tiêu chí G01–G16 = MANI Manipler AZ / DSX / S-2 theo catalogue VN 25/02/2026 + IFU AZ ver.4): `staple_count` · `staple_size` (kích thước ghim SAU khi bấm, rộng × cao chân; ghi cả regular / wide)
· `wire_diameter` · `staple_material` (316L / 304…) · `staple_coating` (PTFE…) · `mri` (MR Conditional + điều kiện) · `sizes` (các loại số ghim) · `anti_jam` (chống kẹt, ratchet) · `visibility` (cửa sổ / đầu trong suốt)
· `trigger_force` · `device_size` · `firing_angle` · `rotating_head` · `sterilization` · `packaging` · `shelf_life` · `remover` (kìm tháo ghim). Kìm tháo ghim không phải dụng cụ bấm; kẹp cầm máu da đầu (Integra / Codman) không thuộc nhóm.
Chứng nhận của nhóm ghim da lưu theo nhóm (FDA ghim da khác FDA chỉ khâu của cùng hãng).

**Nha khoa** (14/12/2026, 7 nhóm): `NK-TRAM-TAY` (E01–E12), `NK-TRAM-MAY` (R01–R12), `NK-TRAM-BIT` (B01–B08), `NK-MUI-KHOAN` (M01–M11), `NK-COMPOSITE` (C01–C15),
`NK-KEO-DAN` (D01–D08), `NK-TAY-TRANG` (W01–W09). Giá trị MANI: trâm / mũi khoan / trám bít theo MANI General Dental Catalog 2026 (bản rà soát TSKT 16/11/2026 —
`backends/dental-tskt/TSKT_Data.gs`) + IFU; composite / keo dán / tẩy trắng theo tờ thông tin MANI Medical Germany 11/2025 (MANIFill, MANIBond 7th Gen, MANIShine) + IFU 06/2025.
Khoá spec của nhóm nha khoa = chính id tiêu chí; người nghiên cứu CHẤM từng tiêu chí so với giá trị MANI (`eval`: y / n / p / u, số liệu composite so với MANI CÙNG LOẠI — đặc / lỏng / bulk).
Không dùng: số đọc ước lượng từ biểu đồ, số của dòng sản phẩm khác cùng hãng; quy cách đóng gói khác MANI chỉ là "một phần".
Hàng xếp nhầm nhóm trong dữ liệu thầu (cọ / tăm bôi keo, côn gutta, đai trám, chêm, kem đánh răng, hoá chất tẩy vải, mũi khoan sọ não) không đưa vào so sánh (`watch.mjs ▸ NK_ACC`).
**Chỉ khâu nha khoa** `NK-CHI` (14/12/2026): N01–N13 theo MANI General Dental Catalog 2026 mục SUTURES (tr. 60–64): chỉ KHÔNG TIÊU lụa / nylon / polyester, cỡ 2-0 → 7-0 (dòng vi phẫu 5-0 → 7-0),
đường kính chỉ theo USP, chỉ dài 45 cm, kim không lỗ (eyeless) R / Y / A / T / P × H / E / S / J, kim 7–25 mm, 12 sợi / hộp. MANI nha khoa không có chỉ tiêu ⇒ dòng trúng là chỉ tiêu
(polyglactin, PGA, catgut, PDO) không so với chỉ không tiêu; chấm theo dải chỉ khâu của hãng. Băng dán thay chỉ (Steri-Strip), kéo cắt chỉ không thuộc nhóm (`NK_ACC`).
**GDF = tên cũ của MANI Medical Germany** ⇒ tính là MANI (kho thị trường `BRANDS`), không phải đối thủ (`NK_SKIPB`). **Schütz Dental** thuộc tập đoàn MANI nhưng ở Việt Nam do đơn vị khác phân phối ⇒ vẫn là hãng cạnh tranh của MMH (người dùng xác nhận 14/12/2026).

## 6. Cách đánh giá đáp ứng (bộ dựng)

Mỗi tiêu chí × hãng có 4 trạng thái: **Đáp ứng** (tài liệu hãng ghi giá trị khớp) · **Không đáp ứng** (tài liệu hãng ghi giá trị khác) · **Một phần / chưa rõ loại** (vd. "Nylon 6 hoặc 6.6", "thép không gỉ" không nêu mác)
· **Hãng không công bố**. Khi thử một bộ tiêu chí, "không công bố" được tách riêng — đó là chỗ nhà thầu phải tự chứng minh bằng tài liệu hãng, không coi là chắc chắn bị loại.

Luật người dùng chốt 12/12/2026: **hàng sản xuất tại Việt Nam vẫn đạt khi hồ sơ mời thầu yêu cầu xuất xứ G7** ⇒ tiêu chí xuất xứ không loại được hãng Việt Nam (CPT, USM…);
muốn loại phải dùng tiêu chí thông số hoặc chứng nhận. Mọi danh sách "không đáp ứng" đều xét cả MANI.
