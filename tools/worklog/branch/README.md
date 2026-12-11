# claude/worklog — Sổ việc Claude (dữ liệu đã mã hoá)

Nhánh do máy tự ghi, **không gộp vào main, không sửa tay**. Mỗi file `s/<mã phiên>.enc` = ghi chú tiến độ của 1 phiên Claude Code,
mã hoá AES-256-GCM, khoá bọc RSA-OAEP (khoá công khai `tools/worklog/pub.pem` trên main). Chỉ workflow của nhánh này
(secret `WL_PRIVATE_KEY`) giải mã được ⇒ gửi Training Hub ⇒ app Sổ việc Claude (chỉ Admin). Cách hoạt động: `docs/worklog.md` trên main.
