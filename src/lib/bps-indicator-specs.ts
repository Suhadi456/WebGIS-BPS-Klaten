import type { KlatenDemografiLive, PdrbSektorItem } from "@/types/database";

export interface BpsVariableSpec {
  kode_indikator: string;
  domain: "3300";
  varId: number;
  turvarId: number;
  /** Divide raw BPS API number by this value to match our indicator's satuan */
  scaleDivisor: number;
  decimals: number;
  bpsTitle: string;
  sumber: string;
}

export interface BpsSyncedRecord {
  kode_bps: string;
  kode_indikator: string;
  tahun: number;
  nilai: number;
  sumber: string;
}

export interface BpsIndicatorSyncStatus {
  kode_indikator: string;
  varId: number;
  turvarId: number;
  ok: boolean;
  rowCount: number;
  years: number[];
  latestYear: number | null;
  klatenLatest: number | null;
  error?: string;
}

export interface BpsAutoSyncBundle {
  syncedAt: string;
  latestYear: number | null;
  totalRows: number;
  records: BpsSyncedRecord[];
  jatengBenchmarks: Record<string, Record<number, number>>;
  perIndicator: BpsIndicatorSyncStatus[];
  pdrbSektorLive?: {
    tahun: number;
    sectors: PdrbSektorItem[];
  } | null;
  klatenDemografiLive?: KlatenDemografiLive | null;
}

/**
 * Verified official BPS Web API v1 (domain 3300 — Provinsi Jawa Tengah)
 * variable mapping for all 14 strategic indicators across 7 Solo Raya regencies/city.
 * Verified live against https://webapi.bps.go.id/v1/api/list/model/data/domain/3300/
 */
export const BPS_INDICATOR_MAP: BpsVariableSpec[] = [
  {
    kode_indikator: "KEMISKINAN",
    domain: "3300",
    varId: 34,
    turvarId: 55,
    scaleDivisor: 1,
    decimals: 2,
    bpsTitle: "Kemiskinan Menurut Kab/Kota — Persentase Penduduk Miskin (%)",
    sumber: "Web API BPS RI (Domain 3300 · Var #34)",
  },
  {
    kode_indikator: "JML_MISKIN",
    domain: "3300",
    varId: 34,
    turvarId: 50,
    scaleDivisor: 1,
    decimals: 2,
    bpsTitle: "Kemiskinan Menurut Kab/Kota — Jumlah Penduduk Miskin (Ribu Jiwa)",
    sumber: "Web API BPS RI (Domain 3300 · Var #34)",
  },
  {
    kode_indikator: "GARIS_MISKIN",
    domain: "3300",
    varId: 34,
    turvarId: 49,
    scaleDivisor: 1000, // Rp -> Ribu Rp
    decimals: 2,
    bpsTitle: "Kemiskinan Menurut Kab/Kota — Garis Kemiskinan (Ribu Rp/Kapita/Bln)",
    sumber: "Web API BPS RI (Domain 3300 · Var #34)",
  },
  {
    kode_indikator: "GINI",
    domain: "3300",
    varId: 58,
    turvarId: 0,
    scaleDivisor: 1,
    decimals: 3,
    bpsTitle: "Gini Ratio Menurut Kabupaten/Kota di Provinsi Jawa Tengah",
    sumber: "Web API BPS RI (Domain 3300 · Var #58)",
  },
  {
    kode_indikator: "IPM",
    domain: "3300",
    varId: 2034,
    turvarId: 0,
    scaleDivisor: 1,
    decimals: 2,
    bpsTitle: "[Metode Baru] IPM Menurut Kab/Kota (UHH Long Form SP2020)",
    sumber: "Web API BPS RI (Domain 3300 · Var #2034)",
  },
  {
    kode_indikator: "UHH",
    domain: "3300",
    varId: 2412,
    turvarId: 0,
    scaleDivisor: 1,
    decimals: 2,
    bpsTitle: "[Indikator Strategis] Usia Harapan Hidup (Long Form SP2020)",
    sumber: "Web API BPS RI (Domain 3300 · Var #2412)",
  },
  {
    kode_indikator: "HLS",
    domain: "3300",
    varId: 2413,
    turvarId: 0,
    scaleDivisor: 1,
    decimals: 2,
    bpsTitle: "[Indikator Strategis] Harapan Lama Sekolah Menurut Kab/Kota",
    sumber: "Web API BPS RI (Domain 3300 · Var #2413)",
  },
  {
    kode_indikator: "RLS",
    domain: "3300",
    varId: 2414,
    turvarId: 0,
    scaleDivisor: 1,
    decimals: 2,
    bpsTitle: "[Indikator Strategis] Rata-rata Lama Sekolah Menurut Kab/Kota",
    sumber: "Web API BPS RI (Domain 3300 · Var #2414)",
  },
  {
    kode_indikator: "PDRB",
    domain: "3300",
    varId: 1743,
    turvarId: 0,
    scaleDivisor: 1,
    decimals: 2,
    bpsTitle: "[Seri 2010] Laju Pertumbuhan PDRB ADHK 2010 Menurut Kab/Kota (%)",
    sumber: "Web API BPS RI (Domain 3300 · Var #1743)",
  },
  {
    kode_indikator: "PDRB_KAPITA",
    domain: "3300",
    varId: 1746,
    turvarId: 0,
    scaleDivisor: 1000, // Ribu Rp -> Juta Rp
    decimals: 2,
    bpsTitle: "[Seri 2010] PDRB Per Kapita ADHB Menurut Kab/Kota (Juta Rp)",
    sumber: "Web API BPS RI (Domain 3300 · Var #1746)",
  },
  {
    kode_indikator: "PENGELUARAN",
    domain: "3300",
    varId: 2415,
    turvarId: 0,
    scaleDivisor: 1000, // Ribu Rp -> Juta Rp
    decimals: 2,
    bpsTitle: "[Indikator Strategis] Pengeluaran per Kapita Disesuaikan (Juta Rp)",
    sumber: "Web API BPS RI (Domain 3300 · Var #2415)",
  },
  {
    kode_indikator: "TPT",
    domain: "3300",
    varId: 64,
    turvarId: 0,
    scaleDivisor: 1,
    decimals: 2,
    bpsTitle: "Tingkat Pengangguran Terbuka (TPT) Menurut Kab/Kota (%)",
    sumber: "Web API BPS RI (Domain 3300 · Var #64)",
  },
  {
    kode_indikator: "TPAK",
    domain: "3300",
    varId: 63,
    turvarId: 0,
    scaleDivisor: 1,
    decimals: 2,
    bpsTitle: "Tingkat Partisipasi Angkatan Kerja (TPAK) Menurut Kab/Kota (%)",
    sumber: "Web API BPS RI (Domain 3300 · Var #63)",
  },
  {
    kode_indikator: "UMK",
    domain: "3300",
    varId: 708,
    turvarId: 0,
    scaleDivisor: 1_000_000, // Rp -> Juta Rp
    decimals: 2,
    bpsTitle: "Upah Minimum Kabupaten/Kota (UMK) Jawa Tengah (Juta Rp)",
    sumber: "Web API BPS RI (Domain 3300 · Var #708)",
  },
];
