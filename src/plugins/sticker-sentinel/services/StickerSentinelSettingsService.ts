import { eq } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { guildStickerSentinelSettings, type GuildStickerSentinelSettings } from '../database/schema';

export const stickerSentinelSettingKeys = ['logChannelId', 'alertMention', 'deleteMessages'] as const;
export type StickerSentinelSettingKey = (typeof stickerSentinelSettingKeys)[number];

export class StickerSentinelSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async getSettings(guildId: string) {
		const rows = await this.database
			.select()
			.from(guildStickerSentinelSettings)
			.where(eq(guildStickerSentinelSettings.guildId, guildId))
			.limit(1);
		return rows[0] ?? null;
	}

	public async getOrCreateSettings(guildId: string) {
		const existing = await this.getSettings(guildId);
		if (existing) return existing;

		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const created = await this.database.insert(guildStickerSentinelSettings).values({ guildId }).onConflictDoNothing().returning();
		return created[0] ?? (await this.getSettings(guildId))!;
	}

	public async updateSettings(guildId: string, updates: Partial<Pick<GuildStickerSentinelSettings, StickerSentinelSettingKey>>) {
		await this.getOrCreateSettings(guildId);
		const rows = await this.database
			.update(guildStickerSentinelSettings)
			.set({ ...updates, updatedAt: new Date() })
			.where(eq(guildStickerSentinelSettings.guildId, guildId))
			.returning();

		return rows[0];
	}
}
