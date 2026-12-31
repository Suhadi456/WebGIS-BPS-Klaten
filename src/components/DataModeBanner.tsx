"use client";

import { useState } from "react";
import { Info, X } from "lucide-react";
import type { DataSourceMode } from "@/types/database";

interface DataModeBannerProps {
  mode: DataSourceMode;
  compact?: boolean;
}

export default function DataModeBanner({
  mode,
  compact = false,
}: DataModeBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (mode === "neon" || dismissed) return null;

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white text-slate-600 ${
        compact ? "px-3.5 py-2 text-xs" : "px-4 py-2.5 text-xs"
      } flex items-center justify-between gap-3 shadow-2xs`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold shrink-0">
          <Info className="size-3.5 text-amber-600" />
          Mode Demo Lokal
        </span>
        <p className="truncate sm:whitespace-normal">
          Menampilkan data lokal bawaan. Isi{" "}
          <code className="font-mono text-[11px] bg-slate-100 px-1 py-0.5 rounded text-slate-700">
            DATABASE_URL
          </code>{" "}
          Neon PostgreSQL di{" "}
          <code className="font-mono text-[11px] bg-slate-100 px-1 py-0.5 rounded text-slate-700">
            .env.local
          </code>{" "}
          untuk penyimpanan permanen.
        </p>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Tutup pemberitahuan"
        className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
