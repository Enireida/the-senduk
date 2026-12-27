-- True when either person blocked the other. Runs as the owner, because a blocked person must not be able to read who blocked them.
CREATE FUNCTION are_blocked(a uuid, b uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT EXISTS (SELECT 1 FROM public.blocks WHERE (blocker_id = a AND blocked_id = b) OR (blocker_id = b AND blocked_id = a)) $$;--> statement-breakpoint
DO $$ DECLARE r text; BEGIN
  REVOKE ALL ON FUNCTION public.are_blocked(uuid, uuid) FROM PUBLIC;
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('REVOKE ALL ON FUNCTION public.are_blocked(uuid, uuid) FROM %I', r); END IF;
  END LOOP;
  GRANT EXECUTE ON FUNCTION public.are_blocked(uuid, uuid) TO senduk_app;
END $$;--> statement-breakpoint

GRANT SELECT, INSERT, DELETE ON blocks TO senduk_app;--> statement-breakpoint
CREATE POLICY blocks_own ON blocks TO senduk_app USING (blocker_id = app_user_id()) WITH CHECK (blocker_id = app_user_id());--> statement-breakpoint

-- A buyer opens a conversation about an item that is on sale. Nobody moves or closes one.
GRANT SELECT, INSERT ON conversations TO senduk_app;--> statement-breakpoint
CREATE POLICY conversations_parties ON conversations FOR SELECT TO senduk_app USING (app_user_id() IN (buyer_id, seller_id));--> statement-breakpoint
CREATE POLICY conversations_open ON conversations FOR INSERT TO senduk_app WITH CHECK (buyer_id = app_user_id() AND last_message_at IS NULL AND EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_id AND l.seller_id = conversations.seller_id AND l.status IN ('active', 'reserved')));--> statement-breakpoint

GRANT SELECT, INSERT ON messages TO senduk_app;--> statement-breakpoint
GRANT UPDATE (read_at) ON messages TO senduk_app;--> statement-breakpoint
CREATE POLICY messages_parties ON messages FOR SELECT TO senduk_app USING (EXISTS (SELECT 1 FROM conversations c WHERE c.id = conversation_id));--> statement-breakpoint
CREATE POLICY messages_write ON messages FOR INSERT TO senduk_app WITH CHECK (sender_id = app_user_id() AND kind = 'text' AND offer_id IS NULL AND photo_path IS NULL AND read_at IS NULL AND EXISTS (SELECT 1 FROM conversations c WHERE c.id = conversation_id));--> statement-breakpoint
CREATE POLICY messages_mark_read ON messages FOR UPDATE TO senduk_app USING (sender_id <> app_user_id() AND EXISTS (SELECT 1 FROM conversations c WHERE c.id = conversation_id));--> statement-breakpoint
ALTER TABLE messages ADD CONSTRAINT messages_body_length CHECK (char_length(body) <= 1000 AND (kind <> 'text' OR body <> ''));--> statement-breakpoint
ALTER TABLE messages ADD CONSTRAINT messages_offer_fk FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE;--> statement-breakpoint

-- Members read offers. Only system code writes them, after checking the rules in modules/offers/domain.
GRANT SELECT ON offers, offer_items TO senduk_app;--> statement-breakpoint
ALTER TABLE offer_items ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY offers_parties ON offers FOR SELECT TO senduk_app USING (buyer_id = app_user_id() OR EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_id AND l.seller_id = app_user_id()));--> statement-breakpoint
CREATE POLICY offer_items_parties ON offer_items FOR SELECT TO senduk_app USING (EXISTS (SELECT 1 FROM offers o WHERE o.id = offer_id));--> statement-breakpoint

-- A bundle is private to the buyer until they make an offer for it.
GRANT SELECT, INSERT ON bundles TO senduk_app;--> statement-breakpoint
CREATE POLICY bundles_own ON bundles TO senduk_app USING (buyer_id = app_user_id()) WITH CHECK (buyer_id = app_user_id() AND seller_id <> app_user_id());--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON bundle_items TO senduk_app;--> statement-breakpoint
CREATE POLICY bundle_items_own ON bundle_items TO senduk_app USING (EXISTS (SELECT 1 FROM bundles b WHERE b.id = bundle_id)) WITH CHECK (EXISTS (SELECT 1 FROM bundles b JOIN listings l ON l.seller_id = b.seller_id WHERE b.id = bundle_id AND l.id = listing_id AND l.status = 'active'));--> statement-breakpoint

GRANT SELECT ON notifications TO senduk_app;--> statement-breakpoint
GRANT UPDATE (read_at) ON notifications TO senduk_app;--> statement-breakpoint
CREATE POLICY notifications_own ON notifications FOR SELECT TO senduk_app USING (user_id = app_user_id());--> statement-breakpoint
CREATE POLICY notifications_mark_read ON notifications FOR UPDATE TO senduk_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());--> statement-breakpoint

-- The triggers below bind system code too.
CREATE FUNCTION guard_message() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE c public.conversations;
BEGIN
  SELECT * INTO c FROM public.conversations WHERE id = NEW.conversation_id;
  IF NEW.sender_id IS NOT NULL THEN
    IF NEW.sender_id NOT IN (c.buyer_id, c.seller_id) THEN RAISE EXCEPTION 'sender is not in this conversation' USING ERRCODE = 'restrict_violation'; END IF;
    IF public.are_blocked(c.buyer_id, c.seller_id) THEN RAISE EXCEPTION 'blocked' USING ERRCODE = 'restrict_violation'; END IF;
    IF EXISTS (SELECT 1 FROM public.users u WHERE u.id = NEW.sender_id AND u.suspended_at IS NOT NULL) THEN RAISE EXCEPTION 'suspended' USING ERRCODE = 'restrict_violation'; END IF;
  END IF;
  UPDATE public.conversations SET last_message_at = now() WHERE id = NEW.conversation_id;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER messages_guard BEFORE INSERT ON messages FOR EACH ROW EXECUTE FUNCTION guard_message();--> statement-breakpoint

CREATE FUNCTION guard_offer() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE seller uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT seller_id INTO seller FROM public.listings WHERE id = NEW.listing_id;
    IF seller = NEW.buyer_id THEN RAISE EXCEPTION 'offer on own item' USING ERRCODE = 'restrict_violation'; END IF;
    IF public.are_blocked(seller, NEW.buyer_id) THEN RAISE EXCEPTION 'blocked' USING ERRCODE = 'restrict_violation'; END IF;
    RETURN NEW;
  END IF;
  IF OLD.status <> 'open' OR (NEW.listing_id, NEW.buyer_id, NEW.by_buyer, NEW.amount, NEW.currency) IS DISTINCT FROM (OLD.listing_id, OLD.buyer_id, OLD.by_buyer, OLD.amount, OLD.currency) THEN
    RAISE EXCEPTION 'a closed offer never changes, and an open one only gets an answer' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER offers_guard BEFORE INSERT OR UPDATE ON offers FOR EACH ROW EXECUTE FUNCTION guard_offer();
