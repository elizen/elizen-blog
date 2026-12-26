import type { CollectionEntry } from 'astro:content';

export const SITE_META = {
  title: 'Elizen',
  tagline: '文字留下来，生活才有回声。',
  description: '这里记录阅读、电影、工作，以及一个家庭在时间里的缓慢变化。',
  url: 'https://elizen.me',
  lang: 'zh-CN',
  author: 'Elizen',
  since: 2009,
  followFeedId: '41359648680482837',
  followUserId: '59038211446968320',
  ogImage: '/images/home-mural.jpg',
} as const;

export const NAV_ITEMS = [
  { label: '文字', href: '/posts/' },
  { label: '通讯', href: '/newsletter/' },
  { label: '札记', href: '/fragments/' },
  { label: '书影', href: '/shelf/' },
  { label: '孩童', href: '/kids/' },
  { label: '此刻', href: '/now/' },
] as const;

/** Safe public filter: exclude drafts and non-public entries */
export function isPublicEntry(entry: { data: { draft?: boolean; privacy?: string } }): boolean {
  if (entry.data.draft) return false;
  if (entry.data.privacy && entry.data.privacy !== 'public-safe') return false;
  return true;
}

/** Normalize entry slug cleanly (strips extension / folder prefix) */
export function cleanSlug(entry: { id: string; data?: { slug?: string } | Record<string, unknown> }): string {
  const dataSlug =
    entry.data && typeof entry.data === 'object' && 'slug' in entry.data && typeof entry.data.slug === 'string'
      ? entry.data.slug
      : undefined;
  const raw = dataSlug || entry.id;
  return raw
    .replace(/\.(md|mdx|json|yaml|yml)$/i, '')
    .replace(/\/index$/i, '')
    .replace(/^\/+|\/+$/g, '');
}

export function postUrl(entry: CollectionEntry<'posts'>): string {
  if (entry.data.permalink) {
    const clean = entry.data.permalink.replace(/^\/+|\/+$/g, '');
    return `/${clean}/`;
  }
  const y = entry.data.date.getUTCFullYear();
  const m = String(entry.data.date.getUTCMonth() + 1).padStart(2, '0');
  const slug = cleanSlug(entry);
  return `/posts/${y}/${m}/${slug}/`;
}

export function postRouteParam(entry: CollectionEntry<'posts'>): string {
  return postUrl(entry).replace(/^\/posts\/|\/+$/g, '');
}

export function newsletterSlug(entry: CollectionEntry<'newsletter'>): string {
  return `no-${String(entry.data.issue).padStart(2, '0')}`;
}

export function newsletterRouteParam(entry: CollectionEntry<'newsletter'>): string {
  if (entry.data.permalink) {
    return entry.data.permalink.replace(/^\/newsletter\/|\/+$/g, '');
  }
  return newsletterSlug(entry);
}

export function newsletterUrl(entry: CollectionEntry<'newsletter'>): string {
  return `/newsletter/${newsletterRouteParam(entry)}/`;
}

export function formatIssue(issue: number): string {
  return `No.${String(issue).padStart(2, '0')}`;
}

/** Format Date as YYYY.MM.DD (quiet book index style) */
export function formatDotDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

/** Format Date as YYYY-MM-DD (ISO / RSS / archive style) */
export function formatDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Format Date as Chinese prose date: 2026 年 7 月 31 日 */
export function formatZhDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate();
  return `${y} 年 ${m} 月 ${d} 日`;
}

