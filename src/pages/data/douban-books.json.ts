import type { APIRoute } from 'astro';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from './douban-movies.json';

export const GET: APIRoute = async () => {
  const csvPath = path.resolve(process.cwd(), 'data/douban/book.csv');
  const raw = fs.existsSync(csvPath) ? fs.readFileSync(csvPath, 'utf8') : '';
  // Compact tuple format: [id, title, star, starDate, card, comment]
  const items = parseCsv(raw).map((r) => [
    r.id || '',
    r.title || '',
    r.star ? Number(r.star) : 0,
    (r.star_time || '').slice(0, 10),
    r.card || '',
    r.comment || '',
  ]);
  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
