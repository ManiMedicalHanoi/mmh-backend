# Giá bán lẻ nha khoa — sannhakhoa.vn · 49p.vn (09/12/2026)

- `tools/dental/snk.mjs` — cào sannhakhoa.vn (sitemap ⇒ mọi trang sản phẩm; biến thể từ khối script `arr.push({productVariantId…})`). `CATS=` = danh mục cào trước. Chạy lại cùng ngày bỏ qua trang đã có.
- `tools/dental/p49.mjs` — cào 49p.vn (Shopify, trình duyệt thật qua lớp chặn bot) ⇒ `/products.json` + collection.
- `tools/dental/classify.mjs` — phân nhóm SP MMH + gộp trùng (cùng hãng + dòng SP + quy cách ⇒ 1 dòng, giá cao nhất) ⇒ `out/rows.json`, `out/raw.json`.
- `tools/dental/sheet.py <out.xlsx> [nhóm,…]` — file Excel ⇒ Google Sheet "MMH · Bảng giá bán lẻ nha khoa — Sàn Nha Khoa · 49P (tự cào)" (`1iQI7f81DHUuw2-6RevnI2p_p5GkrZAIP8BaImLHI574`).
- Máy phiên Claude cần môi trường cho phép sannhakhoa.vn / 49p.vn (đã thêm vào môi trường "MMH Daily"); node cần `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt`.

## Địa chỉ dữ liệu cho app khác (10/12/2026)

- **Google Sheet**: `1iQI7f81DHUuw2-6RevnI2p_p5GkrZAIP8BaImLHI574` — tab `Bảng giá` · `Tổng hợp theo nhóm` · `Chi tiết theo nguồn` · `Tài liệu sản phẩm` (composite / bond / tẩy trắng) · `Tài liệu SP · Trâm & mũi khoan`.
- **Web app (backend `training` = Training Hub, `backends.json ▸ training.url`)**: `…/exec?action=dpMeta|dpPrices|dpDocs` (`training/RH_DentalPrice.gs`), JSONP `callback=` dùng được.
  Cần phiên email công ty `tk` (localStorage `mmh_tk`, app tự gắn) hoặc `key` = 8 ký tự cuối Script ID (workflow / phiên Claude).
  - `dpPrices {g1, g2, brand, q, off, n}` ⇒ `{cols, rows, total}` · `dpDocs {set: mat|endo, g1, brand, q}` ⇒ ô link là `{t, u}` · `dpMeta` ⇒ danh sách tab, giờ sửa.
- **Luồng 2 (tài liệu)**: `docs.mjs [set=endo]` (sitemap web hãng, GitHub Actions) · `docs_match.py [endo]` (ghép web hãng + Drive MMH `docs/drive_hits.json` + tra tay `docs[_endo]/manual.json`) ·
  `docs_sheet.py <xlsx> [endo]` · `lines.py <set> <nhóm,…>` (dòng SP) · `linkcheck.mjs` (link .pdf phải là PDF thật; 3M chặn máy kiểm ⇒ bỏ qua) · `mani_docs.py` (tài liệu MANI theo dòng SP).
