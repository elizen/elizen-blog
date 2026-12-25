import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const privacySchema = z
  .enum(['public-safe', 'conditional', 'keep-private'])
  .default('public-safe');

// Backwards-compatible optional sidenote schema (not rendered as cluttered margin notes in v2).
const sidenoteSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  text: z.string(),
});

// Echo entry supports either a bare slug string or an object with a quiet resonance note.
const echoSchema = z.union([
  z.string(),
  z.object({
    slug: z.string(),
    reason: z.string().optional(),
  }),
]);

// Six native post kinds for the unified homepage stream (v2.5).
const kindSchema = z.enum(['essay', 'gallery', 'photo', 'note', 'link', 'media']);

const imageItemSchema = z.object({
  src: z.string(),
  alt: z.string(),
});

const mediaTypeSchema = z.enum(['film', 'music', 'book']);

// 1. 博文长文与独立条目 (src/content/posts)
const posts = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx}', '!**/._*'], base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    colophonDate: z.string().optional(),
    slug: z.string().optional(),
    permalink: z.string().optional(),
    legacyPath: z.string().optional(),
    source: z.string().optional(),
    description: z.string().default(''),
    tags: z.array(z.string()).default([]),
    theme: z
      .enum([
        'thinking-ai',
        'reading',
        'digital-craft',
        'life-observation',
        'family-light',
        'film-music',
        'annual-review',
        'other',
      ])
      .optional(),
    kind: kindSchema.optional(),
    images: z.array(imageItemSchema).optional(),
    linkUrl: z.string().url().optional(),
    linkDomain: z.string().optional(),
    mediaType: mediaTypeSchema.optional(),
    mediaCreator: z.string().optional(),
    mediaTitle: z.string().optional(),
    mediaUrl: z.string().url().optional(),
    mediaPoster: z.string().optional(),
    mediaPosterAlt: z.string().optional(),
    echoes: z.array(echoSchema).default([]),
    sidenotes: z.array(sidenoteSchema).optional().default([]),
    cover: z.string().optional(),
    coverAlt: z.string().optional(),
    coverCaption: z.string().optional(),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    privacy: privacySchema,
  }),
});

// 2. 《叁拾一周》通讯 (src/content/newsletter)
const newsletter = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx}', '!**/._*'], base: './src/content/newsletter' }),
  schema: z.object({
    issue: z.number().int().nonnegative(),
    title: z.string(),
    date: z.coerce.date(),
    slug: z.string().optional(),
    permalink: z.string().optional(),
    legacyPath: z.string().optional(),
    source: z.string().optional(),
    summary: z.string().default(''),
    recurringThemes: z.array(z.string()).default([]),
    echoes: z.array(echoSchema).default([]),
    sidenotes: z.array(sidenoteSchema).optional().default([]),
    draft: z.boolean().default(false),
    privacy: privacySchema,
  }),
});

// 3. 札记、摄影、链接与书影音短笺 (src/content/fragments)
const fragments = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx}', '!**/._*'], base: './src/content/fragments' }),
  schema: z.object({
    id: z.string().optional(),
    title: z.string().optional(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    kind: kindSchema.optional(),
    images: z.array(imageItemSchema).optional(),
    linkUrl: z.string().url().optional(),
    linkDomain: z.string().optional(),
    mediaType: mediaTypeSchema.optional(),
    mediaCreator: z.string().optional(),
    mediaTitle: z.string().optional(),
    mediaUrl: z.string().url().optional(),
    mediaPoster: z.string().optional(),
    mediaPosterAlt: z.string().optional(),
    source: z.string().optional(),
    sourceTitle: z.string().optional(),
    sourceUrl: z.string().url().optional(),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    featured: z.boolean().default(false),
    privacy: privacySchema,
  }),
});

// 4. 书籍与策展书目 (src/content/books)
const books = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx,json,yaml,yml}', '!**/._*'], base: './src/content/books' }),
  schema: z.object({
    id: z.string().optional(),
    title: z.string(),
    author: z.string(),
    category: z.string().default('文学'),
    source: z.enum(['curated', 'douban']).default('curated'),
    status: z.enum(['read', 'reading', 'want', 'curated']).default('curated'),
    readDate: z.coerce.date().optional(),
    year: z.number().int().min(1000).max(2035).optional(),
    rating: z.number().min(0).max(5).optional(),
    cover: z.string().optional(),
    note: z.string().default(''),
    relatedPosts: z.array(z.string()).default([]),
    doubanUrl: z.string().url().optional(),
    provenance: z.string().optional(),
    featured: z.boolean().default(false),
    privacy: privacySchema,
  }),
});

// 5. 电影与馆藏片单 (src/content/films)
const films = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx,json,yaml,yml}', '!**/._*'], base: './src/content/films' }),
  schema: z.object({
    id: z.string().optional(),
    title: z.string(),
    originalTitle: z.string().optional(),
    year: z.number().int().min(1895).max(2035),
    director: z.string(),
    collection: z.enum(['screening-room', 'douban']).default('douban'),
    act: z.string().optional(),
    watchedDate: z.coerce.date().optional(),
    rating: z.number().min(0).max(5).optional(),
    runtime: z.string().optional(),
    poster: z.string().optional(),
    quote: z.string().optional(),
    note: z.string().default(''),
    relatedPosts: z.array(z.string()).default([]),
    doubanUrl: z.string().url().optional(),
    provenance: z.string().optional(),
    featured: z.boolean().default(false),
    privacy: privacySchema,
  }),
});

// 6. 孩童 · 嘟嘟小记 (src/content/kids)
const kids = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx}', '!**/._*'], base: './src/content/kids' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date().optional(),
    period: z.string().optional(),
    order: z.number().int().default(0),
    source: z.string().optional(),
    legacyPath: z.string().optional(),
    privacy: privacySchema,
  }),
});

// 7. 造物与长期计划 (src/content/projects)
const projects = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx,json,yaml,yml}', '!**/._*'], base: './src/content/projects' }),
  schema: z.object({
    id: z.string().optional(),
    title: z.string(),
    tagline: z.string(),
    timeframe: z.string(),
    status: z.enum(['active', 'archived', 'long-term-wip', 'companion-site']),
    summary: z.string(),
    href: z.string().optional(),
    repoUrl: z.string().url().optional(),
    cover: z.string().optional(),
    accentColor: z.string().optional(),
    provenance: z.string().optional(),
    order: z.number().int().default(100),
    privacy: privacySchema,
  }),
});

export const collections = {
  posts,
  newsletter,
  fragments,
  books,
  films,
  kids,
  projects,
};
