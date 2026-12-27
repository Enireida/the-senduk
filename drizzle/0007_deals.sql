CREATE TABLE "offer_items" (
	"offer_id" uuid NOT NULL,
	"listing_id" uuid NOT NULL,
	CONSTRAINT "offer_items_offer_id_listing_id_pk" PRIMARY KEY("offer_id","listing_id")
);
--> statement-breakpoint
ALTER TABLE "offer_items" ADD CONSTRAINT "offer_items_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_items" ADD CONSTRAINT "offer_items_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "offers_due_idx" ON "offers" USING btree ("expires_at") WHERE "offers"."status" = 'open';