import type { CollectionEntry } from 'astro:content';

export const SITE_META = {
  title: 'Elizen',
  tagline: '文字留下来，生活才有回声。',
  description: '这里记录阅读、电影、工作，以及一个家庭在时间里的缓慢变化。',
  url: 'https://elizen.me',
  lang: 'zh-CN',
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

export const isPublicEntry = (e: { data: { draft?: boolean; privacy?: string } }): boolean =>
  !e.data.draft && (!e.data.privacy || e.data.privacy === 'public-safe');

export const cleanSlug = (e: { id: string; data?: { slug?: string } | Record<string, unknown> }): string => {
  const s = e.data && typeof e.data === 'object' && 'slug' in e.data && typeof e.data.slug === 'string' ? e.data.slug : e.id;
  return s.replace(/\.(md|mdx|json|yaml|yml)$/i, '').replace(/\/index$/i, '').replace(/^\/+|\/+$/g, '');
};

export const postUrl = (e: CollectionEntry<'posts'>): string =>
  e.data.permalink
    ? `/${e.data.permalink.replace(/^\/+|\/+$/g, '')}/`
    : `/posts/${e.data.date.getUTCFullYear()}/${String(e.data.date.getUTCMonth() + 1).padStart(2, '0')}/${cleanSlug(e)}/`;

export const postRouteParam = (e: CollectionEntry<'posts'>): string => postUrl(e).replace(/^\/posts\/|\/+$/g, '');
export const newsletterSlug = (e: CollectionEntry<'newsletter'>): string => `no-${String(e.data.issue).padStart(2, '0')}`;
export const newsletterRouteParam = (e: CollectionEntry<'newsletter'>): string =>
  e.data.permalink ? e.data.permalink.replace(/^\/newsletter\/|\/+$/g, '') : newsletterSlug(e);
export const newsletterUrl = (e: CollectionEntry<'newsletter'>): string => `/newsletter/${newsletterRouteParam(e)}/`;
export const formatIssue = (n: number): string => `No.${String(n).padStart(2, '0')}`;
export const formatMonthDay = (d: Date): string =>
  `${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`;
export const formatDotDate = (d: Date): string => `${d.getUTCFullYear()}.${formatMonthDay(d)}`;
export const formatZhDate = (d: Date): string => `${d.getUTCFullYear()} 年 ${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`;
export const mediaLabel = (t?: 'film' | 'music' | 'book'): string => (t === 'music' ? '听歌' : t === 'book' ? '读过' : '观影');

export function filterBucket(theme?: string): 'thinking' | 'reading' | 'life' | 'tools' {
  if (theme === 'thinking-ai') return 'thinking';
  if (theme === 'reading' || theme === 'film-music') return 'reading';
  return theme === 'digital-craft' ? 'tools' : 'life';
}

export function estimateReading(text: string): { wordCount: number; minutes: number } {
  const s = text.replace(/```[\s\S]*?```|`[^`]*`|<[^>]+>|[#>*_~\-[\]()!]/g, ' ');
  const cjk = (s.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const latin = (s.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').match(/[A-Za-z0-9']+/g) || []).length;
  const wordCount = cjk + latin;
  return { wordCount, minutes: Math.max(1, Math.round(wordCount / 360)) };
}

export function plainExcerpt(text: string, maxLen = 100): string {
  const clean = text
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)|!\[[^\]]*\]\[[^\]]*\]/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)|\[([^\]]+)\]\[[^\]]*\]/g, (_, a, b) => a ?? b ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/[#>*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length <= maxLen ? clean : clean.slice(0, maxLen).trim() + '…';
}

export type StreamKind = 'essay' | 'gallery' | 'photo' | 'note' | 'link' | 'media';
export interface StreamCandidate {
  id: string;
  kind: StreamKind;
  date: Date;
  mediaType?: 'film' | 'music' | 'book';
}

/** Always surface the newest 6 items strictly by date descending, then backfill kinds up to maxItems. */
export function selectHomeStream<T extends StreamCandidate>(items: T[], maxItems = 14): T[] {
  const sorted = [...items].sort((a, b) => b.date.getTime() - a.date.getTime());
  const picked = new Set<string>();
  const add = (x?: T) => { if (x && picked.size < maxItems) picked.add(x.id); };
  for (const x of sorted.slice(0, 6)) add(x);
  for (const k of ['essay', 'gallery', 'photo', 'note', 'link', 'media'] as const) {
    if (k === 'media') {
      for (const mt of ['film', 'book', 'music'] as const) {
        if (!sorted.some((i) => picked.has(i.id) && i.kind === 'media' && i.mediaType === mt)) {
          add(sorted.find((i) => !picked.has(i.id) && i.kind === 'media' && i.mediaType === mt));
        }
      }
    } else if (!sorted.some((i) => picked.has(i.id) && i.kind === k)) {
      add(sorted.find((i) => !picked.has(i.id) && i.kind === k));
    }
  }
  for (const x of sorted) add(x);
  return sorted.filter((i) => picked.has(i.id));
}

export type EchoInput = string | { slug: string; reason?: string };
export interface ResolvedEcho { title: string; url: string; year: string; date: string; reason?: string; kind: 'post' | 'newsletter'; }

export function resolveEchoes(
  echoItems: EchoInput[],
  posts: CollectionEntry<'posts'>[],
  newsletters: CollectionEntry<'newsletter'>[],
): ResolvedEcho[] {
  const postMap = new Map<string, CollectionEntry<'posts'>>();
  for (const p of posts) {
    if (!isPublicEntry(p)) continue;
    postMap.set(cleanSlug(p), p);
    postMap.set(p.id, p);
    if (p.data.legacyPath) postMap.set(p.data.legacyPath.replace(/^\/+|\/+$/g, ''), p);
  }
  const nlMap = new Map<string, CollectionEntry<'newsletter'>>();
  for (const n of newsletters) {
    if (!isPublicEntry(n)) continue;
    nlMap.set(newsletterSlug(n), n);
    nlMap.set(`no-${n.data.issue}`, n);
    nlMap.set(String(n.data.issue), n);
    nlMap.set(n.id, n);
  }
  const out: ResolvedEcho[] = [];
  const seen = new Set<string>();
  for (const item of echoItems) {
    const raw = typeof item === 'string' ? item : item.slug;
    const reason = typeof item === 'string' ? undefined : item.reason;
    const key = raw.replace(/^\/+|\/+$/g, '').replace(/\.(md|mdx)$/i, '');
    const post = postMap.get(key) || postMap.get(key.split('/').pop() || '');
    if (post) {
      const url = postUrl(post);
      if (!seen.has(url)) { seen.add(url); out.push({ title: post.data.title, url, year: String(post.data.date.getUTCFullYear()), date: formatDotDate(post.data.date), reason, kind: 'post' }); }
      continue;
    }
    const nl = nlMap.get(key) || nlMap.get(key.toLowerCase());
    if (nl) {
      const url = newsletterUrl(nl);
      if (!seen.has(url)) { seen.add(url); out.push({ title: `${formatIssue(nl.data.issue)} · ${nl.data.title}`, url, year: String(nl.data.date.getUTCFullYear()), date: formatDotDate(nl.data.date), reason, kind: 'newsletter' }); }
    }
  }
  return out;
}

export interface ImageSpec { w: number; h: number; avif?: string; webp?: string; sizes?: string; }
const MEDIA_IMAGES: Record<string, ImageSpec> = {
  '/images/home-mural.webp': { w: 1520, h: 612, avif: '/images/home-mural-760.avif 760w, /images/home-mural-1520.avif 1520w', webp: '/images/home-mural-760.webp 760w, /images/home-mural.webp 1520w', sizes: '(max-width: 760px) calc(100vw - 40px), 760px' },
  '/images/home-mural.jpg': { w: 1200, h: 483 },
  '/images/wormhole-dudu.webp': { w: 960, h: 1280, avif: '/images/wormhole-dudu-760.avif 760w, /images/wormhole-dudu-960.avif 960w', webp: '/images/wormhole-dudu-760.webp 760w, /images/wormhole-dudu.webp 960w', sizes: '(max-width: 760px) calc(100vw - 40px), 760px' },
  '/images/photo/living-elsewhere-walk.webp': { w: 960, h: 640, avif: '/images/photo/living-elsewhere-walk.avif 880w', sizes: '(max-width: 640px) calc(100vw - 40px), 880px' },
  '/images/gallery/baiwangshan-01.webp': { w: 960, h: 640, avif: '/images/gallery/baiwangshan-01.avif 480w', sizes: '(max-width: 640px) 32vw, 280px' },
  '/images/gallery/baiwangshan-02.webp': { w: 960, h: 640, avif: '/images/gallery/baiwangshan-02.avif 480w', sizes: '(max-width: 640px) 32vw, 280px' },
  '/images/gallery/baiwangshan-03.webp': { w: 720, h: 1080, avif: '/images/gallery/baiwangshan-03.avif 480w', sizes: '(max-width: 640px) 32vw, 280px' },
  '/images/media/poster-juror2.webp': { w: 259, h: 393, avif: '/images/media/poster-juror2.avif 1x' },
  '/images/media/poster-severance.webp': { w: 480, h: 720, avif: '/images/media/poster-severance.avif 1x' },
  '/images/media/cover-zhang-wang.webp': { w: 480, h: 704, avif: '/images/media/cover-zhang-wang.avif 1x' },
  '/images/media/album-guokeyu.webp': { w: 512, h: 512, avif: '/images/media/album-guokeyu.avif 1x' },
};

export const imageSpec = (src?: string): ImageSpec | null => (src ? MEDIA_IMAGES[src] || null : null);

export const SPIRAL_OUTLINE = [
  { part: '认识', chapters: ['第一章 · 认识你自己', '第二章 · 认识他人', '第三章 · 认识社会'] },
  { part: '方法', chapters: ['第四章 · 思考的工具', '第五章 · 选择的罗盘', '第六章 · 行动的方法'] },
  { part: '超越', chapters: ['第七章 · 审美的力量', '第八章 · 时间的引力', '第九章 · 创造自己的模型'] },
] as const;
