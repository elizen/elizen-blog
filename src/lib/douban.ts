import fs from 'node:fs';
import path from 'node:path';

export type DoubanKind = 'movie' | 'book';
export type DoubanTuple = [id: string, title: string, star: number, starDate: string, card: string, comment: string];

export function parseCsv(text: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).filter((r) => r.length > 1 && r.some((c) => c.trim())).map((r) => {
    const obj: Record<string, string> = {};
    for (let i = 0; i < head.length; i++) obj[head[i]] = (r[i] ?? '').trim();
    return obj;
  });
}

export function loadDoubanItems(kind: DoubanKind): DoubanTuple[] {
  const csvPath = path.resolve(process.cwd(), `data/douban/${kind}.csv`);
  if (!fs.existsSync(csvPath)) return [];
  const seen = new Set<string>();
  const out: DoubanTuple[] = [];
  for (const r of parseCsv(fs.readFileSync(csvPath, 'utf8'))) {
    const id = r.id || '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push([id, r.title || '', r.star ? Number(r.star) : 0, (r.star_time || '').slice(0, 10), r.card || '', r.comment || '']);
  }
  return out;
}
