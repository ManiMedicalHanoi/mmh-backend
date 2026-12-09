# Giá bán lẻ nha khoa — sannhakhoa.vn · 49p.vn (09/12/2026)

- `tools/dental/snk.mjs` — cào sannhakhoa.vn (sitemap ⇒ mọi trang sản phẩm; biến thể từ khối script `arr.push({productVariantId…})`). `CATS=` = danh mục cào trước. Chạy lại cùng ngày bỏ qua trang đã có.
- `tools/dental/p49.mjs` — cào 49p.vn (Shopify, trình duyệt thật qua lớp chặn bot) ⇒ `/products.json` + collection.
- `tools/dental/classify.mjs` — phân nhóm SP MMH + gộp trùng (cùng hãng + dòng SP + quy cách ⇒ 1 dòng, giá cao nhất) ⇒ `out/rows.json`, `out/raw.json`.
- `tools/dental/sheet.py <out.xlsx> [nhóm,…]` — file Excel ⇒ Google Sheet "MMH · Bảng giá bán lẻ nha khoa — Sàn Nha Khoa · 49P (tự cào)" (`1iQI7f81DHUuw2-6RevnI2p_p5GkrZAIP8BaImLHI574`).
- Máy phiên Claude cần môi trường cho phép sannhakhoa.vn / 49p.vn (đã thêm vào môi trường "MMH Daily"); node cần `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt`.
