"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState, type FormEvent } from "react";
import Papa from "papaparse";
import {
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  MapPin,
  Search,
  Upload,
  Download,
} from "lucide-react";
import type { KategoriLokasi, LokasiPotensi } from "@/types/database";
import {
  KATEGORI_LOKASI_LIST,
  KECAMATAN_KLATEN,
  KLATEN_CENTER,
} from "@/lib/mock-data";
import { CATEGORY_STYLES } from "@/lib/category-styles";
import {
  bulkUpsertLokasiPotensi,
  deleteLokasiPotensi,
  saveLokasiPotensi,
  type LokasiUpsertPayload,
} from "@/lib/data-service";
import { downloadCsvFile } from "@/lib/analytics";

const CoordinatePickerMap = dynamic(() => import("./CoordinatePickerMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[260px] rounded-xl border border-slate-200 bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-500">
      Memuat Peta Pemilih Koordinat Klaten...
    </div>
  ),
});

interface LokasiAdminTabProps {
  locations: LokasiPotensi[];
  onRefresh: () => Promise<void>;
}

export default function LokasiAdminTab({
  locations,
  onRefresh,
}: LokasiAdminTabProps) {
  const [editingId, setEditingId] = useState<number | undefined>(undefined);
  const [namaLokasi, setNamaLokasi] = useState("");
  const [kategori, setKategori] = useState<KategoriLokasi>("Pariwisata");
  const [kecamatan, setKecamatan] = useState("Klaten Tengah");
  const [alamat, setAlamat] = useState("");
  const [latitude, setLatitude] = useState<number>(KLATEN_CENTER[0]);
  const [longitude, setLongitude] = useState<number>(KLATEN_CENTER[1]);
  const [deskripsi, setDeskripsi] = useState("");
  const [sumber, setSumber] = useState(
    "Kompilasi Data Publik BPS Kabupaten Klaten"
  );

  const [saving, setSaving] = useState(false);
  const [tableQuery, setTableQuery] = useState("");
  const [tableCat, setTableCat] = useState<KategoriLokasi | "ALL">("ALL");
  const [tableKec, setTableKec] = useState<string>("ALL");
  const [visibleCount, setVisibleCount] = useState<number>(50);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDownloadTemplate = () => {
    const template = [
      "nama_lokasi,kategori,kecamatan,alamat,latitude,longitude,deskripsi,sumber",
      '"Umbul Tirtomulyani (Pluneng)",Pariwisata,Kebonarum,"Desa Pluneng, Kec. Kebonarum, Klaten",-7.6845,110.5786,"Pemandian mata air alami dengan kolam dewasa dan anak","Kompilasi Data Publik BPS Klaten"',
      '"Pasar Basin Kebonarum",Pasar/Perdagangan,Kebonarum,"Desa Basin, Kec. Kebonarum, Klaten",-7.6879,110.5718,"Pasar rakyat harian melayani kebutuhan pangan warga","Dinas KUKMP Kab. Klaten"',
      '"Sentra Tenun Lurik Pedan",Sentra UMKM/Industri,Pedan,"Kel. Kedungan & Kalangan, Kec. Pedan, Klaten",-7.7024,110.7031,"Klaster pengrajin kain tenun lurik ATBM tradisional Klaten","Kompilasi Data Publik BPS Klaten"',
    ].join("\n");
    downloadCsvFile("template-impor-lokasi-klaten.csv", template);
  };

  const handleExportCsv = () => {
    const header = [
      "nama_lokasi",
      "kategori",
      "kecamatan",
      "alamat",
      "latitude",
      "longitude",
      "deskripsi",
      "sumber",
    ];
    const body = filteredLocations.map((l) =>
      [
        `"${l.nama_lokasi.replace(/"/g, '""')}"`,
        `"${l.kategori}"`,
        `"${l.kecamatan}"`,
        `"${l.alamat.replace(/"/g, '""')}"`,
        l.latitude,
        l.longitude,
        `"${(l.deskripsi ?? "").replace(/"/g, '""')}"`,
        `"${(l.sumber ?? "").replace(/"/g, '""')}"`,
      ].join(",")
    );
    downloadCsvFile(
      "titik-ekonomi-wisata-klaten.csv",
      [header.join(","), ...body].join("\n")
    );
  };

  const handleCsvUpload = (file: File) => {
    setFeedback(null);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const validRows: LokasiUpsertPayload[] = [];
        let skipped = 0;

        for (const r of results.data) {
          const nama = (r.nama_lokasi ?? "").trim();
          const katRaw = (r.kategori ?? "").trim() as KategoriLokasi;
          const kec = (r.kecamatan ?? "").trim();
          const almt = (r.alamat ?? "").trim();
          const lat = Number(String(r.latitude ?? "").replace(",", "."));
          const lng = Number(String(r.longitude ?? "").replace(",", "."));

          if (
            !nama ||
            !KATEGORI_LOKASI_LIST.includes(katRaw) ||
            !KECAMATAN_KLATEN.includes(kec) ||
            Number.isNaN(lat) ||
            Number.isNaN(lng)
          ) {
            skipped += 1;
            continue;
          }

          validRows.push({
            nama_lokasi: nama,
            kategori: katRaw,
            kecamatan: kec,
            alamat: almt || `Kec. ${kec}, Kabupaten Klaten`,
            latitude: lat,
            longitude: lng,
            deskripsi: (r.deskripsi ?? "").trim(),
            sumber:
              (r.sumber ?? "").trim() ||
              "Impor CSV Admin IPDS BPS Kabupaten Klaten",
          });
        }

        if (validRows.length === 0) {
          setFeedback({
            type: "error",
            text: "Tidak ada baris lokasi yang valid. Pastikan kolom nama_lokasi, kategori, kecamatan (26 kecamatan Klaten), latitude, dan longitude sesuai template.",
          });
          return;
        }

        setSaving(true);
        const res = await bulkUpsertLokasiPotensi(validRows);
        setSaving(false);

        if (!res.ok) {
          setFeedback({
            type: "error",
            text: res.error ?? "Gagal mengimpor CSV lokasi.",
          });
          return;
        }

        await onRefresh();
        setFeedback({
          type: "success",
          text: `Berhasil mengimpor ${res.count} titik lokasi ke WebGIS Klaten${
            skipped > 0 ? ` (${skipped} baris tidak valid dilewati)` : ""
          }.`,
        });
      },
      error: (err) => {
        setFeedback({
          type: "error",
          text: `Gagal membaca file CSV: ${err.message}`,
        });
      },
    });
  };

  const filteredLocations = useMemo(() => {
    const q = tableQuery.trim().toLowerCase();
    return locations.filter((loc) => {
      if (tableCat !== "ALL" && loc.kategori !== tableCat) return false;
      if (tableKec !== "ALL" && loc.kecamatan !== tableKec) return false;
      if (q) {
        const hay = `${loc.nama_lokasi} ${loc.kecamatan} ${loc.alamat}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [locations, tableQuery, tableCat, tableKec]);

  const resetForm = () => {
    setEditingId(undefined);
    setNamaLokasi("");
    setKategori("Pariwisata");
    setKecamatan("Klaten Tengah");
    setAlamat("");
    setLatitude(KLATEN_CENTER[0]);
    setLongitude(KLATEN_CENTER[1]);
    setDeskripsi("");
    setSumber("Kompilasi Data Publik BPS Kabupaten Klaten");
  };

  const handleEdit = (loc: LokasiPotensi) => {
    setEditingId(loc.id);
    setNamaLokasi(loc.nama_lokasi);
    setKategori(loc.kategori);
    setKecamatan(loc.kecamatan);
    setAlamat(loc.alamat);
    setLatitude(loc.latitude);
    setLongitude(loc.longitude);
    setDeskripsi(loc.deskripsi);
    setSumber(loc.sumber);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);

    if (!namaLokasi.trim() || !alamat.trim()) {
      setFeedback({
        type: "error",
        text: "Nama lokasi dan alamat wajib diisi.",
      });
      return;
    }

    setSaving(true);
    const res = await saveLokasiPotensi({
      id: editingId,
      nama_lokasi: namaLokasi.trim(),
      kategori,
      kecamatan,
      alamat: alamat.trim(),
      latitude: Number(latitude),
      longitude: Number(longitude),
      deskripsi: deskripsi.trim(),
      sumber: sumber.trim() || "Kompilasi Data Publik BPS Kabupaten Klaten",
    });
    setSaving(false);

    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error ?? "Gagal menyimpan titik lokasi.",
      });
      return;
    }

    await onRefresh();
    setFeedback({
      type: "success",
      text: editingId
        ? "Titik lokasi berhasil diperbarui."
        : "Titik lokasi baru berhasil ditambahkan ke WebGIS Klaten.",
    });
    resetForm();
  };

  const handleDelete = async (loc: LokasiPotensi) => {
    const confirmed = window.confirm(
      `Hapus titik "${loc.nama_lokasi}" dari peta?`
    );
    if (!confirmed) return;

    const res = await deleteLokasiPotensi(loc.id);
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error ?? "Gagal menghapus lokasi.",
      });
      return;
    }
    await onRefresh();
    setFeedback({
      type: "success",
      text: `Titik "${loc.nama_lokasi}" berhasil dihapus.`,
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

      {/* Form + Coordinate Picker */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0F3D6E] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#0D9488]" />
            {editingId
              ? "Edit Titik Ekonomi / Pariwisata"
              : "Tambah Titik Ekonomi / Pariwisata Klaten"}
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Fields */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Lokasi
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Umbul Sigedang - Kapilaler"
                value={namaLokasi}
                onChange={(e) => setNamaLokasi(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kategori
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value as KategoriLokasi)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              >
                {KATEGORI_LOKASI_LIST.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kecamatan
              </label>
              <select
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              >
                {KECAMATAN_KLATEN.map((kec) => (
                  <option key={kec} value={kec}>
                    {kec}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Alamat Lengkap
              </label>
              <input
                type="text"
                required
                placeholder="Jl. Raya / Desa, Kecamatan, Klaten"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Latitude (Otomatis dari Peta)
              </label>
              <input
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Longitude (Otomatis dari Peta)
              </label>
              <input
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Deskripsi Singkat
              </label>
              <textarea
                rows={2}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Uraian singkat potensi ekonomi, wisata, atau produk unggulan..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sumber Data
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

          {/* Right: Coordinate Picker Map */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-3">
            <div>
              <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                Peta Pemilih Koordinat Kabupaten Klaten
              </span>
              <CoordinatePickerMap
                latitude={latitude}
                longitude={longitude}
                onChange={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0A2A4D] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {saving
                ? "Menyimpan..."
                : editingId
                ? "Simpan Perubahan Lokasi"
                : "Tambah Titik Lokasi"}
            </button>
          </div>
        </div>
      </form>

      {/* Locations Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#0F3D6E]">
            Daftar Titik Ekonomi &amp; Pariwisata ({filteredLocations.length} /{" "}
            {locations.length} lokasi)
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="size-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tableQuery}
                onChange={(e) => {
                  setTableQuery(e.target.value);
                  setVisibleCount(50);
                }}
                placeholder="Cari lokasi..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:border-[#0284C7] focus:outline-none w-44"
              />
            </div>
            <select
              value={tableCat}
              onChange={(e) => {
                setTableCat(e.target.value as KategoriLokasi | "ALL");
                setVisibleCount(50);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">Semua Kategori</option>
              {KATEGORI_LOKASI_LIST.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <select
              value={tableKec}
              onChange={(e) => {
                setTableKec(e.target.value);
                setVisibleCount(50);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">26 Kecamatan</option>
              {KECAMATAN_KLATEN.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mass CSV Import & Export Toolbar */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-xs text-slate-600">
            <strong className="text-[#0F3D6E]">Impor / Ekspor Massal:</strong>{" "}
            Unggah banyak titik lokasi sekaligus via CSV atau unduh GeoJSON/CSV.
          </p>
          <div className="flex flex-wrap items-center gap-2">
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
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              <Download className="size-3.5" />
              Template CSV
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Upload className="size-3.5" />
              Impor CSV Lokasi
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-[#0F3D6E] transition-colors cursor-pointer"
            >
              <Download className="size-3.5" />
              Ekspor CSV
            </button>
            <a
              href="/api/lokasi?format=geojson"
              download="lokasi-ekonomi-klaten.geojson"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F3D6E] hover:bg-[#005BAA] text-white text-xs font-semibold transition-colors"
            >
              <Download className="size-3.5" />
              GeoJSON
            </a>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
              <tr className="text-xs uppercase text-slate-600">
                <th className="py-3 px-4 font-semibold">Nama Lokasi</th>
                <th className="py-3 px-4 font-semibold">Kategori</th>
                <th className="py-3 px-4 font-semibold">Kecamatan</th>
                <th className="py-3 px-4 font-semibold">Koordinat</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLocations.slice(0, visibleCount).map((loc) => {
                const catStyle = CATEGORY_STYLES[loc.kategori];
                return (
                  <tr
                    key={loc.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">
                        {loc.nama_lokasi}
                      </p>
                      <p className="text-xs text-slate-500 max-w-md truncate">
                        {loc.alamat}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${catStyle.badgeClass}`}
                      >
                        {loc.kategori}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {loc.kecamatan}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(loc)}
                          className="p-1.5 rounded-lg text-[#0284C7] hover:bg-sky-50 transition-colors cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(loc)}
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

        {filteredLocations.length > visibleCount && (
          <div className="p-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-center">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 60)}
              className="px-4 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-[#0F3D6E] transition-colors cursor-pointer"
            >
              Tampilkan lebih banyak ({visibleCount} / {filteredLocations.length} titik)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
