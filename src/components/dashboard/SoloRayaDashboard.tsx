"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Info,
  MapPinned,
  Printer,
  SlidersHorizontal,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import type {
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
  KLATEN_KODE_BPS,
  KLATEN_PDRB_SEKTOR,
} from "@/lib/mock-data";
import {
  buildComparisonRows,
  buildIpmPovertyQuadrant,
  buildKlatenKpi,
  buildKlatenScorecard,
  buildTrendSeries,
  formatAngka,
  formatNilaiDenganSatuan,
  getIndicatorDecimals,
  getIndicatorDomain,
  getIndicatorShortLabel,
} from "@/lib/analytics";
import SectionKlatenHud from "@/components/SectionKlatenHud";
import {
  CleanTrendChart,
  IpmPovertyQuadrantCard,
  PdrbSectorCard,
  RankedBarList,
} from "./IndicatorCharts";
import IndicatorMetadataModal from "./IndicatorMetadataModal";
import ExecutiveReportModal from "./ExecutiveReportModal";

const SoloRayaChoroplethMap = dynamic(() => import("./SoloRayaChoroplethMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[400px] sm:h-[430px] rounded-xl bg-white/5 animate-pulse flex items-center justify-center text-xs font-tech text-slate-400">
      Memuat peta Solo Raya...
    </div>
  ),
});

const HERO_SLIDES = [
  {
    src: "/images/hero-monumen-klaten.webp",
    alt: "Monumen Patung Penenun Lurik Kabupaten Klaten",
    title: "Monumen Tenun Lurik Klaten",
    subtitle: "Simpang Lima · Ikon Warisan Kriya & Ekonomi Klaten",
    coords: "7°42'53\"S 110°35'24\"E · BPS 3310",
  },
  {
    src: "/images/hero-alun-alun-klaten.webp",
    alt: "Alun-Alun Kabupaten Klaten",
    title: "Alun-Alun Kabupaten Klaten",
    subtitle: "Pusat Kota · Ruang Publik & Sentra UMKM Malam",
    coords: "7°42'18\"S 110°36'06\"E · BPS 3310",
  },
  {
    src: "/images/hero-klaten.webp",
    alt: "Kompleks Candi Prambanan, Kabupaten Klaten",
    title: "Kompleks Candi Prambanan",
    subtitle: "Prambanan · Warisan Dunia UNESCO & Penggerak Pariwisata",
    coords: "7°45'07\"S 110°29'29\"E · BPS 3310",
  },
] as const;

