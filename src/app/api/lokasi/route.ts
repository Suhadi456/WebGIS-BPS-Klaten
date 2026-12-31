import { NextResponse, type NextRequest } from "next/server";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import { MOCK_LOKASI_POTENSI } from "@/lib/mock-data";
import type { KategoriLokasi, LokasiPotensi } from "@/types/database";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const kategori = searchParams.get("kategori");
  const kecamatan = searchParams.get("kecamatan");
  const query = searchParams.get("q")?.trim().toLowerCase();
  const format = searchParams.get("format");

  let mode: "neon" | "local" = "local";
  let lokasi: LokasiPotensi[] = MOCK_LOKASI_POTENSI;

  if (isDatabaseConfigured()) {
    try {
      const sql = getDb();
      const rows = (await sql`
        SELECT id, nama_lokasi, kategori, kecamatan, alamat, latitude, longitude, deskripsi, sumber, updated_at
        FROM public.lokasi_potensi
        ORDER BY nama_lokasi ASC
      `) as Array<Record<string, unknown>>;

      if (rows.length > 0) {
        mode = "neon";
        lokasi = rows.map((item) => ({
          id: Number(item.id),
          nama_lokasi: String(item.nama_lokasi),
          kategori: item.kategori as KategoriLokasi,
          kecamatan: String(item.kecamatan),
          alamat: String(item.alamat ?? ""),
          latitude: Number(item.latitude),
          longitude: Number(item.longitude),
          deskripsi: String(item.deskripsi ?? ""),
          sumber: String(item.sumber ?? ""),
          updated_at: item.updated_at ? String(item.updated_at) : undefined,
        }));
      }
    } catch {
      // Keep local official dataset on transient DB error
    }
  }

  const filtered = lokasi.filter((loc) => {
    if (kategori && loc.kategori !== kategori) return false;
    if (kecamatan && loc.kecamatan.toLowerCase() !== kecamatan.toLowerCase()) {
      return false;
    }
    if (query) {
      const hay =
        `${loc.nama_lokasi} ${loc.kecamatan} ${loc.alamat} ${loc.deskripsi}`.toLowerCase();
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
          "Content-Disposition":
            'inline; filename="lokasi-ekonomi-klaten.geojson"',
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
