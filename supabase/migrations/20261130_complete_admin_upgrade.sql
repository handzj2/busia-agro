-- ============================================================================
-- Busia Farmers Supplies — Production migration (idempotent, safe on existing DBs)
-- Order (CRITICAL):
--   0) Ensure admin_profiles exists + is_active column BEFORE any function/policy uses it
--   1) SECURITY DEFINER helpers (after column exists)
--   2) Other tables / additive columns / regions / indexes / grants / RLS
-- Re-runnable after partial failure. Does not DROP or TRUNCATE content tables.
-- Run in Supabase SQL Editor after a backup.
-- ============================================================================

-- ── 0a. Ensure admin_profiles table exists (no-op if already present) ────────
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin', 'editor')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ── 0b. Add is_active (and related columns) on EXISTING installs ────────────
-- CREATE TABLE IF NOT EXISTS above is skipped when the table already exists
-- without is_active; this ALTER is the critical path for that case.
ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS full_name TEXT;

ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'editor';

-- Backfill only NULL is_active — never disable existing admins
UPDATE public.admin_profiles SET is_active = true WHERE is_active IS NULL;

-- Enforce NOT NULL + default after backfill (safe when no nulls remain)
DO $$ BEGIN
  ALTER TABLE public.admin_profiles ALTER COLUMN is_active SET DEFAULT true;
  ALTER TABLE public.admin_profiles ALTER COLUMN is_active SET NOT NULL;
EXCEPTION WHEN others THEN
  -- If NOT NULL fails, leave nullable with default; COALESCE in helpers still works
  NULL;
END $$;

-- Preserve known primary admin if row exists (does not insert if missing)
UPDATE public.admin_profiles
SET is_active = true
WHERE user_id = '50009d7e-7190-460b-b339-543865706d1d'
  AND (is_active IS DISTINCT FROM true);

-- Verify after migrate:
-- SELECT user_id, role, is_active FROM public.admin_profiles
-- WHERE user_id = '50009d7e-7190-460b-b339-543865706d1d';

-- ── 0c. Helpers AFTER is_active exists (SECURITY DEFINER, pinned search_path) ─
CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles p
    WHERE p.user_id = auth.uid()
      AND p.role IN ('admin', 'editor')
      AND COALESCE(p.is_active, true) = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles p
    WHERE p.user_id = auth.uid()
      AND p.role = 'admin'
      AND COALESCE(p.is_active, true) = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_staff() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_staff() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated, anon;

-- ── 1. Core tables (IF NOT EXISTS — preserve existing) ─────────────────────

-- admin_profiles already ensured in section 0a/0b

