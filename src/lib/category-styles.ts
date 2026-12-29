import type { KategoriLokasi } from "@/types/database";

export interface CategoryVisualConfig {
  label: KategoriLokasi;
  shortLabel: string;
  hex: string;
  badgeClass: string;
  dotClass: string;
  chipActiveClass: string;
  svgPath: string;
}

export const CATEGORY_STYLES: Record<KategoriLokasi, CategoryVisualConfig> = {
  Pariwisata: {
    label: "Pariwisata",
    shortLabel: "Pariwisata",
    hex: "#0D9488",
    badgeClass: "bg-teal-50 text-teal-800 border border-teal-200",
    dotClass: "bg-[#0D9488]",
    chipActiveClass: "bg-[#0D9488] text-white border-[#0D9488]",
    svgPath:
      '<path d="m8 3 4 8 5-5 5 15H2L8 3z" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  "Pasar/Perdagangan": {
    label: "Pasar/Perdagangan",
    shortLabel: "Pasar",
    hex: "#0284C7",
    badgeClass: "bg-sky-50 text-sky-800 border border-sky-200",
    dotClass: "bg-[#0284C7]",
    chipActiveClass: "bg-[#0284C7] text-white border-[#0284C7]",
    svgPath:
      '<path d="M3 9h18l-1.5 11h-15L3 9Z" stroke="white" stroke-width="2" stroke-linejoin="round" fill="none"/><path d="M8 9V6a4 4 0 0 1 8 0v3" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>',
  },
  "Sentra UMKM/Industri": {
    label: "Sentra UMKM/Industri",
    shortLabel: "UMKM/Industri",
    hex: "#D97706",
    badgeClass: "bg-amber-50 text-amber-800 border border-amber-200",
    dotClass: "bg-[#D97706]",
    chipActiveClass: "bg-[#D97706] text-white border-[#D97706]",
    svgPath:
      '<path d="M2 20h20M4 20V10l6 4V10l6 4V6h4v14" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
};
