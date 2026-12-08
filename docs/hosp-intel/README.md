# MMH Hospital Intel — Bản đồ bệnh viện (08/12/2026)

App kiểu đọc báo + bản đồ: tin tức, nhân sự, mua sắm, nghiên cứu, xu hướng thủ thuật của bệnh viện khách hàng MMH
(Nhãn khoa · Nha khoa · Ngoại khoa), lấy từ **website bệnh viện**. Facebook công khai = giai đoạn 2.

```
hospitals.json (ưu tiên) + Theo dõi trên app (Training Hub HS_FOLLOW)
        │  mỗi đêm 02:13 / hsTick_ / nút Cào ngay
        ▼
GitHub Actions hosp-crawl.yml (máy ở Mỹ, Playwright, lịch sự: 1 trang / giây, robots.txt)
  tools/hosp/crawl.mjs   trang chủ (logo, giới thiệu, địa chỉ, khoa phòng) · danh mục tin · bài MỚI · trang tổ chức / đội ngũ (cào dần)
  tools/hosp/ai.mjs      Claude Haiku 5.5 đọc bài mới 1 lần: tóm tắt, luồng, chuyên khoa, thủ thuật, sản phẩm MMH, mức cơ hội, thay đổi nhân sự
  tools/hosp/profile.mjs Claude Haiku 5.5 dựng HỒ SƠ (chỉ khi chữ trang đổi): giới thiệu, ban lãnh đạo, cơ cấu theo khối, từng khoa (lãnh đạo, chức năng,
                         thủ thuật / kỹ thuật, thiết bị, nhóm thủ thuật), dịch vụ, công nghệ
  tools/hosp/bundle.mjs  gói gọn ⇒ gzip ⇒ Training Hub hsPut (Drive, riêng tư)
        │  research/hosp/db/*.json (kho riêng tư mmh-backend)
        ▼
Training Hub RH_Hosp.gs  hsData (chỉ phiên email công ty) · hsFollow · hsCrawl · hsList
        ▼
App apps/hosp-portal/  (đưa lên kho công khai territory-data-portal ⇒ GitHub Pages; KHÔNG chứa dữ liệu)
```

## Luồng thông tin (taxonomy.mjs)
Kỹ thuật & xu hướng điều trị · Công nghệ, máy & dịch vụ mới (bệnh viện / phòng khám tư quảng bá) · Thông tin đấu thầu & mua sắm (hạn nộp, hàng hoá, file đính kèm) · Nghiên cứu khoa học · Nhân sự & tổ chức · Đào tạo & hội nghị · Chính sách & văn bản · Hoạt động & sự kiện.
Nhóm thủ thuật: Nhãn khoa (đục thủy tinh thể, glôcôm, dịch kính – võng mạc, giác mạc, khúc xạ, tạo hình mi – lệ, mắt nhi – lác) · Nha khoa (nội nha, phục hình, implant, chỉnh nha, nha chu,
phẫu thuật miệng – hàm mặt, răng trẻ em, nha khoa số) · Ngoại khoa (khâu – tạo hình, nội soi, vi phẫu), mỗi nhóm gắn sản phẩm MMH liên quan.

## Hồ sơ bệnh viện (v1.1, 08/12/2026)
Bộ cào lưu NGUYÊN chữ các trang hồ sơ vào `D.pages` (`org` giới thiệu · lãnh đạo · cơ cấu; `unit` từng khoa / phòng / trung tâm, tìm từ menu + trang cơ cấu; `svc` dịch vụ · công nghệ · trang thiết bị);
mỗi lượt đọc thêm ≤ 24 khoa (lần đầu) / 14 (lần sau), trang cũ > 150 ngày đọc lại. `profile.mjs` ⇒ `D.profAi`. App: mục **Giới thiệu** (danh bạ hồ sơ ⇒ trang hồ sơ: giới thiệu & sơ đồ tổ chức dạng cây ·
khoa phòng (lọc khối, tìm kỹ thuật) · chuyên khoa & dịch vụ · key stakeholder · đấu thầu & mua sắm · tin) và mục **Đấu thầu & mua sắm** (mọi bệnh viện, xếp theo hạn nộp; nút Tender Map = gói thầu muasamcong).

## Chi phí (đo thật lượt 08/12/2026)
- **Claude API** (khoá `ANTHROPIC_API_KEY` của GitHub, tính theo token, KHÔNG dùng gói thuê bao Claude): Claude Haiku 5.5 ($0,10 / $0,50 mỗi triệu token đọc / viết).
  Lượt 08/12: 260 bài = 0,065 USD (≈ 0,00025 USD / bài) · 8 hồ sơ bệnh viện = 0,068 USD (≈ 0,0085 USD / hồ sơ, chỉ dựng lại khi chữ website đổi).
  Ước tính 142 cơ sở + 42 hội: tháng đầu ≈ 3–5 USD (đọc lần đầu), các tháng sau ≈ 1,5–3 USD. Dùng chung trần chi tiêu của tổ chức Anthropic với hệ thống thầu và Social Pulse.
- **GitHub Actions**: kho riêng tư ⇒ trừ phút miễn phí của tổ chức. Từ v1.1 dùng Chrome có sẵn (bỏ 12 phút cài trình duyệt / lượt); mỗi lượt ≤ 75 phút cào + vài phút Claude, 2 lượt / ngày.
- Phân tích sâu theo yêu cầu (skill `hosp-intel` trong phiên Claude Code) dùng gói thuê bao của người hỏi, không tốn API.

## Hội y khoa & hội nghị (v1.1, 08/12/2026)
`hospitals.json` có thêm `sp: "hoi"` (hội y khoa Việt Nam, `ck` = chuyên khoa) và `sp: "qt"` (hội / hội nghị / triển lãm quốc tế). Bộ cào bỏ phần khoa phòng với các trang này, đọc cả link ngắn trong menu
(chương trình, đăng ký, triển lãm…), hiểu ngày tiếng Anh. Claude trích thêm `ev` (tên, từ ngày – đến ngày, thành phố, nước, hình thức). App: mục **Hội & hội nghị** (Sắp diễn ra · Hội trong nước · Quốc tế),
hội nghị tại Việt Nam có ô vuông tím trên bản đồ, bấm ⇒ bay tới thành phố. Bản đồ thế giới cho hội nghị quốc tế: giai đoạn 2.
Cơ sở chưa có / sai địa chỉ website ⇒ bộ cào tự tìm (DuckDuckGo, bỏ báo / mạng xã hội / danh bạ, trang phải nhắc tên cơ sở), 1 lần / 14 ngày.

## Việc người dùng làm 1 lần
1. Cho Claude quyền ghi kho `territory-data-portal` (Claude GitHub App ▸ chọn thêm kho đó), rồi bảo Claude đưa app lên + bật GitHub Pages.
2. Gộp PR mmh-backend (Training Hub v3.70 tự deploy) ⇒ lịch cào đêm chạy trên `main`.

## Giới hạn
- Chỉ trang công khai; không vượt đăng nhập / captcha. Website chặn IP nước ngoài (một số .gov.vn) ⇒ cần máy ở Việt Nam.
- Danh sách cán bộ = tên + học hàm + chức vụ + ảnh công bố trên website bệnh viện (thông tin công khai nghề nghiệp), chỉ người đăng nhập email công ty xem.
- Ảnh hiển thị trực tiếp từ website bệnh viện (không lưu lại).
