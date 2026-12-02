# Hệ thống thầu MMH · Thị trường thầu Ngoại khoa & Nhãn khoa — sổ bàn giao (phiên 02/12/2026)

Tài liệu tổng hợp toàn bộ phiên làm việc ngày 02/12/2026 về luồng thầu (Tender Map, Theo dõi thầu, Theo dõi gói thầu, tải hồ sơ, email tự động, dự báo doanh số)
và kho mới **Thị trường thầu · Ngoại khoa & Nhãn khoa**. Dùng để tiếp tục ở phiên khác: đọc mục 0 (yêu cầu), 6 (đã làm), 8–9 (chờ chốt + việc còn dở).

Trang trình bày (artifact, riêng tư của người dùng):
- Rà soát hệ thống + đề xuất 6 nhóm: https://claude.ai/artifact/2Bn49tMfh7cH4uUntvWpg6
- Cách vận hành kho + đề xuất Tender Map / Sales cập nhật: https://claude.ai/artifact/9v6Fka55GDcgtieyJj9ky8

---

## 0. Yêu cầu của người dùng (theo thứ tự trong phiên)

1. **Tổng quan hệ thống thầu**: có bao nhiêu luật tải dữ liệu + gửi email tự động, dữ liệu lưu ở đâu, luật dùng agent / API (Claude) để phân tích, hồ sơ mời thầu đã tải ra sao, các backend liên quan.
2. **Rà tên bệnh viện** giữa các nguồn: tin thầu tự tải (Báo Đấu Thầu / muasamcong), file thầu NPP trúng / tham dự (Hùng Vĩ, iCare — ngoại khoa), dự báo doanh số theo bệnh viện (Follow up by Account: phần Existing theo file NPP, phần mở mới…). Tên có giống nhau chưa.
3. **Một nơi lưu toàn bộ thị trường** (cả nước, không chỉ khách CRM; mọi gói khớp tên sản phẩm, quá khứ + hiện tại), TÁCH theo chuyên khoa:
   - Ngoại khoa (nhóm Surgical) trước: **dao, chỉ khâu, ghim da**; sau này **kìm vi phẫu, móc mở vùng bè**. Nha khoa (composite, bond…) tách riêng, làm sau.
   - Thấy demand từng địa bàn theo sản phẩm, gói thầu quá khứ → hiện tại, hiệu lực còn lại (cập nhật **hằng ngày**), ai đang trúng (đối thủ / MANI), MANI từng dự / trúng ra sao.
   - Nhận diện: khách MANI / NPP đang cung cấp · đã ra hồ sơ chưa trúng · đang tham dự…
   - Doanh số khả thi = SL trúng × giá MMH bán NPP, theo tháng và FY67 / 68 / 69 (nhìn trước FY68).
   - Nhóm địa bàn theo sản phẩm + hiệu lực còn lại để Sales ưu tiên (ví dụ BV có 4.000 dao của đối thủ, hiệu lực còn 6 tháng ⇒ cần theo dõi ngay).
   - **Từ khi ra HSMT / mở thầu trở đi mọi luồng tự động, Sales KHÔNG được điền** — Sales chỉ cập nhật các bước trước đó.
4. (bổ sung) **Tender Map phải thấy rất nhanh** biểu đồ dung lượng thị trường + doanh số ước tính, theo các nhóm khách hàng:
   - Đang cung cấp (existing) · Đang tham dự · Đã ra – trượt · Đã ra – không tham dự · Chưa tham dự / chưa có thông tin (chưa ra thầu).
   - BV còn hợp đồng mà ra thêm gói cùng sản phẩm (mua bổ sung) ⇒ CỘNG doanh số, vẫn ở "đang cung cấp".
   - Mỗi nhóm 1 loại hành động. Trọng tâm nhóm **chưa ra thầu**: chia theo sản phẩm, hiệu lực còn lại, số lượng để ưu tiên; hiện Sales đã có lịch sử theo dõi chưa, hành động gì.
   - Sales cập nhật các bước: tiếp cận → làm việc chuyên môn → giới thiệu sản phẩm → gửi báo giá. Hệ thống tải được hồ sơ ⇒ tự chuyển sang nhóm "đã ra hồ sơ" (NPP tham dự / không tham dự).
5. (sau khi xem Sheet) "Điểm ưu tiên là gì?"; trình bày lại mạch lạc logic lưu, luồng cập nhật, xem nhanh market / cơ hội, nhóm hành động theo loại BV, cách Sales cập nhật trên Tender Map.
   Tender Map hiện **không sâu ra số sales / hành động của Sales**, doanh số **không tách nhóm sản phẩm**.

---

## 1. Tổng quan hệ thống thầu (rà 02/12/2026)

### 1.1 Luồng
6 nguồn → máy chủ trung tâm **tender-info** (Apps Script gắn file "MMH FY 67_ Tender Information") → 3 nơi người dùng thấy (Tender Map / app Theo dõi gói thầu, email mmh.notify, chuông "Nhắc tôi" Report Hub · CRM).
GitHub Actions làm phần cần trình duyệt thật / gửi email mmh.notify / đọc chữ PDF. Training Hub (trigger `hwWarm` 5 phút) đánh thức các việc theo giờ (lịch cron GitHub hay trễ hàng giờ).