CREATE TABLE IF NOT EXISTS public.company_profile (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  tagline TEXT,
  founded_year INT,
  mission TEXT,
  vision TEXT,
  values JSONB DEFAULT '[]'::jsonb,
  regions_served JSONB DEFAULT '[]'::jsonb,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  address TEXT,
  map_embed_url TEXT,
  socials JSONB DEFAULT '[]'::jsonb,
  impact_stats JSONB DEFAULT '[]'::jsonb,
  trust_signals JSONB DEFAULT '[]'::jsonb,
  hours JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  display_order INT DEFAULT 0,
  published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT,
  short_description TEXT,
  description TEXT,
  specifications JSONB DEFAULT '[]'::jsonb,
  image TEXT,
  image_alt TEXT,
  images JSONB DEFAULT '[]'::jsonb,
  availability TEXT DEFAULT 'On request',
  display_order INT DEFAULT 0,
  published BOOLEAN DEFAULT true,
  region_id UUID,
  district_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  description TEXT,
  bullets JSONB DEFAULT '[]'::jsonb,
  image TEXT,
  display_order INT DEFAULT 0,
  published BOOLEAN DEFAULT true,
  region_id UUID,
  district_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.field_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  activity_date DATE,
  location TEXT,
  activity_type TEXT,
  excerpt TEXT,
  description TEXT,
  objectives JSONB DEFAULT '[]'::jsonb,
  results JSONB,
  metrics JSONB DEFAULT '[]'::jsonb,
  participants JSONB,
  partners JSONB DEFAULT '[]'::jsonb,
  cover_image TEXT,
  media JSONB DEFAULT '[]'::jsonb,
  gallery JSONB DEFAULT '[]'::jsonb,
  video_url TEXT,
  featured BOOLEAN DEFAULT false,
  published BOOLEAN DEFAULT true,
  region_id UUID,
  district_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT,
  name TEXT,
  client TEXT,
  partner TEXT,
  location TEXT,
  start_date DATE,
  end_date DATE,
  duration TEXT,
  status TEXT,
  excerpt TEXT,
  summary TEXT,
  overview TEXT,
  scope JSONB DEFAULT '[]'::jsonb,
  activities JSONB DEFAULT '[]'::jsonb,
  results JSONB,
  metrics JSONB DEFAULT '[]'::jsonb,
  cover_image TEXT,
  media JSONB DEFAULT '[]'::jsonb,
  gallery JSONB DEFAULT '[]'::jsonb,
  video_url TEXT,
  documents JSONB DEFAULT '[]'::jsonb,
  featured BOOLEAN DEFAULT false,
  published BOOLEAN DEFAULT true,
  region_id UUID,
  district_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.news (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT,
  cover_image TEXT,
  video_url TEXT,
  published_at TIMESTAMPTZ,
  published BOOLEAN DEFAULT true,
  region_id UUID,
  district_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('image', 'video', 'document')),
  url TEXT NOT NULL,
  alt_text TEXT,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tenders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  organization TEXT,
  description TEXT,
  opening_date DATE,
  closing_date DATE,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED', 'AWARDED', 'CANCELLED')),
  contact_note TEXT,
  published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tender_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_id UUID NOT NULL REFERENCES public.tenders(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  label TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied', 'archived')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.regions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.districts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  region_id UUID NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ── 2. Additive columns on existing installs ───────────────────────────────
DO $$ BEGIN
  ALTER TABLE public.products ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb;
  ALTER TABLE public.products ADD COLUMN IF NOT EXISTS region_id UUID;
  ALTER TABLE public.products ADD COLUMN IF NOT EXISTS district_id UUID;
  ALTER TABLE public.products ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
  ALTER TABLE public.products ADD COLUMN IF NOT EXISTS display_order INT DEFAULT 0;
  ALTER TABLE public.products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
  ALTER TABLE public.services ADD COLUMN IF NOT EXISTS region_id UUID;
  ALTER TABLE public.services ADD COLUMN IF NOT EXISTS district_id UUID;
  ALTER TABLE public.services ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
  ALTER TABLE public.services ADD COLUMN IF NOT EXISTS display_order INT DEFAULT 0;
  ALTER TABLE public.field_activities ADD COLUMN IF NOT EXISTS region_id UUID;
  ALTER TABLE public.field_activities ADD COLUMN IF NOT EXISTS district_id UUID;
  ALTER TABLE public.field_activities ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
  ALTER TABLE public.field_activities ADD COLUMN IF NOT EXISTS video_url TEXT;
  ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS region_id UUID;
  ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS district_id UUID;
  ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
  ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS video_url TEXT;
  ALTER TABLE public.news ADD COLUMN IF NOT EXISTS region_id UUID;
  ALTER TABLE public.news ADD COLUMN IF NOT EXISTS district_id UUID;
  ALTER TABLE public.news ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
  ALTER TABLE public.news ADD COLUMN IF NOT EXISTS video_url TEXT;
  ALTER TABLE public.product_categories ADD COLUMN IF NOT EXISTS display_order INT DEFAULT 0;
  ALTER TABLE public.product_categories ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
  ALTER TABLE public.tenders ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
EXCEPTION WHEN others THEN NULL;
END $$;

-- FKs for region/district (safe if already present)
DO $$ BEGIN
  ALTER TABLE public.products
    DROP CONSTRAINT IF EXISTS products_region_id_fkey,
    DROP CONSTRAINT IF EXISTS products_district_id_fkey;
  ALTER TABLE public.products
    ADD CONSTRAINT products_region_id_fkey FOREIGN KEY (region_id) REFERENCES public.regions(id) ON DELETE SET NULL,
    ADD CONSTRAINT products_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.districts(id) ON DELETE SET NULL;
EXCEPTION WHEN others THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE public.services
    DROP CONSTRAINT IF EXISTS services_region_id_fkey,
    DROP CONSTRAINT IF EXISTS services_district_id_fkey;
  ALTER TABLE public.services
    ADD CONSTRAINT services_region_id_fkey FOREIGN KEY (region_id) REFERENCES public.regions(id) ON DELETE SET NULL,
    ADD CONSTRAINT services_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.districts(id) ON DELETE SET NULL;
EXCEPTION WHEN others THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE public.field_activities
    DROP CONSTRAINT IF EXISTS field_activities_region_id_fkey,
    DROP CONSTRAINT IF EXISTS field_activities_district_id_fkey;
  ALTER TABLE public.field_activities
    ADD CONSTRAINT field_activities_region_id_fkey FOREIGN KEY (region_id) REFERENCES public.regions(id) ON DELETE SET NULL,
    ADD CONSTRAINT field_activities_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.districts(id) ON DELETE SET NULL;
EXCEPTION WHEN others THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE public.projects
    DROP CONSTRAINT IF EXISTS projects_region_id_fkey,
    DROP CONSTRAINT IF EXISTS projects_district_id_fkey;
  ALTER TABLE public.projects
    ADD CONSTRAINT projects_region_id_fkey FOREIGN KEY (region_id) REFERENCES public.regions(id) ON DELETE SET NULL,
    ADD CONSTRAINT projects_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.districts(id) ON DELETE SET NULL;
EXCEPTION WHEN others THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE public.news
    DROP CONSTRAINT IF EXISTS news_region_id_fkey,
    DROP CONSTRAINT IF EXISTS news_district_id_fkey;
  ALTER TABLE public.news
    ADD CONSTRAINT news_region_id_fkey FOREIGN KEY (region_id) REFERENCES public.regions(id) ON DELETE SET NULL,
    ADD CONSTRAINT news_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.districts(id) ON DELETE SET NULL;
EXCEPTION WHEN others THEN NULL;
END $$;

-- ── 3. Regions seed ────────────────────────────────────────────────────────
INSERT INTO public.regions (name, slug, display_order) VALUES
  ('Central', 'central', 1),
  ('Eastern', 'eastern', 2),
  ('Northern', 'northern', 3),
  ('Western', 'western', 4)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, display_order = EXCLUDED.display_order;

-- ── 4. Comprehensive Uganda districts (slug unique, linked to region) ──────
-- Reference set aligned to common administrative use; extend via admin/SQL as needed.
INSERT INTO public.districts (name, slug, region_id)
SELECT v.name, v.slug, r.id
FROM (VALUES
  -- Central
  ('Kampala', 'kampala', 'central'),
  ('Wakiso', 'wakiso', 'central'),
  ('Mukono', 'mukono', 'central'),
  ('Mpigi', 'mpigi', 'central'),
  ('Luweero', 'luweero', 'central'),
  ('Nakaseke', 'nakaseke', 'central'),
  ('Nakasongola', 'nakasongola', 'central'),
  ('Mityana', 'mityana', 'central'),
  ('Mubende', 'mubende', 'central'),
  ('Kassanda', 'kassanda', 'central'),
  ('Gomba', 'gomba', 'central'),
  ('Butambala', 'butambala', 'central'),
  ('Kalungu', 'kalungu', 'central'),
  ('Masaka', 'masaka', 'central'),
  ('Lwengo', 'lwengo', 'central'),
  ('Bukomansimbi', 'bukomansimbi', 'central'),
  ('Sembabule', 'sembabule', 'central'),
  ('Lyantonde', 'lyantonde', 'central'),
  ('Rakai', 'rakai', 'central'),
  ('Kyotera', 'kyotera', 'central'),
  ('Kalangala', 'kalangala', 'central'),
  ('Buvuma', 'buvuma', 'central'),
  ('Kayunga', 'kayunga', 'central'),
  ('Buikwe', 'buikwe', 'central'),
  ('Buvuma', 'buvuma-islands', 'central'),
  -- Eastern
  ('Busia', 'busia', 'eastern'),
  ('Mbale', 'mbale', 'eastern'),
  ('Bududa', 'bududa', 'eastern'),
  ('Manafwa', 'manafwa', 'eastern'),
  ('Namisindwa', 'namisindwa', 'eastern'),
  ('Butiru', 'butiru', 'eastern'),
  ('Tororo', 'tororo', 'eastern'),
  ('Jinja', 'jinja', 'eastern'),
  ('Iganga', 'iganga', 'eastern'),
  ('Bugiri', 'bugiri', 'eastern'),
  ('Mayuge', 'mayuge', 'eastern'),
  ('Kamuli', 'kamuli', 'eastern'),
  ('Buyende', 'buyende', 'eastern'),
  ('Luuka', 'luuka', 'eastern'),
  ('Kaliro', 'kaliro', 'eastern'),
  ('Namutumba', 'namutumba', 'eastern'),
  ('Pallisa', 'pallisa', 'eastern'),
  ('Kibuku', 'kibuku', 'eastern'),
  ('Budaka', 'budaka', 'eastern'),
  ('Butaleja', 'butaleja', 'eastern'),
  ('Sironko', 'sironko', 'eastern'),
  ('Bulambuli', 'bulambuli', 'eastern'),
  ('Kapchorwa', 'kapchorwa', 'eastern'),
  ('Kween', 'kween', 'eastern'),
  ('Bukwo', 'bukwo', 'eastern'),
  ('Soroti', 'soroti', 'eastern'),
  ('Serere', 'serere', 'eastern'),
  ('Kaberamaido', 'kaberamaido', 'eastern'),
  ('Kalaki', 'kalaki', 'eastern'),
  ('Amuria', 'amuria', 'eastern'),
  ('Kapelebyong', 'kapelebyong', 'eastern'),
  ('Katakwi', 'katakwi', 'eastern'),
  ('Ngora', 'ngora', 'eastern'),
  ('Kumi', 'kumi', 'eastern'),
  ('Bukedea', 'bukedea', 'eastern'),
  -- Northern
  ('Gulu', 'gulu', 'northern'),
  ('Omoro', 'omoro', 'northern'),
  ('Amuru', 'amuru', 'northern'),
  ('Nwoya', 'nwoya', 'northern'),
  ('Kitgum', 'kitgum', 'northern'),
  ('Lamwo', 'lamwo', 'northern'),
  ('Pader', 'pader', 'northern'),
  ('Agago', 'agago', 'northern'),
  ('Lira', 'lira', 'northern'),
  ('Dokolo', 'dokolo', 'northern'),
  ('Alebtong', 'alebtong', 'northern'),
  ('Otuke', 'otuke', 'northern'),
  ('Oyam', 'oyam', 'northern'),
  ('Apac', 'apac', 'northern'),
  ('Kwania', 'kwania', 'northern'),
  ('Kole', 'kole', 'northern'),
  ('Arua', 'arua', 'northern'),
  ('Madi-Okollo', 'madi-okollo', 'northern'),
  ('Terego', 'terego', 'northern'),
  ('Maracha', 'maracha', 'northern'),
  ('Koboko', 'koboko', 'northern'),
  ('Yumbe', 'yumbe', 'northern'),
  ('Moyo', 'moyo', 'northern'),
  ('Obongi', 'obongi', 'northern'),
  ('Adjumani', 'adjumani', 'northern'),
  ('Nebbi', 'nebbi', 'northern'),
  ('Zombo', 'zombo', 'northern'),
  ('Pakwach', 'pakwach', 'northern'),
  ('Moroto', 'moroto', 'northern'),
  ('Napak', 'napak', 'northern'),
  ('Nakapiripirit', 'nakapiripirit', 'northern'),
  ('Nabilatuk', 'nabilatuk', 'northern'),
  ('Amudat', 'amudat', 'northern'),
  ('Kotido', 'kotido', 'northern'),
  ('Kaabong', 'kaabong', 'northern'),
  ('Karenga', 'karenga', 'northern'),
  ('Abim', 'abim', 'northern'),
  -- Western
  ('Mbarara', 'mbarara', 'western'),
  ('Rwampara', 'rwampara', 'western'),
  ('Isingiro', 'isingiro', 'western'),
  ('Ntungamo', 'ntungamo', 'western'),
  ('Bushenyi', 'bushenyi', 'western'),
  ('Sheema', 'sheema', 'western'),
  ('Mitooma', 'mitooma', 'western'),
  ('Buhweju', 'buhweju', 'western'),
  ('Rubirizi', 'rubirizi', 'western'),
  ('Ibanda', 'ibanda', 'western'),
  ('Kiruhura', 'kiruhura', 'western'),
  ('Kazo', 'kazo', 'western'),
  ('Kabale', 'kabale', 'western'),
  ('Rubanda', 'rubanda', 'western'),
  ('Rukiga', 'rukiga', 'western'),
  ('Kisoro', 'kisoro', 'western'),
  ('Kanungu', 'kanungu', 'western'),
  ('Rukungiri', 'rukungiri', 'western'),
  ('Kasese', 'kasese', 'western'),
  ('Bunyangabu', 'bunyangabu', 'western'),
  ('Kabarole', 'kabarole', 'western'),
  ('Kyenjojo', 'kyenjojo', 'western'),
  ('Kamwenge', 'kamwenge', 'western'),
  ('Kitagwenda', 'kitagwenda', 'western'),
  ('Hoima', 'hoima', 'western'),
  ('Kikuube', 'kikuube', 'western'),
  ('Masindi', 'masindi', 'western'),
  ('Buliisa', 'buliisa', 'western'),
  ('Kiryandongo', 'kiryandongo', 'western'),
  ('Kagadi', 'kagadi', 'western'),
  ('Kakumiro', 'kakumiro', 'western'),
  ('Kibaale', 'kibaale', 'western'),
  ('Fort Portal', 'fort-portal', 'western')
) AS v(name, slug, region_slug)
JOIN public.regions r ON r.slug = v.region_slug
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, region_id = EXCLUDED.region_id;

-- ── 5. Indexes ─────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_districts_region ON public.districts(region_id);
CREATE INDEX IF NOT EXISTS idx_products_published ON public.products(published);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_district ON public.products(district_id);
CREATE INDEX IF NOT EXISTS idx_services_published ON public.services(published);
CREATE INDEX IF NOT EXISTS idx_activities_published ON public.field_activities(published);
CREATE INDEX IF NOT EXISTS idx_activities_date ON public.field_activities(activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_activities_district ON public.field_activities(district_id);
CREATE INDEX IF NOT EXISTS idx_projects_published ON public.projects(published);
CREATE INDEX IF NOT EXISTS idx_projects_district ON public.projects(district_id);
CREATE INDEX IF NOT EXISTS idx_news_published ON public.news(published);
CREATE INDEX IF NOT EXISTS idx_media_entity ON public.media(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_tenders_status ON public.tenders(status);
CREATE INDEX IF NOT EXISTS idx_contact_status ON public.contact_messages(status);
CREATE INDEX IF NOT EXISTS idx_admin_profiles_role ON public.admin_profiles(role);

-- ── 6. Table privileges (minimum / least privilege) ─────────────────────────
-- Pattern:
--   1) REVOKE ALL from PUBLIC, anon, authenticated on every managed table
--   2) Grant back only what each role needs
--   3) RLS still applies on top of these grants

-- Public-readable content + geo reference data
DO $$ DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'company_profile','product_categories','products','services',
    'field_activities','projects','news','media','tenders','tender_documents',
    'regions','districts'
  ] LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON TABLE public.%I TO anon, authenticated', t);
    EXECUTE format('GRANT INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', t);
  END LOOP;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- admin_profiles: NEVER grant to anon. Authenticated only; RLS limits to own row or active admin.
