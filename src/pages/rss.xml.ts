import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import {
  SITE_META,
  isPublicEntry,
  postUrl,
  newsletterUrl,
  formatIssue,
  plainExcerpt,
} from '../lib/site';

export async function GET(context: APIContext) {
  const posts = (await getCollection('posts')).filter(isPublicEntry);
  const newsletters = (await getCollection('newsletter')).filter(isPublicEntry);

  const items = [
    ...posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.description || plainExcerpt(post.body || '', 180),
      link: postUrl(post),
      categories: post.data.tags,
    })),
    ...newsletters.map((issue) => ({
      title: `${formatIssue(issue.data.issue)} · ${issue.data.title}`,
      pubDate: issue.data.date,
      description: issue.data.summary || plainExcerpt(issue.body || '', 180),
      link: newsletterUrl(issue),
      categories: ['叁拾一周', ...issue.data.recurringThemes],
    })),
  ]
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime())
    .slice(0, 50);

  return rss({
    title: `${SITE_META.title} — ${SITE_META.tagline}`,
    description: SITE_META.description,
    site: context.site || SITE_META.url,
    items,
    customData: [
      `<language>${SITE_META.lang}</language>`,
      `<follow_challenge><feedId>${SITE_META.followFeedId}</feedId><userId>${SITE_META.followUserId}</userId></follow_challenge>`,
    ].join('\n'),
  });
}
