export function siteOrigin(fallback?: string): string | undefined {
  for (const candidate of [process.env.NEXT_PUBLIC_SITE_URL, fallback]) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
    } catch {
      continue;
    }
  }

  return undefined;
}
