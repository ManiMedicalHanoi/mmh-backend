# KQTT Hub · Tender Result 2.0 (bản thử 11/12/2026)

Một luồng kết quả trúng thầu (KQTT) cho mọi nhóm sản phẩm nhãn khoa · nha khoa · ngoại khoa:
bot muasamcong ⇒ kho gốc ⇒ làm sạch & nhận diện loại ⇒ bảng sạch ⇒ app **Tender Result 2.0** + Tender Map.
Chưa chạy tự động: dữ liệu bản thử dựng tay trong phiên Claude từ các Google Sheet hiện có, app mới ở bản xem trước.

## Nguồn dùng trong bản thử

| Nguồn | Nơi | Dùng cho |
|---|---|---|
| Kho "Thị trường thầu · MMH" ▸ tab Mặt hàng | tender-info `MMH_WatchMarket.gs` (WTMK_SURG) | 13 nhóm hàng MMH (KQTT lịch sử 2023 → 10/2026 + bot) |
| `Tender-Result/processed/KQTT/*.csv` | kho Tender-Result | cấu hình, nhãn hiệu để nhận ra loại chi tiết |
| "Kết quả trúng thầu - Tổng hợp danh mục hàng hóa" ▸ Hàng hóa trúng thầu | `MMH_WatchMerge.gs` (WT_MG_HH) | nhóm LIÊN QUAN (IOL, chất nhầy, vật tư phaco, implant, vật liệu nội nha…) |
| "Danh mục nhà thầu tham dự" | `MMH_WatchMerge.gs` (WT_MG_NT) | tham dự / trúng, số nhà thầu mỗi gói |
| tender-info ▸ THEO DÕI · GÓI THEO CĐT | `wtdPkgBuild_` | gói thầu theo giai đoạn (KH LCNT · TBMT · KQ), ngày mở thầu |
| "Tổng hợp tài liệu thầu đã tải" ▸ Tổng hợp gói thầu | `wttSumBuild_` | ngày đóng thầu, số phần, chuyên khoa theo hồ sơ |

## Bộ dựng (`tools/kqtt/`)

- `taxonomy.mjs`: 13 nhóm MMH (MK-DAO … NG-MANIPLER), loại chi tiết + luật loại nhầm (`noise` / `noiseIf`), chỉ khâu = chất liệu × cỡ, `hospType`.
- `related.mjs`: 18 nhóm LIÊN QUAN (`MKL-*` nhãn khoa, `NKL-*` nha khoa), `ctx` = cần ngữ cảnh chuyên khoa. Lưu ý đã gặp:
  "mắt" / "mặt" / "mật" bỏ dấu đều thành `mat` ⇒ KHÔNG dùng `\bmat\b` đứng riêng; EDTA / hypochlorite chỉ khi có chữ tủy / nha / răng (ống nghiệm EDTA);
  "nhà" bỏ dấu = `nha` ⇒ không dùng `\bnha\b`.
- `build1.mjs` (bước 1): kho Mặt hàng + KQTT lịch sử ⇒ dòng nhóm MMH. Giá lệch > 4 lần giá giữa (theo số lượng, cùng loại) ⇒ không dùng tính giá; > 10 lần ⇒ không tính giá trị (hồ sơ ghi nhầm đơn giá).
- `build2.mjs` (bước 2): + nhóm liên quan, chuẩn hoá tên nhà thầu (bỏ loại hình doanh nghiệp; NPP của MMH = tên chuẩn), tham dự / trúng theo nhà thầu × chuyên khoa,
  chi tiết nhà thầu tham dự 350 gói mới nhất / chuyên khoa, gói thầu theo giai đoạn (căn cứ: 2 = hàng hóa đã đọc · 1 = chủ đầu tư BV Mắt / RHM · 3 = tên gói; bỏ gói xây dựng / sửa chữa / dịch vụ).
