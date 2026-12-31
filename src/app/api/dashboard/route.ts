import { NextRequest, NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import {
  JATENG_BENCHMARK,
  KLATEN_PDRB_SEKTOR,
  MOCK_INDIKATOR,
  MOCK_NILAI_INDIKATOR,
  MOCK_WILAYAH,
} from "@/lib/mock-data";
import {
  fetchAllBpsSoloRaya,
  getBpsSoloRayaFast,
  mergeSyncedIntoNilai,
} from "@/lib/bps-var-map";
import type {
  BpsLiveMeta,
  Indikator,
  NilaiIndikator,
  PdrbSektorItem,
  Wilayah,
} from "@/types/database";

export const dynamic = "force-dynamic";

function mergeJatengBenchmarks(
  base: Record<string, Record<number, number>>,
  live?: Record<string, Record<number, number>>
): Record<string, Record<number, number>> {
  const merged: Record<string, Record<number, number>> = {};
  for (const [k, v] of Object.entries(base)) {
    merged[k] = { ...v };
  }
  if (live) {
    for (const [k, years] of Object.entries(live)) {
      merged[k] = { ...(merged[k] ?? {}), ...years };
    }
  }
  return merged;
}

export async function GET(req: NextRequest) {
  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";

  let mode: "neon" | "local" = "local";
  let wilayah: Wilayah[] = MOCK_WILAYAH;
  let indikator: Indikator[] = MOCK_INDIKATOR;
  let nilaiIndikator: NilaiIndikator[] = MOCK_NILAI_INDIKATOR;

  if (isDatabaseConfigured()) {
    try {
      const sql = getDb();
      const [wRows, iRows, nRows] = await Promise.all([
        sql`SELECT kode_bps, nama_wilayah, jenis_wilayah, geojson_key FROM public.wilayah ORDER BY kode_bps ASC`,
        sql`SELECT id, kode_indikator, nama_indikator, satuan, arah_ideal, deskripsi FROM public.indikator ORDER BY id ASC`,
        sql`SELECT id, kode_bps, id_indikator, tahun, nilai, sumber, updated_at FROM public.nilai_indikator ORDER BY tahun DESC, kode_bps ASC`,
      ]);

      if (wRows.length > 0 && iRows.length > 0) {
        mode = "neon";
        wilayah = wRows as unknown as Wilayah[];
        indikator = (iRows as Array<Record<string, unknown>>).map((row) => ({
          id: Number(row.id),
          kode_indikator: String(row.kode_indikator),
          nama_indikator: String(row.nama_indikator),
          satuan: String(row.satuan),
          arah_ideal: row.arah_ideal === "turun" ? "turun" : "naik",
          deskripsi: String(row.deskripsi ?? ""),
        }));
        nilaiIndikator = (nRows as Array<Record<string, unknown>>).map(
          (row) => ({
            id: Number(row.id),
            kode_bps: String(row.kode_bps),
            id_indikator: Number(row.id_indikator),
            tahun: Number(row.tahun),
            nilai: Number(row.nilai),
            sumber: String(row.sumber ?? ""),
            updated_at: row.updated_at ? String(row.updated_at) : undefined,
          })
        );
      }
    } catch {
      // Fallback gracefully to embedded official BPS dataset if DB temporarily unreachable
    }
  }

  // Fast non-blocking live overlay from Web API BPS RI (memory + disk cache <2ms)
  let jatengBenchmark = JATENG_BENCHMARK;
  let pdrbSektor: PdrbSektorItem[] = KLATEN_PDRB_SEKTOR;
  let bpsLiveMeta: BpsLiveMeta = {
    active: false,
    syncedAt: null,
    latestYear: null,
    liveRowsCount: 0,
    syncing: false,
    pdrbSektorYear: 2024,
    klatenDemografi: null,
  };

  const apiKey =
    process.env.BPS_WEBAPI_KEY?.trim() || process.env.BPS_API_KEY?.trim();
  if (apiKey) {
    try {
      const liveRes = forceRefresh
        ? {
            bundle: await fetchAllBpsSoloRaya(apiKey, { force: true }),
            syncing: false,
          }
        : await getBpsSoloRayaFast(apiKey, 1800);

      if (liveRes.bundle && liveRes.bundle.records.length > 0) {
        nilaiIndikator = mergeSyncedIntoNilai(
          nilaiIndikator,
          indikator,
          liveRes.bundle.records
        );
        jatengBenchmark = mergeJatengBenchmarks(
          JATENG_BENCHMARK,
          liveRes.bundle.jatengBenchmarks
        );
        if (
          liveRes.bundle.pdrbSektorLive &&
          liveRes.bundle.pdrbSektorLive.sectors.length > 0
        ) {
          pdrbSektor = liveRes.bundle.pdrbSektorLive.sectors;
        }
        bpsLiveMeta = {
          active: true,
          syncedAt: liveRes.bundle.syncedAt,
          latestYear: liveRes.bundle.latestYear,
          liveRowsCount: liveRes.bundle.totalRows,
          syncing: liveRes.syncing,
          pdrbSektorYear: liveRes.bundle.pdrbSektorLive?.tahun ?? 2024,
          klatenDemografi: liveRes.bundle.klatenDemografiLive ?? null,
        };
      } else {
        bpsLiveMeta.syncing = liveRes.syncing;
      }
    } catch {
      // Gracefully keep baseline dataset if offline or BPS API temporarily unreachable
    }
  }

  return NextResponse.json(
    {
      mode,
      wilayah,
      indikator,
      nilaiIndikator,
      jatengBenchmark,
      pdrbSektor,
      bpsLiveMeta,
    },
    {
      headers: {
        "Cache-Control": bpsLiveMeta.syncing
          ? "no-store"
          : "private, max-age=60, stale-while-revalidate=300",
      },
    }
  );
}
