import { NextRequest, NextResponse } from "next/server";
import { services } from "@/content/services";
import { productCategories } from "@/content/products";
import { fieldActivities } from "@/content/activities";
import { projects } from "@/content/projects";
import { company } from "@/content/company";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!authorization || !url || !key) {
    return NextResponse.json(
      { error: "Missing authentication or Supabase configuration." },
      { status: 401 }
    );
  }
  const headers = {
    apikey: key,
    Authorization: authorization,
    "Content-Type": "application/json",
  };
  const base = url.replace(/\/$/, "");
  try {
    const userResponse = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: key, Authorization: authorization },
    });
    if (!userResponse.ok) {
      return NextResponse.json(
        { error: "Your session is invalid. Sign in again." },
        { status: 401 }
      );
    }
    const user = await userResponse.json();
    const profileResponse = await fetch(
      `${base}/rest/v1/admin_profiles?user_id=eq.${encodeURIComponent(user.id)}&select=role,is_active`,
      { headers }
    );
    const profiles = await profileResponse.json();
    if (
      !profileResponse.ok ||
      !profiles?.some(
        (profile: { role: string; is_active?: boolean }) =>
          ["admin", "editor"].includes(profile.role) &&
          profile.is_active !== false
      )
    ) {
      return NextResponse.json(
        { error: "Administrator access is required." },
        { status: 403 }
      );
    }

    const importRows = async (table: string, rows: Record<string, unknown>[]) => {
      if (!rows.length) return 0;
      const response = await fetch(
        `${base}/rest/v1/${table}?on_conflict=slug`,
        {
          method: "POST",
          headers: {
            ...headers,
            Prefer: "resolution=merge-duplicates,return=minimal",
          },
          body: JSON.stringify(rows),
        }
      );
      if (!response.ok) {
        const body = await response.text();
        throw new Error(`${table}: ${body}`);
      }
      return rows.length;
    };

    const categories = productCategories.map((category, index) => ({
      slug: category.slug,
      name: category.name,
      description: null,
      display_order: index + 1,
      published: true,
    }));
    const productRows: Record<string, unknown>[] = [];
    productCategories.forEach((category, categoryIndex) =>
      category.products.forEach((product, productIndex) =>
        productRows.push({
          slug: product.slug,
          name: product.name,
          category: category.slug,
          short_description: product.shortDescription ?? null,
          description: product.description,
          specifications: product.specifications ?? [],
          image: product.image || null,
          image_alt: product.imageAlt ?? null,
          availability: product.availability,
          display_order: categoryIndex * 1000 + productIndex,
          published: true,
        })
      )
    );
    const serviceRows = services.map((service) => ({
      slug: service.slug,
      title: service.title,
      summary: service.summary,
      description: service.description,
      bullets: service.bullets ?? [],
      image: service.image ?? null,
      display_order: service.order ?? 0,
      published: true,
    }));
    const activityRows = fieldActivities.map((activity) => ({
      slug: activity.slug,
      title: activity.title,
      activity_date: activity.date,
      location: activity.location,
      activity_type: activity.activityType,
      excerpt: activity.excerpt ?? null,
      description: activity.description,
      objectives: activity.objectives ?? [],
      results: activity.results ?? [],
      metrics: activity.metrics ?? [],
      participants: activity.participants ?? null,
      partners: activity.partners ?? [],
      cover_image:
        activity.coverImage ?? activity.media?.[0]?.src ?? null,
      media: activity.media ?? [],
      gallery: activity.gallery ?? [],
      video_url: activity.videoUrl ?? null,
      featured: activity.featured ?? false,
      published: true,
    }));
    const projectRows = projects.map((project) => ({
      slug: project.slug,
      title: project.title ?? project.name ?? project.slug,
      name: project.name ?? null,
      client: project.client ?? null,
      partner: project.partner ?? null,
      location: project.location,
      start_date: project.startDate || null,
      end_date: project.endDate ?? null,
      duration: project.duration ?? null,
      status: project.status ?? null,
      excerpt: project.excerpt ?? null,
      summary: project.summary ?? null,
      overview: project.overview ?? null,
      scope: project.scope ?? [],
      activities: project.activities ?? [],
      results: project.results ?? [],
      metrics: project.metrics ?? [],
      cover_image: project.coverImage ?? null,
      media: project.media ?? [],
      gallery: project.gallery ?? [],
      video_url: project.videoUrl ?? null,
      documents: project.documents ?? [],
      featured: project.featured ?? false,
      published: true,
    }));

    const companyRow = {
      name: company.name,
      tagline: company.tagline,
      founded_year: company.foundedYear,
      mission: company.mission,
      vision: company.vision,
      values: company.values,
      regions_served: company.regionsServed,
      phone: company.phone,
      whatsapp: company.whatsapp,
      email: company.email,
      address: company.address,
      map_embed_url: company.mapEmbedUrl,
      socials: company.socials,
      impact_stats: company.impactStats,
      trust_signals: company.trustSignals,
      hours: company.hours ?? [],
    };
    let companyCount = 0;
    const existingCompany = await fetch(
      `${base}/rest/v1/company_profile?select=id&limit=1`,
      { headers }
    );
    const existingList = existingCompany.ok
      ? await existingCompany.json()
      : [];
    if (Array.isArray(existingList) && existingList[0]?.id) {
      const upd = await fetch(
        `${base}/rest/v1/company_profile?id=eq.${existingList[0].id}`,
        {
          method: "PATCH",
          headers: { ...headers, Prefer: "return=minimal" },
          body: JSON.stringify(companyRow),
        }
      );
      if (!upd.ok) throw new Error(`company_profile: ${await upd.text()}`);
      companyCount = 1;
    } else {
      const ins = await fetch(`${base}/rest/v1/company_profile`, {
        method: "POST",
        headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify(companyRow),
      });
      if (!ins.ok) throw new Error(`company_profile: ${await ins.text()}`);
      companyCount = 1;
    }

    const counts = {
      categories: await importRows("product_categories", categories),
      products: await importRows("products", productRows),
      services: await importRows("services", serviceRows),
      fieldActivities: await importRows("field_activities", activityRows),
      projects: await importRows("projects", projectRows),
      company: companyCount,
    };
    return NextResponse.json({
      ok: true,
      message: "Import completed.",
      counts,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Content import failed.",
      },
      { status: 500 }
    );
  }
}
