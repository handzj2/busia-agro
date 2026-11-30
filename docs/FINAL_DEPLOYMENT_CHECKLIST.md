# Final deployment checklist — Busia Farmers Supplies

## A. Backup (required first)

1. Supabase Dashboard → Database → Backups, **or** `pg_dump` of the project.
2. Note current Vercel deployment ID for app rollback.
3. Do not run migrations without a restore path.

## B. SQL execution order (exact)

In Supabase **SQL Editor**, run in this order only:

1. `supabase/migrations/20261130_complete_admin_upgrade.sql`
2. `supabase/migrations/20261130_storage_policies.sql`

Neither file truncates content tables. The only `DELETE` removes non-canonical district seed rows (`butiru`, `fort-portal`, `buvuma-islands`) if present.

### If a previous attempt failed (e.g. `column p.is_active does not exist`)

The corrected migration adds `is_active` **before** creating `is_active_staff()` / `is_active_admin()`.
It is safe to **re-run the full file** after a partial failure:

1. Confirm backup still available.
2. Optionally pre-check:

```sql
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'admin_profiles'
ORDER BY ordinal_position;

SELECT user_id, role, is_active
FROM public.admin_profiles
WHERE user_id = '50009d7e-7190-460b-b339-543865706d1d';
```

3. Paste and run the **entire** updated `20261130_complete_admin_upgrade.sql` again.
4. Then run `20261130_storage_policies.sql` (depends on the helper functions).
5. Re-check the admin UID query above — expect `role = admin`, `is_active = true`.

Do **not** drop `admin_profiles` or recreate Auth users to recover from a partial run.

### Verification queries (run after both files)

```sql
-- Regions / districts
SELECT count(*) FROM regions;  -- expect 4
SELECT r.name, count(d.id) FROM regions r
  LEFT JOIN districts d ON d.region_id = r.id GROUP BY r.name ORDER BY r.name;

-- Existing primary administrator MUST remain active admin
SELECT user_id, full_name, role, is_active
FROM public.admin_profiles
WHERE user_id = '50009d7e-7190-460b-b339-543865706d1d';
-- Expect: role = 'admin', is_active = true (or true after NULL fill)

-- If missing or wrong, fix without deleting the Auth user:
-- INSERT INTO public.admin_profiles (user_id, full_name, role, is_active)
-- VALUES ('50009d7e-7190-460b-b339-543865706d1d', 'Main Administrator', 'admin', true)
-- ON CONFLICT (user_id) DO UPDATE
--   SET role = 'admin', is_active = true;

-- RLS enabled
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public'
  AND tablename IN ('admin_profiles','products','contact_messages','regions','districts');

-- Policies present
SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public'
  ORDER BY tablename, policyname;

-- Table privileges: anon must NOT have SELECT/INSERT/UPDATE/DELETE on admin_profiles
SELECT grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'admin_profiles'
ORDER BY grantee, privilege_type;
-- Expect: authenticated only (and possibly postgres/service_role). No anon rows.

-- Storage bucket
SELECT id, name, public FROM storage.buckets WHERE id = 'busia-media';
```

## C. Vercel environment variables

| Name | Client-visible? | Required |
|------|-----------------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | **No — server only** | Yes for `/api/admin/invite` |
| `NEXT_PUBLIC_SITE_URL` | Yes | Recommended |
| `SITE_STATUS` | Yes | `ON` for live site |
| `NEXT_PUBLIC_CONTENT_SOURCE` | Yes | `hybrid` (default) or `db` after import verified |
| `NEXT_PUBLIC_FORMSPREE_ID` | Yes | Optional |

Redeploy after any `NEXT_PUBLIC_*` change. Never put the service role in a `NEXT_PUBLIC_` name.

## D. Import static content (idempotent)

1. Sign in at `/login` as the primary admin.
2. Open `/admin` → **Import existing content**.
3. Confirm JSON counts for categories, products, services, field activities, projects, company.
4. Re-running import updates by slug; it does not delete TypeScript source files or arbitrary DB rows.

## E. Permission and media smoke tests

1. **Admin:** open Users panel; invite (if service role set); change a test editor role; deactivate/reactivate a non-last admin.
2. **Last admin:** attempt to demote or deactivate the sole active admin → UI must block.
3. **Editor:** can edit products/media; cannot open Users / invite.
4. **Inactive:** set `is_active = false` on a test profile → `/admin` must redirect to login.
5. **Storage:** upload image and video on a product/activity; replace; clear URL.
6. **Anon REST** (with anon key only):
   - `GET .../contact_messages` → denied / empty under RLS
   - `GET .../products?published=eq.false` → no unpublished rows for anon
   - `GET .../admin_profiles` → no other users’ rows

## F. Public website checks

1. `/`, `/products`, `/products/[slug]`, `/services`, `/about`, `/field-activities`, `/projects`, `/contact`
2. Product search and category filters work; existing product image paths and `/products/<slug>` URLs still resolve.
3. Sitemap includes static product/activity/project paths from `content/*.ts`.

## G. Rollback

| Layer | How |
|-------|-----|
| App | Redeploy previous Vercel deployment |
| Data | Restore the database backup from step A |
| Content files | Unchanged by migrations/import |

**Cannot be auto-rolled back without backup:** dropped old RLS policy names (recreated by migration), deleted non-canonical district seed rows, any manual SQL you run outside these files.

Static `content/*.ts` remains a fallback under `NEXT_PUBLIC_CONTENT_SOURCE=hybrid` or `static`.
