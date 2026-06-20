import { and, asc, count, eq } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { guildTopicSettings } from '../database/schema';

export class TopicAlreadyExistsError extends Error {
	public constructor() {
		super('Topic already exists.');
		this.name = 'TopicAlreadyExistsError';
	}
}

export class GuildTopicSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async addTopic(guildId: string, value: string) {
		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const normalized = normalizeTopic(value);
		if (!normalized) throw new Error('Topic text is required.');

		const rows = await this.database.insert(guildTopicSettings).values({ guildId, value: normalized }).onConflictDoNothing().returning();

		if (!rows[0]) throw new TopicAlreadyExistsError();
		return rows[0];
	}

	public async removeTopic(guildId: string, topicId: number) {
		const rows = await this.database
			.delete(guildTopicSettings)
			.where(and(eq(guildTopicSettings.guildId, guildId), eq(guildTopicSettings.id, topicId)))
			.returning();

		return rows[0] ?? null;
	}

	public async listTopics(guildId: string) {
		return this.database.select().from(guildTopicSettings).where(eq(guildTopicSettings.guildId, guildId)).orderBy(asc(guildTopicSettings.id));
	}

	public async getRandomTopic(guildId: string) {
		const totals = await this.database.select({ value: count() }).from(guildTopicSettings).where(eq(guildTopicSettings.guildId, guildId));
		const total = totals[0]?.value ?? 0;
		if (total === 0) return null;

		const offset = Math.floor(Math.random() * total);
		const rows = await this.database
			.select()
			.from(guildTopicSettings)
			.where(eq(guildTopicSettings.guildId, guildId))
			.orderBy(asc(guildTopicSettings.id))
			.limit(1)
			.offset(offset);

		return rows[0] ?? null;
	}

	public async importTopics(guildId: string, topics: readonly string[]) {
		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const values = [...new Set(topics.map(normalizeTopic).filter((topic): topic is string => topic.length > 0))].slice(0, 500);
		if (values.length === 0) return 0;

		const rows = await this.database
			.insert(guildTopicSettings)
			.values(values.map((value) => ({ guildId, value })))
			.onConflictDoNothing()
			.returning({ id: guildTopicSettings.id });

		return rows.length;
	}

	public async exportTopics(guildId: string) {
		return this.listTopics(guildId);
	}

	public async fetchTopicsForPagination(guildId: string, take: number, skip: number) {
		return this.database
			.select()
			.from(guildTopicSettings)
			.where(eq(guildTopicSettings.guildId, guildId))
			.orderBy(asc(guildTopicSettings.id))
			.limit(take)
			.offset(skip);
	}
}

function normalizeTopic(value: string) {
	return value.trim().replace(/\s+/g, ' ').slice(0, 256);
}
