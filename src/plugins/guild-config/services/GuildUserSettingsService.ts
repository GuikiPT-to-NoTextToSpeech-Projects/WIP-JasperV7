import { eq } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds, guildUserSettings } from '../database/schema';

export const userBucketKeys = [
	'allowedAdminUsers',
	'allowedStaffUsers',
	'allowedTagAdminUsers',
	'allowedTagUsers',
	'ignoredSnipedUsers',
	'supportUsers'
] as const;

export type UserBucketKey = (typeof userBucketKeys)[number];

export class GuildUserSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async getOrCreateSettings(guildId: string) {
		const existing = await this.database.select().from(guildUserSettings).where(eq(guildUserSettings.guildId, guildId)).limit(1);
		if (existing[0]) return existing[0];

		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const created = await this.database.insert(guildUserSettings).values({ guildId }).onConflictDoNothing().returning();
		return created[0] ?? (await this.database.select().from(guildUserSettings).where(eq(guildUserSettings.guildId, guildId)).limit(1))[0];
	}

	public async listBucket(guildId: string, bucket: UserBucketKey) {
		const settings = await this.getOrCreateSettings(guildId);
		return this.normalizeBucket(settings[bucket]);
	}

	public async getAllBuckets(guildId: string): Promise<Record<UserBucketKey, string[]>> {
		const settings = await this.getOrCreateSettings(guildId);
		return userBucketKeys.reduce(
			(accumulator, bucket) => {
				accumulator[bucket] = this.normalizeBucket(settings[bucket]);
				return accumulator;
			},
			{} as Record<UserBucketKey, string[]>
		);
	}

	public async addUser(guildId: string, bucket: UserBucketKey, userId: string) {
		const users = await this.listBucket(guildId, bucket);
		if (users.includes(userId)) return { added: false, users };

		const updatedUsers = [...users, userId];
		await this.updateBucket(guildId, bucket, updatedUsers);
		return { added: true, users: updatedUsers };
	}

	public async removeUser(guildId: string, bucket: UserBucketKey, userId: string) {
		const users = await this.listBucket(guildId, bucket);
		const updatedUsers = users.filter((entry) => entry !== userId);

		if (updatedUsers.length === users.length) return { removed: false, users };

		await this.updateBucket(guildId, bucket, updatedUsers);
		return { removed: true, users: updatedUsers };
	}

	public async setBucket(guildId: string, bucket: UserBucketKey, users: string[]) {
		const updatedUsers = [...new Set(users)];
		await this.updateBucket(guildId, bucket, updatedUsers);
		return updatedUsers;
	}

	private async updateBucket(guildId: string, bucket: UserBucketKey, users: string[]) {
		await this.getOrCreateSettings(guildId);
		await this.database
			.update(guildUserSettings)
			.set({ [bucket]: [...new Set(users)], updatedAt: new Date() })
			.where(eq(guildUserSettings.guildId, guildId));
	}

	private normalizeBucket(value: unknown) {
		return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
	}
}
