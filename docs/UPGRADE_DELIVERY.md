# Final report — Busia Farmers Supplies CMS completion

**Date:** 2026-11-30

## Closed in this pass

1. **Public products catalogue** — Server `app/products/page.tsx` loads hybrid categories via `getProductCategories()`; client `ProductsCatalogue` preserves filters/search/URLs. Product detail `[slug]` uses hybrid data; `generateStaticParams` still from static for SSG paths/SEO.
2. **Districts** — Corrected seed + `docs/DISTRICTS_REFERENCE.md` (reference period 2020–2024 composite; known limits documented).
3. **Build / types / lint** — `tsc --noEmit` clean; `next build` succeeded (60 pages); `next lint` clean after `.eslintrc.json`. Google `next/font` replaced with CSS variables so builds work offline; system fallbacks for Fraunces/Work Sans stacks.
4. **Migrations reviewed** — Idempotent table/column creates; SECURITY DEFINER helpers; RLS without self-referential policy recursion; grants minimized; storage policies separate file.
5. **Service role** — Only server invite route; not in `NEXT_PUBLIC_*`.

## Local verification performed

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | Pass |
| `npm run lint` | Pass |
| `npm run build` | Pass (production compile + static generation) |
| Live Supabase RLS / upload / invite | **Not performed** (no project credentials) |
| Live storage upload | **Not performed** |

## Permission model (code + SQL intent — verify on live project)

- Public: published content SELECT; contact_messages INSERT only; no SELECT on admin_profiles of others; no unpublished content.
- Editor: content + media when `is_active`.
- Admin: + profiles, invite API, last-admin deactivation blocked in UI.
- Inactive: auth gate rejects (profile `is_active === false`).

## Remaining incomplete / environmental

1. **Live Supabase tests** — must be run on your project after SQL apply (RLS matrix, storage, invite).
2. **Google Fonts network fetch** — disabled in layout for offline build reliability; restore `next/font/google` on Vercel if desired (fonts.googleapis.com reachable there).
3. **District exhaustiveness** — not a full legal cadastral dataset; see DISTRICTS_REFERENCE.md; extend via SQL.
4. **Homepage / ProductRangeStrip / sitemap** still use static product modules for featured/SSG stability; listing and detail pages use hybrid. Full DB-only homepage is optional follow-up.
5. **npm audit** reports known vulnerabilities in the Next 14.2.5 tree; upgrade Next when you schedule a dependency bump (out of scope for this content/security pass).

## Deploy

Follow `docs/FINAL_DEPLOYMENT_CHECKLIST.md` exactly.
