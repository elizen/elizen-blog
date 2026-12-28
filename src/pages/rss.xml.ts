import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { SITE_META, isPublicEntry, postUrl, newsletterUrl, formatIssue, plainExcerpt } from '../lib/site';

export async function GET(context: APIContext) {
  const posts = (await getCollection('posts')).filter(isPublicEntry);
  const nls = (await getCollection('newsletter')).filter(isPublicEntry);
  const items = [
    ...posts.map((p) => ({ title: p.data.title, pubDate: p.data.date, description: p.data.description || plainExcerpt(p.body || '', 180), link: postUrl(p), categories: p.data.tags })),
    ...nls.map((n) => ({ title: `${formatIssue(n.data.issue)} · ${n.data.title}`, pubDate: n.data.date, description: n.data.summary || plainExcerpt(n.body || '', 180), link: newsletterUrl(n), categories: ['叁拾一周', ...n.data.recurringThemes] })),
  ].sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime()).slice(0, 50);
  return rss({
    title: `${SITE_META.title} — ${SITE_META.tagline}`,
    description: SITE_META.description,
    site: context.site || SITE_META.url,
    items,
    customData: `<language>${SITE_META.lang}</language>\n<follow_challenge><feedId>${SITE_META.followFeedId}</feedId><userId>${SITE_META.followUserId}</userId></follow_challenge>`,
  });
}
