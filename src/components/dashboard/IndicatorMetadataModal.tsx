"use client";

import { BookOpen, Calendar, Database, Info, X } from "lucide-react";
import type { Indikator } from "@/types/database";
import { getBpsMetadata } from "@/lib/bps-metadata";

interface IndicatorMetadataModalProps {
  open: boolean;
  indikator: Indikator;
  onClose: () => void;
}

export default function IndicatorMetadataModal({
  open,
  indikator,
  onClose,
}: IndicatorMetadataModalProps) {
  if (!open) return null;
  const meta = getBpsMetadata(indikator.kode_indikator);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071320]/70 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Metadata BPS ${indikator.nama_indikator}`}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#071320] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-bps.webp"
              alt="Logo BPS"
              width={36}
              height={29}
              className="h-7 w-auto object-contain mt-0.5 shrink-0"
            />
            <div>
              <p className="font-tech text-[11px] font-bold text-sky-300 uppercase tracking-wider">
                Metadata Variabel Statistik Resmi BPS
              </p>
              <h3 className="font-display text-lg font-extrabold leading-snug mt-0.5">
                {indikator.nama_indikator}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup metadata"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-sm text-slate-700 max-h-[75dvh] overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2 font-tech text-xs">
            <span className="px-2.5 py-1 rounded-md bg-sky-50 border border-sky-200 text-[#005BAA] font-bold">
              Kode: {indikator.kode_indikator}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-bold">
              Satuan: {indikator.satuan}
            </span>
            <span
              className={`px-2.5 py-1 rounded-md font-bold border ${
                indikator.arah_ideal === "naik"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
            >
              Arah Ideal:{" "}
              {indikator.arah_ideal === "naik"
                ? "Semakin Tinggi Semakin Baik ↑"
                : "Semakin Rendah Semakin Baik ↓"}
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
            <p className="font-tech text-xs font-bold text-[#0F3D6E] flex items-center gap-1.5">
              <Info className="size-3.5 text-[#005BAA]" />
              Definisi Operasional
            </p>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
              {meta.definisi}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
            <p className="font-tech text-xs font-bold text-[#0F3D6E] flex items-center gap-1.5">
              <BookOpen className="size-3.5 text-[#16A34A]" />
              Metodologi &amp; Penghitungan
            </p>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
              {meta.metodologi}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-3 space-y-1">
              <p className="font-tech font-bold text-slate-500 flex items-center gap-1.5">
                <Database className="size-3.5 text-[#005BAA]" />
                Sumber Survei
              </p>
              <p className="font-semibold text-slate-800">{meta.sumberSurvei}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 space-y-1">
              <p className="font-tech font-bold text-slate-500 flex items-center gap-1.5">
                <Calendar className="size-3.5 text-[#F7941D]" />
                Jadwal Rilis
              </p>
              <p className="font-semibold text-slate-800">{meta.jadwalRilis}</p>
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900 font-tech flex items-center justify-between gap-2">
            <span className="font-bold">Endpoint Auto-Sync Resmi:</span>
            <code className="font-mono text-[11px] font-bold">
              {meta.apiMapping}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}
