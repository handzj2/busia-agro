# Supabase Storage policies — busia-media bucket

Apply these in Supabase → Storage → Policies for the `busia-media` bucket (or create the bucket first if missing).

## Bucket settings

- Name: `busia-media`
- Public: **Yes** (public URLs for product/activity images and videos)
- File size limit: recommended 50 MB (images + short videos)
- Allowed MIME types: `image/*`, `video/mp4`, `video/webm`

## Policies (SQL)

```sql
-- Allow public read of all objects
CREATE POLICY "Public read busia-media"
ON storage.objects FOR SELECT
USING (bucket_id = 'busia-media');

-- Authenticated admin/editor can upload
CREATE POLICY "Admin/editor upload busia-media"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'busia-media'
  AND auth.role() = 'authenticated'
  AND EXISTS (
    SELECT 1 FROM public.admin_profiles p
    WHERE p.user_id = auth.uid()
      AND p.role IN ('admin', 'editor')
      AND COALESCE(p.is_active, true)
  )
);

-- Authenticated admin/editor can update (replace)
CREATE POLICY "Admin/editor update busia-media"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'busia-media'
  AND auth.role() = 'authenticated'
  AND EXISTS (
    SELECT 1 FROM public.admin_profiles p
    WHERE p.user_id = auth.uid()
      AND p.role IN ('admin', 'editor')
      AND COALESCE(p.is_active, true)
  )
);

-- Authenticated admin/editor can delete
CREATE POLICY "Admin/editor delete busia-media"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'busia-media'
  AND auth.role() = 'authenticated'
  AND EXISTS (
    SELECT 1 FROM public.admin_profiles p
    WHERE p.user_id = auth.uid()
      AND p.role IN ('admin', 'editor')
      AND COALESCE(p.is_active, true)
  )
);
```

Never put the service_role key in browser or `NEXT_PUBLIC_` variables.
Upload and delete are performed with the signed-in user's access token + RLS.
