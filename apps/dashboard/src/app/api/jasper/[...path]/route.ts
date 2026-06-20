import type { NextRequest } from 'next/server';
import { createJasperHeaders, getDashboardSession, getJasperBaseUrl } from '@/lib/jasper';

type ProxyContext = {
	params: Promise<{ path?: string[] }>;
};

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, context: ProxyContext) {
	return proxyJasperRequest(request, context);
}

export async function PATCH(request: NextRequest, context: ProxyContext) {
	return proxyJasperRequest(request, context);
}

export async function POST(request: NextRequest, context: ProxyContext) {
	return proxyJasperRequest(request, context);
}

export async function DELETE(request: NextRequest, context: ProxyContext) {
	return proxyJasperRequest(request, context);
}

async function proxyJasperRequest(request: NextRequest, context: ProxyContext) {
	const session = await getDashboardSession();
	if (!session?.user?.id) return Response.json({ error: 'Unauthorized.' }, { status: 401 });

	const { path = [] } = await context.params;
	if (!isAllowedDashboardPath(path)) return Response.json({ error: 'Not found.' }, { status: 404 });
	if (MUTATING_METHODS.has(request.method) && !hasAllowedOrigin(request)) {
		return Response.json({ error: 'Invalid dashboard request origin.' }, { status: 403 });
	}

	const upstreamUrl = new URL(`/${path.map((segment) => encodeURIComponent(segment)).join('/')}`, getJasperBaseUrl());
	upstreamUrl.search = request.nextUrl.search;

	const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.text();
	const upstream = await fetch(upstreamUrl, {
		method: request.method,
		headers: createJasperHeaders(session.user.id, request.headers),
		body,
		cache: 'no-store'
	});

	const headers = new Headers();
	const contentType = upstream.headers.get('content-type');
	if (contentType) headers.set('content-type', contentType);

	return new Response(await upstream.text(), { status: upstream.status, headers });
}

function isAllowedDashboardPath(path: string[]) {
	return path[0] === 'dashboard';
}

function hasAllowedOrigin(request: NextRequest) {
	const origin = normalizeOrigin(request.headers.get('origin'));
	if (!origin) return false;

	return getAllowedOrigins(request).has(origin);
}

function getAllowedOrigins(request: NextRequest) {
	const origins = new Set<string>();
	for (const value of [request.nextUrl.origin, process.env.NEXTAUTH_URL, process.env.NEXT_PUBLIC_DASHBOARD_URL]) {
		const origin = normalizeOrigin(value);
		if (origin) origins.add(origin);
	}

	if (process.env.VERCEL_URL) origins.add(`https://${process.env.VERCEL_URL}`);
	return origins;
}

function normalizeOrigin(value: string | null | undefined) {
	if (!value) return null;
	try {
		return new URL(value).origin;
	} catch {
		return null;
	}
}
