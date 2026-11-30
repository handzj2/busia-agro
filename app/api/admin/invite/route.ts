import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Server-side user invitation.
 * Requires SUPABASE_SERVICE_ROLE_KEY in server env only (never NEXT_PUBLIC_).
 * Caller must be an active admin (verified via their access token).
 */
export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!authorization || !url || !anon) {
    return NextResponse.json(
      { error: "Missing authentication or Supabase configuration." },
      { status: 401 }
    );
  }
  if (!serviceKey) {
    return NextResponse.json(
      {
        error:
          "Server is not configured for invitations. Set SUPABASE_SERVICE_ROLE_KEY in Vercel (server-only, not NEXT_PUBLIC_).",
      },
      { status: 503 }
    );
  }

  try {
    // Verify caller
    const userRes = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: authorization },
    });
    if (!userRes.ok) {
      return NextResponse.json(
        { error: "Your session is invalid. Sign in again." },
        { status: 401 }
      );
    }
    const user = await userRes.json();

    const profileRes = await fetch(
      `${url}/rest/v1/admin_profiles?user_id=eq.${encodeURIComponent(user.id)}&select=role,is_active`,
      {
        headers: {
          apikey: anon,
          Authorization: authorization,
          Accept: "application/json",
        },
      }
    );
    const profiles = await profileRes.json();
    const profile = Array.isArray(profiles) ? profiles[0] : null;
    if (
      !profile ||
      profile.role !== "admin" ||
      profile.is_active === false
    ) {
      return NextResponse.json(
        { error: "Only active administrators can invite users." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const fullName = String(body.full_name || body.fullName || "").trim();
    const role = body.role === "admin" ? "admin" : "editor";
    const password =
      typeof body.password === "string" && body.password.length >= 8
        ? body.password
        : null;

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "A valid email is required." },
        { status: 400 }
      );
    }

    // Create or invite user with service role
    let newUserId: string | null = null;

    if (password) {
      // Create user with password
      const createRes = await fetch(`${url}/auth/v1/admin/users`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        }),
      });
      const createBody = await createRes.json();
      if (!createRes.ok) {
        return NextResponse.json(
          {
            error:
              createBody.msg ||
              createBody.message ||
              createBody.error_description ||
              "Could not create user.",
          },
          { status: 400 }
        );
      }
      newUserId = createBody.id;
    } else {
      // Invite by email (Supabase sends invite link)
      const inviteRes = await fetch(`${url}/auth/v1/invite`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          data: { full_name: fullName },
        }),
      });
      const inviteBody = await inviteRes.json();
      if (!inviteRes.ok) {
        return NextResponse.json(
          {
            error:
              inviteBody.msg ||
              inviteBody.message ||
              "Could not send invitation.",
          },
          { status: 400 }
        );
      }
      newUserId = inviteBody.id || inviteBody.user?.id || null;
    }

    if (!newUserId) {
      return NextResponse.json(
        { error: "User created but ID missing; add admin_profiles row manually." },
        { status: 500 }
      );
    }

    // Upsert admin_profiles
    const profileUpsert = await fetch(
      `${url}/rest/v1/admin_profiles?on_conflict=user_id`,
      {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify({
          user_id: newUserId,
          full_name: fullName || email,
          role,
          is_active: true,
        }),
      }
    );
    if (!profileUpsert.ok) {
      const t = await profileUpsert.text();
      return NextResponse.json(
        {
          error: `User created but profile failed: ${t}. Add admin_profiles row for ${newUserId}.`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: password
        ? `User ${email} created as ${role}.`
        : `Invitation sent to ${email} as ${role}.`,
      user_id: newUserId,
      role,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Invitation request failed.",
      },
      { status: 500 }
    );
  }
}
