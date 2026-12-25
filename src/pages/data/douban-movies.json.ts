import type { APIRoute } from 'astro';
import fs from 'node:fs';
import path from 'node:path';

export function parseCsv(text: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  return rows
    .slice(1)
    .filter((r) => r.length > 1 && r.some((c) => c.trim()))
    .map((r) => {
      const obj: Record<string, string> = {};
      for (let i = 0; i < header.length; i++) {
        obj[header[i]] = (r[i] ?? '').trim();
      }
      return obj;
    });
}

export const GET: APIRoute = async () => {
  const csvPath = path.resolve(process.cwd(), 'data/douban/movie.csv');
  const raw = fs.existsSync(csvPath) ? fs.readFileSync(csvPath, 'utf8') : '';
  const items = parseCsv(raw).map((r) => {
    const id = r.id || '';
    const hasLocal =
      id && fs.existsSync(path.resolve(process.cwd(), `static/images/douban/movie/${id}.jpg`));
    return {
      id,
      title: r.title || '',
      url: r.url || '',
      rating: r.rating || '',
      star: r.star ? Number(r.star) : 0,
      starDate: (r.star_time || '').slice(0, 10),
      card: r.card || '',
      comment: r.comment || '',
      poster: hasLocal ? `/images/douban/movie/${id}.jpg` : '',
    };
  });
  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
