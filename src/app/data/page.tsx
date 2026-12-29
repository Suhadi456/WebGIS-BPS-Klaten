import type { Metadata } from "next";
import DataExplorerClient from "@/components/data/DataExplorerClient";

export const metadata: Metadata = {
  title: "Eksplorasi Data & Komparasi Wilayah",
  description:
    "Katalog terbuka 14 indikator resmi BPS Solo Raya (2021–2025), komparasi head-to-head 2 wilayah, dan profil demografi 26 kecamatan Kabupaten Klaten.",
};

export default function DataExplorerPage() {
  return <DataExplorerClient />;
}
