# MMH Market Radar (10/12/2026)

App đọc thông tin thị trường Nhãn khoa · Nha khoa: tin website bệnh viện (tools/hosp), bài Facebook (FB Pulse) và thị phần trong kết quả thầu theo hãng (research/fb/competitors.md).

- Mã gốc: `src.html` (+ `geo.json` = ranh giới 34 tỉnh rút gọn). Dựng: thay `__GEO__` trong src.html bằng nội dung geo.json ⇒ `index.html`.
- Đưa lên: chép `index.html` + `img/` sang kho CÔNG KHAI `territory-data-portal ▸ radar/` (GitHub Pages). KHÔNG chép dữ liệu.
- Dữ liệu: chỉ tải sau khi đăng nhập email công ty (phiên `mmh_tk`) qua Training Hub `hsData` `kind=mr`.
  Gói do `tools/radar/build.mjs` dựng trong workflow **Bệnh viện — cào website + phân tích** (mode `bundle` = chỉ gói lại + gửi), gửi `hsPut kind=mr`.
- Không dùng API trả phí: bài Facebook gắn chủ đề bằng từ khoá (`tools/hosp/taxonomy.mjs ▸ classify`).
- Lưu trên máy: IndexedDB `mmh_radar` (bản gói gần nhất, mở lần sau hiện ngay).
