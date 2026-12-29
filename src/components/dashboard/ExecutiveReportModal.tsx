"use client";

import { Printer, X } from "lucide-react";
import type {
  BpsLiveMeta,
  Indikator,
  PdrbSektorItem,
} from "@/types/database";
import {
  formatAngka,
  formatNilaiDenganSatuan,
  getIndicatorDecimals,
  getIndicatorShortLabel,
  type KlatenKpiSummary,
  type KlatenScorecardItem,
  type RegionComparisonRow,
} from "@/lib/analytics";

interface ExecutiveReportModalProps {
  open: boolean;
  onClose: () => void;
  activeIndikator: Indikator;
  activeTahun: number;
  kpi: KlatenKpiSummary;
  comparisonRows: RegionComparisonRow[];
  scorecard: KlatenScorecardItem[];
  pdrbSektor: PdrbSektorItem[];
  lokasiSummary: { pariwisata: number; pasar: number; umkm: number; total: number };
  bpsLiveMeta?: BpsLiveMeta;
}

export default function ExecutiveReportModal({
  open,
  onClose,
  activeIndikator,
  activeTahun,
  kpi,
  comparisonRows,
  scorecard,
  pdrbSektor,
  lokasiSummary,
  bpsLiveMeta,
}: ExecutiveReportModalProps) {
  if (!open) return null;

  const dec = getIndicatorDecimals(activeIndikator.kode_indikator);
  const printDate = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div
      className="fixed inset-0 z-[110] bg-[#071320]/75 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Ringkasan Eksekutif BPS Kabupaten Klaten"
    >
      <div
        className="mx-auto max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:rounded-none print:max-w-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (Hidden When Printing) */}
        <div className="no-print sticky top-0 z-10 bg-[#071320] text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-tech text-xs font-bold text-sky-300">
              PRATINJAU CETAK A4 · RINGKASAN EKSEKUTIF
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#68B92E] hover:bg-emerald-600 text-white text-xs font-tech font-bold transition-colors cursor-pointer"
            >
              <Printer className="size-3.5" />
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau cetak"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet Content */}
        <div
          id="executive-report-sheet"
          className="p-6 sm:p-8 space-y-6 text-[#081421]"
        >
          {/* Official BPS Letterhead */}
          <div className="flex items-center justify-between gap-4 border-b-2 border-[#005BAA] pb-4">
            <div className="flex items-center gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-bps.png"
                alt="Logo Resmi BPS"
                width={56}
                height={45}
                className="h-11 w-auto object-contain shrink-0"
              />
              <div>
                <p className="font-display text-lg font-extrabold text-[#0F3D6E] leading-tight">
                  BADAN PUSAT STATISTIK KABUPATEN KLATEN
                </p>
                <p className="text-xs font-semibold text-slate-600">
                  Ringkasan Eksekutif Indikator Strategis Solo Raya &amp; WebGIS Ekonomi Klaten
                </p>
              </div>
            </div>
            <div className="text-right font-tech text-[11px] text-slate-500 shrink-0">
              <p className="font-bold text-[#005BAA]">Tahun Data: {activeTahun}</p>
              <p>Dicetak: {printDate}</p>
              <p>Kode Wilayah: 3310 (Kab. Klaten)</p>
            </div>
          </div>

          {/* Smart Insight Box */}
          <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 space-y-1.5">
            <p className="font-tech text-[11px] font-bold uppercase tracking-wider text-[#005BAA]">
              Sorotan Utama · {activeIndikator.nama_indikator} ({activeTahun})
            </p>
            <p className="text-sm font-semibold text-[#081421] leading-relaxed">
              {kpi.smartInsight}
            </p>
            {bpsLiveMeta?.klatenDemografi && (
              <p className="text-xs text-slate-600 pt-1">
                Makro Kependudukan Klaten ({bpsLiveMeta.klatenDemografi.tahun}):{" "}
                <strong>
                  {formatAngka(bpsLiveMeta.klatenDemografi.pendudukRibu, 2)} ribu jiwa
                </strong>
                {bpsLiveMeta.klatenDemografi.lajuPertumbuhanPct !== null
                  ? ` · Pertumbuhan ${formatAngka(bpsLiveMeta.klatenDemografi.lajuPertumbuhanPct, 2)}%/th`
                  : ""}
                {bpsLiveMeta.klatenDemografi.kepadatanPerKm2 !== null
                  ? ` · Kepadatan ${bpsLiveMeta.klatenDemografi.kepadatanPerKm2.toLocaleString("id-ID")} jiwa/km²`
                  : ""}
                .
              </p>
            )}
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="font-tech text-[11px] text-slate-500">Kab. Klaten</p>
              <p className="font-display text-xl font-extrabold text-[#005BAA] mt-0.5 tabular-nums">
                {formatNilaiDenganSatuan(
                  kpi.nilaiKlaten,
                  activeIndikator.satuan,
                  activeIndikator.kode_indikator
                )}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="font-tech text-[11px] text-slate-500">
                YoY {activeTahun - 1}–{activeTahun}
              </p>
              <p
                className={`font-display text-xl font-extrabold mt-0.5 tabular-nums ${
                  kpi.yoyMembaik ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {kpi.selisihYoY !== null
                  ? `${kpi.selisihYoY > 0 ? "+" : ""}${formatAngka(kpi.selisihYoY, dec)}`
                  : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="font-tech text-[11px] text-slate-500">Peringkat Solo Raya</p>
              <p className="font-display text-xl font-extrabold text-[#081421] mt-0.5 tabular-nums">
                #{kpi.peringkatKlaten ?? "—"} / 7
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="font-tech text-[11px] text-slate-500">Rerata Solo Raya</p>
              <p className="font-display text-xl font-extrabold text-slate-700 mt-0.5 tabular-nums">
                {formatNilaiDenganSatuan(
                  kpi.rataRataSoloRaya,
                  activeIndikator.satuan,
                  activeIndikator.kode_indikator
                )}
              </p>
            </div>
          </div>

          {/* 7-Region Solo Raya Table */}
          <div className="space-y-2">
            <h4 className="font-display text-sm font-extrabold text-[#0F3D6E] uppercase tracking-wide">
              1. Perbandingan 7 Kab/Kota Solo Raya — {activeIndikator.nama_indikator} ({activeTahun})
            </h4>
            <table className="w-full text-left border-collapse text-xs border border-slate-200">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-tech">
                  <th className="py-2 px-3 border-b border-slate-200">Peringkat</th>
                  <th className="py-2 px-3 border-b border-slate-200">Kode</th>
                  <th className="py-2 px-3 border-b border-slate-200">Wilayah</th>
                  <th className="py-2 px-3 border-b border-slate-200 text-right">
                    Nilai {activeTahun}
                  </th>
                  <th className="py-2 px-3 border-b border-slate-200 text-right">
                    YoY
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparisonRows.map((row) => (
                  <tr
                    key={row.kode_bps}
                    className={row.isKlaten ? "bg-sky-50 font-bold" : ""}
                  >
                    <td className="py-1.5 px-3 font-tech">#{row.peringkat ?? "—"}</td>
                    <td className="py-1.5 px-3 font-mono text-slate-500">{row.kode_bps}</td>
                    <td className="py-1.5 px-3">{row.nama_wilayah}</td>
                    <td className="py-1.5 px-3 text-right font-tech tabular-nums">
                      {formatNilaiDenganSatuan(
                        row.nilai,
                        activeIndikator.satuan,
                        activeIndikator.kode_indikator
                      )}
                    </td>
                    <td className="py-1.5 px-3 text-right font-tech tabular-nums">
                      {row.selisihYoY !== null
                        ? `${row.selisihYoY > 0 ? "+" : ""}${formatAngka(row.selisihYoY, dec)}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bottom 2-Column Summary: 6 Key Indicators + PDRB & WebGIS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <h4 className="font-display text-sm font-extrabold text-[#0F3D6E] uppercase tracking-wide">
                2. Scorecard 6 Indikator Utama Klaten ({activeTahun})
              </h4>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
                {scorecard.map((item) => (
                  <div
                    key={item.indikator.id}
                    className="px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-slate-700">
                      {getIndicatorShortLabel(item.indikator)}
                    </span>
                    <span className="font-tech font-bold tabular-nums">
                      {formatNilaiDenganSatuan(
                        item.nilaiKlaten,
                        item.indikator.satuan,
                        item.indikator.kode_indikator
                      )}{" "}
                      <span className="text-slate-500 font-normal">
                        (#{item.peringkat ?? "—"}/7)
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-display text-sm font-extrabold text-[#0F3D6E] uppercase tracking-wide">
                3. Top Sektor PDRB &amp; Cakupan WebGIS
              </h4>
              <div className="border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs">
                {pdrbSektor.slice(0, 5).map((s) => (
                  <div key={s.kode} className="flex items-center justify-between gap-2">
                    <span className="text-slate-700 truncate">{s.sektor}</span>
                    <span className="font-tech font-bold tabular-nums shrink-0">
                      {formatAngka(s.persen, 2)}%
                    </span>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs flex items-center justify-between">
                <span className="font-semibold text-slate-700">
                  WebGIS 26 Kecamatan Klaten
                </span>
                <span className="font-tech font-bold text-[#005BAA] tabular-nums">
                  {lokasiSummary.total} Titik (PW {lokasiSummary.pariwisata} · PS{" "}
                  {lokasiSummary.pasar} · UM {lokasiSummary.umkm})
                </span>
              </div>
            </div>
          </div>

          {/* Official Footer */}
          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-tech">
            <span>
              Sumber: Web API BPS RI (Domain 3300 &amp; 3310) · Geoportal &amp; Satu Data Kab. Klaten
            </span>
            <span>
              Diseminasi Statistik Publik (Non-Confidential) — Bagian IPDS BPS Kabupaten Klaten
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
