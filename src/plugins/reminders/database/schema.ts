import { index, integer, text, timestamp, varchar, pgTable } from 'drizzle-orm/pg-core';
import { timestamps } from '../../../lib/database/columns';

export const reminders = pgTable(
	'reminders',
	{
		id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
		uuid: varchar('uuid', { length: 8 }).notNull().unique(),
		userId: varchar('user_id', { length: 20 }).notNull(),
		guildId: varchar('guild_id', { length: 20 }),
		channelId: varchar('channel_id', { length: 20 }).notNull(),
		message: text('message').notNull(),
		remindAt: timestamp('remind_at', { withTimezone: true }).notNull(),
		deliveredAt: timestamp('delivered_at', { withTimezone: true }),
		...timestamps
	},
	(table) => [
		index('reminders_remind_at_idx').on(table.remindAt),
		index('reminders_user_id_idx').on(table.userId),
		index('reminders_guild_id_idx').on(table.guildId)
	]
);
