#!/usr/bin/env node
/**
 * Elizen 2027 (v3) — Site-Side Publish Companion
 * Watches src/content/{posts,fragments} (or runs once with --once),
 * validates frontmatter & local /images/... refs, then runs:
 *   npx astro check && pnpm build && npx pagefind --site dist
 *
 * Usage:
 *   node site/scripts/publish-watch.mjs --once
 *   node site/scripts/publish-watch.mjs          # watch mode
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, '..');
const CONTENT_DIRS = [
  path.join(SITE_DIR, 'src', 'content', 'posts'),
  path.join(SITE_DIR, 'src', 'content', 'fragments'),
];
const PUBLIC_DIR = path.join(SITE_DIR, 'public');
const ONCE = process.argv.includes('--once');

const VALID_KINDS = new Set(['essay', 'gallery', 'photo', 'note', 'link', 'media']);
const VALID_PRIVACY = new Set(['public-safe', 'conditional', 'keep-private']);

function now() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function listMarkdown(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listMarkdown(full));
    } else if (/\.(md|mdx)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function parseSimpleFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return { ok: false, error: 'missing YAML frontmatter block' };
  const fm = m[1];
  const fields = {};
  const imageRefs = [];

  for (const line of fm.split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
    if (kv) {
      const key = kv[1];
      let val = kv[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      fields[key] = val;
    }
    const imgMatch = line.match(/["']?(\/images\/[^\s"'`)]+)["']?/);
    if (imgMatch) {
      imageRefs.push(imgMatch[1]);
    }
  }

  // Also inspect markdown body for local /images/ refs and forbidden legacy host
  const body = raw.slice(m[0].length);
  for (const match of body.matchAll(/!\[[^\]]*\]\((\/images\/[^)\s]+)\)/g)) {
    imageRefs.push(match[1]);
  }
  const hasStaticLegacy = /static\.elizen\.me/i.test(raw);

  return { ok: true, fields, imageRefs: [...new Set(imageRefs)], hasStaticLegacy };
}

function validateAll() {
  const errors = [];
  let count = 0;

  for (const dir of CONTENT_DIRS) {
    const collection = path.basename(dir);
    for (const file of listMarkdown(dir)) {
      count += 1;
      const rel = path.relative(SITE_DIR, file);
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = parseSimpleFrontmatter(raw);
      if (!parsed.ok) {
        errors.push(`${rel}: ${parsed.error}`);
        continue;
      }
      const { fields, imageRefs, hasStaticLegacy } = parsed;
      if (hasStaticLegacy) {
        errors.push(`${rel}: forbidden legacy URL static.elizen.me`);
      }
      if (!fields.date) {
        errors.push(`${rel}: missing required 'date'`);
      }
      if (collection === 'posts' && !fields.title) {
        errors.push(`${rel}: missing required 'title' for posts`);
      }
      if (fields.kind && !VALID_KINDS.has(fields.kind)) {
        errors.push(`${rel}: invalid kind '${fields.kind}'`);
      }
      if (fields.privacy && !VALID_PRIVACY.has(fields.privacy)) {
        errors.push(`${rel}: invalid privacy '${fields.privacy}'`);
      }
      for (const ref of imageRefs) {
        const diskPath = path.join(PUBLIC_DIR, ref.replace(/^\//, ''));
        if (!fs.existsSync(diskPath)) {
          errors.push(`${rel}: missing local image ${ref}`);
        }
      }
    }
  }

  return { count, errors };
}

let building = false;
let pending = false;

function runPipeline(reason = 'manual') {
  if (building) {
    pending = true;
    return false;
  }
  building = true;
  console.log(`[${now()}] Checking content (${reason})...`);

  const { count, errors } = validateAll();
  if (errors.length > 0) {
    console.error(`[${now()}] Validation failed (${errors.length} error(s) across ${count} files):`);
    for (const err of errors) console.error(`  - ${err}`);
    building = false;
    return false;
  }
  console.log(`[${now()}] Content valid: ${count} entries (posts + fragments), 0 missing images.`);

  try {
    console.log(`[${now()}] Running npx astro check && pnpm build && npx pagefind --site dist ...`);
    execSync('npx astro check && pnpm build && npx pagefind --site dist', {
      cwd: SITE_DIR,
      stdio: 'inherit',
    });
    console.log(`[${now()}] Build + Pagefind index succeeded.`);
    return true;
  } catch (err) {
    console.error(`[${now()}] Pipeline failed:`, err.message);
    return false;
  } finally {
    building = false;
    if (pending) {
      pending = false;
      setTimeout(() => runPipeline('queued change'), 150);
    }
  }
}

if (ONCE) {
  const ok = runPipeline('--once');
  process.exit(ok ? 0 : 1);
}

console.log(`[${now()}] Watching:`);
for (const dir of CONTENT_DIRS) {
  console.log(`  - ${dir}`);
}

let timer = null;
for (const dir of CONTENT_DIRS) {
  if (!fs.existsSync(dir)) continue;
  fs.watch(dir, { recursive: true }, (eventType, filename) => {
    if (!filename || !/\.(md|mdx)$/i.test(filename)) return;
    clearTimeout(timer);
    timer = setTimeout(() => runPipeline(`${eventType}: ${filename}`), 400);
  });
}

console.log(`[${now()}] Ready. Press Ctrl+C to stop.`);
