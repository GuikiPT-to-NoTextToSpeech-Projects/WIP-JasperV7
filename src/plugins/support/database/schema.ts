import { index, integer, jsonb, text, timestamp, uniqueIndex, varchar, pgTable } from 'drizzle-orm/pg-core';
import { timestamps } from '../../../lib/database/columns';
import { guilds } from '../../guild-config/database/schema';
import type { SupportTagMessageData } from '../lib/supportTagMessages';

export const supportTags = pgTable(
	'support_tags',
	{
		id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
		guildId: varchar('guild_id', { length: 20 })
			.notNull()
			.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		name: varchar('name', { length: 64 }).notNull(),
		title: varchar('title', { length: 256 }),
		content: text('content').notNull(),
		footer: text('footer'),
		imageUrl: varchar('image_url', { length: 1024 }),
		messageData: jsonb('message_data').$type<SupportTagMessageData>(),
		createdBy: varchar('created_by', { length: 20 }).notNull(),
		updatedBy: varchar('updated_by', { length: 20 }).notNull(),
		uses: integer('uses').notNull().default(0),
		lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
		...timestamps
	},
	(table) => [uniqueIndex('support_tags_guild_name_unique').on(table.guildId, table.name), index('support_tags_guild_id_idx').on(table.guildId)]
);

export const guildSupportSettings = pgTable('guild_support_settings', {
	guildId: varchar('guild_id', { length: 20 })
		.primaryKey()
		.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
	supportForumChannelId: varchar('support_forum_channel_id', { length: 20 }),
	resolvedTagId: varchar('resolved_tag_id', { length: 20 }),
	waitingForUpdateTagId: varchar('waiting_for_update_tag_id', { length: 20 }),
	inactivityReminderMinutes: integer('inactivity_reminder_minutes').notNull().default(2880),
	autoCloseMinutes: integer('auto_close_minutes').notNull().default(1440),
	...timestamps
});

export const supportThreads = pgTable(
	'support_threads',
	{
		threadId: varchar('thread_id', { length: 20 }).primaryKey(),
		guildId: varchar('guild_id', { length: 20 })
			.notNull()
			.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		authorId: varchar('author_id', { length: 20 }).notNull(),
		lastAuthorMessageAt: timestamp('last_author_message_at', { withTimezone: true }).notNull(),
		lastReminderAt: timestamp('last_reminder_at', { withTimezone: true }),
		reminderMessageId: varchar('reminder_message_id', { length: 20 }),
		reminderCount: integer('reminder_count').notNull().default(0),
		closedAt: timestamp('closed_at', { withTimezone: true }),
		lastAuthorMessageId: varchar('last_author_message_id', { length: 20 }),
		...timestamps
	},
	(table) => [
		index('support_threads_guild_id_idx').on(table.guildId),
		index('support_threads_last_author_message_at_idx').on(table.lastAuthorMessageAt),
		index('support_threads_closed_at_idx').on(table.closedAt)
	]
);

export type SupportTag = typeof supportTags.$inferSelect;
export type NewSupportTag = typeof supportTags.$inferInsert;
export type GuildSupportSettings = typeof guildSupportSettings.$inferSelect;
export type NewGuildSupportSettings = typeof guildSupportSettings.$inferInsert;
export type SupportThread = typeof supportThreads.$inferSelect;
export type NewSupportThread = typeof supportThreads.$inferInsert;
