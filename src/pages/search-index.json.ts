import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import {
  isPublicEntry,
  postUrl,
  newsletterUrl,
  formatDotDate,
  formatIssue,
  plainExcerpt,
} from '../lib/site';

export const GET: APIRoute = async () => {
  const posts = (await getCollection('posts')).filter(isPublicEntry);
  const newsletters = (await getCollection('newsletter')).filter(isPublicEntry);
  const fragments = (await getCollection('fragments')).filter(isPublicEntry);
  const books = (await getCollection('books')).filter(isPublicEntry);
  const films = (await getCollection('films')).filter(isPublicEntry);
  const kids = (await getCollection('kids')).filter(isPublicEntry);
  const projects = (await getCollection('projects')).filter(isPublicEntry);

  const items = [
    ...posts.map((p) => ({
      title: p.data.title,
      url: postUrl(p),
      date: formatDotDate(p.data.date),
      section: '文字',
      excerpt: p.data.description || plainExcerpt(p.body || '', 120),
    })),
    ...newsletters.map((n) => ({
      title: `${formatIssue(n.data.issue)} · ${n.data.title}`,
      url: newsletterUrl(n),
      date: formatDotDate(n.data.date),
      section: '通讯',
      excerpt: n.data.summary || plainExcerpt(n.body || '', 120),
    })),
    ...fragments.map((f) => ({
      title: `札记 · ${formatDotDate(f.data.date)}`,
      url: '/fragments/',
      date: formatDotDate(f.data.date),
      section: '札记',
      excerpt: plainExcerpt(f.body || '', 120),
    })),
    ...books.map((b) => ({
      title: `《${b.data.title}》 — ${b.data.author}`,
      url: '/shelf/#books',
      date: b.data.year ? String(b.data.year) : '',
      section: '书目',
      excerpt: b.data.note || b.data.category,
    })),
    ...films.map((f) => ({
      title: `${f.data.title}${f.data.originalTitle ? ` (${f.data.originalTitle})` : ''}`,
      url: '/shelf/#films',
      date: String(f.data.year),
      section: '光影',
      excerpt: `${f.data.director} · ${f.data.note || f.data.quote || ''}`,
    })),
    ...kids.map((k) => ({
      title: k.data.title,
      url: '/kids/',
      date: k.data.period || '',
      section: '孩童',
      excerpt: plainExcerpt(k.body || '', 100),
    })),
    ...projects.map((p) => ({
      title: p.data.title,
      url: '/works/',
      date: p.data.timeframe,
      section: '造物',
      excerpt: `${p.data.tagline} ${p.data.summary}`,
    })),
  ];

  return new Response(JSON.stringify(items), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
