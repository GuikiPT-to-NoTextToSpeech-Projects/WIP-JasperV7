export interface RateLimitInput {
	bucket: string;
	key: string;
	limit: number;
	windowMs: number;
}

export interface RateLimitResult {
	allowed: boolean;
	remaining: number;
	retryAfterMs: number;
	resetAt: Date;
}

interface RateLimitBucketState {
	count: number;
	resetAt: number;
}

export class RateLimitService {
	private readonly buckets = new Map<string, RateLimitBucketState>();

	public consume(input: RateLimitInput): RateLimitResult {
		const now = Date.now();
		const limit = Math.max(1, input.limit);
		const windowMs = Math.max(1_000, input.windowMs);
		const key = `${input.bucket}:${input.key}`;
		const existing = this.buckets.get(key);
		const state = existing && existing.resetAt > now ? existing : { count: 0, resetAt: now + windowMs };

		if (state.count >= limit) {
			this.buckets.set(key, state);
			return {
				allowed: false,
				remaining: 0,
				retryAfterMs: Math.max(0, state.resetAt - now),
				resetAt: new Date(state.resetAt)
			};
		}

		state.count += 1;
		this.buckets.set(key, state);
		this.cleanup(now);

		return {
			allowed: true,
			remaining: Math.max(0, limit - state.count),
			retryAfterMs: 0,
			resetAt: new Date(state.resetAt)
		};
	}

	public clear() {
		this.buckets.clear();
	}

	private cleanup(now: number) {
		if (this.buckets.size < 1_000) return;

		for (const [key, state] of this.buckets.entries()) {
			if (state.resetAt <= now) this.buckets.delete(key);
		}
	}
}
