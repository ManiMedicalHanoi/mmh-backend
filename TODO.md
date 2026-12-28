# Việc đã hứa với người dùng (làm theo thứ tự)

1. ✅ **Kéo code gốc 7 backend về kho** (06/10/2026). Quyết định của người dùng đã thực hiện:
   - ✅ Training Hub: app (Report Hub + Training-Hub) chuyển sang **bản 34** (code repo = bản 34).
   - ✅ Management: deploy bản 30 (bỏ `index.html` không dùng).
   - ✖ Marketing: `ReportHub_Trip_Mail.gs` (sửa trên trình soạn, chưa deploy — đổi người nhận 'Quynh Anh' → 'Minh Trang'):
     người dùng **không** đưa lên (06/10/2026). `.pull.json` còn `pending` ⇒ deploy tự động Marketing sẽ dừng; khi cần sửa
     Marketing, hỏi lại người dùng hoặc chạy **Kéo code về** trước.
   - Business Trip: URL đang chạy quyền MYSELF — app chỉ dùng làm nguồn dự phòng cho lịch.
   - Training Hub trả 404 'unable to open the file' cho `?action=ping` lúc có lúc không ⇒ gọi thử so trước/sau.
2. ✅ **Chạy thử trọn vòng tự deploy** (Management 29 → 30, gọi thử 200) bằng 1 thay đổi vô hại (vd. `BACKEND_VERSION` trả trong `boot` của Training Hub).
3. **Mô tả cấu trúc Sheet** `docs/cau-truc-sheet.md`: rút từ code (tab, cột đọc/ghi) + file Excel người dùng gửi
   (ý nghĩa cột, cột công thức / Data validation, tab sửa tay). Chỉ tiêu đề + dữ liệu giả — kho này riêng tư.
4. **Tự phát hiện thay đổi cột** (người dùng đã đồng ý 06/10/2026): thêm action đọc dòng tiêu đề các tab mà backend dùng
   ⇒ workflow định kỳ so với `docs/cau-truc-sheet.md`; có cột bị thêm / xoá / đổi tên ⇒ báo (issue GitHub + email)
   trước khi app lỗi.
5. ✅ Cập nhật `CLAUDE.md` của repo MMH-Report + skill `gh-webapp-upgrader` (`references/backend-deploy.md`) — người dùng
   cần tải lại file `skills/dist/gh-webapp-upgrader.skill` lên phần Skills của Claude.
6. Đưa backend các app khác vào kho này khi người dùng mở phiên với app đó (README ▸ "Thêm backend của một app khác").
   Đã thấy: `AKfycbwwGhYa…` (Field Report Surgical — Report Hub chỉ mở link, có thể thuộc repo Surgical-Sale-Report).
7. **Đăng nhập email + mã 6 số cho Report Hub (B1)** — người dùng duyệt 06/10/2026. Admin: Giang (mmh.product).
   - ✅ Giai đoạn 1: Training Hub v3.12 `RH_Auth.gs` (`rhAuthStart` / `rhAuthVerify` / `rhAuthMe`), sheet `RH_Users` +
     `RH_Secret` (ẩn) trong Training Master; app v16.0 gửi `tk` trong mọi lệnh gọi; vẫn cho chọn tên cách cũ.
     Cầu nối `rh*` của Training Hub đã ưu tiên danh tính trong phiên.
   - ⏳ Giai đoạn 2 (sau ~1 tuần, khi cột LastLogin của RH_Users đủ người): 3 backend Report Hub + MKT feeds tự kiểm `tk`
     (đọc `RH_Secret` + `RH_Users` của Training Master bằng `openById`, đệm CacheService) ⇒ chặn lệnh không có phiên hợp lệ,
     `pic`/`actor` lấy từ phiên; app bỏ màn chọn tên; đổi `TRAINING_RH_KEY` (đang lộ trong index.html công khai).
