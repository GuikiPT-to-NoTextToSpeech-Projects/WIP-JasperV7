import { index, integer, uniqueIndex, varchar, pgTable } from 'drizzle-orm/pg-core';
import { timestamps } from '../../../lib/database/columns';
import { guilds } from '../../guild-config/database/schema';

export const guildStarEmbedderSettings = pgTable('guild_star_embedder_settings', {
	guildId: varchar('guild_id', { length: 20 })
		.primaryKey()
		.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
	skullboardChannelId: varchar('skullboard_channel_id', { length: 20 }),
	skullThreshold: integer('skull_threshold').notNull().default(3),
	skullEmoji: varchar('skull_emoji', { length: 128 }).notNull().default('💀'),
	...timestamps
});

export const starEmbedderMessages = pgTable(
	'star_embedder_messages',
	{
		id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
		guildId: varchar('guild_id', { length: 20 })
			.notNull()
			.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		originalMessageId: varchar('original_message_id', { length: 20 }).notNull(),
		originalChannelId: varchar('original_channel_id', { length: 20 }).notNull(),
		skullboardMessageId: varchar('skullboard_message_id', { length: 20 }),
		reactionCount: integer('reaction_count').notNull().default(0),
		...timestamps
	},
	(table) => [
		uniqueIndex('star_embedder_messages_guild_original_unique').on(table.guildId, table.originalMessageId),
		index('star_embedder_messages_guild_idx').on(table.guildId),
		index('star_embedder_messages_skullboard_idx').on(table.skullboardMessageId)
	]
);

export const starEmbedderBlacklistEntries = pgTable(
	'star_embedder_blacklist_entries',
	{
		id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
		guildId: varchar('guild_id', { length: 20 })
			.notNull()
			.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		entryId: varchar('entry_id', { length: 20 }).notNull(),
		type: varchar('type', { length: 16 }).$type<'channel' | 'category'>().notNull(),
		...timestamps
	},
	(table) => [
		uniqueIndex('star_embedder_blacklist_guild_entry_unique').on(table.guildId, table.entryId),
		index('star_embedder_blacklist_guild_idx').on(table.guildId)
	]
);

export type GuildStarEmbedderSettings = typeof guildStarEmbedderSettings.$inferSelect;
export type NewGuildStarEmbedderSettings = typeof guildStarEmbedderSettings.$inferInsert;
export type StarEmbedderMessage = typeof starEmbedderMessages.$inferSelect;
export type NewStarEmbedderMessage = typeof starEmbedderMessages.$inferInsert;
export type StarEmbedderBlacklistEntry = typeof starEmbedderBlacklistEntries.$inferSelect;
export type NewStarEmbedderBlacklistEntry = typeof starEmbedderBlacklistEntries.$inferInsert;
