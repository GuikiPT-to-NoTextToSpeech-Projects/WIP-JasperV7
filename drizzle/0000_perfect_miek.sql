CREATE TABLE "guild_enabled_plugins" (
	"guild_id" varchar(20) NOT NULL,
	"plugin_id" varchar(64) NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guild_enabled_plugins_guild_id_plugin_id_pk" PRIMARY KEY("guild_id","plugin_id")
);
--> statement-breakpoint
CREATE TABLE "guilds" (
	"id" varchar(20) PRIMARY KEY NOT NULL,
	"prefix" varchar(16),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guild_enabled_plugins" ADD CONSTRAINT "guild_enabled_plugins_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "guild_enabled_plugins_plugin_id_idx" ON "guild_enabled_plugins" USING btree ("plugin_id");