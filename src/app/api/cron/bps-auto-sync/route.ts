import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { fetchAllBpsSoloRaya } from "@/lib/bps-var-map";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import { MOCK_INDIKATOR } from "@/lib/mock-data";

export const dynamic = "force-dynamic";

async function runAutoSync(request: NextRequest, isCronGet: boolean) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") || "";
  const hasValidCronHeader = Boolean(
    cronSecret && authHeader === `Bearer ${cronSecret}`
  );

  if (isCronGet) {
    if (cronSecret && !hasValidCronHeader) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized cron invocation." },
        { status: 401 }
      );
    }
  } else {
    // POST dipicu dari Panel Admin: wajib sesi Admin IPDS (atau Bearer CRON_SECRET)
    if (!hasValidCronHeader) {
      const session = await requireAdminSession();
      if (!session.ok) {
        return NextResponse.json(
          {
            ok: false,
            error: "Sesi Admin IPDS diperlukan untuk menjalankan sinkronisasi.",
          },
          { status: 401 }
        );
      }
    }
  }

  const headerKey = request.headers.get("x-bps-api-key")?.trim();
  const apiKey =
    headerKey ||
    process.env.BPS_WEBAPI_KEY?.trim() ||
    process.env.BPS_API_KEY?.trim() ||
    "";

  if (!apiKey) {
    return NextResponse.json(
      {
        ok: false,
        needsKey: true,
        error:
          "BPS_WEBAPI_KEY / BPS_API_KEY belum terpasang di environment server (.env.local / Vercel).",
      },
      { status: 400 }
    );
  }

  try {
    const bundle = await fetchAllBpsSoloRaya(apiKey, { force: true });

    let dbUpserted = 0;
    let dbStatus: "synced" | "skipped_no_config" | "error" =
      "skipped_no_config";
    let dbMessage: string | undefined;

    if (isDatabaseConfigured() && bundle.records.length > 0) {
      try {
        const sql = getDb();
        const indRows = (await sql`
          SELECT id, kode_indikator FROM public.indikator
        `) as Array<{ id: number; kode_indikator: string }>;

        const idByCode = new Map<string, number>();
        for (const row of indRows) {
          idByCode.set(String(row.kode_indikator), Number(row.id));
        }

        const payload = bundle.records
          .map((r) => {
            const id_indikator = idByCode.get(r.kode_indikator);
            if (!id_indikator) return null;
            return {
              kode_bps: r.kode_bps,
              id_indikator,
              tahun: r.tahun,
              nilai: r.nilai,
              sumber: r.sumber,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        if (payload.length > 0) {
          const kodeList = payload.map((p) => p.kode_bps);
          const indList = payload.map((p) => p.id_indikator);
          const tahunList = payload.map((p) => p.tahun);
          const nilaiList = payload.map((p) => p.nilai);
          const sumberList = payload.map((p) => p.sumber);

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

          dbUpserted = payload.length;
          dbStatus = "synced";

          // Catat riwayat ke sync_logs (non-fatal jika tabel belum dibuat)
          const okCount = bundle.perIndicator.filter((p) => p.ok).length;
          const triggerSource = isCronGet ? "cron" : "admin";
          const logStatus =
            okCount === bundle.perIndicator.length ? "ok" : "partial";
          const notes = `Auto-sync ${okCount}/${bundle.perIndicator.length} indikator Solo Raya & domain 3310`;
          try {
            await sql`
              INSERT INTO public.sync_logs (
                trigger_source, indicators_synced, total_rows, latest_year, status, notes
              ) VALUES (
                ${triggerSource}, ${okCount}, ${payload.length}, ${bundle.latestYear}, ${logStatus}, ${notes}
              )
            `;
          } catch {
            // Abaikan jika tabel sync_logs belum dibuat
          }
        }
      } catch (e) {
        dbStatus = "error";
        dbMessage =
          e instanceof Error
            ? e.message
            : "Gagal menyimpan data ke Neon PostgreSQL.";
      }
    }

    // Map kode_indikator -> local id_indikator for client demo fallback
    const idByCodeLocal = new Map<string, number>();
    for (const ind of MOCK_INDIKATOR) {
      idByCodeLocal.set(ind.kode_indikator, ind.id);
    }

    const mappedRecords = bundle.records
      .map((r) => {
        const id_indikator = idByCodeLocal.get(r.kode_indikator);
        if (!id_indikator) return null;
        return {
          kode_bps: r.kode_bps,
          id_indikator,
          kode_indikator: r.kode_indikator,
          tahun: r.tahun,
          nilai: r.nilai,
          sumber: r.sumber,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const successCount = bundle.perIndicator.filter((p) => p.ok).length;

    return NextResponse.json({
      ok: true,
      syncedAt: bundle.syncedAt,
      latestYear: bundle.latestYear,
      totalRows: bundle.totalRows,
      indicatorsSynced: successCount,
      indicatorsTotal: bundle.perIndicator.length,
      perIndicator: bundle.perIndicator,
      jatengBenchmarks: bundle.jatengBenchmarks,
      dbStatus,
      dbUpserted,
      dbMessage,
      records: mappedRecords,
      message: `Sinkronisasi otomatis selesai: ${successCount}/${bundle.perIndicator.length} indikator (${bundle.totalRows} baris Solo Raya, data hingga ${bundle.latestYear ?? "—"}) berhasil ditarik langsung dari Web API BPS RI.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `Gagal sinkronisasi otomatis Web API BPS: ${err.message}`
            : "Gagal sinkronisasi otomatis Web API BPS.",
      },
      { status: 502 }
    );
  }
}

export async function GET(request: NextRequest) {
  return runAutoSync(request, true);
}

export async function POST(request: NextRequest) {
  return runAutoSync(request, false);
}
