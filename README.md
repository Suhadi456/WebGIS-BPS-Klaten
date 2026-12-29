# WebGIS Pemetaan Ekonomi Klaten & Indikator Strategis Solo Raya

Aplikasi web full-stack siap deploy ke Vercel untuk diseminasi statistik wilayah **BPS Kabupaten Klaten (Bagian IPDS)** yang menyajikan 4 modul utama:

1. **Portal & Observatory Solo Raya (`/`)** — Perbandingan **14 indikator resmi BPS Provinsi Jawa Tengah (2021–2025, 490 rekaman)** dalam 4 domain (*Kemiskinan & Ketimpangan*, *IPM & Kualitas*, *Ekonomi & PDRB*, *Tenaga Kerja & UMK*) lintas 7 kabupaten/kota Solo Raya (Boyolali, Klaten, Sukoharjo, Wonogiri, Karanganyar, Sragen, dan Kota Surakarta) dilengkapi benchmark Provinsi Jawa Tengah, *Smart Insight* otomatis, **Peta Choropleth GeoJSON asli** tanpa watermark, grafik peringkat, tren 5 tahun, struktur 9 sektor PDRB Klaten, dan kuadran IPM × Kemiskinan.
2. **WebGIS Interaktif 26 Kecamatan Kabupaten Klaten (`/peta-klaten`)** — Workbench GIS *full-viewport* (`100dvh`) bergaya **LBS & GEOINT** menggunakan Leaflet natif (`preferCanvas: true`), **batas 26 kecamatan teroptimasi (34,5 KB)**, **292 titik ekonomi & pariwisata resmi terverifikasi** di seluruh 26 kecamatan (*140 Pariwisata*, *92 Pasar/Perdagangan*, *60 Sentra UMKM/Industri*), dilengkapi:
   - **Mode Eksplorasi (LBS)**: GPS Real-time / Pin Manual di peta, radius pencarian (`1–15 km`), MarkerCluster, perhitungan rute jalan OSRM (+ fallback estimasi) & tombol Google Maps.
   - **Mode Spasial (GEOINT)**: Heatmap kepadatan (`leaflet.heat`), choropleth 26 kecamatan in-place, analisis buffer jangkauan & **Zona Blank Spot (`@turf/turf`)**, KPI spasial, dan tabel prioritas blank spot per kecamatan.
3. **Katalog & Komparator Data (`/data`)** — Perbandingan *head-to-head* 2 wilayah sekaligus pada 14 indikator dengan selisih warna kontras hijau/merah, tabel 7 wilayah Solo Raya yang dapat diurutkan dengan *inline sparkline* 5 tahun, serta tabel profil demografi 26 kecamatan Kabupaten Klaten (pencarian, sortir, bar kepadatan, tautan langsung ke peta, ekspor CSV & JSON).
4. **Login (`/login`) & Panel Admin IPDS (`/admin`)** — Proteksi rute Supabase Auth (dengan fallback lokal `localStorage` otomatis bila env belum diisi), manajemen nilai indikator (CRUD + **Impor Massal CSV** + Unduh Template CSV), manajemen titik lokasi dengan **Peta Pemilih Koordinat**, serta tab **Sinkronisasi Web API BPS RI (`webapi.bps.go.id`)** untuk menarik katalog variabel dan data numerik 7 wilayah Solo Raya.

---

## Arsitektur & Teknologi yang Digunakan (*Tech Stack*)

Aplikasi ini dibangun sebagai aplikasi web **full-stack modern** dalam satu repositori (frontend + backend API):

