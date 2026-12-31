import type {
  DashboardDataset,
  LokasiDataset,
  LokasiPotensi,
  NilaiIndikator,
} from "@/types/database";
import {
  JATENG_BENCHMARK,
  MOCK_INDIKATOR,
  MOCK_LOKASI_POTENSI,
  MOCK_NILAI_INDIKATOR,
  MOCK_WILAYAH,
} from "./mock-data";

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

  if (
    typeof window !== "undefined" &&
    !options?.force &&
    clientDashboardInFlight
  ) {
    return clientDashboardInFlight;
  }

  const run = async (): Promise<DashboardDataset> => {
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
          if (apiData.mode !== "neon") {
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

          const ttl = apiData.bpsLiveMeta?.syncing ? 2500 : CLIENT_CACHE_TTL_MS;
          clientDashboardCache = {
            data: apiData,
            expiresAt: Date.now() + ttl,
          };
          return apiData;
        }
      } catch {
        // Fall through to local mock fallback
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
    if (typeof window !== "undefined") {
      try {
        const res = await fetch("/api/lokasi", {
          cache: options?.force ? "no-store" : "default",
        });
        if (res.ok) {
          const apiData = (await res.json()) as {
            mode: "neon" | "local";
            lokasi: LokasiPotensi[];
          };
          if (apiData.mode === "neon") {
            const result: LokasiDataset = {
              lokasi: apiData.lokasi,
              mode: "neon",
            };
            clientLokasiCache = {
              data: result,
              expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
            };
            return result;
          }
        }
      } catch {
        // Fall through to local dataset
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
  try {
    const res = await fetch("/api/admin/nilai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      mode?: "neon" | "demo";
      error?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error ?? "Gagal menyimpan nilai indikator.",
      };
    }

    if (data.mode === "neon") {
      invalidateClientDataCache();
      return { ok: true };
    }
  } catch {
    return {
      ok: false,
      error: "Gagal menghubungi server API admin.",
    };
  }

  // Mode Demo Lokal: simpan perubahan ke localStorage browser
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

  try {
    const res = await fetch("/api/admin/nilai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      mode?: "neon" | "demo";
      count?: number;
      error?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        count: 0,
        error: data.error ?? "Gagal mengimpor nilai indikator.",
      };
    }

    if (data.mode === "neon") {
      invalidateClientDataCache();
      return { ok: true, count: data.count ?? rows.length };
    }
  } catch {
    return {
      ok: false,
      count: 0,
      error: "Gagal menghubungi server API admin.",
    };
  }

  // Mode Demo Lokal: simpan ke localStorage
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
  try {
    const res = await fetch(`/api/admin/nilai?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      mode?: "neon" | "demo";
      error?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error ?? "Gagal menghapus nilai indikator.",
      };
    }

    if (data.mode === "neon") {
      invalidateClientDataCache();
      return { ok: true };
    }
  } catch {
    return { ok: false, error: "Gagal menghubungi server API admin." };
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
  try {
    const res = await fetch("/api/admin/lokasi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      mode?: "neon" | "demo";
      error?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error ?? "Gagal menyimpan titik lokasi.",
      };
    }

    if (data.mode === "neon") {
      invalidateClientDataCache();
      return { ok: true };
    }
  } catch {
    return { ok: false, error: "Gagal menghubungi server API admin." };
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

  try {
    const res = await fetch("/api/admin/lokasi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      mode?: "neon" | "demo";
      count?: number;
      error?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        count: 0,
        error: data.error ?? "Gagal mengimpor titik lokasi.",
      };
    }

    if (data.mode === "neon") {
      invalidateClientDataCache();
      return { ok: true, count: data.count ?? rows.length };
    }
  } catch {
    return {
      ok: false,
      count: 0,
      error: "Gagal menghubungi server API admin.",
    };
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
  try {
    const res = await fetch(`/api/admin/lokasi?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      mode?: "neon" | "demo";
      error?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error ?? "Gagal menghapus lokasi.",
      };
    }

    if (data.mode === "neon") {
      invalidateClientDataCache();
      return { ok: true };
    }
  } catch {
    return { ok: false, error: "Gagal menghubungi server API admin." };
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
