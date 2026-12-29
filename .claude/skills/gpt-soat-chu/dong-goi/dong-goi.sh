#!/bin/bash
# Đóng gói skill thành plugin để lưu vào tài khoản Claude: bash dong-goi.sh <thư mục ra> ⇒ <thư mục ra>/gpt-soat-chu.plugin (gửi người dùng, bấm Save plugin)
set -e; D=$(cd "$(dirname "$0")" && pwd); O=$(mkdir -p "${1:?thiếu thư mục ra}" && cd "$1" && pwd); T="$O/gpt-soat-chu"; rm -rf "$T" "$O/gpt-soat-chu.plugin"
mkdir -p "$T/.claude-plugin" "$T/skills/gpt-soat-chu"; cp "$D/plugin.json" "$T/.claude-plugin/"; cp -r "$D/hooks" "$T/"; cp -r "$D/../SKILL.md" "$D/../references" "$D/../scripts" "$T/skills/gpt-soat-chu/"; find "$T" -name __pycache__ -prune -exec rm -rf {} +
(cd "$T" && zip -qr "$O/gpt-soat-chu.plugin" .); echo "$O/gpt-soat-chu.plugin"
