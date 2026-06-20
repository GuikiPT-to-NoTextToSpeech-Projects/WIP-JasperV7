import 'server-only';

import type { StarEmbedderRenderPayload } from '@/lib/starEmbedderTypes';

const store = new Map<string, StarEmbedderRenderPayload>();

export function storeStarEmbedderRenderPayload(payload: StarEmbedderRenderPayload) {
	const id = crypto.randomUUID();
	store.set(id, payload);
	setTimeout(() => store.delete(id), 60_000).unref?.();
	return id;
}

export function getStarEmbedderRenderPayload(id: string) {
	return store.get(id) ?? null;
}