| Lapisan | Teknologi / Pustaka | Peran dalam Aplikasi |
| :--- | :--- | :--- |
| **Framework Full-Stack** | **Next.js 15 (App Router)**, **React 19**, **TypeScript** | Antarmuka web responsif sekaligus backend REST API (`/api/dashboard`, `/api/lokasi`, `/api/kecamatan`, `/api/bps-sync`). |
| **UI & Animasi** | **Tailwind CSS v4**, **Framer Motion**, **Lucide React** | Tata letak modern, palet Tri-Warna BPS, motif latar Wayang Gunungan & Batik Kawung, serta animasi transisi. |
| **WebGIS & Analisis Spasial** | **Leaflet.js**, **`leaflet.markercluster`**, **`leaflet.heat`**, **`@turf/turf`** | Peta interaktif berbasis canvas (`ssr: false`), pengelompokan 292 pin, *heatmap* kepadatan, *buffer* radius layanan, dan perhitungan **Zona Blank Spot**. |
| **Routing / Navigasi** | **OSRM Public API** (`router.project-osrm.org`) + **Haversine** | Menghitung rute jalan terpendek & estimasi waktu tempuh dari GPS/Pin Manual ke lokasi tujuan (dengan *fallback* estimasi otomatis). |
| **Grafik & CSV** | **Recharts**, **PapaParse** | Grafik garis tren 5 tahun, kuadran IPM × Kemiskinan, serta ekspor & impor massal CSV resmi BPS. |
| **Database & Auth** | **Supabase (PostgreSQL + RLS + Supabase Auth)** | Penyimpanan 5 tabel relasional (`wilayah`, `indikator`, `nilai_indikator`, `lokasi_potensi`, `admin_profiles`) dengan keamanan *Row Level Security* serta *fallback* otomatis `localStorage` jika database belum dihubungkan. |
| **Hosting** | **Vercel** | Deploy gratis otomatis langsung dari GitHub. |

---

## Sumber Peta (*Basemap* & Batas Administrasi)

Pemetaan dalam aplikasi ini memisahkan dua lapisan utama:

1. **Peta Dasar (*Basemap Tiles*) — dimuat langsung secara *real-time* (gratis, tanpa watermark):**
   - **OpenStreetMap (`tile.openstreetmap.org`)** — *default* pada WebGIS 26 Kecamatan (`/peta-klaten`).
   - **Esri World Imagery (`server.arcgisonline.com/.../World_Imagery`)** — citra satelit resolusi tinggi, *default* pada Peta Choropleth Solo Raya (`/`).
   - **Esri World Street Map** & **Esri World Light Gray Canvas** — opsi tambahan pengalih *basemap* di kedua peta (dikelola terpusat di `src/lib/map-tiles.ts`).
2. **Poligon Batas Administrasi (*GeoJSON*):**
   - `public/geojson/soloraya.geojson` (**23,9 KB**): Batas 7 kabupaten/kota Solo Raya (berkode BPS `3309`–`3372`) bersumber dari batas administrasi **BIG / Kemendagri**.
   - `public/geojson/klaten_kecamatan.geojson` (**34,5 KB**): Batas **26 kecamatan Kabupaten Klaten** yang digabung (*dissolve/union*) dan disederhanakan (*simplify*) menggunakan `@turf/turf` dari **401 poligon desa/kelurahan resmi Kabupaten Klaten** agar ukuran file ringan (~10× lebih kecil) dan tampil instan di browser.

---

## Sumber Data & Cara Pengambilannya (*Data Acquisition*)

Seluruh data dalam aplikasi bersifat **publik (*non-confidential*)** dan dikumpulkan melalui kombinasi ekstraksi terbuka otomatis (*ETL*) serta publikasi resmi instansi pemerintah:

### 1. Data Statistik BPS (14 Indikator Solo Raya & Demografi 26 Kecamatan)
- **Sumber:** Publikasi resmi & **Web API Resmi BPS RI (`webapi.bps.go.id/v1/api/`)** domain **`3300` (Provinsi Jawa Tengah — Rekap 35 Kab/Kota)** dan BPS Kabupaten Klaten.
- **Pemetaan Terverifikasi 14 Variabel Resmi BPS (`src/lib/bps-var-map.ts`):**
  - `KEMISKINAN` (`var=34, turvar=55`), `JML_MISKIN` (`var=34, turvar=50`), `GARIS_MISKIN` (`var=34, turvar=49`), `GINI` (`var=58`), `IPM` (`var=2034` Metode Baru SP2020), `UHH` (`var=2412`), `HLS` (`var=2413`), `RLS` (`var=2414`), `PDRB` (`var=1743`), `PDRB_KAPITA` (`var=1746`), `PENGELUARAN_KAP` (`var=2415`), `TPT` (`var=64`), `TPAK` (`var=63`), dan `UMK` (`var=708`).
