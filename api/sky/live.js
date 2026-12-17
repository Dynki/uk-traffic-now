import { skyLive } from '../../channels/sky/lib/live.js';

// GET /api/sky/live — aurora alert, Kp index and cloud cover; cached at the edge for three minutes
// (AuroraWatch UK asks for no more than one request every three minutes).
export async function GET() {
  const data = await skyLive();
  return Response.json(data, {
    headers: { 'cache-control': 'public, max-age=0, s-maxage=180, stale-while-revalidate=600' }
  });
}
