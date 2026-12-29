"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CloudDownload,
  KeyRound,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Search,
  Database,
  RefreshCw,
  Clock,
  Sparkles,
} from "lucide-react";
import type { Indikator } from "@/types/database";
import { bulkUpsertNilaiIndikator } from "@/lib/data-service";
import {
  BPS_INDICATOR_MAP,
  type BpsIndicatorSyncStatus,
} from "@/lib/bps-indicator-specs";

const BPS_DOMAINS = [
  { code: "3300", label: "3300 — Provinsi Jawa Tengah (Rekap 35 Kab/Kota)" },
  { code: "3310", label: "3310 — Kabupaten Klaten" },
  { code: "3309", label: "3309 — Kabupaten Boyolali" },
  { code: "3311", label: "3311 — Kabupaten Sukoharjo" },
  { code: "3312", label: "3312 — Kabupaten Wonogiri" },
  { code: "3313", label: "3313 — Kabupaten Karanganyar" },
  { code: "3314", label: "3314 — Kabupaten Sragen" },
  { code: "3372", label: "3372 — Kota Surakarta" },
];

interface ParsedRow {
  kode_bps: string;
  nama_wilayah: string;
  tahun: number;
  nilai: number;
}

interface BpsApiResponse {
  ok: boolean;
  mode?: "list" | "data";
  needsKey?: boolean;
  message?: string;
  error?: string;
  endpointPreview?: string;
  items?: Array<Record<string, unknown>>;
  varLabel?: string;
  varUnit?: string;
  turvarList?: Array<{ val: string | number; label: string }>;
  usedTurvar?: string | number;
  parsedRows?: ParsedRow[];
}

interface AutoSyncResponse {
  ok: boolean;
  syncedAt?: string;
  latestYear?: number | null;
  totalRows?: number;
  indicatorsSynced?: number;
  indicatorsTotal?: number;
  perIndicator?: BpsIndicatorSyncStatus[];
  supabaseStatus?: "synced" | "skipped_no_config" | "error";
  supabaseUpserted?: number;
  supabaseMessage?: string;
  records?: Array<{
    kode_bps: string;
    id_indikator: number;
    tahun: number;
    nilai: number;
    sumber: string;
  }>;
  message?: string;
  error?: string;
}

