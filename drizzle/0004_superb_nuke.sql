CREATE TABLE "support_tags" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "support_tags_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"guild_id" varchar(20) NOT NULL,
	"name" varchar(64) NOT NULL,
	"title" varchar(256),
	"content" text NOT NULL,
	"created_by" varchar(20) NOT NULL,
	"updated_by" varchar(20) NOT NULL,
	"uses" integer DEFAULT 0 NOT NULL,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "support_tags" ADD CONSTRAINT "support_tags_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "support_tags_guild_name_unique" ON "support_tags" USING btree ("guild_id","name");--> statement-breakpoint
CREATE INDEX "support_tags_guild_id_idx" ON "support_tags" USING btree ("guild_id");