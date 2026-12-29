"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, Home } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("WebGIS BPS Klaten runtime error:", error);
  }, [error]);

  return (
    <div className="canvas-paper min-h-dvh flex items-center justify-center px-4 pt-24 pb-16">
      <div className="max-w-md w-full bg-white/95 rounded-2xl border border-rose-200 shadow-sm p-8 text-center space-y-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/logo-bps.webp"
          alt="Logo Resmi BPS"
          width={56}
          height={45}
          className="h-11 w-auto object-contain mx-auto"
        />
        <div className="space-y-1.5">
          <p className="font-tech text-xs font-bold text-rose-600">
            TERJADI KENDALA TAMPILAN
          </p>
          <h1 className="font-display text-2xl font-extrabold text-[#081421]">
            Gagal Memuat Halaman
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Mohon maaf, terjadi kesalahan saat memproses tampilan. Anda dapat
            mencoba memuat ulang komponen ini tanpa kehilangan data.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="clip-chamfer-btn inline-flex items-center gap-2 px-5 py-2.5 bg-[#005BAA] hover:bg-[#0F3D6E] text-white font-tech text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="size-3.5" />
            Muat Ulang
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-tech text-xs font-bold transition-colors"
          >
            <Home className="size-3.5" />
            Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
