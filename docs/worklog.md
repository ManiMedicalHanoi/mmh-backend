# Sổ việc Claude (11/12/2026)

Theo dõi mọi việc đang làm trên **nhiều tài khoản Claude** + tiếp tục ở tài khoản khác chỉ bằng câu **"tiếp tục"**.
App: https://manimedicalhanoi.github.io/territory-data-portal/so-viec/ (đăng nhập email công ty, chỉ Admin hoặc PIC trong Script Property `WL_VIEWERS` của Training Hub).

## Luồng dữ liệu

```
phiên Claude Code (kho mmh-backend; web / app điện thoại / Desktop / terminal)
  └─ hook .claude/settings.json (SessionStart · UserPromptSubmit · Stop) ⇒ node tools/worklog/wl.mjs hook   — 0 token
       ghi ~/.claude/worklog/<mã>.json: tài khoản (email trước @), giao diện, tên đoạn chat, link, git (nhánh, chưa đẩy, file đã sửa),
       3 yêu cầu gần nhất + trả lời cuối (đọc bản ghi đoạn chat), các bước / đang làm (Claude ghi bằng wl.mjs title|plan|done|step|status|use)
  └─ tiến trình nền: mã hoá AES-256-GCM + RSA-OAEP (tools/worklog/pub.pem) ⇒ s/<mã>.enc trên nhánh MỒ CÔI claude/worklog
       (kho CÔNG KHAI ⇒ không bao giờ ghi chữ thường lên GitHub)
GitHub Actions (workflow nằm TRÊN nhánh claude/worklog, mẫu: tools/worklog/branch/worklog.yml)
  └─ tools/worklog/agg.mjs (lấy từ main): giải mã bằng secret WL_PRIVATE_KEY, thêm PR / Deploy, nhận diện app ⇒ Training Hub wlPut
Training Hub (RH_Worklog.gs, HUB v3.77)
  └─ worklog.gz.b64 (Drive, hsDir_) ⇒ app đọc wlData · người dùng sửa wlSave (xong / ẩn / việc từ chat thường) ⇒ worklog-user.json
  └─ "Sổ việc Claude — bàn giao.md" (Drive, RIÊNG TƯ, chủ mmh.product): việc còn dở ⇒ phiên mới đọc qua Google Drive connector
```

## Cài đặt 1 lần (người dùng)

GitHub ▸ ManiMedicalHanoi/mmh-backend ▸ Settings ▸ Secrets and variables ▸ Actions ▸ New repository secret:
tên `WL_PRIVATE_KEY`, giá trị = toàn bộ khoá riêng (từ `-----BEGIN PRIVATE KEY-----` tới `-----END PRIVATE KEY-----`).
Chưa có secret ⇒ workflow chỉ ghi "Chưa có secret", app trống. Mất khoá ⇒ tạo cặp khoá mới (`openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072`),
thay `tools/worklog/pub.pem` + secret; file `.enc` cũ không đọc được nữa (phiên tự ghi lại ở lượt sau).

## Giới hạn

- Chat thường trên claude.ai (không phải Code) không chạy hook ⇒ thêm tay trên app ("+ Việc từ chat").
- % lượt dùng chỉ có ở phiên Claude Code trên cloud (Claude đọc `list_events` ▸ rate_limit_event rồi `wl.mjs use`).
- Phiên mở kho khác (vd. chỉ MMH-CRM, không có mmh-backend) không có hook ⇒ không tự ghi (chép `.claude/settings.json` + `tools/worklog/` sang nếu cần).
- Desktop / terminal trên máy cá nhân: cần `node` + `git` đăng nhập GitHub (để đẩy nhánh claude/worklog). Tắt: biến môi trường `WL_OFF=1`.
- Hết lượt giữa một lượt trả lời: mất phần dở của lượt đó (code chưa commit). Mọi lượt trước đã nằm trên GitHub + file bàn giao (~1–2 phút sau mỗi lượt).

## Thử cục bộ

```
WL_DRY=1 WL_DRY_OUT=/tmp/wl.json WL_PRIVATE_KEY="$(cat .secret/WL_PRIVATE_KEY.pem)" node tools/worklog/agg.mjs <checkout nhánh claude/worklog>
node tools/worklog/wl.mjs show          # ghi chú của phiên hiện tại (chưa mã hoá, chỉ trong máy)
```
