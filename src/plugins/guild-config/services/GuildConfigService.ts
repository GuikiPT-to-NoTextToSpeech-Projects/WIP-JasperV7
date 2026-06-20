import { and, eq } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import type { PluginManager } from '../../../lib/plugins/PluginManager';
import { guildEnabledPlugins, guilds } from '../database/schema';

export interface PluginState {
	id: string;
	name: string;
	version: string;
	guildToggleable: boolean;
	enabled: boolean;
}

export class GuildConfigService {
	public constructor(
		private readonly database: JasperDatabase,
		private readonly plugins: PluginManager
	) {}

	public async getOrCreateGuild(guildId: string) {
		const existing = await this.database.select().from(guilds).where(eq(guilds.id, guildId)).limit(1);
		if (existing[0]) return existing[0];

		const created = await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing().returning();
		return created[0] ?? (await this.database.select().from(guilds).where(eq(guilds.id, guildId)).limit(1))[0];
	}

	public async getPrefix(guildId: string) {
		const rows = await this.database.select({ prefix: guilds.prefix }).from(guilds).where(eq(guilds.id, guildId)).limit(1);
		return rows[0]?.prefix ?? null;
	}

	public async setPrefix(guildId: string, prefix: string | null) {
		const updatedAt = new Date();

		const rows = await this.database
			.insert(guilds)
			.values({ id: guildId, prefix, updatedAt })
			.onConflictDoUpdate({ target: guilds.id, set: { prefix, updatedAt } })
			.returning();

		return rows[0];
	}

	public async setPluginEnabled(guildId: string, pluginId: string, enabled: boolean) {
		const manifest = this.plugins.get(pluginId)?.manifest;
		if (!manifest) throw new Error(`Unknown plugin '${pluginId}'.`);
		if (!manifest.guildToggleable) throw new Error(`Plugin '${pluginId}' cannot be toggled per guild.`);

		await this.getOrCreateGuild(guildId);

		const updatedAt = new Date();
		const rows = await this.database
			.insert(guildEnabledPlugins)
			.values({ guildId, pluginId, enabled, updatedAt })
			.onConflictDoUpdate({ target: [guildEnabledPlugins.guildId, guildEnabledPlugins.pluginId], set: { enabled, updatedAt } })
			.returning();

		return rows[0];
	}

	public async isPluginEnabled(guildId: string, pluginId: string) {
		const manifest = this.plugins.get(pluginId)?.manifest;
		if (!manifest) return false;
		if (!manifest.guildToggleable) return true;

		const rows = await this.database
			.select({ enabled: guildEnabledPlugins.enabled })
			.from(guildEnabledPlugins)
			.where(and(eq(guildEnabledPlugins.guildId, guildId), eq(guildEnabledPlugins.pluginId, pluginId)))
			.limit(1);

		return rows[0]?.enabled ?? false;
	}

	public async listPluginStates(guildId: string): Promise<PluginState[]> {
		const persisted = await this.database.select().from(guildEnabledPlugins).where(eq(guildEnabledPlugins.guildId, guildId));

		return this.plugins
			.listManifests()
			.filter((plugin) => plugin.guildToggleable)
			.map((plugin) => {
				const state = persisted.find((entry) => entry.pluginId === plugin.id);

				return {
					id: plugin.id,
					name: plugin.name,
					version: plugin.version,
					guildToggleable: plugin.guildToggleable,
					enabled: state?.enabled ?? false
				};
			});
	}
}
