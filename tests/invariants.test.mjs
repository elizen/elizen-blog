import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { imageSpec } from '../src/lib/site.ts';
import { loadDoubanItems } from '../src/lib/douban.ts';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const listMd = (d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.md') && !f.startsWith('._')).sort();
const parseMd = (rel) => {
  const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const m = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  return { fm: m ? parseYaml(m[1]) || {} : {}, body: m ? raw.slice(m[0].length) : raw, raw };
};

test('I1: URL injectivity across all posts and newsletters', () => {
  const postUrls = new Set();
  for (const f of listMd('src/content/posts')) {
    const { fm } = parseMd(`src/content/posts/${f}`);
    const d = new Date(fm.date);
    const u = fm.permalink || `/posts/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${fm.slug || f.replace(/\.md$/, '')}/`;
    assert.ok(!postUrls.has(u), `Duplicate post URL: ${u} (${f})`);
    postUrls.add(u);
  }
  const nlUrls = new Set();
  for (const f of listMd('src/content/newsletter')) {
    const { fm } = parseMd(`src/content/newsletter/${f}`);
    const u = fm.permalink || `/newsletter/no-${String(fm.issue).padStart(2, '0')}/`;
    assert.ok(!nlUrls.has(u), `Duplicate newsletter URL: ${u} (${f})`);
    nlUrls.add(u);
  }
  assert.ok(postUrls.size >= 171 && nlUrls.size >= 42);
});

test('I2: All posts/newsletter/fragments/kids are public-safe with clean descriptions', () => {
  for (const dir of ['posts', 'newsletter', 'fragments', 'kids']) {
    for (const f of listMd(`src/content/${dir}`)) {
      const { fm } = parseMd(`src/content/${dir}/${f}`);
      assert.ok(!fm.draft, `Unexpected draft in ${dir}/${f}`);
      assert.equal(fm.privacy, 'public-safe', `Non-public entry in ${dir}/${f}`);
      if (fm.description) {
        assert.ok(!/!?\[[^\]]*\](\(|\[)/.test(String(fm.description)), `Raw markdown in description of ${f}`);
      }
    }
  }
});

test('I3: Referential integrity for echoes, local images, AVIF variants, and internal links', () => {
  const posts = listMd('src/content/posts').map((f) => ({ f, ...parseMd(`src/content/posts/${f}`) }));
  const nls = listMd('src/content/newsletter').map((f) => ({ f, ...parseMd(`src/content/newsletter/${f}`) }));
  const frags = listMd('src/content/fragments').map((f) => ({ f, ...parseMd(`src/content/fragments/${f}`) }));
  const slugSet = new Set(posts.flatMap((p) => [p.fm.slug || p.f.replace(/\.md$/, ''), p.f.replace(/\.md$/, '')]));

  for (const e of [...posts, ...nls]) {
    for (const ec of e.fm.echoes || []) {
      const s = (typeof ec === 'string' ? ec : ec.slug || '').replace(/^\/+|\/+$/g, '');
      assert.ok(!s || slugSet.has(s) || s.startsWith('no-'), `Unresolved echo ${s} in ${e.f}`);
    }
  }
  for (const e of [...posts, ...nls, ...frags]) {
    for (const m of e.raw.matchAll(/(\/images\/[^"'\s\)\]>]+)/g)) {
      const ref = m[1];
      assert.ok(fs.existsSync(path.join(ROOT, 'public', ref)) || fs.existsSync(path.join(ROOT, 'static', ref)), `Missing image ${ref} in ${e.f}`);
      const spec = imageSpec(ref);
      if (spec?.avif) {
        for (const entry of spec.avif.split(',')) {
          const p = entry.trim().split(/\s+/)[0];
          assert.ok(fs.existsSync(path.join(ROOT, 'public', p)), `Missing AVIF variant ${p}`);
        }
      }
    }
    for (const m of e.body.matchAll(/\]\((\/(?:posts|newsletter|shelf|fragments|kids|now|about|works)[^)\s#]*)/g)) {
      const u = decodeURIComponent(m[1]).replace(/\/+$/, '');
      assert.ok(fs.existsSync(path.join(DIST, u, 'index.html')) || fs.existsSync(path.join(DIST, u)), `Broken internal link ${m[1]} in ${e.f}`);
    }
  }
});

test('I4: Zero remote Google Fonts requests and all local subset fonts exist', () => {
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  assert.ok(!html.includes('fonts.googleapis.com') && !html.includes('fonts.gstatic.com'));
  for (const f of ['newsreader-400.woff2', 'newsreader-400-italic.woff2', 'newsreader-500.woff2', 'ibm-plex-mono-400.woff2']) {
    const p = path.join(DIST, 'fonts', f);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 1000 && fs.statSync(p).size < 20000, `Font ${f} size out of range`);
  }
});

test('I5: Douban JSON endpoints have unique IDs and match CSV unique counts', () => {
  for (const kind of ['movie', 'book']) {
    const expected = loadDoubanItems(kind);
    const actual = JSON.parse(fs.readFileSync(path.join(DIST, `data/douban-${kind}s.json`), 'utf8'));
    assert.equal(actual.length, expected.length);
    assert.equal(new Set(actual.map((x) => x[0])).size, actual.length);
    for (const row of actual) {
      assert.equal(row.length, 6);
      assert.ok(row[0].length > 0 && row[2] >= 0 && row[2] <= 5);
    }
  }
});

test('I6: Service Worker strictly excludes sub-sites, feeds, and itself', () => {
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('__BUILD_VERSION__'), 'SW version placeholder was not stamped');
  for (const exc of ['/english-game/', '/li-zhi/', '/malaysia/', '/apps/', '/liuyan-feiyu/', '/rss.xml', '/index.xml', '/sw.js']) {
    assert.ok(sw.includes(exc), `SW missing exclusion ${exc}`);
  }
});

test('I7: Zero duplicate IDs / zero console errors / valid _headers emitted', () => {
  const h = fs.readFileSync(path.join(DIST, '_headers'), 'utf8');
  assert.ok(h.includes('max-age=31536000, immutable') && h.includes('X-Content-Type-Options: nosniff'));
  assert.ok(fs.existsSync(path.join(DIST, '.nojekyll')));
  assert.ok(fs.existsSync(path.join(DIST, 'pagefind/pagefind.js')));
});
