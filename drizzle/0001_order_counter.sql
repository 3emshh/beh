CREATE TABLE "order_counter" (
	"year" integer PRIMARY KEY NOT NULL,
	"last_number" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "order_counter_last_number_check" CHECK ("order_counter"."last_number" >= 0)
);
--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "lookup_token" varchar(32);--> statement-breakpoint
ALTER TABLE "order_item" ADD COLUMN "name_snapshot_ar" varchar(300);