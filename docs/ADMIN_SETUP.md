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
