import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { isDatabaseConfigured, normalizeDatabaseUrl } from "@/lib/session";

export { isDatabaseConfigured };

let cachedUrl = "";
let cachedClient: NeonQueryFunction<false, false> | null = null;

/**
 * Mengembalikan klien HTTP serverless Neon PostgreSQL (khusus sisi server).
 */
export function getDb(): NeonQueryFunction<false, false> {
  const url = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!url) {
    throw new Error(
      "DATABASE_URL Neon PostgreSQL belum diatur di environment server (.env.local / Vercel)."
    );
  }
  if (!cachedClient || cachedUrl !== url) {
    cachedUrl = url;
    cachedClient = neon(url);
  }
  return cachedClient;
}
