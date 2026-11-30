"use client";

/**
 * Busia Farmers Supplies — Content Management Workspace
 * Visual product listings, image/video management, region/district support,
 * user/role management (admin only), publish controls.
 * Public site still reads content/*.ts until explicit migration.
 */

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/* ─── Types ─────────────────────────────────────────────── */
type FieldType = "text" | "textarea" | "date" | "number" | "json" | "select" | "image" | "video";
type Field = {
  key: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
};
type Section = {
  table: string;
  label: string;
  order?: string;
  fields: Field[];
  visual?: "products" | "default";
};

type Region = { id: string; name: string; slug: string };
type District = { id: string; name: string; slug: string; region_id: string };
type AdminProfile = {
  user_id: string;
  full_name: string | null;
  role: string;
  is_active?: boolean;
  email?: string;
};

/* ─── Section definitions ───────────────────────────────── */
const sections: Section[] = [
  {
    table: "products",
    label: "Products",
    order: "display_order",
    visual: "products",
    fields: [
      { key: "name", label: "Product name", required: true },
      { key: "slug", label: "URL slug", required: true },
      { key: "category", label: "Category" },
      { key: "short_description", label: "Short description", type: "textarea" },
      { key: "description", label: "Description", type: "textarea" },
      { key: "specifications", label: "Specifications (JSON)", type: "json" },
      { key: "image", label: "Primary image", type: "image" },
      { key: "image_alt", label: "Image description" },
      { key: "images", label: "Additional images (JSON array of URLs)", type: "json" },
      {
        key: "availability",
        label: "Availability",
        placeholder: "On request / In stock / Seasonal",
      },
      { key: "display_order", label: "Display order", type: "number" },
      { key: "region_id", label: "Region", type: "select" },
      { key: "district_id", label: "District", type: "select" },
    ],
  },
  {
    table: "services",
    label: "Services",
    order: "display_order",
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "slug", label: "URL slug", required: true },
      { key: "summary", label: "Summary", type: "textarea" },
      { key: "description", label: "Description", type: "textarea" },
      { key: "bullets", label: "Bullet points (JSON array)", type: "json" },
      { key: "image", label: "Image", type: "image" },
      { key: "display_order", label: "Display order", type: "number" },
      { key: "region_id", label: "Region", type: "select" },
      { key: "district_id", label: "District", type: "select" },
    ],
  },
  {
    table: "field_activities",
    label: "Field activities",
    order: "activity_date",
    fields: [
      { key: "title", label: "Activity title", required: true },
      { key: "slug", label: "URL slug", required: true },
      { key: "activity_date", label: "Activity date", type: "date", required: true },
      { key: "location", label: "Location (free text)" },
      { key: "activity_type", label: "Activity type" },
      { key: "excerpt", label: "Short introduction", type: "textarea" },
      { key: "description", label: "Description", type: "textarea" },
      { key: "objectives", label: "Objectives (JSON array)", type: "json" },
      { key: "results", label: "Results (JSON)", type: "json" },
      { key: "metrics", label: "Metrics (JSON array)", type: "json" },
      { key: "participants", label: "Participants (JSON)", type: "json" },
      { key: "partners", label: "Partners (JSON array)", type: "json" },
      { key: "cover_image", label: "Cover image", type: "image" },
      { key: "media", label: "Media (JSON array)", type: "json" },
      { key: "gallery", label: "Gallery (JSON array)", type: "json" },
      { key: "video_url", label: "Video", type: "video" },
      { key: "region_id", label: "Region", type: "select" },
      { key: "district_id", label: "District", type: "select" },
    ],
  },
  {
    table: "projects",
    label: "Projects",
    order: "start_date",
    fields: [
      { key: "title", label: "Project title", required: true },
      { key: "slug", label: "URL slug", required: true },
      { key: "name", label: "Legacy name" },
      { key: "client", label: "Client" },
      { key: "partner", label: "Partner" },
      { key: "location", label: "Location (free text)" },
      { key: "start_date", label: "Start date", type: "date" },
      { key: "end_date", label: "End date", type: "date" },
      { key: "duration", label: "Duration" },
      { key: "status", label: "Status" },
      { key: "excerpt", label: "Excerpt", type: "textarea" },
      { key: "summary", label: "Summary", type: "textarea" },
      { key: "overview", label: "Overview", type: "textarea" },
      { key: "scope", label: "Scope (JSON array)", type: "json" },
      { key: "activities", label: "Activities (JSON array)", type: "json" },
      { key: "results", label: "Results (JSON)", type: "json" },
      { key: "metrics", label: "Metrics (JSON array)", type: "json" },
      { key: "cover_image", label: "Cover image", type: "image" },
      { key: "media", label: "Media (JSON array)", type: "json" },
      { key: "gallery", label: "Gallery (JSON array)", type: "json" },
      { key: "video_url", label: "Video", type: "video" },
      { key: "documents", label: "Documents (JSON array)", type: "json" },
      { key: "region_id", label: "Region", type: "select" },
      { key: "district_id", label: "District", type: "select" },
    ],
  },
  {
    table: "news",
    label: "News & updates",
    order: "published_at",
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "slug", label: "URL slug", required: true },
      { key: "excerpt", label: "Excerpt", type: "textarea" },
      { key: "content", label: "Content", type: "textarea" },
      { key: "cover_image", label: "Cover image", type: "image" },
      { key: "video_url", label: "Video", type: "video" },
      { key: "published_at", label: "Publish date", type: "date" },
      { key: "region_id", label: "Region", type: "select" },
      { key: "district_id", label: "District", type: "select" },
    ],
  },
  {
    table: "product_categories",
    label: "Product categories",
    order: "display_order",
    fields: [
      { key: "name", label: "Category name", required: true },
      { key: "slug", label: "URL slug", required: true },
      { key: "description", label: "Description", type: "textarea" },
      { key: "display_order", label: "Display order", type: "number" },
    ],
  },
  {
    table: "company_profile",
    label: "Company profile",
    order: "updated_at",
    fields: [
      { key: "name", label: "Company name", required: true },
      { key: "tagline", label: "Tagline" },
      { key: "founded_year", label: "Founded year", type: "number" },
      { key: "mission", label: "Mission", type: "textarea" },
      { key: "vision", label: "Vision", type: "textarea" },
      { key: "values", label: "Values (JSON array)", type: "json" },
      { key: "regions_served", label: "Regions served (JSON array)", type: "json" },
      { key: "phone", label: "Phone" },
      { key: "whatsapp", label: "WhatsApp (digits)" },
      { key: "email", label: "Email" },
      { key: "address", label: "Address", type: "textarea" },
      { key: "map_embed_url", label: "Map embed URL" },
      { key: "socials", label: "Socials (JSON array)", type: "json" },
      { key: "impact_stats", label: "Impact stats (JSON array)", type: "json" },
      { key: "trust_signals", label: "Trust signals (JSON array)", type: "json" },
      { key: "hours", label: "Hours (JSON array)", type: "json" },
    ],
  },
  {
    table: "contact_messages",
    label: "Contact messages",
    order: "created_at",
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "email", label: "Email", required: true },
      { key: "phone", label: "Phone" },
      { key: "message", label: "Message", type: "textarea", required: true },
      { key: "status", label: "Status", placeholder: "new / read / replied / archived" },
    ],
  },
  {
    table: "tenders",
    label: "Tenders",
    order: "created_at",
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "organization", label: "Organization" },
      { key: "description", label: "Description", type: "textarea" },
      { key: "opening_date", label: "Opening date", type: "date" },
      { key: "closing_date", label: "Closing date", type: "date" },
      { key: "status", label: "Status", placeholder: "OPEN / CLOSED / AWARDED / CANCELLED" },
      { key: "contact_note", label: "Contact note", type: "textarea" },
    ],
  },
];

