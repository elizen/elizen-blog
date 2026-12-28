import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import {
  isPublicEntry,
  postUrl,
  postRouteParam,
  newsletterUrl,
  newsletterRouteParam,
  plainExcerpt,
  selectHomeStream,
  resolveEchoes,
} from '../src/lib/site.ts';
import { parseCsv, loadDoubanItems } from '../src/lib/douban.ts';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const css = fs.readFileSync(path.join(ROOT, 'src/styles/site.css'), 'utf8');

// Deterministic Mulberry32 PRNG for reproducible property tests
function rng(seed = 20261228) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const ITER = 200;

test('P1: ElizenCJKDash precedes Newsreader and covers em-dash/ellipsis', () => {
  const dashIdx = css.indexOf("font-family: 'ElizenCJKDash'");
  const serifLine = css.match(/--font-serif:\s*([^;]+);/)?.[1] || '';
  assert.ok(dashIdx >= 0, 'ElizenCJKDash @font-face missing');
  assert.ok(serifLine.indexOf('ElizenCJKDash') >= 0, 'ElizenCJKDash missing from --font-serif');
  assert.ok(serifLine.indexOf('ElizenCJKDash') < serifLine.indexOf('Newsreader'), 'ElizenCJKDash must precede Newsreader');
  const faceBlock = css.slice(dashIdx, css.indexOf('}', dashIdx));
  for (const cp of ['U+2014', 'U+2015', 'U+2026']) assert.ok(faceBlock.includes(cp), `Missing ${cp}`);
});

test('P2: route bijection for posts & newsletters (200 fuzzed + rest routes)', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'src/pages/posts/[...slug].astro')));
  assert.ok(fs.existsSync(path.join(ROOT, 'src/pages/newsletter/[...slug].astro')));
  const r = rng(102);
  for (let i = 0; i < ITER; i++) {
    const y = 2018 + Math.floor(r() * 10);
    const m = String(1 + Math.floor(r() * 12)).padStart(2, '0');
    const slug = `item-${i}-${Math.floor(r() * 999)}`;
    const hasPerm = r() > 0.4;
    const post = { id: slug, data: { date: new Date(`${y}-${m}-15`), slug, permalink: hasPerm ? `/posts/${y}/${m}/custom-${i}/` : undefined } };
    assert.equal(postUrl(post), `/posts/${postRouteParam(post)}/`);
    assert.ok(!postRouteParam(post).startsWith('/') && !postRouteParam(post).endsWith('/'));

    const issue = Math.floor(r() * 99);
    const nl = { id: `nl-${i}`, data: { issue, permalink: hasPerm ? `/newsletter/${y}/${m}/newsletter-${String(issue).padStart(3, '0')}/` : undefined } };
    assert.equal(newsletterUrl(nl), `/newsletter/${newsletterRouteParam(nl)}/`);
    assert.ok(!newsletterRouteParam(nl).startsWith('/') && !newsletterRouteParam(nl).endsWith('/'));
  }
});

test('P3: AppleDouble ._* excluded in config, gitignore, postbuild, and dist', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'src/content.config.ts'), 'utf8'), /!\*\*\/\._\*/);
  assert.match(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8'), /^\._\*$/m);
  assert.match(fs.readFileSync(path.join(ROOT, 'scripts/postbuild.mjs'), 'utf8'), /startsWith\('\._'\)/);
  assert.match(fs.readFileSync(path.join(ROOT, 'publish-and-deploy.command'), 'utf8'), /name '\._\*'/);
});

test('P4: zero dead static.elizen.me imgs, zero raw Hugo shortcodes, zero placeholders in dist', () => {
  const skip = new Set(['english-game', 'li-zhi', 'malaysia', 'apps']);
  let scanned = 0;
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name.startsWith('._')) continue;
      if (ent.isDirectory()) { if (!skip.has(ent.name)) walk(path.join(dir, ent.name)); continue; }
      if (!ent.name.endsWith('.html')) continue;
      scanned++;
      const html = fs.readFileSync(path.join(dir, ent.name), 'utf8');
      assert.ok(!/<img\b[^>]*static\.elizen\.me/i.test(html), `Dead static.elizen.me img in ${dir}/${ent.name}`);
      assert.ok(!html.includes('{{<'), `Raw Hugo shortcode in ${dir}/${ent.name}`);
      assert.ok(!html.includes('待叁儿补充'), `Unfilled placeholder in ${dir}/${ent.name}`);
    }
  };
  walk(DIST);
  assert.ok(scanned > 200, `Expected >200 HTML pages, got ${scanned}`);
});