8. ✅ Business Trip `Mã.gs`: đã sửa 17 chỗ gõ sai tên miền `manimedicalthanoi.com` (phần lớn ở chữ hướng dẫn / test).
11. ✅ Backend KPI FY68 (`kpi`): thêm RH_KpiView.gs (chỉ đọc, doGet rhKpi) cho tab KPI của Report Hub — không sửa KpiSyncCenter / TurnoverLink.
10. ✅ Trang phân quyền Report Hub (Training Hub v3.13: `rhAdminList` / `rhAdminSave` / `rhAdminKick`; RH_Users thêm Dept/Title/Perms).
   Quyền hiện được app áp dụng (ẩn / chặn nút); giai đoạn 2 backend phòng ban đọc thêm Perms để chặn ở máy chủ.
9. ✅ Training Hub v3.14 có `rhAssign*` (sheet RH_Assign) + `rhAssignReply` + `rhDirectory` — trước đó "Việc mới được giao" lỗi im lặng.
   ⏳ Tuỳ chọn: đọc email trả lời thật (cần hộp thư theo dõi + quyền Gmail đọc ⇒ chủ script cấp quyền lại) — hỏi người dùng.
12. ⏳ **Product-Data** (`product-data`, app `ManiMedicalHanoi/Product-Data`, 08/10/2026): đưa backend vào kho (Đợt 1). Script gắn với
    Sheet `1IQmW…` ⇒ có thể phải xin Script ID của người dùng. Sau khi kéo code: đăng nhập `tk` (Training Hub `rhAuthMe`), phân quyền
    (xem: mọi người · sửa/upload: Admin hoặc `perms.pd.e` — Training Hub v3.19 `RH_PERM_KEYS.pd` · xoá: Admin), ID cố định cho sản phẩm + sheet `Files`, ghi bằng POST có `rid`.
    App v2.0 (08/10/2026) đã có đăng nhập + hàng đợi ghi; workflow Kéo code về KHÔNG tự tìm được Script ID (script gắn Sheet) ⇒ chờ người dùng gửi.
13. ✅ **Duyệt công tác từ web (10/10/2026, `MMH_TripFlow.gs` v1.1)**: management · backoffice · marketing · crm-dental · crm-surgical · crm-eyeless
    (email đề xuất đúng mẫu Business Trip gửi Giám đốc, nhật ký riêng tab "Business Trip Log", `tfPending` / `tfDecide` / `tfLog` / `tfTrips`).
    Người dùng đồng ý đưa bản sửa dở Marketing lên (10/10/2026) + Marketing dùng `mmhMail_`. Sales Team (Dental / Surgical) không còn đồng bộ
    chuyến công tác vào file MKT (`rhxInScope`); lịch CRM đọc `tfTrips` từ backend CRM.
14. ⏳ **Thầu nhãn khoa NPP iCare / Hùng Vĩ (03/11/2026)**: đã lưu `tender-icare` (Sheet + Script ID) vào backends.json ⇒ workflow Kéo code về tự kéo code gốc.
    ✅ Hùng Vĩ = `tender-hungvi` (03/11/2026). URL web app lấy từ Tender-Result/index.html (NPP_URL). Chưa có yêu cầu tính năng (vd. đưa kết quả thầu vào CRM / Report Hub) — hỏi người dùng.
15. ⏳ **Tender Map — KQTT toàn quốc + theo dõi gói thầu (04/11/2026)**: `tender-kqtt` (script file tender tổng) đã vào backends.json ⇒ Kéo code về tự kéo code gốc.
    Web đọc KQTT qua `tender-hungvi ?action=kqttMap`; theo dõi thầu ghi sheet ẩn FOLLOW UP TENDER của crm-surgical (`fu*`).
    Còn chờ người dùng: danh sách cơ sở y tế đầy đủ có số giường / hạng (Sở Y tế / BHXH) để thay bản dựng từ OpenStreetMap + KQTT.

