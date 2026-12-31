# WebGIS Pemetaan Ekonomi Klaten & Indikator Strategis Solo Raya

Aplikasi web full-stack siap deploy gratis ke Vercel untuk diseminasi statistik wilayah **BPS Kabupaten Klaten (Bagian IPDS)** dengan arsitektur **Neon PostgreSQL + Auth JWT Cookie (`jose`)**, menyajikan 4 modul utama:

1. **Portal & Observatory Solo Raya (`/`)** — Perbandingan **14 indikator resmi BPS Provinsi Jawa Tengah (2021–2026+)** dalam 4 domain (*Kemiskinan & Ketimpangan*, *IPM & Kualitas*, *Ekonomi & PDRB*, *Tenaga Kerja & UMK*) lintas 7 kabupaten/kota Solo Raya (Boyolali, Klaten, Sukoharjo, Wonogiri, Karanganyar, Sragen, dan Kota Surakarta) dilengkapi benchmark Provinsi Jawa Tengah, *Smart Insight* otomatis, **Peta Choropleth GeoJSON asli** tanpa watermark, grafik peringkat, tren multi-tahun, struktur 9 sektor PDRB Klaten, kuadran IPM × Kemiskinan, **Info Metodologi BPS**, dan **Cetak Ringkasan Eksekutif (PDF A4)**.
2. **WebGIS Interaktif 26 Kecamatan Kabupaten Klaten (`/peta-klaten`)** — Workbench GIS *full-viewport* (`100dvh`) bergaya **LBS & GEOINT** menggunakan Leaflet natif (`preferCanvas: true`), **batas 26 kecamatan teroptimasi (34,5 KB)**, **292 titik ekonomi & pariwisata resmi terverifikasi** di seluruh 26 kecamatan (*140 Pariwisata*, *92 Pasar/Perdagangan*, *60 Sentra UMKM/Industri*), dilengkapi:
   - **Mode Eksplorasi (LBS)**: GPS Real-time / Pin Manual di peta, radius pencarian (`1–15 km`), MarkerCluster, perhitungan rute jalan OSRM (+ fallback estimasi), tombol Google Maps, dan **Salin Tautan Peta**.
   - **Mode Spasial (GEOINT)**: Heatmap kepadatan (`leaflet.heat`), choropleth 26 kecamatan in-place, analisis buffer jangkauan & **Zona Blank Spot (`@turf/turf` lazy-loaded)**, KPI spasial, dan ekspor CSV prioritas blank spot per kecamatan.
3. **Katalog & Komparator Data (`/data`)** — Perbandingan *head-to-head* 2 wilayah sekaligus pada 14 indikator dengan selisih warna kontras hijau/merah, tabel 7 wilayah Solo Raya yang dapat diurutkan dengan *inline sparkline*, serta tabel profil demografi 26 kecamatan Kabupaten Klaten (pencarian, sortir, bar kepadatan, tautan langsung ke peta, ekspor CSV & JSON).
4. **Login (`/login`) & Panel Admin IPDS (`/admin`)** — Proteksi rute berbasis **HttpOnly JWT Cookie (`jose`)** + `middleware.ts` (otomatis jatuh ke **Mode Demo Lokal** bila `DATABASE_URL` belum diisi, dan menonaktifkan mode demo otomatis saat Neon aktif), manajemen nilai indikator (CRUD + **Impor Massal CSV**), manajemen titik lokasi (CRUD + **Peta Pemilih Koordinat** + **Impor Massal CSV & Ekspor GeoJSON**), serta tab **Sinkronisasi Web API BPS RI (`webapi.bps.go.id`)**.

---

## Arsitektur & Teknologi (*Tech Stack*)

