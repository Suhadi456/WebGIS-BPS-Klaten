/**
 * Rate limiter ringan berbasis sliding-window in-memory
 * untuk mencegah percobaan brute-force pada endpoint login Admin IPDS.
 */
interface Bucket {
  timestamps: number[];
}

const globalForRateLimit = globalThis as unknown as {
  __BPS_KLATEN_RATE_LIMIT__?: Map<string, Bucket>;
};

function getStore(): Map<string, Bucket> {
  if (!globalForRateLimit.__BPS_KLATEN_RATE_LIMIT__) {
    globalForRateLimit.__BPS_KLATEN_RATE_LIMIT__ = new Map();
  }
  return globalForRateLimit.__BPS_KLATEN_RATE_LIMIT__;
}

export function checkRateLimit(
  key: string,
  maxAttempts = 20,
  windowMs = 5 * 60 * 1000
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const store = getStore();
  const now = Date.now();
  const cutoff = now - windowMs;

  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= maxAttempts) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    store.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);

  if (store.size > 2000) {
    for (const [k, b] of store.entries()) {
      if (b.timestamps.every((ts) => ts <= cutoff)) {
        store.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}
