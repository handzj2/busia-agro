# Deployment & migration instructions

## 1. Environment variables (Vercel)

| Variable | Scope | Notes |
|----------|--------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Busia project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Never `NEXT_PUBLIC_`. Required for user invite API |
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical URL with https |
| `SITE_STATUS` | Public | `ON` or `OFF` |
| `NEXT_PUBLIC_CONTENT_SOURCE` | Public | `hybrid` (default), `static`, or `db` |
| `NEXT_PUBLIC_FORMSPREE_ID` | Public | Optional contact form |

Redeploy after changing any `NEXT_PUBLIC_*` variable.

## 2. Database migration (ordered)

In Supabase SQL Editor, **after a backup**:

1. Run `supabase/migrations/20261130_complete_admin_upgrade.sql`
2. Run `supabase/migrations/20261130_storage_policies.sql`

Verify:

```sql
SELECT count(*) FROM regions;           -- 4
SELECT r.name, count(d.id)
  FROM regions r LEFT JOIN districts d ON d.region_id = r.id
  GROUP BY r.name;
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public';
SELECT policyname, tablename FROM pg_policies WHERE schemaname='public' ORDER BY tablename;
```

## 3. Storage bucket

If the bucket was not created by the storage SQL:

- Name: `busia-media`
- Public: yes
- Limit: 50 MB
- MIME: images + `video/mp4`, `video/webm`

## 4. First admin user

1. Authentication → Users → create user (email/password)
2. Insert profile:

```sql
INSERT INTO admin_profiles (user_id, full_name, role, is_active)
VALUES ('<auth-user-uuid>', 'Main Admin', 'admin', true)
ON CONFLICT (user_id) DO UPDATE SET role = 'admin', is_active = true;
```

## 5. Import static content

1. Sign in at `/login`
2. Open `/admin` → **Import existing content**
3. Confirm counts for categories, products, services, activities, projects, company

## 6. Content source for public site

- Default `hybrid`: public pages prefer published DB rows; if empty or unreachable, use `content/*.ts`
- After import and verification, set `NEXT_PUBLIC_CONTENT_SOURCE=db` and redeploy to serve only database content
- Static files are never deleted by this project

Switched pages (server components): About, Services, Field activities, Projects.  
Products listing remains client-side with static data until a client-safe fetch is added; admin edits still live in DB.

## 7. Invite users

Admins use **Users & roles → Invite / create** when `SUPABASE_SERVICE_ROLE_KEY` is set.  
Otherwise create Auth users in the dashboard and insert `admin_profiles` rows.
