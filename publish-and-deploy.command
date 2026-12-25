#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
echo "=== Elizen.me · 本地校验、构建并推送上线 ==="
pnpm exec astro check
pnpm build
pnpm exec pagefind --site dist
echo
echo "=== 待提交改动 ==="
git status -s
echo
read -r -p "确认提交并推送到 GitHub 上线至 elizen.me？(y/N) " ans
if [[ "$ans" =~ ^[Yy]$ ]]; then
  git add src/content/ public/images/
  msg="${1:-post: publish update from Zhijian}"
  if git diff --cached --quiet; then
    echo "没有新增内容改动。"
    exit 0
  fi
  git commit -m "$msg"
  git push origin master
  echo "已推送至 origin master，GitHub Actions 将在约 1–2 分钟内完成部署。"
else
  echo "已取消推送。"
fi
