import type { Metadata } from "next";
import KlatenWebGIS from "@/components/webgis/KlatenWebGIS";

export const metadata: Metadata = {
  title: "Peta Ekonomi & Wisata Klaten",
  description:
    "WebGIS interaktif persebaran lokasi pariwisata, pasar/perdagangan, dan sentra UMKM/industri Kabupaten Klaten.",
};

export default function PetaKlatenPage() {
  return <KlatenWebGIS />;
}
