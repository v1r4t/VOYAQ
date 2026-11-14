export const PUBLIC_ROUTES = new Set([
  "/",
  "/auth",
  "/how-it-works",
  "/safety",
  "/consent",
  "/presentation",
  "/robots.txt",
  "/sitemap.xml",
  "/manifest.json",
  "/sw.js",
  "/offline",
]);

export function isPublicRoute(pathname: string): boolean {
  // API routes are always protected — never expose them as static assets.
  if (pathname.startsWith("/api/")) return false;
  if (PUBLIC_ROUTES.has(pathname)) return true;
  if (pathname.startsWith("/_next")) return true;
  if (pathname.startsWith("/auth/callback")) return true;
  if (pathname.startsWith("/presentation/")) return true;
  if (pathname.startsWith("/icon.svg")) return true;
  if (pathname.startsWith("/og-image.png")) return true;
  if (/^\/[^/]+\.(svg|png|jpg|jpeg|gif|webp)$/.test(pathname)) return true;
  if (
    /\.(svg|png|jpg|jpeg|gif|webp|ico|txt|xml|json|webmanifest|css|js|map|woff|woff2)$/i.test(
      pathname,
    )
  ) {
    return true;
  }
  return false;
}
