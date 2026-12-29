import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MOCK_LOKASI_POTENSI } from "@/lib/mock-data";
import type { LokasiPotensi } from "@/types/database";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const kategori = searchParams.get("kategori");
  const kecamatan = searchParams.get("kecamatan");
  const query = searchParams.get("q")?.trim().toLowerCase();
  const format = searchParams.get("format");

  let mode: "supabase" | "local" = "local";
  let lokasi: LokasiPotensi[] = MOCK_LOKASI_POTENSI;

  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("lokasi_potensi")
        .select("*")
        .order("nama_lokasi");

      if (!error && data) {
        mode = "supabase";
        lokasi = (data as LokasiPotensi[]).map((item) => ({
          ...item,
          latitude: Number(item.latitude),
          longitude: Number(item.longitude),
        }));
      }
    }
  } catch {
    // Keep local official dataset
  }

  const filtered = lokasi.filter((loc) => {
    if (kategori && loc.kategori !== kategori) return false;
    if (kecamatan && loc.kecamatan.toLowerCase() !== kecamatan.toLowerCase()) {
      return false;
    }
    if (query) {
      const hay = `${loc.nama_lokasi} ${loc.kecamatan} ${loc.alamat} ${loc.deskripsi}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (format === "geojson") {
    return NextResponse.json(
      {
        type: "FeatureCollection",
        name: "Titik Ekonomi dan Pariwisata Kabupaten Klaten",
        features: filtered.map((loc) => ({
          type: "Feature",
          properties: {
            id: loc.id,
            nama_lokasi: loc.nama_lokasi,
            kategori: loc.kategori,
            kecamatan: loc.kecamatan,
            alamat: loc.alamat,
            deskripsi: loc.deskripsi,
            sumber: loc.sumber,
          },
          geometry: {
            type: "Point",
            coordinates: [loc.longitude, loc.latitude],
          },
        })),
      },
      {
        headers: {
          "Content-Disposition": 'inline; filename="lokasi-ekonomi-klaten.geojson"',
        },
      }
    );
  }

  return NextResponse.json({
    mode,
    total: filtered.length,
    lokasi: filtered,
  });
}
