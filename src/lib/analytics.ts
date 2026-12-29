import type {
  ArahIdeal,
  DomainIndikator,
  Indikator,
  NilaiIndikator,
  Wilayah,
} from "@/types/database";
import {
  INDICATOR_DOMAIN_BY_CODE,
  INDICATOR_SHORT_BY_CODE,
  JATENG_BENCHMARK,
  KLATEN_KODE_BPS,
} from "./mock-data";

export interface RegionComparisonRow {
  kode_bps: string;
  nama_wilayah: string;
  nama_singkat: string;
  jenis_wilayah: string;
  nilai: number | null;
  nilaiSebelumnya: number | null;
  selisihYoY: number | null;
  peringkat: number | null;
  sumber: string;
  isKlaten: boolean;
}

export interface KlatenKpiSummary {
  nilaiKlaten: number | null;
  nilaiSebelumnya: number | null;
  selisihYoY: number | null;
  yoyMembaik: boolean | null;
  peringkatKlaten: number | null;
  totalWilayahTerdata: number;
  rataRataSoloRaya: number | null;
  nilaiJateng: number | null;
  selisihDariRataRata: number | null;
  smartInsight: string;
}

export interface TrendPoint {
  tahun: number;
  klaten: number | null;
  rataRataSoloRaya: number | null;
  jateng: number | null;
}

export interface KlatenScorecardItem {
  indikator: Indikator;
  nilaiKlaten: number | null;
  rataRataSoloRaya: number | null;
  peringkat: number | null;
  selisihYoY: number | null;
  yoyMembaik: boolean | null;
}

export interface QuadrantPoint {
  kode_bps: string;
  nama: string;
  ipm: number;
  kemiskinan: number;
  isKlaten: boolean;
}

export function getIndicatorDomain(ind: Indikator): DomainIndikator {
  return ind.domain ?? INDICATOR_DOMAIN_BY_CODE[ind.kode_indikator] ?? "ekonomi";
}

export function getIndicatorShortLabel(ind: Indikator): string {
  return ind.nama_singkat ?? INDICATOR_SHORT_BY_CODE[ind.kode_indikator] ?? ind.nama_indikator;
}

export function getIndicatorDecimals(kodeIndikator: string): number {
  return kodeIndikator === "GINI" ? 3 : 2;
}

