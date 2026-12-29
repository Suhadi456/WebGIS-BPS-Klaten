import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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

  let mode: "supabase" | "local" = "local";
  let wilayah: Wilayah[] = MOCK_WILAYAH;
  let indikator: Indikator[] = MOCK_INDIKATOR;
  let nilaiIndikator: NilaiIndikator[] = MOCK_NILAI_INDIKATOR;

  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const [wRes, iRes, nRes] = await Promise.all([
        supabase.from("wilayah").select("*").order("kode_bps"),
        supabase.from("indikator").select("*").order("id"),
        supabase
          .from("nilai_indikator")
          .select("*")
          .order("tahun", { ascending: false })
          .order("kode_bps"),
      ]);

      if (!wRes.error && !iRes.error && !nRes.error) {
        mode = "supabase";
        wilayah = (wRes.data as Wilayah[]) ?? MOCK_WILAYAH;
        indikator = (iRes.data as Indikator[]) ?? MOCK_INDIKATOR;
        nilaiIndikator = ((nRes.data as NilaiIndikator[]) ?? []).map((r) => ({
          ...r,
          nilai: Number(r.nilai),
        }));
      }
    }
  } catch {
    // Fallback to embedded official BPS dataset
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

  const apiKey = process.env.BPS_WEBAPI_KEY?.trim();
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
