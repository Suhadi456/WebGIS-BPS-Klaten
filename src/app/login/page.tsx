"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
  Database,
  ShieldCheck,
} from "lucide-react";
import SectionKlatenHud from "@/components/SectionKlatenHud";

interface AuthStatusResponse {
  mode: "neon" | "demo";
  dbReady: boolean;
  authReady: boolean;
  authenticated: boolean;
  email: string | null;
  missingEnv: string[];
}

export default function LoginPage() {
  const router = useRouter();

  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/status", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: AuthStatusResponse) => {
        if (!active) return;
        setStatus(data);
        if (data.authenticated) {
          router.replace("/admin");
        }
      })
      .catch(() => {
        if (active) {
          setStatus({
            mode: "demo",
            dbReady: false,
            authReady: false,
            authenticated: false,
            email: null,
            missingEnv: ["DATABASE_URL"],
          });
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  const getRedirectTarget = () => {
    if (typeof window === "undefined") return "/admin";
    const next = new URLSearchParams(window.location.search).get("next");
    if (next && next.startsWith("/admin")) return next;
    return "/admin";
  };

  const handleNeonLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorMsg(
          data.error ?? "Email atau kata sandi Admin IPDS tidak sesuai."
        );
        return;
      }

      router.push(getRedirectTarget());
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan saat menghubungi layanan autentikasi.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoEnter = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorMsg(
          data.error ?? "Mode Demo Lokal tidak tersedia saat Neon aktif."
        );
        return;
      }

      router.push(getRedirectTarget());
      router.refresh();
    } catch {
      setErrorMsg("Gagal mengaktifkan sesi Mode Demo Lokal.");
    } finally {
      setLoading(false);
    }
  };

  const isNeonLive = status?.mode === "neon";

  return (
    <div className="canvas-paper relative min-h-dvh overflow-hidden pt-28 pb-16 px-4">
      <SectionKlatenHud theme="light" />
      <div className="relative z-10 max-w-md mx-auto">
        <div className="bg-white rounded-2xl border border-slate-900/10 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-16 h-14 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center mx-auto shadow-2xs p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-bps.webp"
                alt="Logo Resmi BPS"
                width={48}
                height={38}
                className="h-9 w-auto object-contain"
              />
            </div>
            <h1 className="text-xl font-extrabold text-[#0F3D6E]">
              Login Admin IPDS
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              BPS Kabupaten Klaten · Pengelolaan Indikator Strategis &amp; Titik
              WebGIS
            </p>
          </div>

          {!status ? (
            <div className="py-8 text-center text-xs font-tech text-slate-500">
              Memeriksa status koneksi database &amp; autentikasi...
            </div>
          ) : !isNeonLive ? (
            <div className="space-y-4">
              {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900 space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <Database className="w-4 h-4 text-amber-600 shrink-0" />
                  Mode Demo Lokal Aktif
                </div>
                <p className="leading-relaxed">
                  Koneksi Neon PostgreSQL belum aktif karena variabel{" "}
                  <code className="font-mono text-[11px] bg-amber-100 px-1 py-0.5 rounded">
                    DATABASE_URL
                  </code>{" "}
                  belum diisi di environment server.
                </p>
                <p className="leading-relaxed">
                  Anda tetap dapat mencoba seluruh fitur Panel Admin IPDS (CRUD
                  indikator, impor CSV, sinkronisasi Web API BPS, dan pemilih
                  koordinat peta) secara lokal di browser.
                </p>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleDemoEnter}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0A2A4D] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {loading
                  ? "Membuka Sesi Demo..."
                  : "Masuk Panel Admin (Mode Demo Lokal)"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleNeonLogin} className="space-y-4">
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0" />
                <span>
                  Terhubung ke <strong>Neon Live</strong> · Autentikasi sesi JWT
                  Cookie (HttpOnly) aktif.
                </span>
              </div>

              {status.missingEnv.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  Perhatian: variabel server belum lengkap:{" "}
                  <code className="font-mono font-semibold">
                    {status.missingEnv.join(", ")}
                  </code>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Email Admin IPDS
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ipds@bps3310.go.id"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0A2A4D] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {loading ? "Memverifikasi..." : "Masuk ke Panel Admin"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-slate-100 text-center">
            <Link
              href="/"
              className="text-xs font-medium text-[#0284C7] hover:underline"
            >
              ← Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
