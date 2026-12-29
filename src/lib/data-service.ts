import type {
  DashboardDataset,
  Indikator,
  LokasiDataset,
  LokasiPotensi,
  NilaiIndikator,
  Wilayah,
} from "@/types/database";
import {
  JATENG_BENCHMARK,
  MOCK_INDIKATOR,
  MOCK_LOKASI_POTENSI,
  MOCK_NILAI_INDIKATOR,
  MOCK_WILAYAH,
} from "./mock-data";
import { createSupabaseBrowserClient } from "./supabase/client";
import { isSupabaseConfigured } from "./supabase/config";

const LOCAL_NILAI_KEY = "bps_klaten_local_nilai_v4";
const LOCAL_LOKASI_KEY = "bps_klaten_local_lokasi_v4";
const CLIENT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes instant browser memory cache

let clientDashboardCache: {
  data: DashboardDataset;
  expiresAt: number;
} | null = null;
let clientDashboardInFlight: Promise<DashboardDataset> | null = null;

let clientLokasiCache: {
  data: LokasiDataset;
  expiresAt: number;
} | null = null;
let clientLokasiInFlight: Promise<LokasiDataset> | null = null;

const geoJsonMemoryCache = new Map<string, unknown>();

const BASELINE_DASHBOARD: DashboardDataset = {
  wilayah: MOCK_WILAYAH,
  indikator: MOCK_INDIKATOR,
  nilaiIndikator: MOCK_NILAI_INDIKATOR,
  jatengBenchmark: JATENG_BENCHMARK,
  mode: "local",
};

export function invalidateClientDataCache(): void {
  clientDashboardCache = null;
  clientDashboardInFlight = null;
  clientLokasiCache = null;
  clientLokasiInFlight = null;
}

/**
 * Synchronous, SSR/hydration-safe initial state for instant 0ms tab switches:
 * - On client-side navigation after first load, returns the warm in-memory dataset immediately.
 * - On SSR / cold hard refresh, returns deterministic embedded BPS baseline (zero blank loading screen).
 */
export function getSyncDashboardInitial(): DashboardDataset {
  if (typeof window !== "undefined" && clientDashboardCache) {
    return clientDashboardCache.data;
  }
  return BASELINE_DASHBOARD;
}

export function getSyncLokasiInitial(): LokasiPotensi[] {
  if (typeof window !== "undefined" && clientLokasiCache) {
    return clientLokasiCache.data.lokasi;
  }
  return MOCK_LOKASI_POTENSI;
}

/**
 * Fetches static GeoJSON once per browser session and serves from memory on subsequent tab switches.
 */
export async function fetchGeoJsonCached<T>(url: string): Promise<T> {
  const existing = geoJsonMemoryCache.get(url);
  if (existing) {
    return existing as T;
  }
  const res = await fetch(url, { cache: "force-cache" });
  const json = (await res.json()) as T;
  geoJsonMemoryCache.set(url, json);
  return json;
}

function readLocalStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in fallback mode
  }
}

export function resetLocalFallbackData(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LOCAL_NILAI_KEY);
  window.localStorage.removeItem(LOCAL_LOKASI_KEY);
  invalidateClientDataCache();
}

