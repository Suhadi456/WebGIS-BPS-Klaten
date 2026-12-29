"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import Papa from "papaparse";
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import type { Indikator, NilaiIndikator, Wilayah } from "@/types/database";
import {
  bulkUpsertNilaiIndikator,
  deleteNilaiIndikator,
  upsertNilaiIndikator,
  type NilaiUpsertPayload,
} from "@/lib/data-service";
import { downloadCsvFile, formatAngka, getIndicatorDecimals } from "@/lib/analytics";

interface IndikatorAdminTabProps {
  wilayah: Wilayah[];
  indikator: Indikator[];
  nilaiIndikator: NilaiIndikator[];
  onRefresh: () => Promise<void>;
}

interface CsvRow {
  kode_bps?: string;
  kode_indikator?: string;
  tahun?: string;
  nilai?: string;
  sumber?: string;
}

export default function IndikatorAdminTab({
  wilayah,
  indikator,
  nilaiIndikator,
  onRefresh,
}: IndikatorAdminTabProps) {
  const [filterIndikator, setFilterIndikator] = useState<string>("ALL");
  const [filterTahun, setFilterTahun] = useState<string>("ALL");
  const [visibleRows, setVisibleRows] = useState<number>(60);

  // Form state
  const [editingId, setEditingId] = useState<number | undefined>(undefined);
  const [kodeBps, setKodeBps] = useState<string>(wilayah[1]?.kode_bps ?? "3310");
  const [idIndikator, setIdIndikator] = useState<number>(indikator[0]?.id ?? 1);
  const [tahun, setTahun] = useState<number>(2025);
  const [nilai, setNilai] = useState<string>("");
  const [sumber, setSumber] = useState<string>(
    "Publikasi Resmi BPS Kabupaten Klaten"
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const wilayahMap = useMemo(() => {
    const m = new Map<string, Wilayah>();
    wilayah.forEach((w) => m.set(w.kode_bps, w));
    return m;
  }, [wilayah]);

  const indikatorMap = useMemo(() => {
    const m = new Map<number, Indikator>();
    indikator.forEach((i) => m.set(i.id, i));
    return m;
  }, [indikator]);

  const indikatorByCode = useMemo(() => {
    const m = new Map<string, Indikator>();
    indikator.forEach((i) => m.set(i.kode_indikator.toUpperCase(), i));
    return m;
  }, [indikator]);

  const years = useMemo(() => {
    return Array.from(new Set(nilaiIndikator.map((n) => n.tahun))).sort(
      (a, b) => b - a
    );
  }, [nilaiIndikator]);

  const filteredRows = useMemo(() => {
    return nilaiIndikator
      .filter((row) => {
        if (
          filterIndikator !== "ALL" &&
          row.id_indikator !== Number(filterIndikator)
        ) {
          return false;
        }
        if (filterTahun !== "ALL" && row.tahun !== Number(filterTahun)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.tahun !== a.tahun) return b.tahun - a.tahun;
        if (a.id_indikator !== b.id_indikator)
          return a.id_indikator - b.id_indikator;
        return a.kode_bps.localeCompare(b.kode_bps);
      });
  }, [nilaiIndikator, filterIndikator, filterTahun]);

  const resetForm = () => {
    setEditingId(undefined);
    setKodeBps("3310");
    setIdIndikator(indikator[0]?.id ?? 1);
    setTahun(2025);
    setNilai("");
    setSumber("Publikasi Resmi BPS Kabupaten Klaten");
  };

  const handleEdit = (row: NilaiIndikator) => {
    setEditingId(row.id);
    setKodeBps(row.kode_bps);
    setIdIndikator(row.id_indikator);
    setTahun(row.tahun);
    setNilai(String(row.nilai));
    setSumber(row.sumber);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);

    const parsedNilai = Number(nilai.replace(",", "."));
    if (Number.isNaN(parsedNilai)) {
      setFeedback({ type: "error", text: "Nilai indikator harus berupa angka." });
      return;
    }

    setSaving(true);
    const res = await upsertNilaiIndikator({
      id: editingId,
      kode_bps: kodeBps,
      id_indikator: idIndikator,
      tahun,
      nilai: parsedNilai,
      sumber: sumber.trim() || "Publikasi Resmi BPS",
    });
    setSaving(false);

    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error ?? "Gagal menyimpan nilai indikator.",
      });
      return;
    }

    await onRefresh();
    setFeedback({
      type: "success",
      text: editingId
        ? "Data nilai indikator berhasil diperbarui."
        : "Data nilai indikator berhasil ditambahkan.",
    });
    resetForm();
  };

  const handleDelete = async (id: number) => {
    const confirmed = window.confirm(
      "Hapus data nilai indikator ini? Tindakan tidak dapat dibatalkan."
    );
    if (!confirmed) return;

    const res = await deleteNilaiIndikator(id);
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error ?? "Gagal menghapus data.",
      });
      return;
    }
    await onRefresh();
    setFeedback({ type: "success", text: "Data nilai indikator telah dihapus." });
  };

  const handleDownloadTemplate = () => {
    const templateRows = [
      "kode_bps,kode_indikator,tahun,nilai,sumber",
      "3310,KEMISKINAN,2025,11.00,BPS Prov. Jawa Tengah - Susenas 2025",
      "3310,IPM,2025,78.68,BPS Prov. Jawa Tengah - IPM Metode Baru 2025",
      "3310,UHH,2025,77.69,BPS Prov. Jawa Tengah - UHH LF SP2020 2025",
      "3310,PDRB,2025,4.62,BPS Prov. Jawa Tengah - PDRB ADHK 2025",
      "3310,TPT,2025,3.88,BPS Prov. Jawa Tengah - Sakernas 2025",
      "3310,PDRB_KAPITA,2025,44.92,BPS Prov. Jawa Tengah - PDRB per Kapita 2025",
      "3310,GINI,2025,0.368,BPS Prov. Jawa Tengah - Rasio Gini 2025",
    ];
    downloadCsvFile("template-impor-indikator-bps.csv", templateRows.join("\n"));
  };

  const handleCsvUpload = (file: File) => {
    setFeedback(null);
    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const validPayloads: NilaiUpsertPayload[] = [];
        const errors: string[] = [];

        results.data.forEach((raw, idx) => {
          const lineNo = idx + 2;
          const kb = raw.kode_bps?.trim() ?? "";
          const ki = raw.kode_indikator?.trim().toUpperCase() ?? "";
          const yr = Number(raw.tahun?.trim());
          const val = Number((raw.nilai?.trim() ?? "").replace(",", "."));
          const src =
            raw.sumber?.trim() || "Impor CSV Data Resmi BPS Kabupaten Klaten";

          const indObj = indikatorByCode.get(ki);
          if (!wilayahMap.has(kb)) {
            errors.push(`Baris ${lineNo}: kode_bps '${kb}' tidak dikenali.`);
            return;
          }
          if (!indObj) {
            errors.push(
              `Baris ${lineNo}: kode_indikator '${ki}' tidak dikenali (gunakan: KEMISKINAN, IPM, UHH, PDRB, TPT).`
            );
            return;
          }
          if (!Number.isInteger(yr) || yr < 2000 || yr > 2100) {
            errors.push(`Baris ${lineNo}: tahun '${raw.tahun}' tidak valid.`);
            return;
          }
          if (Number.isNaN(val)) {
            errors.push(`Baris ${lineNo}: nilai '${raw.nilai}' bukan angka.`);
            return;
          }

          validPayloads.push({
            kode_bps: kb,
            id_indikator: indObj.id,
            tahun: yr,
            nilai: val,
            sumber: src,
          });
        });

        if (validPayloads.length === 0) {
          setFeedback({
            type: "error",
            text:
              errors[0] ??
              "File CSV tidak memiliki baris valid. Pastikan menggunakan format Template CSV.",
          });
          return;
        }

        const res = await bulkUpsertNilaiIndikator(validPayloads);
        if (!res.ok) {
          setFeedback({
            type: "error",
            text: res.error ?? "Gagal mengimpor CSV ke database.",
          });
          return;
        }

        await onRefresh();
        const extraNote =
          errors.length > 0
            ? ` (${errors.length} baris dilewati karena format tidak valid.)`
            : "";
        setFeedback({
          type: "success",
          text: `Berhasil mengimpor ${res.count} baris nilai indikator dari CSV.${extraNote}`,
        });
      },
      error: () => {
        setFeedback({
          type: "error",
          text: "Gagal membaca file CSV. Pastikan file berformat UTF-8.",
        });
      },
    });
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-start justify-between gap-3 ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current/70 hover:text-current cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Grid: Manual Form + CSV Bulk Import */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Tambah / Edit */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0F3D6E]">
              {editingId
                ? "Edit Nilai Indikator"
                : "Tambah / Perbarui Nilai Indikator"}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Wilayah (Solo Raya)
              </label>
              <select
                value={kodeBps}
                onChange={(e) => setKodeBps(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              >
                {wilayah.map((w) => (
                  <option key={w.kode_bps} value={w.kode_bps}>
                    {w.kode_bps} — {w.nama_wilayah}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Indikator Strategis
              </label>
              <select
                value={idIndikator}
                onChange={(e) => setIdIndikator(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              >
                {indikator.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    {ind.nama_indikator} ({ind.satuan})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tahun
              </label>
              <input
                type="number"
                min={2000}
                max={2100}
                required
                value={tahun}
                onChange={(e) => setTahun(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nilai Indikator
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder="Contoh: 78.64"
                value={nilai}
                onChange={(e) => setNilai(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sumber Publikasi
              </label>
              <input
                type="text"
                required
                value={sumber}
                onChange={(e) => setSumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0A2A4D] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {saving
                ? "Menyimpan..."
                : editingId
                ? "Simpan Perubahan"
                : "Simpan Data Indikator"}
            </button>
          </div>
        </form>

        {/* Impor Massal CSV */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h3 className="text-base font-bold text-[#0F3D6E]">
              Impor Massal Data BPS (CSV)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Unggah data resmi BPS sekaligus untuk beberapa wilayah &amp; tahun.
              Baris dengan kombinasi <code className="font-mono">kode_bps</code>,{" "}
              <code className="font-mono">kode_indikator</code>, dan{" "}
              <code className="font-mono">tahun</code> yang sama akan otomatis
              diperbarui (<em>upsert</em>).
            </p>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 font-mono">
              Header wajib:
              <br />
              kode_bps,kode_indikator,tahun,nilai,sumber
            </div>
            <p className="text-[11px] text-slate-500">
              Kode indikator valid:{" "}
              <strong className="text-slate-700">
                KEMISKINAN, IPM, UHH, PDRB, TPT, PDRB_KAPITA, GINI, JML_MISKIN,
                GARIS_MISKIN, HLS, RLS, PENGELUARAN, TPAK, UMK
              </strong>
              .
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#0284C7]" />
              Unduh Template CSV
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleCsvUpload(file);
                  e.target.value = "";
                }
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex flex-col items-center justify-center gap-1.5 px-4 py-5 rounded-xl border-2 border-dashed border-teal-300 bg-teal-50/40 hover:bg-teal-50 text-[#0D9488] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Upload className="size-5" />
              <span>Pilih &amp; Unggah File CSV Resmi BPS</span>
              <span className="text-[11px] font-normal text-slate-500">
                Format .csv (UTF-8), otomatis upsert berdasarkan wilayah &amp; tahun
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0F3D6E]">
              Daftar Nilai Indikator ({filteredRows.length} baris)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterIndikator}
              onChange={(e) => {
                setFilterIndikator(e.target.value);
                setVisibleRows(60);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">Semua Indikator</option>
              {indikator.map((ind) => (
                <option key={ind.id} value={ind.id}>
                  {ind.kode_indikator} — {ind.nama_indikator}
                </option>
              ))}
            </select>
            <select
              value={filterTahun}
              onChange={(e) => {
                setFilterTahun(e.target.value);
                setVisibleRows(60);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">Semua Tahun</option>
              {years.map((yr) => (
                <option key={yr} value={yr}>
                  Tahun {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
              <tr className="text-xs uppercase text-slate-600">
                <th className="py-3 px-4 font-semibold">Tahun</th>
                <th className="py-3 px-4 font-semibold">Wilayah</th>
                <th className="py-3 px-4 font-semibold">Indikator</th>
                <th className="py-3 px-4 font-semibold text-right">Nilai</th>
                <th className="py-3 px-4 font-semibold">Sumber</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.slice(0, visibleRows).map((row) => {
                const w = wilayahMap.get(row.kode_bps);
                const ind = indikatorMap.get(row.id_indikator);
                return (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-semibold text-slate-800">
                      {row.tahun}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                      <span className="font-mono text-xs text-slate-400 mr-1.5">
                        {row.kode_bps}
                      </span>
                      {w?.nama_wilayah ?? row.kode_bps}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {ind?.nama_indikator ?? `#${row.id_indikator}`}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-[#0F3D6E] whitespace-nowrap tabular-nums">
                      {formatAngka(
                        row.nilai,
                        getIndicatorDecimals(ind?.kode_indikator ?? "")
                      )}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        {ind?.satuan ?? ""}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 max-w-xs truncate">
                      {row.sumber}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(row)}
                          className="p-1.5 rounded-lg text-[#0284C7] hover:bg-sky-50 transition-colors cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredRows.length > visibleRows && (
          <div className="p-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-center">
            <button
              type="button"
              onClick={() => setVisibleRows((prev) => prev + 80)}
              className="px-4 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-[#0F3D6E] transition-colors cursor-pointer"
            >
              Tampilkan lebih banyak ({visibleRows} / {filteredRows.length} baris)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
