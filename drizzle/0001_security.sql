-- User requests run as `senduk_app` (see src/shared/db/client.ts). The table owner is used only by
-- system code: registration, worker, webhooks, staff tools. RLS does not limit the owner.
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'senduk_app') THEN CREATE ROLE senduk_app NOLOGIN; END IF;
  EXECUTE format('GRANT senduk_app TO %I', current_user);
END $$;--> statement-breakpoint
CREATE FUNCTION app_user_id() RETURNS uuid LANGUAGE sql STABLE SET search_path = '' AS
$$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;--> statement-breakpoint

-- Every table is closed first. Supabase's own API roles never get access: the app does not use its Data API.
DO $$ DECLARE t record; r text; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, senduk_app', t.tablename);
  END LOOP;
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
    END IF;
  END LOOP;
END $$;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO senduk_app;--> statement-breakpoint

-- Phase 1 access only. Later phases add grants and policies together with the feature that needs them.
GRANT SELECT ON users TO senduk_app;--> statement-breakpoint
CREATE POLICY users_own ON users FOR SELECT TO senduk_app USING (id = app_user_id());--> statement-breakpoint

GRANT SELECT ON profiles TO senduk_app;--> statement-breakpoint
GRANT UPDATE (city, bio, avatar_path, holiday_mode, locale, updated_at) ON profiles TO senduk_app;--> statement-breakpoint
CREATE POLICY profiles_public ON profiles FOR SELECT TO senduk_app USING (true);--> statement-breakpoint
CREATE POLICY profiles_edit_own ON profiles FOR UPDATE TO senduk_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE, DELETE ON addresses TO senduk_app;--> statement-breakpoint
CREATE POLICY addresses_own ON addresses TO senduk_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());--> statement-breakpoint

GRANT SELECT ON consents TO senduk_app;--> statement-breakpoint
CREATE POLICY consents_own ON consents FOR SELECT TO senduk_app USING (user_id = app_user_id());--> statement-breakpoint

GRANT SELECT ON categories, category_attributes, brands, sizes TO senduk_app;--> statement-breakpoint
CREATE POLICY categories_read ON categories FOR SELECT TO senduk_app USING (active);--> statement-breakpoint
CREATE POLICY category_attributes_read ON category_attributes FOR SELECT TO senduk_app USING (true);--> statement-breakpoint
CREATE POLICY brands_read ON brands FOR SELECT TO senduk_app USING (approved);--> statement-breakpoint
CREATE POLICY sizes_read ON sizes FOR SELECT TO senduk_app USING (true);--> statement-breakpoint

GRANT SELECT ON listings, listing_photos TO senduk_app;--> statement-breakpoint
CREATE POLICY listings_read ON listings FOR SELECT TO senduk_app USING (status IN ('active', 'reserved', 'sold') OR seller_id = app_user_id());--> statement-breakpoint
CREATE POLICY listing_photos_read ON listing_photos FOR SELECT TO senduk_app USING (EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_id));--> statement-breakpoint

GRANT SELECT ON orders, order_items, order_events TO senduk_app;--> statement-breakpoint
CREATE POLICY orders_parties ON orders FOR SELECT TO senduk_app USING (app_user_id() IN (buyer_id, seller_id));--> statement-breakpoint
CREATE POLICY order_items_parties ON order_items FOR SELECT TO senduk_app USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id));--> statement-breakpoint
CREATE POLICY order_events_parties ON order_events FOR SELECT TO senduk_app USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id));--> statement-breakpoint

-- Rules below also bind the owner, so a bug in system code cannot break them.
CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS
$$ BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = 'restrict_violation'; END $$;--> statement-breakpoint
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['ledger_transactions', 'ledger_entries', 'audit_log', 'order_events'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.forbid_change()', t || '_append_only', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.forbid_change()', t || '_no_truncate', t);
  END LOOP;
END $$;--> statement-breakpoint

CREATE FUNCTION check_ledger_balance() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.ledger_entries WHERE transaction_id = NEW.transaction_id GROUP BY currency HAVING sum(amount) <> 0) THEN
    RAISE EXCEPTION 'ledger transaction % does not sum to zero', NEW.transaction_id USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER ledger_entries_balance AFTER INSERT ON ledger_entries DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_ledger_balance();--> statement-breakpoint

-- Only the state machine service (phase 5) sets app.order_transition, and only inside its own transaction.
CREATE FUNCTION guard_order_status() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND coalesce(current_setting('app.order_transition', true), '') <> 'on' THEN
    RAISE EXCEPTION 'order status changes only through the state machine' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER orders_status_guard BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION guard_order_status();
