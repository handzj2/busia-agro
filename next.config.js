/**
 * Origin of the Supabase project used by the browser client (lib/supabase/client.ts).
 * The CSP below must allow it in connect-src, otherwise the browser blocks every
 * sign-in / database / storage request before it leaves the page.
 * Read at build/start time from NEXT_PUBLIC_SUPABASE_URL; empty if unset or invalid.
 */
function supabaseOrigin() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "").origin;
  } catch {
    return "";
  }
}

// `next dev` evaluates code with eval(); a CSP without 'unsafe-eval' stops the
// client bundle from running (the page never hydrates). Production never needs it.
const isDev = process.env.NODE_ENV !== "production";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [],
    formats: ["image/avif", "image/webp"]
  },
  async headers() {
    const supabase = supabaseOrigin();
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value:
          "camera=(), microphone=(), geolocation=(), interest-cohort=(), payment=(), usb=()"
      },
      {
        key: "Content-Security-Policy",
        value: [
          "default-src 'self'",
          `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob: https:",
          "media-src 'self' blob: https:",
          "font-src 'self' data:",
          `connect-src 'self' https://formspree.io${supabase ? " " + supabase : ""}`,
          "frame-src 'self' https://www.google.com https://maps.google.com",
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self' https://formspree.io",
          "object-src 'none'",
          "upgrade-insecure-requests"
        ].join("; ")
      }
    ];

    return [
      {
        source: "/(.*)",
        headers: securityHeaders
      }
    ];
  }
};

module.exports = nextConfig;