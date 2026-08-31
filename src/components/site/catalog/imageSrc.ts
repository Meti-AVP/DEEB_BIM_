/** next/image can optimize local paths and Vercel Blob URLs (see next.config remotePatterns); anything else is passed through unoptimized. */
export function isOptimizableImage(url: string): boolean {
  if (url.startsWith("/")) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}
