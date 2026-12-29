import { KLATEN_LOKASI_POTENSI } from "./klaten-locations";
import type {
  DomainIndikator,
  Indikator,
  KategoriLokasi,
  KecamatanStat,
  LokasiPotensi,
  NilaiIndikator,
  PdrbSektorItem,
  Wilayah,
} from "@/types/database";

export const KLATEN_KODE_BPS = "3310";
export const KLATEN_CENTER: [number, number] = [-7.7058, 110.6015];
export const SOLORAYA_CENTER: [number, number] = [-7.66, 110.85];

export const KATEGORI_LOKASI_LIST: KategoriLokasi[] = [
  "Pariwisata",
  "Pasar/Perdagangan",
  "Sentra UMKM/Industri",
];

export const DOMAIN_META: Array<{
  key: DomainIndikator;
  label: string;
  shortLabel: string;
}> = [
  { key: "kemiskinan", label: "Kemiskinan & Ketimpangan", shortLabel: "Kemiskinan" },
  { key: "ipm", label: "IPM & Pendidikan", shortLabel: "IPM & Kualitas" },
  { key: "ekonomi", label: "Ekonomi & PDRB", shortLabel: "Ekonomi" },
  { key: "tenagakerja", label: "Tenaga Kerja & UMK", shortLabel: "Tenaga Kerja" },
];

export const KECAMATAN_KLATEN: string[] = [
  "Bayat",
  "Cawas",
  "Ceper",
  "Delanggu",
  "Gantiwarno",
  "Jatinom",
  "Jogonalan",
  "Juwiring",
  "Kalikotes",
  "Karanganom",
  "Karangdowo",
  "Karangnongko",
  "Kebonarum",
  "Kemalang",
  "Klaten Selatan",
  "Klaten Tengah",
  "Klaten Utara",
  "Manisrenggo",
  "Ngawen",
  "Pedan",
  "Polanharjo",
  "Prambanan",
  "Trucuk",
  "Tulung",
  "Wedi",
  "Wonosari",
];

export const MOCK_WILAYAH: Wilayah[] = [
  { kode_bps: "3309", nama_wilayah: "Kabupaten Boyolali", jenis_wilayah: "Kabupaten", geojson_key: "3309" },
  { kode_bps: "3310", nama_wilayah: "Kabupaten Klaten", jenis_wilayah: "Kabupaten", geojson_key: "3310" },
  { kode_bps: "3311", nama_wilayah: "Kabupaten Sukoharjo", jenis_wilayah: "Kabupaten", geojson_key: "3311" },
  { kode_bps: "3312", nama_wilayah: "Kabupaten Wonogiri", jenis_wilayah: "Kabupaten", geojson_key: "3312" },
  { kode_bps: "3313", nama_wilayah: "Kabupaten Karanganyar", jenis_wilayah: "Kabupaten", geojson_key: "3313" },
  { kode_bps: "3314", nama_wilayah: "Kabupaten Sragen", jenis_wilayah: "Kabupaten", geojson_key: "3314" },
  { kode_bps: "3372", nama_wilayah: "Kota Surakarta", jenis_wilayah: "Kota", geojson_key: "3372" },
];

export const INDICATOR_DOMAIN_BY_CODE: Record<string, DomainIndikator> = {
  KEMISKINAN: "kemiskinan",
  JML_MISKIN: "kemiskinan",
  GARIS_MISKIN: "kemiskinan",
  GINI: "kemiskinan",
  IPM: "ipm",
  UHH: "ipm",
  HLS: "ipm",
  RLS: "ipm",
  PENGELUARAN: "ipm",
  PDRB: "ekonomi",
  PDRB_KAPITA: "ekonomi",
  TPT: "tenagakerja",
  TPAK: "tenagakerja",
  UMK: "tenagakerja",
};

