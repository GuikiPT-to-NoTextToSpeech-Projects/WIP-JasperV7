CREATE TABLE "guild_plugin_permission_settings" (
	"guild_id" varchar(20) NOT NULL,
	"plugin_id" varchar(64) NOT NULL,
	"permissions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guild_plugin_permission_settings_guild_id_plugin_id_pk" PRIMARY KEY("guild_id","plugin_id")
);
--> statement-breakpoint
ALTER TABLE "guild_plugin_permission_settings" ADD CONSTRAINT "guild_plugin_permission_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;
--> statement-breakpoint
CREATE INDEX "guild_plugin_permission_settings_plugin_id_idx" ON "guild_plugin_permission_settings" USING btree ("plugin_id");