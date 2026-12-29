import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  Indikator,
  KlatenDemografiLive,
  NilaiIndikator,
  PdrbSektorItem,
} from "@/types/database";
import {
  BPS_INDICATOR_MAP,
  type BpsAutoSyncBundle,
  type BpsIndicatorSyncStatus,
  type BpsSyncedRecord,
  type BpsVariableSpec,
} from "./bps-indicator-specs";

export {
  BPS_INDICATOR_MAP,
  type BpsAutoSyncBundle,
  type BpsIndicatorSyncStatus,
  type BpsSyncedRecord,
  type BpsVariableSpec,
};

export const SOLO_RAYA_MATCHERS: Array<{
  kode: string;
  match: RegExp;
  nama: string;
}> = [
  { kode: "3309", match: /boyolali/i, nama: "Kabupaten Boyolali" },
  { kode: "3310", match: /klaten/i, nama: "Kabupaten Klaten" },
  { kode: "3311", match: /sukoharjo/i, nama: "Kabupaten Sukoharjo" },
  { kode: "3312", match: /wonogiri/i, nama: "Kabupaten Wonogiri" },
  { kode: "3313", match: /karanganyar/i, nama: "Kabupaten Karanganyar" },
  { kode: "3314", match: /sragen/i, nama: "Kabupaten Sragen" },
  { kode: "3372", match: /surakarta|solo/i, nama: "Kota Surakarta" },
];

const BPS_API_BASE = "https://webapi.bps.go.id/v1/api";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours server-side auto-refresh cache
const FAILURE_COOLDOWN_MS = 60 * 1000; // 60s cooldown when offline/unreachable
const DISK_CACHE_PATH = path.join(os.tmpdir(), "bps-klaten-live-cache-v1.json");

interface CachedBpsEntry {
  expiresAt: number;
  bundle: BpsAutoSyncBundle;
}

const globalForBps = globalThis as unknown as {
  __bpsAutoSyncCache?: CachedBpsEntry;
  __bpsInFlight?: Promise<BpsAutoSyncBundle>;
  __bpsLastFailedAt?: number;
};

