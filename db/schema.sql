-- ============================================================================
-- SKEMA DATABASE NEON POSTGRESQL
-- WebGIS Pemetaan Ekonomi Klaten & Indikator Strategis Solo Raya
-- BPS Kabupaten Klaten (Bagian IPDS)
-- ============================================================================
-- CARA PENGGUNAAN:
-- 1. Buka Neon Console -> SQL Editor pada project webgis-bps-klaten.
-- 2. Salin dan jalankan seluruh isi file ini (db/schema.sql).
-- 3. Jalankan isi file db/seed.sql untuk mengisi 7 wilayah Solo Raya,
--    14 indikator strategis BPS, 490 data resmi 2021–2025, dan 292 titik
--    ekonomi & pariwisata di 26 kecamatan Kabupaten Klaten.
-- 4. Isi DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL, dan ADMIN_PASSWORD di
--    .env.local (lokal) atau Vercel -> Environment Variables.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tabel Akun Admin IPDS (Opsional — untuk menambah lebih dari 1 akun admin)
--    Catatan: Akun admin utama juga dapat langsung diatur melalui environment
--    variable ADMIN_EMAIL dan ADMIN_PASSWORD.
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT 'Admin IPDS',
  unit_kerja TEXT NOT NULL DEFAULT 'Bagian IPDS BPS Kabupaten Klaten',
  role TEXT NOT NULL DEFAULT 'admin_ipds',
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Wilayah (7 Kabupaten/Kota Solo Raya)
CREATE TABLE IF NOT EXISTS public.wilayah (
  kode_bps TEXT PRIMARY KEY,
  nama_wilayah TEXT NOT NULL,
  jenis_wilayah TEXT NOT NULL CHECK (jenis_wilayah IN ('Kabupaten', 'Kota')),
  geojson_key TEXT NOT NULL
);

-- 3. Tabel Indikator Strategis BPS
CREATE TABLE IF NOT EXISTS public.indikator (
  id SERIAL PRIMARY KEY,
  kode_indikator TEXT UNIQUE NOT NULL,
  nama_indikator TEXT NOT NULL,
  satuan TEXT NOT NULL,
  arah_ideal TEXT NOT NULL CHECK (arah_ideal IN ('naik', 'turun')),
  deskripsi TEXT
);

-- 4. Tabel Nilai Indikator per Wilayah & Tahun
CREATE TABLE IF NOT EXISTS public.nilai_indikator (
  id SERIAL PRIMARY KEY,
  kode_bps TEXT NOT NULL REFERENCES public.wilayah(kode_bps) ON DELETE CASCADE,
  id_indikator INT NOT NULL REFERENCES public.indikator(id) ON DELETE CASCADE,
  tahun INT NOT NULL CHECK (tahun >= 2000 AND tahun <= 2100),
  nilai NUMERIC(12, 3) NOT NULL,
  sumber TEXT NOT NULL DEFAULT 'BPS Provinsi Jawa Tengah',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT nilai_indikator_unique UNIQUE (kode_bps, id_indikator, tahun)
);

-- 5. Tabel Lokasi Potensi Ekonomi & Pariwisata Kabupaten Klaten
CREATE TABLE IF NOT EXISTS public.lokasi_potensi (
  id SERIAL PRIMARY KEY,
  nama_lokasi TEXT NOT NULL,
  kategori TEXT NOT NULL CHECK (
    kategori IN ('Pariwisata', 'Pasar/Perdagangan', 'Sentra UMKM/Industri')
  ),
  kecamatan TEXT NOT NULL,
  alamat TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  deskripsi TEXT,
  sumber TEXT NOT NULL DEFAULT 'Kompilasi Data Publik BPS Kabupaten Klaten',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Tabel Riwayat Auto-Sync Web API BPS RI
CREATE TABLE IF NOT EXISTS public.sync_logs (
  id SERIAL PRIMARY KEY,
  trigger_source TEXT NOT NULL DEFAULT 'cron' CHECK (trigger_source IN ('cron', 'admin', 'dashboard')),
  indicators_synced INT NOT NULL DEFAULT 0,
  total_rows INT NOT NULL DEFAULT 0,
  latest_year INT,
  status TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'partial', 'error')),
  notes TEXT,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks untuk mempercepat query dashboard, filter WebGIS, dan log sinkronisasi
CREATE INDEX IF NOT EXISTS idx_nilai_indikator_lookup
  ON public.nilai_indikator (id_indikator, tahun, kode_bps);

CREATE INDEX IF NOT EXISTS idx_lokasi_potensi_filter
  ON public.lokasi_potensi (kategori, kecamatan);

CREATE INDEX IF NOT EXISTS idx_sync_logs_time
  ON public.sync_logs (synced_at DESC);

-- Trigger otomatis updated_at (SECURITY INVOKER + search_path aman)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_nilai_indikator_updated_at ON public.nilai_indikator;
CREATE TRIGGER trg_nilai_indikator_updated_at
  BEFORE UPDATE ON public.nilai_indikator
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_lokasi_potensi_updated_at ON public.lokasi_potensi;
CREATE TRIGGER trg_lokasi_potensi_updated_at
  BEFORE UPDATE ON public.lokasi_potensi
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
