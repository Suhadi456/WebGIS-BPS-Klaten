import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";

export const ADMIN_SESSION_COOKIE = "bps_klaten_session";
export const DEMO_ADMIN_COOKIE = "bps_klaten_demo_admin";

const SESSION_DURATION = "7d";

export function normalizeDatabaseUrl(raw?: string): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return "";
  if (
    trimmed.includes("ep-xxxx") ||
    trimmed.includes("neondb_owner:password@") ||
    trimmed.includes("your-database-url")
  ) {
    return "";
  }
  if (
    !trimmed.startsWith("postgres://") &&
    !trimmed.startsWith("postgresql://")
  ) {
    return "";
  }
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname) return "";
    return trimmed;
  } catch {
    return "";
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(normalizeDatabaseUrl(process.env.DATABASE_URL));
}

function getRawAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim() ?? "";
  if (
    !secret ||
    secret.length < 16 ||
    secret.includes("ganti-dengan-string-acak")
  ) {
    return "";
  }
  return secret;
}

export function isAuthSecretConfigured(): boolean {
  return Boolean(getRawAuthSecret());
}

export function getMissingNeonAuthEnv(): string[] {
  const missing: string[] = [];
  if (!isAuthSecretConfigured()) missing.push("AUTH_SECRET");
  return missing;
}

function getSecretKeyBytes(): Uint8Array {
  const secret = getRawAuthSecret();
  if (!secret) {
    throw new Error(
      "AUTH_SECRET belum diatur (minimal 16 karakter acak) di environment server."
    );
  }
  return new TextEncoder().encode(secret);
}

export async function createAdminSessionToken(email: string): Promise<string> {
  const key = getSecretKeyBytes();
  return new SignJWT({ email, role: "admin_ipds" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(SESSION_DURATION)
    .sign(key);
}

export async function verifyAdminSessionToken(
  token: string
): Promise<{ email: string } | null> {
  if (!token || !isAuthSecretConfigured()) return null;
  try {
    const key = getSecretKeyBytes();
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
    });
    if (
      payload.role !== "admin_ipds" ||
      typeof payload.email !== "string" ||
      !payload.email
    ) {
      return null;
    }
    return { email: payload.email };
  } catch {
    return null;
  }
}