const emptyRecord = (section: Section): Record<string, unknown> =>
  Object.fromEntries(
    section.fields.map((f) => [
      f.key,
      f.type === "json" ? "[]" : f.type === "number" ? "0" : "",
    ])
  );

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

/* ─── Component ─────────────────────────────────────────── */
export default function AdminPage() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [userEmail, setUserEmail] = useState("");
  const [role, setRole] = useState("");
  const [ready, setReady] = useState(false);

  const [sectionIndex, setSectionIndex] = useState(0);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [record, setRecord] = useState<Record<string, unknown>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [search, setSearch] = useState("");
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<"image" | "video" | null>(null);

  const [regions, setRegions] = useState<Region[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [selectedRegionFilter, setSelectedRegionFilter] = useState("");

  // User management
  const [showUsers, setShowUsers] = useState(false);
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState("editor");
  const [invitePassword, setInvitePassword] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);

  // Geo management
  const [showGeo, setShowGeo] = useState(false);

  const section = sections[sectionIndex];

  /* ── Auth gate ────────────────────────────────────────── */
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          router.replace("/login");
          return;
        }
        const { data: profile, error: profileError } = await supabase
          .from("admin_profiles")
          .select("full_name,role,is_active")
          .eq("user_id", session.user.id)
          .maybeSingle();
        if (
          profileError ||
          !profile ||
          !["admin", "editor"].includes(profile.role) ||
          profile.is_active === false
        ) {
          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }
        if (active) {
          setUserEmail(session.user.email || "");
          setRole(profile.role);
          setReady(true);
        }
      } catch {
        router.replace("/login");
      }
    })();
    return () => {
      active = false;
    };
  }, [router, supabase]);

  /* ── Load geo reference data ──────────────────────────── */
  useEffect(() => {
    if (!ready) return;
    (async () => {
      const { data: r } = await supabase
        .from("regions")
        .select("id,name,slug")
        .order("display_order", { ascending: true });
      if (r) setRegions(r as Region[]);
      const { data: d } = await supabase
        .from("districts")
        .select("id,name,slug,region_id")
        .order("name", { ascending: true });
      if (d) setDistricts(d as District[]);
    })();
  }, [ready, supabase]);

  /* ── Load section rows ────────────────────────────────── */
  const loadRows = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from(section.table)
      .select("*")
      .order(section.order || "created_at", { ascending: false })
      .limit(300);
    if (queryError) setError(queryError.message);
    else setRows((data || []) as Record<string, unknown>[]);
    setLoading(false);
  }, [section, supabase]);

  useEffect(() => {
    if (ready && !showUsers && !showGeo) loadRows();
  }, [ready, loadRows, showUsers, showGeo]);

  /* ── Filtered rows ────────────────────────────────────── */
  const filteredRows = useMemo(() => {
    let list = rows;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((r) =>
        String(r.name || r.title || r.slug || "")
          .toLowerCase()
          .includes(q)
      );
    }
    if (selectedRegionFilter) {
      list = list.filter((r) => String(r.region_id || "") === selectedRegionFilter);
    }
    return list;
  }, [rows, search, selectedRegionFilter]);

  const districtsForRegion = useCallback(
    (regionId: string) =>
      regionId ? districts.filter((d) => d.region_id === regionId) : districts,
    [districts]
  );

  /* ── Form helpers ─────────────────────────────────────── */
  function startNew() {
    setEditingId(null);
    setRecord(emptyRecord(section));
    setShowForm(true);
    setMessage("");
    setError("");
    setPreviewUrl(null);
    setPreviewKind(null);
  }

  function startEdit(row: Record<string, unknown>) {
    setEditingId(String(row.id));
    const next = { ...emptyRecord(section) };
    section.fields.forEach((f) => {
      const v = row[f.key];
      if (f.type === "json") {
        next[f.key] =
          typeof v === "string" ? v : JSON.stringify(v ?? [], null, 2);
      } else {
        next[f.key] = v ?? "";
      }
    });
    setRecord(next);
    setShowForm(true);
    setMessage("");
    setError("");
    // Preview existing image/video
    const img = String(row.image || row.cover_image || "");
    const vid = String(row.video_url || "");
    if (img) {
      setPreviewUrl(img);
      setPreviewKind("image");
    } else if (vid) {
      setPreviewUrl(vid);
      setPreviewKind("video");
    } else {
      setPreviewUrl(null);
      setPreviewKind(null);
    }
  }

  function updateField(key: string, value: string) {
    setRecord((prev) => ({ ...prev, [key]: value }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const payload: Record<string, unknown> = {};
      for (const f of section.fields) {
        const raw = record[f.key];
        if (f.type === "json") {
          try {
            payload[f.key] = raw ? JSON.parse(String(raw)) : null;
          } catch {
            throw new Error(`${f.label} must contain valid JSON.`);
          }
        } else if (f.type === "number") {
          payload[f.key] = Number(raw || 0);
        } else if (f.type === "select") {
          payload[f.key] = String(raw || "").trim() || null;
        } else {
          payload[f.key] = String(raw ?? "").trim() || null;
        }
        if (f.required && !payload[f.key]) {
          throw new Error(`${f.label} is required.`);
        }
      }
      if (!editingId) payload.published = true;

      const query = editingId
        ? supabase.from(section.table).update(payload).eq("id", editingId)
        : supabase.from(section.table).insert(payload);
      const { error: saveError } = await query;
      if (saveError) throw new Error(saveError.message);
      setMessage(editingId ? "Record updated." : "Record created.");
      setShowForm(false);
      setPreviewUrl(null);
      loadRows();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this record.");
    } finally {
      setLoading(false);
    }
  }

  async function togglePublished(row: Record<string, unknown>) {
    const { error: updateError } = await supabase
      .from(section.table)
      .update({ published: !row.published })
      .eq("id", row.id);
    if (updateError) setError(updateError.message);
    else {
      setMessage(`Record ${row.published ? "unpublished" : "published"}.`);
      loadRows();
    }
  }

  async function deleteRow(row: Record<string, unknown>) {
    if (
      !window.confirm(
        "Delete this record permanently? Existing public links may stop working. Prefer unpublishing if it has been published."
      )
    )
      return;
    const { error: deleteError } = await supabase
      .from(section.table)
      .delete()
      .eq("id", row.id);
    if (deleteError) setError(deleteError.message);
    else {
      setMessage("Record deleted.");
      loadRows();
    }
  }

  /* ── Media upload ─────────────────────────────────────── */
  async function uploadMedia(
    event: ChangeEvent<HTMLInputElement>,
    kind: "image" | "video"
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    const max = kind === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
    if (file.size > max) {
      setError(
        `File too large. Max ${kind === "image" ? "8 MB for images" : "50 MB for videos"}.`
      );
      event.target.value = "";
      return;
    }

    if (kind === "image" && !file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      event.target.value = "";
      return;
    }
    if (
      kind === "video" &&
      !["video/mp4", "video/webm"].includes(file.type)
    ) {
      setError("Videos must be MP4 or WebM.");
      event.target.value = "";
      return;
    }

    setUploading(true);
    setUploadProgress("Uploading…");
    setError("");
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const folder = kind === "video" ? "videos" : "images";
      const path = `${folder}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("busia-media")
        .upload(path, file, { upsert: false });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("busia-media").getPublicUrl(path);
      const publicUrl = data.publicUrl;

      // Assign to the most relevant field
      if (kind === "image") {
        const target =
          section.fields.find((f) => f.key === "image") ||
          section.fields.find((f) => f.key === "cover_image");
        if (target) updateField(target.key, publicUrl);
        setPreviewUrl(publicUrl);
        setPreviewKind("image");
      } else {
        const target = section.fields.find((f) => f.key === "video_url");
        if (target) updateField(target.key, publicUrl);
        setPreviewUrl(publicUrl);
        setPreviewKind("video");
      }
      setMessage(`${kind === "image" ? "Image" : "Video"} uploaded.`);
      setUploadProgress("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      setUploadProgress("");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function clearMediaField(key: string) {
    updateField(key, "");
    if (
      (key === "image" || key === "cover_image") &&
      previewKind === "image"
    ) {
      setPreviewUrl(null);
      setPreviewKind(null);
    }
    if (key === "video_url" && previewKind === "video") {
      setPreviewUrl(null);
      setPreviewKind(null);
    }
  }

  /* ── User management (admin only) ─────────────────────── */
  async function loadProfiles() {
    setUsersLoading(true);
    setError("");
    const { data, error: qErr } = await supabase
      .from("admin_profiles")
      .select("user_id,full_name,role,is_active")
      .order("full_name", { ascending: true });
    if (qErr) setError(qErr.message);
    else setProfiles((data || []) as AdminProfile[]);
    setUsersLoading(false);
  }

  async function updateProfileRole(userId: string, newRole: string) {
    if (role !== "admin") return;
    if (newRole !== "admin") {
      const activeAdmins = profiles.filter(
        (p) => p.role === "admin" && p.is_active !== false
      );
      if (
        activeAdmins.length <= 1 &&
        profiles.find((p) => p.user_id === userId)?.role === "admin"
      ) {
        setError("Cannot demote the last active administrator.");
        return;
      }
    }
    const { error: uErr } = await supabase
      .from("admin_profiles")
      .update({ role: newRole })
      .eq("user_id", userId);
    if (uErr) setError(uErr.message);
    else {
      setMessage("Role updated.");
      loadProfiles();
    }
  }

  async function toggleProfileActive(userId: string, currentlyActive: boolean) {
    if (role !== "admin") return;
    if (currentlyActive) {
      const activeAdmins = profiles.filter(
        (p) => p.role === "admin" && p.is_active !== false
      );
      if (
        activeAdmins.length <= 1 &&
        profiles.find((p) => p.user_id === userId)?.role === "admin"
      ) {
        setError("Cannot deactivate the last active administrator.");
        return;
      }
    }
    const { error: uErr } = await supabase
      .from("admin_profiles")
      .update({ is_active: !currentlyActive })
      .eq("user_id", userId);
    if (uErr) setError(uErr.message);
    else {
      setMessage(currentlyActive ? "Account deactivated." : "Account reactivated.");
      loadProfiles();
    }
  }

  async function inviteUser(e: FormEvent) {
    e.preventDefault();
    if (role !== "admin") return;
    setInviteBusy(true);
    setError("");
    setMessage("");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Not signed in.");
      const res = await fetch("/api/admin/invite", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: inviteEmail,
          full_name: inviteName,
          role: inviteRole,
          password: invitePassword || undefined,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Invite failed");
      setMessage(body.message || "User invited.");
      setInviteEmail("");
      setInviteName("");
      setInvitePassword("");
      loadProfiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed.");
    } finally {
      setInviteBusy(false);
    }
  }

  /* ── Import existing static content ───────────────────── */
  async function runImport() {
    if (
      !window.confirm(
        "Import existing website content into the database? Matching rows are updated by slug; nothing is deleted from the TypeScript source files."
      )
    )
      return;
    setLoading(true);
    setError("");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Not signed in.");
      const res = await fetch("/api/admin/seed", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || body.error || "Import failed");
      setMessage(body.message || "Import completed.");
      loadRows();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-parchment text-stone">
        Checking access…
      </div>
    );
  }

  /* ── Render ───────────────────────────────────────────── */
  return (
    <main className="min-h-screen bg-parchment text-ink">
      {/* Header */}
      <header className="border-b border-stone/20 bg-paper">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-wide text-stone">
              Content workspace
            </p>
            <h1 className="font-serif text-xl text-ink">
              Busia Farmers Supplies
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-stone">
              {userEmail} · <span className="capitalize text-ink">{role}</span>
            </span>
            <Link
              href="/"
              className="text-clay underline underline-offset-2"
              target="_blank"
            >
              View site
            </Link>
            <button
              onClick={signOut}
              className="rounded-sm border border-stone/30 px-3 py-1.5 text-stone hover:border-field"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Top actions */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setShowUsers(false);
              setShowGeo(false);
            }}
            className={`rounded-sm px-3 py-1.5 text-sm ${
              !showUsers && !showGeo
                ? "bg-field text-paper"
                : "border border-stone/30 text-ink"
            }`}
          >
            Content
          </button>
          <button
            onClick={() => {
              setShowGeo(true);
              setShowUsers(false);
            }}
            className={`rounded-sm px-3 py-1.5 text-sm ${
              showGeo ? "bg-field text-paper" : "border border-stone/30 text-ink"
            }`}
          >
            Regions & districts
          </button>
          {role === "admin" && (
            <button
              onClick={() => {
                setShowUsers(true);
                setShowGeo(false);
                loadProfiles();
              }}
              className={`rounded-sm px-3 py-1.5 text-sm ${
                showUsers
                  ? "bg-field text-paper"
                  : "border border-stone/30 text-ink"
              }`}
            >
              Users & roles
            </button>
          )}
          <button
            onClick={runImport}
            disabled={loading}
            className="ml-auto rounded-sm border border-stone/30 px-3 py-1.5 text-sm text-ink hover:border-field disabled:opacity-50"
          >
            Import existing content
          </button>
        </div>

        {message && (
          <p className="mb-3 rounded-sm border border-field/30 bg-field/5 px-3 py-2 text-sm text-field">
            {message}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mb-3 rounded-sm border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {error}
          </p>
        )}

        {/* ── Users panel ───────────────────────────────── */}
        {showUsers && role === "admin" && (
          <section className="rounded-sm border border-stone/20 bg-paper">
            <div className="border-b border-stone/15 px-5 py-4">
              <h2 className="font-serif text-lg">Users & permissions</h2>
              <p className="mt-1 text-sm text-stone">
                Only administrators can change roles or deactivate accounts.
                New users must first be created in Supabase Authentication, then
                given a row in <code className="text-xs">admin_profiles</code>.
              </p>
            </div>
            {usersLoading ? (
              <p className="px-5 py-8 text-sm text-stone">Loading…</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-parchment text-xs uppercase tracking-wide text-stone">
                    <tr>
                      <th className="px-5 py-3">Name</th>
                      <th className="px-4 py-3">User ID</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profiles.map((p) => (
                      <tr key={p.user_id} className="border-t border-stone/15">
                        <td className="px-5 py-3 font-medium">
                          {p.full_name || "—"}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-stone">
                          {p.user_id.slice(0, 8)}…
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={p.role}
                            onChange={(e) =>
                              updateProfileRole(p.user_id, e.target.value)
                            }
                            className="rounded-sm border border-stone/30 bg-parchment px-2 py-1 text-sm"
                          >
                            <option value="admin">Admin</option>
                            <option value="editor">Editor</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={
                              p.is_active === false ? "text-stone" : "text-field"
                            }
                          >
                            {p.is_active === false ? "Inactive" : "Active"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() =>
                              toggleProfileActive(
                                p.user_id,
                                p.is_active !== false
                              )
                            }
                            className="text-clay underline underline-offset-2"
                          >
                            {p.is_active === false ? "Reactivate" : "Deactivate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="border-t border-stone/15 px-5 py-4">
              <p className="font-medium text-ink">Invite or create user</p>
              <form onSubmit={inviteUser} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="email"
                  required
                  placeholder="Email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="rounded-sm border border-stone/30 bg-parchment px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Full name"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="rounded-sm border border-stone/30 bg-parchment px-3 py-2 text-sm"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="rounded-sm border border-stone/30 bg-parchment px-3 py-2 text-sm"
                >
                  <option value="editor">Editor</option>
                  <option value="admin">Admin</option>
                </select>
                <input
                  type="password"
                  placeholder="Password (optional; leave blank to email invite)"
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  minLength={8}
                  className="rounded-sm border border-stone/30 bg-parchment px-3 py-2 text-sm sm:col-span-2 lg:col-span-3"
                />
                <button
                  type="submit"
                  disabled={inviteBusy}
                  className="rounded-sm bg-field px-4 py-2 text-sm font-medium text-paper disabled:opacity-50"
                >
                  {inviteBusy ? "Working…" : "Invite / create"}
                </button>
              </form>
              <p className="mt-3 text-xs text-stone">
                Uses server-side service role only (never in the browser). Set{" "}
                <code>SUPABASE_SERVICE_ROLE_KEY</code> on Vercel. If unset, create
                the Auth user in the dashboard and insert an{" "}
                <code>admin_profiles</code> row manually.
              </p>
            </div>
          </section>
        )}

        {/* ── Geo panel ─────────────────────────────────── */}
        {showGeo && (
          <section className="rounded-sm border border-stone/20 bg-paper">
            <div className="border-b border-stone/15 px-5 py-4">
              <h2 className="font-serif text-lg">Regions & districts</h2>
              <p className="mt-1 text-sm text-stone">
                Uganda&apos;s four regions. Districts are mapped to regions.
                Content records can optionally reference a region and district
                for filtering. Free-text location fields remain available.
              </p>
            </div>
            <div className="grid gap-6 p-5 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone">
                  Regions
                </h3>
                <ul className="space-y-1 text-sm">
                  {regions.length === 0 && (
                    <li className="text-stone">
                      No regions found. Run the migration SQL first.
                    </li>
                  )}
                  {regions.map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center justify-between rounded-sm border border-stone/15 px-3 py-2"
                    >
                      <span className="font-medium">{r.name}</span>
                      <span className="text-xs text-stone">{r.slug}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone">
                  Districts
                </h3>
                <div className="max-h-80 overflow-y-auto">
                  <ul className="space-y-1 text-sm">
                    {districts.length === 0 && (
                      <li className="text-stone">
                        No districts found. Run the migration SQL first.
                      </li>
                    )}
                    {districts.map((d) => {
                      const reg = regions.find((r) => r.id === d.region_id);
                      return (
                        <li
                          key={d.id}
                          className="flex items-center justify-between rounded-sm border border-stone/15 px-3 py-2"
                        >
                          <span className="font-medium">{d.name}</span>
                          <span className="text-xs text-stone">
                            {reg?.name || "—"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>
            <p className="border-t border-stone/15 px-5 py-3 text-xs text-stone">
              To add more districts, insert rows into{" "}
              <code>public.districts</code> with the correct{" "}
              <code>region_id</code>. Avoid duplicate slugs.
            </p>
          </section>
        )}

        {/* ── Content sections ──────────────────────────── */}
        {!showUsers && !showGeo && (
          <>
            {/* Section tabs */}
            <nav className="mb-4 flex flex-wrap gap-1 border-b border-stone/20 pb-2">
              {sections.map((s, i) => (
                <button
                  key={s.table}
                  onClick={() => {
                    setSectionIndex(i);
                    setShowForm(false);
                    setSearch("");
                    setSelectedRegionFilter("");
                  }}
                  className={`rounded-sm px-3 py-1.5 text-sm ${
                    i === sectionIndex
                      ? "bg-field text-paper"
                      : "text-ink hover:bg-stone/10"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </nav>

            <section className="rounded-sm border border-stone/20 bg-paper">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone/15 px-5 py-4">
                <div>
                  <h2 className="font-serif text-lg">{section.label}</h2>
                  <p className="text-xs text-stone">
                    {filteredRows.length} record
                    {filteredRows.length === 1 ? "" : "s"}
                    {search || selectedRegionFilter ? " (filtered)" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    placeholder="Search…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="rounded-sm border border-stone/30 bg-parchment px-3 py-1.5 text-sm outline-none focus:border-field"
                  />
                  {regions.length > 0 && (
                    <select
                      value={selectedRegionFilter}
                      onChange={(e) => setSelectedRegionFilter(e.target.value)}
                      className="rounded-sm border border-stone/30 bg-parchment px-2 py-1.5 text-sm"
                    >
                      <option value="">All regions</option>
                      {regions.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    onClick={startNew}
                    className="rounded-sm bg-field px-4 py-1.5 text-sm font-medium text-paper hover:bg-ink"
                  >
                    + New
                  </button>
                </div>
              </div>

              {/* Edit / create form */}
              {showForm && (
                <form
                  onSubmit={save}
                  className="border-b border-stone/15 bg-parchment/40 px-5 py-5"
                >
                  <h3 className="mb-4 font-serif text-base">
                    {editingId ? "Edit record" : "New record"}
                  </h3>

                  {/* Media preview */}
                  {previewUrl && (
                    <div className="mb-4 flex flex-wrap items-start gap-4">
                      {previewKind === "image" && (
                        <div className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewUrl}
                            alt="Preview"
                            className="h-32 w-32 cursor-pointer rounded-sm border border-stone/20 object-cover"
                            onClick={() => setLightbox(previewUrl)}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const k =
                                section.fields.find((f) => f.key === "image")
                                  ?.key ||
                                section.fields.find(
                                  (f) => f.key === "cover_image"
                                )?.key;
                              if (k) clearMediaField(k);
                            }}
                            className="mt-1 text-xs text-red-700 underline"
                          >
                            Remove image
                          </button>
                        </div>
                      )}
                      {previewKind === "video" && (
                        <div>
                          <video
                            src={previewUrl}
                            controls
                            className="max-h-48 max-w-sm rounded-sm border border-stone/20"
                          />
                          <button
                            type="button"
                            onClick={() => clearMediaField("video_url")}
                            className="mt-1 block text-xs text-red-700 underline"
                          >
                            Remove video
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    {section.fields.map((f) => {
                      if (f.type === "select" && f.key === "region_id") {
                        return (
                          <label key={f.key} className="block text-sm">
                            <span className="text-xs font-semibold uppercase tracking-wide text-stone">
                              {f.label}
                            </span>
                            <select
                              value={String(record[f.key] || "")}
                              onChange={(e) => {
                                updateField(f.key, e.target.value);
                                // clear district when region changes
                                updateField("district_id", "");
                              }}
                              className="mt-1 w-full rounded-sm border border-stone/30 bg-paper px-3 py-2 text-sm outline-none focus:border-field"
                            >
                              <option value="">— None —</option>
                              {regions.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        );
                      }
                      if (f.type === "select" && f.key === "district_id") {
                        const rid = String(record.region_id || "");
                        const opts = districtsForRegion(rid);
                        return (
                          <label key={f.key} className="block text-sm">
                            <span className="text-xs font-semibold uppercase tracking-wide text-stone">
                              {f.label}
                            </span>
                            <select
                              value={String(record[f.key] || "")}
                              onChange={(e) =>
                                updateField(f.key, e.target.value)
                              }
                              className="mt-1 w-full rounded-sm border border-stone/30 bg-paper px-3 py-2 text-sm outline-none focus:border-field"
                            >
                              <option value="">— None —</option>
                              {opts.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        );
                      }
                      if (f.type === "image" || f.type === "video") {
                        return (
                          <div key={f.key} className="sm:col-span-2">
                            <span className="text-xs font-semibold uppercase tracking-wide text-stone">
                              {f.label}
                            </span>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={String(record[f.key] || "")}
                                onChange={(e) =>
                                  updateField(f.key, e.target.value)
                                }
                                placeholder="URL or upload below"
                                className="min-w-0 flex-1 rounded-sm border border-stone/30 bg-paper px-3 py-2 text-sm outline-none focus:border-field"
                              />
                              <label className="cursor-pointer rounded-sm border border-stone/30 px-3 py-2 text-sm hover:border-field">
                                {uploading
                                  ? uploadProgress || "Uploading…"
                                  : f.type === "image"
                                  ? "Upload image"
                                  : "Upload video"}
                                <input
                                  type="file"
                                  accept={
                                    f.type === "image"
                                      ? "image/*"
                                      : "video/mp4,video/webm"
                                  }
                                  className="hidden"
                                  disabled={uploading}
                                  onChange={(e) =>
                                    uploadMedia(
                                      e,
                                      f.type === "image" ? "image" : "video"
                                    )
                                  }
                                />
                              </label>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <label
                          key={f.key}
                          className={`block text-sm ${
                            f.type === "textarea" || f.type === "json"
                              ? "sm:col-span-2"
                              : ""
                          }`}
                        >
                          <span className="text-xs font-semibold uppercase tracking-wide text-stone">
                            {f.label}
                            {f.required ? " *" : ""}
                          </span>
                          {f.type === "textarea" || f.type === "json" ? (
                            <textarea
                              value={String(record[f.key] || "")}
                              onChange={(e) =>
                                updateField(f.key, e.target.value)
                              }
                              rows={f.type === "json" ? 4 : 3}
                              placeholder={f.placeholder}
                              className="mt-1 w-full rounded-sm border border-stone/30 bg-paper px-3 py-2 font-mono text-sm outline-none focus:border-field"
                            />
                          ) : (
                            <input
                              type={
                                f.type === "date"
                                  ? "date"
                                  : f.type === "number"
                                  ? "number"
                                  : "text"
                              }
                              value={String(record[f.key] || "")}
                              onChange={(e) =>
                                updateField(f.key, e.target.value)
                              }
                              placeholder={f.placeholder}
                              required={f.required}
                              className="mt-1 w-full rounded-sm border border-stone/30 bg-paper px-3 py-2 text-sm outline-none focus:border-field"
                            />
                          )}
                        </label>
                      );
                    })}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={loading || uploading}
                      className="rounded-sm bg-field px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-50"
                    >
                      {loading ? "Saving…" : "Save record"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForm(false);
                        setPreviewUrl(null);
                      }}
                      className="px-3 py-2 text-sm text-stone"
                    >
                      Cancel
                    </button>
                  </div>
                  <p className="mt-3 text-xs text-stone">
                    Images and videos are stored in the Busia media bucket.
                    Structured fields accept valid JSON. Public pages still use
                    the TypeScript content files until migration is completed
                    and tested.
                  </p>
                </form>
              )}

              {/* Visual product grid or table */}
              {loading && !showForm ? (
                <p className="px-5 py-8 text-sm text-stone">Loading records…</p>
              ) : filteredRows.length === 0 ? (
                <p className="px-5 py-10 text-sm text-stone">
                  No records in this table yet. Use{" "}
                  <strong>Import existing content</strong> or create a new
                  record.
                </p>
              ) : section.visual === "products" ? (
                <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredRows.map((row) => {
                    const img = String(row.image || "");
                    const name = String(row.name || row.slug || "Untitled");
                    return (
                      <article
                        key={String(row.id)}
                        className="flex flex-col overflow-hidden rounded-sm border border-stone/20 bg-parchment/30"
                      >
                        <div
                          className="relative aspect-[4/3] bg-stone/10"
                          onClick={() => img && setLightbox(img)}
                        >
                          {img ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={img}
                              alt={String(row.image_alt || name)}
                              className="h-full w-full cursor-pointer object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-stone">
                              No image
                            </div>
                          )}
                          <span
                            className={`absolute right-2 top-2 rounded-sm px-2 py-0.5 text-xs ${
                              row.published
                                ? "bg-field text-paper"
                                : "bg-stone/70 text-paper"
                            }`}
                          >
                            {row.published ? "Published" : "Draft"}
                          </span>
                        </div>
                        <div className="flex flex-1 flex-col p-3">
                          <h3 className="font-medium text-ink">{name}</h3>
                          <p className="mt-0.5 text-xs text-stone">
                            {String(row.category || "")} ·{" "}
                            {String(row.availability || "—")}
                          </p>
                          {row.short_description ? (
                            <p className="mt-2 line-clamp-2 text-xs text-stone">
                              {String(row.short_description)}
                            </p>
                          ) : null}
                          <div className="mt-auto flex flex-wrap gap-2 pt-3 text-xs">
                            <button
                              onClick={() => startEdit(row)}
                              className="text-clay underline underline-offset-2"
                            >
                              Edit
                            </button>
                            {typeof row.published === "boolean" && (
                              <button
                                onClick={() => togglePublished(row)}
                                className="text-ink underline underline-offset-2"
                              >
                                {row.published ? "Unpublish" : "Publish"}
                              </button>
                            )}
                            <button
                              onClick={() => deleteRow(row)}
                              className="text-red-700 underline underline-offset-2"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="bg-parchment text-xs uppercase tracking-wide text-stone">
                      <tr>
                        <th className="px-5 py-3">Title</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Location / date</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.map((row) => {
                        const cover = String(
                          row.cover_image || row.image || ""
                        );
                        return (
                          <tr
                            key={String(row.id)}
                            className="border-t border-stone/15"
                          >
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                {cover ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={cover}
                                    alt=""
                                    className="h-10 w-10 cursor-pointer rounded-sm object-cover"
                                    onClick={() => setLightbox(cover)}
                                  />
                                ) : (
                                  <div className="h-10 w-10 rounded-sm bg-stone/10" />
                                )}
                                <div>
                                  <span className="font-medium text-ink">
                                    {String(
                                      row.title || row.name || row.slug || "Untitled"
                                    )}
                                  </span>
                                  <span className="mt-0.5 block text-xs text-stone">
                                    {String(row.slug || "")}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={
                                  row.published ? "text-field" : "text-stone"
                                }
                              >
                                {row.published ? "Published" : "Unpublished"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-stone">
                              {String(
                                row.location ||
                                  row.activity_date ||
                                  row.published_at ||
                                  "—"
                              )}
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex justify-end gap-3">
                                <button
                                  onClick={() => startEdit(row)}
                                  className="text-clay underline underline-offset-2"
                                >
                                  Edit
                                </button>
                                {typeof row.published === "boolean" && (
                                  <button
                                    onClick={() => togglePublished(row)}
                                    className="text-ink underline underline-offset-2"
                                  >
                                    {row.published ? "Unpublish" : "Publish"}
                                  </button>
                                )}
                                <button
                                  onClick={() => deleteRow(row)}
                                  className="text-red-700 underline underline-offset-2"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <p className="mt-5 text-xs text-stone">
              Changes are saved to the Busia Supabase project. Public pages
              continue to read <code>content/*.ts</code> until each section is
              switched to database-backed reads and tested. Do not remove the
              static content files during migration.
            </p>
          </>
        )}
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox}
            alt="Enlarged"
            className="max-h-[90vh] max-w-[90vw] rounded-sm object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            className="absolute right-4 top-4 rounded-sm bg-paper px-3 py-1 text-sm"
            onClick={() => setLightbox(null)}
          >
            Close
          </button>
        </div>
      )}
    </main>
  );
}
