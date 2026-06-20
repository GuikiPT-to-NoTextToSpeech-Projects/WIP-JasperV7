import { and, eq, isNotNull } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { guildYouTubeSettings, type GuildYouTubeSettings } from '../database/schema';

const minUpdateIntervalMinutes = 5;
const maxUpdateIntervalMinutes = 1440;
const defaultUpdateIntervalMinutes = 30;

export class GuildYouTubeSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async getSettings(guildId: string) {
		const rows = await this.database.select().from(guildYouTubeSettings).where(eq(guildYouTubeSettings.guildId, guildId)).limit(1);
		return rows[0] ?? null;
	}

	public async getAllEnabledSettings() {
		return this.database
			.select()
			.from(guildYouTubeSettings)
			.where(
				and(
					eq(guildYouTubeSettings.enabled, true),
					isNotNull(guildYouTubeSettings.youtubeChannelUrl),
					isNotNull(guildYouTubeSettings.discordChannelId)
				)
			);
	}

	public async upsertSettings(guildId: string, data: Partial<Omit<GuildYouTubeSettings, 'guildId' | 'createdAt' | 'updatedAt'>>) {
		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const rows = await this.database
			.insert(guildYouTubeSettings)
			.values({ guildId, ...data })
			.onConflictDoUpdate({ target: guildYouTubeSettings.guildId, set: { ...data, updatedAt: new Date() } })
			.returning();

		return rows[0];
	}

	public async enableTracking(
		guildId: string,
		youtubeChannelUrl: string,
		discordChannelId: string,
		updateIntervalMinutes = defaultUpdateIntervalMinutes
	) {
		return this.upsertSettings(guildId, { enabled: true, youtubeChannelUrl, discordChannelId, updateIntervalMinutes });
	}

	public async disableTracking(guildId: string) {
		return this.upsertSettings(guildId, { enabled: false });
	}

	public async updateSubCountWithTimestamp(
		guildId: string,
		lastSubCount: string,
		lastTimeUpdated: Date,
		channelName?: string | null,
		channelAvatarUrl?: string | null
	) {
		return this.upsertSettings(guildId, { lastSubCount, lastTimeUpdated, channelName, channelAvatarUrl });
	}

	public isValidInterval(minutes: number) {
		return minutes >= minUpdateIntervalMinutes && minutes <= maxUpdateIntervalMinutes;
	}
}
