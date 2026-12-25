import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
let yamlMod;
try {
  yamlMod = (await import('yaml')).default || (await import('yaml'));
} catch {
  yamlMod = (await import('js-yaml')).default || (await import('js-yaml'));
}
const parseYaml = (s) => (yamlMod.parse ? yamlMod.parse(s) : yamlMod.load(s));
const dumpYaml = (obj) => (yamlMod.stringify ? yamlMod.stringify(obj, { lineWidth: 0 }) : yamlMod.dump(obj, { lineWidth: -1 }));

function parseFrontmatter(raw) {
  const clean = raw.replace(/^\uFEFF/, '');
  const m = clean.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/);
  if (!m) return { fm: {}, body: clean };
  let fm = {};
  try {
    fm = parseYaml(m[1]) || {};
  } catch (e) {
    // Fallback for minor legacy YAML quirks
    console.warn(`  YAML warning, trying sanitized parse: ${e.message}`);
    const fixed = m[1].replace(/\t/g, '  ');
    fm = parseYaml(fixed) || {};
  }
  return { fm, body: m[2] };
}

function listMarkdownRecursive(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('._')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listMarkdownRecursive(full));
    else if (ent.name.endsWith('.md')) out.push(full);
  }
  return out.sort();
}

function toIsoDate(val, fallbackName) {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'string' && val.trim()) {
    const s = val.trim().replace(/\//g, '-');
    const dm = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (dm) return `${dm[1]}-${dm[2].padStart(2, '0')}-${dm[3].padStart(2, '0')}`;
  }
  const fm = fallbackName.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (fm) return `${fm[1]}-${fm[2].padStart(2, '0')}-${fm[3].padStart(2, '0')}`;
  return '2021-01-01';
}

function normalizeTags(raw) {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : String(raw).split(/[,，]/);
  return [...new Set(arr.map((t) => String(t).trim()).filter(Boolean))];
}

function inferTheme(title, tags, body) {
  const hay = `${title} ${tags.join(' ')} ${body.slice(0, 300)}`.toLowerCase();
  if (/概览|年记|202\d\s*年/.test(title) && /概览|新年|总结/.test(title)) return 'annual-review';
  if (/ai|chatgpt|deepseek|llm|虫洞|vibe|人工智能|技术|思考|哲学/.test(hay)) return 'thinking-ai';
  if (/书|读|阅读|文学|王小波|何伟|阿城|汪曾祺/.test(hay)) return 'reading';
  if (/电影|观后|听歌|音乐|演唱会|摇滚|剧|人生切割术|导演/.test(hay)) return 'film-music';
  if (/博客|hugo|插件|工具|obsidian|jellyfin|icloud|apple|效率|软件|chrome/.test(hay)) return 'digital-craft';
  if (/嘟嘟|娃|孩童|育儿|马小军|幼崽|家庭|家书/.test(hay)) return 'family-light';
  if (/旅行|爬山|骑车|双周记|周末|阿那亚|古北|西双版纳|天津|百望山|茶|咖啡|吃|生活/.test(hay)) return 'life-observation';
  return 'other';
}

function plainExcerpt(text, maxLen = 110) {
  const c = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/{{<[\s\S]*?>}}/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[#>*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return c.length > maxLen ? `${c.slice(0, maxLen).trim()}…` : c;
}

function sanitizeSlug(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\s+/g, '-');
}

