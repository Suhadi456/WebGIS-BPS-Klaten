import type { Metadata } from "next";
import AdminPanelClient from "@/components/admin/AdminPanelClient";

export const metadata: Metadata = {
  title: "Panel Admin IPDS",
  description:
    "Panel administrasi Bagian IPDS BPS Kabupaten Klaten untuk pengelolaan indikator strategis Solo Raya dan titik WebGIS Klaten.",
};

export default function AdminPage() {
  return <AdminPanelClient />;
}
