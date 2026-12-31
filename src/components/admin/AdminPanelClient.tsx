"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  MapPinned,
  CloudDownload,
  LogOut,
  RotateCcw,
  UserCircle2,
} from "lucide-react";
import type { DashboardDataset, LokasiPotensi } from "@/types/database";
import {
  fetchDashboardDataset,
  fetchLokasiDataset,
  getSyncDashboardInitial,
  getSyncLokasiInitial,
  resetLocalFallbackData,
} from "@/lib/data-service";
import DataModeBanner from "@/components/DataModeBanner";
import SectionKlatenHud from "@/components/SectionKlatenHud";
import IndikatorAdminTab from "./IndikatorAdminTab";

const LokasiAdminTab = dynamic(() => import("./LokasiAdminTab"), {
  loading: () => (
    <div className="h-72 rounded-2xl bg-white/90 border border-slate-200 animate-pulse" />
  ),
});

const BpsApiSyncTab = dynamic(() => import("./BpsApiSyncTab"), {
  loading: () => (
    <div className="h-72 rounded-2xl bg-white/90 border border-slate-200 animate-pulse" />
  ),
});

export default function AdminPanelClient() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<
    "indikator" | "lokasi" | "bps-api"
  >("indikator");
  const [dashboardData, setDashboardData] = useState<DashboardDataset>(() =>
    getSyncDashboardInitial()
  );
  const [locations, setLocations] = useState<LokasiPotensi[]>(() =>
    getSyncLokasiInitial()
  );
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<"neon" | "demo">("demo");
  const [authChecking, setAuthChecking] = useState(true);

  const loadAll = useCallback(async (force = false) => {
    const [dashRes, lokRes] = await Promise.all([
      fetchDashboardDataset({ force }),
      fetchLokasiDataset({ force }),
    ]);
    setDashboardData(dashRes);
    setLocations(lokRes.lokasi);
  }, []);

  const handleMutationRefresh = useCallback(() => loadAll(true), [loadAll]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const res = await fetch("/api/auth/status", { cache: "no-store" });
        const status = (await res.json()) as {
          mode: "neon" | "demo";
          authenticated: boolean;
          email: string | null;
        };
        if (!active) return;

        if (!status.authenticated) {
          router.replace("/login?next=/admin");
          return;
        }
        setAuthMode(status.mode);
        setUserEmail(status.email ?? "Admin IPDS");
      } catch {
        if (active) {
          router.replace("/login?next=/admin");
          return;
        }
      }

      if (active) setAuthChecking(false);
      await loadAll(false);
    };
    init();
    return () => {
      active = false;
    };
  }, [router, loadAll]);

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  };

  const handleResetLocal = async () => {
    const ok = window.confirm(
      "Kembalikan seluruh data lokal ke dataset resmi awal BPS 2021–2025 & 292 titik Klaten?"
    );
    if (!ok) return;
    resetLocalFallbackData();
    await loadAll(true);
  };

  if (authChecking) {
    return (
      <div className="canvas-paper relative min-h-dvh overflow-hidden">
        <SectionKlatenHud theme="light" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-10 space-y-5">
          <div className="h-20 rounded-2xl bg-white/90 border border-slate-200 animate-pulse" />
          <div className="h-96 rounded-2xl bg-white/90 border border-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="canvas-paper relative min-h-dvh overflow-hidden">
      <SectionKlatenHud theme="light" />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-12 space-y-5">
        {/* Clean Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#0F3D6E] leading-tight">
              Panel Admin Bagian IPDS
            </h1>
            <p className="text-sm text-slate-600">
              Kelola seri nilai indikator strategis Solo Raya, titik WebGIS 26
              kecamatan Klaten, dan konektor Web API BPS RI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {authMode === "demo" && (
              <button
                type="button"
                onClick={handleResetLocal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <RotateCcw className="size-3.5" />
                Reset Data Lokal
              </button>
            )}

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700">
              <UserCircle2 className="size-4 text-[#0F3D6E]" />
              {userEmail}
              <span
                className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-tech font-bold ${
                  authMode === "neon"
                    ? "bg-teal-50 text-[#0D9488]"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {authMode === "neon" ? "Neon Live" : "Demo"}
              </span>
            </span>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="size-3.5" />
              Keluar
            </button>
          </div>
        </section>

        <DataModeBanner mode={dashboardData.mode} compact />

        {/* Segmented Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab("indikator")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "indikator"
                ? "bg-[#0F3D6E] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            }`}
          >
            <BarChart3 className="size-4" />
            Nilai Indikator
            <span
              className={`text-[11px] px-1.5 py-0.5 rounded-md tabular-nums ${
                activeTab === "indikator"
                  ? "bg-white/15 text-sky-100"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {dashboardData.nilaiIndikator.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("lokasi")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "lokasi"
                ? "bg-[#0F3D6E] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            }`}
          >
            <MapPinned className="size-4" />
            Titik Ekonomi &amp; Wisata
            <span
              className={`text-[11px] px-1.5 py-0.5 rounded-md tabular-nums ${
                activeTab === "lokasi"
                  ? "bg-white/15 text-sky-100"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {locations.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("bps-api")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "bps-api"
                ? "bg-[#0F3D6E] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            }`}
          >
            <CloudDownload className="size-4" />
            Web API BPS RI
          </button>
        </div>

        {/* Active Tab Content */}
        {activeTab === "indikator" ? (
          <IndikatorAdminTab
            wilayah={dashboardData.wilayah}
            indikator={dashboardData.indikator}
            nilaiIndikator={dashboardData.nilaiIndikator}
            onRefresh={handleMutationRefresh}
          />
        ) : activeTab === "lokasi" ? (
          <LokasiAdminTab
            locations={locations}
            onRefresh={handleMutationRefresh}
          />
        ) : (
          <BpsApiSyncTab
            indikatorList={dashboardData.indikator}
            onRefresh={handleMutationRefresh}
          />
        )}
      </div>
    </div>
  );
}