export const INDICATOR_SHORT_BY_CODE: Record<string, string> = {
  KEMISKINAN: "Kemiskinan (%)",
  JML_MISKIN: "Penduduk Miskin",
  GARIS_MISKIN: "Garis Kemiskinan",
  GINI: "Rasio Gini",
  IPM: "IPM",
  UHH: "Harapan Hidup",
  HLS: "Harapan Sekolah",
  RLS: "Lama Sekolah",
  PENGELUARAN: "Pengeluaran/Kapita",
  PDRB: "Pertumbuhan PDRB",
  PDRB_KAPITA: "PDRB/Kapita",
  TPT: "Pengangguran (TPT)",
  TPAK: "Partisipasi Kerja",
  UMK: "UMK Bulanan",
};

export const MOCK_INDIKATOR: Indikator[] = [
  {
    id: 1,
    kode_indikator: "KEMISKINAN",
    nama_indikator: "Persentase Penduduk Miskin",
    nama_singkat: "Kemiskinan (%)",
    domain: "kemiskinan",
    satuan: "%",
    arah_ideal: "turun",
    deskripsi: "Proporsi penduduk di bawah Garis Kemiskinan (Susenas Maret).",
  },
  {
    id: 2,
    kode_indikator: "IPM",
    nama_indikator: "Indeks Pembangunan Manusia (IPM)",
    nama_singkat: "IPM",
    domain: "ipm",
    satuan: "Indeks",
    arah_ideal: "naik",
    deskripsi: "Capaian pembangunan manusia Metode Baru (Long Form SP2020).",
  },
  {
    id: 3,
    kode_indikator: "UHH",
    nama_indikator: "Umur Harapan Hidup (UHH)",
    nama_singkat: "Harapan Hidup",
    domain: "ipm",
    satuan: "Tahun",
    arah_ideal: "naik",
    deskripsi: "Rata-rata perkiraan lama hidup sejak lahir (LF SP2020).",
  },
  {
    id: 4,
    kode_indikator: "PDRB",
    nama_indikator: "Laju Pertumbuhan Ekonomi (PDRB)",
    nama_singkat: "Pertumbuhan PDRB",
    domain: "ekonomi",
    satuan: "%",
    arah_ideal: "naik",
    deskripsi: "Laju pertumbuhan PDRB Atas Dasar Harga Konstan 2010.",
  },
  {
    id: 5,
    kode_indikator: "TPT",
    nama_indikator: "Tingkat Pengangguran Terbuka (TPT)",
    nama_singkat: "Pengangguran (TPT)",
    domain: "tenagakerja",
    satuan: "%",
    arah_ideal: "turun",
    deskripsi: "Persentase pengangguran terhadap total angkatan kerja (Sakernas).",
  },
  {
    id: 6,
    kode_indikator: "PDRB_KAPITA",
    nama_indikator: "PDRB per Kapita (ADHB)",
    nama_singkat: "PDRB/Kapita",
    domain: "ekonomi",
    satuan: "Juta Rp",
    arah_ideal: "naik",
    deskripsi: "Nilai tambah bruto atas dasar harga berlaku per penduduk.",
  },
  {
    id: 7,
    kode_indikator: "GINI",
    nama_indikator: "Rasio Gini (Ketimpangan)",
    nama_singkat: "Rasio Gini",
    domain: "kemiskinan",
    satuan: "Indeks",
    arah_ideal: "turun",
    deskripsi: "Tingkat ketimpangan distribusi pengeluaran (0 merata – 1 timpang).",
  },
  {
    id: 8,
    kode_indikator: "JML_MISKIN",
    nama_indikator: "Jumlah Penduduk Miskin",
    nama_singkat: "Penduduk Miskin",
    domain: "kemiskinan",
    satuan: "Ribu Jiwa",
    arah_ideal: "turun",
    deskripsi: "Total penduduk di bawah garis kemiskinan (Susenas Maret).",
  },
  {
    id: 9,
    kode_indikator: "GARIS_MISKIN",
    nama_indikator: "Garis Kemiskinan",
    nama_singkat: "Garis Kemiskinan",
    domain: "kemiskinan",
    satuan: "Ribu Rp",
    arah_ideal: "naik",
    deskripsi: "Batas minimum pengeluaran per kapita per bulan (Ribu Rp).",
  },
  {
    id: 10,
    kode_indikator: "HLS",
    nama_indikator: "Harapan Lama Sekolah (HLS)",
    nama_singkat: "Harapan Sekolah",
    domain: "ipm",
    satuan: "Tahun",
    arah_ideal: "naik",
    deskripsi: "Lamanya sekolah yang diharapkan ditempuh anak usia 7 tahun.",
  },
  {
    id: 11,
    kode_indikator: "RLS",
    nama_indikator: "Rata-rata Lama Sekolah (RLS)",
    nama_singkat: "Lama Sekolah",
    domain: "ipm",
    satuan: "Tahun",
    arah_ideal: "naik",
    deskripsi: "Rata-rata tahun pendidikan formal penduduk usia 25+ tahun.",
  },
  {
    id: 12,
    kode_indikator: "PENGELUARAN",
    nama_indikator: "Pengeluaran per Kapita Disesuaikan",
    nama_singkat: "Pengeluaran/Kapita",
    domain: "ipm",
    satuan: "Juta Rp",
    arah_ideal: "naik",
    deskripsi: "Pengeluaran riil per kapita per tahun disesuaikan (komponen IPM).",
  },
  {
    id: 13,
    kode_indikator: "TPAK",
    nama_indikator: "Tingkat Partisipasi Angkatan Kerja (TPAK)",
    nama_singkat: "Partisipasi Kerja",
    domain: "tenagakerja",
    satuan: "%",
    arah_ideal: "naik",
    deskripsi: "Persentase penduduk usia kerja (15+) yang aktif secara ekonomi.",
  },
  {
    id: 14,
    kode_indikator: "UMK",
    nama_indikator: "Upah Minimum Kabupaten/Kota (UMK)",
    nama_singkat: "UMK Bulanan",
    domain: "tenagakerja",
    satuan: "Juta Rp",
    arah_ideal: "naik",
    deskripsi: "Upah minimum bulanan resmi ketetapan Gubernur Jawa Tengah.",
  },
];

