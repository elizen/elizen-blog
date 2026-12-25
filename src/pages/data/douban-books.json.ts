import type { APIRoute } from 'astro';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from './douban-movies.json';

export const GET: APIRoute = async () => {
  const csvPath = path.resolve(process.cwd(), 'data/douban/book.csv');
  const raw = fs.existsSync(csvPath) ? fs.readFileSync(csvPath, 'utf8') : '';
  const items = parseCsv(raw).map((r) => {
    const id = r.id || '';
    const hasLocal =
      id && fs.existsSync(path.resolve(process.cwd(), `static/images/douban/book/${id}.jpg`));
    return {
      id,
      title: r.title || '',
      url: r.url || '',
      rating: r.rating || '',
      star: r.star ? Number(r.star) : 0,
      starDate: (r.star_time || '').slice(0, 10),
      card: r.card || '',
      comment: r.comment || '',
      poster: hasLocal ? `/images/douban/book/${id}.jpg` : '',
    };
  });
  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
