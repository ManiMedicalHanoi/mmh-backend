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
