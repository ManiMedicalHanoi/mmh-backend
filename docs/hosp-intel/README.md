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
  tools/hosp/bundle.mjs  gói gọn ⇒ gzip ⇒ Training Hub hsPut (Drive, riêng tư)
        │  research/hosp/db/*.json (kho riêng tư mmh-backend)
        ▼
Training Hub RH_Hosp.gs  hsData (chỉ phiên email công ty) · hsFollow · hsCrawl · hsList
        ▼
App apps/hosp-portal/  (đưa lên kho công khai territory-data-portal ⇒ GitHub Pages; KHÔNG chứa dữ liệu)
```

## Luồng thông tin (taxonomy.mjs)
Kỹ thuật & xu hướng điều trị · Mua sắm & đấu thầu · Nghiên cứu khoa học · Nhân sự & tổ chức · Đào tạo & hội nghị · Chính sách & văn bản · Hoạt động & sự kiện.
Nhóm thủ thuật: Nhãn khoa (đục thủy tinh thể, glôcôm, dịch kính – võng mạc, giác mạc, khúc xạ, tạo hình mi – lệ, mắt nhi – lác) · Nha khoa (nội nha, phục hình, implant, chỉnh nha, nha chu,
phẫu thuật miệng – hàm mặt, răng trẻ em, nha khoa số) · Ngoại khoa (khâu – tạo hình, nội soi, vi phẫu), mỗi nhóm gắn sản phẩm MMH liên quan.

## Chi phí
GitHub Actions: miễn phí (kho riêng tư dùng phút miễn phí của tổ chức). Claude Haiku 5.5: ≈ 0,0003 USD / bài mới ⇒ vài USD / tháng cho ~1.000 bệnh viện theo dõi.

## Việc người dùng làm 1 lần
1. Cho Claude quyền ghi kho `territory-data-portal` (Claude GitHub App ▸ chọn thêm kho đó), rồi bảo Claude đưa app lên + bật GitHub Pages.
2. Gộp PR mmh-backend (Training Hub v3.70 tự deploy) ⇒ lịch cào đêm chạy trên `main`.

## Giới hạn
- Chỉ trang công khai; không vượt đăng nhập / captcha. Website chặn IP nước ngoài (một số .gov.vn) ⇒ cần máy ở Việt Nam.
- Danh sách cán bộ = tên + học hàm + chức vụ + ảnh công bố trên website bệnh viện (thông tin công khai nghề nghiệp), chỉ người đăng nhập email công ty xem.
- Ảnh hiển thị trực tiếp từ website bệnh viện (không lưu lại).
