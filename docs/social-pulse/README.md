# MMH Social Pulse — hồ sơ dự án

App theo dõi 2 trang MANI (Dental, Ophthalmic), quảng cáo Meta và thị trường trên Facebook; Claude Haiku 5.5 tự phân tích, tự tóm tắt.
Làm theo luồng Spec-Driven Development 9 bước (PO = người dùng · Tech lead = Claude tự soát · QA = người dùng).

| Bước | File | Trạng thái |
|---|---|---|
| 1–2 SPECIFY · CLARIFY | `20261203_MMH_Social_Pulse_Spec_v0.3.md` | Đã duyệt |
| 3–4 PLAN · CHECKLIST | `20261203_MMH_Social_Pulse_Plan_Checklist_v0.2.md` | Đã duyệt (C-11 chờ danh sách trang) |
| 5–6 TASKS · ANALYZE | `20261203_MMH_Social_Pulse_Tasks_Analyze_v0.1.md` | Xong |
| 7 TEST | `20261203_MMH_Social_Pulse_Test_v0.1.md` | **Đã khoá 03/12/2026** — không sửa test để cho qua |
| 8 IMPLEMENT | — | Chờ: Script ID dự án Apps Script `social`, khoá Meta (System User của mmh.product), quyền ghi kho `ManiMedicalHanoi/MMH-Social-Pulse` |
| 9 CONVERGE | — | — |

Bản demo giao diện (dữ liệu giả lập): `20261203_MMH_Social_Pulse_demo.html` — app thật bỏ khung chat "Hỏi Claude".

## Bước 8 · IMPLEMENT — mốc M1 (03/12/2026)

- Code máy chủ: `backends/social/` (SP_Main · SP_Sheet · SP_Meta · SP_Jobs · SP_Api + MMH_MailDomain / MMH_MailRelay chép nguyên).
- Bộ test máy chủ (giả lập Sheet + Meta, không gọi thật): `node tests/social/run.mjs` — M1: S-01…S-09, S-18, S-19 **đạt 11/11**; S-10…S-17 thuộc M2.
- Chờ: (1) dự án Apps Script chia sẻ quyền **Chỉnh sửa** cho mmh.product (workflow Kéo code về báo 403) ⇒ kéo bản gốc ⇒ gộp code ⇒ deploy tạo web app;
  (2) chủ script chạy `spCapQuyen` 1 lần; (3) Admin dán khoá Meta System User qua app (hoặc lệnh spSetup op=save), chọn 2 trang + tài khoản quảng cáo (spSetup op=discover).