// Referensi Provinsi Jawa Tengah (BPS Provinsi Jawa Tengah)
export const JATENG_BENCHMARK: Record<string, Record<number, number>> = {
  KEMISKINAN: { 2021: 11.79, 2022: 10.93, 2023: 10.77, 2024: 9.58, 2025: 9.48 },
  IPM: { 2021: 72.16, 2022: 72.79, 2023: 73.39, 2024: 73.88, 2025: 74.77 },
  UHH: { 2021: 74.47, 2022: 74.57, 2023: 74.69, 2024: 74.93, 2025: 75.24 },
  PDRB: { 2021: 3.33, 2022: 5.31, 2023: 4.97, 2024: 4.95, 2025: 5.08 },
  TPT: { 2021: 5.95, 2022: 5.57, 2023: 5.13, 2024: 4.78, 2025: 4.66 },
  PDRB_KAPITA: { 2021: 38.67, 2022: 42.15, 2023: 45.28, 2024: 48.1, 2025: 51.05 },
  GINI: { 2021: 0.368, 2022: 0.366, 2023: 0.369, 2024: 0.364, 2025: 0.359 },
  GARIS_MISKIN: { 2021: 409.2, 2022: 450.5, 2023: 477.6, 2024: 509.4, 2025: 548.2 },
  HLS: { 2021: 12.77, 2022: 12.81, 2023: 12.85, 2024: 12.86, 2025: 12.92 },
  RLS: { 2021: 7.75, 2022: 7.93, 2023: 8.01, 2024: 8.02, 2025: 8.15 },
  PENGELUARAN: { 2021: 11.03, 2022: 11.38, 2023: 11.84, 2024: 12.28, 2025: 12.76 },
  TPAK: { 2021: 69.51, 2022: 70.12, 2023: 71.88, 2024: 72.42, 2025: 72.95 },
  UMK: { 2021: 1.8, 2022: 1.81, 2023: 1.96, 2024: 2.04, 2025: 2.17 },
};