export async function fetchDashboardDataset(options?: {
  force?: boolean;
}): Promise<DashboardDataset> {
  const now = Date.now();
  if (
    typeof window !== "undefined" &&
    !options?.force &&
    clientDashboardCache &&
    clientDashboardCache.expiresAt > now
  ) {
    return clientDashboardCache.data;
  }

  if (typeof window !== "undefined" && !options?.force && clientDashboardInFlight) {
    return clientDashboardInFlight;
  }

  const run = async (): Promise<DashboardDataset> => {
    // Always try server-side /api/dashboard first so live BPS Web API auto-sync
    // (cached in server memory + disk) and Supabase PostgreSQL work without exposing keys!
    if (typeof window !== "undefined") {
      try {
        const endpoint = options?.force
          ? "/api/dashboard?refresh=1"
          : "/api/dashboard";
        const res = await fetch(endpoint, {
          cache: options?.force ? "no-store" : "default",
        });
        if (res.ok) {
          let apiData = (await res.json()) as DashboardDataset;
          if (apiData.mode !== "supabase") {
            const localEdits = readLocalStorage<NilaiIndikator[] | null>(
              LOCAL_NILAI_KEY,
              null
            );
            if (localEdits && localEdits.length > 0) {
              const merged = new Map<string, NilaiIndikator>();
              for (const row of apiData.nilaiIndikator) {
                merged.set(
                  `${row.kode_bps}_${row.id_indikator}_${row.tahun}`,
                  row
                );
              }
              for (const row of localEdits) {
                merged.set(
                  `${row.kode_bps}_${row.id_indikator}_${row.tahun}`,
                  row
                );
              }
              apiData = {
                ...apiData,
                nilaiIndikator: Array.from(merged.values()),
              };
            }
          }

          // If server is still warming up cold BPS live sync in background, keep short TTL
          const ttl = apiData.bpsLiveMeta?.syncing ? 2500 : CLIENT_CACHE_TTL_MS;
          clientDashboardCache = {
            data: apiData,
            expiresAt: Date.now() + ttl,
          };
          return apiData;
        }
      } catch {
        // Fall through to direct Supabase / local mock fallback
      }
    }

    if (isSupabaseConfigured()) {
      const supabase = createSupabaseBrowserClient();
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
          const result: DashboardDataset = {
            wilayah: (wRes.data as Wilayah[]) ?? [],
            indikator: (iRes.data as Indikator[]) ?? [],
            nilaiIndikator: ((nRes.data as NilaiIndikator[]) ?? []).map(
              (row) => ({
                ...row,
                nilai: Number(row.nilai),
              })
            ),
            jatengBenchmark: JATENG_BENCHMARK,
            mode: "supabase",
          };
          clientDashboardCache = {
            data: result,
            expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
          };
          return result;
        }
      }
    }

    const fallback: DashboardDataset = {
      wilayah: MOCK_WILAYAH,
      indikator: MOCK_INDIKATOR,
      nilaiIndikator: readLocalStorage<NilaiIndikator[]>(
        LOCAL_NILAI_KEY,
        MOCK_NILAI_INDIKATOR
      ),
      jatengBenchmark: JATENG_BENCHMARK,
      mode: "local",
    };
    if (typeof window !== "undefined") {
      clientDashboardCache = {
        data: fallback,
        expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
      };
    }
    return fallback;
  };

  if (typeof window !== "undefined") {
    const p = run().finally(() => {
      if (clientDashboardInFlight === p) clientDashboardInFlight = null;
    });
    clientDashboardInFlight = p;
    return p;
  }

  return run();
}

export async function fetchLokasiDataset(options?: {
  force?: boolean;
}): Promise<LokasiDataset> {
  const now = Date.now();
  if (
    typeof window !== "undefined" &&
    !options?.force &&
    clientLokasiCache &&
    clientLokasiCache.expiresAt > now
  ) {
    return clientLokasiCache.data;
  }

  if (typeof window !== "undefined" && !options?.force && clientLokasiInFlight) {
    return clientLokasiInFlight;
  }

  const run = async (): Promise<LokasiDataset> => {
    if (isSupabaseConfigured()) {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { data, error } = await supabase
          .from("lokasi_potensi")
          .select("*")
          .order("nama_lokasi");

        if (!error && data) {
          const result: LokasiDataset = {
            lokasi: (data as LokasiPotensi[]).map((item) => ({
              ...item,
              latitude: Number(item.latitude),
              longitude: Number(item.longitude),
            })),
            mode: "supabase",
          };
          clientLokasiCache = {
            data: result,
            expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
          };
          return result;
        }
      }
    }

    const fallback: LokasiDataset = {
      lokasi: readLocalStorage<LokasiPotensi[]>(
        LOCAL_LOKASI_KEY,
        MOCK_LOKASI_POTENSI
      ),
      mode: "local",
    };
    if (typeof window !== "undefined") {
      clientLokasiCache = {
        data: fallback,
        expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
      };
    }
    return fallback;
  };

  if (typeof window !== "undefined") {
    const p = run().finally(() => {
      if (clientLokasiInFlight === p) clientLokasiInFlight = null;
    });
    clientLokasiInFlight = p;
    return p;
  }

  return run();
}

export type NilaiUpsertPayload = Omit<NilaiIndikator, "id" | "updated_at"> & {
  id?: number;
};

