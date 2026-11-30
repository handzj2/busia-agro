# Busia content workspace setup (complete upgrade)

## Required Vercel environment variables

Set these for Development, Preview and Production using the **Busia Supabase project** only:

- `NEXT_PUBLIC_SUPABASE_URL`: Project URL from Supabase → Project Settings → API.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Publishable key (or legacy anon key) from the same project.
- `NEXT_PUBLIC_SITE_URL`: Canonical site URL (e.g. `https://www.busiafamerssuupplies.com`).
- `SITE_STATUS`: `ON` (normal) or `OFF` (maintenance page).

Never put the `service_role` key in a `NEXT_PUBLIC_` variable or browser code.

## Database migration

Run the SQL in:

`supabase/migrations/20261130_complete_admin_upgrade.sql`

in the Supabase SQL Editor (after a backup). It:

- Creates `regions` and `districts` with Uganda’s four regions and key districts.
- Adds optional `region_id` / `district_id` (and `images` JSON) on content tables.
- Adds `is_active` on `admin_profiles`.
- Sets basic RLS for geo tables and profile management.

Review and adjust RLS to match your existing policies if they differ.

## Storage

See `docs/STORAGE_POLICIES.md` for the `busia-media` bucket policies.

- Public read for published media URLs.
- Authenticated admin/editor upload, update and delete only.

Supported uploads: images (`image/*`, ≤ 8 MB) and videos (`video/mp4`, `video/webm`, ≤ 50 MB).

## Administrator access

1. User exists in Supabase Authentication → Users (email/password).
2. Matching row in `public.admin_profiles` with `role` = `admin` or `editor` and `is_active` = true.
3. Sign in at `/login`.

## Workspace features (this upgrade)

| Area | Capability |
|------|------------|
| Products | Visual card grid with real image thumbnails, enlarge on click, upload/replace/remove, preview before save, category, availability, optional region/district |
| Services, Field activities, Projects, News, Categories | Full create / edit / publish / unpublish / delete with image and (where applicable) video fields |
| Media | Upload to `busia-media`, preview, clear URL; MP4/WebM for video |
| Geography | Region → district cascading selects; filter lists by region; manage reference data view |
| Users (admin only) | List profiles, change role (admin/editor), activate/deactivate |
| Import | Idempotent import of existing `content/*.ts` by slug (does not delete source files) |

## Public website integration status

- Public pages still read from `content/*.ts`. This is intentional.
- Database edits do **not** yet change the public site.
- Safe migration path:
  1. Import content once.
  2. Test create/edit/publish and media in Preview.
  3. Switch individual public data sources to Supabase reads (with fallback to static) only after testing.
  4. Keep static files until each section is verified.

Do not remove the TypeScript content files during migration.

## Security notes

- Auth + RLS are the authorization boundary.
- Browser uses only the anon/publishable key + the user’s access token.
- Service-role key must never appear in client code or public env vars.
- Confirmations on delete; prefer unpublish for published content.
- Input validation for JSON fields, file type and size on upload.

## Sign-in troubleshooting

| Message | Meaning / fix |
| --- | --- |
| `Could not reach the Supabase server…` | Check `NEXT_PUBLIC_SUPABASE_URL` and redeploy/restart. |
| `Invalid login credentials` | Wrong email/password. |
| `…has no administrator profile.` | Missing or invisible `admin_profiles` row (RLS). |
| `…does not have permission…` | Role not `admin`/`editor`, or `is_active` is false. |

Profile lookup:

```sql
select user_id, full_name, role, is_active
from public.admin_profiles
where user_id = '<auth user id>';
```

## Outstanding / intentional limits

- Company profile editor, contact inbox and tender management UI are not in this workspace (schema exists in planning docs).
- Public pages remain static-backed until a tested switch.
- New user *invitation* is done in Supabase Auth + manual `admin_profiles` row (documented in the Users panel); no service-role call from the browser.
- Upload progress is a status message (not a byte-level progress bar); failures are reported and the form is left consistent.
- Full production end-to-end test still requires real Supabase + Vercel env vars.