test('P5: plainExcerpt strips inline links, reference links, images, HTML, and code (200 fuzzed)', () => {
  const r = rng(105);
  const tokens = ['你好世界', '普通句子', '[概念][1]', '[链接](https://example.com)', '![图](https://a/b.png)', '![老图][img1]', '<b>粗体</b>', '`code`', '> 引用', '**强调**'];
  for (let i = 0; i < ITER; i++) {
    const md = Array.from({ length: 4 + Math.floor(r() * 8) }, () => pick(r, tokens)).join(' ');
    const maxLen = 20 + Math.floor(r() * 80);
    const out = plainExcerpt(`---\ntitle: test\n---\n${md}`, maxLen);
    assert.ok(out.length <= maxLen + 1, `Exceeded maxLen+1: ${out.length} > ${maxLen + 1}`);
    assert.ok(!/!?\[[^\]]*\](\(|\[)/.test(out), `Markdown link leaked: ${out}`);
    assert.ok(!/<[^>]+>/.test(out), `HTML tag leaked: ${out}`);
  }
});

test('P6: selectHomeStream puts newest 6 first regardless of featured, sorted desc, bounded (200 fuzzed)', () => {
  const r = rng(106);
  const kinds = ['essay', 'gallery', 'photo', 'note', 'link', 'media'];
  const mtypes = ['film', 'book', 'music'];
  for (let i = 0; i < ITER; i++) {
    const n = 8 + Math.floor(r() * 40);
    const pool = Array.from({ length: n }, (_, j) => {
      const kind = pick(r, kinds);
      return {
        id: `k-${j}`,
        kind,
        date: new Date(Date.UTC(2020 + Math.floor(r() * 7), Math.floor(r() * 12), 1 + Math.floor(r() * 28))),
        featured: r() > 0.7,
        mediaType: kind === 'media' ? pick(r, mtypes) : undefined,
      };
    });
    const out = selectHomeStream(pool, 14);
    assert.ok(out.length <= 14 && out.length === Math.min(14, n));
    assert.equal(new Set(out.map((x) => x.id)).size, out.length, 'Duplicates found');
    for (let k = 1; k < out.length; k++) {
      assert.ok(out[k - 1].date.getTime() >= out[k].date.getTime(), 'Not sorted descending');
    }
    const top6 = [...pool].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 6).map((x) => x.id);
    for (const id of top6) assert.ok(out.some((x) => x.id === id), `Newest item ${id} missing from stream`);
  }
});

test('P7: RFC-4180 parseCsv round-trips & Douban loader deduplicates canonically (200 fuzzed)', () => {
  const r = rng(107);
  const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
  const alphabet = ['普通', 'a,b', 'c"d', 'e\nf', '  trim  ', '王小波《黄金时代》'];
  for (let i = 0; i < ITER; i++) {
    const expected = Array.from({ length: 1 + Math.floor(r() * 8) }, (_, j) => ({
      id: String(1000 + j),
      title: pick(r, alphabet),
      comment: pick(r, alphabet),
    }));
    const csv = '\uFEFFid,title,comment\r\n' + expected.map((x) => `${q(x.id)},${q(x.title)},${q(x.comment)}`).join('\r\n');
    const parsed = parseCsv(csv);
    assert.equal(parsed.length, expected.length);
    for (let j = 0; j < expected.length; j++) {
      assert.equal(parsed[j].id, expected[j].id);
      assert.equal(parsed[j].title, expected[j].title.trim());
      assert.equal(parsed[j].comment, expected[j].comment.trim());
    }
  }
  for (const kind of ['movie', 'book']) {
    const items = loadDoubanItems(kind);
    assert.equal(new Set(items.map((x) => x[0])).size, items.length, `Duplicate IDs in ${kind}`);
  }
});

