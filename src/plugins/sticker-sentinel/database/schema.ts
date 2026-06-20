import { boolean, varchar, pgTable } from 'drizzle-orm/pg-core';
import { timestamps } from '../../../lib/database/columns';
import { guilds } from '../../guild-config/database/schema';

export const guildStickerSentinelSettings = pgTable('guild_sticker_sentinel_settings', {
	guildId: varchar('guild_id', { length: 20 })
		.primaryKey()
		.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
	logChannelId: varchar('log_channel_id', { length: 20 }),
	alertMention: varchar('alert_mention', { length: 128 }),
	deleteMessages: boolean('delete_messages').notNull().default(true),
	...timestamps
});

export type GuildStickerSentinelSettings = typeof guildStickerSentinelSettings.$inferSelect;
export type NewGuildStickerSentinelSettings = typeof guildStickerSentinelSettings.$inferInsert;
