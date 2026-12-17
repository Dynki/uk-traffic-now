import { aggregate } from '../../channels/traffic/lib/aggregate.js';

// GET /api/traffic/live — one combined snapshot, cached at the edge for a minute.
export async function GET() {
  const data = await aggregate();
  return Response.json(data, {
    headers: { 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=240' }
  });
}