function readDiskCache(): CachedBpsEntry | null {
  try {
    if (!fs.existsSync(DISK_CACHE_PATH)) return null;
    const raw = fs.readFileSync(DISK_CACHE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as CachedBpsEntry;
    if (parsed?.bundle && Array.isArray(parsed.bundle.records) && parsed.bundle.records.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeDiskCache(entry: CachedBpsEntry): void {
  try {
    fs.writeFileSync(DISK_CACHE_PATH, JSON.stringify(entry), "utf-8");
  } catch {
    // Ignore read-only filesystem or quota issues (e.g. edge/restricted env)
  }
}

/**
 * Splits a calendar year range into BPS API v1 year-code chunks (max 3 years per request).
 * BPS year code = year - 1900 (e.g. 2024 -> 124, 2026 -> 126).
 */
export function buildBpsThChunks(startYear: number, endYear: number): string[] {
  const chunks: string[] = [];
  for (let y = startYear; y <= endYear; y += 3) {
    const fromCode = y - 1900;
    const toCode = Math.min(y + 2, endYear) - 1900;
    chunks.push(fromCode === toCode ? `${fromCode}` : `${fromCode}:${toCode}`);
  }
  return chunks;
}

interface RawVarPayload {
  varId: number;
  payloads: Array<Record<string, unknown>>;
  error?: string;
}

async function fetchBpsVariablePayloads(
  apiKey: string,
  domain: string,
  varId: number,
  thChunks: string[]
): Promise<RawVarPayload> {
  const payloads: Array<Record<string, unknown>> = [];
  let lastErr: string | undefined;

  // Fetch all 3-year chunks for this variable in parallel (cuts cold sync time in half)
  const settled = await Promise.all(
    thChunks.map(async (th) => {
      const url = `${BPS_API_BASE}/list/model/data/domain/${domain}/var/${varId}/th/${th}/key/${encodeURIComponent(
        apiKey
      )}/`;
      try {
        const res = await fetch(url, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(12000),
          cache: "no-store",
        });
        if (!res.ok) {
          return { ok: false as const, err: `HTTP ${res.status}` };
        }
        const json = (await res.json()) as Record<string, unknown>;
        if (json?.status === "OK") {
          return { ok: true as const, json };
        }
        return {
          ok: false as const,
          err: json?.message ? String(json.message) : "Data kosong",
        };
      } catch (e) {
        return {
          ok: false as const,
          err: e instanceof Error ? e.message : "Network error",
        };
      }
    })
  );

  for (const item of settled) {
    if (item.ok) payloads.push(item.json);
    else lastErr = item.err;
  }

  return {
    varId,
    payloads,
    error: payloads.length === 0 ? lastErr ?? "Data kosong" : undefined,
  };
}

function extractForSpec(
  spec: BpsVariableSpec,
  payloads: Array<Record<string, unknown>>
): {
  records: BpsSyncedRecord[];
  jateng: Record<number, number>;
} {
  const dedup = new Map<string, BpsSyncedRecord>();
  const jateng: Record<number, number> = {};

  for (const payload of payloads) {
    const vervar = Array.isArray(payload.vervar)
      ? (payload.vervar as Array<{ val: string | number; label: string }>)
      : [];
    const tahunList = Array.isArray(payload.tahun)
      ? (payload.tahun as Array<{ val: string | number; label: string }>)
      : [];
    const turtahun = Array.isArray(payload.turtahun)
      ? (payload.turtahun as Array<{ val: string | number; label: string }>)
      : [{ val: 0, label: "" }];
    const varArr = Array.isArray(payload.var)
      ? (payload.var as Array<{ val: string | number }>)
      : [];
    const datacontent =
      payload.datacontent && typeof payload.datacontent === "object"
        ? (payload.datacontent as Record<string, number | string>)
        : {};

    const varVal = varArr[0]?.val ?? spec.varId;
    const ttVal = turtahun[0]?.val ?? 0;

    for (const v of vervar) {
      const labelStr = String(v.label);
      const isJateng = /jawa tengah/i.test(labelStr) || String(v.val) === "3300";
      const soloMatch = SOLO_RAYA_MATCHERS.find(
        (m) => m.match.test(labelStr) || String(v.val) === m.kode
      );
      if (!isJateng && !soloMatch) continue;

      for (const t of tahunList) {
        const yearNum = Number(String(t.label).match(/\d{4}/)?.[0]);
        if (!Number.isInteger(yearNum) || yearNum < 2015 || yearNum > 2100) {
          continue;
        }
        const key = `${v.val}${varVal}${spec.turvarId}${t.val}${ttVal}`;
        const raw = datacontent[key];
        if (raw === undefined || raw === null || raw === "") continue;
        const num = Number(raw);
        if (Number.isNaN(num)) continue;

        const scaled = Number((num / spec.scaleDivisor).toFixed(spec.decimals));
        if (isJateng) {
          jateng[yearNum] = scaled;
        }
        if (soloMatch) {
          dedup.set(`${soloMatch.kode}_${yearNum}`, {
            kode_bps: soloMatch.kode,
            kode_indikator: spec.kode_indikator,
            tahun: yearNum,
            nilai: scaled,
            sumber: spec.sumber,
          });
        }
      }
    }
  }

  return {
    records: Array.from(dedup.values()).sort((a, b) =>
      b.tahun !== a.tahun
        ? b.tahun - a.tahun
        : a.kode_bps.localeCompare(b.kode_bps)
    ),
    jateng,
  };
}

async function fetchKlatenDomain3310Extras(
  apiKey: string,
  endYear: number
): Promise<{
  pdrbSektorLive: { tahun: number; sectors: PdrbSektorItem[] } | null;
  klatenDemografiLive: KlatenDemografiLive | null;
}> {
  const recentChunks = buildBpsThChunks(Math.max(2024, endYear - 2), endYear);

  const [pdrbRaw, demoRaw] = await Promise.all([
    fetchBpsVariablePayloads(apiKey, "3310", 208, recentChunks),
    fetchBpsVariablePayloads(apiKey, "3310", 833, recentChunks),
  ]);

  // 1. Parse live Klaten Demografi (domain 3310 var 833)
  let klatenDemografiLive: KlatenDemografiLive | null = null;
  for (const payload of demoRaw.payloads) {
    const tahunList = Array.isArray(payload.tahun)
      ? (payload.tahun as Array<{ val: string | number; label: string }>)
      : [];
    const dc =
      payload.datacontent && typeof payload.datacontent === "object"
        ? (payload.datacontent as Record<string, number | string>)
        : {};
    const sortedYears = tahunList
      .map((t) => ({
        val: t.val,
        year: Number(String(t.label).match(/\d{4}/)?.[0]),
      }))
      .filter((t) => Number.isInteger(t.year))
      .sort((a, b) => b.year - a.year);

    for (const yr of sortedYears) {
      const pop = Number(dc[`1833560${yr.val}0`]);
      if (!Number.isNaN(pop) && pop > 0) {
        const growthRaw = dc[`1833561${yr.val}0`];
        const densityRaw = dc[`1833563${yr.val}0`];
        klatenDemografiLive = {
          tahun: yr.year,
          pendudukRibu: Number(pop.toFixed(2)),
          lajuPertumbuhanPct:
            growthRaw !== undefined && !Number.isNaN(Number(growthRaw))
              ? Number(Number(growthRaw).toFixed(2))
              : null,
          kepadatanPerKm2:
            densityRaw !== undefined && !Number.isNaN(Number(densityRaw))
              ? Math.round(Number(densityRaw))
              : null,
          sumber: `Web API BPS Klaten (Domain 3310 · Var #833 · ${yr.year})`,
        };
        break;
      }
    }
  }

  // 2. Parse live Klaten PDRB ADHB sectoral shares (domain 3310 var 208) when >= 2024 is available
  let pdrbSektorLive: { tahun: number; sectors: PdrbSektorItem[] } | null = null;
  for (const payload of pdrbRaw.payloads) {
    const vervar = Array.isArray(payload.vervar)
      ? (payload.vervar as Array<{ val: string | number; label: string }>)
      : [];
    const tahunList = Array.isArray(payload.tahun)
      ? (payload.tahun as Array<{ val: string | number; label: string }>)
      : [];
    const dc =
      payload.datacontent && typeof payload.datacontent === "object"
        ? (payload.datacontent as Record<string, number | string>)
        : {};
    const sortedYears = tahunList
      .map((t) => ({
        val: t.val,
        year: Number(String(t.label).match(/\d{4}/)?.[0]),
      }))
      .filter((t) => Number.isInteger(t.year) && t.year >= 2024)
      .sort((a, b) => b.year - a.year);

    if (sortedYears.length === 0) continue;
    const latest = sortedYears[0];
    const buckets: Record<string, number> = {
      C: 0,
      G: 0,
      A: 0,
      F: 0,
      P: 0,
      I: 0,
      J: 0,
      H: 0,
      LAIN: 0,
    };

    let matchedAny = false;
    for (const v of vervar) {
      const label = String(v.label).toLowerCase();
      if (label.includes("produk domestik") || label.includes("pdrb")) continue;
      const val = Number(dc[`${v.val}2080${latest.val}0`]);
      if (Number.isNaN(val) || val <= 0) continue;
      matchedAny = true;
      if (label.includes("industri")) buckets.C += val;
      else if (label.includes("perdagangan")) buckets.G += val;
      else if (label.includes("pertanian")) buckets.A += val;
      else if (label.includes("konstruksi")) buckets.F += val;
      else if (label.includes("pendidikan")) buckets.P += val;
      else if (label.includes("akomodasi") || label.includes("makan")) buckets.I += val;
      else if (label.includes("informasi") || label.includes("komunikasi")) buckets.J += val;
      else if (label.includes("transportasi") || label.includes("pergudangan")) buckets.H += val;
      else buckets.LAIN += val;
    }

    if (matchedAny) {
      const palette: Array<{ kode: string; sektor: string; warna: string }> = [
        { kode: "C", sektor: "Industri Pengolahan (UMKM, Tekstil, Cor Logam)", warna: "#0F3D6E" },
        { kode: "G", sektor: "Perdagangan Besar & Eceran, Reparasi", warna: "#0284C7" },
        { kode: "A", sektor: "Pertanian, Kehutanan & Perikanan", warna: "#0D9488" },
        { kode: "F", sektor: "Konstruksi", warna: "#38BDF8" },
        { kode: "P", sektor: "Jasa Pendidikan", warna: "#2DD4BF" },
        { kode: "I", sektor: "Penyediaan Akomodasi & Makan Minum (Wisata)", warna: "#D97706" },
        { kode: "J", sektor: "Informasi & Komunikasi", warna: "#6366F1" },
        { kode: "H", sektor: "Transportasi & Pergudangan", warna: "#64748B" },
        { kode: "LAIN", sektor: "Jasa Keuangan, Pemerintahan & Lainnya", warna: "#94A3B8" },
      ];
      pdrbSektorLive = {
        tahun: latest.year,
        sectors: palette
          .map((p) => ({
            ...p,
            persen: Number((buckets[p.kode] ?? 0).toFixed(2)),
          }))
          .sort((a, b) => (a.kode === "LAIN" ? 1 : b.kode === "LAIN" ? -1 : b.persen - a.persen)),
      };
      break;
    }
  }

  return { pdrbSektorLive, klatenDemografiLive };
}

/**
 * Fetches live official Solo Raya + Jawa Tengah data for all 14 mapped indicators
 * directly from https://webapi.bps.go.id/v1/api/.
 * Uses 6-hour server memory + disk cache and deduplicates concurrent requests.
 */
export async function fetchAllBpsSoloRaya(
  apiKey: string,
  options?: { startYear?: number; endYear?: number; force?: boolean }
): Promise<BpsAutoSyncBundle> {
  const now = Date.now();
  if (!options?.force) {
    if (
      globalForBps.__bpsAutoSyncCache &&
      globalForBps.__bpsAutoSyncCache.expiresAt > now
    ) {
      return globalForBps.__bpsAutoSyncCache.bundle;
    }

    const disk = readDiskCache();
    if (disk && disk.expiresAt > now) {
      globalForBps.__bpsAutoSyncCache = disk;
      return disk.bundle;
    }

    if (globalForBps.__bpsInFlight) {
      return globalForBps.__bpsInFlight;
    }
  }

  const runFetch = async (): Promise<BpsAutoSyncBundle> => {
    const currentYear = new Date().getFullYear();
    const endYear = options?.endYear ?? Math.max(2026, currentYear);
    const startYear = options?.startYear ?? 2021;
    const thChunks = buildBpsThChunks(startYear, endYear);

    // Deduplicate unique varIds (e.g. var=34 covers 3 poverty indicators in 1 call!)
    const uniqueVarIds = Array.from(
      new Set(BPS_INDICATOR_MAP.map((s) => s.varId))
    );
    const rawByVar = new Map<number, RawVarPayload>();

    // Fetch domain 3310 (Kabupaten Klaten) live PDRB & demography in parallel with last batch
    const extrasPromise = fetchKlatenDomain3310Extras(apiKey, endYear).catch(
      () => ({ pdrbSektorLive: null, klatenDemografiLive: null })
    );

    // Controlled parallel batches of 6 to balance speed & BPS API stability
    const BATCH_SIZE = 6;
    for (let i = 0; i < uniqueVarIds.length; i += BATCH_SIZE) {
      const batch = uniqueVarIds.slice(i, i + BATCH_SIZE);
      const settled = await Promise.all(
        batch.map((vid) =>
          fetchBpsVariablePayloads(apiKey, "3300", vid, thChunks)
        )
      );
      for (const r of settled) {
        rawByVar.set(r.varId, r);
      }
    }

    const extras = await extrasPromise;

    const allRecords: BpsSyncedRecord[] = [];
    const jatengBenchmarks: Record<string, Record<number, number>> = {};
    const perIndicator: BpsIndicatorSyncStatus[] = [];
    let maxYearFound: number | null = null;

    for (const spec of BPS_INDICATOR_MAP) {
      const raw = rawByVar.get(spec.varId);
      if (!raw || raw.payloads.length === 0) {
        perIndicator.push({
          kode_indikator: spec.kode_indikator,
          varId: spec.varId,
          turvarId: spec.turvarId,
          ok: false,
          rowCount: 0,
          years: [],
          latestYear: null,
          klatenLatest: null,
          error: raw?.error ?? "Gagal mengambil data",
        });
        continue;
      }

      const { records, jateng } = extractForSpec(spec, raw.payloads);
      allRecords.push(...records);
      if (Object.keys(jateng).length > 0) {
        jatengBenchmarks[spec.kode_indikator] = jateng;
      }

      const years = Array.from(new Set(records.map((r) => r.tahun))).sort(
        (a, b) => a - b
      );
      const latestYear = years.length > 0 ? years[years.length - 1] : null;
      if (
        latestYear !== null &&
        (maxYearFound === null || latestYear > maxYearFound)
      ) {
        maxYearFound = latestYear;
      }
      const klatenLatest =
        latestYear !== null
          ? records.find((r) => r.kode_bps === "3310" && r.tahun === latestYear)
              ?.nilai ?? null
          : null;

      perIndicator.push({
        kode_indikator: spec.kode_indikator,
        varId: spec.varId,
        turvarId: spec.turvarId,
        ok: records.length > 0,
        rowCount: records.length,
        years,
        latestYear,
        klatenLatest,
      });
    }

    const bundle: BpsAutoSyncBundle = {
      syncedAt: new Date().toISOString(),
      latestYear: maxYearFound,
      totalRows: allRecords.length,
      records: allRecords,
      jatengBenchmarks,
      perIndicator,
      pdrbSektorLive: extras.pdrbSektorLive,
      klatenDemografiLive: extras.klatenDemografiLive,
    };

    if (allRecords.length > 0) {
      const entry: CachedBpsEntry = {
        expiresAt: Date.now() + CACHE_TTL_MS,
        bundle,
      };
      globalForBps.__bpsAutoSyncCache = entry;
      globalForBps.__bpsLastFailedAt = undefined;
      writeDiskCache(entry);
    } else {
      globalForBps.__bpsLastFailedAt = Date.now();
    }

    return bundle;
  };

  const promise = runFetch().finally(() => {
    if (globalForBps.__bpsInFlight === promise) {
      globalForBps.__bpsInFlight = undefined;
    }
  });
  globalForBps.__bpsInFlight = promise;
  return promise;
}

/**
 * Fast non-blocking getter for /api/dashboard:
 * - Returns memory or disk cache in <2ms if available.
 * - If stale, serves stale immediately and refreshes in the background.
 * - If cold, waits up to `maxWaitMs` while background sync completes so page navigation never hangs.
 */
export async function getBpsSoloRayaFast(
  apiKey: string,
  maxWaitMs = 1800
): Promise<{ bundle: BpsAutoSyncBundle | null; syncing: boolean }> {
  const now = Date.now();

  if (globalForBps.__bpsAutoSyncCache) {
    if (globalForBps.__bpsAutoSyncCache.expiresAt > now) {
      return { bundle: globalForBps.__bpsAutoSyncCache.bundle, syncing: false };
    }
    // Stale-while-revalidate in background
    void fetchAllBpsSoloRaya(apiKey).catch(() => {});
    return { bundle: globalForBps.__bpsAutoSyncCache.bundle, syncing: true };
  }

  const disk = readDiskCache();
  if (disk) {
    globalForBps.__bpsAutoSyncCache = disk;
    if (disk.expiresAt <= now) {
      void fetchAllBpsSoloRaya(apiKey).catch(() => {});
      return { bundle: disk.bundle, syncing: true };
    }
    return { bundle: disk.bundle, syncing: false };
  }

  // Avoid hammering BPS API when offline/temporarily unreachable
  if (
    globalForBps.__bpsLastFailedAt &&
    now - globalForBps.__bpsLastFailedAt < FAILURE_COOLDOWN_MS
  ) {
    return { bundle: null, syncing: false };
  }

  // Cold cache: kick off deduplicated live sync, bounded by maxWaitMs
  const pending = fetchAllBpsSoloRaya(apiKey).catch(() => null);
  const timed = await Promise.race([
    pending.then((bundle) => ({ done: true as const, bundle })),
    new Promise<{ done: false; bundle: null }>((resolve) =>
      setTimeout(() => resolve({ done: false, bundle: null }), maxWaitMs)
    ),
  ]);

  if (timed.done) {
    return { bundle: timed.bundle, syncing: false };
  }
  return { bundle: null, syncing: true };
}

/**
 * Merges synced live BPS API records onto a base NilaiIndikator[] array (upsert by kode_bps + id_indikator + tahun).
 */
export function mergeSyncedIntoNilai(
  baseNilai: NilaiIndikator[],
  indikatorList: Indikator[],
  syncedRecords: BpsSyncedRecord[]
): NilaiIndikator[] {
  const indIdByCode = new Map<string, number>();
  for (const ind of indikatorList) {
    indIdByCode.set(ind.kode_indikator, ind.id);
  }

  const map = new Map<string, NilaiIndikator>();
  let maxId = 0;
  for (const row of baseNilai) {
    if (row.id > maxId) maxId = row.id;
    map.set(`${row.kode_bps}_${row.id_indikator}_${row.tahun}`, row);
  }

  for (const rec of syncedRecords) {
    const indId = indIdByCode.get(rec.kode_indikator);
    if (!indId) continue;
    const key = `${rec.kode_bps}_${indId}_${rec.tahun}`;
    const existing = map.get(key);
    if (existing) {
      map.set(key, {
        ...existing,
        nilai: rec.nilai,
        sumber: rec.sumber,
      });
    } else {
      maxId += 1;
      map.set(key, {
        id: maxId,
        kode_bps: rec.kode_bps,
        id_indikator: indId,
        tahun: rec.tahun,
        nilai: rec.nilai,
        sumber: rec.sumber,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.id_indikator !== b.id_indikator
      ? a.id_indikator - b.id_indikator
      : b.tahun !== a.tahun
      ? b.tahun - a.tahun
      : a.kode_bps.localeCompare(b.kode_bps)
  );
}