## Đọc HSMT bằng Claude (người dùng duyệt 01/12/2026) — ✅ ĐÃ CHẠY (secret có, `MMH_WatchText.gs` v1.5 + `tools/msc/ai_verify.py`)
- Người dùng chọn **claude-haiku-5-5** (ước tính ~2 USD / tháng + 1–2 USD tồn đọng). Khi người dùng báo đã thêm secret `ANTHROPIC_API_KEY` vào kho mmh-backend:
  trong `tools/msc/doc_text.py` sau khi lấy chữ (HSMT / Chương V / danh mục hàng hóa) ⇒ lọc dòng có SL / đơn vị (≤ ~10.000 token) ⇒ SDK Python `anthropic`, structured output:
  [{phần / lô, tên hàng, nhóm SP MMH (WTQ_GROUPS) | không liên quan, SL, đơn vị, lý do ngắn}] ⇒ `botText op=xput` thêm trường `ai` ⇒ wteScan_ gộp hit `high` (nguồn AI) ⇒ tin thầu / email tuần / Thông tin thầu MANI.
  Không có khoá ⇒ bỏ qua bước AI (như hiện tại). Đọc skill claude-api trước khi viết code.

## Thị trường thầu Ngoại khoa & Nhãn khoa (02/12/2026) — sổ bàn giao `docs/thi-truong-thau.md`
- ✅ Kho v1.1 (PR #550, #551): file "Thị trường thầu · Ngoại khoa & Nhãn khoa", dựng 03:17 mỗi đêm (`market-build.yml`, Training Hub `mkkTick_` dự phòng).
- ✅ Kho v2.0 (02/12/2026 tối): số lượng chỉ từ kết quả muasamcong, lọc chặt dao / chỉ khâu nhãn khoa (`wtqStrict_`, cả tin / email), mức độ ưu tiên, USD, báo trước kế hoạch LCNT, Đối chiếu NPP (sổ bàn giao mục 10).
- ⏳ Quy tắc gốc `Tender-Result/rules/kqtt_rules.csv` chưa sửa (lọc chặt đang ở JS: `wtqStrict_`) — nếu chạy lại kqtt_merge.py thì chép cùng luật.
- ⏳ Bot KHLCNT (`tools/msc/bot.mjs` ▸ `pkgRow`) chỉ giữ gói ĐẦU của bảng "Danh sách gói thầu" — danh sách gói + giá đã có từ Báo Đấu Thầu (op=plan); danh mục theo lô chỉ có trong QĐ phê duyệt KHLCNT (file cần Agent).
- ✅ 02/12/2026 (tối, phiên 2): khoá Sales ở `fuFcSave` (FcAccount v1.1) + `oppSave` (MMH_Opp v1.1, chỉ backend có TenderAuto) · giá kìm vi phẫu / móc mở vùng bè (file ICARE) ở MMH_Prices + MMH_HospPrices + FcCore (FORCEP) + build.mjs · tắt email app wishlist cũ (`WL_MAIL_ON`).
- ⚠️ 02/12/2026: Training Hub **KHÔNG có `WT_GH_TOKEN`** (ping `dailyAuto`: hasWtToken=false) ⇒ mọi lệnh gọi workflow kho mmh-backend dùng nhầm DAILY_GH_TOKEN (chỉ kho MMH-Daily) ⇒ 403: email sáng (rhnmTick), "Gửi email ngay" Tender Map (rhNotifyNow), đánh thức bot tải hồ sơ (wtkTick), dựng kho dự phòng (mkkTick), thông báo đẩy Daily / Xuất hàng. Chờ người dùng tạo token fine-grained (kho mmh-backend · Actions Read & write) và dán ở app Theo dõi gói thầu ▸ Cài đặt bot (`wtKickSetup`).
- ⏳ Chờ người dùng duyệt prototype v2 (sổ bàn giao mục 11): "có tin là gửi" (E2 không chờ HSMT, thư bổ sung trong luồng), trạng thái (hệ thống) + bước tiếp cận 1–4 (Sales) + ghi chú thay các nhãn việc (Hỏi NPP, Đọc biên bản…), người nhận, email tuần.
- Sau khi chốt: Tender Map màn "Thị trường" (biểu đồ 6 nhóm khách hàng theo nhóm SP, doanh số FY68, danh sách ưu tiên + nút Cập nhật) ·
  khoá giai đoạn tự động ở `fuFcSave` + `oppSave` · Follow up by Account khoá theo mã CĐT · kho Nha khoa. Danh sách đầy đủ: mục 8 của sổ bàn giao.

## Tender Map v47 / HSMT (04/12/2026)
- ⚠️ Hàng chờ file "cần máy Agent" (HSMT Chương V, QĐ, báo cáo đánh giá): **18.046 file chờ, 183 đã tải**; tiện ích "MMH Tải hồ sơ thầu" (máy Giang 1–3) lần cuối 17:27 04/12, 266 lỗi "Agent không trả lời".
  Tuần 28/11–04/12: 427 gói mời thầu, chỉ 4 HSMT đọc được ⇒ email phân tích HSMT / email tuần gần như trống. Cần người dùng để máy có VNeGP Agent + tiện ích chạy (hàng chờ đã xếp HSMT gói còn hạn lên đầu).
  Gói ví dụ người dùng hỏi: BV Mắt – Da liễu Cà Mau IB2600621095 (đóng thầu 09/12/2026) — mới có TBMT, HSMT chờ Agent.
- ⏳ Email riêng ngay khi HSMT 1 gói đọc xong (hiện nằm trong email sáng mục "Hồ sơ mời thầu mới" + tin thầu theo địa bàn) — hỏi người dùng có cần thư riêng từng gói không.

## CRM — bot tổng hợp đi địa bàn + việc chưa cập nhật (11/12/2026)
- ⏳ `tools/visit/config.json` "live": false ⇒ 16:00 thứ Bảy chỉ gửi bản xem trước cho Giang. Người dùng duyệt ⇒ đổi true (gửi To Giang / Viet, CC Tuyen, Nguyen Ha).
- ⏳ Trừ KBI việc CRM quá hạn bắt đầu 15/12/2026 (`KDK.CRM_FROM`) — người dùng muốn đổi ngày / tắt ⇒ Script Property `KDK_CRM_FROM` hoặc sửa hằng số.
- ⏳ Chia sẻ thư mục Drive "MMH CRM · Tổng hợp đi địa bàn" cho Viet (mmh.hanoi) — chờ người dùng đồng ý (app CRM đã hiện nội dung, không bắt buộc).
- ⏳ "Form Mở mới" (danh sách cải tiến CRM 11/12/2026) — chưa rõ yêu cầu, hỏi người dùng.
16. **Kho mmh-backend đang CÔNG KHAI ⇒ "khoá" 8 ký tự cuối Script ID bị lộ** (phát hiện 11/12/2026, khi làm Sổ việc Claude). `backends.json` ghi đủ Script ID
   ⇒ ai cũng gọi được các lệnh chỉ cần `key` (ordDiag op=renumber / dedupe, ehSample, wlPut, hsPut, nsMailSend as=…, thdSample, tkfHeal…). Giữ kho công khai
   (Actions miễn phí — kho riêng tư ~40.000 phút / tháng sẽ vượt 2.000 phút của gói Free). Cách sửa: đổi các lệnh ghi sang khoá bí mật thật
   (Script Property + GitHub secret, như `WT_BOT_KEY`), giữ khoá Script ID chỉ cho lệnh đọc / chẩn đoán. Làm từng backend, hỏi người dùng trước.
17. ⏳ **Sổ việc Claude** (11/12/2026, `docs/worklog.md`): kiểm lượt workflow đầu tự tạo khoá (wlKey) ⇒ workflow nhánh claude/worklog xanh, app hiện việc,
   file "Sổ việc Claude — bàn giao" có trên Drive; thử "tiếp tục" ở 1 phiên mới.

## Tender Result 3.0 (11/12/2026, người dùng duyệt bản xem thử — làm lần lượt)
- [x] Gói v3 + app 4 màn hình (build3.mjs, kqtt-push 2 giờ / lần, Cập nhật bởi Sales lấy trực tiếp).
- [x] (11/12/2026: MMH_WatchDur.gs + build3; 25 gói / tối) **Luồng tải dần gói chưa rõ thời gian hợp đồng** (1.753 / 3.730 dòng hàng MANI): xếp số TBMT vào hàng tải của bot ở mức ưu tiên THẤP NHẤT (dùng `wtReq_`, gói đã tải ⇒ bỏ qua — không đụng thứ tự ưu tiên các luồng tự động hiện có),
      đọc "Thời gian thực hiện" ⇒ kho thị trường ⇒ gói v3 thay số tạm tính 12 tháng; số thật quyết định mức ưu tiên địa bàn (còn hiệu lực hay không).
- [ ] Hùng Vĩ · I-Care tính theo từng mã (MMH_Prices.gs) + gói v3 tự dựng từ kho thị trường (tools/market/build.mjs) sau mỗi lượt, thay data.json dựng tay.
- [x] Tiến độ thầu trên điện thoại (11/12/2026): thanh bốn bước, thẻ gói trực quan, ô tìm, bỏ ghi chú giải thích ở mọi màn hình.
- [ ] Tiến độ thầu: lọc theo danh mục đã đọc trong hồ sơ (wteHitsBy_) thay vì mọi gói của 3 chuyên khoa; nối **lịch sử chăm sóc CRM** theo bảng TÊN CHUNG · ĐỐI CHIẾU (visitFeed / fuVisits).
- [x] Kho nghiên cứu đối thủ — máy chủ (11/12/2026): `RH_MarketComp.gs` + `docs/market-competition.md` (hàng chờ, Routine, Drive, kiểm nguồn URL).
- [ ] Kho nghiên cứu đối thủ — còn lại: ① (xong 11/12/2026: app Tender Result ▸ Đối thủ đọc `mcList` / `mcGet`, nút Cập nhật nghiên cứu + tiến độ) ② NGƯỜI DÙNG tạo Routine "MMH Market Competition" (Opus 5.5) rồi gửi Fire URL + token ⇒ `mcSetup`;
      ③ (đã gửi người dùng file mmh-competitor-compare.skill 11/12/2026, có `references/research-store.md` — chờ người dùng tải lên Customize ▸ Skills); ④ chạy thử 1 hãng thật (CPT · chỉ khâu) và soát kết quả.
- [ ] Rà giao diện Tender Map cho đồng bộ với Tender Result (sau khi xong các mục trên).
- [ ] (12/12/2026) **Thời hạn hợp đồng mọi gói**: bot đang đọc dần ≈ 3.200 gói (chỉ đọc trang, `botMarket op=durq` mỗi lượt kqtt-push, tab "Hiệu lực hợp đồng" của file Thị trường thầu · MMH). Theo dõi: số gói đã đọc tăng dần ở nhật ký kqtt-push ("Tab Hiệu lực hợp đồng: n"); gói bot không tìm thấy trên muasamcong (cũ 2023) sẽ vẫn tạm tính 12 tháng — xem tỉ lệ sau vài ngày rồi báo người dùng.
- [x] (ĐÃ PHÁT HÀNH 12/12/2026, Tender-Result PR #110, app.js v16 · spec.js v3 · core.js v13 · sw v17 — người dùng bảo "Up lên app"; còn lại: người dùng đăng nhập kiểm tab Hợp đồng + Chủ đầu tư trên dữ liệu thật) App Tender Result: hồ sơ Nhà thầu có phần "Qua đại lý ủy quyền" (cột 13 gói v3) + nút Tính theo Cả hợp đồng · Trung bình 1 năm (Nhà thầu, Chủ đầu tư) — chờ người dùng duyệt phát hành cùng các thay đổi trước. Tab Chủ đầu tư lấy thời hạn theo số TBMT từ gói kết quả thầu (`KQ_UI.durOf`); bộ dựng chính thức gói thông số nên mang sẵn số tháng.
- [ ] Hàng qua đại lý ủy quyền mới áp dụng cho Hùng Vĩ · I-Care (dao, chỉ khâu, ghim da MANI theo file thầu NPP + thủy tinh thể HumanOptics theo địa bàn). NPP nha khoa (Meci, S.P.I, Nam Dũng, Việt Thái) chưa có file thầu ⇒ chưa nhận diện được.
- [ ] Người dùng chọn sau: góc nhìn "Đến hạn thầu lại" (hợp đồng hiệu lực) — hiện mặc định là "Theo thời gian".

## Market Competition v2 (12/12/2026) — còn dở
- 7 kết quả đầu (Surgistar, Feather, Rumex, Oasis Medical, CPT, SMI, Ethicon) là bản nhanh 2–8 phút, chưa có `audit` ⇒ chờ người dùng bấm "Cập nhật lại nghiên cứu"; xem lượt đầu có qua cổng DEPTH, đủ nguồn, đúng thông số không.
- Chưa chạy thật lượt nghiên cứu NHÀ THẦU nào (mới thử giao diện bằng dữ liệu giả lập; `botComp op=vendor` đã gọi thật: Legatek 139 phần).
- Phiên Routine có gắn được kho riêng tư mmh-library không (add_repo) — chưa kiểm; dự phòng là wiki công khai.
- Nối lịch sử chăm sóc CRM vào chi tiết gói; rà giao diện điện thoại 3 màn còn lại của Tender Result; rà Tender Map.

## Kho thông số kỹ thuật đối thủ + 2 màn hình mới của Tender Result (12/12/2026)

- ✅ Nghiên cứu 54 hãng × nhóm (dao + chỉ khâu nhãn khoa trúng thầu 2024–2026) + chứng nhận công khai của MANI; kho Sheet + lệnh `ts*` (Training Hub v3.81); luồng hãng mới ⇒ mở phiên nghiên cứu (`tools/spec/watch.mjs`).
- ✅ Gửi người dùng **bản xem thử** (file HTML) 2 màn hình "Tiêu chí kỹ thuật" + "Chủ đầu tư"; người dùng góp ý (bỏ chữ diễn giải, bố cục chọn tiêu chí khó nhìn, điện thoại khó xem, thiếu lọc thời gian, MANI đáp ứng CE, dao vát kép trừ MCU) ⇒ ✅ gửi **bản xem thử lần 2** (bố cục như tab Nhà thầu, lọc từ ngày đến ngày). ⏳ **Chờ người dùng duyệt bản lần 2.**
- ✅ (nhánh, chưa gộp) **7 tab Tender Result cùng một khung + Từ ngày – Đến ngày ở mọi tab + câu chữ đồng nhất + 2 tab mới trong app** — kho Tender-Result nhánh `claude/beautiful-pasteur-pgdt8z` (`kqtt/app.js` v14, `spec.js`, `core.js` v12, `sw.js` v14); đã gửi người dùng ảnh chụp 7 tab. ⏳ Chờ duyệt ⇒ gộp `main`. Chưa kiểm được số của tab Hợp đồng dưới bộ lọc thời gian (dữ liệu thử trên máy không có bảng giá) — kiểm lại trên app thật sau khi gộp.
- (cũ) **Ô Từ ngày – Đến ngày cho 5 tab đang có của Tender Result** (Thị trường sản phẩm · Hợp đồng · Tiến độ thầu · Đối thủ · Nhà thầu — hiện chỉ có chọn kỳ theo tháng / FY ở tab Thị trường): làm cùng lúc đưa 2 tab mới vào app.
- ⏳ Tab Nhà thầu: đã chạy trên app (kqtt v12–13) nhưng CHƯA có lượt "Nghiên cứu nhà thầu" nào (mcStatus 12/12: 7 lượt đều là hãng, bản nhanh) — cần người dùng đăng nhập bấm thử 1 nhà thầu để kiểm luồng v2 (DEPTH + file Excel).
- ⏳ Sau khi duyệt: viết bộ dựng chính thức `tools/spec/build.*` từ `tools/spec/proto/` (đọc `tsGet` + tab Mặt hàng kho thị trường + `botComp op=lots` ⇒ đáp ứng từng tiêu chí, lịch sử trượt, hồ sơ chủ đầu tư ⇒ `tsPutTable` + `hsPut kind=ts`), chạy sau market-build;
  thêm 2 màn hình vào `Tender-Result ▸ kqtt/` (đọc `hsData kind=ts`, nút "Cập nhật thông số hãng" ⇒ `tsReq`), tăng `?v=` + `sw.js`.
- ⏳ Chỗ còn thiếu của nghiên cứu: hãng nhỏ chưa có trang chính thức (Huaian Angel, Huaiyin, Medico, Lotus, Futura, Mebiphar, Healthium), số chứng chỉ CE của MANI (dao + chỉ) chưa có bản công khai — người dùng xác nhận mọi sản phẩm MANI đáp ứng CE (12/12/2026), nên xin MANI bản chứng chỉ để đính kèm khi cần;
  chưa thấy FDA 510(k) cho chỉ polypropylene MANI (1417, 1470); đọc HSMT / báo cáo đánh giá các gói trượt kỹ thuật ghi lý do chung ("xem báo cáo", "Mục 1.2.x Chương V") bằng `botComp op=files|text`.
- **12/12/2026 (lượt 3) Tender Result trên nhánh `claude/beautiful-pasteur-pgdt8z` của kho Tender-Result (commit 05793f2, CHƯA gộp)**: thứ tự tab mới, 4 tab phân tích xem theo năm, Nhà thầu 3 cột, Thông số kỹ thuật = bảng so sánh. Đã gửi ảnh, chờ người dùng duyệt rồi mới gộp `main`. Sau khi gộp: kiểm tab Hợp đồng trên app thật + gói `hsData kind=ts` tải được; bộ dựng chính thức `tools/spec/build.*` vẫn chưa viết (app đang dùng gói dữ liệu của bản xem thử).

## Luồng bot thầu — việc còn lại sau đợt tăng tốc 20/12/2026 (xem CLAUDE.md mục 20/12/2026)
- **Theo dõi 1–2 ngày làm việc** (20/12 là Chủ nhật, hàng chờ trống): số gói mỗi lượt khi hàng chờ đầy, số lần bot báo "máy chủ bận", `wPing ▸ tickLast / autoMs`.
- Bước **tự đặt tải** (`wtbAuto_`) còn giữ khoá ghi 23–130 giây mỗi 30 phút vì đọc cả sheet TRONG khoá (đọc ngoài khoá phải kiểm lại trạng thái từng dòng trước khi ghi — chưa làm).
  Các trigger 30 phút (wtTick · wtTickB · wtbkTick · wtmTick) nổ cùng phút ⇒ 1 lệnh đọc 23 giây thành ~100 giây; lệch giờ các trigger là hướng tiếp theo.
- **Hồ sơ mời thầu thiếu ở 401 / 909 gói**, chỉ 75 gói ghi nhận chờ máy có VNeGP Agent — 326 gói còn lại chưa rõ lý do (không có file đính kèm hay bot bỏ sót): chưa rà.
- 38 dòng "Đang tải" quá 30 phút đều là gói dành cho máy có Agent (`info.ag`), bot GitHub không nhận ⇒ nằm đó tới khi tiện ích trên máy Agent chạy lại.
- Chưa chuyển dòng cũ của GÓI TÌM THẤY sang bảng lưu trữ (nhiều chỗ ghi theo số dòng ngoài khoá). Tiện ích Chrome "MMH Tải hồ sơ thầu" chưa đổi sang xin việc theo lô.

## Hiển thị Tender Result + email thầu — việc còn lại sau đợt sửa 21/12/2026
- Thông tin thầu MANI ② (NPP dự thầu) và khối "gói theo giai đoạn" đầu email (`wtsStages_`) chưa đọc file mở thầu (`WTM.KIND.mo`) ⇒ "mở thầu · chờ KQ" còn thiếu gói; TenderAuto cũng chưa dùng.
- Email mở thầu Quảng Yên (11/12) tự mâu thuẫn: đầu thư "chưa xác định được liên danh", bảng ghi "Không tham dự"; "Nội dung gồm" hứa mục không có, đánh số mục nhảy 1 → 3 (`build_mo`).
- Khối doanh số nha khoa trong email tuần có dòng mã thô "MK-CHI" (`revsum.py` / `MMH_WatchSum.gs`).
- Tuần 12–18/12 mới đọc được HSMT của 61 / 383 gói mời thầu (phần lớn chờ máy có VNeGP Agent) ⇒ email tuần đúng nhưng chưa phủ hết.
- Email sáng: chưa đọc được nội dung thật (thư về hộp @mani.inc); lượt 15/12 không gửi vì quá 20 phút (đã nâng 35 phút).
- `pkg_eval.py ▸ qty_of` vẫn lấy số đầu tiên sau ô đơn vị; máy chủ đã chặn ở `MMH_WatchQty.gs`, nên sửa tận gốc khi tiện.

## 23/12/2026 — báo cáo ngày + mỗi ngày làm việc có task (chờ người dùng)
- Luật "mỗi ngày làm việc có task" đang bật cho Dental + Surgical VN từ tuần 21/12/2026. Hỏi: áp dụng cho Eyeless (Trang) và 2 nhóm Thái không? (`DG.TEAMS` + app `v408-js`).
- Ngày nghỉ phép hiện phải thêm 1 Công việc khác "Nghỉ phép"; nếu cần nút "Nghỉ phép" riêng thì làm thêm.
- Bot ngày dùng model của bot tuần (Opus 5.5, effort low, 1 lần gọi / nhóm / ngày). Đổi sang Haiku: `tools/visit/config.json ▸ daily.model`.

## Bệnh viện trọng tâm (26/12/2026, Giám đốc hỏi: "danh mục rõ ràng các viện và action, Sales tập trung vào account nào")
- ⏳ Bản chạy thử đã gửi người dùng (file HTML có dữ liệu thật, KHÔNG đưa vào kho). Khung + cách chọn: `tools/focus/` (doc_kho.py, crm3.py đọc file kho thị trường + 2 file CRM ⇒ chon.mjs chọn 20 bệnh viện / Sales ⇒ dulieu.mjs ⇒ mau.html).
  Cách chọn: bệnh viện × nhóm SP đến kỳ (có gói mới, NPP đang dự, hợp đồng còn ≤ 6 tháng hoặc đã hết ≤ 12 tháng), xếp theo giá trị / năm = phần hãng khác giữ + doanh số MANI sắp hết hạn.
- Chờ người dùng duyệt rồi mới làm thật: danh sách chốt theo quý (trưởng nhóm), 1 form cập nhật (bước · vừa làm · việc tiếp theo · hạn), Họp nhóm CRM chạy theo danh sách, email sáng thứ Hai từng Sales, màn toàn cảnh cho Giám đốc.

## CRM: tăng tốc máy chủ + chặn lệnh thiếu đăng nhập (28/12/2026)
- ✅ Đếm lệnh thiếu đăng nhập + đo giây từng lệnh (5 máy chủ CRM, `MMH_Access.gs`); tăng tốc (`MMH_Fast.gs`, `TH_Fast.gs`); app CRM v41.7 giữ hàng chờ khi hết phiên.
- ⏳ `tender-info` chưa lên được bản có `botSvc` (vé cho bot): script đủ 200 phiên bản, chủ script phải xoá bớt rồi chạy lại Deploy (input `tender-info`). Tới lúc đó bot vẫn chạy, chỉ bị đếm là thiếu đăng nhập.
- ⏳ Sau khoảng 1 tuần: đọc `acStat` 5 máy chủ, báo người dùng còn mấy máy thiếu phiên, HỎI LẠI rồi mới chặn (trả `code:'AUTH', crm:1`). Khi chặn phải KIỂM CHỮ KÝ phiên và vé, không chỉ xem hạn; khoá `key` 8 ký tự nằm trong kho công khai nên không đủ để đọc danh sách khách.
- ⏳ So giây lưu (`saveWeekly`, `saveOrders`, `uploadPhoto`) và xuất (`weeklyReport`) trong `acStat` sau vài ngày dùng thật.
