import type { APIRoute } from 'astro';
import { loadDoubanItems } from '../../lib/douban';
export const GET: APIRoute = async () =>
  new Response(JSON.stringify(loadDoubanItems('movie')), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