REVOKE ALL ON TABLE public.admin_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_profiles TO authenticated;

-- settings: staff only (no anon)
REVOKE ALL ON TABLE public.settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.settings TO authenticated;

-- contact_messages: anon may INSERT only (public contact form); no SELECT/UPDATE/DELETE for anon
REVOKE ALL ON TABLE public.contact_messages FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.contact_messages TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.contact_messages TO authenticated;

-- ── 7. Enable RLS ──────────────────────────────────────────────────────────
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tender_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;

-- ── 8. Drop old policies (safe re-apply) ───────────────────────────────────
DO $$ DECLARE r record;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'admin_profiles','company_profile','product_categories','products','services',
        'field_activities','projects','news','media','tenders','tender_documents',
        'contact_messages','settings','regions','districts'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;

-- ── 9. Policies ────────────────────────────────────────────────────────────

-- admin_profiles
CREATE POLICY admin_profiles_select_own_or_admin ON public.admin_profiles
  FOR SELECT USING (user_id = auth.uid() OR public.is_active_admin());

CREATE POLICY admin_profiles_insert_admin ON public.admin_profiles
  FOR INSERT WITH CHECK (public.is_active_admin());

CREATE POLICY admin_profiles_update_admin ON public.admin_profiles
  FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (
    public.is_active_admin()
    -- cannot remove last active admin via this path alone; app also guards
  );

