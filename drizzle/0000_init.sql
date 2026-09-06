CREATE TYPE "public"."fulfillment" AS ENUM('pickup', 'delivery');--> statement-breakpoint
CREATE TYPE "public"."order_source" AS ENUM('web', 'instagram', 'tiktok', 'walk-in');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('pending', 'confirmed', 'ready_for_pickup', 'picked_up', 'shipped', 'delivered', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."product_kind" AS ENUM('lot', 'piece');--> statement-breakpoint
CREATE TYPE "public"."target_audience" AS ENUM('femme', 'homme', 'mixte', 'enfant');--> statement-breakpoint
CREATE TABLE "commune" (
	"code" varchar(5) PRIMARY KEY NOT NULL,
	"wilaya_code" varchar(2) NOT NULL,
	"name_fr" varchar(120) NOT NULL,
	"name_ar" varchar(120) NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "customer_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"first_name" varchar(80) NOT NULL,
	"last_name" varchar(80) NOT NULL,
	"phone" varchar(10) NOT NULL,
	"wilaya_code" varchar(2),
	"commune" varchar(120),
	"address" text,
	"marketing_consent" boolean DEFAULT false NOT NULL,
	"marketing_consent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text,
	CONSTRAINT "customer_phone_check" CHECK ("customer"."phone" ~ '^0[567][0-9]{8}$')
);
--> statement-breakpoint
CREATE TABLE "order" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "order_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"order_number" varchar(20) NOT NULL,
	"customer_id" integer NOT NULL,
	"fulfillment" "fulfillment" NOT NULL,
	"status" "order_status" DEFAULT 'pending' NOT NULL,
	"subtotal_dzd" integer NOT NULL,
	"shipping_dzd" integer DEFAULT 0 NOT NULL,
	"total_dzd" integer NOT NULL,
	"wilaya_code" varchar(2),
	"commune" varchar(120),
	"address" text,
	"pickup_deadline" timestamp with time zone,
	"yalidine_tracking" varchar(60),
	"cancel_reason" text,
	"source" "order_source" DEFAULT 'web' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_subtotal_dzd_check" CHECK ("order"."subtotal_dzd" >= 0),
	CONSTRAINT "order_shipping_dzd_check" CHECK ("order"."shipping_dzd" >= 0),
	CONSTRAINT "order_total_dzd_check" CHECK ("order"."total_dzd" >= 0),
	CONSTRAINT "order_cancel_reason_check" CHECK ("order"."status" <> 'cancelled' OR "order"."cancel_reason" IS NOT NULL),
	CONSTRAINT "order_delivery_fields_check" CHECK (("order"."fulfillment" = 'delivery' AND "order"."wilaya_code" IS NOT NULL AND "order"."commune" IS NOT NULL AND "order"."address" IS NOT NULL) OR ("order"."fulfillment" = 'pickup' AND "order"."wilaya_code" IS NULL AND "order"."commune" IS NULL AND "order"."address" IS NULL)),
	CONSTRAINT "order_pickup_deadline_check" CHECK (("order"."fulfillment" = 'pickup' AND "order"."pickup_deadline" IS NOT NULL) OR ("order"."fulfillment" = 'delivery' AND "order"."pickup_deadline" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "order_event" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "order_event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"order_id" integer NOT NULL,
	"from_status" "order_status",
	"to_status" "order_status" NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_item" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "order_item_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"order_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"variant_id" integer,
	"name_snapshot" varchar(300) NOT NULL,
	"unit_price_dzd" integer NOT NULL,
	"qty" integer NOT NULL,
	CONSTRAINT "order_item_unit_price_dzd_check" CHECK ("order_item"."unit_price_dzd" >= 0),
	CONSTRAINT "order_item_qty_check" CHECK ("order_item"."qty" > 0)
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "product_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"slug" varchar(120) NOT NULL,
	"kind" "product_kind" NOT NULL,
	"name_fr" varchar(200) NOT NULL,
	"name_ar" varchar(200) NOT NULL,
	"description_fr" text,
	"description_ar" text,
	"price_dzd" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"weight_kg" integer,
	"target_audience" "target_audience",
	"brand" varchar(100),
	"category" varchar(60),
	CONSTRAINT "product_price_dzd_check" CHECK ("product"."price_dzd" >= 0),
	CONSTRAINT "product_weight_kg_check" CHECK ("product"."weight_kg" IS NULL OR "product"."weight_kg" > 0),
	CONSTRAINT "product_lot_fields_check" CHECK (("product"."kind" = 'lot' AND "product"."weight_kg" IS NOT NULL AND "product"."target_audience" IS NOT NULL) OR ("product"."kind" = 'piece' AND "product"."weight_kg" IS NULL AND "product"."target_audience" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "product_image" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "product_image_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"product_id" integer NOT NULL,
	"url" varchar(500) NOT NULL,
	"alt_fr" varchar(200),
	"alt_ar" varchar(200),
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "product_image_position_check" CHECK ("product_image"."position" >= 0)
);
--> statement-breakpoint
CREATE TABLE "shipping_rate" (
	"wilaya_code" varchar(2) PRIMARY KEY NOT NULL,
	"price_dzd" integer NOT NULL,
	"stopdesk_price_dzd" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "shipping_rate_price_dzd_check" CHECK ("shipping_rate"."price_dzd" >= 0),
	CONSTRAINT "shipping_rate_stopdesk_price_dzd_check" CHECK ("shipping_rate"."stopdesk_price_dzd" >= 0)
);
--> statement-breakpoint
CREATE TABLE "variant" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "variant_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"product_id" integer NOT NULL,
	"size" varchar(20) NOT NULL,
	"color" varchar(40) NOT NULL,
	"stock_qty" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "variant_stock_qty_check" CHECK ("variant"."stock_qty" >= 0)
);
--> statement-breakpoint
CREATE TABLE "wilaya" (
	"code" varchar(2) PRIMARY KEY NOT NULL,
	"name_fr" varchar(120) NOT NULL,
	"name_ar" varchar(120) NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commune" ADD CONSTRAINT "commune_wilaya_code_wilaya_code_fk" FOREIGN KEY ("wilaya_code") REFERENCES "public"."wilaya"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer" ADD CONSTRAINT "customer_wilaya_code_wilaya_code_fk" FOREIGN KEY ("wilaya_code") REFERENCES "public"."wilaya"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_wilaya_code_wilaya_code_fk" FOREIGN KEY ("wilaya_code") REFERENCES "public"."wilaya"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_variant_id_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variant"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_image" ADD CONSTRAINT "product_image_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipping_rate" ADD CONSTRAINT "shipping_rate_wilaya_code_wilaya_code_fk" FOREIGN KEY ("wilaya_code") REFERENCES "public"."wilaya"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variant" ADD CONSTRAINT "variant_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "commune_wilaya_code_idx" ON "commune" USING btree ("wilaya_code");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_phone_unique" ON "customer" USING btree ("phone");--> statement-breakpoint
CREATE UNIQUE INDEX "order_order_number_unique" ON "order" USING btree ("order_number");--> statement-breakpoint
CREATE INDEX "order_status_idx" ON "order" USING btree ("status");--> statement-breakpoint
CREATE INDEX "order_created_at_idx" ON "order" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "order_customer_id_idx" ON "order" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "order_event_order_id_idx" ON "order_event" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_item_order_id_idx" ON "order_item" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "product_slug_unique" ON "product" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "product_kind_active_idx" ON "product" USING btree ("kind","active");--> statement-breakpoint
CREATE INDEX "product_image_product_position_idx" ON "product_image" USING btree ("product_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "variant_product_size_color_unique" ON "variant" USING btree ("product_id","size","color");