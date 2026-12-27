INSERT INTO categories (slug, name_sq, name_en, position) VALUES
 ('gowns', 'Fustane mbrëmjeje', 'Evening dresses', 1), ('bridal', 'Nusërore', 'Bridal', 2), ('suits', 'Kostume', 'Suits', 3),
 ('occasion-shoes', 'Këpucë', 'Shoes', 4), ('occasion-bags', 'Çanta', 'Bags', 5), ('shawls', 'Shalle dhe mantele', 'Shawls and wraps', 6);--> statement-breakpoint
INSERT INTO category_attributes (category_id, key, label_sq, label_en, unit, required)
SELECT c.id, a.key, a.sq, a.en, 'cm', a.req FROM categories c JOIN (VALUES
 ('gowns','bust','Gjoksi','Bust',true), ('gowns','waist','Beli','Waist',true), ('gowns','length','Gjatësia','Length',true),
 ('bridal','bust','Gjoksi','Bust',true), ('bridal','waist','Beli','Waist',true), ('bridal','length','Gjatësia','Length',true),
 ('suits','chest','Kraharori','Chest',true), ('suits','sleeve','Mënga','Sleeve',false), ('suits','inseam','Gjatësia e brendshme','Inseam',false),
 ('occasion-shoes','heel','Taka','Heel',false), ('occasion-bags','width','Gjerësia','Width',false), ('shawls','length','Gjatësia','Length',false)
) AS a(slug, key, sq, en, req) ON a.slug = c.slug;--> statement-breakpoint
INSERT INTO sizes (system, label, position) SELECT 'letter', s, n FROM unnest(ARRAY['XS','S','M','L','XL','XXL','3XL']) WITH ORDINALITY AS x(s, n);--> statement-breakpoint
INSERT INTO sizes (system, label, position) SELECT 'eu_shoe', n::text, n FROM generate_series(34, 47) n;--> statement-breakpoint
INSERT INTO sizes (system, label, position) SELECT 'eu_suit', n::text, n FROM generate_series(44, 60, 2) n;--> statement-breakpoint
INSERT INTO sizes (system, label, position) VALUES ('one', 'Një masë', 1);--> statement-breakpoint
INSERT INTO settings (key, value) VALUES ('buyer_fee', '{"fixed": 50, "bps": 500}'), ('seller_commission_bps', '0'), ('min_item_price', '300'), ('reservation_minutes', '30'), ('dispute_window_hours', '48');--> statement-breakpoint
INSERT INTO feature_flags (key, note) VALUES ('card_payments', 'Needs written legal confirmation before production'), ('smart_listing', 'Phase 9'), ('cod_platform_settlement', 'Courier pays everything to the platform'), ('open_before_paying', 'Only if the courier contract allows it');
