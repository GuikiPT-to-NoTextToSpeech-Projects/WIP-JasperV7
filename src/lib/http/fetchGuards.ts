export interface FetchGuardOptions {
	maxBytes?: number;
	timeoutMs?: number;
}

export class FetchGuardError extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'FetchGuardError';
	}
}

export async function fetchWithTimeout(input: string | URL, init: RequestInit = {}, timeoutMs = 15_000) {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), timeoutMs);

	try {
		return await fetch(input, { ...init, signal: controller.signal });
	} catch (error) {
		if (error instanceof Error && error.name === 'AbortError') throw new FetchGuardError('The request timed out.');
		throw error;
	} finally {
		clearTimeout(timeout);
	}
}

export async function fetchBufferWithLimit(input: string | URL, options: FetchGuardOptions = {}) {
	const { maxBytes = 8 * 1024 * 1024, timeoutMs = 15_000 } = options;
	const response = await fetchWithTimeout(input, {}, timeoutMs);
	if (!response.ok) throw new FetchGuardError(`Request failed (${response.status} ${response.statusText}).`);

	const contentLength = Number(response.headers.get('content-length') ?? 0);
	if (contentLength > maxBytes) throw new FetchGuardError(`File is too large. Maximum size is ${formatBytes(maxBytes)}.`);

	if (!response.body) {
		const buffer = Buffer.from(await response.arrayBuffer());
		if (buffer.byteLength > maxBytes) throw new FetchGuardError(`File is too large. Maximum size is ${formatBytes(maxBytes)}.`);
		return { response, buffer };
	}

	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let totalBytes = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		if (!value) continue;

		totalBytes += value.byteLength;
		if (totalBytes > maxBytes) {
			await reader.cancel().catch(() => undefined);
			throw new FetchGuardError(`File is too large. Maximum size is ${formatBytes(maxBytes)}.`);
		}

		chunks.push(value);
	}

	return {
		response,
		buffer: Buffer.concat(
			chunks.map((chunk) => Buffer.from(chunk)),
			totalBytes
		)
	};
}

export async function fetchTextWithLimit(input: string | URL, options: FetchGuardOptions = {}) {
	const { response, buffer } = await fetchBufferWithLimit(input, options);
	return { response, text: new TextDecoder('utf-8').decode(buffer) };
}

function formatBytes(bytes: number) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${Math.round(bytes / (1024 * 1024))} MB`;
}
