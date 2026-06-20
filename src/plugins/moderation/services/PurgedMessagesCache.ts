import { randomBytes } from 'crypto';

export interface PurgedMessageEntry {
	timestamp: string;
	messageId: string;
	username: string;
	discriminator: string;
	userId: string | null;
	content: string;
	isReply: boolean;
	avatarUrl?: string;
}

export interface PurgedMessagesData {
	purgedTime: string;
	channelName: string;
	messages: PurgedMessageEntry[];
}

interface CachedItem<T> {
	data: T;
	expiresAt: number;
}

export class PurgedMessagesCache {
	private readonly cache = new Map<string, CachedItem<PurgedMessagesData>>();
	private readonly cleanupTimer = setInterval(() => this.cleanup(), 300_000);

	public set(data: PurgedMessagesData, ttl = 3_600_000) {
		const id = randomBytes(16).toString('hex');
		this.cache.set(id, { data, expiresAt: Date.now() + ttl });
		return id;
	}

	public get(id: string) {
		const item = this.cache.get(id);
		if (!item) return null;
		if (Date.now() <= item.expiresAt) return item.data;

		this.cache.delete(id);
		return null;
	}

	public stop() {
		clearInterval(this.cleanupTimer);
	}

	private cleanup() {
		const now = Date.now();
		for (const [id, item] of this.cache.entries()) {
			if (now > item.expiresAt) this.cache.delete(id);
		}
	}
}
