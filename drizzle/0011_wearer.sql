CREATE TYPE "public"."wearer" AS ENUM('women', 'men', 'unisex');--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "wearer" "wearer";--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "wearer" "wearer";--> statement-breakpoint
GRANT UPDATE (wearer) ON listings TO senduk_app;--> statement-breakpoint
UPDATE categories SET wearer = 'women' WHERE slug IN ('gowns', 'bridal');--> statement-breakpoint
UPDATE listings l SET wearer = c.wearer FROM categories c WHERE c.id = l.category_id AND c.wearer IS NOT NULL;