- **12/12/2026 — lịch sử nhóm liên quan**: `build2.mjs` nhận thêm tham số thứ 6 `rows.json` = 39 file KQTT tải theo từ khoá (Tender-Result ▸ raw/KQTT, đã khử trùng) ⇒ dòng 2023 → 10/2026
  của nhóm liên quan (thủy tinh thể, chất nhầy, vật tư phaco, implant…); gói bot đã tải (cùng số TBMT) lấy bản bot, không cộng trùng. Trước đó nhóm liên quan CHỈ có gói bot tải (từ 01/2026):
  thủy tinh thể 640 dòng / 166 gói ⇒ nay 2.614 dòng / 637 gói. Độ phủ lịch sử phụ thuộc từ khoá đã tải (không có từ khoá riêng cho implant, chỉnh nha ⇒ chỉ có dòng lọt qua "nha khoa", "Răng").
  Phiên Claude trên đám mây KHÔNG tải được gói từ muasamcong (thử 12/12/2026 ở môi trường mạng mở: muasamcong.mpi.gov.vn trả trang "This page can't be displayed" — tường lửa của chính trang chặn; trang lập giá mof.gov.vn vào được nhưng xuất dữ liệu cần đăng nhập nhà thầu) ⇒ việc tải vẫn do bot GitHub + tiện ích trên máy người dùng.
- `push.mjs`: gzip + base64 ⇒ Training Hub `hsPut kind=kq` (RH_Hosp.gs v1.2) ⇒ app đọc `hsData kind=kq` sau khi đăng nhập (`KQTT_DRY=1` = không gửi).

## App (Tender-Result ▸ `kqtt/`)

Trang mở đầu 3 khối nổi (Nhãn khoa · Nha khoa · Ngoại khoa) ⇒ 4 góc nhìn: **Sản phẩm** (6 tab: Tổng quan · Nhu cầu · Thị phần · Phân khúc giá · MANI so với đối thủ · Dòng trúng thầu; nhóm liên quan ẩn thị phần MANI)
· **Nhà thầu** (xếp hạng, cơ cấu mặt hàng + thị phần số lượng từng loại, địa bàn, phân khúc giá, tỷ lệ trúng) · **Gói thầu** (Kế hoạch LCNT · đã ra HSMT · đã mở thầu · có kết quả) · **Mới nhất**.
Đăng nhập: email công ty ⇒ mã 6 số 1 lần (phiên `mmh_tk` dùng chung Tender Map / CRM / Report Hub, tự gia hạn `rhAuthRenew`). Cài app (PWA). Nút qua lại Tender Map.
Kho công khai KHÔNG chứa dữ liệu; bản xem trước (artifact) đọc `data.json` cạnh trang và nhận mã thử 123456.

## Còn làm (chờ người dùng chốt)

1. Danh mục loại sản phẩm (taxonomy) — người dùng duyệt.
2. Bot tra cứu hàng hóa theo từ khoá mỗi tuần (mọi gói có hàng nhãn / nha khoa, không chỉ gói qua bộ lọc tải).
3. Thay trang gốc `Tender-Result/` (dashboard dao cũ) bằng `kqtt/`, bắt đăng nhập.
4. Ghi đè 2 file Suture Benchmark (giữ link) từ bảng sạch.
5. Giá MANI trong so sánh: giá trúng thầu (hiện tại) hay thêm giá NPP → BV.
Sau khi chốt: workflow dựng hằng ngày (đọc nguồn qua tender-info ⇒ build1 / build2 ⇒ push), Tender Map đọc bảng sạch cho nhu cầu / thị trường.

## Rà soát 11/12/2026 — luồng dữ liệu thầu (người dùng yêu cầu; bản đầy đủ gửi người dùng dạng trang)

**Hiện trạng**: 5 kho KQTT song song, không đối chiếu ở mức dòng hàng.