function convertHugoBody(body, title) {
  let out = body;

  // 1. {{< music auto="URL" >}} -> clean external link (no heavy Aplayer JS)
  out = out.replace(/\{\{<\s*music\s+[^>]*auto="([^"]+)"[^>]*>\}\}/gi, (_, url) => {
    const cleanUrl = url.replace('/#/', '/');
    return `\n\n[在网易云音乐收听 ↗](${cleanUrl})\n\n`;
  });

  // 2. {{< ref "/newsletter/2021-11-17-no-20.md#..." >}}
  out = out.replace(/\{\{<\s*ref\s+"([^"]+)"\s*>\}\}/gi, (_, target) => {
    const [filePart, hash] = target.split('#');
    if (filePart.includes('2021-11-17-no-20')) {
      return `/newsletter/2021/11/newsletter-020/${hash ? `#${hash}` : ''}`;
    }
    return '/posts/';
  });

  // 3. {{< link "slug" >}}
  out = out.replace(/\{\{<\s*link\s+"([^"]+)"\s*>\}\}/gi, (_, sl) => `[${sl}](/posts/)`);

  // 4. {{< figure "u1" "u2" ... "caption" >}} -> clean gallery HTML (skipping dead static.elizen.me)
  out = out.replace(/\{\{<\s*figure\s+([\s\S]*?)>\}\}/gi, (_, argsStr) => {
    const args = [...argsStr.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const urls = args.filter((a) => /^https?:\/\//i.test(a) || a.startsWith('/'));
    const caption = args.find((a) => !/^https?:\/\//i.test(a) && !a.startsWith('/')) || '';
    const live = urls.filter((u) => !u.includes('static.elizen.me'));
    if (!live.length) {
      return caption ? `\n\n*（旧图床图片已随证书过期暂缓显示：${caption}）*\n\n` : '\n\n';
    }
    const imgs = live
      .map(
        (u, i) =>
          `<div class="gallery-plate"><div class="gallery-plate-frame"><img src="${u}" alt="${caption || `${title} 配图 ${i + 1}`}" loading="lazy" decoding="async" data-lightbox-img /></div><span class="gallery-plate-num">${String(i + 1).padStart(2, '0')}</span></div>`,
      )
      .join('');
    return `\n\n<div class="gallery-exhibit post-gallery" data-gallery="legacy-${Math.random().toString(36).slice(2, 8)}">${imgs}</div>${caption ? `\n<p class="legacy-caption">${caption}</p>` : ''}\n\n`;
  });

  // 5. Remove literal {{ .Render "path"}} demo snippet inside update-blog-single-photos.md safely
  out = out.replace(/\{\{\s*\.Render\s+"([^"]+)"\s*\}\}/g, '`{{ .Render "$1" }}`');

  // 6. <gallery> ... </gallery> blocks
  out = out.replace(/<gallery[^>]*>([\s\S]*?)<\/gallery>/gi, (_, inner) => {
    const urls = [...inner.matchAll(/src=["']([^"']+)["']/gi)].map((m) => m[1]);
    const live = urls.filter((u) => !u.includes('static.elizen.me'));
    if (!live.length) {
      return '\n\n*（旧图床历史相册图片已随旧域名证书过期暂缓显示，待迁回新图床后恢复。）*\n\n';
    }
    const imgs = live
      .map(
        (u, i) =>
          `<div class="gallery-plate"><div class="gallery-plate-frame"><img src="${u}" alt="${title} 配图 ${i + 1}" loading="lazy" decoding="async" data-lightbox-img /></div><span class="gallery-plate-num">${String(i + 1).padStart(2, '0')}</span></div>`,
      )
      .join('');
    return `\n\n<div class="gallery-exhibit post-gallery" data-gallery="legacy-${Math.random().toString(36).slice(2, 8)}">${imgs}</div>\n\n`;
  });

  // 7. Markdown/HTML images pointing to dead static.elizen.me -> graceful omitted comment
  out = out.replace(/!\[([^\]]*)\]\(https?:\/\/static\.elizen\.me[^)]*\)/gi, (_, alt) =>
    alt ? `*（旧图床图片已暂缓显示：${alt}）*` : '',
  );
  out = out.replace(/<img[^>]*src=["']https?:\/\/static\.elizen\.me[^"']*["'][^>]*\/?>/gi, '');

  // 8. Strip any remaining double-slash protocol oddity in old markdown image URLs
  out = out.replace(/https?:\/\/r2\.elizen\.me\/\//g, 'https://r2.elizen.me/');

  return out.trim() + '\n';
}

// ------------------------------------------------------------------
// 1. Migrate ALL published posts (content/posts/*.md -> src/content/posts/*.md)
// ------------------------------------------------------------------
const postsSrc = path.join(root, 'content/posts');
const postsDst = path.join(root, 'src/content/posts');
fs.rmSync(postsDst, { recursive: true, force: true });
fs.mkdirSync(postsDst, { recursive: true });

// Load curated wormhole metadata if present
let wormholeOverride = null;
const whRef = path.join(root, 'scripts/.wormhole-ref.md');
if (fs.existsSync(whRef)) {
  const { fm, body } = parseFrontmatter(fs.readFileSync(whRef, 'utf8'));
  wormholeOverride = { fm, body };
}

const usedPostPermalinks = new Set();
const usedPostSlugs = new Set();
let postCount = 0, skippedDrafts = 0;

for (const fullPath of listMarkdownRecursive(postsSrc)) {
  const file = path.basename(fullPath).trim();
  const raw = fs.readFileSync(fullPath, 'utf8');
  const { fm, body } = parseFrontmatter(raw);
  if (fm.draft === true) { skippedDrafts++; continue; }

  const dateIso = toIsoDate(fm.date || fm.dates, file);
  const [y, m] = dateIso.split('-');
  const baseStem = file.replace(/\.md$/i, '').trim();
  let slug = fm.slug !== undefined && fm.slug !== null ? sanitizeSlug(fm.slug) : sanitizeSlug(baseStem.replace(/^\d{4}-\d{1,2}-\d{1,2}-/, ''));
  if (!slug || /^\d+$/.test(slug) || /^\d{4}-\d{2}-\d{2}$/.test(slug)) {
    slug = `p-${slug || sanitizeSlug(baseStem)}`;
  }

  let permalink = `/posts/${y}/${m}/${slug.replace(/^p-(\d+|\d{4}-\d{2}-\d{2})$/, '$1')}/`;
  if (usedPostPermalinks.has(permalink)) {
    const alt = sanitizeSlug(baseStem);
    slug = usedPostPermalinks.has(`/posts/${y}/${m}/${alt}/`) ? `${slug}-2` : alt;
    permalink = `/posts/${y}/${m}/${slug}/`;
  }
  usedPostPermalinks.add(permalink);

  const title = String(fm.title || baseStem).trim();
  const tags = normalizeTags(fm.tags);
  let outFm = {
    title,
    date: dateIso,
    slug,
    permalink,
    description: String(fm.description || fm.summary || plainExcerpt(body, 110)).trim(),
    tags,
    theme: inferTheme(title, tags, body),
    privacy: 'public-safe',
    draft: false,
    featured: false,
  };
  let outBody = convertHugoBody(body, title);

  // Enrich 思考就像虫洞 with verified v3 cover, colophonDate, and echoes
  if (slug === 'thinking-is-like-a-wormhole' && wormholeOverride) {
    outFm = {
      ...outFm,
      cover: wormholeOverride.fm.cover || '/images/wormhole-dudu.webp',
      coverAlt: wormholeOverride.fm.coverAlt || '嘟嘟画的古代服饰作品',
      coverCaption: wormholeOverride.fm.coverCaption || '嘟嘟画的古代服饰作品',
      colophonDate: wormholeOverride.fm.colophonDate || '二〇二六年七月三十一日 记',
      description: wormholeOverride.fm.description || outFm.description,
      echoes: wormholeOverride.fm.echoes || [],
      featured: true,
    };
    outBody = wormholeOverride.body.trim() + '\n';
  }

  // Feature chrome extension & 2024 overview on home stream
  if (slug === 'development-chrome-extension' || slug === '2024-end' || slug === '2025年概览') {
    outFm.featured = true;
  }

  // Also deduplicate Astro `id` across all posts (slug becomes id in glob-loader)
  const rawPostId = String(slug);
  if (usedPostSlugs.has(rawPostId)) {
    slug = `${rawPostId}-${y}-${m}`;
  }
  usedPostSlugs.add(String(slug));
  outFm.slug = String(slug);
  const outFile = `${String(postCount + 1).padStart(3, '0')}-${baseStem.replace(/[\\/:"*?<>|\s]+/g, '-')}.md`;
  fs.writeFileSync(path.join(postsDst, outFile), `---\n${dumpYaml(outFm)}---\n\n${outBody}`, 'utf8');
  postCount++;
}

// ------------------------------------------------------------------
// 2. Migrate ALL 42 newsletters (content/newsletter/*.md -> src/content/newsletter/*.md)
// ------------------------------------------------------------------
const nlSrc = path.join(root, 'content/newsletter');
const nlDst = path.join(root, 'src/content/newsletter');
fs.rmSync(nlDst, { recursive: true, force: true });
fs.mkdirSync(nlDst, { recursive: true });

const usedNlPermalinks = new Set();
const usedNlSlugs = new Set();
let nlCount = 0;

for (const file of fs.readdirSync(nlSrc).filter((f) => f.endsWith('.md') && !f.startsWith('._')).sort()) {
  const raw = fs.readFileSync(path.join(nlSrc, file), 'utf8');
  const { fm, body } = parseFrontmatter(raw);
  if (fm.draft === true) continue;

  const dateIso = toIsoDate(fm.date || fm.dates, file);
  const [y, m] = dateIso.split('-');
  const baseStem = file.replace(/\.md$/i, '');
  const issueMatch = baseStem.match(/no[.-]?(\d+)/i) || String(fm.title || '').match(/No[.\s]*(\d+)/i);
  const issue = issueMatch ? Number(issueMatch[1]) : nlCount;

  const origSlug = fm.slug ? sanitizeSlug(fm.slug) : `newsletter-${String(issue).padStart(3, '0')}`;
  let permalink = `/newsletter/${y}/${m}/${origSlug}/`;
  if (usedNlPermalinks.has(permalink)) {
    permalink = `/newsletter/${y}/${m}/no-${String(issue).padStart(2, '0')}/`;
  }
  usedNlPermalinks.add(permalink);

  // Ensure Astro entry id/slug is always globally unique even if historical Hugo reused newsletter-002 in different months
  let slug = origSlug;
  if (usedNlSlugs.has(slug)) {
    slug = `${origSlug}-no-${issue}`;
  }
  usedNlSlugs.add(slug);

  const title = String(fm.title || `叁拾一周：No.${issue}`).trim();
  const outFm = {
    issue,
    title,
    date: dateIso,
    slug,
    permalink,
    summary: String(fm.description || plainExcerpt(body, 110)).trim(),
    recurringThemes: normalizeTags(fm.tags),
    privacy: 'public-safe',
    draft: false,
  };
  const outBody = convertHugoBody(body, title);
  fs.writeFileSync(path.join(nlDst, `${String(issue).padStart(3, '0')}-${baseStem}.md`), `---\n${dumpYaml(outFm)}---\n\n${outBody}`, 'utf8');
  nlCount++;
}

// ------------------------------------------------------------------
// 3. Migrate full published content/kids.md -> src/content/kids/*.md
// ------------------------------------------------------------------
const kidsFile = path.join(root, 'content/kids.md');
const kidsDst = path.join(root, 'src/content/kids');
if (fs.existsSync(kidsFile)) {
  fs.rmSync(kidsDst, { recursive: true, force: true });
  fs.mkdirSync(kidsDst, { recursive: true });
  const { body } = parseFrontmatter(fs.readFileSync(kidsFile, 'utf8'));
  const lines = body.split(/\r?\n/);
  let currentPeriod = '嘟嘟小记';
  let currentTitle = null;
  let buf = [];
  let order = 1;
  const flush = () => {
    if (!currentTitle) return;
    const text = buf.join('\n').trim();
    if (!text) return;
    const fm = { title: currentTitle, period: currentPeriod, order, source: 'https://elizen.me/kids/', legacyPath: '/kids/', privacy: 'public-safe' };
    fs.writeFileSync(path.join(kidsDst, `${String(order).padStart(2, '0')}-kid.md`), `---\n${dumpYaml(fm)}---\n\n${text}\n`, 'utf8');
    order++;
    buf = [];
  };
  for (const line of lines) {
    if (/^#\s+/.test(line)) {
      flush();
      currentTitle = null;
      currentPeriod = line.replace(/^#\s+/, '').trim();
    } else if (/^##\s+/.test(line)) {
      flush();
      currentTitle = line.replace(/^##\s+/, '').trim();
    } else if (currentTitle) {
      buf.push(line);
    }
  }
  flush();
  console.log(`kids migrated: ${order - 1} sections`);
}

console.log(`Migration complete: posts=${postCount} (skippedDrafts=${skippedDrafts}), newsletter=${nlCount}`);
