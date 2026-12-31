import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import { KATEGORI_LOKASI_LIST, KECAMATAN_KLATEN } from "@/lib/mock-data";
import type { KategoriLokasi } from "@/types/database";

export const dynamic = "force-dynamic";

interface LokasiInputRow {
  id?: number;
  nama_lokasi: string;
  kategori: KategoriLokasi;
  kecamatan: string;
  alamat: string;
  latitude: number;
  longitude: number;
  deskripsi: string;
  sumber: string;
}

function sanitizeLokasi(raw: Record<string, unknown>): LokasiInputRow | null {
  const idRaw = raw.id !== undefined && raw.id !== null ? Number(raw.id) : undefined;
  const nama_lokasi = String(raw.nama_lokasi ?? "").trim();
  const kategori = String(raw.kategori ?? "").trim() as KategoriLokasi;
  const kecamatan = String(raw.kecamatan ?? "").trim();
  const alamat =
    String(raw.alamat ?? "").trim() || `Kec. ${kecamatan}, Kabupaten Klaten`;
  const latitude = Number(raw.latitude);
  const longitude = Number(raw.longitude);
  const deskripsi = String(raw.deskripsi ?? "").trim();
  const sumber =
    String(raw.sumber ?? "").trim() ||
    "Kompilasi Data Publik BPS Kabupaten Klaten";

  if (
    !nama_lokasi ||
    !KATEGORI_LOKASI_LIST.includes(kategori) ||
    !KECAMATAN_KLATEN.includes(kecamatan) ||
    Number.isNaN(latitude) ||
    Number.isNaN(longitude) ||
    latitude < -11 ||
    latitude > 6 ||
    longitude < 95 ||
    longitude > 142
  ) {
    return null;
  }

  return {
    id: idRaw && Number.isInteger(idRaw) && idRaw > 0 ? idRaw : undefined,
    nama_lokasi,
    kategori,
    kecamatan,
    alamat,
    latitude,
    longitude,
    deskripsi,
    sumber,
  };
}

export async function POST(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session.ok) {
    return NextResponse.json(
      { ok: false, error: "Sesi Admin IPDS diperlukan untuk mengelola lokasi." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      rows?: Array<Record<string, unknown>>;
    } & Record<string, unknown>;

    const isBulk = Array.isArray(body.rows);
    const rawRows = isBulk ? body.rows! : [body];
    const validRows = rawRows
      .map(sanitizeLokasi)
      .filter((r): r is LokasiInputRow => r !== null);

    if (validRows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Data titik lokasi tidak valid." },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({
        ok: true,
        mode: "demo" as const,
        count: validRows.length,
      });
    }

    const sql = getDb();

    if (!isBulk && validRows[0].id) {
      const r = validRows[0];
      await sql`
        UPDATE public.lokasi_potensi
        SET
          nama_lokasi = ${r.nama_lokasi},
          kategori = ${r.kategori},
          kecamatan = ${r.kecamatan},
          alamat = ${r.alamat},
          latitude = ${r.latitude},
          longitude = ${r.longitude},
          deskripsi = ${r.deskripsi},
          sumber = ${r.sumber},
          updated_at = NOW()
        WHERE id = ${r.id!}
      `;
      return NextResponse.json({ ok: true, mode: "neon" as const, count: 1 });
    }

    // Single insert or bulk CSV import: update existing (nama_lokasi + kecamatan) or insert new
    for (const r of validRows) {
      const existing = (await sql`
        SELECT id
        FROM public.lokasi_potensi
        WHERE LOWER(nama_lokasi) = LOWER(${r.nama_lokasi})
          AND LOWER(kecamatan) = LOWER(${r.kecamatan})
        LIMIT 1
      `) as Array<{ id: number }>;

      if (existing.length > 0) {
        await sql`
          UPDATE public.lokasi_potensi
          SET
            kategori = ${r.kategori},
            alamat = ${r.alamat},
            latitude = ${r.latitude},
            longitude = ${r.longitude},
            deskripsi = ${r.deskripsi},
            sumber = ${r.sumber},
            updated_at = NOW()
          WHERE id = ${existing[0].id}
        `;
      } else {
        await sql`
          INSERT INTO public.lokasi_potensi (
            nama_lokasi, kategori, kecamatan, alamat, latitude, longitude, deskripsi, sumber
          ) VALUES (
            ${r.nama_lokasi}, ${r.kategori}, ${r.kecamatan}, ${r.alamat},
            ${r.latitude}, ${r.longitude}, ${r.deskripsi}, ${r.sumber}
          )
        `;
      }
    }

    return NextResponse.json({
      ok: true,
      mode: "neon" as const,
      count: validRows.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `Gagal menyimpan titik lokasi: ${err.message}`
            : "Gagal menyimpan titik lokasi.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session.ok) {
    return NextResponse.json(
      { ok: false, error: "Sesi Admin IPDS diperlukan untuk menghapus lokasi." },
      { status: 401 }
    );
  }

  try {
    const idParam = request.nextUrl.searchParams.get("id");
    let id = idParam ? Number(idParam) : NaN;
    if (Number.isNaN(id)) {
      const body = (await request.json().catch(() => ({}))) as { id?: number };
      id = Number(body.id);
    }

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { ok: false, error: "ID titik lokasi tidak valid." },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({ ok: true, mode: "demo" as const });
    }

    const sql = getDb();
    await sql`DELETE FROM public.lokasi_potensi WHERE id = ${id}`;
    return NextResponse.json({ ok: true, mode: "neon" as const });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `Gagal menghapus titik lokasi: ${err.message}`
            : "Gagal menghapus titik lokasi.",
      },
      { status: 500 }
    );
  }
}
