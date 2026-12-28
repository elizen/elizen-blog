import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { isPublicEntry, postUrl, newsletterUrl, formatDotDate, formatIssue, plainExcerpt } from '../lib/site';

export const GET: APIRoute = async () => {
  const [posts, nls, frags, books, films, kids, projects] = await Promise.all([
    getCollection('posts'), getCollection('newsletter'), getCollection('fragments'),
    getCollection('books'), getCollection('films'), getCollection('kids'), getCollection('projects'),
  ]);
  const items = [
    ...posts.filter(isPublicEntry).map((p) => ({ title: p.data.title, url: postUrl(p), date: formatDotDate(p.data.date), section: '文字', excerpt: p.data.description || plainExcerpt(p.body || '', 120) })),
    ...nls.filter(isPublicEntry).map((n) => ({ title: `${formatIssue(n.data.issue)} · ${n.data.title}`, url: newsletterUrl(n), date: formatDotDate(n.data.date), section: '通讯', excerpt: n.data.summary || plainExcerpt(n.body || '', 120) })),
    ...frags.filter(isPublicEntry).map((f) => ({ title: `札记 · ${formatDotDate(f.data.date)}`, url: '/fragments/', date: formatDotDate(f.data.date), section: '札记', excerpt: plainExcerpt(f.body || '', 120) })),
    ...books.filter(isPublicEntry).map((b) => ({ title: `《${b.data.title}》 — ${b.data.author}`, url: '/shelf/#books', date: b.data.year ? String(b.data.year) : '', section: '书目', excerpt: b.data.note || b.data.category })),
    ...films.filter(isPublicEntry).map((f) => ({ title: `${f.data.title}${f.data.originalTitle ? ` (${f.data.originalTitle})` : ''}`, url: '/shelf/#films', date: String(f.data.year), section: '光影', excerpt: `${f.data.director} · ${f.data.note || f.data.quote || ''}` })),
    ...kids.filter(isPublicEntry).map((k) => ({ title: k.data.title, url: '/kids/', date: k.data.period || '', section: '孩童', excerpt: plainExcerpt(k.body || '', 100) })),
    ...projects.filter(isPublicEntry).map((p) => ({ title: p.data.title, url: '/works/', date: p.data.timeframe, section: '造物', excerpt: `${p.data.tagline} ${p.data.summary}` })),
  ];
  return new Response(JSON.stringify(items), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
};
