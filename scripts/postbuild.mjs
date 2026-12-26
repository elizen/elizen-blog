import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const staticDir = path.join(root, 'static');
const distDir = path.join(root, 'dist');

// 1. Copy all legacy sub-sites and assets from static/ into dist/
if (fs.existsSync(staticDir)) {
  fs.cpSync(staticDir, distDir, {
    recursive: true,
    force: false,
    filter: (src) => !path.basename(src).startsWith('._') && path.basename(src) !== '.DS_Store',
  });
}

// 2. Ensure .nojekyll for GitHub Pages
fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

// 3. Discover hashed CSS assets for HTTP 103 Early Hints & compute build version
const indexHtmlPath = path.join(distDir, 'index.html');
const indexHtml = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf8') : '';
const cssLinks = [...indexHtml.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]);
const buildHash = crypto
  .createHash('sha256')
  .update(indexHtml.slice(0, 4096))
  .update(cssLinks.join(','))
  .update(String(Date.now()).slice(0, 7))
  .digest('hex')
  .slice(0, 8);

// 4. Stamp version into dist/sw.js so deploys cleanly rotate cached assets
const swPath = path.join(distDir, 'sw.js');
if (fs.existsSync(swPath)) {
  const sw = fs.readFileSync(swPath, 'utf8').replace('__BUILD_VERSION__', buildHash);
  fs.writeFileSync(swPath, sw);
}

// 5. Emit Cloudflare Pages _headers with immutable asset caching & Early Hints
const linkHints = [
  ...cssLinks.map((href) => `  Link: <${href}>; rel=preload; as=style`),
  '  Link: </fonts/newsreader-400.woff2>; rel=preload; as=font; type=font/woff2; crossorigin',
  '  Link: </fonts/ibm-plex-mono-400.woff2>; rel=preload; as=font; type=font/woff2; crossorigin',
].join('\n');

const headers = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/
${linkHints}

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/images/*
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

/pagefind/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800

/data/*
  Cache-Control: public, max-age=3600, stale-while-revalidate=86400

/sw.js
  Cache-Control: public, max-age=0, must-revalidate
`;
fs.writeFileSync(path.join(distDir, '_headers'), headers);

// 6. Tiny static redirect pages for legacy Hugo URLs
const redirects = {
  movies: '/shelf/#films',
  books: '/shelf/#books',
  booklist: '/shelf/#books',
  bibliography: '/shelf/#books',
  notes: '/fragments/',
  archive: '/posts/',
  tags: '/posts/',
  bb: '/fragments/',
  cinema: '/shelf/#films',
  library: '/shelf/#books',
  projects: '/works/',
};

for (const [from, to] of Object.entries(redirects)) {
  const dir = path.join(distDir, from);
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, 'index.html');
  if (!fs.existsSync(target)) {
    fs.writeFileSync(
      target,
      `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${to}"><link rel="canonical" href="https://elizen.me${to}"><title>跳转中…</title></head><body><a href="${to}">正在前往 ${to}</a></body></html>\n`,
    );
  }
}

console.log(`postbuild: static/ copied, .nojekyll, sw.js (v=${buildHash}), _headers (${cssLinks.length} css hints), and legacy redirects emitted.`);
