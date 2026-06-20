import { and, desc, eq, isNull } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { guildAiTopicSettings } from '../database/schema';

export class GuildAITopicSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async createAITopic(guildId: string, value: string, userPrompt: string | null = null) {
		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const rows = await this.database.insert(guildAiTopicSettings).values({ guildId, value, userPrompt }).returning();
		return rows[0];
	}

	public async approveTopic(topicId: number, reviewerId: string) {
		return this.setApproval(topicId, true, reviewerId);
	}

	public async rejectTopic(topicId: number, reviewerId: string) {
		return this.setApproval(topicId, false, reviewerId);
	}

	public async listAITopics(guildId: string, approved?: boolean) {
		return this.database
			.select()
			.from(guildAiTopicSettings)
			.where(
				approved === undefined
					? eq(guildAiTopicSettings.guildId, guildId)
					: and(eq(guildAiTopicSettings.guildId, guildId), eq(guildAiTopicSettings.approved, approved))
			)
			.orderBy(desc(guildAiTopicSettings.createdAt));
	}

	public async getApprovedTopicValues(guildId: string) {
		const rows = await this.listAITopics(guildId, true);
		return rows.map((row) => row.value);
	}

	public async getRejectedTopicValues(guildId: string) {
		const rows = await this.listAITopics(guildId, false);
		return rows.map((row) => row.value);
	}

	public async getTopicStats(guildId: string) {
		const all = await this.database.select().from(guildAiTopicSettings).where(eq(guildAiTopicSettings.guildId, guildId));
		return {
			total: all.length,
			approved: all.filter((row) => row.approved === true).length,
			rejected: all.filter((row) => row.approved === false).length,
			pending: all.filter((row) => row.approved === null).length
		};
	}

	public async listPendingTopics(guildId: string) {
		return this.database
			.select()
			.from(guildAiTopicSettings)
			.where(and(eq(guildAiTopicSettings.guildId, guildId), isNull(guildAiTopicSettings.approved)))
			.orderBy(desc(guildAiTopicSettings.createdAt));
	}

	private async setApproval(topicId: number, approved: boolean, reviewerId: string) {
		const rows = await this.database
			.update(guildAiTopicSettings)
			.set({ approved, reviewedBy: reviewerId, reviewedAt: new Date(), updatedAt: new Date() })
			.where(eq(guildAiTopicSettings.id, topicId))
			.returning();

		return rows[0];
	}
}
