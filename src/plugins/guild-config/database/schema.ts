import { relations, sql } from 'drizzle-orm';
import { boolean, index, jsonb, primaryKey, varchar, pgTable } from 'drizzle-orm/pg-core';
import { timestamps } from '../../../lib/database/columns';

export const guilds = pgTable('guilds', {
	id: varchar('id', { length: 20 }).primaryKey(),
	prefix: varchar('prefix', { length: 16 }),
	...timestamps
});

export const guildEnabledPlugins = pgTable(
	'guild_enabled_plugins',
	{
		guildId: varchar('guild_id', { length: 20 })
			.notNull()
			.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		pluginId: varchar('plugin_id', { length: 64 }).notNull(),
		enabled: boolean('enabled').notNull().default(true),
		...timestamps
	},
	(table) => [primaryKey({ columns: [table.guildId, table.pluginId] }), index('guild_enabled_plugins_plugin_id_idx').on(table.pluginId)]
);

export interface GuildPluginPermissionConfig {
	roles?: string[];
	users?: string[];
	channels?: string[];
	allowManageGuild?: boolean;
	allowUnconfiguredChannels?: boolean;
}

export const guildPluginPermissionSettings = pgTable(
	'guild_plugin_permission_settings',
	{
		guildId: varchar('guild_id', { length: 20 })
			.notNull()
			.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		pluginId: varchar('plugin_id', { length: 64 }).notNull(),
		permissions: jsonb('permissions')
			.$type<Record<string, GuildPluginPermissionConfig>>()
			.notNull()
			.default(sql`'{}'::jsonb`),
		...timestamps
	},
	(table) => [primaryKey({ columns: [table.guildId, table.pluginId] }), index('guild_plugin_permission_settings_plugin_id_idx').on(table.pluginId)]
);

export const guildRoleSettings = pgTable('guild_role_settings', {
	guildId: varchar('guild_id', { length: 20 })
		.primaryKey()
		.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
	allowedAdminRoles: jsonb('allowed_admin_roles')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	allowedStaffRoles: jsonb('allowed_staff_roles')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	allowedTagAdminRoles: jsonb('allowed_tag_admin_roles')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	allowedTagRoles: jsonb('allowed_tag_roles')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	ignoredSnipedRoles: jsonb('ignored_sniped_roles')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	supportRoles: jsonb('support_roles')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	...timestamps
});

export const guildChannelSettings = pgTable('guild_channel_settings', {
	guildId: varchar('guild_id', { length: 20 })
		.primaryKey()
		.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
	allowedSnipeChannels: jsonb('allowed_snipe_channels')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	allowedTagChannels: jsonb('allowed_tag_channels')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	automaticSlowmodeChannels: jsonb('automatic_slowmode_channels')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	...timestamps
});

export const guildUserSettings = pgTable('guild_user_settings', {
	guildId: varchar('guild_id', { length: 20 })
		.primaryKey()
		.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
	allowedAdminUsers: jsonb('allowed_admin_users')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	allowedStaffUsers: jsonb('allowed_staff_users')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	allowedTagAdminUsers: jsonb('allowed_tag_admin_users')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	allowedTagUsers: jsonb('allowed_tag_users')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	ignoredSnipedUsers: jsonb('ignored_sniped_users')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	supportUsers: jsonb('support_users')
		.$type<string[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	...timestamps
});

export const guildsRelations = relations(guilds, ({ many, one }) => ({
	enabledPlugins: many(guildEnabledPlugins),
	pluginPermissionSettings: many(guildPluginPermissionSettings),
	roleSettings: one(guildRoleSettings, {
		fields: [guilds.id],
		references: [guildRoleSettings.guildId]
	}),
	channelSettings: one(guildChannelSettings, {
		fields: [guilds.id],
		references: [guildChannelSettings.guildId]
	}),
	userSettings: one(guildUserSettings, {
		fields: [guilds.id],
		references: [guildUserSettings.guildId]
	})
}));

export const guildEnabledPluginsRelations = relations(guildEnabledPlugins, ({ one }) => ({
	guild: one(guilds, {
		fields: [guildEnabledPlugins.guildId],
		references: [guilds.id]
	})
}));

export const guildPluginPermissionSettingsRelations = relations(guildPluginPermissionSettings, ({ one }) => ({
	guild: one(guilds, {
		fields: [guildPluginPermissionSettings.guildId],
		references: [guilds.id]
	})
}));

export const guildRoleSettingsRelations = relations(guildRoleSettings, ({ one }) => ({
	guild: one(guilds, {
		fields: [guildRoleSettings.guildId],
		references: [guilds.id]
	})
}));

export const guildChannelSettingsRelations = relations(guildChannelSettings, ({ one }) => ({
	guild: one(guilds, {
		fields: [guildChannelSettings.guildId],
		references: [guilds.id]
	})
}));

export const guildUserSettingsRelations = relations(guildUserSettings, ({ one }) => ({
	guild: one(guilds, {
		fields: [guildUserSettings.guildId],
		references: [guilds.id]
	})
}));