// Struktur Distribusi Persentase PDRB Kabupaten Klaten (ADHB menurut Lapangan Usaha, BPS)
export const KLATEN_PDRB_SEKTOR: PdrbSektorItem[] = [
  { kode: "C", sektor: "Industri Pengolahan", persen: 37.93, warna: "#0F3D6E" },
  { kode: "G", sektor: "Perdagangan Besar & Eceran", persen: 14.86, warna: "#0284C7" },
  { kode: "A", sektor: "Pertanian, Kehutanan & Perikanan", persen: 9.83, warna: "#0D9488" },
  { kode: "F", sektor: "Konstruksi", persen: 8.44, warna: "#38BDF8" },
  { kode: "P", sektor: "Jasa Pendidikan", persen: 6.24, warna: "#1E40AF" },
  { kode: "J", sektor: "Informasi & Komunikasi", persen: 3.78, warna: "#14B8A6" },
  { kode: "I", sektor: "Akomodasi & Makan Minum", persen: 3.76, warna: "#D97706" },
  { kode: "H", sektor: "Transportasi & Pergudangan", persen: 2.57, warna: "#64748B" },
  { kode: "L+", sektor: "Jasa Keuangan, Pemerintahan & Lainnya", persen: 12.59, warna: "#94A3B8" },
];

// Data Demografi & Wilayah 26 Kecamatan Kabupaten Klaten (BPS: Kabupaten Klaten Dalam Angka)
const RAW_KECAMATAN: Array<[string, string, number, number, number, string]> = [
  ["3310010", "Prambanan", 26.09, 54275, 16, "Candi Heritage & Pariwisata"],
  ["3310020", "Gantiwarno", 26.44, 39600, 16, "Pertanian & Pasar Perbatasan"],
  ["3310030", "Wedi", 26.26, 52564, 19, "Klaster Konveksi & Busana"],
  ["3310040", "Bayat", 42.1, 63660, 18, "Gerabah, Batik Tulis & Rowo Jombor"],
  ["3310050", "Cawas", 35.94, 57675, 20, "Perdagangan & Pangan Tenggara"],
  ["3310060", "Trucuk", 34.69, 78665, 18, "Mebel Kayu & Kerajinan Bambu"],
  ["3310070", "Kalikotes", 14.11, 38600, 7, "Bahan Bangunan & Genteng"],
  ["3310080", "Kebonarum", 10.42, 20000, 7, "Wisata Umbul & Tembakau"],
  ["3310090", "Jogonalan", 27.59, 62000, 18, "Koridor Arteri & Perdagangan"],
  ["3310100", "Manisrenggo", 30.6, 45000, 16, "Hortikultura Lereng Merapi"],
  ["3310110", "Karangnongko", 29.49, 37700, 14, "Situs Candi & UMKM Desa"],
  ["3310120", "Ngawen", 18.45, 47000, 13, "Sentra Tahu, Tempe & Pangan"],
  ["3310130", "Ceper", 25.77, 65366, 18, "Industri Pengecoran Logam"],
  ["3310140", "Pedan", 20.0, 46800, 14, "Sentra Tenun Lurik ATBM"],
  ["3310150", "Karangdowo", 30.83, 44100, 19, "Lumbung Padi & Beras"],
  ["3310160", "Juwiring", 30.9, 59800, 19, "Payung Lukis & Seni Kriya"],
  ["3310170", "Wonosari", 33.38, 64300, 18, "Agroindustri & Pasar Gunting"],
  ["3310180", "Delanggu", 20.03, 39900, 16, "Beras Rojolele & Pasar Arteri"],
  ["3310190", "Polanharjo", 25.22, 41600, 18, "Klaster Wisata Umbul & BUMDes"],
  ["3310200", "Karanganom", 25.62, 47000, 19, "Kuliner Oleh-Oleh & Pangan"],
  ["3310210", "Tulung", 34.44, 54000, 18, "OMAC Cokro & Perikanan Air Tawar"],
  ["3310220", "Jatinom", 37.11, 61300, 18, "Wisata Religi, Apem & Pandai Besi"],
  ["3310230", "Kemalang", 60.19, 40100, 13, "Ekowisata & Kopi Lereng Merapi"],
  ["3310710", "Klaten Selatan", 15.09, 45900, 12, "Jasa Perkotaan & Ritel"],
  ["3310720", "Klaten Tengah", 9.59, 41900, 9, "Pusat Pemerintahan & Pasar Gedhe"],
  ["3310730", "Klaten Utara", 11.17, 50900, 8, "Permukiman, Jasa & Ruang Hijau"],
];