export default function BpsApiSyncTab({
  indikatorList,
  onRefresh,
}: {
  indikatorList: Indikator[];
  onRefresh: () => Promise<void>;
}) {
  const [hasServerKey, setHasServerKey] = useState<boolean>(false);
  const [apiKey, setApiKey] = useState("");

  // Auto-Sync All 14 Indicators State
  const [autoSyncing, setAutoSyncing] = useState(false);
  const [autoResult, setAutoResult] = useState<AutoSyncResponse | null>(null);

  // Manual Single-Variable Explorer State
  const [domain, setDomain] = useState("3300");
  const [model, setModel] = useState<"var" | "data" | "pressrelease" | "publication">("var");
  const [keyword, setKeyword] = useState("kemiskinan");
  const [varId, setVarId] = useState("34");
  const [turvarId, setTurvarId] = useState<string>("");
  const [targetIndikatorId, setTargetIndikatorId] = useState<number>(
    indikatorList[0]?.id ?? 1
  );

  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [result, setResult] = useState<BpsApiResponse | null>(null);

  useEffect(() => {
    fetch("/api/bps-sync?status=1")
      .then((r) => r.json())
      .then((d) => {
        if (d?.hasServerKey) setHasServerKey(true);
      })
      .catch(() => {});
  }, []);

  const handleAutoSyncAll = async () => {
    setAutoSyncing(true);
    setAutoResult(null);
    try {
      const res = await fetch("/api/cron/bps-auto-sync", {
        method: "POST",
        headers: apiKey.trim() ? { "x-bps-api-key": apiKey.trim() } : {},
      });
      const data = (await res.json()) as AutoSyncResponse;

      // In local fallback mode, also persist pulled records to localStorage so charts/tables reflect them
      if (data.ok && data.records && data.records.length > 0 && data.supabaseStatus !== "synced") {
        await bulkUpsertNilaiIndikator(data.records);
      }
      if (data.ok) {
        await onRefresh();
      }
      setAutoResult(data);
    } catch {
      setAutoResult({
        ok: false,
        error: "Gagal menghubungi endpoint /api/cron/bps-auto-sync.",
      });
    } finally {
      setAutoSyncing(false);
    }
  };

  const runQuery = async (
    overrideModel?: "var" | "data",
    overrideVar?: string,
    overrideTurvar?: string
  ) => {
    const activeModel = overrideModel ?? model;
    const activeVar = overrideVar ?? varId;
    const activeTurvar = overrideTurvar ?? turvarId;

    setLoading(true);
    setResult(null);
    setImportNotice(null);

    try {
      const qs = new URLSearchParams({
        domain,
        model: activeModel,
        ...(activeModel === "data" && activeVar
          ? {
              var: activeVar,
              ...(activeTurvar ? { turvar: activeTurvar } : {}),
            }
          : keyword.trim()
          ? { keyword: keyword.trim() }
          : {}),
      });
      const res = await fetch(`/api/bps-sync?${qs.toString()}`, {
        headers: apiKey.trim() ? { "x-bps-api-key": apiKey.trim() } : {},
      });
      const data = (await res.json()) as BpsApiResponse;
      setResult(data);
    } catch {
      setResult({
        ok: false,
        error: "Gagal menghubungi endpoint /api/bps-sync lokal.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    runQuery();
  };

  const handleImportParsed = async () => {
    if (!result?.parsedRows || result.parsedRows.length === 0) return;
    setImporting(true);
    const res = await bulkUpsertNilaiIndikator(
      result.parsedRows.map((r) => ({
        kode_bps: r.kode_bps,
        id_indikator: targetIndikatorId,
        tahun: r.tahun,
        nilai: r.nilai,
        sumber: `Web API BPS RI (${result.varLabel ?? "Variabel " + varId})`,
      }))
    );
    setImporting(false);
    if (res.ok) {
      await onRefresh();
      setImportNotice(
        `Berhasil menyimpan ${res.count} baris nilai Solo Raya ke dataset aplikasi.`
      );
    } else {
      setImportNotice(res.error ?? "Gagal mengimpor data.");
    }
  };

  return (
    <div className="space-y-6">
      {/* ================================================================= */}
      {/* 1. AUTO-SYNC ALL 14 VERIFIED INDICATORS (1-KLIK + VERCEL CRON)    */}
      {/* ================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#005BAA]/10 text-[#005BAA] font-tech text-[11px] font-bold">
                <Sparkles className="size-3.5" />
                Auto-Sync 14 Indikator Resmi
              </span>
              {hasServerKey ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-tech text-[11px] font-bold">
                  <CheckCircle2 className="size-3.5" />
                  BPS_WEBAPI_KEY Aktif di Server (.env.local)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-tech text-[11px] font-bold">
                  <KeyRound className="size-3.5" />
                  Tempel Key di bawah atau set BPS_WEBAPI_KEY
                </span>
              )}
            </div>
            <h2 className="text-lg font-extrabold text-[#0F3D6E]">
              Sinkronisasi Otomatis Web API BPS RI (Domain 3300)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl">
              Seluruh 14 indikator strategis (Kemiskinan, IPM, UHH, HLS, RLS,
              PDRB, TPT, TPAK, Gini, hingga UMK) sudah terpetakan ke ID variabel
              resmi BPS Jawa Tengah. Dashboard otomatis menyegarkan data setiap
              6 jam, dan terjadwal via Vercel Cron (<code className="font-mono text-[11px]">vercel.json</code>) setiap awal bulan.
            </p>
          </div>

          <button
            type="button"
            disabled={autoSyncing}
            onClick={handleAutoSyncAll}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#005BAA] hover:bg-[#0F3D6E] disabled:opacity-60 text-white text-xs sm:text-sm font-tech font-bold shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw className={`size-4 ${autoSyncing ? "animate-spin" : ""}`} />
            {autoSyncing
              ? "Menarik 14 Indikator dari BPS RI..."
              : "Sinkronkan Semua 14 Indikator Sekarang"}
          </button>
        </div>

        {/* Auto-Sync Feedback Banner & Per-Indicator Live Verification Table */}
        {autoResult && (
          <div className="space-y-4">
            <div
              className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-start gap-2.5 ${
                autoResult.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {autoResult.ok ? (
                <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="size-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <div className="space-y-1">
                <p className="font-bold">
                  {autoResult.message ?? autoResult.error}
                </p>
                {autoResult.ok && (
                  <p className="text-xs opacity-90">
                    Penyimpanan:{" "}
                    {autoResult.supabaseStatus === "synced"
                      ? `Supabase PostgreSQL (${autoResult.supabaseUpserted} baris di-upsert)`
                      : autoResult.supabaseStatus === "error"
                      ? `Cache Server & Lokal (Supabase error: ${autoResult.supabaseMessage})`
                      : "Cache Server & Penyimpanan Lokal Aktif"}
                    {autoResult.syncedAt &&
                      ` · Diperbarui ${new Date(autoResult.syncedAt).toLocaleString("id-ID")}`}
                  </p>
                )}
              </div>
            </div>

            {autoResult.perIndicator && autoResult.perIndicator.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-tech">
                    <tr>
                      <th className="py-2.5 px-3">Indikator</th>
                      <th className="py-2.5 px-3">Var ID BPS</th>
                      <th className="py-2.5 px-3 text-right">Baris Solo Raya</th>
                      <th className="py-2.5 px-3 text-right">Tahun Terbaru</th>
                      <th className="py-2.5 px-3 text-right">Nilai Klaten</th>
                      <th className="py-2.5 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {autoResult.perIndicator.map((item) => (
                      <tr key={item.kode_indikator} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-bold text-[#081421]">
                          {item.kode_indikator}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-600">
                          var={item.varId}
                          {item.turvarId !== 0 ? ` · tv=${item.turvarId}` : ""}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-700">
                          {item.rowCount}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#005BAA]">
                          {item.latestYear ?? "—"}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-extrabold text-[#081421]">
                          {item.klatenLatest !== null ? item.klatenLatest : "—"}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {item.ok ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                              Sukses
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                              {item.error ?? "Gagal"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Compact Mapping & Cron Schedule Summary */}
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-[#005BAA] shrink-0" />
            <span>
              <strong>Jadwal Otomatis:</strong> Cache live server 6 jam +
              Vercel Cron <code className="font-mono text-[11px]">0 2 1 * *</code>{" "}
              (<code className="font-mono text-[11px]">/api/cron/bps-auto-sync</code>)
              untuk {BPS_INDICATOR_MAP.length} variabel resmi BPS.
            </span>
          </div>
          <a
            href="https://webapi.bps.go.id/developer/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-[#005BAA] hover:underline shrink-0"
          >
            Portal Developer BPS
            <ExternalLink className="size-3" />
          </a>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 2. MANUAL CATALOG & SINGLE-VARIABLE EXPLORER (DOMAIN 3300-3372)   */}
      {/* ================================================================= */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4"
      >
        <div>
          <h3 className="text-base font-bold text-[#0F3D6E] flex items-center gap-2">
            <CloudDownload className="size-4 text-[#0284C7]" />
            Eksplorasi Manual Katalog &amp; Variabel BPS RI
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Gunakan form ini untuk menelusuri variabel tambahan, Berita Resmi
            Statistik (BRS), atau publikasi terbaru BPS secara manual.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Override API Key (Opsional)
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                hasServerKey
                  ? "Sudah aktif dari .env.local"
                  : "Tempel BPS Web API Key..."
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono focus:border-[#0284C7] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Domain Wilayah BPS
            </label>
            <select
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
            >
              {BPS_DOMAINS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Model Endpoint
            </label>
            <select
              value={model}
              onChange={(e) =>
                setModel(
                  e.target.value as "var" | "data" | "pressrelease" | "publication"
                )
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value="var">Katalog Variabel (model=var)</option>
              <option value="data">Tarik Data Angka Solo Raya (model=data)</option>
              <option value="pressrelease">Berita Resmi Statistik (BRS)</option>
              <option value="publication">Publikasi Daerah</option>
            </select>
          </div>

          {model === "data" ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ID Variabel BPS (var)
              </label>
              <input
                type="text"
                value={varId}
                onChange={(e) => setVarId(e.target.value)}
                placeholder="mis. 34, 2034, 64, 708"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono focus:border-[#0284C7] focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kata Kunci Pencarian
              </label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="kemiskinan, ipm, pdrb, tpt..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0284C7] focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-500 font-semibold">Pintasan Var:</span>
            {[
              ["Kemiskinan", "34", "55"],
              ["IPM", "2034", "0"],
              ["TPT", "64", "0"],
              ["PDRB %", "1743", "0"],
              ["UMK", "708", "0"],
            ].map(([lbl, vid, tv]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => {
                  setDomain("3300");
                  setModel("data");
                  setVarId(vid);
                  setTurvarId(tv);
                  runQuery("data", vid, tv);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-700 hover:text-[#005BAA] font-tech font-bold transition-colors cursor-pointer"
              >
                {lbl} (#{vid})
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F3D6E] hover:bg-[#0284C7] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Search className="size-3.5" />
            {loading ? "Menghubungi BPS..." : "Jalankan Kueri API"}
          </button>
        </div>
      </form>

      {/* Manual Explorer Results */}
      {result && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              result.ok
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}
          >
            {result.ok ? (
              <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <AlertCircle className="size-4 shrink-0 mt-0.5 text-amber-600" />
            )}
            <span>{result.message ?? result.error}</span>
          </div>

          {/* Sub-variable (turvar) selector when a BPS variable has multiple columns like var=34 */}
          {result.mode === "data" &&
            result.turvarList &&
            result.turvarList.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="font-bold text-slate-700">
                  Pilih Sub-Variabel (turvar):
                </span>
                {result.turvarList.map((tv) => (
                  <button
                    key={String(tv.val)}
                    type="button"
                    onClick={() => {
                      const valStr = String(tv.val);
                      setTurvarId(valStr);
                      runQuery("data", varId, valStr);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-tech font-bold cursor-pointer ${
                      String(result.usedTurvar) === String(tv.val)
                        ? "bg-[#005BAA] text-white"
                        : "bg-white border border-slate-300 text-slate-700 hover:bg-sky-50"
                    }`}
                  >
                    {tv.label} ({tv.val})
                  </button>
                ))}
              </div>
            )}

          {/* Parsed Solo Raya Data Table + Import Button */}
          {result.mode === "data" &&
            result.parsedRows &&
            result.parsedRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-sky-50/70 border border-sky-200 rounded-xl p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#0F3D6E]">
                      Simpan ke Indikator:
                    </span>
                    <select
                      value={targetIndikatorId}
                      onChange={(e) => setTargetIndikatorId(Number(e.target.value))}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800"
                    >
                      {indikatorList.map((ind) => (
                        <option key={ind.id} value={ind.id}>
                          {ind.nama_indikator} ({ind.satuan})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={importing}
                    onClick={handleImportParsed}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    <Database className="size-3.5" />
                    {importing
                      ? "Menyimpan..."
                      : `Impor ${result.parsedRows.length} Baris ke Database`}
                  </button>
                </div>

                {importNotice && (
                  <p className="text-xs font-semibold text-emerald-700">
                    {importNotice}
                  </p>
                )}

                <div className="overflow-x-auto max-h-72 rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-tech">
                      <tr>
                        <th className="py-2 px-3">Kode BPS</th>
                        <th className="py-2 px-3">Wilayah</th>
                        <th className="py-2 px-3 text-right">Tahun</th>
                        <th className="py-2 px-3 text-right">Nilai</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {result.parsedRows.map((row) => (
                        <tr key={`${row.kode_bps}_${row.tahun}`}>
                          <td className="py-2 px-3 font-mono text-slate-500">
                            {row.kode_bps}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-800">
                            {row.nama_wilayah}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">
                            {row.tahun}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-[#005BAA]">
                            {row.nilai}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          {/* Catalog Items List (var / pressrelease / publication) */}
          {result.mode === "list" && result.items && result.items.length > 0 && (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto rounded-xl border border-slate-200">
              {result.items.map((item, idx) => {
                const vid = item.var_id ? String(item.var_id) : null;
                const title = String(item.title ?? item.judul ?? "Tanpa judul");
                const sub = String(
                  item.sub_name ?? item.rl_date ?? item.unit ?? ""
                );
                return (
                  <div
                    key={vid ?? idx}
                    className="p-3 flex items-center justify-between gap-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800">
                        {vid ? `[var=${vid}] ` : ""}
                        {title}
                      </p>
                      {sub && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>
                      )}
                    </div>
                    {vid && (
                      <button
                        type="button"
                        onClick={() => {
                          setModel("data");
                          setVarId(vid);
                          setTurvarId("");
                          runQuery("data", vid, "");
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#005BAA] hover:bg-[#0F3D6E] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        Tarik Data →
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