CREATE POLICY admin_profiles_delete_admin ON public.admin_profiles
  FOR DELETE USING (public.is_active_admin() AND user_id <> auth.uid());

-- regions / districts: public read; staff manage
CREATE POLICY regions_public_read ON public.regions FOR SELECT USING (true);
CREATE POLICY regions_staff_write ON public.regions FOR ALL
  USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

CREATE POLICY districts_public_read ON public.districts FOR SELECT USING (true);
CREATE POLICY districts_staff_write ON public.districts FOR ALL
  USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

-- Published content: public SELECT when published; staff full access
CREATE POLICY product_categories_public_read ON public.product_categories
  FOR SELECT USING (COALESCE(published, true) = true OR public.is_active_staff());
CREATE POLICY product_categories_staff ON public.product_categories
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

CREATE POLICY products_public_read ON public.products
  FOR SELECT USING (COALESCE(published, true) = true OR public.is_active_staff());
CREATE POLICY products_staff ON public.products
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

CREATE POLICY services_public_read ON public.services
  FOR SELECT USING (COALESCE(published, true) = true OR public.is_active_staff());
CREATE POLICY services_staff ON public.services
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

CREATE POLICY field_activities_public_read ON public.field_activities
  FOR SELECT USING (COALESCE(published, true) = true OR public.is_active_staff());