### 1.2 Luật tải dữ liệu
| Bước | Khi nào | Lấy gì | Lưu ở đâu |
|---|---|---|---|
| Bản tin Báo Đấu Thầu (`autoFetchDailyEmails`, Mã.gs) | 17:00 | Excel đính kèm email: tin KHLCNT · TBMT · KQ (không có hàng hóa). Người gửi: bantin@baodauthau.vn… + mmh.product@mani.inc | 3 tab file Tender Information (KQ 31.168 · KHLCNT 36.708 · TBMT 20.114 dòng) |
| Quét tin & chọn gói tải (`wtTick` 30') | 30 phút | Mục theo dõi (CĐT / tỉnh / từ khoá) + tự động: **địa bàn MMH** (tên có "mắt", "răng", khách CRM đã khớp, BV từng có KQTT dao) + **gói vật tư** mọi CĐT (lọc tên gói `WTB.VT`) | Sheet ẩn THEO DÕI · GÓI TÌM THẤY (13.217 gói, tin từ 12/2025) |
| Ưu tiên tải | — | −1 gói NPP thiếu HSMT / biên bản · 0 địa bàn MMH · 1 tự đặt + vật tư mới · 3 tồn đọng | — |
| Bot GitHub `tender-dl` (Training Hub gọi 5', 6–22h) | | PDF TBMT / KQLCNT, Xuất Excel Danh sách hàng hóa / nhà thầu, biên bản mở thầu | Drive "Tự động tải thông tin thầu" ▸ KQ / TBMT / KH ▸ "<Số> - <BV>" |
| Tiện ích Chrome / Edge + VNeGP Agent (máy Windows) | 1' khi máy bật | File CĐT đăng: HSMT Chương V, QĐ, báo cáo đánh giá (bot cloud không tải được) | cùng thư mục |
| Gộp Excel (`wtmTick` 15') | 15' | 1 dòng / mặt hàng, không trùng theo TBMT | File tổng hàng hóa (242.341 dòng) · nhà thầu (162.873 dòng) |
| Lọc SP MMH (`MMH_WatchSuspect.gs`) | sau gộp | từ khoá + quy tắc nhóm SP (giống Tender-Result/rules/kqtt_rules.csv) | Tab "SP liên quan · Ngoại khoa & Nhãn khoa" (19.504 dòng, chỉ 716 khớp QUY TẮC) / "· Nha khoa" (17.007) |
| Thông tin thầu MANI (`wtbkTick` 30') | 30' | từ 01/09/2026: ① MANI trúng 370 · ② NPP MMH dự 29 · ③ hãng khác trúng 437 · ④ đang mời thầu có hàng MANI **1** | File "Thông tin thầu MANI" |
| File thầu NPP | NPP tự nhập | Hùng Vĩ 447 dòng (Win 281 · Fail 126 · Pending 27), iCare 160 (Win 102 · Fail 33 · Pending 16) | 2 file NPP |
| KQTT dao toàn quốc "Data xử lý" | **NHẬP TAY** (backend tender-kqtt, menu làm sạch) | dao mọi hãng, 985 dòng 01/2023 → **05/2026** (06/2026 về sau gần như trống) | file tender tổng |
| KQTT lịch sử theo từ khoá | xuất tay 1 lần 28/10/2026 | 82.047 dòng muasamcong 2023 → 10/2026, CÓ **Mã định danh CĐT** | chỉ ở kho GitHub Tender-Result `processed/KQTT/` (giờ được kho Thị trường thầu dùng) |

### 1.3 Email & thông báo (đang chạy)
- Email chỉ gửi từ **mmh.notify** (GitHub SMTP): email sáng "Cập nhật thầu" (T2–T7 ~07:20, dự phòng 08:47 / 10:17) · thư NPP mở thầu → bổ sung HSMT → kết quả (cùng luồng; mỗi giờ 07–21h) · thư theo dõi 1 gói · tổng hợp tuần NPP (T2 07:31) + FY (tay) · tổng hợp tuần gói có SP MANI (T6 17:07) · Gửi email ngay (Tender Map).
- Chỉ chuông RH_Notify: tin thầu theo địa bàn hằng ngày (chỉ gói có danh mục HSMT / hàng hóa khớp), dòng mới Thông tin thầu MANI, nhắc mốc Theo dõi thầu 08h, gói mới / đổi kết quả ở cơ sở đang theo dõi, báo cáo gói đã tải 17:30.
- Tắt: báo cáo sáng theo PIC (`MMH_WatchRoute.gs`, WTR_ON), email tức thì SP liên quan, tin thô theo CĐT, mọi email thầu từ mmh.product.
- **Cũ, cần kiểm còn chạy không**: app wishlist (`tender-info/Webapp.gs` v3.6: trigger `triggerInstantWishlist` 30' + `triggerWeeklyDigest` T6 8h, gửi từ mmh.product).
- **Lỗi chưa sửa**: Training Hub `rhnmTick_` gọi workflow email sáng bị **403** ngày 01/12 (`rhNotifyMail op=status ▸ kick`) ⇒ chỉ còn cron dự phòng. Cần xem token WT_GH_TOKEN / workflow tender-digest.

### 1.4 Phân tích bằng Claude API
- Đọc chữ hồ sơ: GitHub `tender-doctext` 2 giờ / lần (PDF, OCR, .doc, file nén) + máy chủ `wteTick` 10' (.docx, Sheet). Chỉ giữ DÒNG DANH MỤC HÀNG HÓA.
- Mỗi dòng ⇒ **Claude Haiku 5.5** (`tools/msc/ai_verify.py`, sổ tay `tools/msc/ai/so-tay-san-pham-mmh.md`) ⇒ chỉ dòng high / medium mới được báo (tin thầu, email tuần, Thông tin thầu MANI). Secret `ANTHROPIC_API_KEY` ĐÃ có (TODO.md còn ghi "chờ khoá" — cũ).
- Tháng 12/2026: 172 tài liệu · 995 dòng · 0,17 USD (trần `WTE_AI_CAP` 18 USD). Đã quét 1.236 tài liệu: 125 có dòng khớp, 1.086 không, 25 lỗi.
- KHÔNG dùng Claude ở: phân loại kết quả trúng thầu (từ khoá + quy tắc), dự báo doanh số, đối chiếu tên.

### 1.5 Hồ sơ đã tải (02/12/2026)
| Loại | Đã tải | Chờ / đang tải | Không có file | Lỗi |
|---|---|---|---|---|
| Kết quả LCNT | 8.216 | 222 | 693 | 741 |
| TBMT | 619 | 335 | 170 | 14 |
| KHLCNT | 444 | 936 | 550 | 29 |
- HSMT yêu cầu kỹ thuật chỉ có ở **122 / 1.204** gói mời thầu (10%).
- File "cần Agent": **17.946**, đã tải **145**; 4 tiện ích (đều máy Giang, v1.3.0); 271 lần "Agent không trả lời".
- wPing: 72 gói chờ (cloud), **249 "Đang tải"** (cần xem có kẹt không), 1.170 chờ máy Agent.

### 1.6 Backend / file
| Backend | Việc | File |
|---|---|---|
| tender-info (Sheet `1KdaCm3D…`) | trung tâm: tin BĐT, hàng tải, gộp, đọc chữ, Claude, TÊN CHUNG, Thông tin thầu MANI, tin địa bàn, NPP, **kho Thị trường (botMarket)** | Tender Information · file tổng hh `1APedJT_…` · nt `1rQlLkW_…` · Tổng hợp tài liệu thầu đã tải `1364h6qk…` · Thông tin thầu MANI `1_g48VJy…` |
| tender-hungvi / tender-icare | winMap (file NPP), kqttMap (Data xử lý) | Hùng Vĩ `1N42yeU1…` "Tender FY66" · iCare `1VfJVBJ4…` "Tender FY65-67" |
| tender-kqtt | làm sạch KQTT dao (nhập tay) | `1lI1s1nE…` "Data xử lý" |
| crm-surgical (Sheet `16ke8ZRv…`) | Theo dõi thầu (fu*), Follow up by Account (fuFc*), TenderAuto (tauRun), VisitMap, giá MMH_Prices / HospPrices | CRM Surgical |
| crm-dental | DentMap (Tender Map nha khoa), Opp, TenderAuto | CƠ HỘI THẦU · MUA SẮM |
| training | wtkTick (bot), fkTick (FC sync + nhắc + tauRun), rhnmTick (email sáng), **mkkTick (kho Thị trường, mới)** | Training Master |
| GitHub | tender-dl · tender-doctext · tender-npp(+weekly) · tender-digest · tender-weekly · tender-names · tender-bulk · **market-build (mới)** · market-export (rà soát) | — |

---

## 2. Rà tên bệnh viện (02/12/2026)

**Cách làm**: nối từng dòng nguồn về **mã định danh chủ đầu tư muasamcong** (vn + MST, không đổi khi đổi tên) qua số TBMT (KQTT lịch sử có cả TBMT lẫn mã).

| Nguồn | Dòng | Nối qua TBMT | Chỉ qua tên | Không nối được |
|---|---|---|---|---|
| Hùng Vĩ | 447 | 342 | 93 | 12 |
| iCare | 160 | 114 | 45 | 1 |
| KQTT dao (Data xử lý) | 985 | 964 | 16 | 5 |

- **41 / 252 chủ đầu tư bị ghi ≥ 2 tên** (giữa / trong các nguồn), chủ yếu đổi tên sau sáp nhập 07/2025: BV Quận 8 ⇄ BV ĐK Chánh Hưng · BV Quận 1 ⇄ BV ĐK Tân Định · BV Quận 4 ⇄ BV ĐK Khánh Hội · BVĐK tỉnh Bắc Giang ⇄ BVĐK Bắc Ninh số 1 · TTYT TP Hà Tĩnh ⇄ TTYT Thành Sen; bỏ / thêm "huyện", "tỉnh", "khu vực"; viết tắt (BV QUẬN PHÚ NHUẬN ⇄ BVĐK PHÚ NHUẬN).
  Trong KQTT lịch sử: 395 mã CĐT, 119 mã có > 1 tên; tên chung "Bệnh viện Mắt" ứng với 3 mã khác nhau.
- **Lỗi nhập ở nguồn**: Hùng Vĩ ghi "BVĐK Đô Lương" cho 1 gói của BVĐK Quốc Oai; Hùng Vĩ dùng tên trống "Bệnh viện Mắt" (cả BV Mắt TƯ); Data xử lý "BV Mắt Bắc Quảng Trị" rơi vào 2 mã; CRM Dental "BVĐK Thái Bình" ghi tỉnh Thái Nguyên.
- **CRM ⇄ muasamcong (bảng TÊN CHUNG · ĐỐI CHIẾU)**: CRM Surgical 300 khách: 127 tự khớp · 36 cần xác nhận · 137 chưa thấy (phần lớn tư nhân). CRM Dental 1.926: 47 · 44 · 1.835. csyt 1.269: 480 · 521 · 268.
  Có ghép cần soát lại: "BV Mắt Hà Đông ⇒ BV Mắt Hà Nội".
- **Lượt đối chiếu tên hằng đêm hỏng 30/11 + 01/12** (botNameSync BUSY) ⇒ đã sửa (names.mjs chờ lâu hơn, timeout 45').
- **Hệ quả**: Follow up by Account gom BV theo TÊN + tỉnh (`fcHk_`) ⇒ BV đổi tên bị tách đôi (gói cũ / mới khác tên) ⇒ có thể vừa ① Existing vừa ③ Mở mới, hoặc sót ② Duy trì.
  Hiện có **6 chỗ tự so tên** với 6 cách chuẩn hoá khác nhau: TÊN CHUNG (`wnKey_`), Follow up by Account (`fcHk_`), Theo dõi thầu (`fuNk_`), TenderAuto (`tauSameFac_`), Tender Map app (`facOfRow`), csyt_build.py.
  ⇒ Hướng: dùng **mã chủ đầu tư** làm khoá chung (kho Thị trường đã làm; Follow up by Account / Tender Map CHƯA chuyển).

## 3. Dự báo doanh số hiện nay (Follow up by Account, crm-surgical, FY68)
- 841 dòng; FY68 **17,56 tỷ đ**: ① Existing 12,24 (187 dòng) · Đang dự thầu 2,60 (93) · ② Duy trì 2,29 (188) · ③ Mở mới 0,43 (373 dòng, chỉ 7 có SL).
- Nguồn HV 167 gói · IC 88 · KQ 497. Đồng bộ mất ~283 giây (gần trần 6 phút Apps Script). Training Hub `fkTick_` chạy mỗi giờ.
- Phần đối thủ chỉ có **dao** (Data xử lý) và dừng ở 05/2026 ⇒ chỉ khâu / ghim / kìm / móc của hãng khác KHÔNG có; ghim da = 0. Kết quả bot tải từ 12/2025 chưa vào dự báo.
- Theo dõi thầu: 24 gói (15 đang mở); 60 ngày qua Viet Ha 24 lượt, Khang 9, Hệ thống 7.
- **Khoá Sales**: `fuSave` (Theo dõi thầu, v1.14) đã chặn Sales tự chọn 5 Đang dự thầu / 7 Trúng / 8 Trượt. **CÒN HỞ**: `fuFcSave` (Follow up by Account: ô Giai đoạn + Tiến độ "Đã ra HSMT / Đang chấm thầu / Đã có KQLCNT") và `oppSave` (MMH_Opp.gs, Working Map).

---

## 4. Quyết định người dùng chốt (02/12/2026)
1. **Hiệu lực hợp đồng khi hồ sơ không ghi ⇒ ĐỂ TRỐNG, không tính** (không mặc định 12 tháng). Chỉ dùng số thật: trang gói muasamcong, file thầu NPP (`durRaw`), Data xử lý.
2. **Doanh số "Đang tham dự" hiện RIÊNG, 100% nếu trúng** (kèm xếp hạng giá từ biên bản — chưa làm phần xếp hạng trong kho).
3. **Tách nhóm "Đang mời thầu"** khỏi "Đã ra hồ sơ".
4. Làm bước 1 + 2 ngay (mã bệnh viện chung + Sheet kho); Tender Map ở phiên sau.
5. Khoá bệnh viện = mã định danh CĐT muasamcong (tôi đề xuất, người dùng không phản đối).

## 5. Định nghĩa trong kho
- **Nhóm khách hàng** (1 dòng = 1 mã CĐT × 1 nhóm SP):
  A Đang cung cấp (MANI / NPP MMH trúng, HĐ còn hiệu lực; nhiều gói cùng SP ⇒ cộng SL) · Đang mời thầu (Thông tin thầu MANI ④) · B Đang tham dự (NPP Pending: file NPP hoặc ②) ·
  C Đã ra – trượt (gói gần nhất NPP MMH dự mà không trúng) · D Đã ra – không tham dự (hãng khác trúng, NPP không có trong file NPP) · E Chưa ra thầu (hợp đồng gói gần nhất đã hết, chưa thấy gói mới).
  Gói gần nhất MANI trúng mà chưa rõ hiệu lực ⇒ A + ghi chú "chưa rõ hiệu lực"; C / D chưa rõ hiệu lực ⇒ ghi chú tương tự.
- **Mức gấp**: 1 Ngay (E, Đang mời thầu, hoặc còn ≤ 3 tháng) · 2 Sớm 3–6 · 3 Chuẩn bị 6–12 · 4 Theo dõi > 12 · 5 Chưa rõ hiệu lực · 6 Chờ kết quả (B).
- **Nhu cầu / năm**: SL HĐ đang chạy ÷ thời gian × 12 ⇒ gói gần nhất có thời gian thật ⇒ SL trúng 12 tháng qua ⇒ SL gói gần nhất (cột "Cách tính nhu cầu").
- **Quy mô / năm (triệu đ)** = nhu cầu / năm × giá MANI → NPP = doanh số MMH NẾU MANI giành được. (Thay "Điểm ưu tiên" cũ = nhu cầu × giá × hệ số 1–4 — người dùng hỏi vì khó hiểu.)
- **Thứ tự**: Đang mời thầu ⇒ mức gấp ⇒ quy mô lớn ⇒ nhu cầu lớn.
- **Giá**: `crm-surgical/MMH_Prices.gs` (MANI → NPP / cái, chưa VAT). Hàng hãng khác: dao = mã đại diện cùng loại (`FC.REP`, vd. MSL28 131.000 đ), chỉ = giá trung vị chỉ khâu, ghim = AZ35WS 70.000 đ. **Kìm vi phẫu, móc mở vùng bè: CHƯA CÓ GIÁ** (cả bảng giá đại lý và 5Y Sales Plan đều trống).
- **Doanh số theo tháng** (FY67 → FY69, chỉ gói có thời gian thật): Chắc chắn = hàng MANI các gói (SL ÷ thời gian × giá) · Nếu trúng = NPP Pending (bắt đầu tháng sau hôm nay) · Cơ hội = hợp đồng hãng khác của gói GẦN NHẤT hết hạn ⇒ cùng SL / tháng cho 1 kỳ kế.
- **Loại chủ đầu tư** (`ownerType`): Sở Y tế · mua tập trung · Tư nhân · Quân đội · Công an · BV / trung tâm mắt · Trung tâm y tế · BV trung ương · trường · BV đa khoa · chuyên khoa · Khác.
- **Hành động đề xuất** (`actionOf`, đang ghi vào file — CHỜ người dùng duyệt câu chữ):
  - Đang mời thầu: Gấp — xác nhận NPP dự thầu, đối chiếu yêu cầu kỹ thuật với mã MANI, gửi báo giá cho NPP trước hạn đóng thầu.
  - B: theo dõi chấm thầu; sẵn sàng giải trình kỹ thuật / mẫu.
  - A Ngay / Sớm: chuẩn bị gói kế (xác nhận khoa giữ cấu hình / mã MANI, nắm thời điểm lập kế hoạch thầu). A khác: giữ khách (thăm khoa, kiểm tra NPP giao đủ, phản hồi sử dụng).
  - C: tìm lý do trượt (giá / kỹ thuật / hồ sơ) + bước theo mức gấp. D: hỏi NPP vì sao không dự + bước theo mức gấp. E: kiểm tra gói mới / tên CĐT mới + bước theo mức gấp.
  - Bước theo mức gấp: Ngay = gặp khoa + phòng vật tư, xin đưa mã MANI vào danh mục / cấu hình, gửi báo giá · Sớm = giới thiệu SP tới chuyên môn, mẫu dùng thử, chuẩn bị báo giá · Chuẩn bị = xác định người quyết định, lịch gặp · Theo dõi = thăm định kỳ · Chưa rõ = xác minh thời gian thực hiện HĐ.
  - Sở Y tế mua tập trung: thêm "làm việc với Sở / bệnh viện đầu mối và các bệnh viện dùng hàng".
- **Cần chú ý**: mức Ngay / Sớm (trừ B, Đang mời thầu) mà Theo dõi thầu của Sales không có cập nhật ≤ 30 ngày.
- **PIC**: Viet Ha = miền Bắc → hết Đà Nẵng cũ; Khang = từ Quảng Nam cũ (QNAM_RE); ghim da ở Đà Nẵng cũ = Khang.
- **Dòng bỏ do nhận nhầm** (`JUNK`): MK-CHI có "bạch chỉ / xuyên khung / cam thảo / stent / viên…" hoặc đơn vị vỉ / viên / lọ / chai / ống; MK-DAO có "cắt đốt / đốt điện / mổ điện / điện cực / đơn cực / lưỡng cực / cán dao / tay dao". Lượt 02/12: bỏ 13 dòng chỉ + 19 dòng dao.
  ⚠ Lỗi gốc nằm ở `Tender-Result/rules/kqtt_rules.csv` (+ bản chép `WTQ_RULES` trong tender-info MMH_WatchSuspect.gs) — CHƯA sửa ở đó.

---

## 6. Đã làm trong phiên (đều đã gộp main, deploy xanh)

### PR [ManiMedicalHanoi/mmh-backend#550](https://github.com/ManiMedicalHanoi/mmh-backend/pull/550) — kho v1.0
- `backends/tender-info/MMH_WatchMarket.gs` + route trong `MMH_Watch.gs`: action **`botMarket`** (khoá bot `WT_BOT_KEY`) — `op=status` · `pkgs` (GÓI TÌM THẤY gọn: số, loại, CĐT, tỉnh, ngày, ngày phê duyệt KQ, **thời gian thực hiện**, đóng / mở thầu, trường CĐT, trạng thái, nhà thầu trúng) ·
  `bk` (đọc tab Thông tin thầu MANI: win | npp | oth | open) · `read` / `write` (file kho riêng, KHÔNG dùng ScriptLock; write: part 0 xoá tab, ≤ 4.000 dòng / phần, last=1 định dạng + lọc + cố định). tender-info deploy phiên bản 112.
- `tools/market/build.mjs` + workflow **Thị trường thầu — dựng kho** (`market-build.yml`, cron 03:17 VN, chạy tay `mode=run|dry`).
- `tools/msc/names.mjs`: botNameSync thử 10 lần, chờ 20 → 90 giây; `tender-names.yml` timeout 45'.
- `tools/msc/market_export.mjs` + workflow **Thầu — xuất dữ liệu rà soát** (chỉ đọc; chạy khi đẩy nhánh claude/** có sửa `research/market/run.txt`; mã hoá bằng `research/market/pub.pem` rồi commit lên nhánh).
  ⚠ Khoá riêng của cặp khoá này nằm ở scratchpad của phiên 02/12 (đã mất) ⇒ phiên mới: tạo cặp khoá mới (`openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072`), thay `research/market/pub.pem`, sửa run.txt, đẩy nhánh, giải mã `research/market/enc/<ts>.key.enc` (oaep) + `.tgz.enc` (aes-256-cbc pbkdf2). Không gộp thư mục enc vào main.
  Tải artifact GitHub bị chặn trong môi trường Claude (blob.core.windows.net) ⇒ phải đi đường commit mã hoá này hoặc đọc log.

### PR [ManiMedicalHanoi/mmh-backend#551](https://github.com/ManiMedicalHanoi/mmh-backend/pull/551) — kho v1.1 + Training Hub v3.60
- Bỏ "Điểm ưu tiên" ⇒ Mức gấp + Quy mô / năm + Hành động đề xuất + Loại chủ đầu tư + Cần chú ý; tab **Tổng quan thị trường**; bỏ dòng nhận nhầm; Top địa bàn = quy mô cơ hội gấp.
- `backends/training/RH_MkKick.gs` (`mkkTick_` trong `RH_Warm.gs`): 03:30–08:00 VN, hôm nay chưa có lượt market-build ⇒ workflow_dispatch (mode=run), ≤ 1 / ngày; `MKK_DAY` / `MKK_LAST`. Training Hub VERSION 3.60, deploy phiên bản 112.
- `market-export.yml` chỉ chạy khi sửa `research/market/run.txt` (lần rebase nhánh trước vô tình kích lượt xuất — đã huỷ kịp).

### File kho
**"Thị trường thầu · Ngoại khoa & Nhãn khoa (tổng hợp tự động)"** — https://docs.google.com/spreadsheets/d/14zTCHbzld_d1nCshYJnMERFbx1myk20Rx148oOV6Txo/edit
(thư mục Drive "Tự động tải thông tin thầu", Script Property tender-info `WTMK_SURG`, nhật ký ghi `WTMK_LAST_surg`).
Tab: Cách đọc (gid 0) · Tổng quan thị trường (1820988207) · Bệnh viện × sản phẩm (1199231180) · Doanh số theo tháng (1894026910) · Top địa bàn (1564334185) · Mặt hàng (10462764) · Mã bệnh viện (1528340179).
Cột "Ghi chú (bạn điền)" của Bệnh viện × sản phẩm giữ theo "Khoá dòng" (= mã CĐT | nhóm SP).

### Số liệu lượt dựng 02/12/2026 chiều (lần chạy thật)
- 1.252 gói · 3.035 mặt hàng · 440 mã bệnh viện (130 có ≥ 2 cách viết; 57 gói không nối được mã) · 775 gói có thời gian thực hiện thật (477 chưa rõ).
- 748 dòng BV × SP: A 111 · B 14 · C 14 · D 484 · E 125 · Đang mời thầu 0.
- Doanh số (VND): FY67 chắc chắn 7,26 tỷ · cơ hội 3,79 tỷ | **FY68 chắc chắn 13,34 tỷ · nếu trúng 3,90 tỷ · cơ hội 18,50 tỷ** | FY69 7,50 · 2,27 · 24,94 tỷ.

| Nhóm SP | BV từ 2023 | BV mua 12 tháng | SL 12 tháng | MANI | Thị phần | Quy mô / năm (tr đ) | A | B | C | D | E | Ngay | Sớm | Chưa rõ | FY68 chắc chắn / nếu trúng / cơ hội (tr đ) | Bỏ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Dao nhãn khoa | 310 | 164 | 512.595 | 182.615 | 35,6% | 73.434 | 66 | 9 | 8 | 149 | 78 | 124 | 37 | 40 | 11.154 / 3.455 / 15.583 | 19 |
| Chỉ khâu nhãn khoa | 367 | 215 | 226.886 | 28.490 | 12,6% | 23.161 | 43 | 5 | 6 | 277 | 36 | 74 | 46 | 112 | 2.029 / 442 / 2.334 | 13 |
| Ghim da | 46 | 22 | 20.576 | 3.000 | 14,6% | 3.748 | 2 | 0 | 0 | 39 | 5 | 13 | 3 | 18 | 159 / 0 / 584 | 0 |
| Kìm vi phẫu | 11 | 4 | 3.725 | 0 | 0% | (chưa giá) | 0 | 0 | 0 | 8 | 3 | 4 | 2 | 3 | — | 0 |
| Móc mở vùng bè | 1 | 0 | — | — | — | (chưa giá) | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | — | 0 |
| Trocar (tham khảo) | 13 | 11 | 200.756 | 0 | 0% | — | 0 | 0 | 0 | 11 | 2 | 5 | 2 | 1 | — | 0 |

Ví dụ đầu danh sách ưu tiên (lượt thử cục bộ, có thể lệch vài dòng): BV Trưng Vương · dao (E, hết 08/09/2026, 21.200 / năm, ~2,78 tỷ) · Sở Y tế Kiên Giang · dao (E, mua tập trung, hết 06/2026) · Sở Y tế Hưng Yên · dao · BV Mắt tỉnh Tiền Giang · dao (D, còn 3 tháng, Feather 12.200) · BV Mắt Thái Nguyên · dao (D, 3 tháng, Feather 8.000) · BVĐK Hậu Giang · dao (C, 0,3 tháng).

### Lịch cập nhật kho
Nguồn chạy cả ngày (bot 6–22h, gộp 15', Thông tin thầu MANI 30', FC sync + tauRun mỗi giờ, BĐT 17h) ⇒ **kho dựng lại toàn bộ 03:17** (Training Hub dự phòng 03:30–08:00) ⇒ chậm nhất 1 ngày.
Chạy tay: GitHub ▸ Actions ▸ "Thị trường thầu — dựng kho" ▸ mode run / dry (dry chỉ in tóm tắt vào log).

### Kiểm thử cục bộ
`W=<thư mục work đã giải mã> TR=<Tender-Result>/processed/KQTT/ WT_BOT_KEY=x MARKET_MODE=dry MARKET_TODAY=2026-12-02 node tools/market/test_local.mjs`
(giả lập fetch bằng dữ liệu của market_export; GÓI TÌM THẤY giả lập không có thời gian thực hiện ⇒ ít gói có hiệu lực hơn lượt thật).

---

## 7. Đề xuất đã trình bày, CHỜ người dùng chốt

### 7.1 Màn "Thị trường" trên Tender Map (Tender-Result/map, bước 3)
- Tab nhóm SP: Tất cả · Dao · Chỉ khâu · Ghim da · Kìm vi phẫu · Móc mở vùng bè; chọn FY67 / 68 / 69; lọc PIC / miền.
- Ô số: SL thị trường 12 tháng + số BV · thị phần MANI · FY68 chắc chắn + nếu trúng (tách 2 phần) · số BV Ngay / Sớm + số chưa có cập nhật Sales.
- Thanh 6 nhóm khách hàng (A · Đang mời thầu · B · C · D · E) theo số BV / nhu cầu; biểu đồ doanh số theo tháng FY68 (chắc chắn / nếu trúng / cơ hội); bản đồ tô tỉnh theo quy mô cơ hội Ngay + Sớm.
- Danh sách ưu tiên (đúng thứ tự file): BV · nhóm · còn · quy mô · hành động đề xuất · Sales (bước · ngày · người) · nút **Cập nhật**.
- Dữ liệu: bộ dựng ghi thêm 1 JSON gọn (vd. tab ẩn hoặc file Drive) ⇒ tender-info action đọc có phiên email (vd. `wMarket`) đệm CacheService ⇒ Tender Map. (Chưa làm.)
- Hiện Tender Map chỉ có "Doanh số ước tính" tổng từ Follow up by Account, KHÔNG tách nhóm SP, KHÔNG có hành động Sales.

### 7.2 Sales cập nhật hành động (đề xuất)
1. Mỗi dòng danh sách ưu tiên có nút Cập nhật ⇒ chọn **Bước** 1 Chưa tiếp cận · 2 Đã giới thiệu tới chuyên môn · 3 Đang xây cấu hình · 4 Đã gửi báo giá; **Việc tiếp theo** (gợi ý từ Hành động đề xuất) + **ngày hẹn** + ghi chú.
2. Lưu vào **Theo dõi thầu có sẵn** (crm-surgical `fuSave`; nha khoa `MMH_DentMap.gs`): mỗi BV × nhóm SP = 1 gói theo dõi, tự tạo lần đầu (gắn mã CĐT / fid).
3. Từ "Đang mời thầu" trở đi: bước bị khoá, hệ thống tự chuyển (TenderAuto). Sales chỉ ghi chú. **Phải khoá thêm `fuFcSave` + `oppSave`.**
4. Kho đọc lại mỗi sáng ⇒ cột Theo dõi thầu của Sales + Cần chú ý; dòng Ngay / Sớm chưa cập nhật 30 ngày ⇒ email sáng PIC + bảng quản lý.
   Lưu ý kỹ thuật: kho hiện đọc Theo dõi thầu qua `fuRecent part=fu` (ngày chỉ có MM-DD, tên cơ sở bị cắt 48 ký tự ⇒ khớp kém) ⇒ nên thêm action đọc đầy đủ có khoá file (mã cơ sở / fid / mã CĐT).

### 7.3 Câu hỏi còn mở cho người dùng
1. Bảng hành động đề xuất (mục 5) đúng cách làm của Sales chưa, sửa câu nào?
2. Đồng ý cách Sales cập nhật ở 7.2 (1 BV × nhóm SP = 1 gói Theo dõi thầu, bước 1–4 + việc tiếp theo + ngày hẹn)?
3. **Giá MANI → NPP cho kìm vi phẫu và móc mở vùng bè.**

---

## 8. Việc còn dở / vấn đề phát hiện (ưu tiên từ trên xuống)
1. **Tender Map màn Thị trường + Sales cập nhật** (mục 7) — sau khi người dùng chốt.
2. **Khoá Sales** ở `fuFcSave` (Follow up by Account: giai đoạn Đang dự thầu / Trúng / Trượt + tiến độ Đã ra HSMT / Đang chấm thầu / Đã có KQLCNT) và `oppSave` (Working Map).
3. **Đang mời thầu trống**: HSMT mới 10%, 17.946 file cần Agent (145 đã tải) ⇒ cần thêm máy Windows có VNeGP Agent + tiện ích; xem 249 gói "Đang tải" có kẹt không.
4. **Follow up by Account** chuyển khoá BV từ tên + tỉnh sang mã CĐT (tránh tách đôi BV đổi tên); thêm chỉ / ghim / kìm / móc của hãng khác (lấy từ kho Thị trường thay vì chỉ Data xử lý dao đến 05/2026).
5. **Data xử lý** (KQTT dao nhập tay) dừng 05/2026 — kho Thị trường đã bù bằng kết quả bot tải; quyết định có còn nhập tay không.
6. **Sửa quy tắc gốc** `Tender-Result/rules/kqtt_rules.csv` + `WTQ_RULES` (tender-info) cho "bạch chỉ" / viên / vỉ (chỉ khâu) và dao mổ điện / cắt đốt (dao) — hiện chỉ lọc ở bộ dựng kho.
7. **Email sáng**: Training Hub gọi workflow tender-digest bị 403 (01/12) ⇒ kiểm token / quyền.
8. **App wishlist cũ** (tender-info Webapp.gs, trigger 30' + T6 8h gửi từ mmh.product) — kiểm còn chạy không, tắt nếu thừa.
9. **Đối chiếu tên**: theo dõi lượt hằng đêm sau khi sửa (workflow "Theo dõi gói thầu — đối chiếu tên"); 36 khách Surgical cần xác nhận; soát "BV Mắt Hà Đông ⇒ BV Mắt Hà Nội".
10. **Kho Nha khoa** cùng khung (book `dent` trong `WTMK.BOOKS`; nguồn tab "SP liên quan · Nha khoa" + KQTT_Nha_khoa.csv + NPP nha khoa Meci / S.P.I / Nam Dũng / Việt Thái; Theo dõi = DentMap / oppList).
11. Doanh số "Nếu trúng": thêm xếp hạng giá NPP từ biên bản mở thầu (npp_report đã có logic) và thời điểm bắt đầu theo ngày mở thầu thật.
12. TODO.md mục "Đọc HSMT bằng Claude — chờ khoá" đã cũ: secret ANTHROPIC_API_KEY đã có, cổng Claude đang chạy (MMH_WatchText v1.5).

---

## 10. Phiên 02/12/2026 (tối) — rà soát lần 2 theo yêu cầu người dùng

### 10.1 Yêu cầu
1. "Mức gấp" khó hiểu ⇒ **Mức độ ưu tiên** (không dùng "điểm ưu tiên").
2. Số liệu (hơn 500.000 dao, hơn 200.000 sợi chỉ, hơn 20.000 ghim) phải lấy theo **dữ liệu đã tải thực tế** (kết quả muasamcong), không theo file theo dõi của Sales.
   File NPP (Hùng Vĩ, iCare) chỉ để biết NPP dự / trúng — có thể sai ⇒ đối chiếu biên bản mở thầu.
3. Không sót, nhưng **chỉ khâu NHÃN KHOA** (không phải mọi loại chỉ mọi hãng mọi cỡ); email chỉ nhóm SP đang tập trung (dao · chỉ khâu nhãn khoa · ghim da; sau này kìm vi phẫu · móc mở vùng bè).
4. Doanh số khả thi theo **USD** (tỷ giá cố định 26.000).
5. Quy mô ước tính ⇒ **số lượng** (chưa biết mặt hàng tương ứng mã MANI nào thì không quy tiền).
6. Kiểm tải HSMT + phân tích; KHLCNT có danh mục theo lô + giá chưa; email phải báo **gói hiện tại từ kế hoạch** (báo trước) ⇒ mở thầu ⇒ kết quả, trạng thái bệnh viện tự chuyển.
7. Bố cục kho rõ ràng: tab tổng hợp nhìn nhanh (bao nhiêu bệnh viện MANI đang trúng + doanh số, đang dự + doanh số nếu trúng, có thể tăng thêm, trượt, chưa ra thầu, đã cập nhật Sales chưa) — dùng được cho dashboard / app.

### 10.2 Phát hiện (dữ liệu xuất 02/12/2026, kho lượt 1)
- **Dao**: ~116.000 / ~512.000 cái của 12 tháng là **lưỡi dao mổ thường số 11 / 15 / 20** (Feather ~4.000 đ) do bệnh viện mắt mua + ~50.000 dao điện / tay dao cắt đốt.
- **Chỉ khâu**: ~87.000 / ~255.000 sợi (11/2025–10/2026) là **chỉ khâu thường** (chỉ tơ 4/0–5/0 dài 75 cm ở bệnh viện đa khoa, nhi…) lọt vào vì cấu hình ghi "kim **không mắt**"
  hoặc liệt kê "…, nhãn khoa, tiêu hóa, sản khoa…"; + catgut, chỉ van tim / dây chằng (MANI tim mạch).
- **File thầu NPP**: kho v1 THAY số lượng muasamcong bằng số lượng file NPP khi NPP trúng ⇒ đã bỏ. 32 gói lệch giữa file NPP và biên bản / kết quả (vd. file NPP ghi trúng nhưng muasamcong ghi nhà thầu / hãng khác).
- Gói NPP đang dự chỉ có trong biên bản (Thông tin thầu MANI ②) mà file NPP chưa ghi bị bỏ sót ⇒ nay thêm.
- **KHLCNT**: bot chỉ giữ gói đầu tiên của bảng "Danh sách gói thầu"; trang KHLCNT trên muasamcong KHÔNG có danh mục hàng hóa theo lô — chỉ QĐ phê duyệt KHLCNT (file đính kèm, cần máy Agent) mới có.
  Danh sách gói + giá gói + hình thức + thời gian thực hiện đã có từ Báo Đấu Thầu (sheet THEO DÕI · GÓI THEO CĐT) ⇒ kho dùng làm **báo trước**.
- **HSMT**: tới sáng 02/12 chỉ ~10% gói mời thầu có HSMT yêu cầu kỹ thuật (file cần VNeGP Agent; 4 tiện ích đều 1 máy) ⇒ nhóm "Đang mời thầu – có sản phẩm này" gần như trống. Nút thắt là máy Windows có Agent, không phải phần đọc / Claude.

### 10.3 Đã làm (PR phiên này)
- tender-info `MMH_WatchSuspect.gs` v1.4: `wtqStrict_` + `wtqClassify_(name, ctx, ex)` (ex = chủ đầu tư, cấu hình, đơn giá) — lọc chặt dao / chỉ khâu nhãn khoa cho tab SP liên quan, Thông tin thầu MANI, tin / email.
  `wtqFocus_` (`WTQ_SKIP`, mặc định MK-TROCAR, NG-DAO, NG-KIM) ⇒ tin thầu theo địa bàn (`wtaEvid_`) + email tuần (`wtwHits_`) bỏ nhóm ngoài trọng tâm.
- tender-info `MMH_WatchMarket.gs` v1.1: `op=plan` (mọi gói Báo Đấu Thầu 18 tháng) · `op=notify` (RH_Notify kind `early` / `stage`, chống trùng `WTMK_NTF`).
- `tools/market/build.mjs` v2.0 (xem đầu file) + `market-build.yml` thêm lượt 12:47 · `tender_digest.py` nhãn "Báo trước · kế hoạch / mời thầu", "Đổi nhóm khách hàng".
- Tab kho: Cách đọc · **Tổng quan thị trường** (chỉ số × nhóm SP) · Bệnh viện × sản phẩm (Mức độ ưu tiên, Lý do ưu tiên, Nhóm khách hàng, nhu cầu / năm, phần hãng khác, Sales đã cập nhật, kế hoạch mới, doanh số USD, đối chiếu NPP) ·
  Doanh số theo tháng (USD chắc chắn / nếu trúng + SL cơ hội) · Top địa bàn · **Đối chiếu NPP** · Mặt hàng · **Dòng loại khỏi kho** · Mã bệnh viện.

### 10.4 Số liệu chạy thử cục bộ (dữ liệu xuất 02/12/2026 lượt 3, có op=plan)
| | Dao nhãn khoa | Chỉ khâu nhãn khoa | Ghim da |
|---|---|---|---|
| SL trúng 12 tháng (mọi hãng) | 395.485 | 150.303 | 20.576 |
| Trong đó MANI · thị phần | 181.985 · 46% | 27.460 · 18,3% | 3.000 · 14,6% |
| Bệnh viện MANI đang cung cấp · SL MANI / năm | 65 · 117.528 | 38 · 22.932 | 2 · 2.333 |
| Doanh số MMH FY68 chắc chắn (USD) | 499.053 | 69.829 | 6.133 |
| NPP đang dự · nếu trúng FY68 (USD) | 9 · 132.048 | 5 · 17.000 | 0 |
| Có KH LCNT / TBMT mới · trượt · không dự · chưa ra thầu (bệnh viện) | 21 · 10 · 121 · 71 | 41 · 5 · 219 · 30 | 5 · 1 · 34 · 4 |

### 10.5 Còn lại
- Tender Map màn "Thị trường" đọc kho (mục 7.1) — sau khi người dùng xem file kho v2.0.
- Sửa quy tắc gốc `Tender-Result/rules/kqtt_rules.csv` theo `wtqStrict_` nếu chạy lại kqtt_merge.py.
- Bot KHLCNT lưu đủ danh sách gói (hiện có từ Báo Đấu Thầu nên không gấp).

---

## 11. Phiên 02/12/2026 (tối, lần 3) — rà soát luồng theo góp ý trên prototype

Người dùng góp ý prototype "Theo dõi thầu" (bản 1, mục 7 "Đã chốt"):
- "Hỏi NPP" (và các nhãn kiểu Đọc biên bản, Cập nhật forecast, Rút kinh nghiệm, Chốt cấu hình, Báo giá NPP, Giữ khách, Listing) KHÔNG nên là nhóm hành động.
- KHÔNG chờ tải được HSMT mới gửi email — có tin là vẫn gửi.

Prototype v2 (gửi người dùng, chờ duyệt): 3 thứ tách riêng — **Trạng thái** (hệ thống: Đang cung cấp · Chưa ra thầu · Có kế hoạch · Đang mời thầu · Đã mở thầu NPP dự / không dự · Có kết quả trúng / trượt)
· **Bước tiếp cận** (Sales, chỉ trước TBMT: 1 Chưa tiếp cận · 2 Đã giới thiệu tới chuyên môn · 3 Đang xây cấu hình · 4 Đã gửi báo giá · Tạm dừng; + ngày hẹn) · **Ghi chú** (tự do).
Email: E1 Báo trước · E2 Mời thầu gửi NGAY khi có TBMT (ghi "HSMT chưa đọc được") + E2+ bổ sung trong luồng khi đọc được HSMT · E3 Mở thầu ngay khi có biên bản (+ bổ sung đối chiếu mã) · E4 Kết quả ngay (+ bổ sung khi có danh sách hàng hóa);
mỗi bước ≤ 1 thư bổ sung. Mục "Việc cần làm" ⇒ "Ghi chú từ số liệu" (bỏ nếu trống). Email sáng chia theo trạng thái mới của từng gói. Sau trượt / NPP không dự: bước tiếp cận bắt đầu lại từ 1 (giữ lịch sử).
Chưa làm phần email / Tender Map mới — chờ duyệt.

Đã làm (cùng PR): khoá `fuFcSave` + `oppSave` · giá kìm / móc (ICARE: 27G 3.210.000 · 25G 2.835.000 · MTH-S 2.080.000 đ/cái NPP; BV 3.900.000 · 3.600.000 · 2.850.000) · tắt email app wishlist.

