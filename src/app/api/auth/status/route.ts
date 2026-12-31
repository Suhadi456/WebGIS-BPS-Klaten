import { NextResponse } from "next/server";
import { isEnvAdminConfigured, requireAdminSession } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { isAuthSecretConfigured } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const dbReady = isDatabaseConfigured();
  const session = await requireAdminSession();

  if (!dbReady) {
    return NextResponse.json({
      mode: "demo" as const,
      dbReady: false,
      authReady: false,
      authenticated: session.ok,
      email: session.email,
      missingEnv: ["DATABASE_URL"],
    });
  }

  const missingEnv: string[] = [];
  if (!isAuthSecretConfigured()) missingEnv.push("AUTH_SECRET");
  if (!isEnvAdminConfigured()) {
    missingEnv.push("ADMIN_EMAIL / ADMIN_PASSWORD (atau tabel admin_users)");
  }

  return NextResponse.json({
    mode: "neon" as const,
    dbReady: true,
    authReady: isAuthSecretConfigured(),
    authenticated: session.ok,
    email: session.email,
    missingEnv,
  });
}
