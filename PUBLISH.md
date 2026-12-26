# 内容发布与目录去向

所有公开内容都以本地文件形式存放在本仓库中，推送到 `master` 后由 GitHub Actions 自动构建并上线到 `https://elizen.me`。

## 不同内容怎么发到对的地方

| 内容类型 | 写在哪里 / 怎么投递 | 写入目录 | 站点展示位置 |
| --- | --- | --- | --- |
| 长文（含年度概览、随笔） | 纸间：写独立标题页 → **发到站点…**（`essay`） | `src/content/posts/<slug>.md` | 首页时间流（按日期置顶）+ `/posts/` + `/rss.xml` + 全站搜索 |
| 图集 | 纸间：插入 2 张及以上图片 → **发到站点…**（`gallery`） | `src/content/fragments/<slug>.md` | 首页时间流 + `/fragments/` |
| 一图一句 | 纸间：1 张图片 + 简短说明 → **发到站点…**（`photo`） | `src/content/fragments/<slug>.md` | 首页时间流 + `/fragments/` |
| 碎念 / 短记 | 纸间：无标题页面或单个段落 → **发到站点…**（`note`） | `src/content/fragments/<slug>.md` | 首页时间流 + `/fragments/` |
| 链接摘评 | 纸间：含外链 + 评语 → **发到站点…**（`link`） | `src/content/fragments/<slug>.md` | 首页时间流 + `/fragments/` |
| 书影音短笺 | 纸间：含 `#观影`/`#听歌`/`#读过` 或豆瓣、网易云链接 → **发到站点…**（`media`） | `src/content/fragments/<slug>.md` | 首页时间流 + `/fragments/` |
| 配图附件 | 纸间自动复制，无需手动移动 | `public/images/publish/YYYY/MM/` | 对应正文 / 卡片引用 `/images/publish/YYYY/MM/...` |
| 《叁拾一周》书信 | 本地新建/编辑 Markdown | `src/content/newsletter/` | `/newsletter/` + `/rss.xml` |
| 孩童记录 | 本地新建/编辑 Markdown | `src/content/kids/` | `/kids/` |
| 策展书单 | 本地编辑 YAML | `data/booklist.yaml` | `/shelf/#books` |
| 此刻近况 | 本地编辑 Astro 页面 | `src/pages/now/index.astro` | `/now/` |
| 豆瓣书影全量目录 | 无需手动维护，每日两次自动同步 | `data/douban/{movie,book}.csv` | `/shelf/`（按需展开） |

## 两步上线

1. **写入内容**：在纸间 `设置 → 资料库 → 发布站点` 绑定 `/Volumes/Elizen/Project/elizen-blog`，写完点 **发到站点…**（支持重复点击幂等更新原文件）；书信、孩童、书单、此刻等非纸间体裁直接编辑上表对应文件。
2. **校验并推送**：双击根目录 `publish-and-deploy.command`，脚本会清理 `._*`、校验类型、构建站点、更新搜索索引、打印改动去向，确认 `y` 后自动提交推送 `origin master`（约 1–2 分钟上线）。

## 首页排序规则

首页「近期 · 时间流」先严格按日期倒序取最新 6 条（新发内容立即出现在最上方），再为长文、图集、一图一句、碎念、链接、书影音（含电影、书籍、音乐）补齐代表条目，共 14 条。
