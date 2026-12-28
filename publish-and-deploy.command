#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
find src public scripts data -name '._*' -delete 2>/dev/null || true
pnpm exec astro check && pnpm build && pnpm exec pagefind --site dist && pnpm test
TARGETS=(src/content/ public/images/ data/booklist.yaml src/pages/now/index.astro)
git status -s "${TARGETS[@]}" || true
CHANGED=$(git status --porcelain "${TARGETS[@]}" | awk '{print $2}')
[ -z "$CHANGED" ] && { echo "没有需要发布的新内容改动。"; exit 0; }
read -r -p "确认提交并推送到 elizen.me？(y/N) " ans
if [[ "$ans" =~ ^[Yy]$ ]]; then
  git add "${TARGETS[@]}"
  git diff --cached --quiet && exit 0
  git commit -m "${1:-post: publish content update}" && git push origin master
fi
