-- ============================================================================
-- Storage policies for bucket: busia-media
-- Create the bucket in Dashboard if missing: public, 50MB, image/* + video/mp4 + video/webm
-- Then run this SQL.
-- ============================================================================

-- Ensure bucket exists (id = name for simplicity)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'busia-media',
  'busia-media',
  true,
  52428800,
  ARRAY['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing policies on storage.objects for this bucket pattern
DO $$ DECLARE r record;
BEGIN
  FOR r IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname LIKE '%busia-media%'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', r.policyname);
  END LOOP;
END $$;

-- Public read
CREATE POLICY "busia-media public read"
ON storage.objects FOR SELECT
USING (bucket_id = 'busia-media');

-- Active staff upload
CREATE POLICY "busia-media staff insert"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'busia-media'
  AND auth.role() = 'authenticated'
  AND public.is_active_staff()
);

-- Active staff update (replace)
CREATE POLICY "busia-media staff update"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'busia-media'
  AND auth.role() = 'authenticated'
  AND public.is_active_staff()
)
WITH CHECK (
  bucket_id = 'busia-media'
  AND public.is_active_staff()
);

-- Active staff delete
CREATE POLICY "busia-media staff delete"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'busia-media'
  AND auth.role() = 'authenticated'
  AND public.is_active_staff()
);
