# MMH Social Pulse — hồ sơ dự án

App theo dõi 2 trang MANI (Dental, Ophthalmic), quảng cáo Meta và thị trường trên Facebook; Claude Haiku 5.5 tự phân tích, tự tóm tắt.
Làm theo luồng Spec-Driven Development 9 bước (PO = người dùng · Tech lead = Claude tự soát · QA = người dùng).

| Bước | File | Trạng thái |
|---|---|---|
| 1–2 SPECIFY · CLARIFY | `20261203_MMH_Social_Pulse_Spec_v0.3.md` | Đã duyệt |
| 3–4 PLAN · CHECKLIST | `20261203_MMH_Social_Pulse_Plan_Checklist_v0.2.md` | Đã duyệt (C-11 chờ danh sách trang) |
| 5–6 TASKS · ANALYZE | `20261203_MMH_Social_Pulse_Tasks_Analyze_v0.1.md` | Xong |
| 7 TEST | `20261203_MMH_Social_Pulse_Test_v0.1.md` | **Đã khoá 03/12/2026** — không sửa test để cho qua |
| 8 IMPLEMENT | `backends/social/` · test `tools/social/test.mjs` | **M1 đang làm (05/12/2026)**: lấy số liệu trang + quảng cáo vào Sheet. Test máy chủ S-01…S-09, S-19 đạt trên dữ liệu giả |
| 9 CONVERGE | — | — |

Bản demo giao diện (dữ liệu giả lập): `20261203_MMH_Social_Pulse_demo.html` — app thật bỏ khung chat "Hỏi Claude".

## Kết nối Meta (05/12/2026) — đổi so với kế hoạch
- **Không dùng System User**: 2 trang chưa nằm trong Business portfolio ("Other assets"). Dùng app Meta **MMH Social Pulse** (chưa xuất bản, chỉ đọc)
  + khoá người dùng dài hạn của tài khoản Facebook **Hung Nguyen** (quản trị trang) ⇒ Script Property `SP_META_USER_TOKEN` (hạn 03/02/2027);
  máy chủ tự đổi sang khoá từng trang (`/me/accounts` ⇒ `SP_PAGE_TOKENS`, không hết hạn). Người đó mất quyền trang / đổi mật khẩu ⇒ lấy khoá lại
  (Graph API Explorer ▸ app MMH Social Pulse ▸ Get User Access Token ▸ 5 quyền ▸ Extend), không phải tạo lại app.
- Quyền: `pages_show_list` · `pages_read_engagement` · `pages_read_user_content` · `read_insights` · `ads_read` (KHÔNG `ads_management`).
- Trang theo dõi: MANI Dental `713970812079942` · MANI Ophthalmic `102687952050022` (khoá đọc được thêm Mani Dental Myanmar `787700724721079`, MANI Thailand `100473665682836`).
- Tài khoản quảng cáo đọc: Adsplus 5.3 - Nhakhoamani_1 `815578757969266` · MANI Dental (Ads account) `1434513577751743` (trạng thái 3).
  Chưa đọc: MANI Thailand (YIT Team) `1900748930904716`. Đổi bằng Script Property `SP_PAGES` / `SP_ADS` hoặc `spSetup`.
- `SP_CLAUDE_KEY` đã lưu (mốc M2).
- Chẩn đoán: workflow Kiểm tra ▸ ping `social?action=spDiag&key=<8 ký tự cuối Script ID>&op=me|metrics|rows&full=1`; chạy ngay: `social?action=spRun&key=…&op=daily`.
