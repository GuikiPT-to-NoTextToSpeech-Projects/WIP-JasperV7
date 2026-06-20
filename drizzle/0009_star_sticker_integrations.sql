CREATE TABLE "guild_star_embedder_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"skullboard_channel_id" varchar(20),
	"skull_threshold" integer DEFAULT 3 NOT NULL,
	"skull_emoji" varchar(128) DEFAULT '💀' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guild_sticker_sentinel_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"log_channel_id" varchar(20),
	"alert_mention" varchar(128),
	"delete_messages" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "star_embedder_blacklist_entries" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "star_embedder_blacklist_entries_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"guild_id" varchar(20) NOT NULL,
	"entry_id" varchar(20) NOT NULL,
	"type" varchar(16) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "star_embedder_messages" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "star_embedder_messages_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"guild_id" varchar(20) NOT NULL,
	"original_message_id" varchar(20) NOT NULL,
	"original_channel_id" varchar(20) NOT NULL,
	"skullboard_message_id" varchar(20),
	"reaction_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guild_star_embedder_settings" ADD CONSTRAINT "guild_star_embedder_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;
--> statement-breakpoint
ALTER TABLE "guild_sticker_sentinel_settings" ADD CONSTRAINT "guild_sticker_sentinel_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;
--> statement-breakpoint
ALTER TABLE "star_embedder_blacklist_entries" ADD CONSTRAINT "star_embedder_blacklist_entries_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;
--> statement-breakpoint
ALTER TABLE "star_embedder_messages" ADD CONSTRAINT "star_embedder_messages_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;
--> statement-breakpoint
CREATE UNIQUE INDEX "star_embedder_blacklist_guild_entry_unique" ON "star_embedder_blacklist_entries" USING btree ("guild_id","entry_id");
--> statement-breakpoint
CREATE INDEX "star_embedder_blacklist_guild_idx" ON "star_embedder_blacklist_entries" USING btree ("guild_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "star_embedder_messages_guild_original_unique" ON "star_embedder_messages" USING btree ("guild_id","original_message_id");
--> statement-breakpoint
CREATE INDEX "star_embedder_messages_guild_idx" ON "star_embedder_messages" USING btree ("guild_id");
--> statement-breakpoint
CREATE INDEX "star_embedder_messages_skullboard_idx" ON "star_embedder_messages" USING btree ("skullboard_message_id");