- **Cara Pengambilan & Pembaruan Otomatis (*Auto-Sync*):**
  1. **Auto-Sync Live Server (`/api/dashboard`):** Saat `BPS_WEBAPI_KEY` terpasang di `.env.local` / Vercel, server secara otomatis menarik data terbaru (dalam *chunk* 3 tahun sesuai aturan API BPS v1, hingga tahun berjalan termasuk **2026**+) untuk seluruh 14 indikator dan menyimpannya dalam cache server 6 jam.
  2. **Jadwal Otomatis Vercel Cron (`/api/cron/bps-auto-sync` + `vercel.json`):** Terjadwal otomatis setiap tanggal 1 tiap bulan (`0 2 1 * *`) untuk menarik seluruh 14 indikator dan langsung melakukan `UPSERT` ke Supabase PostgreSQL (serta bisa dipicu kapan saja lewat tombol 1-klik **"Sinkronkan Semua 14 Indikator Sekarang"** di `/admin` → Tab Web API BPS RI).
  3. **Impor Massal CSV (`/admin` → Tab Kelola Nilai Indikator):** Staf IPDS tetap dapat mengunduh template CSV, mengisi data tambahan, lalu mengunggahnya melalui PapaParse.

### 2. Data 292 Titik Pariwisata, Pasar Rakyat & Sentra UMKM Kabupaten Klaten
- **Sumber Gabungan (3 Sumber Resmi & Terbuka):**
  1. **Geoportal Pemerintah Kabupaten Klaten (`geoportal.klaten.go.id`)** — layer vektor hasil survei RBI, CSRT 2018 & SKL 2020:
     - `geonode:destinasipariwisata_pt_50k` (53 titik destinasi wisata)
     - `geonode:mata_air_pt` & `mataair_pt_50k` (47 titik mata air / umbul termasuk Kebonarum, Polanharjo, Tulung, dll.)
     - `geonode:toponim_pt` (8.671 toponimi resmi yang diekstrak **101 titik pasar rakyat**, embung, taman, dan kawasan industri).
  2. **Satu Data Kabupaten Klaten (`satudata.klaten.go.id`)** — rekap resmi Disbudporapar (Obyek Wisata 2025), DKUKMP (Pasar Tradisional & UMKM per kecamatan), dan Disperinaker (Sentra IKM).
  3. **OpenStreetMap (Overpass API)** — melengkapi objek wisata & sentra kerajinan terbaru (seperti Jembatan Gantung Girpasang, Delanggu Eco Park, Klaten Town Square, Desa Tenun Tlingsing, Desa Wisata Wayang Sidowarno, Gerabah Putaran Miring Melikan, dll.).
- **Cara Pengambilan & Validasi Spasial (*ETL Pipeline*):**
  1. **Geoportal WFS:** Menarik langsung data GeoJSON standar OGC melalui layanan `geoportal.klaten.go.id/geoserver/ows?service=WFS&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326`.
  2. **Satu Data CKAN API:** Menelusuri dataset lewat `satudata.klaten.go.id/api/3/action/package_search` dan mengunduh berkas `.xlsx` resmi OPD terkait.
  3. **Overpass API:** Mengirim kueri Overpass QL pada *bounding box* Kabupaten Klaten (`-7.84, 110.42, -7.52, 110.81`) untuk tag `tourism`, `historic`, `natural=spring`, `amenity=marketplace`, dan `craft`.
  4. **Validasi Poligon & Deduplikasi (`@turf/turf`):** Setiap titik diuji dengan `booleanPointInPolygon` terhadap poligon resmi 26 kecamatan agar tidak ada koordinat di luar Klaten atau salah kecamatan; sentra UMKM/IKM dijangkarkan pada koordinat desa resmi dari `toponim_pt`; lalu dideduplikasi berdasarkan kedekatan spasial (`< 85 m`) dan kemiripan nama sebelum disimpan ke `src/lib/klaten-locations.ts` dan `supabase/seed.sql`.
  5. **Pembaruan Mandiri:** Staf IPDS dapat menambah, mengedit, atau menghapus titik kapan saja melalui `/admin` menggunakan **Peta Pemilih Koordinat**.

---

## Cakupan Dataset Resmi Bawaan

