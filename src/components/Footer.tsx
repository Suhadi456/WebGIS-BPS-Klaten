import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-[#081421] text-slate-400 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 pb-8 border-b border-white/10">
          <div className="space-y-2.5 max-w-xl">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-bps.webp"
                alt="Logo Resmi BPS"
                width={40}
                height={32}
                className="h-8 w-auto object-contain shrink-0"
              />
              <p className="font-display text-xl font-extrabold text-white tracking-tight">
                WebGIS Ekonomi Klaten &amp; Solo Raya
              </p>
            </div>
            <p className="text-xs leading-relaxed text-pretty">
              Seluruh data bersifat{" "}
              <span className="text-slate-200 font-semibold">
                publik (non-confidential)
              </span>{" "}
              untuk diseminasi statistik wilayah &amp; Kerja Praktik Bagian IPDS
              BPS Kabupaten Klaten.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium">
            <Link href="/" className="hover:text-white transition-colors">
              Beranda
            </Link>
            <Link
              href="/peta-klaten"
              className="hover:text-white transition-colors"
            >
              Peta 26 Kecamatan
            </Link>
            <Link href="/data" className="hover:text-white transition-colors">
              Eksplorasi Data
            </Link>
            <Link href="/admin" className="hover:text-white transition-colors">
              Admin IPDS
            </Link>
            <a
              href="/api/lokasi?format=geojson"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-sky-400 hover:text-sky-300 transition-colors"
            >
              GeoJSON API
            </a>
          </div>
        </div>

        <div className="pt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] font-tech text-slate-500">
          <span>© {new Date().getFullYear()} BPS Kabupaten Klaten — IPDS</span>
          <span>BPS Prov. Jawa Tengah · Geoportal &amp; Satu Data Klaten · BIG · Esri &amp; OSM</span>
        </div>
      </div>
    </footer>
  );
}
