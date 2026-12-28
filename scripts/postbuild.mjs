import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd(), staticDir = path.join(root, 'static'), distDir = path.join(root, 'dist');
if (fs.existsSync(staticDir)) {
  fs.cpSync(staticDir, distDir, { recursive: true, force: false, filter: (s) => !path.basename(s).startsWith('._') && path.basename(s) !== '.DS_Store' });
}
fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

const idx = fs.existsSync(path.join(distDir, 'index.html')) ? fs.readFileSync(path.join(distDir, 'index.html'), 'utf8') : '';
const ver = crypto.createHash('sha256').update(idx.slice(0, 4096)).update(String(Date.now()).slice(0, 7)).digest('hex').slice(0, 8);
const swPath = path.join(distDir, 'sw.js');
if (fs.existsSync(swPath)) fs.writeFileSync(swPath, fs.readFileSync(swPath, 'utf8').replace('__BUILD_VERSION__', ver));

const cssHints = [...idx.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map((m) => `  Link: <${m[1]}>; rel=preload; as=style`);
const headers = [
  '/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: strict-origin-when-cross-origin', '',
  '/', ...cssHints,
  '  Link: </fonts/newsreader-400.woff2>; rel=preload; as=font; type=font/woff2; crossorigin',
  '  Link: </fonts/ibm-plex-mono-400.woff2>; rel=preload; as=font; type=font/woff2; crossorigin',
  '  Link: </images/home-mural-760.avif>; rel=preload; as=image; type=image/avif', '',
  '/_astro/*', '  Cache-Control: public, max-age=31536000, immutable', '',
  '/fonts/*', '  Cache-Control: public, max-age=31536000, immutable', '',
  '/images/*', '  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400', '',
  '/pagefind/*', '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800', '',
  '/data/*', '  Cache-Control: public, max-age=3600, stale-while-revalidate=86400', '',
  '/sw.js', '  Cache-Control: public, max-age=0, must-revalidate', '',
].join('\n');
fs.writeFileSync(path.join(distDir, '_headers'), headers);

const redirects = {
  movies: '/shelf/#films', books: '/shelf/#books', booklist: '/shelf/#books', bibliography: '/shelf/#books',
  notes: '/fragments/', archive: '/posts/', tags: '/posts/', bb: '/fragments/',
  cinema: '/shelf/#films', library: '/shelf/#books', projects: '/works/',
};
for (const [from, to] of Object.entries(redirects)) {
  const dir = path.join(distDir, from);
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, 'index.html');
  if (!fs.existsSync(target)) {
    fs.writeFileSync(target, `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${to}"><link rel="canonical" href="https://elizen.me${to}"><title>跳转中…</title></head><body><a href="${to}">正在前往 ${to}</a></body></html>\n`);
  }
}
console.log(`postbuild: static copied, sw.js (v=${ver}), _headers, and ${Object.keys(redirects).length} redirects ready.`);