| Lapisan | Teknologi / Pustaka | Peran dalam Aplikasi |
| :--- | :--- | :--- |
| **Framework Full-Stack** | **Next.js 15.5 (App Router)**, **React 19**, **TypeScript** | Antarmuka web responsif, Server API publik *read-only*, dan API CRUD Admin terproteksi. |
| **UI & Animasi** | **Tailwind CSS v4**, **Framer Motion**, **Lucide React**, **`next/font/google`** | Tata letak modern, palet Tri-Warna BPS, motif latar Wayang Gunungan & Batik Kawung, serta font *self-hosted*. |
| **WebGIS & Analisis Spasial** | **Leaflet.js**, **`leaflet.markercluster`**, **`leaflet.heat`**, **`@turf/turf`** | Peta interaktif berbasis canvas (`ssr: false`), klasterisasi 292 pin, *heatmap*, *buffer* radius layanan, dan analisis **Zona Blank Spot**. |
| **Routing / Navigasi** | **OSRM Public API** (`router.project-osrm.org`) + **Haversine** | Menghitung rute jalan terpendek & estimasi waktu tempuh dari GPS/Pin Manual ke lokasi tujuan. |
| **Grafik & CSV** | **Recharts**, **PapaParse** | Grafik tren multi-tahun, kuadran IPM × Kemiskinan, serta ekspor & impor massal CSV resmi BPS. |
| **Database & Auth** | **Neon PostgreSQL (`@neondatabase/serverless`)** + **JWT HttpOnly Cookie (`jose`)** | Penyimpanan 6 tabel relasional (`admin_users`, `wilayah`, `indikator`, `nilai_indikator`, `lokasi_potensi`, `sync_logs`) di sisi server tanpa batas auto-pause 7 hari, plus *fallback* Mode Demo Lokal bila `DATABASE_URL` belum diisi. |
| **Hosting & Cron** | **Vercel** | Deploy gratis dari GitHub + Vercel Cron bulanan (`vercel.json`) untuk Auto-Sync Web API BPS RI. |

---

## Sumber Peta & Data (*Data Acquisition*)

Seluruh data bersifat **publik (*non-confidential*)**:

1. **Basemap & Batas Administrasi:**
   - Peta dasar *real-time*: OpenStreetMap (*default* `/peta-klaten`), Esri World Imagery (*default* `/`), Esri Street, dan Esri Gray (`src/lib/map-tiles.ts`).
   - Poligon GeoJSON asli: `public/geojson/soloraya.geojson` (7 Kab/Kota Solo Raya, 23,9 KB) dan `public/geojson/klaten_kecamatan.geojson` (26 Kecamatan Kabupaten Klaten, 34,5 KB).
2. **14 Indikator Strategis BPS (Domain `3300` & `3310`):**
   - Auto-Sync resmi ke `webapi.bps.go.id/v1/api/` (`src/lib/bps-var-map.ts`) meliputi `KEMISKINAN`, `JML_MISKIN`, `GARIS_MISKIN`, `GINI`, `IPM`, `UHH`, `HLS`, `RLS`, `PDRB`, `PDRB_KAPITA`, `PENGELUARAN`, `TPT`, `TPAK`, dan `UMK`, ditambah makro kependudukan & PDRB Kabupaten Klaten (`domain=3310`).
3. **292 Titik Ekonomi, Pasar, UMKM & Pariwisata Klaten:**
   - Kompilasi resmi **Geoportal Kabupaten Klaten (WFS CSRT/SKL/RBI)**, **Satu Data Kabupaten Klaten** (Disbudporapar, DKUKMP, Disperinaker), dan **OpenStreetMap**, tervalidasi spasial pada 26/26 kecamatan.

---

## Endpoint Backend API

### Akses Publik (*Read-Only*, Tanpa Login)
- `GET /api/dashboard` — Data 14 indikator Solo Raya (Neon PostgreSQL atau *fallback* lokal) + overlay *live* Web API BPS RI + benchmark Jawa Tengah + struktur PDRB Klaten.
- `GET /api/lokasi?kategori=&kecamatan=&q=&format=geojson` — Daftar 292 titik lokasi Klaten dalam format JSON atau GeoJSON (QGIS/ArcGIS).
- `GET /api/kecamatan` — Profil demografi 26 kecamatan Klaten + jumlah titik ekonomi per kecamatan + makro kependudukan domain `3310`.
- `GET /api/bps-sync?domain=3300&model=var|data&var=...` — Proxy aman ke Web API resmi BPS RI (`webapi.bps.go.id/v1/api/`).

