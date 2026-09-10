-- 0003 push_subscription: one row per browser of the OWNER that accepted
-- new-order notifications (Web Push). No customer link, no personal data:
-- an endpoint, two encryption keys, a truncated user agent and two dates.
-- The endpoint is UNIQUE so re-subscribing refreshes the row instead of
-- creating a second one that would double every notification.
CREATE TABLE "push_subscription" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "push_subscription_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" varchar(300),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_success_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "push_subscription_endpoint_unique" ON "push_subscription" USING btree ("endpoint");
