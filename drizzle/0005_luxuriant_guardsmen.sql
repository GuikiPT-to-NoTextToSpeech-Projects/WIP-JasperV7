CREATE TABLE "command_blacklist" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "command_blacklist_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"guild_id" varchar(20) NOT NULL,
	"user_id" varchar(20) NOT NULL,
	"command_name" varchar(128) NOT NULL,
	"reason" text,
	"blacklisted_by" varchar(20) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guild_ai_topic_settings" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "guild_ai_topic_settings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"guild_id" varchar(20) NOT NULL,
	"value" text NOT NULL,
	"user_prompt" varchar(255),
	"approved" boolean,
	"reviewed_by" varchar(20),
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guild_slowmode_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"message_threshold" integer DEFAULT 10 NOT NULL,
	"message_time_window" integer DEFAULT 30 NOT NULL,
	"cooldown_duration" integer DEFAULT 20 NOT NULL,
	"reset_time" integer DEFAULT 300 NOT NULL,
	"max_slowmode" integer DEFAULT 21600 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guild_topic_settings" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "guild_topic_settings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"guild_id" varchar(20) NOT NULL,
	"value" varchar(256) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guild_youtube_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"youtube_channel_url" text,
	"discord_channel_id" varchar(20),
	"last_sub_count" varchar(64),
	"update_interval_minutes" integer DEFAULT 30 NOT NULL,
	"last_time_updated" timestamp with time zone,
	"channel_name" varchar(255),
	"channel_avatar_url" varchar(512),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guild_support_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"support_forum_channel_id" varchar(20),
	"resolved_tag_id" varchar(20),
	"waiting_for_update_tag_id" varchar(20),
	"inactivity_reminder_minutes" integer DEFAULT 2880 NOT NULL,
	"auto_close_minutes" integer DEFAULT 1440 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_threads" (
	"thread_id" varchar(20) PRIMARY KEY NOT NULL,
	"guild_id" varchar(20) NOT NULL,
	"author_id" varchar(20) NOT NULL,
	"last_author_message_at" timestamp with time zone NOT NULL,
	"last_reminder_at" timestamp with time zone,
	"reminder_message_id" varchar(20),
	"reminder_count" integer DEFAULT 0 NOT NULL,
	"closed_at" timestamp with time zone,
	"last_author_message_id" varchar(20),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "support_tags" ADD COLUMN "footer" text;--> statement-breakpoint
ALTER TABLE "support_tags" ADD COLUMN "image_url" varchar(1024);--> statement-breakpoint
ALTER TABLE "command_blacklist" ADD CONSTRAINT "command_blacklist_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guild_ai_topic_settings" ADD CONSTRAINT "guild_ai_topic_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guild_slowmode_settings" ADD CONSTRAINT "guild_slowmode_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guild_topic_settings" ADD CONSTRAINT "guild_topic_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guild_youtube_settings" ADD CONSTRAINT "guild_youtube_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guild_support_settings" ADD CONSTRAINT "guild_support_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "support_threads" ADD CONSTRAINT "support_threads_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "command_blacklist_guild_user_command_unique" ON "command_blacklist" USING btree ("guild_id","user_id","command_name");--> statement-breakpoint
CREATE INDEX "command_blacklist_guild_idx" ON "command_blacklist" USING btree ("guild_id");--> statement-breakpoint
CREATE INDEX "command_blacklist_user_idx" ON "command_blacklist" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "guild_ai_topic_settings_guild_idx" ON "guild_ai_topic_settings" USING btree ("guild_id");--> statement-breakpoint
CREATE INDEX "guild_ai_topic_settings_approved_idx" ON "guild_ai_topic_settings" USING btree ("approved");--> statement-breakpoint
CREATE UNIQUE INDEX "guild_topic_settings_guild_value_unique" ON "guild_topic_settings" USING btree ("guild_id","value");--> statement-breakpoint
CREATE INDEX "guild_topic_settings_guild_idx" ON "guild_topic_settings" USING btree ("guild_id");--> statement-breakpoint
CREATE INDEX "support_threads_guild_id_idx" ON "support_threads" USING btree ("guild_id");--> statement-breakpoint
CREATE INDEX "support_threads_last_author_message_at_idx" ON "support_threads" USING btree ("last_author_message_at");--> statement-breakpoint
CREATE INDEX "support_threads_closed_at_idx" ON "support_threads" USING btree ("closed_at");