### Autentikasi & Admin IPDS (Dilindungi `requireAdminSession()`)
- `GET /api/auth/status` — Status koneksi Neon & sesi login Admin.
- `POST /api/auth/login` — Login Admin IPDS (memeriksa `public.admin_users` lalu `ADMIN_EMAIL` / `ADMIN_PASSWORD`, menerbitkan cookie `HttpOnly` JWT `jose`).
- `POST /api/auth/logout` — Menghapus cookie sesi Admin & Demo.
- `POST /api/auth/demo` — Aktivasi sesi Mode Demo Lokal (otomatis mengembalikan `403 Forbidden` jika `DATABASE_URL` aktif).
- `POST / DELETE /api/admin/nilai` — Tambah/ubah/impor massal/hapus nilai indikator makro di Neon PostgreSQL.
- `POST / DELETE /api/admin/lokasi` — Tambah/ubah/impor massal CSV/hapus titik potensi ekonomi & wisata di Neon PostgreSQL.
- `GET / POST /api/cron/bps-auto-sync` — Sinkronisasi otomatis 14 indikator ke Neon (`ON CONFLICT ... DO UPDATE`) + pencatatan `sync_logs` (terjadwal lewat `vercel.json` dengan `CRON_SECRET`, atau 1-klik dari Panel Admin).

---

## 1. Menjalankan Secara Lokal

```bash
cd bps
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Jika `DATABASE_URL` belum diisi, aplikasi berjalan pada **Mode Demo Lokal** (termasuk login demo di `/login`).

---

## 2. Setup Database Neon PostgreSQL (Gratis, Tanpa Auto-Pause 7 Hari)

1. Buka [console.neon.tech](https://console.neon.tech) → buat proyek baru (misal `webgis-bps-klaten`, region **AWS Asia Pacific (Singapore) — `ap-southeast-1`**).
2. Buka **SQL Editor** di Neon Console:
   - Salin & jalankan seluruh isi [`db/schema.sql`](./db/schema.sql) *(membuat 6 tabel + indeks + trigger `updated_at`)*.
   - Salin & jalankan seluruh isi [`db/seed.sql`](./db/seed.sql) *(mengisi 7 wilayah Solo Raya, 14 indikator, 490 data 2021–2025, dan 292 titik 26 kecamatan Klaten)*.
3. Buka tombol **Connect** di Neon Console → pilih **Pooled connection** → salin connection string `postgresql://...`.
4. Salin `.env.example` menjadi `.env.local` dan isi variabel berikut:

```env
DATABASE_URL=postgresql://neondb_owner:...@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
AUTH_SECRET=buat-string-acak-minimal-32-karakter-rahasia
ADMIN_EMAIL=ipds@bps3310.go.id
ADMIN_PASSWORD=buat-password-admin-kuat
BPS_WEBAPI_KEY=api-key-gratis-webapi-bps-ri
CRON_SECRET=buat-string-acak-cron-secret
```

*(Opsional: jika ingin menambah akun admin tambahan di tabel `public.admin_users`, simpan hash `scrypt` dari `hashPassword()` di `src/lib/auth.ts`.)*

---

## 3. Deploy Manual ke Vercel

1. Push proyek ke repositori GitHub.
2. Buka [vercel.com/new](https://vercel.com/new) → pilih repo GitHub → **Import** (Framework Preset: `Next.js`).
3. Di menu **Environment Variables**, masukkan variabel server berikut:
   - `DATABASE_URL` *(connection string Neon Pooled)*
   - `AUTH_SECRET` *(minimal 32 karakter acak)*
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`
   - `BPS_WEBAPI_KEY` *(atau `BPS_API_KEY`, opsional untuk Auto-Sync BPS RI)*
   - `CRON_SECRET` *(opsional untuk pengaman jadwal Vercel Cron di `vercel.json`)*
4. Klik **Deploy** → setelah selesai, uji endpoint publik (`/api/dashboard`, `/api/lokasi`, `/api/kecamatan`) dan login Admin IPDS di `/login` → `/admin`.

> Seluruh data publik bersifat *non-confidential* untuk keperluan diseminasi statistik & Kerja Praktik Bagian IPDS BPS Kabupaten Klaten.
