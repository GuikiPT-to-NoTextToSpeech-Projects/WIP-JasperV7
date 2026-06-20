import { eq } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guildChannelSettings, guilds } from '../database/schema';

export const channelBucketKeys = ['allowedSnipeChannels', 'allowedTagChannels', 'automaticSlowmodeChannels'] as const;

export type ChannelBucketKey = (typeof channelBucketKeys)[number];

export class GuildChannelSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async getOrCreateSettings(guildId: string) {
		const existing = await this.database.select().from(guildChannelSettings).where(eq(guildChannelSettings.guildId, guildId)).limit(1);
		if (existing[0]) return existing[0];

		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const created = await this.database.insert(guildChannelSettings).values({ guildId }).onConflictDoNothing().returning();
		return created[0] ?? (await this.database.select().from(guildChannelSettings).where(eq(guildChannelSettings.guildId, guildId)).limit(1))[0];
	}

	public async listBucket(guildId: string, bucket: ChannelBucketKey) {
		const settings = await this.getOrCreateSettings(guildId);
		return this.normalizeBucket(settings[bucket]);
	}

	public async getAllBuckets(guildId: string): Promise<Record<ChannelBucketKey, string[]>> {
		const settings = await this.getOrCreateSettings(guildId);
		return channelBucketKeys.reduce(
			(accumulator, bucket) => {
				accumulator[bucket] = this.normalizeBucket(settings[bucket]);
				return accumulator;
			},
			{} as Record<ChannelBucketKey, string[]>
		);
	}

	public async addChannel(guildId: string, bucket: ChannelBucketKey, channelId: string) {
		const channels = await this.listBucket(guildId, bucket);
		if (channels.includes(channelId)) return { added: false, channels };

		const updatedChannels = [...channels, channelId];
		await this.updateBucket(guildId, bucket, updatedChannels);
		return { added: true, channels: updatedChannels };
	}

	public async removeChannel(guildId: string, bucket: ChannelBucketKey, channelId: string) {
		const channels = await this.listBucket(guildId, bucket);
		const updatedChannels = channels.filter((entry) => entry !== channelId);

		if (updatedChannels.length === channels.length) return { removed: false, channels };

		await this.updateBucket(guildId, bucket, updatedChannels);
		return { removed: true, channels: updatedChannels };
	}

	public async setBucket(guildId: string, bucket: ChannelBucketKey, channels: string[]) {
		const updatedChannels = [...new Set(channels)];
		await this.updateBucket(guildId, bucket, updatedChannels);
		return updatedChannels;
	}

	private async updateBucket(guildId: string, bucket: ChannelBucketKey, channels: string[]) {
		await this.getOrCreateSettings(guildId);
		await this.database
			.update(guildChannelSettings)
			.set({ [bucket]: [...new Set(channels)], updatedAt: new Date() })
			.where(eq(guildChannelSettings.guildId, guildId));
	}

	private normalizeBucket(value: unknown) {
		return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
	}
}
