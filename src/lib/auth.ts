import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import {
  ADMIN_SESSION_COOKIE,
  DEMO_ADMIN_COOKIE,
  isAuthSecretConfigured,
  verifyAdminSessionToken,
} from "@/lib/session";

/**
 * Hash password dengan scrypt bawaan Node.js (format: scrypt:<saltHex>:<hashHex>).
 */
export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

/**
 * Verifikasi password secara aman (constant-time) terhadap hash scrypt atau string env.
 */
export function verifyPassword(plain: string, stored: string): boolean {
  if (!plain || !stored) return false;

  if (stored.startsWith("scrypt:")) {
    const parts = stored.split(":");
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    if (!salt || !hashHex) return false;
    try {
      const derived = scryptSync(plain, salt, 64);
      const expected = Buffer.from(hashHex, "hex");
      if (derived.length !== expected.length) return false;
      return timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  const a = createHash("sha256").update(plain).digest();
  const b = createHash("sha256").update(stored).digest();
  return timingSafeEqual(a, b);
}

export function isEnvAdminConfigured(): boolean {
  const email = process.env.ADMIN_EMAIL?.trim() ?? "";
  const password = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (!email || !password) return false;
  if (
    password === "ganti-password-admin-kuat" ||
    password === "ganti-dengan-password-kuat-ipds"
  ) {
    return false;
  }
  return true;
}

/**
 * Verifikasi kredensial email & password Admin IPDS:
 * 1. Cek tabel public.admin_users di Neon (jika tersedia & email terdaftar)
 * 2. Cek environment variable ADMIN_EMAIL & ADMIN_PASSWORD
 */
export async function verifyAdminCredentials(
  rawEmail: string,
  rawPassword: string
): Promise<{ ok: boolean; email?: string; error?: string }> {
  const email = rawEmail.trim().toLowerCase();
  const password = rawPassword;

  if (!email || !password) {
    return { ok: false, error: "Alamat email dan kata sandi wajib diisi." };
  }

  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      error:
        "DATABASE_URL Neon belum diatur. Gunakan Mode Demo Lokal untuk pengujian offline.",
    };
  }

  if (!isAuthSecretConfigured()) {
    return {
      ok: false,
      error:
        "Variabel AUTH_SECRET (minimal 16 karakter acak) belum diisi di Environment Variables.",
    };
  }

  // 1. Cek tabel admin_users di Neon (jika sudah diisi)
  try {
    const sql = getDb();
    const rows = (await sql`
      SELECT email, password_hash
      FROM public.admin_users
      WHERE LOWER(email) = ${email} AND is_active = TRUE
      LIMIT 1
    `) as Array<{ email: string; password_hash: string }>;

    if (rows.length > 0) {
      const user = rows[0];
      if (verifyPassword(password, user.password_hash)) {
        return { ok: true, email: user.email };
      }
      return {
        ok: false,
        error: "Email atau kata sandi Admin IPDS tidak sesuai.",
      };
    }
  } catch {
    // Jika tabel admin_users belum dibuat, tetap lanjut cek env ADMIN_EMAIL / ADMIN_PASSWORD
  }

  // 2. Cek kredensial utama dari Environment Variables
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const envPassword = process.env.ADMIN_PASSWORD?.trim() ?? "";

  if (!envEmail || !envPassword) {
    return {
      ok: false,
      error:
        "Akun admin belum dikonfigurasi. Isi ADMIN_EMAIL dan ADMIN_PASSWORD di Environment Variables.",
    };
  }

  if (email === envEmail && verifyPassword(password, envPassword)) {
    return { ok: true, email: process.env.ADMIN_EMAIL!.trim() };
  }

  return {
    ok: false,
    error: "Email atau kata sandi Admin IPDS tidak sesuai.",
  };
}

/**
 * Guard otorisasi Admin IPDS untuk seluruh endpoint /api/admin/* dan operasi tulis.
 */
export async function requireAdminSession(): Promise<{
  ok: boolean;
  email: string | null;
  mode: "neon" | "demo";
}> {
  const cookieStore = await cookies();

  if (isDatabaseConfigured()) {
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value ?? "";
    const session = await verifyAdminSessionToken(token);
    if (!session) {
      return { ok: false, email: null, mode: "neon" };
    }
    return { ok: true, email: session.email, mode: "neon" };
  }

  // Fallback Mode Demo Lokal hanya aktif bila DATABASE_URL belum dikonfigurasi
  const hasDemo = cookieStore.get(DEMO_ADMIN_COOKIE)?.value === "active";
  if (!hasDemo) {
    return { ok: false, email: null, mode: "demo" };
  }
  return { ok: true, email: "admin.ipds@bpsklaten.demo", mode: "demo" };
}