test('P8: RSS & index.xml are valid XML with Follow challenge tags, sorted desc, <= 50 items', () => {
  for (const name of ['rss.xml', 'index.xml']) {
    const xml = fs.readFileSync(path.join(DIST, name), 'utf8');
    assert.ok(xml.includes('<rss') && xml.includes('</rss>'));
    assert.ok(xml.includes('<feedId>41359648680482837</feedId>'));
    assert.ok(xml.includes('<userId>59038211446968320</userId>'));
    const dates = [...xml.matchAll(/<pubDate>([^<]+)<\/pubDate>/g)].map((m) => Date.parse(m[1]));
    assert.ok(dates.length > 0 && dates.length <= 50);
    for (let i = 1; i < dates.length; i++) assert.ok(dates[i - 1] >= dates[i], `${name} not descending`);
  }
});

test('P9: legacy Hugo redirects & sub-sites preserved in dist', () => {
  for (const redir of ['movies', 'books', 'booklist', 'bibliography', 'notes', 'archive', 'tags', 'bb', 'cinema', 'library', 'projects']) {
    assert.ok(fs.existsSync(path.join(DIST, redir, 'index.html')), `Missing redirect /${redir}/`);
  }
  for (const sub of ['english-game', 'li-zhi', 'liuyan-feiyu', 'malaysia', 'apps']) {
    assert.ok(fs.existsSync(path.join(DIST, sub)), `Missing sub-site /${sub}/`);
  }
});

test('P10: isPublicEntry truth table (200 fuzzed)', () => {
  const r = rng(110);
  const priv = [undefined, 'public-safe', 'conditional', 'keep-private'];
  for (let i = 0; i < ITER; i++) {
    const draft = pick(r, [undefined, false, true]);
    const privacy = pick(r, priv);
    const expected = !draft && (!privacy || privacy === 'public-safe');
    assert.equal(isPublicEntry({ data: { draft, privacy } }), expected);
  }
});

test('P11: resolveEchoes never throws, deduplicates, and filters non-public entries (200 fuzzed)', () => {
  const r = rng(111);
  const posts = Array.from({ length: 10 }, (_, i) => ({
    id: `p${i}`,
    data: { title: `Post ${i}`, date: new Date(`2024-01-0${1 + (i % 9)}`), slug: `post-${i}`, draft: i === 9, privacy: i === 8 ? 'keep-private' : 'public-safe' },
  }));
  const nls = Array.from({ length: 4 }, (_, i) => ({
    id: `nl${i}`,
    data: { issue: i, title: `NL ${i}`, date: new Date(`2024-02-0${1 + i}`), draft: false, privacy: 'public-safe' },
  }));
  const keys = [...posts.map((p) => p.data.slug), 'no-00', 'no-01', 'missing-slug', '/post-1/', ''];
  for (let i = 0; i < ITER; i++) {
    const input = Array.from({ length: Math.floor(r() * 8) }, () => (r() > 0.5 ? pick(r, keys) : { slug: pick(r, keys), reason: 'r' }));
    const res = resolveEchoes(input, posts, nls);
    assert.equal(new Set(res.map((x) => x.url)).size, res.length);
    for (const item of res) {
      assert.ok(!item.url.includes('post-8') && !item.url.includes('post-9'), `Leaked non-public echo ${item.url}`);
    }
  }
});

test('P12: search input Escape bug, CJK justification, and booklist integrity', () => {
  const ic = fs.readFileSync(path.join(ROOT, 'src/components/InvisibleCraft.astro'), 'utf8');
  assert.ok(ic.includes('type="text"') && ic.includes('role="searchbox"') && !ic.includes('type="search"'));
  assert.ok(!/body\s*\{[^}]*text-wrap:\s*pretty/.test(css), 'text-wrap: pretty must not be on body');
  assert.ok(css.includes('text-align: justify') && css.includes('text-justify: inter-ideograph'));
  const bl = parseYaml(fs.readFileSync(path.join(ROOT, 'data/booklist.yaml'), 'utf8'));
  for (const t of bl.topics || []) {
    for (const n of t.notes || []) {
      if (n.url?.startsWith('/')) {
        assert.ok(fs.existsSync(path.join(DIST, decodeURIComponent(n.url), 'index.html')), `Broken booklist note: ${n.url}`);
      }
    }
  }
});