export async function upsertNilaiIndikator(
  payload: NilaiUpsertPayload
): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase.from("nilai_indikator").upsert(
        {
          kode_bps: payload.kode_bps,
          id_indikator: payload.id_indikator,
          tahun: payload.tahun,
          nilai: payload.nilai,
          sumber: payload.sumber,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "kode_bps,id_indikator,tahun" }
      );
      if (error) return { ok: false, error: error.message };
      invalidateClientDataCache();
      return { ok: true };
    }
  }

  const existing = readLocalStorage<NilaiIndikator[]>(
    LOCAL_NILAI_KEY,
    MOCK_NILAI_INDIKATOR
  );
  const idx = existing.findIndex(
    (item) =>
      (payload.id !== undefined && item.id === payload.id) ||
      (item.kode_bps === payload.kode_bps &&
        item.id_indikator === payload.id_indikator &&
        item.tahun === payload.tahun)
  );

  if (idx >= 0) {
    existing[idx] = {
      ...existing[idx],
      kode_bps: payload.kode_bps,
      id_indikator: payload.id_indikator,
      tahun: payload.tahun,
      nilai: payload.nilai,
      sumber: payload.sumber,
      updated_at: new Date().toISOString(),
    };
  } else {
    const nextId =
      existing.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    existing.push({
      id: nextId,
      kode_bps: payload.kode_bps,
      id_indikator: payload.id_indikator,
      tahun: payload.tahun,
      nilai: payload.nilai,
      sumber: payload.sumber,
      updated_at: new Date().toISOString(),
    });
  }

  writeLocalStorage(LOCAL_NILAI_KEY, existing);
  invalidateClientDataCache();
  return { ok: true };
}

export async function bulkUpsertNilaiIndikator(
  rows: NilaiUpsertPayload[]
): Promise<{ ok: boolean; count: number; error?: string }> {
  if (rows.length === 0) {
    return { ok: false, count: 0, error: "Tidak ada baris data yang valid." };
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase.from("nilai_indikator").upsert(
        rows.map((r) => ({
          kode_bps: r.kode_bps,
          id_indikator: r.id_indikator,
          tahun: r.tahun,
          nilai: r.nilai,
          sumber: r.sumber,
          updated_at: new Date().toISOString(),
        })),
        { onConflict: "kode_bps,id_indikator,tahun" }
      );
      if (error) return { ok: false, count: 0, error: error.message };
      invalidateClientDataCache();
      return { ok: true, count: rows.length };
    }
  }

  const existing = readLocalStorage<NilaiIndikator[]>(
    LOCAL_NILAI_KEY,
    MOCK_NILAI_INDIKATOR
  );
  let nextId = existing.reduce((max, item) => Math.max(max, item.id), 0) + 1;

  for (const row of rows) {
    const idx = existing.findIndex(
      (item) =>
        item.kode_bps === row.kode_bps &&
        item.id_indikator === row.id_indikator &&
        item.tahun === row.tahun
    );
    if (idx >= 0) {
      existing[idx] = {
        ...existing[idx],
        nilai: row.nilai,
        sumber: row.sumber,
        updated_at: new Date().toISOString(),
      };
    } else {
      existing.push({
        id: nextId++,
        kode_bps: row.kode_bps,
        id_indikator: row.id_indikator,
        tahun: row.tahun,
        nilai: row.nilai,
        sumber: row.sumber,
        updated_at: new Date().toISOString(),
      });
    }
  }

  writeLocalStorage(LOCAL_NILAI_KEY, existing);
  invalidateClientDataCache();
  return { ok: true, count: rows.length };
}

export async function deleteNilaiIndikator(
  id: number
): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase
        .from("nilai_indikator")
        .delete()
        .eq("id", id);
      if (error) return { ok: false, error: error.message };
      invalidateClientDataCache();
      return { ok: true };
    }
  }

  const existing = readLocalStorage<NilaiIndikator[]>(
    LOCAL_NILAI_KEY,
    MOCK_NILAI_INDIKATOR
  );
  writeLocalStorage(
    LOCAL_NILAI_KEY,
    existing.filter((item) => item.id !== id)
  );
  invalidateClientDataCache();
  return { ok: true };
}

export type LokasiUpsertPayload = Omit<LokasiPotensi, "id" | "updated_at"> & {
  id?: number;
};

