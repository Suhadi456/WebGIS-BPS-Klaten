"use client";

import dynamic from "next/dynamic";

const KlatenGpsWorkbench = dynamic(() => import("./KlatenGpsWorkbench"), {
  ssr: false,
  loading: () => (
    <div className="h-dvh w-full canvas-paper flex flex-col items-center justify-center gap-3">
      <div className="size-10 rounded-full border-3 border-[#005BAA] border-t-transparent animate-spin" />
      <p className="font-tech text-xs font-bold text-[#0F3D6E]">
        Menyiapkan WebGIS 26 Kecamatan Kabupaten Klaten (LBS + GEOINT)...
      </p>
    </div>
  ),
});

export default function KlatenWebGIS() {
  return <KlatenGpsWorkbench />;
}
