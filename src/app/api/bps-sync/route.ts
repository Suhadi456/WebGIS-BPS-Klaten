import { NextResponse, type NextRequest } from "next/server";
import { buildBpsThChunks, SOLO_RAYA_MATCHERS } from "@/lib/bps-var-map";

const BPS_API_BASE = "https://webapi.bps.go.id/v1/api";

const ALLOWED_DOMAINS = new Set([
  "3300",
  "3309",
  "3310",
  "3311",
  "3312",
  "3313",
  "3314",
  "3372",
]);

const ALLOWED_MODELS = new Set([
  "var",
  "data",
  "pressrelease",
  "publication",
  "statictable",
]);

interface BpsDataEntry {
  kode_bps: string;
  nama_wilayah: string;
  tahun: number;
  nilai: number;
}

function extractSoloRayaRecords(
  payloads: Array<Record<string, unknown>>,
  requestedTurvar?: string | null
): {
  rows: BpsDataEntry[];
  turvarList: Array<{ val: string | number; label: string }>;
  usedTurvar: string | number;
  varLabel: string;
  varUnit: string;
} {
  const dedup = new Map<string, BpsDataEntry>();
  let turvarList: Array<{ val: string | number; label: string }> = [];
  let usedTurvar: string | number = 0;
  let varLabel = "";
  let varUnit = "";

  for (const payload of payloads) {
    const vervar = Array.isArray(payload.vervar)
      ? (payload.vervar as Array<{ val: string | number; label: string }>)
      : [];
    const tahunList = Array.isArray(payload.tahun)
      ? (payload.tahun as Array<{ val: string | number; label: string }>)
      : [];
    const turvar = Array.isArray(payload.turvar)
      ? (payload.turvar as Array<{ val: string | number; label: string }>)
      : [{ val: 0, label: "Tidak ada" }];
    const turtahun = Array.isArray(payload.turtahun)
      ? (payload.turtahun as Array<{ val: string | number; label: string }>)
      : [{ val: 0, label: "" }];
    const varArr = Array.isArray(payload.var)
      ? (payload.var as Array<{ val: string | number; label?: string; unit?: string }>)
      : [];
    const datacontent =
      payload.datacontent && typeof payload.datacontent === "object"
        ? (payload.datacontent as Record<string, number | string>)
        : {};

    if (turvarList.length === 0) turvarList = turvar;
    if (!varLabel && varArr[0]?.label) varLabel = varArr[0].label;
    if (!varUnit && varArr[0]?.unit) varUnit = varArr[0].unit;

    const varId = varArr[0]?.val ?? "";
    const matchedTv =
      requestedTurvar !== null && requestedTurvar !== undefined && requestedTurvar !== ""
        ? turvar.find((tv) => String(tv.val) === String(requestedTurvar)) ?? turvar[0]
        : turvar[0];
    const tvVal = matchedTv?.val ?? 0;
    usedTurvar = tvVal;
    const ttVal = turtahun[0]?.val ?? 0;

    for (const v of vervar) {
      const matched = SOLO_RAYA_MATCHERS.find(
        (r) => r.match.test(String(v.label)) || String(v.val) === r.kode
      );
      if (!matched) continue;

      for (const t of tahunList) {
        const yearNum = Number(String(t.label).match(/\d{4}/)?.[0]);
        if (!Number.isInteger(yearNum) || yearNum < 2000 || yearNum > 2100) continue;

        const compositeKey = `${v.val}${varId}${tvVal}${t.val}${ttVal}`;
        const rawVal = datacontent[compositeKey];
        if (rawVal === undefined || rawVal === null || rawVal === "") continue;
        const numeric = Number(rawVal);
        if (Number.isNaN(numeric)) continue;

        dedup.set(`${matched.kode}_${yearNum}`, {
          kode_bps: matched.kode,
          nama_wilayah: matched.nama,
          tahun: yearNum,
          nilai: numeric,
        });
      }
    }
  }

  return {
    rows: Array.from(dedup.values()).sort((a, b) =>
      b.tahun !== a.tahun ? b.tahun - a.tahun : a.kode_bps.localeCompare(b.kode_bps)
    ),
    turvarList,
    usedTurvar,
    varLabel,
    varUnit,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  // Safe status check: tells UI whether server .env.local has BPS_WEBAPI_KEY / BPS_API_KEY without exposing it
  if (searchParams.get("status") === "1") {
    return NextResponse.json({
      ok: true,
      hasServerKey: Boolean(
        process.env.BPS_WEBAPI_KEY?.trim() || process.env.BPS_API_KEY?.trim()
      ),
    });
  }

  const domain = searchParams.get("domain") || "3300";
  const model = searchParams.get("model") || "var";
  const varId = searchParams.get("var")?.trim() || "";
  const turvarParam = searchParams.get("turvar");
  const page = Number(searchParams.get("page") || "1");
  const keyword = searchParams.get("keyword")?.trim() || "";

  const headerKey = request.headers.get("x-bps-api-key")?.trim();
  const apiKey =
    headerKey ||
    process.env.BPS_WEBAPI_KEY?.trim() ||
    process.env.BPS_API_KEY?.trim() ||
    "";

  if (!ALLOWED_DOMAINS.has(domain)) {
    return NextResponse.json(
      { ok: false, error: "Domain BPS harus 3300 (Jateng) atau Solo Raya (3309–3314, 3372)." },
      { status: 400 }
    );
  }

  if (!ALLOWED_MODELS.has(model)) {
    return NextResponse.json(
      { ok: false, error: "Model endpoint BPS tidak didukung." },
      { status: 400 }
    );
  }

  if (model === "data" && !/^\d+$/.test(varId)) {
    return NextResponse.json(
      { ok: false, error: "Parameter 'var' (ID Variabel numerik BPS) wajib diisi untuk menarik data angka." },
      { status: 400 }
    );
  }

  const endpointPreview =
    model === "data"
      ? `${BPS_API_BASE}/list/model/data/domain/${domain}/var/${varId || "VAR_ID"}/th/124:126/key/YOUR_API_KEY`
      : `${BPS_API_BASE}/list/model/${model}/domain/${domain}/key/YOUR_API_KEY`;

  if (!apiKey) {
    return NextResponse.json({
      ok: false,
      needsKey: true,
      message:
        "BPS Web API Key belum diisi. Daftar gratis di https://webapi.bps.go.id/developer/ lalu tempel Key di Panel Admin atau set BPS_WEBAPI_KEY di .env.local.",
      endpointPreview,
    });
  }

  try {
    // Model=data requires /th/ parameter with max 3 years per request — chunk automatically!
    if (model === "data") {
      const endYear = Math.max(2026, new Date().getFullYear());
      const startYear = 2021;
      const chunks = buildBpsThChunks(startYear, endYear);
      const payloads: Array<Record<string, unknown>> = [];
      let lastErrorMsg = "";

      for (const th of chunks) {
        const chunkUrl = `${BPS_API_BASE}/list/model/data/domain/${domain}/var/${encodeURIComponent(
          varId
        )}/th/${th}/key/${encodeURIComponent(apiKey)}/`;
        const res = await fetch(chunkUrl, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(15000),
          cache: "no-store",
        });
        if (!res.ok) {
          lastErrorMsg = `HTTP ${res.status}`;
          continue;
        }
        const json = (await res.json()) as Record<string, unknown>;
        if (json?.status === "OK") {
          payloads.push(json);
        } else if (json?.message) {
          lastErrorMsg = String(json.message);
        }
      }

      if (payloads.length === 0) {
        return NextResponse.json({
          ok: false,
          mode: "data",
          domain,
          varId,
          parsedRows: [],
          message: lastErrorMsg || "Data variabel BPS tidak ditemukan pada rentang 2021–2026.",
        });
      }

      const extracted = extractSoloRayaRecords(payloads, turvarParam);
      return NextResponse.json({
        ok: true,
        mode: "data",
        domain,
        varId,
        varLabel: extracted.varLabel || `Variabel #${varId}`,
        varUnit: extracted.varUnit,
        turvarList: extracted.turvarList,
        usedTurvar: extracted.usedTurvar,
        parsedRows: extracted.rows,
        message: `Berhasil mengekstrak ${extracted.rows.length} baris nilai Solo Raya dari variabel BPS #${varId}.`,
      });
    }

    const safePage = Number.isInteger(page) && page >= 1 && page <= 100 ? page : 1;
    let url = `${BPS_API_BASE}/list/model/${model}/domain/${domain}/page/${safePage}/key/${encodeURIComponent(
      apiKey
    )}/`;
    if (keyword) {
      url += `?keyword=${encodeURIComponent(keyword)}`;
    }

    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `Server BPS mengembalikan HTTP ${res.status}.` },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as Record<string, unknown>;
    const isOk = payload?.status === "OK";
    const dataArr = Array.isArray(payload?.data) ? payload.data : [];
    const meta = dataArr[0] ?? null;
    const items = Array.isArray(dataArr[1]) ? dataArr[1] : [];

    return NextResponse.json({
      ok: isOk,
      mode: "list",
      domain,
      model,
      pagination: meta,
      items,
      message: isOk
        ? `Berhasil memuat ${items.length} katalog dari Web API BPS (domain ${domain}).`
        : String(payload?.message || "Respons Web API BPS kosong."),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `Gagal menghubungi webapi.bps.go.id: ${err.message}`
            : "Gagal menghubungi server Web API BPS.",
      },
      { status: 504 }
    );
  }
}