/** Format Date as MM.DD */
export function formatMonthDay(date: Date): string {
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${m}.${d}`;
}

/** Map post themes to the 4 calm archive filter buckets */
export function filterBucket(theme?: string): 'thinking' | 'reading' | 'life' | 'tools' {
  switch (theme) {
    case 'thinking-ai':
      return 'thinking';
    case 'reading':
    case 'film-music':
      return 'reading';
    case 'digital-craft':
      return 'tools';
    case 'life-observation':
    case 'family-light':
    case 'annual-review':
    default:
      return 'life';
  }
}

/** Count CJK chars + Latin words */
export function estimateReading(text: string): { wordCount: number; minutes: number } {
  const stripped = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_~\-[\]()!]/g, ' ');
  const cjk = (stripped.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const latin = (stripped.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').match(/[A-Za-z0-9']+/g) || []).length;
  const wordCount = cjk + latin;
  const minutes = Math.max(1, Math.round(wordCount / 360));
  return { wordCount, minutes };
}

/** Strip markdown formatting to plain excerpt */
export function plainExcerpt(text: string, maxLen = 100): string {
  const clean = text
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[#>*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen).trim() + '…';
}

export type EchoInput = string | { slug: string; reason?: string };

export interface ResolvedEcho {
  title: string;
  url: string;
  year: string;
  date: string;
  reason?: string;
  kind: 'post' | 'newsletter';
}

/** Resolve echoes (bare string or { slug, reason }) safely against public posts and newsletters */
export function resolveEchoes(
  echoItems: EchoInput[],
  posts: CollectionEntry<'posts'>[],
  newsletters: CollectionEntry<'newsletter'>[],
): ResolvedEcho[] {
  const postMap = new Map<string, CollectionEntry<'posts'>>();
  for (const p of posts) {
    postMap.set(cleanSlug(p), p);
    postMap.set(p.id, p);
    if (p.data.legacyPath) {
      postMap.set(p.data.legacyPath.replace(/^\/+|\/+$/g, ''), p);
    }
  }

  const nlMap = new Map<string, CollectionEntry<'newsletter'>>();
  for (const n of newsletters) {
    nlMap.set(newsletterSlug(n), n);
    nlMap.set(`no-${n.data.issue}`, n);
    nlMap.set(String(n.data.issue), n);
    nlMap.set(n.id, n);
  }

  const results: ResolvedEcho[] = [];
  const seen = new Set<string>();

  for (const item of echoItems) {
    const rawId = typeof item === 'string' ? item : item.slug;
    const reason = typeof item === 'string' ? undefined : item.reason;
    const key = rawId.replace(/^\/+|\/+$/g, '').replace(/\.(md|mdx)$/i, '');

    const post = postMap.get(key) || postMap.get(key.split('/').pop() || '');
    if (post) {
      const url = postUrl(post);
      if (!seen.has(url)) {
        seen.add(url);
        results.push({
          title: post.data.title,
          url,
          year: String(post.data.date.getUTCFullYear()),
          date: formatDotDate(post.data.date),
          reason,
          kind: 'post',
        });
      }
      continue;
    }

    const nl = nlMap.get(key) || nlMap.get(key.toLowerCase());
    if (nl) {
      const url = newsletterUrl(nl);
      if (!seen.has(url)) {
        seen.add(url);
        results.push({
          title: `${formatIssue(nl.data.issue)} · ${nl.data.title}`,
          url,
          year: String(nl.data.date.getUTCFullYear()),
          date: formatDotDate(nl.data.date),
          reason,
          kind: 'newsletter',
        });
      }
    }
  }

  return results;
}

/** Real 21 curated authors from elizen/elizen-blog data/booklist.yaml */
export const CURATED_AUTHORS = [
  { name: '王小波', subtitle: '小说、杂文与书信' },
  { name: '阿城', subtitle: '小说、随笔与谈话' },
  { name: '汪曾祺', subtitle: '小说、散文与人间草木' },
  { name: '鲁迅', subtitle: '杂文、小说与散文诗' },
  { name: '莫言', subtitle: '长篇与短篇小说' },
  { name: '双雪涛', subtitle: '当代短篇与小说' },
  { name: '冯唐', subtitle: '小说、诗与随笔' },
  { name: '韩寒', subtitle: '小说与杂文' },
  { name: '吴军', subtitle: '科技、文明与方法' },
  { name: '陈嘉映', subtitle: '哲学与世俗生活' },
  { name: '万维钢', subtitle: '学习、研究与科学写作' },
  { name: '李海鹏', subtitle: '非虚构与写作' },
  { name: 'Paul Graham', subtitle: '技术、创业与写作' },
  { name: '周云蓬', subtitle: '小说、诗与音乐' },
  { name: '刀尔登', subtitle: '历史、常识与杂文' },
  { name: '王朔', subtitle: '中篇与长篇小说' },
  { name: '马伯庸', subtitle: '类型小说与古董故事' },
  { name: '东野圭吾', subtitle: '推理与长篇小说' },
  { name: '慕容雪村', subtitle: '城市与现实小说' },
  { name: '大冰', subtitle: '故事与人物纪实' },
  { name: 'Mary Pope Osborne', subtitle: 'Magic Tree House 童书' },
] as const;

/** Known intrinsic dimensions for optimized local images (prevents CLS & Lighthouse unsized-images) */
export const IMAGE_DIMS: Record<string, { width: number; height: number }> = {
  '/images/home-mural.webp': { width: 1520, height: 612 },
  '/images/home-mural.jpg': { width: 1200, height: 483 },
  '/images/wormhole-dudu.webp': { width: 960, height: 1280 },
  '/images/gallery/baiwangshan-01.webp': { width: 960, height: 640 },
  '/images/gallery/baiwangshan-02.webp': { width: 960, height: 640 },
  '/images/gallery/baiwangshan-03.webp': { width: 720, height: 1080 },
  '/images/photo/living-elsewhere-walk.webp': { width: 960, height: 640 },
  '/images/media/poster-juror2.webp': { width: 259, height: 393 },
  '/images/media/poster-severance.webp': { width: 480, height: 720 },
  '/images/media/cover-zhang-wang.webp': { width: 480, height: 704 },
  '/images/media/album-guokeyu.webp': { width: 512, height: 512 },
};

export function imageDims(src?: string): { width?: number; height?: number } {
  if (!src) return {};
  return IMAGE_DIMS[src] || {};
}

export interface ImageVariantSpec {
  avifSrcset?: string;
  webpSrcset?: string;
  sizes?: string;
}

export const IMAGE_VARIANTS: Record<string, ImageVariantSpec> = {
  '/images/home-mural.webp': {
    avifSrcset: '/images/home-mural-760.avif 760w, /images/home-mural-1520.avif 1520w',
    webpSrcset: '/images/home-mural-760.webp 760w, /images/home-mural.webp 1520w',
    sizes: '(max-width: 760px) calc(100vw - 40px), 760px',
  },
  '/images/wormhole-dudu.webp': {
    avifSrcset: '/images/wormhole-dudu-760.avif 760w, /images/wormhole-dudu-960.avif 960w',
    webpSrcset: '/images/wormhole-dudu-760.webp 760w, /images/wormhole-dudu.webp 960w',
    sizes: '(max-width: 760px) calc(100vw - 40px), 760px',
  },
  '/images/photo/living-elsewhere-walk.webp': {
    avifSrcset: '/images/photo/living-elsewhere-walk.avif 880w',
    sizes: '(max-width: 640px) calc(100vw - 40px), 880px',
  },
  '/images/gallery/baiwangshan-01.webp': {
    avifSrcset: '/images/gallery/baiwangshan-01.avif 480w',
    sizes: '(max-width: 640px) 32vw, 280px',
  },
  '/images/gallery/baiwangshan-02.webp': {
    avifSrcset: '/images/gallery/baiwangshan-02.avif 480w',
    sizes: '(max-width: 640px) 32vw, 280px',
  },
  '/images/gallery/baiwangshan-03.webp': {
    avifSrcset: '/images/gallery/baiwangshan-03.avif 480w',
    sizes: '(max-width: 640px) 32vw, 280px',
  },
  '/images/media/poster-juror2.webp': {
    avifSrcset: '/images/media/poster-juror2.avif 1x',
  },
  '/images/media/poster-severance.webp': {
    avifSrcset: '/images/media/poster-severance.avif 1x',
  },
  '/images/media/cover-zhang-wang.webp': {
    avifSrcset: '/images/media/cover-zhang-wang.avif 1x',
  },
  '/images/media/album-guokeyu.webp': {
    avifSrcset: '/images/media/album-guokeyu.avif 1x',
  },
};

export function imageVariants(src?: string): ImageVariantSpec | null {
  if (!src) return null;
  return IMAGE_VARIANTS[src] || null;
}

/** Public macro outline of 《螺旋工具箱》 (2031 target, NO private drafts) */
export const SPIRAL_OUTLINE = [
  { part: '认识', chapters: ['第一章 · 认识你自己', '第二章 · 认识他人', '第三章 · 认识社会'] },
  { part: '方法', chapters: ['第四章 · 思考的工具', '第五章 · 选择的罗盘', '第六章 · 行动的方法'] },
  { part: '超越', chapters: ['第七章 · 审美的力量', '第八章 · 时间的引力', '第九章 · 创造自己的模型'] },
] as const;
