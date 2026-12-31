import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getDb, isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

interface NilaiInputRow {
  kode_bps: string;
  id_indikator: number;
  tahun: number;
  nilai: number;
  sumber?: string;
}

function sanitizeRow(raw: Record<string, unknown>): NilaiInputRow | null {
  const kode_bps = String(raw.kode_bps ?? "").trim();
  const id_indikator = Number(raw.id_indikator);
  const tahun = Number(raw.tahun);
  const nilai = Number(raw.nilai);
  const sumber =
    String(raw.sumber ?? "").trim() || "Publikasi Resmi BPS Kabupaten Klaten";

  if (
    !/^\d{4}$/.test(kode_bps) ||
    !Number.isInteger(id_indikator) ||
    id_indikator <= 0 ||
    !Number.isInteger(tahun) ||
    tahun < 2000 ||
    tahun > 2100 ||
    Number.isNaN(nilai)
  ) {
    return null;
  }

  return { kode_bps, id_indikator, tahun, nilai, sumber };
}

export async function POST(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session.ok) {
    return NextResponse.json(
      { ok: false, error: "Sesi Admin IPDS diperlukan untuk mengubah data." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      rows?: Array<Record<string, unknown>>;
    } & Record<string, unknown>;

    const rawRows = Array.isArray(body.rows) ? body.rows : [body];
    const validRows = rawRows
      .map(sanitizeRow)
      .filter((row): row is NilaiInputRow => row !== null);

    if (validRows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Tidak ada baris nilai indikator yang valid." },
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
    const kodeList = validRows.map((r) => r.kode_bps);
    const indList = validRows.map((r) => r.id_indikator);
    const tahunList = validRows.map((r) => r.tahun);
    const nilaiList = validRows.map((r) => r.nilai);
    const sumberList = validRows.map((r) => r.sumber ?? "Publikasi Resmi BPS");

    await sql`
      INSERT INTO public.nilai_indikator (kode_bps, id_indikator, tahun, nilai, sumber, updated_at)
      SELECT u.kode_bps, u.id_indikator, u.tahun, u.nilai, u.sumber, NOW()
      FROM UNNEST(
        ${kodeList}::text[],
        ${indList}::int[],
        ${tahunList}::int[],
        ${nilaiList}::numeric[],
        ${sumberList}::text[]
      ) AS u(kode_bps, id_indikator, tahun, nilai, sumber)
      ON CONFLICT (kode_bps, id_indikator, tahun)
      DO UPDATE SET
        nilai = EXCLUDED.nilai,
        sumber = EXCLUDED.sumber,
        updated_at = NOW()
    `;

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
            ? `Gagal menyimpan nilai indikator: ${err.message}`
            : "Gagal menyimpan nilai indikator.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session.ok) {
    return NextResponse.json(
      { ok: false, error: "Sesi Admin IPDS diperlukan untuk menghapus data." },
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
        { ok: false, error: "ID nilai indikator tidak valid." },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({ ok: true, mode: "demo" as const });
    }

    const sql = getDb();
    await sql`DELETE FROM public.nilai_indikator WHERE id = ${id}`;
    return NextResponse.json({ ok: true, mode: "neon" as const });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `Gagal menghapus nilai indikator: ${err.message}`
            : "Gagal menghapus nilai indikator.",
      },
      { status: 500 }
    );
  }
}