- **14 Indikator Strategis BPS (2021–2025, 490 baris data):**
  - *Kemiskinan & Ketimpangan*: Persentase Penduduk Miskin (`KEMISKINAN`), Jumlah Penduduk Miskin (`JML_MISKIN`), Garis Kemiskinan (`GARIS_MISKIN`), Rasio Gini (`GINI`).
  - *IPM & Kualitas Hidup*: Indeks Pembangunan Manusia (`IPM`), Umur Harapan Hidup (`UHH`), Harapan Lama Sekolah (`HLS`), Rata-rata Lama Sekolah (`RLS`).
  - *Ekonomi & PDRB*: Laju Pertumbuhan Ekonomi (`PDRB`), PDRB per Kapita (`PDRB_KAPITA`), Pengeluaran per Kapita Disesuaikan (`PENGELUARAN_KAP`).
  - *Tenaga Kerja & Upah*: Tingkat Pengangguran Terbuka (`TPT`), Tingkat Partisipasi Angkatan Kerja (`TPAK`), Upah Minimum Kabupaten/Kota (`UMK`).
- **292 Titik Pusat Ekonomi, Pasar, UMKM & Pariwisata Resmi Terverifikasi** yang tersebar merata pada **26/26 kecamatan** Kabupaten Klaten (kompilasi resmi Geoportal Kabupaten Klaten WFS `geoportal.klaten.go.id`, Satu Data Klaten, Disbudporapar, DKUKMP, Disperinaker & OpenStreetMap).
- **Batas Administrasi Asli (GeoJSON):**
  - `public/geojson/soloraya.geojson`: 7 Kab/Kota Solo Raya (BIG/Kemendagri, 23,9 KB).
  - `public/geojson/klaten_kecamatan.geojson`: 26 Kecamatan Kabupaten Klaten (unified & simplified dari 401 desa/kelurahan resmi, 34,5 KB).

---

## Endpoint Backend Terbuka

- `GET /api/dashboard` — Data 14 indikator Solo Raya + benchmark Jawa Tengah + struktur 9 sektor PDRB Klaten (JSON).
- `GET /api/lokasi?kategori=&kecamatan=&q=&format=geojson` — Data 292 titik lokasi Klaten dalam format JSON maupun GeoJSON siap pakai untuk QGIS/ArcGIS.
- `GET /api/kecamatan` — Profil demografi 26 kecamatan Kabupaten Klaten + jumlah titik ekonomi per kecamatan (JSON).
- `GET /api/bps-sync?domain=3300&model=var|data&var=...&keyword=...` — Proxy aman ke Web API resmi BPS RI (`webapi.bps.go.id/v1/api/`) dengan *chunking* otomatis maksimal 3 tahun/permintaan.
- `GET/POST /api/cron/bps-auto-sync` — Endpoint **Auto-Sync Otomatis** untuk menarik seluruh 14 indikator Solo Raya sekaligus (dijadwalkan via `vercel.json` dan 1-klik di Panel Admin).

---

## 1. Menjalankan Secara Lokal

```bash
cd bps
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) (atau jalankan `npm run dev -- -p 3002` jika port 3000 dipakai proyek lain).

---

## 2. Menghubungkan Supabase & Web API BPS (Opsional)

1. Buat proyek gratis di [Supabase](https://supabase.com/).
2. Jalankan `supabase/schema.sql` lalu `supabase/seed.sql` di **SQL Editor** Supabase.
3. Buat akun admin di **Authentication → Users → Add User**.
4. (Opsional) Daftar API Key gratis BPS di [webapi.bps.go.id/developer](https://webapi.bps.go.id/developer/).
5. Salin `.env.example` menjadi `.env.local` lalu isi:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
BPS_WEBAPI_KEY=your-free-bps-webapi-key
```

---

## 3. Deploy Gratis ke Vercel

1. Push proyek ke repositori GitHub.
2. Buka [Vercel](https://vercel.com/) → **Add New Project** → pilih repo dan atur **Root Directory** ke `bps` (jika berada dalam subfolder).
3. Tambahkan environment variables opsional di pengaturan Vercel, lalu klik **Deploy**.

> Seluruh data yang ditampilkan bersifat publik (*non-confidential*) untuk keperluan diseminasi statistik & Kerja Praktik Bagian IPDS BPS Kabupaten Klaten.
