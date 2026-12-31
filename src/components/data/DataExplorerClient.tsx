"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpDown,
  Database,
  Download,
  ExternalLink,
  Info,
  MapPin,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type {
  ArahIdeal,
  DashboardDataset,
  DomainIndikator,
  LokasiPotensi,
} from "@/types/database";
import {
  fetchDashboardDataset,
  fetchLokasiDataset,
  getSyncDashboardInitial,
  getSyncLokasiInitial,
} from "@/lib/data-service";
import {
  DOMAIN_META,
  JATENG_BENCHMARK,
  KLATEN_KECAMATAN_STATS,
  KLATEN_KODE_BPS,
} from "@/lib/mock-data";
import {
  buildComparisonRows,
  buildKlatenKpi,
  downloadCsvFile,
  formatAngka,
  formatNilaiDenganSatuan,
  getIndicatorDecimals,
  getIndicatorDomain,
  getIndicatorShortLabel,
  isChangeFavorable,
  shortenWilayahName,
} from "@/lib/analytics";
import SectionKlatenHud from "@/components/SectionKlatenHud";
import IndicatorMetadataModal from "@/components/dashboard/IndicatorMetadataModal";

type SoloSortKey = "peringkat" | "nama" | "nilai" | "prev" | "yoy";
type KecSortKey =
  | "kecamatan"
  | "penduduk"
  | "luas_km2"
  | "kepadatan"
  | "jumlah_desa"
  | "titik";

const DOMAIN_DOT_COLORS: Record<DomainIndikator, string> = {
  kemiskinan: "#EF4444",
  ipm: "#005BAA",
  ekonomi: "#68B92E",
  tenagakerja: "#F7941D",
};

function InlineSparkline({
  points,
  arahIdeal,
}: {
  points: number[];
  arahIdeal: ArahIdeal;
}) {
  if (points.length < 2) {
    return <span className="text-xs text-slate-400">—</span>;
  }

  const w = 78;
  const h = 24;
  const pad = 3;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;

  const coords = points.map((v, idx) => {
    const x = pad + (idx / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return { x, y };
  });

  const path = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const first = points[0];
  const last = points[points.length - 1];
  const delta = last - first;
  const favorable =
    Math.abs(delta) < 1e-6 ? null : isChangeFavorable(delta, arahIdeal);

  const stroke =
    favorable === null ? "#64748B" : favorable ? "#16A34A" : "#DC2626";
  const lastPt = coords[coords.length - 1];

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="inline-block overflow-visible"
      aria-label={`Tren ${points.length} tahun`}
    >
      <path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastPt.x} cy={lastPt.y} r="2.7" fill={stroke} />
    </svg>
  );
}

