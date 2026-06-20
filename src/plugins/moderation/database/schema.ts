import { boolean, index, integer, text, timestamp, uniqueIndex, varchar, pgTable } from 'drizzle-orm/pg-core';
import { timestamps } from '../../../lib/database/columns';
import { guilds } from '../../guild-config/database/schema';

export const guildSlowmodeSettings = pgTable('guild_slowmode_settings', {
	guildId: varchar('guild_id', { length: 20 })
		.primaryKey()
		.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
	enabled: boolean('enabled').notNull().default(false),
	messageThreshold: integer('message_threshold').notNull().default(10),
	messageTimeWindow: integer('message_time_window').notNull().default(30),
	cooldownDuration: integer('cooldown_duration').notNull().default(20),
	resetTime: integer('reset_time').notNull().default(300),
	maxSlowmode: integer('max_slowmode').notNull().default(21600),
	...timestamps
});

export const guildTopicSettings = pgTable(
	'guild_topic_settings',
	{
		id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
		guildId: varchar('guild_id', { length: 20 })
			.notNull()
			.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		value: varchar('value', { length: 256 }).notNull(),
		...timestamps
	},
	(table) => [
		uniqueIndex('guild_topic_settings_guild_value_unique').on(table.guildId, table.value),
		index('guild_topic_settings_guild_idx').on(table.guildId)
	]
);

export const guildAiTopicSettings = pgTable(
	'guild_ai_topic_settings',
	{
		id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
		guildId: varchar('guild_id', { length: 20 })
			.notNull()
			.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		value: text('value').notNull(),
		userPrompt: varchar('user_prompt', { length: 255 }),
		approved: boolean('approved'),
		reviewedBy: varchar('reviewed_by', { length: 20 }),
		reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
		...timestamps
	},
	(table) => [index('guild_ai_topic_settings_guild_idx').on(table.guildId), index('guild_ai_topic_settings_approved_idx').on(table.approved)]
);

export const guildYouTubeSettings = pgTable('guild_youtube_settings', {
	guildId: varchar('guild_id', { length: 20 })
		.primaryKey()
		.references(() => guilds.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
	enabled: boolean('enabled').notNull().default(false),
	youtubeChannelUrl: text('youtube_channel_url'),
	discordChannelId: varchar('discord_channel_id', { length: 20 }),
	lastSubCount: varchar('last_sub_count', { length: 64 }),
	updateIntervalMinutes: integer('update_interval_minutes').notNull().default(30),
	lastTimeUpdated: timestamp('last_time_updated', { withTimezone: true }),
	channelName: varchar('channel_name', { length: 255 }),
	channelAvatarUrl: varchar('channel_avatar_url', { length: 512 }),
	...timestamps
});

export type GuildSlowmodeSettings = typeof guildSlowmodeSettings.$inferSelect;
export type NewGuildSlowmodeSettings = typeof guildSlowmodeSettings.$inferInsert;
export type GuildTopicSettings = typeof guildTopicSettings.$inferSelect;
export type NewGuildTopicSettings = typeof guildTopicSettings.$inferInsert;
export type GuildAiTopicSettings = typeof guildAiTopicSettings.$inferSelect;
export type NewGuildAiTopicSettings = typeof guildAiTopicSettings.$inferInsert;
export type GuildYouTubeSettings = typeof guildYouTubeSettings.$inferSelect;
export type NewGuildYouTubeSettings = typeof guildYouTubeSettings.$inferInsert;
