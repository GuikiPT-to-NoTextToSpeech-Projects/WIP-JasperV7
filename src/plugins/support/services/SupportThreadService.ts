import { and, asc, eq, gt, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { supportThreads } from '../database/schema';

export interface SupportThreadActivityPayload {
	threadId: string;
	guildId: string;
	authorId: string;
	timestamp: Date;
	messageId?: string;
}

export interface SupportThreadReminderPayload {
	threadId: string;
	timestamp: Date;
	messageId: string | null;
}

export class SupportThreadService {
	public constructor(private readonly database: JasperDatabase) {}

	public async getThread(threadId: string) {
		const rows = await this.database.select().from(supportThreads).where(eq(supportThreads.threadId, threadId)).limit(1);
		return rows[0] ?? null;
	}

	public async listTrackedThreads(options: { batchSize?: number; cursor?: string | null; includeClosed?: boolean } = {}) {
		const { batchSize = 500, cursor = null, includeClosed = false } = options;
		return this.database
			.select()
			.from(supportThreads)
			.where(and(includeClosed ? undefined : isNull(supportThreads.closedAt), cursor ? gt(supportThreads.threadId, cursor) : undefined))
			.orderBy(asc(supportThreads.threadId))
			.limit(batchSize);
	}

	public async recordAuthorActivity(payload: SupportThreadActivityPayload) {
		await this.database.insert(guilds).values({ id: payload.guildId }).onConflictDoNothing();
		const rows = await this.database
			.insert(supportThreads)
			.values({
				threadId: payload.threadId,
				guildId: payload.guildId,
				authorId: payload.authorId,
				lastAuthorMessageAt: payload.timestamp,
				lastAuthorMessageId: payload.messageId ?? null
			})
			.onConflictDoUpdate({
				target: supportThreads.threadId,
				set: {
					authorId: payload.authorId,
					lastAuthorMessageAt: payload.timestamp,
					lastAuthorMessageId: payload.messageId ?? null,
					closedAt: null,
					lastReminderAt: null,
					reminderMessageId: null,
					reminderCount: 0,
					updatedAt: new Date()
				}
			})
			.returning();

		return rows[0];
	}

	public async markReminderSent(payload: SupportThreadReminderPayload) {
		const rows = await this.database
			.update(supportThreads)
			.set({
				lastReminderAt: payload.timestamp,
				reminderMessageId: payload.messageId,
				reminderCount: sql`${supportThreads.reminderCount} + 1`,
				updatedAt: new Date()
			})
			.where(eq(supportThreads.threadId, payload.threadId))
			.returning();

		return rows[0] ?? null;
	}

	public async markThreadClosed(threadId: string) {
		await this.database
			.update(supportThreads)
			.set({ closedAt: new Date(), reminderMessageId: null, updatedAt: new Date() })
			.where(eq(supportThreads.threadId, threadId));
	}

	public async clearReminder(threadId: string) {
		await this.database
			.update(supportThreads)
			.set({ lastReminderAt: null, reminderMessageId: null, updatedAt: new Date() })
			.where(eq(supportThreads.threadId, threadId));
	}

	public async findThreadsNeedingReminder(cutoff: Date, options: { guildId?: string } = {}) {
		return this.database
			.select()
			.from(supportThreads)
			.where(
				and(
					isNull(supportThreads.closedAt),
					isNotNull(supportThreads.lastAuthorMessageId),
					lt(supportThreads.lastAuthorMessageAt, cutoff),
					or(isNull(supportThreads.lastReminderAt), lt(supportThreads.lastReminderAt, cutoff)),
					options.guildId ? eq(supportThreads.guildId, options.guildId) : undefined
				)
			);
	}

	public async findThreadsNeedingAutoClose(cutoff: Date, options: { guildId?: string } = {}) {
		return this.database
			.select()
			.from(supportThreads)
			.where(
				and(
					isNull(supportThreads.closedAt),
					isNotNull(supportThreads.lastAuthorMessageId),
					isNotNull(supportThreads.lastReminderAt),
					lt(supportThreads.lastAuthorMessageAt, cutoff),
					lt(supportThreads.lastReminderAt, cutoff),
					options.guildId ? eq(supportThreads.guildId, options.guildId) : undefined
				)
			);
	}
}
