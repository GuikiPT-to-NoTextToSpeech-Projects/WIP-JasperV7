import type { NextRequest } from 'next/server';
import { screenshotStarEmbedderRender } from '@/lib/starEmbedderScreenshot';
import { storeStarEmbedderRenderPayload } from '@/lib/starEmbedderRenderStore';
import type { StarEmbedderRenderPayload } from '@/lib/starEmbedderTypes';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return Response.json({ error: 'Unauthorized render request.' }, { status: 401 });

  let payload: StarEmbedderRenderPayload;
  try {
    payload = (await request.json()) as StarEmbedderRenderPayload;
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!payload?.message?.id || !payload.message.author?.id) {
    return Response.json({ error: 'Missing required message fields.' }, { status: 400 });
  }

  const id = storeStarEmbedderRenderPayload(payload);
  const renderUrl = new URL('/render/star-embedder', request.nextUrl.origin);
  renderUrl.searchParams.set('id', id);

  try {
    const png = await screenshotStarEmbedderRender(renderUrl.toString());
    return new Response(new Uint8Array(png), {
      headers: {
        'content-type': 'image/png',
        'content-length': String(png.length),
        'cache-control': 'no-store'
      }
    });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Screenshot failed.' }, { status: 500 });
  }
}

function isAuthorized(request: NextRequest) {
  const expected = process.env.STAR_EMBEDDER_RENDER_TOKEN ?? process.env.JASPER_DASHBOARD_API_TOKEN ?? process.env.DASHBOARD_API_TOKEN;
  if (!expected) return true;
  return request.headers.get('authorization') === `Bearer ${expected}`;
}
