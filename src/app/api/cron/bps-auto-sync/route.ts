import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { fetchAllBpsSoloRaya } from "@/lib/bps-var-map";
import { MOCK_INDIKATOR } from "@/lib/mock-data";
import { normalizeSupabaseUrl } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

async function runAutoSync(request: NextRequest, isCronGet: boolean) {
  // Optional Bearer token guard for scheduled Vercel Cron invocations
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (isCronGet && cronSecret) {
    const authHeader = request.headers.get("authorization") || "";
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized cron invocation." },
        { status: 401 }
      );
    }
  }

  const headerKey = request.headers.get("x-bps-api-key")?.trim();
  const apiKey = headerKey || process.env.BPS_WEBAPI_KEY?.trim() || "";

  if (!apiKey) {
    return NextResponse.json(
      {
        ok: false,
        needsKey: true,
        error:
          "BPS_WEBAPI_KEY belum terpasang di environment server (.env.local / Vercel).",
      },
      { status: 400 }
    );
  }

  try {
    const bundle = await fetchAllBpsSoloRaya(apiKey, { force: true });

    // Optional automatic upsert into Supabase PostgreSQL when service credentials exist
    let supabaseUpserted = 0;
    let supabaseStatus: "synced" | "skipped_no_config" | "error" =
      "skipped_no_config";
    let supabaseMessage: string | undefined;

    const sbUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const sbServiceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

    if (
      sbUrl &&
      sbServiceKey &&
      !sbUrl.includes("your-project") &&
      bundle.records.length > 0
    ) {
      try {
        const sb = createClient(sbUrl, sbServiceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const { data: indRows, error: indErr } = await sb
          .from("indikator")
          .select("id, kode_indikator");

        if (indErr) throw indErr;

        const idByCode = new Map<string, number>();
        for (const row of indRows ?? []) {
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
          const { error: upErr } = await sb
            .from("nilai_indikator")
            .upsert(payload, { onConflict: "kode_bps,id_indikator,tahun" });
          if (upErr) throw upErr;
          supabaseUpserted = payload.length;
          supabaseStatus = "synced";

          // Record audit trail into sync_logs (non-fatal if table not yet migrated)
          const okCount = bundle.perIndicator.filter((p) => p.ok).length;
          try {
            await sb.from("sync_logs").insert({
              trigger_source: isCronGet ? "cron" : "admin",
              indicators_synced: okCount,
              total_rows: payload.length,
              latest_year: bundle.latestYear,
              status:
                okCount === bundle.perIndicator.length ? "ok" : "partial",
              notes: `Auto-sync ${okCount}/${bundle.perIndicator.length} indikator Solo Raya & domain 3310`,
            });
          } catch {
            // Ignore if sync_logs table hasn't been created yet
          }
        }
      } catch (e) {
        supabaseStatus = "error";
        supabaseMessage =
          e instanceof Error
            ? e.message
            : "Gagal upsert ke Supabase (pastikan SUPABASE_SERVICE_ROLE_KEY terisi untuk cron).";
      }
    }

    // Map kode_indikator -> local id_indikator for client fallback sync too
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
      supabaseStatus,
      supabaseUpserted,
      supabaseMessage,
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
