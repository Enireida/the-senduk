-- Same letters for search: `këmishë` and `kemishe` become one word. The dictionary is named, so the result can never change and is safe in an index.
CREATE FUNCTION search_fold(value text) RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = '' AS
$$ SELECT lower(public.unaccent('public.unaccent'::regdictionary, value)) $$;--> statement-breakpoint

-- Title counts most, then category and brand, then material, colour, size and city, then the description.
-- Renaming a category or brand needs: UPDATE listings SET search_text = '' WHERE category_id = ... (the trigger rebuilds both columns).
CREATE FUNCTION fill_listing_search() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE category text; brand text; size text;
BEGIN
  SELECT concat_ws(' ', c.name_sq, c.name_en) INTO category FROM public.categories c WHERE c.id = NEW.category_id;
  SELECT b.name INTO brand FROM public.brands b WHERE b.id = NEW.brand_id;
  SELECT s.label INTO size FROM public.sizes s WHERE s.id = NEW.size_id;
  NEW.search_text := public.search_fold(concat_ws(' ', NEW.title, category, brand));
  NEW.search_vector :=
    setweight(to_tsvector('pg_catalog.simple', public.search_fold(NEW.title)), 'A') ||
    setweight(to_tsvector('pg_catalog.simple', public.search_fold(concat_ws(' ', category, brand))), 'B') ||
    setweight(to_tsvector('pg_catalog.simple', public.search_fold(concat_ws(' ', NEW.material, array_to_string(NEW.colours, ' '), size, NEW.city))), 'C') ||
    setweight(to_tsvector('pg_catalog.simple', public.search_fold(NEW.description)), 'D');
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER listings_search BEFORE INSERT OR UPDATE OF title, description, category_id, brand_id, size_id, colours, material, city, search_text, search_vector ON listings FOR EACH ROW EXECUTE FUNCTION fill_listing_search();--> statement-breakpoint
UPDATE listings SET search_text = '';--> statement-breakpoint

-- Row-level security stops Postgres from using the text index for members, because text operators are not marked leakproof.
-- These two run as the owner instead. They return only IDs of public, available items; the app then reads the rows under RLS.
CREATE FUNCTION search_listings(query tsquery) RETURNS TABLE (id uuid, rank real) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT l.id, ts_rank(l.search_vector, query) FROM public.listings l WHERE l.status = 'active' AND l.search_vector @@ query $$;--> statement-breakpoint
-- For typing mistakes: every word must look like some word of the title, category or brand. Short words must be closer, or `take` finds `jake`.
CREATE FUNCTION search_similar(words text[]) RETURNS TABLE (id uuid, rank real) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT l.id, m.average FROM public.listings l CROSS JOIN LATERAL (SELECT bool_and(public.word_similarity(w, l.search_text) >= CASE WHEN length(w) < 6 THEN 0.5 ELSE 0.4 END) AS alike, avg(public.word_similarity(w, l.search_text))::real AS average FROM unnest(words) w) m WHERE l.status = 'active' AND m.alike $$;--> statement-breakpoint
DO $$ DECLARE r text; f text; BEGIN
  FOREACH f IN ARRAY ARRAY['search_listings(tsquery)', 'search_similar(text[])'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', f);
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM %I', f, r); END IF;
    END LOOP;
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO senduk_app', f);
  END LOOP;
END $$;--> statement-breakpoint

ALTER TABLE search_synonyms ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON search_synonyms FROM PUBLIC, senduk_app;--> statement-breakpoint
GRANT SELECT ON search_synonyms TO senduk_app;--> statement-breakpoint
CREATE POLICY search_synonyms_read ON search_synonyms FOR SELECT TO senduk_app USING (true);--> statement-breakpoint
-- First list, written by us. The founder should review it.
INSERT INTO search_synonyms ("group", word) SELECT g, unnest(string_to_array(w, ' ')) FROM (VALUES
  ('dress', 'fustan fistan dress gown'), ('suit', 'kostum suit'), ('jacket', 'xhakete jacket blazer'), ('shirt', 'kemishe shirt'),
  ('shoes', 'kepuce shoes'), ('sandals', 'sandale sandals'), ('heel', 'take heel'), ('bag', 'cante bag purse'), ('shawl', 'shall shawl scarf'), ('wrap', 'mantel wrap'),
  ('bride', 'nuse nuserore bride bridal'), ('groom', 'dhender dhendri groom'), ('wedding', 'dasme martese wedding'), ('evening', 'mbremje evening'), ('engagement', 'fejese engagement'),
  ('satin', 'saten satin'), ('silk', 'mendafsh silk'), ('lace', 'dantelle lace'), ('cotton', 'pambuk cotton'), ('velvet', 'kadife velvet'), ('long', 'gjate long'), ('short', 'shkurter short'),
  ('black', 'zeze zi black'), ('white', 'bardhe white'), ('ivory', 'fildish ivory'), ('beige', 'bezhe beige'), ('grey', 'gri grey gray'), ('silver', 'argjend argjendte silver'), ('gold', 'ar arte gold'),
  ('yellow', 'verdhe yellow'), ('orange', 'portokalli orange'), ('red', 'kuqe red'), ('cherry', 'vishnje bordo cherry'), ('pink', 'roze pink'), ('purple', 'vjollce lejla purple'), ('blue', 'blu blue'), ('green', 'gjelber jeshile green'), ('brown', 'kafe brown')
) AS x(g, w);
