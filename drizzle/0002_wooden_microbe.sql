CREATE TABLE "guild_role_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"allowed_admin_roles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allowed_staff_roles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allowed_tag_admin_roles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allowed_tag_roles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ignored_sniped_roles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"support_roles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guild_role_settings" ADD CONSTRAINT "guild_role_settings_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;