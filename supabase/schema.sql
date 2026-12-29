-- ============================================================================
-- SKEMA DATABASE SUPABASE
-- WebGIS Pemetaan Ekonomi Klaten & Indikator Strategis Solo Raya
-- BPS Kabupaten Klaten (Bagian IPDS)
-- ============================================================================

-- 1. Tabel Wilayah (7 Kabupaten/Kota Solo Raya)
CREATE TABLE IF NOT EXISTS public.wilayah (
  kode_bps TEXT PRIMARY KEY,
  nama_wilayah TEXT NOT NULL,
  jenis_wilayah TEXT NOT NULL CHECK (jenis_wilayah IN ('Kabupaten', 'Kota')),
  geojson_key TEXT NOT NULL
);

-- 2. Tabel Indikator Strategis BPS
CREATE TABLE IF NOT EXISTS public.indikator (
  id SERIAL PRIMARY KEY,
  kode_indikator TEXT UNIQUE NOT NULL,
  nama_indikator TEXT NOT NULL,
  satuan TEXT NOT NULL,
  arah_ideal TEXT NOT NULL CHECK (arah_ideal IN ('naik', 'turun')),
  deskripsi TEXT
);

-- 3. Tabel Nilai Indikator per Wilayah & Tahun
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

-- 4. Tabel Lokasi Potensi Ekonomi & Pariwisata Kabupaten Klaten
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

-- 5. Tabel Profil Admin IPDS (Terhubung ke Supabase Auth)
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nama_lengkap TEXT NOT NULL,
  unit_kerja TEXT NOT NULL DEFAULT 'Bagian IPDS BPS Kabupaten Klaten',
  role TEXT NOT NULL DEFAULT 'admin_ipds',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

-- Indeks untuk mempercepat query dashboard & filter WebGIS
CREATE INDEX IF NOT EXISTS idx_nilai_indikator_lookup
  ON public.nilai_indikator (id_indikator, tahun, kode_bps);

CREATE INDEX IF NOT EXISTS idx_lokasi_potensi_filter
  ON public.lokasi_potensi (kategori, kecamatan);

CREATE INDEX IF NOT EXISTS idx_sync_logs_time
  ON public.sync_logs (synced_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Publik boleh SELECT data statistik; admin_profiles & tulis khusus authenticated
-- ============================================================================

ALTER TABLE public.wilayah ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.indikator ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nilai_indikator ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lokasi_potensi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;

-- Kebijakan: wilayah
DROP POLICY IF EXISTS "Publik boleh membaca wilayah" ON public.wilayah;
CREATE POLICY "Publik boleh membaca wilayah"
  ON public.wilayah FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menambah wilayah" ON public.wilayah;
CREATE POLICY "Admin terautentikasi boleh menambah wilayah"
  ON public.wilayah FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh mengubah wilayah" ON public.wilayah;
CREATE POLICY "Admin terautentikasi boleh mengubah wilayah"
  ON public.wilayah FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menghapus wilayah" ON public.wilayah;
CREATE POLICY "Admin terautentikasi boleh menghapus wilayah"
  ON public.wilayah FOR DELETE
  TO authenticated
  USING (true);

-- Kebijakan: indikator
DROP POLICY IF EXISTS "Publik boleh membaca indikator" ON public.indikator;
CREATE POLICY "Publik boleh membaca indikator"
  ON public.indikator FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menambah indikator" ON public.indikator;
CREATE POLICY "Admin terautentikasi boleh menambah indikator"
  ON public.indikator FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh mengubah indikator" ON public.indikator;
CREATE POLICY "Admin terautentikasi boleh mengubah indikator"
  ON public.indikator FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menghapus indikator" ON public.indikator;
CREATE POLICY "Admin terautentikasi boleh menghapus indikator"
  ON public.indikator FOR DELETE
  TO authenticated
  USING (true);

-- Kebijakan: nilai_indikator
DROP POLICY IF EXISTS "Publik boleh membaca nilai_indikator" ON public.nilai_indikator;
CREATE POLICY "Publik boleh membaca nilai_indikator"
  ON public.nilai_indikator FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menambah nilai_indikator" ON public.nilai_indikator;
CREATE POLICY "Admin terautentikasi boleh menambah nilai_indikator"
  ON public.nilai_indikator FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh mengubah nilai_indikator" ON public.nilai_indikator;
CREATE POLICY "Admin terautentikasi boleh mengubah nilai_indikator"
  ON public.nilai_indikator FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menghapus nilai_indikator" ON public.nilai_indikator;
CREATE POLICY "Admin terautentikasi boleh menghapus nilai_indikator"
  ON public.nilai_indikator FOR DELETE
  TO authenticated
  USING (true);

-- Kebijakan: lokasi_potensi
DROP POLICY IF EXISTS "Publik boleh membaca lokasi_potensi" ON public.lokasi_potensi;
CREATE POLICY "Publik boleh membaca lokasi_potensi"
  ON public.lokasi_potensi FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menambah lokasi_potensi" ON public.lokasi_potensi;
CREATE POLICY "Admin terautentikasi boleh menambah lokasi_potensi"
  ON public.lokasi_potensi FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh mengubah lokasi_potensi" ON public.lokasi_potensi;
CREATE POLICY "Admin terautentikasi boleh mengubah lokasi_potensi"
  ON public.lokasi_potensi FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menghapus lokasi_potensi" ON public.lokasi_potensi;
CREATE POLICY "Admin terautentikasi boleh menghapus lokasi_potensi"
  ON public.lokasi_potensi FOR DELETE
  TO authenticated
  USING (true);

-- Kebijakan: admin_profiles (DIPERKETAT: hanya admin yang login bisa melihat profilnya sendiri)
DROP POLICY IF EXISTS "Publik boleh membaca admin_profiles" ON public.admin_profiles;
DROP POLICY IF EXISTS "Admin hanya boleh membaca profil sendiri" ON public.admin_profiles;
CREATE POLICY "Admin hanya boleh membaca profil sendiri"
  ON public.admin_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menambah admin_profiles" ON public.admin_profiles;
CREATE POLICY "Admin terautentikasi boleh menambah admin_profiles"
  ON public.admin_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Admin terautentikasi boleh mengubah admin_profiles" ON public.admin_profiles;
CREATE POLICY "Admin terautentikasi boleh mengubah admin_profiles"
  ON public.admin_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Admin terautentikasi boleh menghapus admin_profiles" ON public.admin_profiles;
CREATE POLICY "Admin terautentikasi boleh menghapus admin_profiles"
  ON public.admin_profiles FOR DELETE
  TO authenticated
  USING (auth.uid() = id);

-- Kebijakan: sync_logs (hanya admin terautentikasi / service role)
DROP POLICY IF EXISTS "Admin terautentikasi boleh membaca sync_logs" ON public.sync_logs;
CREATE POLICY "Admin terautentikasi boleh membaca sync_logs"
  ON public.sync_logs FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin terautentikasi boleh mencatat sync_logs" ON public.sync_logs;
CREATE POLICY "Admin terautentikasi boleh mencatat sync_logs"
  ON public.sync_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);
