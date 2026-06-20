CREATE TABLE "guild_channel_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"allowed_snipe_channels" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allowed_tag_channels" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"automatic_slowmode_channels" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guild_user_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"allowed_admin_users" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allowed_staff_users" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allowed_tag_admin_users" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allowed_tag_users" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ignored_sniped_users" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"support_users" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guild_channel_settings" ADD CONSTRAINT "guild_channel_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guild_user_settings" ADD CONSTRAINT "guild_user_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;