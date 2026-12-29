import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";
import AppShellChrome from "@/components/AppShellChrome";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const fontDisplay = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display-next",
  display: "swap",
});

const fontSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-next",
  display: "swap",
});

const fontTech = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-tech-next",
  display: "swap",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono-next",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ? process.env.NEXT_PUBLIC_SITE_URL
  : process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "WebGIS Ekonomi Klaten & Indikator Strategis Solo Raya — BPS Klaten",
    template: "%s | WebGIS BPS Kabupaten Klaten",
  },
  description:
    "Portal WebGIS Pemetaan Ekonomi 26 Kecamatan Kabupaten Klaten (LBS + GEOINT) & Observatorium 14 Indikator Strategis Solo Raya — BPS Kabupaten Klaten (Bagian IPDS).",
  keywords: [
    "BPS Kabupaten Klaten",
    "WebGIS Klaten",
    "Indikator Strategis Solo Raya",
    "IPDS BPS",
    "Peta Ekonomi Klaten",
    "Pariwisata UMKM Pasar Klaten",
  ],
  openGraph: {
    title: "WebGIS Ekonomi Klaten & Indikator Strategis Solo Raya — BPS Klaten",
    description:
      "Observatorium 14 indikator resmi BPS Solo Raya (Auto-Sync Web API BPS RI) & WebGIS 292 titik ekonomi lintas 26 kecamatan Kabupaten Klaten.",
    locale: "id_ID",
    type: "website",
    siteName: "BPS Kabupaten Klaten — Bagian IPDS",
  },
  twitter: {
    card: "summary_large_image",
    title: "WebGIS Ekonomi Klaten & Indikator Strategis Solo Raya",
    description:
      "Portal statistik 7 Kab/Kota Solo Raya & WebGIS LBS/GEOINT 26 Kecamatan Kabupaten Klaten — Bagian IPDS BPS Klaten.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabaseReady = isSupabaseConfigured();

  return (
    <html
      lang="id"
      className={`${fontDisplay.variable} ${fontSans.variable} ${fontTech.variable} ${fontMono.variable}`}
    >
      <body className="min-h-dvh flex flex-col bg-[#F3EFE6] text-[#0B1626]">
        <AppShellChrome supabaseReady={supabaseReady}>{children}</AppShellChrome>
      </body>
    </html>
  );
}
