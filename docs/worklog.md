# Sổ việc Claude (11/12/2026)

Theo dõi mọi việc đang làm trên **nhiều tài khoản Claude** + tiếp tục ở tài khoản khác chỉ bằng câu **"tiếp tục"**.
App: https://manimedicalhanoi.github.io/MMH-Survey/so-viec/ (đăng nhập email công ty, chỉ Admin hoặc PIC trong Script Property `WL_VIEWERS` của Training Hub).

## Luồng dữ liệu

```
phiên Claude Code (kho mmh-backend; web / app điện thoại / Desktop / terminal)
  └─ hook .claude/settings.json (SessionStart · UserPromptSubmit · Stop) ⇒ node tools/worklog/wl.mjs hook   — 0 token
       ghi ~/.claude/worklog/<mã>.json: tài khoản (email trước @), giao diện, tên đoạn chat, link, git (nhánh, chưa đẩy, file đã sửa),
       3 yêu cầu gần nhất + trả lời cuối (đọc bản ghi đoạn chat), các bước / đang làm (Claude ghi bằng wl.mjs title|plan|done|step|status|use)
  └─ tiến trình nền: mã hoá AES-256-GCM + RSA-OAEP (pub.pem trên nhánh claude/worklog) ⇒ s/<mã>.enc trên nhánh MỒ CÔI claude/worklog
       (kho CÔNG KHAI ⇒ không bao giờ ghi chữ thường lên GitHub)
GitHub Actions (workflow nằm TRÊN nhánh claude/worklog, mẫu: tools/worklog/branch/worklog.yml)
  └─ tools/worklog/agg.mjs (lấy từ main): lấy khoá riêng từ Training Hub (wlKey, chứng minh bằng GITHUB_TOKEN) rồi giải mã, thêm PR / Deploy, nhận diện app ⇒ Training Hub wlPut
Training Hub (RH_Worklog.gs, HUB v3.77)
  └─ worklog.gz.b64 (Drive, hsDir_) ⇒ app đọc wlData · người dùng sửa wlSave (xong / ẩn / việc từ chat thường) ⇒ worklog-user.json
  └─ "Sổ việc Claude — bàn giao.md" (Drive, RIÊNG TƯ, chủ mmh.product): việc còn dở ⇒ phiên mới đọc qua Google Drive connector
```

## Khoá giải mã (tự động, không cần người dùng làm gì)

Lượt chạy đầu của workflow nhánh `claude/worklog` tự tạo cặp khoá RSA 3072: khoá riêng cất ở Script Property `WL_PRIV` của Training Hub
(`wlKey op=put`), khoá công khai ghi `pub.pem` lên nhánh `claude/worklog` (hook dùng để mã hoá). Các lượt sau `wlKey op=get`.
Training Hub chỉ trả khoá khi chứng minh được là lượt chạy ĐANG CHẠY của chính kho mmh-backend: lượt chạy không từ fork, đúng file
`worklog.yml`, đúng sha, và GITHUB_TOKEN ghi được 1 commit status (`so-viec-claude`; token PR từ fork chỉ đọc ⇒ bị từ chối).
Secret `WL_PRIVATE_KEY` (nếu có) được ưu tiên hơn. Đổi khoá: xoá Script Property `WL_PRIV` + file `pub.pem` trên nhánh ⇒ lượt sau tạo khoá mới,
các phiên tự mã hoá lại ở lượt trả lời kế tiếp.

## Giới hạn

- Chat thường trên claude.ai (không phải Code) không chạy hook ⇒ thêm tay trên app ("+ Việc từ chat").
- % lượt dùng chỉ có ở phiên Claude Code trên cloud (Claude đọc `list_events` ▸ rate_limit_event rồi `wl.mjs use`).
- Phiên mở kho khác (vd. chỉ MMH-CRM, không có mmh-backend) không có hook ⇒ không tự ghi (chép `.claude/settings.json` + `tools/worklog/` sang nếu cần).
- Desktop / terminal trên máy cá nhân: cần `node` + `git` đăng nhập GitHub (để đẩy nhánh claude/worklog). Tắt: biến môi trường `WL_OFF=1`.
- Hết lượt giữa một lượt trả lời: mất phần dở của lượt đó (code chưa commit). Mọi lượt trước đã nằm trên GitHub + file bàn giao (~1–2 phút sau mỗi lượt).

## Thử cục bộ

```
WL_DRY=1 WL_DRY_OUT=/tmp/wl.json WL_PRIVATE_KEY="<khoá riêng thử>" node tools/worklog/agg.mjs <checkout nhánh claude/worklog>
node tools/worklog/wl.mjs show          # ghi chú của phiên hiện tại (chưa mã hoá, chỉ trong máy)
```


## Danh sách mọi đoạn chat của tài khoản (12/12/2026)

Hook chỉ ghi được đoạn chat mở SAU khi có `.claude/settings.json` ở kho mmh-backend. Đoạn chat cũ / ở kho khác: Claude gọi `list_sessions` (mine true) rồi `wl.mjs sync` (JSON qua stdin) ⇒ file `s/acct_<tài khoản>.enc` ⇒ `agg.mjs` thêm thẻ cho đoạn chat chưa có, bù tài khoản / giao diện / link cho thẻ đã có. Hook UserPromptSubmit nhắc làm việc này khi danh sách cũ hơn 60 phút. Trong lượt dài: hook PostToolUse ghi ≤ 1 lần / 5 phút.
