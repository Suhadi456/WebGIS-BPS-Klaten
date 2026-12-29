import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getBpsSoloRayaFast } from "@/lib/bps-var-map";
import { KLATEN_KECAMATAN_STATS, MOCK_LOKASI_POTENSI } from "@/lib/mock-data";
import type { LokasiPotensi } from "@/types/database";

export const dynamic = "force-dynamic";

export async function GET() {
  let mode: "supabase" | "local" = "local";
  let lokasiList: Array<Pick<LokasiPotensi, "kecamatan" | "kategori">> =
    MOCK_LOKASI_POTENSI;

  // Read live lokasi_potensi counts from Supabase when connected
  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("lokasi_potensi")
        .select("kecamatan, kategori");
      if (!error && data && data.length > 0) {
        mode = "supabase";
        lokasiList = data as Array<Pick<LokasiPotensi, "kecamatan" | "kategori">>;
      }
    }
  } catch {
    // Fallback to embedded dataset
  }

  // Attach cached live Kabupaten Klaten macro demography from domain 3310 (if available)
  let klatenDemografiLive = null;
  const apiKey = process.env.BPS_WEBAPI_KEY?.trim();
  if (apiKey) {
    try {
      const liveRes = await getBpsSoloRayaFast(apiKey, 1200);
      klatenDemografiLive = liveRes.bundle?.klatenDemografiLive ?? null;
    } catch {
      // Keep baseline
    }
  }

  const counts = new Map<
    string,
    { total: number; pariwisata: number; pasar: number; umkm: number }
  >();

  for (const loc of lokasiList) {
    const cur = counts.get(loc.kecamatan) ?? {
      total: 0,
      pariwisata: 0,
      pasar: 0,
      umkm: 0,
    };
    cur.total += 1;
    if (loc.kategori === "Pariwisata") cur.pariwisata += 1;
    else if (loc.kategori === "Pasar/Perdagangan") cur.pasar += 1;
    else cur.umkm += 1;
    counts.set(loc.kecamatan, cur);
  }

  const kecamatan = KLATEN_KECAMATAN_STATS.map((k) => ({
    ...k,
    titik: counts.get(k.kecamatan) ?? {
      total: 0,
      pariwisata: 0,
      pasar: 0,
      umkm: 0,
    },
  }));

  return NextResponse.json({
    mode,
    totalKecamatan: kecamatan.length,
    totalTitik: lokasiList.length,
    totalPenduduk: kecamatan.reduce((s, k) => s + k.penduduk, 0),
    totalLuasKm2: Number(
      kecamatan.reduce((s, k) => s + k.luas_km2, 0).toFixed(2)
    ),
    klatenDemografiLive,
    kecamatan,
  });
}
