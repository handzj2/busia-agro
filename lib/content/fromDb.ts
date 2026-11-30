/**
 * Safe public content reads from Supabase with fallback to static content/*.ts.
 * Toggle per-section via USE_DB_* flags or env NEXT_PUBLIC_CONTENT_SOURCE=db|static|hybrid
 *
 * Hybrid (default): try DB for published rows; if empty or error, use static files.
 * This preserves SEO URLs and allows staged migration without downtime.
 */

import { productCategories as staticProductCategories } from "@/content/products";
import { services as staticServices } from "@/content/services";
import { fieldActivities as staticActivities } from "@/content/activities";
import { projects as staticProjects } from "@/content/projects";
import { company as staticCompany } from "@/content/company";
import type {
  CompanyProfile,
  Product,
  ProductCategory,
  Service,
  FieldActivity,
  Project,
} from "@/lib/types";

const mode = (process.env.NEXT_PUBLIC_CONTENT_SOURCE || "hybrid").toLowerCase();

function supabaseConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return { url, key, ok: Boolean(url && key && !url.includes("YOUR-BUSIA")) };
}

async function restGet<T>(table: string, query: string): Promise<T[] | null> {
  const { url, key, ok } = supabaseConfig();
  if (!ok || mode === "static") return null;
  try {
    const res = await fetch(`${url}/rest/v1/${table}?${query}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function mapProduct(row: Record<string, unknown>): Product {
  return {
    slug: String(row.slug || ""),
    name: String(row.name || ""),
    category: (row.category as string) || undefined,
    shortDescription: (row.short_description as string) || undefined,
    description: String(row.description || ""),
    specifications: (row.specifications as Product["specifications"]) || undefined,
    image: String(row.image || ""),
    imageAlt: (row.image_alt as string) || undefined,
    availability: (row.availability as Product["availability"]) || "On request",
  };
}

export async function getProductCategories(): Promise<ProductCategory[]> {
  if (mode === "static") return staticProductCategories;
  const rows = await restGet<Record<string, unknown>>(
    "products",
    "select=*&published=eq.true&order=display_order.asc"
  );
  if (!rows || rows.length === 0) return staticProductCategories;

  const byCat = new Map<string, Product[]>();
  for (const r of rows) {
    const cat = String(r.category || "other");
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat)!.push(mapProduct(r));
  }

  const cats = await restGet<Record<string, unknown>>(
    "product_categories",
    "select=*&published=eq.true&order=display_order.asc"
  );
  if (cats && cats.length > 0) {
    return cats.map((c) => ({
      slug: String(c.slug),
      name: String(c.name),
      products: byCat.get(String(c.slug)) || [],
    }));
  }

  // Fall back to grouping by category field only
  return Array.from(byCat.entries()).map(([slug, products]) => ({
    slug,
    name: slug.charAt(0).toUpperCase() + slug.slice(1),
    products,
  }));
}

export async function getServices(): Promise<Service[]> {
  if (mode === "static") return staticServices;
  const rows = await restGet<Record<string, unknown>>(
    "services",
    "select=*&published=eq.true&order=display_order.asc"
  );
  if (!rows || rows.length === 0) return staticServices;
  return rows.map((r) => ({
    slug: String(r.slug),
    order: Number(r.display_order) || 0,
    title: String(r.title),
    summary: String(r.summary || ""),
    description: String(r.description || ""),
    bullets: (r.bullets as string[]) || undefined,
    image: (r.image as string) || undefined,
  }));
}

export async function getFieldActivities(): Promise<FieldActivity[]> {
  if (mode === "static") return staticActivities;
  const rows = await restGet<Record<string, unknown>>(
    "field_activities",
    "select=*&published=eq.true&order=activity_date.desc"
  );
  if (!rows || rows.length === 0) return staticActivities;
  return rows.map((r) => ({
    slug: String(r.slug),
    title: String(r.title),
    date: String(r.activity_date || ""),
    location: String(r.location || ""),
    activityType: String(r.activity_type || "Other"),
    excerpt: (r.excerpt as string) || undefined,
    description: String(r.description || ""),
    objectives: (r.objectives as string[]) || undefined,
    results: (r.results as FieldActivity["results"]) || undefined,
    metrics: (r.metrics as FieldActivity["metrics"]) || undefined,
    partners: (r.partners as FieldActivity["partners"]) || undefined,
    coverImage: (r.cover_image as string) || undefined,
    media: (r.media as FieldActivity["media"]) || [],
    gallery: (r.gallery as FieldActivity["gallery"]) || undefined,
    videoUrl: (r.video_url as string) || undefined,
    featured: Boolean(r.featured),
  }));
}

export async function getProjects(): Promise<Project[]> {
  if (mode === "static") return staticProjects;
  const rows = await restGet<Record<string, unknown>>(
    "projects",
    "select=*&published=eq.true&order=start_date.desc"
  );
  if (!rows || rows.length === 0) return staticProjects;
  return rows.map((r) => ({
    slug: String(r.slug),
    title: String(r.title || r.name || r.slug),
    name: (r.name as string) || undefined,
    client: (r.client as string) || undefined,
    partner: (r.partner as string) || undefined,
    location: String(r.location || ""),
    startDate: String(r.start_date || ""),
    endDate: (r.end_date as string) || undefined,
    duration: (r.duration as string) || undefined,
    status: (r.status as Project["status"]) || undefined,
    excerpt: (r.excerpt as string) || undefined,
    summary: (r.summary as string) || undefined,
    overview: (r.overview as string) || undefined,
    scope: (r.scope as string[]) || [],
    activities: (r.activities as string[]) || undefined,
    results: (r.results as Project["results"]) || undefined,
    metrics: (r.metrics as Project["metrics"]) || undefined,
    coverImage: (r.cover_image as string) || undefined,
    media: (r.media as Project["media"]) || [],
    gallery: (r.gallery as Project["gallery"]) || undefined,
    videoUrl: (r.video_url as string) || undefined,
    documents: (r.documents as Project["documents"]) || undefined,
    featured: Boolean(r.featured),
  }));
}

export async function getCompany(): Promise<CompanyProfile> {
  if (mode === "static") return staticCompany;
  const rows = await restGet<Record<string, unknown>>(
    "company_profile",
    "select=*&limit=1"
  );
  if (!rows || rows.length === 0) return staticCompany;
  const r = rows[0];
  return {
    name: String(r.name || staticCompany.name),
    tagline: String(r.tagline || staticCompany.tagline),
    foundedYear: Number(r.founded_year) || staticCompany.foundedYear,
    mission: String(r.mission || staticCompany.mission),
    vision: String(r.vision || staticCompany.vision),
    values: (r.values as string[]) || staticCompany.values,
    regionsServed: (r.regions_served as string[]) || staticCompany.regionsServed,
    phone: String(r.phone || staticCompany.phone),
    whatsapp: String(r.whatsapp || staticCompany.whatsapp),
    email: String(r.email || staticCompany.email),
    address: String(r.address || staticCompany.address),
    mapEmbedUrl: String(r.map_embed_url || staticCompany.mapEmbedUrl),
    socials: (r.socials as CompanyProfile["socials"]) || staticCompany.socials,
    impactStats:
      (r.impact_stats as CompanyProfile["impactStats"]) ||
      staticCompany.impactStats,
    trustSignals:
      (r.trust_signals as string[]) || staticCompany.trustSignals,
    hours: (r.hours as CompanyProfile["hours"]) || staticCompany.hours,
  };
}
