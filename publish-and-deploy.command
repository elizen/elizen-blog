#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

echo "=== Elizen.me · 本地校验、构建并推送上线 ==="

# 清理 exFAT 上 macOS 自动生成的 AppleDouble 文件
find src public scripts data -name '._*' -delete 2>/dev/null || true

pnpm exec astro check
pnpm build
pnpm exec pagefind --site dist

echo
echo "=== 待提交改动与上线去向 ==="
git status -s src/content/ public/images/ data/booklist.yaml src/pages/now/index.astro || true

echo
CHANGED_FILES=$(git status --porcelain src/content/ public/images/ data/booklist.yaml src/pages/now/index.astro | awk '{print $2}')
if [ -n "$CHANGED_FILES" ]; then
  echo "去向映射："
  echo "$CHANGED_FILES" | grep -q '^src/content/posts/' && echo "  - src/content/posts/      → 首页时间流 + /posts/ + RSS" || true
  echo "$CHANGED_FILES" | grep -q '^src/content/fragments/' && echo "  - src/content/fragments/  → 首页时间流 + /fragments/" || true
  echo "$CHANGED_FILES" | grep -q '^src/content/newsletter/' && echo "  - src/content/newsletter/ → /newsletter/ + RSS" || true
  echo "$CHANGED_FILES" | grep -q '^src/content/kids/' && echo "  - src/content/kids/       → /kids/" || true
  echo "$CHANGED_FILES" | grep -q '^data/booklist.yaml' && echo "  - data/booklist.yaml      → /shelf/#books" || true
  echo "$CHANGED_FILES" | grep -q '^src/pages/now/index.astro' && echo "  - src/pages/now/          → /now/" || true
  echo "$CHANGED_FILES" | grep -q '^public/images/' && echo "  - public/images/          → 正文配图与媒体封面" || true
else
  echo "没有检测到需要发布的新内容改动。"
  exit 0
fi

echo
read -r -p "确认提交并推送到 GitHub 上线至 elizen.me？(y/N) " ans
if [[ "$ans" =~ ^[Yy]$ ]]; then
  for target in src/content/ public/images/ data/booklist.yaml src/pages/now/index.astro; do
    if [ -e "$target" ]; then
      git add "$target"
    fi
  done
  msg="${1:-post: publish content update}"
  if git diff --cached --quiet; then
    echo "没有新增暂存改动。"
    exit 0
  fi
  git commit -m "$msg"
  git push origin master
  echo "已推送至 origin master，GitHub Actions 将在约 1–2 分钟内完成部署。"
else
  echo "已取消推送。"
fi
