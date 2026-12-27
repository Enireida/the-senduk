UPDATE categories SET size_system = CASE slug WHEN 'gowns' THEN 'letter' WHEN 'bridal' THEN 'letter' WHEN 'suits' THEN 'eu_suit' WHEN 'occasion-shoes' THEN 'eu_shoe' END;--> statement-breakpoint

-- Sellers write their own content. Status is not in the list: publishing, hiding and removing go through system code.
GRANT INSERT ON listings TO senduk_app;--> statement-breakpoint
GRANT UPDATE (title, description, category_id, brand_id, size_id, condition, colours, material, measurements, price, parcel_size, city, updated_at) ON listings TO senduk_app;--> statement-breakpoint
CREATE POLICY listings_create ON listings FOR INSERT TO senduk_app WITH CHECK (seller_id = app_user_id() AND status = 'draft' AND published_at IS NULL);--> statement-breakpoint
CREATE POLICY listings_edit_own ON listings FOR UPDATE TO senduk_app USING (seller_id = app_user_id() AND status IN ('draft', 'active', 'hidden')) WITH CHECK (seller_id = app_user_id());--> statement-breakpoint

GRANT INSERT, DELETE ON listing_photos TO senduk_app;--> statement-breakpoint
GRANT UPDATE (position, shows_defect) ON listing_photos TO senduk_app;--> statement-breakpoint
CREATE POLICY listing_photos_add ON listing_photos FOR INSERT TO senduk_app WITH CHECK (EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_id AND l.seller_id = app_user_id() AND l.status IN ('draft', 'active', 'hidden')));--> statement-breakpoint
CREATE POLICY listing_photos_edit ON listing_photos FOR UPDATE TO senduk_app USING (EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_id AND l.seller_id = app_user_id() AND l.status IN ('draft', 'active', 'hidden')));--> statement-breakpoint
CREATE POLICY listing_photos_remove ON listing_photos FOR DELETE TO senduk_app USING (EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_id AND l.seller_id = app_user_id() AND l.status IN ('draft', 'active', 'hidden')));--> statement-breakpoint
-- Checked at commit, so photos can swap places.
DROP INDEX listing_photos_position;--> statement-breakpoint
ALTER TABLE listing_photos ADD CONSTRAINT listing_photos_position UNIQUE (listing_id, position) DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint

-- Brand names are typed by sellers and shown on their items. `approved` only decides what search will suggest.
DROP POLICY brands_read ON brands;--> statement-breakpoint
CREATE POLICY brands_read ON brands FOR SELECT TO senduk_app USING (true);--> statement-breakpoint

GRANT SELECT, INSERT ON reports TO senduk_app;--> statement-breakpoint
CREATE POLICY reports_own ON reports FOR SELECT TO senduk_app USING (reporter_id = app_user_id());--> statement-breakpoint
CREATE POLICY reports_create ON reports FOR INSERT TO senduk_app WITH CHECK (reporter_id = app_user_id() AND handled_at IS NULL);--> statement-breakpoint
-- The seller learns what was decided and why, never who decided or who reported.
GRANT SELECT (id, listing_id, action, reason, created_at) ON moderation_actions TO senduk_app;--> statement-breakpoint
CREATE POLICY moderation_actions_seller ON moderation_actions FOR SELECT TO senduk_app USING (EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_id AND l.seller_id = app_user_id()));--> statement-breakpoint

-- Binds system code too.
CREATE FUNCTION guard_listing_status() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.status = 'active' AND OLD.status IN ('draft', 'hidden', 'removed') THEN
    IF OLD.status = 'removed' THEN RAISE EXCEPTION 'a removed listing is first restored to hidden' USING ERRCODE = 'restrict_violation'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.listing_photos p WHERE p.listing_id = NEW.id AND p.processed_at IS NOT NULL) THEN RAISE EXCEPTION 'listing needs a photo' USING ERRCODE = 'check_violation'; END IF;
    IF NEW.condition IN ('good', 'worn') AND NOT EXISTS (SELECT 1 FROM public.listing_photos p WHERE p.listing_id = NEW.id AND p.shows_defect) THEN RAISE EXCEPTION 'listing needs a photo of the defect' USING ERRCODE = 'check_violation'; END IF;
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER listings_status_guard BEFORE UPDATE ON listings FOR EACH ROW EXECUTE FUNCTION guard_listing_status();
