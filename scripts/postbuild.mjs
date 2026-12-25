import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const staticDir = path.join(root, 'static');
const distDir = path.join(root, 'dist');

// 1. Copy all legacy sub-sites and assets from static/ into dist/ (preserving /english-game/, /li-zhi/, /malaysia/, /apps/, /images/, /liuyan-feiyu/, etc.)
if (fs.existsSync(staticDir)) {
  fs.cpSync(staticDir, distDir, {
    recursive: true,
    force: false,
    filter: (src) => !path.basename(src).startsWith('._') && path.basename(src) !== '.DS_Store',
  });
}

// 2. Ensure .nojekyll for GitHub Pages
fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

// 3. Tiny static redirect pages for legacy Hugo URLs (works on both GitHub Pages & Cloudflare Pages)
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

console.log('postbuild: copied static/ sub-sites, emitted .nojekyll, and generated legacy redirects.');