export async function saveLokasiPotensi(
  payload: LokasiUpsertPayload
): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      if (payload.id) {
        const { error } = await supabase
          .from("lokasi_potensi")
          .update({
            nama_lokasi: payload.nama_lokasi,
            kategori: payload.kategori,
            kecamatan: payload.kecamatan,
            alamat: payload.alamat,
            latitude: payload.latitude,
            longitude: payload.longitude,
            deskripsi: payload.deskripsi,
            sumber: payload.sumber,
            updated_at: new Date().toISOString(),
          })
          .eq("id", payload.id);
        if (error) return { ok: false, error: error.message };
        invalidateClientDataCache();
        return { ok: true };
      } else {
        const { error } = await supabase.from("lokasi_potensi").insert({
          nama_lokasi: payload.nama_lokasi,
          kategori: payload.kategori,
          kecamatan: payload.kecamatan,
          alamat: payload.alamat,
          latitude: payload.latitude,
          longitude: payload.longitude,
          deskripsi: payload.deskripsi,
          sumber: payload.sumber,
        });
        if (error) return { ok: false, error: error.message };
        invalidateClientDataCache();
        return { ok: true };
      }
    }
  }

  const existing = readLocalStorage<LokasiPotensi[]>(
    LOCAL_LOKASI_KEY,
    MOCK_LOKASI_POTENSI
  );
  if (payload.id) {
    const idx = existing.findIndex((item) => item.id === payload.id);
    if (idx >= 0) {
      existing[idx] = {
        ...existing[idx],
        ...payload,
        id: payload.id,
        updated_at: new Date().toISOString(),
      };
    }
  } else {
    const nextId =
      existing.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    existing.push({
      id: nextId,
      nama_lokasi: payload.nama_lokasi,
      kategori: payload.kategori,
      kecamatan: payload.kecamatan,
      alamat: payload.alamat,
      latitude: payload.latitude,
      longitude: payload.longitude,
      deskripsi: payload.deskripsi,
      sumber: payload.sumber,
      updated_at: new Date().toISOString(),
    });
  }

  writeLocalStorage(LOCAL_LOKASI_KEY, existing);
  invalidateClientDataCache();
  return { ok: true };
}

export async function bulkUpsertLokasiPotensi(
  rows: LokasiUpsertPayload[]
): Promise<{ ok: boolean; count: number; error?: string }> {
  if (rows.length === 0) {
    return { ok: false, count: 0, error: "Tidak ada baris lokasi yang valid." };
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase.from("lokasi_potensi").insert(
        rows.map((r) => ({
          nama_lokasi: r.nama_lokasi,
          kategori: r.kategori,
          kecamatan: r.kecamatan,
          alamat: r.alamat,
          latitude: r.latitude,
          longitude: r.longitude,
          deskripsi: r.deskripsi,
          sumber: r.sumber,
        }))
      );
      if (error) return { ok: false, count: 0, error: error.message };
      invalidateClientDataCache();
      return { ok: true, count: rows.length };
    }
  }

  const existing = readLocalStorage<LokasiPotensi[]>(
    LOCAL_LOKASI_KEY,
    MOCK_LOKASI_POTENSI
  );
  let nextId = existing.reduce((max, item) => Math.max(max, item.id), 0) + 1;

  for (const r of rows) {
    const idx = existing.findIndex(
      (item) =>
        item.nama_lokasi.toLowerCase() === r.nama_lokasi.toLowerCase() &&
        item.kecamatan.toLowerCase() === r.kecamatan.toLowerCase()
    );
    if (idx >= 0) {
      existing[idx] = {
        ...existing[idx],
        ...r,
        id: existing[idx].id,
        updated_at: new Date().toISOString(),
      };
    } else {
      existing.push({
        id: nextId++,
        nama_lokasi: r.nama_lokasi,
        kategori: r.kategori,
        kecamatan: r.kecamatan,
        alamat: r.alamat,
        latitude: r.latitude,
        longitude: r.longitude,
        deskripsi: r.deskripsi,
        sumber: r.sumber,
        updated_at: new Date().toISOString(),
      });
    }
  }

  writeLocalStorage(LOCAL_LOKASI_KEY, existing);
  invalidateClientDataCache();
  return { ok: true, count: rows.length };
}

export async function deleteLokasiPotensi(
  id: number
): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase
        .from("lokasi_potensi")
        .delete()
        .eq("id", id);
      if (error) return { ok: false, error: error.message };
      invalidateClientDataCache();
      return { ok: true };
    }
  }

  const existing = readLocalStorage<LokasiPotensi[]>(
    LOCAL_LOKASI_KEY,
    MOCK_LOKASI_POTENSI
  );
  writeLocalStorage(
    LOCAL_LOKASI_KEY,
    existing.filter((item) => item.id !== id)
  );
  invalidateClientDataCache();
  return { ok: true };
}
