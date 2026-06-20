import 'server-only';

import { getServerSession, type Session } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';

export class JasperApiError extends Error {
	public constructor(
		message: string,
		public readonly status: number,
		public readonly payload: unknown
	) {
		super(message);
		this.name = 'JasperApiError';
	}
}

export function isJasperApiError(error: unknown): error is JasperApiError {
	return error instanceof JasperApiError;
}

export function getJasperBaseUrl() {
	return process.env.JASPER_API_BASE_URL ?? 'http://localhost:4000';
}

export function createJasperHeaders(userId: string, incoming?: Headers) {
	const headers = new Headers();
	const token = process.env.JASPER_DASHBOARD_API_TOKEN ?? process.env.DASHBOARD_API_TOKEN;
	if (!token) throw new Error('JASPER_DASHBOARD_API_TOKEN is not configured.');

	headers.set('authorization', `Bearer ${token}`);
	headers.set('x-dashboard-user-id', userId);

	const contentType = incoming?.get('content-type');
	if (contentType) headers.set('content-type', contentType);

	return headers;
}

export function getDashboardSession() {
	return getServerSession(authOptions);
}

export async function fetchJasper<T>(path: string, init: RequestInit = {}): Promise<T> {
	const session = await getDashboardSession();
	if (!session?.user?.id) redirect('/login');

	return fetchJasperForSession<T>(session, path, init);
}

export async function fetchJasperForSession<T>(session: Session, path: string, init: RequestInit = {}): Promise<T> {
	if (!session.user?.id) throw new Error('Dashboard session does not include a Discord user id.');

	const baseUrl = getJasperBaseUrl();
	let url: URL;
	try {
		url = new URL(path.startsWith('/') ? path : `/${path}`, baseUrl);
	} catch (error) {
		throw new JasperApiError(`JASPER_API_BASE_URL is invalid: ${baseUrl}.`, 500, {
			cause: error instanceof Error ? error.message : String(error)
		});
	}

	let response: Response;
	try {
		response = await fetch(url, {
			...init,
			headers: createJasperHeaders(session.user.id, new Headers(init.headers)),
			cache: 'no-store'
		});
	} catch (error) {
		throw new JasperApiError(
			`Could not reach Jasper API at ${baseUrl}. Start the bot process and make sure API_PORT matches JASPER_API_BASE_URL.`,
			503,
			{
				cause: error instanceof Error ? error.message : String(error)
			}
		);
	}

	const payload = await readPayload(response);
	if (!response.ok) {
		const message =
			typeof payload === 'object' && payload && 'error' in payload ? String(payload.error) : `Jasper API returned ${response.status}.`;
		throw new JasperApiError(message, response.status, payload);
	}

	return payload as T;
}

async function readPayload(response: Response) {
	const contentType = response.headers.get('content-type');
	if (contentType?.includes('application/json')) return response.json();
	return response.text();
}
