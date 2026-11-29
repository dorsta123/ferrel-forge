CREATE TYPE "public"."campaign_size" AS ENUM('small', 'medium', 'large');--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"license_id" uuid NOT NULL,
	"platform" "ad_platform" NOT NULL,
	"external_id" text NOT NULL,
	"name" text NOT NULL,
	"cities" text[] NOT NULL,
	"size" "campaign_size" NOT NULL,
	"starts_on" date NOT NULL,
	"simulated" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaigns_name" CHECK (char_length(btrim("campaigns"."name")) between 1 and 80 and "campaigns"."name" = btrim("campaigns"."name")),
	CONSTRAINT "campaigns_cities" CHECK (cardinality("campaigns"."cities") between 1 and 20 and "campaigns"."cities" <@ array['new-york', 'los-angeles', 'chicago', 'toronto', 'mexico-city', 'sao-paulo', 'buenos-aires', 'london', 'paris', 'berlin', 'madrid', 'lagos', 'johannesburg', 'dubai', 'mumbai', 'delhi', 'singapore', 'tokyo', 'seoul', 'sydney']::text[]),
	CONSTRAINT "campaigns_external_id" CHECK (char_length("campaigns"."external_id") between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_license_id_licenses_id_fk" FOREIGN KEY ("license_id") REFERENCES "public"."licenses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campaigns_license_id_idx" ON "campaigns" USING btree ("license_id");--> statement-breakpoint
CREATE UNIQUE INDEX "campaigns_platform_external_uniq" ON "campaigns" USING btree ("platform","external_id");