CREATE POLICY field_activities_staff ON public.field_activities
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

CREATE POLICY projects_public_read ON public.projects
  FOR SELECT USING (COALESCE(published, true) = true OR public.is_active_staff());
CREATE POLICY projects_staff ON public.projects
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

CREATE POLICY news_public_read ON public.news
  FOR SELECT USING (COALESCE(published, true) = true OR public.is_active_staff());
CREATE POLICY news_staff ON public.news
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

CREATE POLICY media_public_read ON public.media FOR SELECT USING (true);
CREATE POLICY media_staff ON public.media
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

CREATE POLICY tenders_public_read ON public.tenders
  FOR SELECT USING (COALESCE(published, true) = true OR public.is_active_staff());
CREATE POLICY tenders_staff ON public.tenders
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

CREATE POLICY tender_documents_public_read ON public.tender_documents
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.tenders t
      WHERE t.id = tender_id AND (COALESCE(t.published, true) = true OR public.is_active_staff())
    )
  );
CREATE POLICY tender_documents_staff ON public.tender_documents
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

-- company_profile: public read; staff write
CREATE POLICY company_profile_public_read ON public.company_profile FOR SELECT USING (true);
CREATE POLICY company_profile_staff ON public.company_profile
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

-- contact_messages: anyone can insert; only staff can read/update/delete
CREATE POLICY contact_messages_insert_public ON public.contact_messages
  FOR INSERT WITH CHECK (true);
