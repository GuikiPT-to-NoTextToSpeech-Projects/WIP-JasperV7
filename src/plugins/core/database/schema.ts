import { index, integer, jsonb, text, uniqueIndex, varchar, pgTable } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { timestamps } from '../../../lib/database/columns';
import { guilds } from '../../guild-config/database/schema';

export const auditLogEntries = pgTable(
	'audit_log_entries',
	{
		id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
		guildId: varchar('guild_id', { length: 20 }).references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		actorId: varchar('actor_id', { length: 20 }),
		action: varchar('action', { length: 128 }).notNull(),
		targetType: varchar('target_type', { length: 64 }),
		targetId: varchar('target_id', { length: 128 }),
		metadata: jsonb('metadata')
			.$type<Record<string, unknown>>()
			.notNull()
			.default(sql`'{}'::jsonb`),
		...timestamps
	},
	(table) => [
		index('audit_log_entries_guild_idx').on(table.guildId),
		index('audit_log_entries_actor_idx').on(table.actorId),
		index('audit_log_entries_action_idx').on(table.action)
	]
);

export const commandBlacklist = pgTable(
	'command_blacklist',
	{
		id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
		guildId: varchar('guild_id', { length: 20 })
			.notNull()
			.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		userId: varchar('user_id', { length: 20 }).notNull(),
		commandName: varchar('command_name', { length: 128 }).notNull(),
		reason: text('reason'),
		blacklistedBy: varchar('blacklisted_by', { length: 20 }).notNull(),
		...timestamps
	},
	(table) => [
		uniqueIndex('command_blacklist_guild_user_command_unique').on(table.guildId, table.userId, table.commandName),
		index('command_blacklist_guild_idx').on(table.guildId),
		index('command_blacklist_user_idx').on(table.userId)
	]
);

export type CommandBlacklist = typeof commandBlacklist.$inferSelect;
export type AuditLogEntry = typeof auditLogEntries.$inferSelect;
