import { eq } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { guildSlowmodeSettings, type GuildSlowmodeSettings } from '../database/schema';

export class GuildSlowmodeSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async getSettings(guildId: string) {
		const rows = await this.database.select().from(guildSlowmodeSettings).where(eq(guildSlowmodeSettings.guildId, guildId)).limit(1);
		return rows[0] ?? null;
	}

	public async getOrCreateSettings(guildId: string) {
		const existing = await this.getSettings(guildId);
		if (existing) return existing;

		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const created = await this.database.insert(guildSlowmodeSettings).values({ guildId }).onConflictDoNothing().returning();
		return created[0] ?? (await this.getSettings(guildId))!;
	}

	public async updateSettings(
		guildId: string,
		updates: Partial<
			Pick<GuildSlowmodeSettings, 'enabled' | 'messageThreshold' | 'messageTimeWindow' | 'cooldownDuration' | 'resetTime' | 'maxSlowmode'>
		>
	) {
		await this.getOrCreateSettings(guildId);
		const rows = await this.database
			.update(guildSlowmodeSettings)
			.set({ ...updates, updatedAt: new Date() })
			.where(eq(guildSlowmodeSettings.guildId, guildId))
			.returning();

		return rows[0];
	}
}
