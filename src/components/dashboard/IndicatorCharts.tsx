"use client";

import { motion } from "framer-motion";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceLine,
  Cell,
  LabelList,
} from "recharts";
import type { Indikator, PdrbSektorItem } from "@/types/database";
import {
  formatAngka,
  formatNilaiDenganSatuan,
  getIndicatorDecimals,
  getIndicatorShortLabel,
  isChangeFavorable,
  type QuadrantPoint,
  type RegionComparisonRow,
  type TrendPoint,
} from "@/lib/analytics";

/* ============================================================================
   1. ANIMATED RANKED BAR LIST (High-Contrast Red/Green YoY Semantic Pills)
   ============================================================================ */
interface RankedBarListProps {
  rows: RegionComparisonRow[];
  indikator: Indikator;
  rataRataSoloRaya: number | null;
  selectedKode: string;
  onSelectKode: (kode: string) => void;
}

export function RankedBarList({
  rows,
  indikator,
  rataRataSoloRaya,
  selectedKode,
  onSelectKode,
}: RankedBarListProps) {
  const dec = getIndicatorDecimals(indikator.kode_indikator);
  const validVals = rows
    .map((r) => r.nilai)
    .filter((v): v is number => v !== null);
  const maxVal = validVals.length > 0 ? Math.max(...validVals) : 1;
  const minVal = validVals.length > 0 ? Math.min(...validVals) : 0;
  const useOffsetFloor = minVal > 0 && maxVal / minVal < 1.35;
  const baseFloor = useOffsetFloor ? minVal * 0.94 : 0;
  const span = Math.max(0.001, maxVal - baseFloor);

  const avgPct =
    rataRataSoloRaya !== null
      ? Math.min(100, Math.max(4, ((rataRataSoloRaya - baseFloor) / span) * 100))
      : null;

  return (
    <div className="flex flex-col justify-between h-full space-y-3">
      <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-white/10">
        <h3 className="font-display text-lg font-bold text-white">
          Peringkat Solo Raya
        </h3>
        {rataRataSoloRaya !== null && (
          <span className="font-tech text-xs font-bold text-[#F7941D] tabular-nums">
            Rerata{" "}
            {formatNilaiDenganSatuan(
              rataRataSoloRaya,
              indikator.satuan,
              indikator.kode_indikator
            )}
          </span>
        )}
      </div>

      <div className="relative space-y-2 flex-1 flex flex-col justify-center">
        {rows.map((row) => {
          const val = row.nilai ?? 0;
          const pct = Math.min(100, Math.max(6, ((val - baseFloor) / span) * 100));
          const isSelected = row.kode_bps === selectedKode;
          const yoyGood =
            row.selisihYoY !== null
              ? isChangeFavorable(row.selisihYoY, indikator.arah_ideal)
              : null;

          return (
            <button
              key={row.kode_bps}
              type="button"
              onClick={() => onSelectKode(row.kode_bps)}
              className={`w-full text-left rounded-xl px-3 py-2.5 transition-all duration-150 cursor-pointer ${
                isSelected
                  ? "bg-white/12 ring-1 ring-[#F7941D]"
                  : row.isKlaten
                  ? "bg-[#005BAA]/28 hover:bg-[#005BAA]/38"
                  : "hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`font-tech text-[11px] font-bold px-1.5 py-0.5 rounded ${
                      row.peringkat === 1
                        ? "bg-[#68B92E]/25 text-[#86EFAC]"
                        : row.peringkat === 7
                        ? "bg-rose-500/25 text-rose-300"
                        : row.isKlaten
                        ? "bg-[#005BAA] text-white"
                        : "text-slate-400"
                    }`}
                  >
                    #{row.peringkat ?? "—"}
                  </span>
                  <span
                    className={`truncate ${
                      row.isKlaten
                        ? "font-bold text-white"
                        : "font-medium text-slate-200"
                    }`}
                  >
                    {row.nama_singkat}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0 font-tech tabular-nums">
                  {row.selisihYoY !== null && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        yoyGood
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-rose-500/25 text-rose-300"
                      }`}
                    >
                      {row.selisihYoY > 0 ? "▲ +" : row.selisihYoY < 0 ? "▼ " : ""}
                      {formatAngka(row.selisihYoY, dec)}
                    </span>
                  )}
                  <span
                    className={`text-sm font-extrabold ${
                      row.isKlaten ? "text-[#68B92E]" : "text-white"
                    }`}
                  >
                    {formatNilaiDenganSatuan(
                      row.nilai,
                      indikator.satuan,
                      indikator.kode_indikator
                    )}
                  </span>
                </div>
              </div>

              <div className="relative h-2 w-full rounded-full bg-white/10 overflow-visible">
                <motion.div
                  initial={false}
                  animate={{ width: `${pct}%` }}
                  transition={{ type: "spring", stiffness: 260, damping: 28 }}
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: row.isKlaten
                      ? "#68B92E"
                      : isSelected
                      ? "#F7941D"
                      : "#38BDF8",
                  }}
                />
                {avgPct !== null && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -bottom-0.5 w-[2px] bg-[#F7941D] rounded-full"
                    style={{ left: `${avgPct}%` }}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   2. CLEAN 5-YEAR TREND CHART (Official BPS Tri-Color Lines)
   ============================================================================ */
export function CleanTrendChart({
  trendData,
  indikator,
}: {
  trendData: TrendPoint[];
  indikator: Indikator;
}) {
  const dec = getIndicatorDecimals(indikator.kode_indikator);
  const firstYear = trendData[0]?.tahun ?? 2021;
  const lastYear = trendData[trendData.length - 1]?.tahun ?? 2025;
  const klatenPoints = trendData.filter((t) => t.klaten !== null);
  const multiYearDelta =
    klatenPoints.length >= 2
      ? Number(
          (
            (klatenPoints[klatenPoints.length - 1].klaten as number) -
            (klatenPoints[0].klaten as number)
          ).toFixed(dec)
        )
      : null;
  const multiYearGood =
    multiYearDelta !== null
      ? isChangeFavorable(multiYearDelta, indikator.arah_ideal)
      : null;

  return (
    <div className="hud-frame text-[#005BAA] h-full">
      <div className="hud-corners bg-white/95 backdrop-blur-xs border border-slate-900/10 p-6 h-full flex flex-col justify-between shadow-xs">
        <div className="space-y-2.5 mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-extrabold text-[#081421]">
                Tren {firstYear}–{lastYear}
              </h3>
              <span className="px-2.5 py-0.5 rounded-md bg-[#005BAA]/10 border border-[#005BAA]/20 text-[#005BAA] font-tech text-xs font-bold">
                {getIndicatorShortLabel(indikator)} ({indikator.satuan})
              </span>
            </div>

            {multiYearDelta !== null && (
              <span
                className={`font-tech text-xs font-extrabold px-2.5 py-0.5 rounded-md border tabular-nums ${
                  multiYearGood
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}
              >
                {firstYear}→{lastYear}: {multiYearDelta > 0 ? "+" : ""}
                {formatAngka(multiYearDelta, dec)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-tech font-bold text-slate-600">
            <span className="text-slate-500 font-medium">
              {indikator.nama_indikator}
            </span>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[3px] w-3.5 bg-[#005BAA] rounded-full inline-block" />
                Klaten
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 border-t-2 border-dashed border-[#68B92E] inline-block" />
                Solo Raya
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 border-t-2 border-dotted border-[#F7941D] inline-block" />
                Jateng
              </span>
            </div>
          </div>
        </div>

        <div className="h-[268px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={trendData}
              margin={{ top: 10, right: 14, left: -12, bottom: 2 }}
            >
              <CartesianGrid
                stroke="#E2E8F0"
                strokeDasharray="2 4"
                vertical={false}
              />
              <XAxis
                dataKey="tahun"
                tick={{ fontSize: 12, fill: "#475569", fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
                domain={["auto", "auto"]}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid #CBD5E1",
                  boxShadow: "0 10px 24px rgba(8,20,33,0.12)",
                  fontSize: 12,
                }}
                formatter={(value: number, name: string) => [
                  formatNilaiDenganSatuan(
                    value,
                    indikator.satuan,
                    indikator.kode_indikator
                  ),
                  name,
                ]}
              />
              <Line
                type="monotone"
                dataKey="klaten"
                name="Kab. Klaten"
                stroke="#005BAA"
                strokeWidth={3.2}
                dot={{ r: 4.5, fill: "#005BAA", stroke: "#fff", strokeWidth: 2 }}
                activeDot={{ r: 7 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="rataRataSoloRaya"
                name="Solo Raya"
                stroke="#68B92E"
                strokeWidth={2.4}
                strokeDasharray="5 4"
                dot={{ r: 3.5, fill: "#68B92E", strokeWidth: 0 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="jateng"
                name="Jawa Tengah"
                stroke="#F7941D"
                strokeWidth={2}
                strokeDasharray="2 3"
                dot={false}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. STRUKTUR SEKTOR PDRB KABUPATEN KLATEN (Animated Proportion Bars)
   ============================================================================ */
export function PdrbSectorCard({ sectors }: { sectors: PdrbSektorItem[] }) {
  return (
    <div className="hud-frame text-[#68B92E] h-full">
      <div className="hud-corners bg-white/95 backdrop-blur-xs border border-slate-900/10 p-6 h-full flex flex-col justify-between shadow-xs">
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <h3 className="font-display text-lg font-extrabold text-[#081421]">
            Struktur Ekonomi Klaten
          </h3>
          <span className="font-tech text-[11px] font-bold text-[#005BAA]">
            PDRB ADHB (%)
          </span>
        </div>

        {/* Animated Stacked Overview Bar */}
        <div className="h-3.5 w-full rounded-full overflow-hidden flex gap-0.5 mb-5 bg-slate-100">
          {sectors.map((s) => (
            <motion.div
              key={s.kode}
              initial={{ width: 0 }}
              whileInView={{ width: `${s.persen}%` }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              title={`${s.sektor}: ${formatAngka(s.persen, 2)}%`}
              style={{ backgroundColor: s.warna }}
              className="h-full"
            />
          ))}
        </div>

        <div className="space-y-2 flex-1">
          {sectors.map((s) => (
            <div key={s.kode} className="space-y-1">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="size-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: s.warna }}
                  />
                  <span className="text-slate-700 font-semibold truncate">
                    {s.sektor}
                  </span>
                </span>
                <span className="font-tech font-bold text-[#081421] tabular-nums shrink-0">
                  {formatAngka(s.persen, 2)}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: `${Math.min(100, s.persen * 2.4)}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.55, ease: "easeOut" }}
                  style={{ backgroundColor: s.warna }}
                  className="h-full rounded-full"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. SCATTER KUADRAN SOLO RAYA (IPM × Kemiskinan)
   ============================================================================ */
interface QuadrantLabelProps {
  x?: number | string;
  y?: number | string;
  index?: number;
  points: QuadrantPoint[];
}

function renderQuadrantLabel({ x, y, index, points }: QuadrantLabelProps) {
  if (index === undefined || x === undefined || y === undefined) return null;
  const pt = points[index];
  if (!pt) return null;

  const cx = Number(x);
  const cy = Number(y);
  if (Number.isNaN(cx) || Number.isNaN(cy)) return null;

  // Offset label position cleanly so adjacent points (Boyolali, Karanganyar) & right edge (Surakarta) never collide
  const isRightEdge = pt.kode_bps === "3372";
  const placeBelow = pt.kode_bps === "3309" || pt.kode_bps === "3313";
  const labelY = pt.isKlaten ? cy - 16 : placeBelow ? cy + 19 : cy - 11;
  const textAnchor = isRightEdge ? "end" : "middle";
  const labelX = isRightEdge ? cx + 8 : cx;

  if (pt.isKlaten) {
    return (
      <g pointerEvents="none">
        <rect
          x={cx - 32}
          y={labelY - 12}
          width={64}
          height={17}
          rx={5}
          fill="#DC2626"
          stroke="none"
        />
        <text
          x={cx}
          y={labelY}
          textAnchor="middle"
          fill="#FFFFFF"
          stroke="none"
          fontSize={10}
          fontWeight={800}
        >
          {pt.nama}
        </text>
      </g>
    );
  }

  return (
    <text
      x={labelX}
      y={labelY}
      textAnchor={textAnchor}
      fill="#1E293B"
      stroke="none"
      fontSize={10.5}
      fontWeight={700}
      pointerEvents="none"
    >
      {pt.nama}
    </text>
  );
}

export function IpmPovertyQuadrantCard({
  points,
  tahun,
}: {
  points: QuadrantPoint[];
  tahun: number;
}) {
  if (points.length === 0) return null;

  const avgIpm = Number(
    (points.reduce((s, p) => s + p.ipm, 0) / points.length).toFixed(2)
  );
  const avgPov = Number(
    (points.reduce((s, p) => s + p.kemiskinan, 0) / points.length).toFixed(2)
  );

  return (
    <div className="hud-frame text-[#F7941D] h-full">
      <div className="hud-corners bg-white/95 backdrop-blur-xs border border-slate-900/10 p-6 h-full flex flex-col justify-between shadow-xs">
        <div className="mb-3 space-y-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-extrabold text-[#081421]">
              Kuadran IPM × Kemiskinan
            </h3>
            <span className="font-tech text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 tabular-nums">
              Tahun {tahun}
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            Peta posisi 7 wilayah Solo Raya pada 2 indikator kunci (IPM &amp; Kemiskinan) — tetap, hanya berubah saat tahun berganti.
          </p>
        </div>

        <div className="h-[285px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 28, right: 24, left: -10, bottom: 8 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="2 4" />
              <XAxis
                type="number"
                dataKey="ipm"
                name="IPM"
                domain={["dataMin - 1.4", "dataMax + 1.4"]}
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="number"
                dataKey="kemiskinan"
                name="Kemiskinan"
                unit="%"
                domain={["dataMin - 1", "dataMax + 1.2"]}
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
              />
              <ZAxis range={[130, 220]} />
              <ReferenceLine x={avgIpm} stroke="#94A3B8" strokeDasharray="3 3" />
              <ReferenceLine y={avgPov} stroke="#94A3B8" strokeDasharray="3 3" />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload as QuadrantPoint;
                  return (
                    <div className="bg-white border border-slate-200 rounded-xl shadow-md px-3 py-2 text-xs">
                      <p className="font-bold text-[#081421]">{d.nama}</p>
                      <p className="text-slate-600 mt-1 font-tech tabular-nums">
                        IPM:{" "}
                        <strong className="text-[#005BAA]">
                          {formatAngka(d.ipm, 2)}
                        </strong>{" "}
                        · Miskin:{" "}
                        <strong className="text-rose-600">
                          {formatAngka(d.kemiskinan, 2)}%
                        </strong>
                      </p>
                    </div>
                  );
                }}
              />
              <Scatter data={points} isAnimationActive={false}>
                {points.map((pt) => (
                  <Cell
                    key={pt.kode_bps}
                    fill={pt.isKlaten ? "#DC2626" : "#005BAA"}
                    fillOpacity={pt.isKlaten ? 1 : 0.85}
                    stroke={pt.isKlaten ? "#F7941D" : "#FFFFFF"}
                    strokeWidth={pt.isKlaten ? 2.5 : 1.5}
                  />
                ))}
                <LabelList
                  dataKey="nama"
                  content={(props) =>
                    renderQuadrantLabel({
                      x: props.x,
                      y: props.y,
                      index: props.index,
                      points,
                    })
                  }
                />
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-tech text-slate-500 pt-2 border-t border-slate-100">
          <span>X: IPM · Y: Kemiskinan (%) · Garis putus: rerata Solo Raya</span>
          <div className="flex items-center gap-3">
            <span className="text-emerald-700 font-semibold">
              ↘ Ideal (IPM tinggi, miskin rendah)
            </span>
            <span className="font-bold text-rose-600">● Kab. Klaten</span>
          </div>
        </div>
      </div>
    </div>
  );
}