export function formatAngka(
  value: number | null | undefined,
  decimals = 2
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatNilaiDenganSatuan(
  value: number | null | undefined,
  satuan: string,
  kodeIndikator = ""
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  const dec = getIndicatorDecimals(kodeIndikator);
  const formatted = formatAngka(value, dec);
  if (satuan === "%") return `${formatted}%`;
  if (satuan === "Juta Rp") return `Rp${formatted} Jt`;
  if (satuan === "Ribu Rp") return `Rp${formatted} Rb`;
  if (satuan === "Ribu Jiwa") return `${formatted} Rb`;
  if (satuan === "Tahun") return `${formatted} Th`;
  return formatted;
}

export function shortenWilayahName(nama: string): string {
  return nama.replace(/^Kabupaten\s+/i, "").replace(/^Kota\s+/i, "Kota ");
}

export function isChangeFavorable(delta: number, arahIdeal: ArahIdeal): boolean {
  if (arahIdeal === "naik") return delta >= 0;
  return delta <= 0;
}

export function buildComparisonRows(
  wilayahList: Wilayah[],
  nilaiList: NilaiIndikator[],
  indikator: Indikator,
  tahun: number
): RegionComparisonRow[] {
  const currentMap = new Map<string, NilaiIndikator>();
  const prevMap = new Map<string, NilaiIndikator>();
  const dec = getIndicatorDecimals(indikator.kode_indikator);

  for (const item of nilaiList) {
    if (item.id_indikator !== indikator.id) continue;
    if (item.tahun === tahun) {
      currentMap.set(item.kode_bps, item);
    } else if (item.tahun === tahun - 1) {
      prevMap.set(item.kode_bps, item);
    }
  }

  const rows: RegionComparisonRow[] = wilayahList.map((w) => {
    const cur = currentMap.get(w.kode_bps);
    const prev = prevMap.get(w.kode_bps);
    const nilai = cur ? Number(cur.nilai) : null;
    const nilaiSebelumnya = prev ? Number(prev.nilai) : null;
    const selisihYoY =
      nilai !== null && nilaiSebelumnya !== null
        ? Number((nilai - nilaiSebelumnya).toFixed(dec))
        : null;

    return {
      kode_bps: w.kode_bps,
      nama_wilayah: w.nama_wilayah,
      nama_singkat: shortenWilayahName(w.nama_wilayah),
      jenis_wilayah: w.jenis_wilayah,
      nilai,
      nilaiSebelumnya,
      selisihYoY,
      peringkat: null,
      sumber: cur?.sumber ?? "BPS",
      isKlaten: w.kode_bps === KLATEN_KODE_BPS,
    };
  });

  const validRows = rows
    .filter((r) => r.nilai !== null)
    .sort((a, b) => {
      if (indikator.arah_ideal === "naik") {
        return (b.nilai as number) - (a.nilai as number);
      }
      return (a.nilai as number) - (b.nilai as number);
    });

  validRows.forEach((r, idx) => {
    r.peringkat = idx + 1;
  });

  return rows.sort((a, b) => {
    if (a.peringkat === null && b.peringkat === null) {
      return a.kode_bps.localeCompare(b.kode_bps);
    }
    if (a.peringkat === null) return 1;
    if (b.peringkat === null) return -1;
    return a.peringkat - b.peringkat;
  });
}

export function buildKlatenKpi(
  rows: RegionComparisonRow[],
  indikator: Indikator,
  tahun: number,
  jatengMap: Record<string, Record<number, number>> = JATENG_BENCHMARK
): KlatenKpiSummary {
  const dec = getIndicatorDecimals(indikator.kode_indikator);
  const klatenRow = rows.find((r) => r.isKlaten);
  const validValues = rows
    .map((r) => r.nilai)
    .filter((v): v is number => v !== null);

  const rataRataSoloRaya =
    validValues.length > 0
      ? Number(
          (
            validValues.reduce((sum, val) => sum + val, 0) / validValues.length
          ).toFixed(dec)
        )
      : null;

  const nilaiJateng =
    jatengMap[indikator.kode_indikator]?.[tahun] ??
    JATENG_BENCHMARK[indikator.kode_indikator]?.[tahun] ??
    null;

  const nilaiKlaten = klatenRow?.nilai ?? null;
  const nilaiSebelumnya = klatenRow?.nilaiSebelumnya ?? null;
  const selisihYoY = klatenRow?.selisihYoY ?? null;
  const peringkatKlaten = klatenRow?.peringkat ?? null;
  const totalWilayahTerdata = validValues.length;

  const yoyMembaik =
    selisihYoY !== null
      ? isChangeFavorable(selisihYoY, indikator.arah_ideal)
      : null;

  const selisihDariRataRata =
    nilaiKlaten !== null && rataRataSoloRaya !== null
      ? Number((nilaiKlaten - rataRataSoloRaya).toFixed(dec))
      : null;

  const smartInsight = generateConciseInsight({
    indikator,
    tahun,
    nilaiKlaten,
    selisihYoY,
    yoyMembaik,
    peringkatKlaten,
    totalWilayahTerdata,
    rataRataSoloRaya,
    selisihDariRataRata,
  });

  return {
    nilaiKlaten,
    nilaiSebelumnya,
    selisihYoY,
    yoyMembaik,
    peringkatKlaten,
    totalWilayahTerdata,
    rataRataSoloRaya,
    nilaiJateng,
    selisihDariRataRata,
    smartInsight,
  };
}

function generateConciseInsight(params: {
  indikator: Indikator;
  tahun: number;
  nilaiKlaten: number | null;
  selisihYoY: number | null;
  yoyMembaik: boolean | null;
  peringkatKlaten: number | null;
  totalWilayahTerdata: number;
  rataRataSoloRaya: number | null;
  selisihDariRataRata: number | null;
}): string {
  const {
    indikator,
    tahun,
    nilaiKlaten,
    selisihYoY,
    yoyMembaik,
    peringkatKlaten,
    totalWilayahTerdata,
    rataRataSoloRaya,
    selisihDariRataRata,
  } = params;

  if (nilaiKlaten === null || peringkatKlaten === null) {
    return `Data ${indikator.nama_indikator} Klaten tahun ${tahun} belum tersedia.`;
  }

  const dec = getIndicatorDecimals(indikator.kode_indikator);
  const nilaiFmt = formatNilaiDenganSatuan(
    nilaiKlaten,
    indikator.satuan,
    indikator.kode_indikator
  );
  const avgFmt = formatNilaiDenganSatuan(
    rataRataSoloRaya,
    indikator.satuan,
    indikator.kode_indikator
  );

  const unggulAvg =
    selisihDariRataRata !== null &&
    (indikator.arah_ideal === "naik"
      ? selisihDariRataRata >= 0
      : selisihDariRataRata <= 0);

  const deltaClause =
    selisihYoY !== null && Math.abs(selisihYoY) >= 0.001
      ? `, ${selisihYoY > 0 ? "naik" : "turun"} ${formatAngka(
          Math.abs(selisihYoY),
          dec
        )} dari ${tahun - 1} (${yoyMembaik ? "membaik" : "perlu atensi"})`
      : "";

  return `Klaten mencatat ${nilaiFmt} pada ${tahun} — peringkat #${peringkatKlaten} dari ${totalWilayahTerdata} wilayah Solo Raya (${
    unggulAvg ? "unggul atas" : "di bawah"
  } rerata ${avgFmt})${deltaClause}.`;
}

export function buildTrendSeries(
  nilaiList: NilaiIndikator[],
  indikator: Indikator,
  jatengMap: Record<string, Record<number, number>> = JATENG_BENCHMARK
): TrendPoint[] {
  const dec = getIndicatorDecimals(indikator.kode_indikator);
  const byYear = new Map<number, { klaten: number | null; vals: number[] }>();

  for (const item of nilaiList) {
    if (item.id_indikator !== indikator.id) continue;
    const entry = byYear.get(item.tahun) ?? { klaten: null, vals: [] };
    const numeric = Number(item.nilai);
    entry.vals.push(numeric);
    if (item.kode_bps === KLATEN_KODE_BPS) {
      entry.klaten = numeric;
    }
    byYear.set(item.tahun, entry);
  }

  return Array.from(byYear.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([tahun, info]) => ({
      tahun,
      klaten: info.klaten,
      rataRataSoloRaya:
        info.vals.length > 0
          ? Number(
              (
                info.vals.reduce((s, v) => s + v, 0) / info.vals.length
              ).toFixed(dec)
            )
          : null,
      jateng:
        jatengMap[indikator.kode_indikator]?.[tahun] ??
        JATENG_BENCHMARK[indikator.kode_indikator]?.[tahun] ??
        null,
    }));
}

export function buildKlatenScorecard(
  wilayahList: Wilayah[],
  indikatorList: Indikator[],
  nilaiList: NilaiIndikator[],
  tahun: number
): KlatenScorecardItem[] {
  return indikatorList.map((ind) => {
    const rows = buildComparisonRows(wilayahList, nilaiList, ind, tahun);
    const kpi = buildKlatenKpi(rows, ind, tahun);
    return {
      indikator: ind,
      nilaiKlaten: kpi.nilaiKlaten,
      rataRataSoloRaya: kpi.rataRataSoloRaya,
      peringkat: kpi.peringkatKlaten,
      selisihYoY: kpi.selisihYoY,
      yoyMembaik: kpi.yoyMembaik,
    };
  });
}

export function buildIpmPovertyQuadrant(
  wilayahList: Wilayah[],
  indikatorList: Indikator[],
  nilaiList: NilaiIndikator[],
  tahun: number
): QuadrantPoint[] {
  const ipmInd = indikatorList.find((i) => i.kode_indikator === "IPM");
  const povInd = indikatorList.find((i) => i.kode_indikator === "KEMISKINAN");
  if (!ipmInd || !povInd) return [];

  const ipmMap = new Map<string, number>();
  const povMap = new Map<string, number>();

  for (const n of nilaiList) {
    if (n.tahun !== tahun) continue;
    if (n.id_indikator === ipmInd.id) ipmMap.set(n.kode_bps, Number(n.nilai));
    if (n.id_indikator === povInd.id) povMap.set(n.kode_bps, Number(n.nilai));
  }

  return wilayahList
    .filter((w) => ipmMap.has(w.kode_bps) && povMap.has(w.kode_bps))
    .map((w) => ({
      kode_bps: w.kode_bps,
      nama: shortenWilayahName(w.nama_wilayah),
      ipm: ipmMap.get(w.kode_bps) as number,
      kemiskinan: povMap.get(w.kode_bps) as number,
      isKlaten: w.kode_bps === KLATEN_KODE_BPS,
    }));
}

export function getChoroplethColor(
  value: number | null,
  min: number,
  max: number,
  arahIdeal: ArahIdeal
): string {
  if (value === null || Number.isNaN(value)) return "#94A3B8";
  const span = max - min;
  const rawRatio = span === 0 ? 0.5 : (value - min) / span;
  const favorableRatio = arahIdeal === "naik" ? rawRatio : 1 - rawRatio;

  if (favorableRatio >= 0.8) return "#0D9488";
  if (favorableRatio >= 0.6) return "#0284C7";
  if (favorableRatio >= 0.4) return "#2563EB";
  if (favorableRatio >= 0.2) return "#60A5FA";
  return "#CBD5E1";
}

export function getKecamatanChoroplethColor(
  value: number,
  min: number,
  max: number
): string {
  const span = max - min;
  const ratio = span === 0 ? 0.5 : (value - min) / span;
  if (ratio >= 0.8) return "#0F3D6E";
  if (ratio >= 0.6) return "#0284C7";
  if (ratio >= 0.4) return "#0D9488";
  if (ratio >= 0.2) return "#38BDF8";
  return "#BAE6FD";
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