function HeroPhotoCarousel({ yearRangeLabel }: { yearRangeLabel: string }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const current = HERO_SLIDES[slideIdx];
  const goPrev = () =>
    setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const goNext = () =>
    setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);

  return (
    <div
      className="hud-frame text-[#005BAA] p-1.5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="hud-corners">
        <div className="clip-chamfer-lg relative aspect-[16/11] w-full overflow-hidden bg-[#071320] shadow-[0_28px_60px_-18px_rgba(7,19,32,0.38)] border border-slate-900/15 group">
          <AnimatePresence mode="wait">
            <motion.img
              key={current.src}
              src={current.src}
              alt={current.alt}
              initial={{ opacity: 0, x: 36, scale: 1.03 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -36, scale: 0.99 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full object-cover object-center"
            />
          </AnimatePresence>

          {/* Left / Right Slide Controls */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Foto sebelumnya"
            className="absolute left-3 top-1/2 -translate-y-1/2 z-20 size-9 rounded-full bg-[#071320]/65 hover:bg-[#005BAA] text-white backdrop-blur-xs border border-white/20 grid place-items-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Foto berikutnya"
            className="absolute right-3 top-1/2 -translate-y-1/2 z-20 size-9 rounded-full bg-[#071320]/65 hover:bg-[#005BAA] text-white backdrop-blur-xs border border-white/20 grid place-items-center transition-colors cursor-pointer"
          >
            <ChevronRight className="size-4" />
          </button>

          {/* Top-Right Slide Counter */}
          <div className="absolute top-3 right-3 z-20 px-2.5 py-1 rounded-md bg-[#071320]/70 backdrop-blur-xs border border-white/15 font-tech text-[11px] font-bold text-white tabular-nums">
            {slideIdx + 1} / {HERO_SLIDES.length}
          </div>

          {/* Bottom Caption & Indicator Dots */}
          <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#071320]/95 via-[#071320]/72 to-transparent px-5 sm:px-6 pt-16 pb-4 text-white space-y-2.5">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="font-tech text-[11px] text-emerald-300 font-bold">
                  {current.coords}
                </p>
                <p className="font-display text-lg sm:text-xl font-extrabold leading-tight mt-0.5 truncate">
                  {current.title}
                </p>
                <p className="text-xs text-slate-200 truncate">
                  {current.subtitle}
                </p>
              </div>
              <span className="font-tech text-xs font-bold px-2.5 py-1 rounded-md bg-[#F7941D] text-white shrink-0">
                {yearRangeLabel}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {HERO_SLIDES.map((s, i) => (
                <button
                  key={s.src}
                  type="button"
                  onClick={() => setSlideIdx(i)}
                  aria-label={`Tampilkan ${s.title}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === slideIdx
                      ? "w-8 bg-[#F7941D]"
                      : "w-2.5 bg-white/40 hover:bg-white/75"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShowcaseCard({
  title,
  count,
  img,
  desc,
  href,
  accent,
  idx,
}: {
  title: string;
  count: string;
  img: string;
  desc: string;
  href: string;
  accent: string;
  idx: number;
}) {
  const [spot, setSpot] = useState({ x: 180, y: 120, on: false });

  return (
    <motion.article
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: idx * 0.08, type: "spring", stiffness: 260, damping: 24 }}
      whileHover={{ y: -4 }}
      className="group flex flex-col justify-between"
    >
      <div>
        <Link href={href} className="block">
          <div
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setSpot({ x: e.clientX - r.left, y: e.clientY - r.top, on: true });
            }}
            onMouseLeave={() => setSpot((s) => ({ ...s, on: false }))}
            className="clip-chamfer-lg relative aspect-[16/11] w-full overflow-hidden bg-[#071320] border border-slate-900/15 shadow-[0_18px_38px_-16px_rgba(7,19,32,0.3)]"
          >
            {/* Interactive radial spotlight (personal_web ProjectsSection signature) */}
            <div
              className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-200"
              style={{
                opacity: spot.on ? 1 : 0,
                background: `radial-gradient(280px circle at ${spot.x}px ${spot.y}px, rgba(56,189,248,0.22), transparent 68%)`,
              }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img}
              alt={title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
            />
            <span
              className="absolute top-3 left-3 z-10 font-tech text-[11px] font-bold text-white px-2.5 py-1 rounded-md shadow-xs"
              style={{ backgroundColor: accent }}
            >
              {count}
            </span>
          </div>
        </Link>

        <h3 className="font-display text-2xl font-extrabold text-[#081421] mt-4">
          <Link href={href} className="hover:text-[#005BAA] transition-colors">
            {title}
          </Link>
        </h3>
        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{desc}</p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-200/80">
        <Link
          href={href}
          className="font-tech inline-flex items-center gap-1.5 text-xs font-bold text-[#005BAA] hover:text-[#F7941D] transition-colors"
        >
          <span>Buka di Peta LBS/GEOINT</span>
          <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </motion.article>
  );
}

export default function SoloRayaDashboard() {
  const [dataset, setDataset] = useState<DashboardDataset>(() =>
    getSyncDashboardInitial()
  );
  const [locations, setLocations] = useState<LokasiPotensi[]>(() =>
    getSyncLokasiInitial()
  );
  const [activeDomain, setActiveDomain] = useState<DomainIndikator>("kemiskinan");
  const [selectedIndikatorId, setSelectedIndikatorId] = useState<number>(1);
  const [selectedTahun, setSelectedTahun] = useState<number>(() => {
    const initial = getSyncDashboardInitial();
    const yrs = initial.nilaiIndikator.map((n) => n.tahun);
    return yrs.length > 0 ? Math.max(...yrs) : 2025;
  });
  const [selectedKode, setSelectedKode] = useState<string>(KLATEN_KODE_BPS);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    let retryTimer: number | null = null;

    const applyLatest = (dashData: DashboardDataset, lokList?: LokasiPotensi[]) => {
      if (!mounted) return;
      setDataset(dashData);
      if (lokList) setLocations(lokList);
      const years = dashData.nilaiIndikator.map((n) => n.tahun);
      if (years.length > 0) {
        const newest = Math.max(...years);
        setSelectedTahun((prev) => (newest > prev ? newest : prev));
      }
      if (dashData.bpsLiveMeta?.syncing) {
        retryTimer = window.setTimeout(() => {
          fetchDashboardDataset().then((fresh) => applyLatest(fresh));
        }, 3000);
      }
    };

    Promise.all([fetchDashboardDataset(), fetchLokasiDataset()]).then(
      ([dashData, lokData]) => applyLatest(dashData, lokData.lokasi)
    );

    return () => {
      mounted = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, []);

  const domainIndicators = useMemo(() => {
    if (!dataset) return [];
    return dataset.indikator.filter(
      (ind) => getIndicatorDomain(ind) === activeDomain
    );
  }, [dataset, activeDomain]);

  const activeIndikator = useMemo(() => {
    if (!dataset || dataset.indikator.length === 0) return null;
    const found = dataset.indikator.find((i) => i.id === selectedIndikatorId);
    if (found && getIndicatorDomain(found) === activeDomain) return found;
    return domainIndicators[0] ?? dataset.indikator[0];
  }, [dataset, selectedIndikatorId, activeDomain, domainIndicators]);

  const availableYears = useMemo(() => {
    if (!dataset || !activeIndikator) return [2021, 2022, 2023, 2024, 2025];
    const set = new Set(
      dataset.nilaiIndikator
        .filter((n) => n.id_indikator === activeIndikator.id)
        .map((n) => n.tahun)
    );
    const list = Array.from(set).sort((a, b) => a - b);
    return list.length > 0 ? list : [2021, 2022, 2023, 2024, 2025];
  }, [dataset, activeIndikator]);

  const activeTahun = availableYears.includes(selectedTahun)
    ? selectedTahun
    : availableYears[availableYears.length - 1];

  const comparisonRows = useMemo(() => {
    if (!dataset || !activeIndikator) return [];
    return buildComparisonRows(
      dataset.wilayah,
      dataset.nilaiIndikator,
      activeIndikator,
      activeTahun
    );
  }, [dataset, activeIndikator, activeTahun]);

  const kpi = useMemo(() => {
    if (!activeIndikator) return null;
    return buildKlatenKpi(
      comparisonRows,
      activeIndikator,
      activeTahun,
      dataset?.jatengBenchmark
    );
  }, [comparisonRows, activeIndikator, activeTahun, dataset]);

  const trendData = useMemo(() => {
    if (!dataset || !activeIndikator) return [];
    return buildTrendSeries(
      dataset.nilaiIndikator,
      activeIndikator,
      dataset.jatengBenchmark
    );
  }, [dataset, activeIndikator]);

  const quadrantPoints = useMemo(() => {
    if (!dataset) return [];
    return buildIpmPovertyQuadrant(
      dataset.wilayah,
      dataset.indikator,
      dataset.nilaiIndikator,
      activeTahun
    );
  }, [dataset, activeTahun]);

  const klatenScorecard = useMemo(() => {
    if (!dataset) return [];
    return buildKlatenScorecard(
      dataset.wilayah,
      dataset.indikator,
      dataset.nilaiIndikator,
      activeTahun
    );
  }, [dataset, activeTahun]);

  const lokasiSummary = useMemo(() => {
    const pariwisata = locations.filter((l) => l.kategori === "Pariwisata").length;
    const pasar = locations.filter((l) => l.kategori === "Pasar/Perdagangan").length;
    const umkm = locations.filter((l) => l.kategori === "Sentra UMKM/Industri").length;
    return { pariwisata, pasar, umkm, total: locations.length };
  }, [locations]);

  const handleDomainSelect = (domain: DomainIndikator) => {
    setActiveDomain(domain);
    if (!dataset) return;
    const first = dataset.indikator.find((i) => getIndicatorDomain(i) === domain);
    if (first) setSelectedIndikatorId(first.id);
  };

  if (!activeIndikator || !kpi) {
    return null;
  }

  const dec = getIndicatorDecimals(activeIndikator.kode_indikator);
  const yearRangeLabel =
    availableYears.length >= 2
      ? `${availableYears[0]}–${availableYears[availableYears.length - 1]}`
      : String(activeTahun);
  const featuredScorecard = klatenScorecard.filter((s) =>
    ["KEMISKINAN", "IPM", "UHH", "PDRB", "TPT", "UMK"].includes(
      s.indikator.kode_indikator
    )
  );
  const ipmQuick = klatenScorecard.find(
    (s) => s.indikator.kode_indikator === "IPM"
  );
  const povQuick = klatenScorecard.find(
    (s) => s.indikator.kode_indikator === "KEMISKINAN"
  );

  return (
    <div className="w-full">
      <div className={reportModalOpen ? "no-print" : undefined}>
      {/* =================================================================== */}
      {/* 1. EDITORIAL HERO WITH WAYANG GUNUNGAN & BATIK KAWUNG HERITAGE      */}
      {/* =================================================================== */}
      <section className="canvas-paper relative flex min-h-[82dvh] flex-col justify-between overflow-hidden pt-24">
        <SectionKlatenHud theme="light" />

        <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          {/* Left Display Column */}
          <div className="lg:col-span-6 space-y-5">
            <motion.div
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: "spring", stiffness: 280, damping: 24 }}
              className="flex items-center gap-2.5"
            >
              <span className="flex h-4 w-1.5 flex-col overflow-hidden rounded-full">
                <span className="flex-1 bg-[#005BAA]" />
                <span className="flex-1 bg-[#68B92E]" />
                <span className="flex-1 bg-[#F7941D]" />
              </span>
              <span className="font-tech text-xs font-bold text-[#005BAA]">
                BPS Kabupaten Klaten · Bagian IPDS
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.05 }}
              className="font-display text-5xl sm:text-6xl lg:text-[66px] font-extrabold leading-[0.94] text-[#081421] text-balance"
            >
              Ekonomi Klaten &amp;{" "}
              <span className="text-[#005BAA]">Solo Raya.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.1 }}
              className="text-base sm:text-lg text-slate-700 leading-relaxed max-w-lg text-pretty"
            >
              Observatorium{" "}
              <strong className="text-[#081421] font-bold">
                {dataset.indikator.length} indikator resmi BPS ({yearRangeLabel})
              </strong>{" "}
              lintas 7 kabupaten/kota Solo Raya terhubung dengan WebGIS{" "}
              <strong className="text-[#081421] font-bold">
                LBS &amp; GEOINT 26 kecamatan Klaten
              </strong>
              .
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.15 }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <motion.a
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                href="#observatory"
                className="clip-chamfer-btn font-tech inline-flex items-center gap-2 bg-[#005BAA] hover:bg-[#0F3D6E] px-6 py-3.5 text-xs font-bold text-white shadow-sm transition-colors"
              >
                <span>Buka Observatorium</span>
                <ArrowDown className="size-4" />
              </motion.a>

              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/peta-klaten"
                  className="clip-chamfer-btn font-tech inline-flex items-center gap-2 border-2 border-[#081421] bg-white/90 hover:bg-[#68B92E] hover:border-[#68B92E] hover:text-white px-6 py-3 text-xs font-bold text-[#081421] transition-colors"
                >
                  <MapPinned className="size-4" />
                  <span>WebGIS 26 Kecamatan</span>
                  <ArrowUpRight className="size-4" />
                </Link>
              </motion.div>
            </motion.div>

            {/* Quick Live Klaten Snapshot Chips */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.2 }}
              className="grid grid-cols-3 gap-2.5 pt-2 max-w-lg"
            >
              <div className="rounded-xl bg-white/85 backdrop-blur-xs border border-slate-900/10 px-3 py-2.5 shadow-2xs">
                <p className="font-tech text-[10px] font-bold text-slate-500">
                  IPM Klaten {activeTahun}
                </p>
                <p className="font-tech text-base font-extrabold text-[#005BAA] tabular-nums mt-0.5">
                  {ipmQuick?.nilaiKlaten !== null && ipmQuick?.nilaiKlaten !== undefined
                    ? formatAngka(ipmQuick.nilaiKlaten, 2)
                    : "—"}
                  {ipmQuick?.peringkat && (
                    <span className="ml-1 text-[10px] font-bold text-emerald-700">
                      #{ipmQuick.peringkat}/7
                    </span>
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-white/85 backdrop-blur-xs border border-slate-900/10 px-3 py-2.5 shadow-2xs">
                <p className="font-tech text-[10px] font-bold text-slate-500">
                  Kemiskinan {activeTahun}
                </p>
                <p className="font-tech text-base font-extrabold text-rose-600 tabular-nums mt-0.5">
                  {povQuick?.nilaiKlaten !== null && povQuick?.nilaiKlaten !== undefined
                    ? `${formatAngka(povQuick.nilaiKlaten, 2)}%`
                    : "—"}
                </p>
              </div>

              <Link
                href="/peta-klaten"
                className="rounded-xl bg-white/85 hover:bg-sky-50/90 backdrop-blur-xs border border-slate-900/10 px-3 py-2.5 shadow-2xs transition-colors"
              >
                <p className="font-tech text-[10px] font-bold text-slate-500">
                  Titik WebGIS
                </p>
                <p className="font-tech text-base font-extrabold text-[#16A34A] tabular-nums mt-0.5">
                  {lokasiSummary.total}
                  <span className="ml-1 text-[10px] font-bold text-slate-500">
                    /26 Kec
                  </span>
                </p>
              </Link>
            </motion.div>
          </div>

          {/* Right Framed Auto-Sliding Klaten Landmark Carousel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 24, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <HeroPhotoCarousel yearRangeLabel={yearRangeLabel} />
          </motion.div>
        </div>

        {/* Bottom 4-Column Architectural Ticker Bar */}
        <div className="relative z-10 font-tech grid grid-cols-2 md:grid-cols-4 border-t border-slate-900/15 bg-white/88 backdrop-blur-sm text-xs font-bold text-[#081421]">
          <div className="flex items-center justify-between border-r border-b md:border-b-0 border-slate-900/10 px-6 py-3.5">
            <span className="text-slate-500 font-medium">Cakupan</span>
            <span className="tabular-nums text-[#005BAA]">7 Kab/Kota</span>
          </div>
          <div className="flex items-center justify-between border-b md:border-b-0 md:border-r border-slate-900/10 px-6 py-3.5">
            <span className="text-slate-500 font-medium">Data Resmi</span>
            <span className="tabular-nums text-[#16A34A]">
              {dataset.indikator.length} Indikator BPS
            </span>
          </div>
          <div className="flex items-center justify-between border-r border-slate-900/10 px-6 py-3.5">
            <span className="text-slate-500 font-medium">WebGIS Klaten</span>
            <span className="tabular-nums text-[#EA580C]">
              26 Kec · {lokasiSummary.total} Titik
            </span>
          </div>
          <a
            href="#observatory"
            className="flex items-center justify-between px-6 py-3.5 hover:bg-[#005BAA] hover:text-white transition-colors"
          >
            <span>Eksplorasi Data</span>
            <ArrowDown className="size-3.5" />
          </a>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2. DARK OBSERVATORY WITH KLATEN DARK PATTERN & SEMANTIC RED/GREEN   */}
      {/* =================================================================== */}
      <section
        id="observatory"
        className="canvas-ink relative overflow-hidden py-20 sm:py-24 scroll-mt-12"
      >
        <SectionKlatenHud theme="dark" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-9">
          {/* Header + Domain Tabs + Year Switcher */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2">
              {dataset.bpsLiveMeta?.active && (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-tech text-[11px] font-bold">
                  <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>
                    Auto-Sync Web API BPS RI Aktif · Data s.d.{" "}
                    {dataset.bpsLiveMeta.latestYear ?? activeTahun}
                  </span>
                </div>
              )}
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white leading-none">
                Solo Raya{" "}
                <span className="text-[#68B92E] tabular-nums">
                  {activeTahun}
                </span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-white/[0.06] border border-white/12 p-1">
                {DOMAIN_META.map((dom) => {
                  const active = dom.key === activeDomain;
                  return (
                    <button
                      key={dom.key}
                      type="button"
                      onClick={() => handleDomainSelect(dom.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-tech font-bold transition-colors cursor-pointer ${
                        active
                          ? "bg-[#005BAA] text-white shadow-xs"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {dom.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-0.5 rounded-xl bg-white/[0.06] border border-white/12 p-1">
                {availableYears.map((yr) => {
                  const active = yr === activeTahun;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedTahun(yr)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-tech font-bold tabular-nums transition-colors cursor-pointer ${
                        active
                          ? "bg-[#F7941D] text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sub-Indicator Strip + Metadata & Print Executive PDF Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
            <div className="flex flex-wrap items-center gap-2">
              {domainIndicators.map((ind) => {
                const active = ind.id === activeIndikator.id;
                return (
                  <button
                    key={ind.id}
                    type="button"
                    onClick={() => setSelectedIndikatorId(ind.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      active
                        ? "bg-white text-[#071320] border-white shadow-xs"
                        : "bg-white/[0.03] text-slate-300 border-white/15 hover:border-white/40 hover:text-white"
                    }`}
                  >
                    {getIndicatorShortLabel(ind)}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMetaModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 text-sky-200 hover:text-white font-tech text-xs font-bold transition-colors cursor-pointer"
              >
                <Info className="size-3.5" />
                <span>Metodologi BPS</span>
              </button>
              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#68B92E]/20 hover:bg-[#68B92E]/35 border border-[#68B92E]/45 text-emerald-200 hover:text-white font-tech text-xs font-bold transition-colors cursor-pointer"
              >
                <Printer className="size-3.5" />
                <span>Cetak Ringkasan PDF</span>
              </button>
            </div>
          </div>

          {/* 4 HUD-Framed Animated Semantic KPI Cards */}
          <motion.div
            key={`${activeIndikator.id}-${activeTahun}`}
            initial={{ opacity: 0.7, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5"
          >
              {/* KPI 1: Nilai Klaten */}
              <div className="hud-frame text-[#38BDF8]">
                <div className="hud-corners bg-white/[0.04] border border-white/10 p-4 sm:p-5">
                  <p className="font-tech text-xs text-slate-400">
                    Kabupaten Klaten
                  </p>
                  <p className="font-display text-3xl sm:text-4xl font-extrabold text-white mt-1.5 tabular-nums">
                    {formatNilaiDenganSatuan(
                      kpi.nilaiKlaten,
                      activeIndikator.satuan,
                      activeIndikator.kode_indikator
                    )}
                  </p>
                </div>
              </div>

              {/* KPI 2: YoY Semantic Green / Bold Red */}
              <div
                className={`hud-frame ${
                  kpi.yoyMembaik === false
                    ? "text-rose-500"
                    : kpi.yoyMembaik === true
                    ? "text-[#68B92E]"
                    : "text-slate-400"
                }`}
              >
                <div className="hud-corners bg-white/[0.04] border border-white/10 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-tech text-xs text-slate-400">
                      YoY {activeTahun - 1}–{activeTahun}
                    </p>
                    {kpi.yoyMembaik !== null && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-tech font-bold ${
                          kpi.yoyMembaik
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/25 text-rose-300"
                        }`}
                      >
                        {kpi.yoyMembaik ? (
                          <TrendingUp className="size-3" />
                        ) : (
                          <TrendingDown className="size-3" />
                        )}
                        {kpi.yoyMembaik ? "Membaik" : "Menurun"}
                      </span>
                    )}
                  </div>
                  <p
                    className={`font-display text-3xl sm:text-4xl font-extrabold mt-1.5 tabular-nums ${
                      kpi.selisihYoY === null
                        ? "text-slate-500"
                        : kpi.yoyMembaik
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {kpi.selisihYoY !== null
                      ? `${kpi.selisihYoY > 0 ? "+" : ""}${formatAngka(
                          kpi.selisihYoY,
                          dec
                        )}`
                      : "—"}
                  </p>
                </div>
              </div>

              {/* KPI 3: Peringkat Solo Raya */}
              <div className="hud-frame text-[#F7941D]">
                <div className="hud-corners bg-white/[0.04] border border-white/10 p-4 sm:p-5">
                  <p className="font-tech text-xs text-slate-400">
                    Peringkat Solo Raya
                  </p>
                  <p className="font-display text-3xl sm:text-4xl font-extrabold text-white mt-1.5 tabular-nums">
                    <span
                      className={
                        kpi.peringkatKlaten && kpi.peringkatKlaten <= 3
                          ? "text-[#68B92E]"
                          : kpi.peringkatKlaten && kpi.peringkatKlaten >= 6
                          ? "text-rose-400"
                          : "text-[#F7941D]"
                      }
                    >
                      #{kpi.peringkatKlaten ?? "—"}
                    </span>
                    <span className="text-lg font-medium text-slate-500 ml-1">
                      / 7
                    </span>
                  </p>
                </div>
              </div>

              {/* KPI 4: Rerata Solo Raya + Jateng */}
              <div className="hud-frame text-[#68B92E]">
                <div className="hud-corners bg-white/[0.04] border border-white/10 p-4 sm:p-5">
                  <p className="font-tech text-xs text-slate-400 truncate">
                    Rerata Solo Raya
                    {kpi.nilaiJateng !== null
                      ? ` · Jateng ${formatAngka(kpi.nilaiJateng, dec)}`
                      : ""}
                  </p>
                  <p className="font-display text-3xl sm:text-4xl font-extrabold text-sky-300 mt-1.5 tabular-nums">
                    {formatNilaiDenganSatuan(
                      kpi.rataRataSoloRaya,
                      activeIndikator.satuan,
                      activeIndikator.kode_indikator
                    )}
                  </p>
                </div>
              </div>
          </motion.div>

          {/* 12-Col Native Leaflet Map (7) + Animated Semantic Ranked Bars (5) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7">
              <SoloRayaChoroplethMap
                rows={comparisonRows}
                indikator={activeIndikator}
                tahun={activeTahun}
                selectedKode={selectedKode}
                onSelectKode={setSelectedKode}
              />
            </div>

            <div className="lg:col-span-5 hud-frame text-sky-400">
              <div className="hud-corners rounded-xl bg-white/[0.04] border border-white/12 p-5 h-full">
                <RankedBarList
                  rows={comparisonRows}
                  indikator={activeIndikator}
                  rataRataSoloRaya={kpi.rataRataSoloRaya}
                  selectedKode={selectedKode}
                  onSelectKode={setSelectedKode}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 3 & 4. UNIFIED SEAMLESS KLATEN PAPER CANVAS (ANALYTICS + WEBGIS)    */}
      {/* =================================================================== */}
      <div className="canvas-paper relative overflow-hidden">
        <SectionKlatenHud theme="light" />

        {/* 3. Editorial Analytics */}
        <section className="relative z-10 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Editorial Headline Takeaway */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-900/12 pb-7">
            <div className="space-y-2 max-w-3xl">
              <p className="font-tech text-xs font-bold text-[#005BAA]">
                {activeIndikator.nama_indikator}
              </p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#081421] leading-snug text-balance">
                {kpi.smartInsight}
              </p>
            </div>

            <Link
              href="/data"
              className="clip-chamfer-btn font-tech inline-flex items-center gap-2 bg-[#081421] hover:bg-[#005BAA] px-5 py-3 text-xs font-bold text-white transition-colors shrink-0 self-start lg:self-auto"
            >
              <SlidersHorizontal className="size-3.5" />
              <span>Banding 2 Wilayah &amp; Tabel Lengkap</span>
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          {/* Row 1 (Paired Side-by-Side): 5-Year Trend Chart (7) + Interactive 6-Key Indicators Selector (5) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7">
              <CleanTrendChart
                trendData={trendData}
                indikator={activeIndikator}
              />
            </div>

            <div className="lg:col-span-5 hud-frame text-[#005BAA]">
              <div className="hud-corners bg-white/95 backdrop-blur-xs border border-slate-900/10 p-6 h-full flex flex-col justify-between shadow-xs">
                <div className="mb-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-extrabold text-[#081421]">
                      Ringkasan 6 Indikator Utama
                    </h3>
                    <Link
                      href="/data"
                      className="font-tech text-xs font-bold text-[#005BAA] hover:underline shrink-0"
                    >
                      Lihat 14 →
                    </Link>
                  </div>
                  <p className="font-tech text-[11px] text-slate-500 mt-0.5">
                    Klik indikator untuk mengganti grafik tren di samping
                  </p>
                </div>

                <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-center">
                  {featuredScorecard.map((item) => {
                    const active = item.indikator.id === activeIndikator.id;
                    const itemDec = getIndicatorDecimals(
                      item.indikator.kode_indikator
                    );
                    return (
                      <button
                        key={item.indikator.id}
                        type="button"
                        onClick={() => {
                          setActiveDomain(getIndicatorDomain(item.indikator));
                          setSelectedIndikatorId(item.indikator.id);
                        }}
                        className={`w-full py-2.5 px-3 -mx-1 rounded-lg flex items-center justify-between gap-2 text-left transition-all cursor-pointer border-l-4 ${
                          active
                            ? "bg-sky-50/90 border-l-[#005BAA]"
                            : "border-l-transparent hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className={`text-sm truncate ${
                            active
                              ? "font-bold text-[#005BAA]"
                              : "font-semibold text-slate-700"
                          }`}
                        >
                          {getIndicatorShortLabel(item.indikator)}
                        </span>

                        <div className="flex items-center gap-2 font-tech tabular-nums shrink-0">
                          {item.selisihYoY !== null && (
                            <span
                              className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                                item.yoyMembaik
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {item.selisihYoY > 0 ? "+" : ""}
                              {formatAngka(item.selisihYoY, itemDec)}
                            </span>
                          )}
                          <span className="text-sm font-extrabold text-[#081421]">
                            {formatNilaiDenganSatuan(
                              item.nilaiKlaten,
                              item.indikator.satuan,
                              item.indikator.kode_indikator
                            )}
                          </span>
                          <span
                            className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${
                              item.peringkat && item.peringkat <= 3
                                ? "bg-emerald-100 text-emerald-800"
                                : item.peringkat && item.peringkat >= 6
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            #{item.peringkat ?? "—"}/7
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Struktur Ekonomi Klaten (6) + Kuadran IPM × Kemiskinan (6) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-6">
              <PdrbSectorCard
                sectors={dataset.pdrbSektor ?? KLATEN_PDRB_SEKTOR}
              />
            </div>
            <div className="lg:col-span-6">
              <IpmPovertyQuadrantCard
                points={quadrantPoints}
                tahun={activeTahun}
              />
            </div>
          </div>
          </div>
        </section>

        {/* 4. 3-Column Interactive Spotlight Showcase (Seamless Flow — Zero Cut) */}
        <section className="relative z-10 pt-2 pb-20 sm:pb-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-6">
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-[#081421] leading-tight text-balance">
              Ruang Ekonomi{" "}
              <span className="text-[#005BAA]">26 Kecamatan.</span>
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/peta-klaten"
                className="clip-chamfer-btn font-tech inline-flex items-center gap-2 bg-[#005BAA] hover:bg-[#0F3D6E] px-5 py-3 text-xs font-bold text-white transition-colors"
              >
                <span>Mode Eksplorasi (LBS)</span>
                <ArrowUpRight className="size-4" />
              </Link>
              <Link
                href="/peta-klaten?mode=geoint"
                className="clip-chamfer-btn font-tech inline-flex items-center gap-2 bg-[#68B92E] hover:bg-emerald-700 px-5 py-3 text-xs font-bold text-white transition-colors"
              >
                <span>Mode Spasial (GEOINT)</span>
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <ShowcaseCard
              idx={0}
              title="Pariwisata"
              count={`PW · ${lokasiSummary.pariwisata} Destinasi`}
              img="/images/cat-pariwisata.webp"
              desc="Candi Prambanan, Plaosan, Umbul Ponggok, OMAC Cokro, Rowo Jombor, hingga lereng Merapi."
              href="/peta-klaten?kategori=Pariwisata"
              accent="#16A34A"
            />
            <ShowcaseCard
              idx={1}
              title="Pasar Rakyat"
              count={`PS · ${lokasiSummary.pasar} Lokasi`}
              img="/images/cat-pasar.webp"
              desc="Pasar Gedhe Klaten, Delanggu, Pedan, Prambanan, Jatinom, Cawas, dan jaringan pasar kecamatan."
              href="/peta-klaten?kategori=Pasar/Perdagangan"
              accent="#005BAA"
            />
            <ShowcaseCard
              idx={2}
              title="Sentra UMKM"
              count={`UM · ${lokasiSummary.umkm} Klaster`}
              img="/images/cat-umkm.webp"
              desc="Tenun Lurik Pedan, Gerabah & Batik Bayat, Cor Logam Ceper, Konveksi Wedi, dan Payung Juwiring."
              href="/peta-klaten?kategori=Sentra UMKM/Industri"
              accent="#EA580C"
            />
          </div>
          </div>
        </section>
      </div>
      </div>

      {/* BPS Official Methodology Metadata Modal */}
      <IndicatorMetadataModal
        open={metaModalOpen}
        indikator={activeIndikator}
        onClose={() => setMetaModalOpen(false)}
      />

      {/* Print-Ready A4 Executive Brief Modal */}
      <ExecutiveReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        activeIndikator={activeIndikator}
        activeTahun={activeTahun}
        kpi={kpi}
        comparisonRows={comparisonRows}
        scorecard={featuredScorecard}
        pdrbSektor={dataset.pdrbSektor ?? KLATEN_PDRB_SEKTOR}
        lokasiSummary={lokasiSummary}
        bpsLiveMeta={dataset.bpsLiveMeta}
      />
    </div>
  );
}
