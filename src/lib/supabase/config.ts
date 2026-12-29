export function normalizeSupabaseUrl(raw: string | undefined): string | null {
  const cleaned = raw?.trim();
  if (!cleaned) return null;
  // Automatically strip accidental /rest/v1 suffix if pasted from Supabase Data API panel
  return cleaned.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
}

export function getSupabaseConfig(): {
  url: string | null;
  anonKey: string | null;
  isConfigured: boolean;
} {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || null;

  const isPlaceholder =
    !url ||
    !anonKey ||
    url.includes("your-project-id") ||
    anonKey.includes("your-supabase-anon-key");

  return {
    url: isPlaceholder ? null : url,
    anonKey: isPlaceholder ? null : anonKey,
    isConfigured: !isPlaceholder,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().isConfigured;
}
