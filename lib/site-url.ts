/**
 * Public address of the site, used for social preview tags, the sitemap and
 * robots.txt. Order: an explicit setting, then Vercel's stable production
 * domain, then the per-deployment address, then localhost for development.
 * A localhost value set by mistake on the host is ignored.
 */
export function resolveSiteUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL?.trim();
  const onHost = Boolean(env.VERCEL_URL || env.VERCEL_PROJECT_PRODUCTION_URL);

  if (explicit && !(onHost && /localhost|127\.0\.0\.1/.test(explicit))) {
    return stripTrailingSlash(withProtocol(explicit));
  }

  const production = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return stripTrailingSlash(withProtocol(production));

  const deployment = env.VERCEL_URL?.trim();
  if (deployment) return stripTrailingSlash(withProtocol(deployment));

  return "http://localhost:3000";
}

function withProtocol(value: string) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function stripTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}