export const KLATEN_KECAMATAN_STATS: KecamatanStat[] = RAW_KECAMATAN.map(
  ([kode_kec, kecamatan, luas_km2, penduduk, jumlah_desa, sektor_unggulan]) => ({
    kode_kec,
    kecamatan,
    luas_km2,
    penduduk,
    kepadatan: Math.round(penduduk / luas_km2),
    jumlah_desa,
    sektor_unggulan,
  })
);

const S_SUSENAS = "BPS Prov. Jawa Tengah — Susenas Maret";
const S_IPM = "BPS Prov. Jawa Tengah — IPM Metode Baru LF SP2020";
const S_UHH = "BPS Prov. Jawa Tengah — UHH Hasil LF SP2020";
const S_PDRB = "BPS Prov. Jawa Tengah — PDRB ADHK 2010";
const S_SAKERNAS = "BPS Prov. Jawa Tengah — Sakernas Agustus";
const S_KAPITA = "BPS Prov. Jawa Tengah — PDRB per Kapita ADHB";
const S_GINI = "BPS Prov. Jawa Tengah — Statistik Ketimpangan";
const S_UMK = "SK Gubernur Jawa Tengah & BPS Prov. Jateng";

// Compact generator for 5-year series (2021..2025) across 7 Solo Raya regions
const SERIES_BY_INDICATOR: Array<{
  id: number;
  sumber: string;
  data: Record<string, [number, number, number, number, number]>;
}> = [
  {
    id: 1, // KEMISKINAN (%)
    sumber: S_SUSENAS,
    data: {
      "3309": [10.62, 9.82, 9.81, 9.63, 8.71],
      "3310": [13.49, 12.33, 12.28, 12.04, 11.0],
      "3311": [8.23, 7.61, 7.58, 7.47, 6.83],
      "3312": [11.55, 10.99, 10.94, 10.71, 9.59],
      "3313": [10.68, 9.85, 9.79, 9.59, 8.48],
      "3314": [13.83, 12.94, 12.87, 12.41, 11.22],
      "3372": [9.4, 8.84, 8.11, 8.31, 7.69],
    },
  },
  {
    id: 2, // IPM (Indeks)
    sumber: S_IPM,
    data: {
      "3309": [74.4, 74.97, 75.2, 75.96, 76.95],
      "3310": [76.12, 76.95, 77.49, 78.16, 78.68],
      "3311": [77.13, 77.94, 78.61, 79.3, 79.9],
      "3312": [70.49, 71.04, 71.9, 72.55, 73.42],
      "3313": [75.99, 76.58, 77.44, 78.11, 78.67],
      "3314": [74.08, 74.65, 74.8, 75.53, 76.38],
      "3372": [82.62, 83.08, 83.76, 84.4, 84.92],
    },
  },
  {
    id: 3, // UHH (Tahun)
    sumber: S_UHH,
    data: {
      "3309": [75.01, 75.32, 75.81, 76.44, 76.76],
      "3310": [76.28, 76.57, 77.02, 77.3, 77.69],
      "3311": [77.05, 77.32, 77.69, 78.01, 78.21],
      "3312": [75.82, 76.08, 76.42, 76.84, 77.3],
      "3313": [76.95, 77.22, 77.57, 77.91, 78.21],
      "3314": [75.14, 75.41, 75.8, 76.18, 76.48],
      "3372": [76.88, 77.15, 77.52, 77.9, 78.18],
    },
  },
  {
    id: 4, // PDRB (%)
    sumber: S_PDRB,
    data: {
      "3309": [4.63, 5.69, 5.63, 4.94, 4.82],
      "3310": [4.8, 5.59, 5.5, 4.88, 4.62],
      "3311": [4.95, 5.48, 5.28, 5.36, 5.48],
      "3312": [4.09, 5.25, 4.98, 5.32, 5.67],
      "3313": [4.77, 5.55, 5.42, 5.58, 5.75],
      "3314": [4.98, 5.36, 5.23, 5.49, 5.7],
      "3372": [4.01, 5.88, 5.85, 5.71, 5.63],
    },
  },
  {
    id: 5, // TPT (%)
    sumber: S_SAKERNAS,
    data: {
      "3309": [5.09, 4.92, 4.05, 3.16, 2.97],
      "3310": [5.48, 4.31, 4.2, 3.97, 3.88],
      "3311": [3.32, 2.47, 3.4, 3.65, 4.32],
      "3312": [2.43, 1.95, 1.92, 2.4, 2.16],
      "3313": [5.89, 5.7, 4.35, 3.47, 3.26],
      "3314": [4.76, 4.69, 3.87, 3.53, 3.49],
      "3372": [6.34, 4.65, 4.58, 4.61, 4.5],
    },
  },
  {
    id: 6, // PDRB_KAPITA (Juta Rp)
    sumber: S_KAPITA,
    data: {
      "3309": [33.42, 36.18, 38.94, 41.55, 44.03],
      "3310": [34.15, 36.98, 39.72, 42.34, 44.92],
      "3311": [42.84, 46.12, 49.45, 52.86, 56.28],
      "3312": [30.86, 33.14, 35.62, 38.08, 40.51],
      "3313": [43.25, 46.58, 50.02, 53.44, 56.88],
      "3314": [42.18, 45.4, 48.72, 52.14, 55.52],
      "3372": [96.45, 104.82, 113.24, 121.68, 130.02],
    },
  },
  {
    id: 7, // GINI (Indeks)
    sumber: S_GINI,
    data: {
      "3309": [0.324, 0.321, 0.318, 0.312, 0.308],
      "3310": [0.382, 0.379, 0.374, 0.371, 0.368],
      "3311": [0.371, 0.368, 0.365, 0.362, 0.359],
      "3312": [0.358, 0.355, 0.353, 0.35, 0.348],
      "3313": [0.372, 0.369, 0.367, 0.365, 0.362],
      "3314": [0.356, 0.353, 0.35, 0.347, 0.344],
      "3372": [0.402, 0.398, 0.394, 0.391, 0.388],
    },
  },
  {
    id: 8, // JML_MISKIN (Ribu Jiwa)
    sumber: S_SUSENAS,
    data: {
      "3309": [105.8, 98.4, 98.1, 95.96, 87.2],
      "3310": [159.1, 145.6, 144.8, 141.84, 131.4],
      "3311": [74.2, 69.1, 68.9, 68.15, 62.6],
      "3312": [110.9, 105.4, 104.8, 102.57, 92.1],
      "3313": [95.4, 88.9, 88.6, 87.37, 77.9],
      "3314": [123.6, 115.2, 114.6, 110.65, 100.3],
      "3372": [49.1, 46.2, 42.4, 43.28, 40.08],
    },
  },
  {
    id: 9, // GARIS_MISKIN (Ribu Rp/kapita/bulan)
    sumber: S_SUSENAS,
    data: {
      "3309": [368.4, 391.2, 412.34, 442.07, 519.37],
      "3310": [421.8, 446.5, 472.08, 505.83, 592.42],
      "3311": [419.5, 444.1, 469.32, 501.69, 536.78],
      "3312": [371.2, 392.4, 413.44, 443.56, 532.52],
      "3313": [409.6, 434.2, 458.79, 491.55, 584.38],
      "3314": [379.8, 401.5, 424.09, 453.66, 537.17],
      "3372": [540.2, 571.4, 600.95, 638.1, 678.32],
    },
  },
  {
    id: 10, // HLS (Tahun)
    sumber: S_IPM,
    data: {
      "3309": [12.56, 12.6, 12.64, 12.67, 13.01],
      "3310": [13.34, 13.38, 13.41, 13.43, 13.45],
      "3311": [13.79, 13.84, 13.88, 13.92, 14.09],
      "3312": [12.48, 12.53, 12.57, 12.61, 12.8],
      "3313": [13.61, 13.65, 13.69, 13.73, 13.81],
      "3314": [12.78, 12.83, 12.88, 12.93, 13.31],
      "3372": [14.79, 14.84, 14.88, 14.9, 15.09],
    },
  },
  {
    id: 11, // RLS (Tahun)
    sumber: S_IPM,
    data: {
      "3309": [7.88, 7.98, 8.08, 8.17, 8.42],
      "3310": [8.96, 9.08, 9.19, 9.29, 9.31],
      "3311": [9.68, 9.8, 9.91, 10.01, 10.03],
      "3312": [7.34, 7.46, 7.58, 7.68, 7.89],
      "3313": [8.94, 9.05, 9.16, 9.26, 9.28],
      "3314": [7.56, 7.68, 7.79, 7.88, 7.9],
      "3372": [10.9, 11.02, 11.15, 11.27, 11.34],
    },
  },
  {
    id: 12, // PENGELUARAN (Juta Rp/kapita/tahun)
    sumber: S_IPM,
    data: {
      "3309": [13.18, 13.52, 13.86, 14.2, 15.09],
      "3310": [12.48, 12.82, 13.18, 13.51, 14.48],
      "3311": [11.79, 12.11, 12.44, 12.76, 13.78],
      "3312": [9.78, 10.06, 10.35, 10.63, 11.34],
      "3313": [11.74, 12.06, 12.4, 12.73, 13.69],
      "3314": [12.84, 13.19, 13.54, 13.89, 14.92],
      "3372": [15.42, 15.94, 16.48, 17.02, 17.46],
    },
  },
  {
    id: 13, // TPAK (%)
    sumber: S_SAKERNAS,
    data: {
      "3309": [74.2, 75.1, 76.02, 76.68, 77.15],
      "3310": [72.4, 73.5, 74.45, 75.12, 75.64],
      "3311": [68.1, 68.7, 69.24, 69.65, 70.0],
      "3312": [76.1, 76.8, 77.45, 78.1, 78.66],
      "3313": [71.9, 72.8, 73.62, 74.25, 74.81],
      "3314": [72.1, 73.0, 73.78, 74.36, 74.89],
      "3372": [67.8, 68.6, 69.42, 70.1, 70.68],
    },
  },
  {
    id: 14, // UMK (Juta Rp/bulan — Resmi 2021-2025)
    sumber: S_UMK,
    data: {
      "3309": [2.0, 2.01, 2.15, 2.25, 2.4],
      "3310": [2.01, 2.02, 2.15, 2.24, 2.39],
      "3311": [1.99, 1.99, 2.14, 2.22, 2.36],
      "3312": [1.83, 1.84, 1.97, 2.05, 2.18],
      "3313": [2.05, 2.06, 2.21, 2.29, 2.44],
      "3314": [1.83, 1.84, 1.97, 2.05, 2.18],
      "3372": [2.01, 2.04, 2.17, 2.27, 2.42],
    },
  },
];

const YEARS = [2021, 2022, 2023, 2024, 2025] as const;

let autoId = 1;
export const MOCK_NILAI_INDIKATOR: NilaiIndikator[] = SERIES_BY_INDICATOR.flatMap(
  (series) =>
    Object.entries(series.data).flatMap(([kode_bps, vals]) =>
      YEARS.map((tahun, idx) => ({
        id: autoId++,
        kode_bps,
        id_indikator: series.id,
        tahun,
        nilai: vals[idx],
        sumber: series.sumber,
      }))
    )
);

// 292 Titik Resmi & Terverifikasi Pusat Ekonomi, Pasar, UMKM & Pariwisata (Cakupan 26/26 Kecamatan)
export const MOCK_LOKASI_POTENSI: LokasiPotensi[] = KLATEN_LOKASI_POTENSI;
