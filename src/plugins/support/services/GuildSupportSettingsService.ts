import { eq, isNotNull } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { guildSupportSettings, type GuildSupportSettings } from '../database/schema';

export const supportSettingKeys = [
	'supportForumChannelId',
	'resolvedTagId',
	'waitingForUpdateTagId',
	'inactivityReminderMinutes',
	'autoCloseMinutes'
] as const;

export type SupportSettingKey = (typeof supportSettingKeys)[number];

export class GuildSupportSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async getSettings(guildId: string) {
		const rows = await this.database.select().from(guildSupportSettings).where(eq(guildSupportSettings.guildId, guildId)).limit(1);
		return rows[0] ?? null;
	}

	public async getOrCreateSettings(guildId: string) {
		const existing = await this.getSettings(guildId);
		if (existing) return existing;

		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const created = await this.database.insert(guildSupportSettings).values({ guildId }).onConflictDoNothing().returning();
		return created[0] ?? (await this.getSettings(guildId))!;
	}

	public async listConfiguredSupportForums() {
		return this.database.select().from(guildSupportSettings).where(isNotNull(guildSupportSettings.supportForumChannelId));
	}

	public async setSetting(guildId: string, key: SupportSettingKey, value: string | number | null) {
		await this.getOrCreateSettings(guildId);
		const rows = await this.database
			.update(guildSupportSettings)
			.set({ [key]: value, updatedAt: new Date() })
			.where(eq(guildSupportSettings.guildId, guildId))
			.returning();

		return rows[0];
	}

	public async updateSettings(guildId: string, updates: Partial<Pick<GuildSupportSettings, SupportSettingKey>>) {
		await this.getOrCreateSettings(guildId);
		const rows = await this.database
			.update(guildSupportSettings)
			.set({ ...updates, updatedAt: new Date() })
			.where(eq(guildSupportSettings.guildId, guildId))
			.returning();

		return rows[0];
	}
}
