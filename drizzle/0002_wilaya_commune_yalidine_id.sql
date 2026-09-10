ALTER TABLE "commune" ADD COLUMN "yalidine_id" integer;--> statement-breakpoint
ALTER TABLE "wilaya" ADD COLUMN "yalidine_id" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "commune_yalidine_id_unique" ON "commune" USING btree ("yalidine_id");--> statement-breakpoint
CREATE UNIQUE INDEX "wilaya_yalidine_id_unique" ON "wilaya" USING btree ("yalidine_id");