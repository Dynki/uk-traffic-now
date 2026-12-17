import { issTle } from '../../channels/sky/lib/tle.js';

// GET /api/sky/tle — the ISS's orbital elements, cached at the edge for six hours.
export async function GET() {
  try {
    const data = await issTle();
    return Response.json(data, {
      headers: { 'cache-control': 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400' }
    });
  } catch (err) {
    return Response.json({ error: String(err.message || err) }, { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}
