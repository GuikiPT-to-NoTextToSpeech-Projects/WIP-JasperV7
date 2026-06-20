import { index, integer, jsonb, text, timestamp, uniqueIndex, varchar, pgTable } from 'drizzle-orm/pg-core';
import { timestamps } from '../../../lib/database/columns';
import { guilds } from '../../guild-config/database/schema';
import type { SupportTagMessageData } from '../../support/lib/supportTagMessages';

export const staffTags = pgTable(
  'staff_tags',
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
  (table) => [uniqueIndex('staff_tags_guild_name_unique').on(table.guildId, table.name), index('staff_tags_guild_id_idx').on(table.guildId)]
);

export type StaffTag = typeof staffTags.$inferSelect;
export type NewStaffTag = typeof staffTags.$inferInsert;
