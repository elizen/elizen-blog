import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const privacy = z.enum(['public-safe', 'conditional', 'keep-private']).default('public-safe');
const echo = z.union([z.string(), z.object({ slug: z.string(), reason: z.string().optional() })]);
const sidenote = z.object({ id: z.string(), label: z.string().optional(), text: z.string() });
const kind = z.enum(['essay', 'gallery', 'photo', 'note', 'link', 'media']);
const mediaType = z.enum(['film', 'music', 'book']);
const imageItem = z.object({ src: z.string(), alt: z.string() });
const loader = (base: string, ext = 'md') =>
  glob({ pattern: [ext.includes(',') ? `**/*.{${ext}}` : `**/*.${ext}`, '!**/._*'], base });

const mediaFields = {
  kind: kind.optional(),
  images: z.array(imageItem).optional(),
  linkUrl: z.string().url().optional(),
  linkDomain: z.string().optional(),
  mediaType: mediaType.optional(),
  mediaCreator: z.string().optional(),
  mediaTitle: z.string().optional(),
  mediaUrl: z.string().url().optional(),
  mediaPoster: z.string().optional(),
  mediaPosterAlt: z.string().optional(),
};

export const collections = {
  posts: defineCollection({
    loader: loader('./src/content/posts'),
    schema: z.object({
      title: z.string(), date: z.coerce.date(), updated: z.coerce.date().optional(),
      colophonDate: z.string().optional(), slug: z.string().optional(), permalink: z.string().optional(),
      legacyPath: z.string().optional(), source: z.string().optional(), description: z.string().default(''),
      tags: z.array(z.string()).default([]),
      theme: z.enum(['thinking-ai', 'reading', 'digital-craft', 'life-observation', 'family-light', 'film-music', 'annual-review', 'other']).optional(),
      ...mediaFields,
      echoes: z.array(echo).default([]), sidenotes: z.array(sidenote).optional().default([]),
      cover: z.string().optional(), coverAlt: z.string().optional(), coverCaption: z.string().optional(),
      featured: z.boolean().default(false), draft: z.boolean().default(false), privacy,
    }),
  }),
  newsletter: defineCollection({
    loader: loader('./src/content/newsletter'),
    schema: z.object({
      issue: z.number().int().nonnegative(), title: z.string(), date: z.coerce.date(),
      slug: z.string().optional(), permalink: z.string().optional(), legacyPath: z.string().optional(),
      source: z.string().optional(), summary: z.string().default(''), recurringThemes: z.array(z.string()).default([]),
      echoes: z.array(echo).default([]), sidenotes: z.array(sidenote).optional().default([]),
      draft: z.boolean().default(false), privacy,
    }),
  }),
  fragments: defineCollection({
    loader: loader('./src/content/fragments'),
    schema: z.object({
      id: z.string().optional(), title: z.string().optional(), date: z.coerce.date(),
      tags: z.array(z.string()).default([]), ...mediaFields,
      source: z.string().optional(), sourceTitle: z.string().optional(), sourceUrl: z.string().url().optional(),
      image: z.string().optional(), imageAlt: z.string().optional(), featured: z.boolean().default(false), privacy,
    }),
  }),
  books: defineCollection({
    loader: loader('./src/content/books', 'md,json,yaml,yml'),
    schema: z.object({
      id: z.string().optional(), title: z.string(), author: z.string(), category: z.string().default('文学'),
      source: z.enum(['curated', 'douban']).default('curated'), status: z.enum(['read', 'reading', 'want', 'curated']).default('curated'),
      readDate: z.coerce.date().optional(), year: z.number().int().min(1000).max(2035).optional(), rating: z.number().min(0).max(5).optional(),
      cover: z.string().optional(), note: z.string().default(''), relatedPosts: z.array(z.string()).default([]),
      doubanUrl: z.string().url().optional(), provenance: z.string().optional(), featured: z.boolean().default(false), privacy,
    }),
  }),
  films: defineCollection({
    loader: loader('./src/content/films', 'md,json,yaml,yml'),
    schema: z.object({
      id: z.string().optional(), title: z.string(), originalTitle: z.string().optional(),
      year: z.number().int().min(1895).max(2035), director: z.string(), collection: z.enum(['screening-room', 'douban']).default('douban'),
      act: z.string().optional(), watchedDate: z.coerce.date().optional(), rating: z.number().min(0).max(5).optional(),
      runtime: z.string().optional(), poster: z.string().optional(), quote: z.string().optional(), note: z.string().default(''),
      relatedPosts: z.array(z.string()).default([]), doubanUrl: z.string().url().optional(), provenance: z.string().optional(),
      featured: z.boolean().default(false), privacy,
    }),
  }),
  kids: defineCollection({
    loader: loader('./src/content/kids'),
    schema: z.object({
      title: z.string(), date: z.coerce.date().optional(), period: z.string().optional(),
      order: z.number().int().default(0), source: z.string().optional(), legacyPath: z.string().optional(), privacy,
    }),
  }),
  projects: defineCollection({
    loader: loader('./src/content/projects', 'md,json,yaml,yml'),
    schema: z.object({
      id: z.string().optional(), title: z.string(), tagline: z.string(), timeframe: z.string(),
      status: z.enum(['active', 'archived', 'long-term-wip', 'companion-site']), summary: z.string(),
      href: z.string().optional(), repoUrl: z.string().url().optional(), cover: z.string().optional(),
      accentColor: z.string().optional(), provenance: z.string().optional(), order: z.number().int().default(100), privacy,
    }),
  }),
};