| Kho | Nạp | Khoá chống trùng | Ai đọc |
|---|---|---|---|
| A. File tổng "Hàng hóa trúng thầu" (`MMH_WatchMerge.gs`) | bot / tiện ích tải "Danh sách hàng hóa" từng gói, gộp 15 phút | số TBMT (thay cả bộ dòng của gói) | SP liên quan, Thông tin thầu MANI, Tender Map nha khoa (`wDentMap`), email, kho thị trường |
| B. "KQTT theo từ khoá" (`MMH_WatchKqtt.gs`, tiện ích v1.8) | xuất Excel epricefe theo từ khoá, tháng / bấm tay | băm cả dòng, trong từng tab | **chưa có nơi nào đọc** (`KQ_FILES` chỉ được nhắc trong chính file đó) |
| C. Tender-Result ▸ processed/KQTT (39 file tay 28/10/2026) | đứng yên từ 24/10/2026 | trùng nguyên dòng; `khoa_dong` đổi mỗi lần chạy | kho thị trường (lịch sử), KQTT Hub |
| D. "Data xử lý" (tender-kqtt) | nhập tay + Hùng Vĩ `syncTender` | KQTT Code | Tender Map nhãn khoa (`kqttMap`), CRM Surgical |
| E. File thầu NPP | NPP nhập | không | Tender Map (`winMap`), email NPP |

Kho "Thị trường thầu · MMH" (`tools/market/build.mjs`, 6 lượt / ngày) = C + A (chỉ gói CHƯA có trong C — `histB`) + D (bù) + E; chưa nhận B.
Tender Result 2.0 (`research/kqtt/data.json`) dựng tay, không có lịch; kịch bản xuất `hub/*.json` chưa có trong repo.

**Phân loại**: 12 bộ quy tắc (kqtt_rules.csv · WTQ + `wtqStrict_` · WTT_KW · WTB.VT · kw-forceps-hook · KQ.GROUPS · tools/kqtt taxonomy / related ·
market build · npp_report `lot_type` · sổ tay Claude · wtpL2_/WTW.STOP/WTDY.NOT · tender-kqtt `buildKnifeRegistry` — bộ duy nhất biết học hãng + mã).
Claude (`ai_verify.py`) chỉ xét dòng trong hồ sơ (HSMT, QĐ KHLCNT…), KHÔNG xét dòng trúng thầu. Ô "Đánh giá (bạn điền)" không quay lại quy tắc.

**Người dùng chốt 11/12/2026**:
1. Sổ cái KQTT = nâng cấp kho "Thị trường thầu · MMH" (không lập file mới).
2. "Data xử lý": xem mục trả lời trong phiên (đề xuất: giữ làm nguồn nạp + nguồn từ điển dao; Tender Map nhãn khoa chuyển sang đọc sổ cái) — chờ xác nhận.
3. Chỉ khâu ngoại khoa thường: GIỮ ở nhóm "liên quan".
4. Claude được xét thêm dòng trúng thầu lưng chừng (ước < 5 USD / tháng).

**Lộ trình**: ① sửa giờ gửi email (xong 11/12, `late_cron` + `rhnmWkTick_`) · ② một bộ nhận diện dùng chung (từ điển hãng + mã đã học ⇒ quy tắc đọc thông số cỡ chỉ / kiểu kim / loại dao / đơn giá / tên phần lô ⇒ Claude ⇒ hàng chờ xác nhận, kết quả quay về từ điển);
chạy thử trên 74.900 dòng lịch sử, gửi bảng dòng đổi nhóm để duyệt TRƯỚC khi áp dụng · ③ sổ cái: khoá dòng = TBMT + tên hàng chuẩn hoá + SL + đơn giá + nhà thầu trúng (+ mã phần lô), nhận A · B · C · D;
B kiêm lưới quét sót (TBMT chưa có ⇒ đặt bot tải cả gói) · ④ Tender Result tự dựng sau mỗi lượt kho, Tender Map nhãn khoa + file tổng theo sản phẩm + email đọc sổ cái · ⑤ vòng xác nhận.
Số liệu vận hành 11/12: 19.415 file chờ máy Agent (855 đã tải), 328 lần "Máy chủ đang bận" khi nhận file, 3 máy tiện ích còn bản 1.7.0, nguồn Báo Đấu Thầu trống 13/11 + 24/11.