CREATE POLICY contact_messages_staff ON public.contact_messages
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

-- settings: staff only
CREATE POLICY settings_staff ON public.settings
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

-- ── 10. Verification helpers ───────────────────────────────────────────────
-- After running, check:
-- SELECT count(*) FROM regions;  -- expect 4
-- SELECT region_id, count(*) FROM districts GROUP BY region_id;
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public';
-- SELECT * FROM pg_policies WHERE schemaname='public' ORDER BY tablename;

COMMENT ON FUNCTION public.is_active_staff() IS 'True if auth.uid() is an active admin or editor. SECURITY DEFINER avoids RLS recursion.';
COMMENT ON FUNCTION public.is_active_admin() IS 'True if auth.uid() is an active admin. SECURITY DEFINER avoids RLS recursion.';


-- ── District dataset notes (reference) ─────────────────────────────────────
-- Reference date: composite of Uganda administrative districts as commonly
-- listed for 2020–2024 (Wikipedia Districts of Uganda ~2020 baseline, plus
-- documented creations through 2018–2020: Bugweri, Butebo, Namayingo, etc.).
-- Late 2024 sources list ~135–146 district-level units including cities (UBOS).
-- This seed prioritises district names for field/content location mapping.
-- Cities are not duplicated as separate districts. Non-district places (e.g.
-- Butiru) are not canonical districts. Extend with INSERT … ON CONFLICT.

INSERT INTO public.districts (name, slug, region_id)
SELECT v.name, v.slug, r.id
FROM (VALUES
  ('Bugweri', 'bugweri', 'eastern'),
  ('Butebo', 'butebo', 'eastern'),
  ('Namayingo', 'namayingo', 'eastern'),
  ('Bukwo', 'bukwo', 'eastern'),
  ('Amolatar', 'amolatar', 'northern'),
  ('Bundibugyo', 'bundibugyo', 'western'),
  ('Ntoroko', 'ntoroko', 'western'),
  ('Kyegegwa', 'kyegegwa', 'western'),
  ('Kiboga', 'kiboga', 'central'),
  ('Kyankwanzi', 'kyankwanzi', 'central')
) AS v(name, slug, region_slug)
JOIN public.regions r ON r.slug = v.region_slug
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, region_id = EXCLUDED.region_id;

UPDATE public.districts d
SET region_id = r.id
FROM public.regions r
WHERE d.slug = 'pakwach' AND r.slug = 'northern';

DELETE FROM public.districts WHERE slug IN ('butiru', 'fort-portal', 'buvuma-islands');
