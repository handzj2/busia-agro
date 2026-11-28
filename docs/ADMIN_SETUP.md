# Busia content workspace setup

## Required Vercel environment variables

Set these for Development, Preview and Production using the **Busia Supabase project** only:

- `NEXT_PUBLIC_SUPABASE_URL`: Project URL from Supabase → Project Settings → API.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Publishable key (or legacy anon key) from the same project.

Never put the `service_role` key in a `NEXT_PUBLIC_` variable or browser code.

## Administrator access

The administrator must exist in Supabase Authentication → Users and have a matching row in `public.admin_profiles`. The profile's `role` must be `admin` or `editor`. Authentication is email/password.

## Media

Uploads use the public `busia-media` Storage bucket. Public URLs are stored in content records. Only authenticated admin/editor accounts should be able to upload, update or delete objects under the bucket policies.

## Current implementation boundary

`/login` now uses Supabase email/password authentication. `/admin` verifies the signed-in user's `admin_profiles` row and provides create, edit, publish/unpublish and delete controls for products, services, product categories, field activities, projects and news. It also supports image upload.

The public website continues to read from `content/*.ts`. This is intentional until the existing records are migrated and each public page is switched to database-backed reads and tested. Do not remove the static content files during that migration. The company profile, contact inbox and tender management are not yet included in the workspace UI.

## Safe rollout sequence

1. Add the two public Supabase project values to Vercel. Use the Busia project URL and its publishable/anon key only.
2. Deploy to a Vercel Preview first.
3. Open `/login`, sign in with the Auth user whose UUID is linked to `admin_profiles`, and confirm `/admin` opens.
4. In the workspace, use **Import existing content** once. The import is idempotent by slug: matching rows are updated; it does not delete records or alter the TypeScript source files.
5. Test create/edit/unpublish and image upload in Preview before promoting the deployment.

The browser session is held in session storage and the data operations use the anon/publishable key plus the user's access token. Database and Storage Row Level Security remain the authorization boundary. Never expose a Supabase service-role key in the browser or a `NEXT_PUBLIC_` variable.

## Not yet part of this phase

- Public pages still read the original TypeScript content files. Database content editing is available in `/admin`, but changing a database record does not yet change the public pages.
- The About/company profile editor, contact-message inbox, tender editor, and dedicated media-library screen are not yet built.
- A full production build and live Supabase end-to-end test still need to be run after the Vercel environment variables are supplied.

## Sign-in troubleshooting

`/login` checks each step and shows the first one that fails:

| Message | Meaning / fix |
| --- | --- |
| `Could not reach the Supabase server…` | The browser could not connect. Check `NEXT_PUBLIC_SUPABASE_URL` is the real project URL (not the `YOUR-BUSIA-PROJECT` placeholder from `.env.example`), and that the site was **rebuilt/restarted** after setting it. |
| `Invalid login credentials` | Supabase rejected the email/password. |
| `…the browser could not keep the session…` | Session storage is blocked in this browser. |
| `…the administrator profile could not be read: <detail>` | The `admin_profiles` query failed. The detail is PostgREST's own message (for example a wrong column name or an RLS policy). |
| `…has no administrator profile.` | No row is visible for this user. Confirm the row exists and that RLS lets a signed-in user read their own row. |
| `…does not have permission…` | The row's `role` is not `admin` or `editor`. |

The Content-Security-Policy in `next.config.js` adds the exact origin of `NEXT_PUBLIC_SUPABASE_URL` to `connect-src`. That value is read when the app is **built or started**, so after changing it in Vercel you must redeploy, and locally you must restart `npm run dev`. In development only, `script-src` also allows `'unsafe-eval'` because `next dev` needs it; production does not.

Profile lookup used by `/login`, `/admin` and the seed route (the column name is not defined anywhere in this repository, so confirm it in Supabase):

```sql
select user_id, full_name, role from public.admin_profiles where user_id = '<auth user id>';
```
