-- The seller packs the parcel but never needs the buyer's address or phone: the courier gets them. So members cannot read that column at all;
-- modules/orders shows it to its buyer.
REVOKE SELECT ON orders FROM senduk_app;--> statement-breakpoint
GRANT SELECT (id, number, buyer_id, seller_id, status, version, offer_id, payment_method, currency, items_total, shipping_total, buyer_fee, seller_commission, total, fee_rules, deadline_at, created_at, updated_at) ON orders TO senduk_app;--> statement-breakpoint

GRANT SELECT (id, order_id, tracking_code, is_return, status, method, created_at) ON shipments TO senduk_app;--> statement-breakpoint
CREATE POLICY shipments_parties ON shipments FOR SELECT TO senduk_app USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id));--> statement-breakpoint
GRANT SELECT ON payouts TO senduk_app;--> statement-breakpoint
CREATE POLICY payouts_own ON payouts FOR SELECT TO senduk_app USING (seller_id = app_user_id());--> statement-breakpoint

-- Binds system code too: once written, the people, the price and its parts never change. The address may be erased later (Law 124/2024).
CREATE FUNCTION guard_order_terms() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (NEW.number, NEW.buyer_id, NEW.seller_id, NEW.offer_id, NEW.payment_method, NEW.currency, NEW.items_total, NEW.shipping_total, NEW.buyer_fee, NEW.seller_commission, NEW.total, NEW.fee_rules)
     IS DISTINCT FROM (OLD.number, OLD.buyer_id, OLD.seller_id, OLD.offer_id, OLD.payment_method, OLD.currency, OLD.items_total, OLD.shipping_total, OLD.buyer_fee, OLD.seller_commission, OLD.total, OLD.fee_rules) THEN
    RAISE EXCEPTION 'the terms of an order never change' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER orders_terms_guard BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION guard_order_terms();--> statement-breakpoint

INSERT INTO settings (key, value) VALUES ('dispatch_days_cod', '3'), ('refused_shipping_payer', '"platform"');
