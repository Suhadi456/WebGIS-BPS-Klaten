export type ArahIdeal = "naik" | "turun";

export type DomainIndikator =
  | "kemiskinan"
  | "ipm"
  | "ekonomi"
  | "tenagakerja";

export type KategoriLokasi =
  | "Pariwisata"
  | "Pasar/Perdagangan"
  | "Sentra UMKM/Industri";

export type DataSourceMode = "supabase" | "local";

export interface Wilayah {
  kode_bps: string;
  nama_wilayah: string;
  jenis_wilayah: "Kabupaten" | "Kota";
  geojson_key: string;
}

export interface Indikator {
  id: number;
  kode_indikator: string;
  nama_indikator: string;
  nama_singkat?: string;
  domain?: DomainIndikator;
  satuan: string;
  arah_ideal: ArahIdeal;
  deskripsi: string;
}

export interface NilaiIndikator {
  id: number;
  kode_bps: string;
  id_indikator: number;
  tahun: number;
  nilai: number;
  sumber: string;
  updated_at?: string;
}

export interface LokasiPotensi {
  id: number;
  nama_lokasi: string;
  kategori: KategoriLokasi;
  kecamatan: string;
  alamat: string;
  latitude: number;
  longitude: number;
  deskripsi: string;
  sumber: string;
  updated_at?: string;
}

export interface PdrbSektorItem {
  kode: string;
  sektor: string;
  persen: number;
  warna: string;
}

export interface KecamatanStat {
  kode_kec: string;
  kecamatan: string;
  luas_km2: number;
  penduduk: number;
  kepadatan: number;
  jumlah_desa: number;
  sektor_unggulan: string;
}

export interface AdminProfile {
  id: string;
  nama_lengkap: string;
  unit_kerja: string;
  role: string;
}

export interface KlatenDemografiLive {
  tahun: number;
  pendudukRibu: number;
  lajuPertumbuhanPct: number | null;
  kepadatanPerKm2: number | null;
  sumber: string;
}

export interface BpsLiveMeta {
  active: boolean;
  syncedAt: string | null;
  latestYear: number | null;
  liveRowsCount: number;
  syncing?: boolean;
  pdrbSektorYear?: number | null;
  klatenDemografi?: KlatenDemografiLive | null;
}

export interface DashboardDataset {
  wilayah: Wilayah[];
  indikator: Indikator[];
  nilaiIndikator: NilaiIndikator[];
  mode: DataSourceMode;
  jatengBenchmark?: Record<string, Record<number, number>>;
  pdrbSektor?: PdrbSektorItem[];
  bpsLiveMeta?: BpsLiveMeta;
}

export interface LokasiDataset {
  lokasi: LokasiPotensi[];
  mode: DataSourceMode;
}
