import { eq } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guildRoleSettings, guilds } from '../database/schema';

export const roleBucketKeys = [
	'allowedAdminRoles',
	'allowedStaffRoles',
	'allowedTagAdminRoles',
	'allowedTagRoles',
	'ignoredSnipedRoles',
	'supportRoles'
] as const;

export type RoleBucketKey = (typeof roleBucketKeys)[number];

export class GuildRoleSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async getOrCreateSettings(guildId: string) {
		const existing = await this.database.select().from(guildRoleSettings).where(eq(guildRoleSettings.guildId, guildId)).limit(1);
		if (existing[0]) return existing[0];

		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const created = await this.database.insert(guildRoleSettings).values({ guildId }).onConflictDoNothing().returning();
		return created[0] ?? (await this.database.select().from(guildRoleSettings).where(eq(guildRoleSettings.guildId, guildId)).limit(1))[0];
	}

	public async listBucket(guildId: string, bucket: RoleBucketKey) {
		const settings = await this.getOrCreateSettings(guildId);
		return this.normalizeBucket(settings[bucket]);
	}

	public async getAllBuckets(guildId: string): Promise<Record<RoleBucketKey, string[]>> {
		const settings = await this.getOrCreateSettings(guildId);
		return roleBucketKeys.reduce(
			(accumulator, bucket) => {
				accumulator[bucket] = this.normalizeBucket(settings[bucket]);
				return accumulator;
			},
			{} as Record<RoleBucketKey, string[]>
		);
	}

	public async addRole(guildId: string, bucket: RoleBucketKey, roleId: string) {
		const roles = await this.listBucket(guildId, bucket);
		if (roles.includes(roleId)) return { added: false, roles };

		const updatedRoles = [...roles, roleId];
		await this.updateBucket(guildId, bucket, updatedRoles);
		return { added: true, roles: updatedRoles };
	}

	public async removeRole(guildId: string, bucket: RoleBucketKey, roleId: string) {
		const roles = await this.listBucket(guildId, bucket);
		const updatedRoles = roles.filter((entry) => entry !== roleId);

		if (updatedRoles.length === roles.length) return { removed: false, roles };

		await this.updateBucket(guildId, bucket, updatedRoles);
		return { removed: true, roles: updatedRoles };
	}

	public async setBucket(guildId: string, bucket: RoleBucketKey, roles: string[]) {
		const updatedRoles = [...new Set(roles)];
		await this.updateBucket(guildId, bucket, updatedRoles);
		return updatedRoles;
	}

	private async updateBucket(guildId: string, bucket: RoleBucketKey, roles: string[]) {
		await this.getOrCreateSettings(guildId);
		await this.database
			.update(guildRoleSettings)
			.set({ [bucket]: [...new Set(roles)], updatedAt: new Date() })
			.where(eq(guildRoleSettings.guildId, guildId));
	}

	private normalizeBucket(value: unknown) {
		return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
	}
}