function RankBadge({ rank }: { rank: number | null }) {
  if (rank === null) {
    return <span className="font-tech text-xs text-slate-400">—</span>;
  }
  if (rank === 1) {
    return (
      <span className="inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-800 font-tech text-xs font-extrabold tabular-nums">
        #1
      </span>
    );
  }
  if (rank <= 3) {
    return (
      <span className="inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded-md bg-sky-100 border border-sky-200 text-[#005BAA] font-tech text-xs font-extrabold tabular-nums">
        #{rank}
      </span>
    );
  }
  if (rank >= 6) {
    return (
      <span className="inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded-md bg-rose-100 border border-rose-200 text-rose-700 font-tech text-xs font-extrabold tabular-nums">
        #{rank}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-tech text-xs font-bold tabular-nums">
      #{rank}
    </span>
  );
}

export default function DataExplorerClient() {
  const [dataset, setDataset] = useState<DashboardDataset>(() =>
    getSyncDashboardInitial()
  );
  const [locations, setLocations] = useState<LokasiPotensi[]>(() =>
    getSyncLokasiInitial()
  );
  const [tahun, setTahun] = useState<number>(() => {
    const initial = getSyncDashboardInitial();
    const yrs = initial.nilaiIndikator.map((n) => n.tahun);
    return yrs.length > 0 ? Math.max(...yrs) : 2025;
  });
  const [regionA, setRegionA] = useState<string>(KLATEN_KODE_BPS);
  const [regionB, setRegionB] = useState<string>("3372");
  const [domainFilter, setDomainFilter] = useState<DomainIndikator | "all">("all");
  const [selectedIndId, setSelectedIndId] = useState<number>(1);
  const [metaModalOpen, setMetaModalOpen] = useState(false);

  // Interactive Table Sort & Search
  const [soloSort, setSoloSort] = useState<{
    key: SoloSortKey;
    dir: "asc" | "desc";
  }>({ key: "peringkat", dir: "asc" });

  const [kecQuery, setKecQuery] = useState("");
  const [kecSort, setKecSort] = useState<{
    key: KecSortKey;
    dir: "asc" | "desc";
  }>({ key: "kepadatan", dir: "desc" });

  useEffect(() => {
    let mounted = true;
    let retryTimer: number | null = null;

    const applyLatest = (dash: DashboardDataset, lokList?: LokasiPotensi[]) => {
      if (!mounted) return;
      setDataset(dash);
      if (lokList) setLocations(lokList);
      const yrList = dash.nilaiIndikator.map((n) => n.tahun);
      if (yrList.length > 0) {
        const newest = Math.max(...yrList);
        setTahun((prev) => (newest > prev ? newest : prev));
      }
      if (dash.bpsLiveMeta?.syncing) {
        retryTimer = window.setTimeout(() => {
          fetchDashboardDataset().then((fresh) => applyLatest(fresh));
        }, 3000);
      }
    };

    Promise.all([fetchDashboardDataset(), fetchLokasiDataset()]).then(
      ([dash, lok]) => applyLatest(dash, lok.lokasi)
    );

    return () => {
      mounted = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, []);

  const years = useMemo(() => {
    if (!dataset) return [2021, 2022, 2023, 2024, 2025];
    return Array.from(new Set(dataset.nilaiIndikator.map((n) => n.tahun))).sort(
      (a, b) => a - b
    );
  }, [dataset]);

  const filteredIndicators = useMemo(() => {
    if (!dataset) return [];
    if (domainFilter === "all") return dataset.indikator;
    return dataset.indikator.filter((i) => getIndicatorDomain(i) === domainFilter);
  }, [dataset, domainFilter]);

  const activeIndicator = useMemo(() => {
    if (!dataset) return null;
    return (
      filteredIndicators.find((i) => i.id === selectedIndId) ??
      filteredIndicators[0] ??
      dataset.indikator[0]
    );
  }, [dataset, filteredIndicators, selectedIndId]);

  const comparisonRows = useMemo(() => {
    if (!dataset || !activeIndicator) return [];
    return buildComparisonRows(
      dataset.wilayah,
      dataset.nilaiIndikator,
      activeIndicator,
      tahun
    );
  }, [dataset, activeIndicator, tahun]);

  const kpiSummary = useMemo(() => {
    if (!activeIndicator || comparisonRows.length === 0) return null;
    return buildKlatenKpi(comparisonRows, activeIndicator, tahun);
  }, [comparisonRows, activeIndicator, tahun]);

  // 5-year sparkline series per region for active indicator
  const sparklinesByRegion = useMemo(() => {
    const map = new Map<string, number[]>();
    if (!dataset || !activeIndicator) return map;
    for (const w of dataset.wilayah) {
      const series = years
        .map((yr) => {
          const hit = dataset.nilaiIndikator.find(
            (n) =>
              n.id_indikator === activeIndicator.id &&
              n.kode_bps === w.kode_bps &&
              n.tahun === yr
          );
          return hit ? Number(hit.nilai) : null;
        })
        .filter((v): v is number => v !== null);
      map.set(w.kode_bps, series);
    }
    return map;
  }, [dataset, activeIndicator, years]);

  const sortedComparisonRows = useMemo(() => {
    const list = [...comparisonRows];
    const mult = soloSort.dir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      switch (soloSort.key) {
        case "peringkat":
          return ((a.peringkat ?? 99) - (b.peringkat ?? 99)) * mult;
        case "nama":
          return a.nama_wilayah.localeCompare(b.nama_wilayah) * mult;
        case "nilai":
          return ((a.nilai ?? -Infinity) - (b.nilai ?? -Infinity)) * mult;
        case "prev":
          return (
            ((a.nilaiSebelumnya ?? -Infinity) -
              (b.nilaiSebelumnya ?? -Infinity)) *
            mult
          );
        case "yoy":
          return (
            ((a.selisihYoY ?? -Infinity) - (b.selisihYoY ?? -Infinity)) * mult
          );
      }
    });
    return list;
  }, [comparisonRows, soloSort]);

  // Head-to-Head Region A vs Region B across all 14 indicators
  const headToHeadRows = useMemo(() => {
    if (!dataset) return [];
    return dataset.indikator.map((ind) => {
      const dec = getIndicatorDecimals(ind.kode_indikator);
      const valA =
        dataset.nilaiIndikator.find(
          (n) =>
            n.id_indikator === ind.id &&
            n.tahun === tahun &&
            n.kode_bps === regionA
        )?.nilai ?? null;
      const valB =
        dataset.nilaiIndikator.find(
          (n) =>
            n.id_indikator === ind.id &&
            n.tahun === tahun &&
            n.kode_bps === regionB
        )?.nilai ?? null;

      const deltaAB =
        valA !== null && valB !== null
          ? Number((Number(valA) - Number(valB)).toFixed(dec))
          : null;

      let aBetter: boolean | null = null;
      if (deltaAB !== null && Math.abs(deltaAB) >= 1e-6) {
        aBetter = ind.arah_ideal === "naik" ? deltaAB > 0 : deltaAB < 0;
      }

      return { ind, valA, valB, deltaAB, aBetter, dec };
    });
  }, [dataset, tahun, regionA, regionB]);

  const headToHeadScore = useMemo(() => {
    let winA = 0;
    let winB = 0;
    let draw = 0;
    for (const r of headToHeadRows) {
      if (r.aBetter === true) winA += 1;
      else if (r.aBetter === false) winB += 1;
      else draw += 1;
    }
    const total = Math.max(1, winA + winB);
    return {
      winA,
      winB,
      draw,
      pctA: Math.round((winA / total) * 100),
      pctB: Math.round((winB / total) * 100),
    };
  }, [headToHeadRows]);

  const lokasiCountByKec = useMemo(() => {
    const m = new Map<string, number>();
    locations.forEach((l) => m.set(l.kecamatan, (m.get(l.kecamatan) ?? 0) + 1));
    return m;
  }, [locations]);

  const maxKepadatan = useMemo(
    () => Math.max(...KLATEN_KECAMATAN_STATS.map((k) => k.kepadatan)),
    []
  );

  const filteredAndSortedKecamatan = useMemo(() => {
    const q = kecQuery.trim().toLowerCase();
    const list = KLATEN_KECAMATAN_STATS.map((k) => ({
      ...k,
      titik: lokasiCountByKec.get(k.kecamatan) ?? 0,
    })).filter((k) => {
      if (!q) return true;
      return (
        k.kecamatan.toLowerCase().includes(q) ||
        k.sektor_unggulan.toLowerCase().includes(q)
      );
    });

    const mult = kecSort.dir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      if (kecSort.key === "kecamatan") {
        return a.kecamatan.localeCompare(b.kecamatan) * mult;
      }
      return (a[kecSort.key] - b[kecSort.key]) * mult;
    });
    return list;
  }, [kecQuery, kecSort, lokasiCountByKec]);

  const toggleSoloSort = (key: SoloSortKey) => {
    setSoloSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "peringkat" || key === "nama" ? "asc" : "desc" }
    );
  };

  const toggleKecSort = (key: KecSortKey) => {
    setKecSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "kecamatan" ? "asc" : "desc" }
    );
  };

  const renderSortIcon = (active: boolean, dir: "asc" | "desc") => {
    if (!active) return <ArrowUpDown className="size-3 opacity-45" />;
    return dir === "asc" ? (
      <ArrowUp className="size-3 text-[#005BAA]" />
    ) : (
      <ArrowDown className="size-3 text-[#005BAA]" />
    );
  };

  const handleExportSoloRayaCsv = () => {
    if (!activeIndicator) return;
    const header = [
      "Peringkat",
      "Kode_BPS",
      "Wilayah",
      "Indikator",
      "Tahun",
      `Nilai (${activeIndicator.satuan})`,
      "YoY",
      "Sumber",
    ];
    const body = sortedComparisonRows.map((r) =>
      [
        r.peringkat ?? "",
        r.kode_bps,
        `"${r.nama_wilayah}"`,
        `"${activeIndicator.nama_indikator}"`,
        tahun,
        r.nilai ?? "",
        r.selisihYoY ?? "",
        `"${r.sumber}"`,
      ].join(",")
    );
    downloadCsvFile(
      `bps-soloraya-${activeIndicator.kode_indikator.toLowerCase()}-${tahun}.csv`,
      [header.join(","), ...body].join("\n")
    );
  };

  const handleExportKecamatanCsv = () => {
    const header = [
      "Kode_Kec",
      "Kecamatan",
      "Luas_km2",
      "Penduduk",
      "Kepadatan_per_km2",
      "Jumlah_Desa",
      "Titik_Ekonomi",
      "Sektor_Unggulan",
    ];
    const body = filteredAndSortedKecamatan.map((k) =>
      [
        k.kode_kec,
        `"${k.kecamatan}"`,
        k.luas_km2,
        k.penduduk,
        k.kepadatan,
        k.jumlah_desa,
        k.titik,
        `"${k.sektor_unggulan}"`,
      ].join(",")
    );
    downloadCsvFile(
      "bps-klaten-26-kecamatan.csv",
      [header.join(","), ...body].join("\n")
    );
  };

  if (!activeIndicator) {
    return null;
  }

  const nameA =
    dataset.wilayah.find((w) => w.kode_bps === regionA)?.nama_wilayah ?? regionA;
  const nameB =
    dataset.wilayah.find((w) => w.kode_bps === regionB)?.nama_wilayah ?? regionB;
  const shortA = shortenWilayahName(nameA);
  const shortB = shortenWilayahName(nameB);
  const dec = getIndicatorDecimals(activeIndicator.kode_indikator);
  const jatengVal =
    dataset.jatengBenchmark?.[activeIndicator.kode_indikator]?.[tahun] ??
    JATENG_BENCHMARK[activeIndicator.kode_indikator]?.[tahun] ??
    null;

  return (
    <div className="w-full">
      {/* ================================================================= */}
      {/* 1. DARK HEAD-TO-HEAD REGION COMPARATOR (14 Indikator Sekaligus)   */}
      {/* ================================================================= */}
      <section className="relative canvas-ink pt-28 pb-20 overflow-hidden">
        <SectionKlatenHud theme="dark" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-6"
          >
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10">
                <span className="flex gap-1">
                  <span className="size-2 rounded-full bg-[#005BAA]" />
                  <span className="size-2 rounded-full bg-[#68B92E]" />
                  <span className="size-2 rounded-full bg-[#F7941D]" />
                </span>
                <span className="font-tech text-[11px] font-bold text-sky-300 tracking-wide">
                  Katalog Terbuka · {dataset.indikator.length} Indikator ·{" "}
                  {dataset.nilaiIndikator.length} Rekaman BPS
                </span>
              </div>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-white mt-3 leading-none">
                Komparasi &amp; Eksplorasi Data
              </h1>
              <p className="text-sm text-slate-300 mt-2.5 max-w-2xl">
                Bandingkan capaian makro lintas 7 kabupaten/kota Solo Raya dengan
                indikator selisih kontras (hijau unggul, merah tertinggal) dan
                eksplorasi 26 kecamatan Kabupaten Klaten.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl bg-white/[0.06] border border-white/10 p-1 self-start">
              {years.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setTahun(yr)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-tech font-bold tabular-nums transition-colors cursor-pointer ${
                    yr === tahun
                      ? "bg-[#005BAA] text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Head-to-Head HUD Frame */}
          <div className="hud-frame text-sky-400/80 bg-[#0A1A2B]/85 backdrop-blur-sm border border-white/12 p-5 sm:p-6 space-y-5 shadow-2xl">
            <span className="hud-corners" />

            {/* Selector Row + Swap Button */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div className="flex items-center gap-2.5 text-white">
                <div className="size-9 rounded-lg bg-[#005BAA]/30 border border-sky-400/30 grid place-items-center text-sky-300">
                  <ArrowLeftRight className="size-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold leading-tight">
                    Banding Langsung 2 Wilayah ({tahun})
                  </h2>
                  <p className="font-tech text-[11px] text-slate-400">
                    Selisih dihitung A − B; warna menilai keunggulan sesuai arah ideal BPS
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <select
                  aria-label="Pilih Wilayah A"
                  value={regionA}
                  onChange={(e) => setRegionA(e.target.value)}
                  className="rounded-xl bg-[#0F243A] border border-emerald-400/50 px-3.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-emerald-300"
                >
                  {dataset.wilayah.map((w) => (
                    <option key={w.kode_bps} value={w.kode_bps}>
                      A: {w.nama_wilayah}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setRegionA(regionB);
                    setRegionB(regionA);
                  }}
                  title="Tukar Wilayah A dan B"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-xs font-tech font-bold text-sky-300 transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="size-3.5" />
                  <span className="sm:hidden">Tukar</span>
                </button>

                <select
                  aria-label="Pilih Wilayah B"
                  value={regionB}
                  onChange={(e) => setRegionB(e.target.value)}
                  className="rounded-xl bg-[#0F243A] border border-sky-400/50 px-3.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-sky-300"
                >
                  {dataset.wilayah.map((w) => (
                    <option key={w.kode_bps} value={w.kode_bps}>
                      B: {w.nama_wilayah}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Skor Keunggulan Split Summary Banner */}
            <motion.div
              key={`${regionA}-${regionB}-${tahun}`}
              initial={{ opacity: 0.75, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
              className="rounded-xl bg-white/[0.04] border border-white/10 p-4 space-y-3"
            >
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-tech">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-extrabold">
                      {shortA} unggul: {headToHeadScore.winA} indikator
                    </span>
                    {headToHeadScore.draw > 0 && (
                      <span className="px-2 py-1 rounded-md bg-slate-500/20 text-slate-300 font-semibold">
                        Seimbang: {headToHeadScore.draw}
                      </span>
                    )}
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-300 font-extrabold">
                    {shortB} unggul: {headToHeadScore.winB} indikator
                  </span>
                </div>

                {/* Proportional Visual Bar */}
                <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-800 flex">
                  <motion.div
                    initial={false}
                    animate={{ width: `${headToHeadScore.pctA}%` }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className="h-full bg-gradient-to-r from-emerald-500 to-[#68B92E]"
                  />
                  <motion.div
                    initial={false}
                    animate={{ width: `${headToHeadScore.pctB}%` }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className="h-full bg-gradient-to-r from-[#0284C7] to-[#005BAA]"
                  />
                </div>
            </motion.div>

            {/* Head-to-Head 14 Indicators Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="text-[11px] font-tech uppercase tracking-wider text-slate-400 border-b border-white/10">
                    <th className="py-2.5 pr-4 font-semibold">Indikator BPS</th>
                    <th className="py-2.5 px-3 font-semibold text-right text-emerald-300">
                      {shortA} (A)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right text-sky-300">
                      {shortB} (B)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Selisih (A − B)
                    </th>
                    <th className="py-2.5 pl-3 font-semibold text-right">
                      Posisi Unggul
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.07]">
                  {headToHeadRows.map(
                    ({ ind, valA, valB, deltaAB, aBetter, dec: indDec }) => {
                      const domain = getIndicatorDomain(ind);
                      return (
                        <tr
                          key={ind.id}
                          className="hover:bg-white/[0.04] transition-colors"
                        >
                          <td className="py-2.5 pr-4 text-xs sm:text-sm font-medium text-slate-100">
                            <div className="flex items-center gap-2">
                              <span
                                className="size-2 rounded-full shrink-0"
                                style={{
                                  backgroundColor: DOMAIN_DOT_COLORS[domain],
                                }}
                              />
                              <span>{ind.nama_indikator}</span>
                              <span
                                title={
                                  ind.arah_ideal === "naik"
                                    ? "Semakin tinggi semakin baik"
                                    : "Semakin rendah semakin baik"
                                }
                                className="text-[10px] font-tech text-slate-400 px-1.5 py-0.5 rounded bg-white/[0.05]"
                              >
                                {ind.arah_ideal === "naik" ? "↑" : "↓"}
                              </span>
                            </div>
                          </td>

                          <td
                            className={`py-2.5 px-3 text-right font-tech font-bold tabular-nums whitespace-nowrap ${
                              aBetter === true
                                ? "text-emerald-300"
                                : aBetter === false
                                ? "text-rose-300"
                                : "text-white"
                            }`}
                          >
                            {formatNilaiDenganSatuan(
                              valA,
                              ind.satuan,
                              ind.kode_indikator
                            )}
                          </td>

                          <td
                            className={`py-2.5 px-3 text-right font-tech font-bold tabular-nums whitespace-nowrap ${
                              aBetter === false
                                ? "text-sky-300"
                                : "text-slate-300"
                            }`}
                          >
                            {formatNilaiDenganSatuan(
                              valB,
                              ind.satuan,
                              ind.kode_indikator
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right font-tech tabular-nums whitespace-nowrap">
                            {deltaAB === null ? (
                              <span className="text-slate-500">—</span>
                            ) : aBetter === null ? (
                              <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-500/20 text-slate-300">
                                0
                              </span>
                            ) : aBetter ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-extrabold bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                                {deltaAB > 0 ? "▲ +" : "▼ "}
                                {formatAngka(deltaAB, indDec)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-extrabold bg-rose-500/20 border border-rose-500/45 text-rose-300">
                                {deltaAB > 0 ? "▲ +" : "▼ "}
                                {formatAngka(deltaAB, indDec)}
                              </span>
                            )}
                          </td>

                          <td className="py-2.5 pl-3 text-right font-tech text-xs whitespace-nowrap">
                            {aBetter === null ? (
                              <span className="text-slate-500">Seimbang</span>
                            ) : aBetter ? (
                              <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-400/30">
                                {shortA}
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-md bg-rose-500/15 text-rose-300 font-bold border border-rose-400/30">
                                {shortB}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. KATALOG TABEL 7 WILAYAH & 26 KECAMATAN KLATEN (CANVAS PAPER)   */}
      {/* ================================================================= */}
      <section className="relative canvas-paper py-16 overflow-hidden">
        <SectionKlatenHud theme="light" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          {/* ==================== TABEL 7 WILAYAH SOLO RAYA ==================== */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4 }}
            className="hud-frame text-[#005BAA] bg-white/95 backdrop-blur-xs border border-slate-900/12 shadow-sm overflow-hidden"
          >
            <span className="hud-corners" />

            <div className="p-5 sm:p-6 border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-5 w-1.5 rounded-full bg-[#005BAA]" />
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#081421]">
                    Tabel 7 Kab/Kota Solo Raya ({tahun})
                  </h2>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDomainFilter("all")}
                    className={`px-3 py-1 rounded-lg text-xs font-tech font-bold transition-colors cursor-pointer ${
                      domainFilter === "all"
                        ? "bg-[#081421] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    Semua ({dataset.indikator.length})
                  </button>
                  {DOMAIN_META.map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => setDomainFilter(d.key)}
                      className={`px-3 py-1 rounded-lg text-xs font-tech font-bold transition-colors cursor-pointer ${
                        domainFilter === d.key
                          ? "bg-[#005BAA] text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {d.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Pilih Indikator Strategis"
                  value={activeIndicator.id}
                  onChange={(e) => setSelectedIndId(Number(e.target.value))}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#081421] focus:border-[#005BAA] focus:outline-none"
                >
                  {filteredIndicators.map((ind) => (
                    <option key={ind.id} value={ind.id}>
                      {getIndicatorShortLabel(ind)} ({ind.satuan})
                    </option>
                  ))}
                </select>
                <a
                  href="/api/dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-tech font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Database className="size-3.5 text-[#005BAA]" />
                  JSON
                </a>
                <button
                  type="button"
                  onClick={handleExportSoloRayaCsv}
                  className="clip-chamfer-btn inline-flex items-center gap-1.5 px-4 py-2 bg-[#005BAA] hover:bg-[#0F3D6E] text-white text-xs font-tech font-bold transition-colors cursor-pointer"
                >
                  <Download className="size-3.5" />
                  Unduh CSV
                </button>
              </div>
            </div>

            {/* Active Indicator Context & Benchmark Strip */}
            <div className="px-5 sm:px-6 py-3 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-slate-700">
                <Sparkles className="size-3.5 text-[#F7941D] shrink-0" />
                <span className="font-semibold text-[#081421]">
                  {activeIndicator.nama_indikator}
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-tech font-bold ${
                    activeIndicator.arah_ideal === "naik"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  Ideal:{" "}
                  {activeIndicator.arah_ideal === "naik"
                    ? "Makin Tinggi ↑"
                    : "Makin Rendah ↓"}
                </span>
                <button
                  type="button"
                  onClick={() => setMetaModalOpen(true)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-100 hover:bg-[#005BAA] text-[#005BAA] hover:text-white font-tech font-bold transition-colors cursor-pointer"
                >
                  <Info className="size-3" />
                  Metodologi BPS
                </button>
              </div>

              {kpiSummary && (
                <div className="flex flex-wrap items-center gap-3 font-tech">
                  <span className="text-slate-600">
                    Rerata Solo Raya:{" "}
                    <strong className="text-[#005BAA]">
                      {formatNilaiDenganSatuan(
                        kpiSummary.rataRataSoloRaya,
                        activeIndicator.satuan,
                        activeIndicator.kode_indikator
                      )}
                    </strong>
                  </span>
                  {jatengVal !== null && (
                    <span className="text-slate-600">
                      Jawa Tengah:{" "}
                      <strong className="text-[#68B92E]">
                        {formatNilaiDenganSatuan(
                          jatengVal,
                          activeIndicator.satuan,
                          activeIndicator.kode_indikator
                        )}
                      </strong>
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100/80 text-slate-600 text-[11px] font-tech uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSoloSort("peringkat")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Peringkat
                        {renderSortIcon(
                          soloSort.key === "peringkat",
                          soloSort.dir
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSoloSort("nama")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Kabupaten / Kota
                        {renderSortIcon(soloSort.key === "nama", soloSort.dir)}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSoloSort("nilai")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Nilai {tahun}
                        {renderSortIcon(soloSort.key === "nilai", soloSort.dir)}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSoloSort("prev")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        {tahun - 1}
                        {renderSortIcon(soloSort.key === "prev", soloSort.dir)}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSoloSort("yoy")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Perubahan YoY
                        {renderSortIcon(soloSort.key === "yoy", soloSort.dir)}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-center">
                      Tren {years[0]}–{years[years.length - 1]}
                    </th>
                    <th className="py-3 px-4">Sumber</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[#081421]">
                  {sortedComparisonRows.map((row) => {
                    const good =
                      row.selisihYoY !== null
                        ? isChangeFavorable(
                            row.selisihYoY,
                            activeIndicator.arah_ideal
                          )
                        : null;
                    const spark = sparklinesByRegion.get(row.kode_bps) ?? [];

                    return (
                      <tr
                        key={row.kode_bps}
                        className={
                          row.isKlaten
                            ? "bg-sky-50/90 border-l-4 border-l-[#005BAA]"
                            : "hover:bg-slate-50 transition-colors"
                        }
                      >
                        <td className="py-3 px-4">
                          <RankBadge rank={row.peringkat} />
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-500">
                          {row.kode_bps}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#081421]">
                          <div className="flex items-center gap-2">
                            <span>{row.nama_wilayah}</span>
                            {row.isKlaten && (
                              <span className="px-1.5 py-0.5 rounded bg-[#005BAA] text-white font-tech text-[10px] font-bold">
                                FOKUS
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-tech font-extrabold text-[#081421] tabular-nums whitespace-nowrap">
                          {formatNilaiDenganSatuan(
                            row.nilai,
                            activeIndicator.satuan,
                            activeIndicator.kode_indikator
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-tech text-slate-500 tabular-nums whitespace-nowrap">
                          {formatNilaiDenganSatuan(
                            row.nilaiSebelumnya,
                            activeIndicator.satuan,
                            activeIndicator.kode_indikator
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-tech tabular-nums whitespace-nowrap">
                          {row.selisihYoY !== null ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-extrabold border ${
                                good
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-rose-50 text-rose-700 border-rose-200"
                              }`}
                            >
                              {row.selisihYoY > 0 ? (
                                <TrendingUp className="size-3" />
                              ) : (
                                <TrendingDown className="size-3" />
                              )}
                              {row.selisihYoY > 0 ? "+" : ""}
                              {formatAngka(row.selisihYoY, dec)}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <InlineSparkline
                            points={spark}
                            arahIdeal={activeIndicator.arah_ideal}
                          />
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 max-w-[190px] truncate">
                          {row.sumber}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>

          {/* ==================== TABEL 26 KECAMATAN KLATEN ==================== */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.4 }}
            className="hud-frame text-[#68B92E] bg-white/95 backdrop-blur-xs border border-slate-900/12 shadow-sm overflow-hidden"
          >
            <span className="hud-corners" />

            <div className="p-5 sm:p-6 border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-5 w-1.5 rounded-full bg-[#68B92E]" />
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#081421]">
                    Profil 26 Kecamatan Kabupaten Klaten
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Kabupaten Klaten Dalam Angka (BPS) · Klik tombol Peta untuk
                  langsung menyorot batas kecamatan di WebGIS.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={kecQuery}
                    onChange={(e) => setKecQuery(e.target.value)}
                    placeholder="Cari kecamatan / potensi..."
                    className="pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-[#081421] focus:border-[#005BAA] focus:outline-none w-52"
                  />
                </div>
                <a
                  href="/api/kecamatan"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-tech font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Database className="size-3.5 text-[#005BAA]" />
                  JSON
                </a>
                <button
                  type="button"
                  onClick={handleExportKecamatanCsv}
                  className="clip-chamfer-btn inline-flex items-center gap-1.5 px-4 py-2 bg-[#005BAA] hover:bg-[#0F3D6E] text-white text-xs font-tech font-bold transition-colors cursor-pointer"
                >
                  <Download className="size-3.5" />
                  Unduh CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[540px]">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="sticky top-0 bg-slate-100 z-10 border-b border-slate-200 text-[11px] font-tech uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleKecSort("kecamatan")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Kecamatan
                        {renderSortIcon(
                          kecSort.key === "kecamatan",
                          kecSort.dir
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleKecSort("penduduk")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Penduduk
                        {renderSortIcon(
                          kecSort.key === "penduduk",
                          kecSort.dir
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleKecSort("luas_km2")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Luas (km²)
                        {renderSortIcon(
                          kecSort.key === "luas_km2",
                          kecSort.dir
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right min-w-[170px]">
                      <button
                        type="button"
                        onClick={() => toggleKecSort("kepadatan")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Kepadatan / km²
                        {renderSortIcon(
                          kecSort.key === "kepadatan",
                          kecSort.dir
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleKecSort("jumlah_desa")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Desa
                        {renderSortIcon(
                          kecSort.key === "jumlah_desa",
                          kecSort.dir
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleKecSort("titik")}
                        className="inline-flex items-center gap-1 font-bold hover:text-[#081421] cursor-pointer"
                      >
                        Titik
                        {renderSortIcon(kecSort.key === "titik", kecSort.dir)}
                      </button>
                    </th>
                    <th className="py-3 px-4">Potensi Utama</th>
                    <th className="py-3 px-4 text-right">WebGIS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[#081421]">
                  {filteredAndSortedKecamatan.map((k) => {
                    const densityPct = Math.min(
                      100,
                      Math.round((k.kepadatan / maxKepadatan) * 100)
                    );
                    const densityColor =
                      k.kepadatan >= 3200
                        ? "bg-rose-500 text-rose-700"
                        : k.kepadatan >= 2200
                        ? "bg-[#F7941D] text-amber-800"
                        : k.kepadatan >= 1500
                        ? "bg-[#005BAA] text-[#005BAA]"
                        : "bg-[#68B92E] text-emerald-700";
                    const [barBg, textCls] = densityColor.split(" ");

                    return (
                      <tr
                        key={k.kode_kec}
                        className="hover:bg-sky-50/50 transition-colors"
                      >
                        <td className="py-2.5 px-4 font-bold text-[#081421] whitespace-nowrap">
                          {k.kecamatan}
                        </td>
                        <td className="py-2.5 px-4 text-right font-tech tabular-nums text-slate-800">
                          {k.penduduk.toLocaleString("id-ID")}
                        </td>
                        <td className="py-2.5 px-4 text-right font-tech tabular-nums text-slate-600">
                          {formatAngka(k.luas_km2, 2)}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center justify-end gap-2.5">
                            <div className="hidden sm:block w-16 h-1.5 rounded-full bg-slate-200 overflow-hidden shrink-0">
                              <div
                                className={`h-full rounded-full ${barBg}`}
                                style={{ width: `${Math.max(8, densityPct)}%` }}
                              />
                            </div>
                            <span
                              className={`w-12 text-right shrink-0 font-tech font-extrabold tabular-nums ${textCls}`}
                            >
                              {k.kepadatan.toLocaleString("id-ID")}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right font-tech tabular-nums text-slate-600">
                          {k.jumlah_desa}
                        </td>
                        <td className="py-2.5 px-4 text-right font-tech tabular-nums">
                          <span
                            className={`inline-flex items-center justify-center min-w-[26px] px-2 py-0.5 rounded-md font-bold text-xs border ${
                              k.titik >= 2
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : k.titik === 1
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {k.titik}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">
                          {k.sektor_unggulan}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <Link
                            href={`/peta-klaten?kecamatan=${encodeURIComponent(
                              k.kecamatan
                            )}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#005BAA] text-slate-700 hover:text-white font-tech text-[11px] font-bold transition-colors"
                          >
                            <MapPin className="size-3" />
                            Peta
                            <ExternalLink className="size-2.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredAndSortedKecamatan.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-xs text-slate-500"
                      >
                        Tidak ada kecamatan yang cocok dengan pencarian &ldquo;
                        {kecQuery}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        </div>
      </section>

      <IndicatorMetadataModal
        open={metaModalOpen}
        indikator={activeIndicator}
        onClose={() => setMetaModalOpen(false)}
      />
    </div>
  );
}
