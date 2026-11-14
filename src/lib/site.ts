/**
 * Canonical site origin used for metadata, Open Graph, JSON-LD and sitemap URLs.
 * Override with NEXT_PUBLIC_SITE_URL when a custom domain is attached.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://voyaq.vercel.app"
).replace(/\/+$/, "");
