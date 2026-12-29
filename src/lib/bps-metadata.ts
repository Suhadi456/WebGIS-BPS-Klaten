export interface BpsIndicatorMetadata {
  kode: string;
  definisi: string;
  metodologi: string;
  sumberSurvei: string;
  jadwalRilis: string;
  apiMapping: string;
}

export const BPS_INDICATOR_METADATA: Record<string, BpsIndicatorMetadata> = {
  KEMISKINAN: {
    kode: "KEMISKINAN",
    definisi:
      "Persentase penduduk yang berada di bawah Garis Kemiskinan (Headcount Index / P0), yaitu penduduk dengan rata-rata pengeluaran per kapita per bulan di bawah garis batas kebutuhan dasar makanan dan non-makanan.",
    metodologi:
      "Konsep kemampuan memenuhi kebutuhan dasar (Basic Needs Approach). Dihitung dari hasil Survei Sosial Ekonomi Nasional (Susenas) Maret.",
    sumberSurvei: "Susenas Maret — BPS Provinsi Jawa Tengah & BPS Kab. Klaten",
    jadwalRilis: "Tahunan (Rilis Berita Resmi Statistik sekitar Juli–Desember)",
    apiMapping: "Web API BPS RI · Domain 3300 · var=34 · turvar=55",
  },
  JML_MISKIN: {
    kode: "JML_MISKIN",
    definisi:
      "Jumlah absolut penduduk (dalam ribu jiwa) yang memiliki rata-rata pengeluaran per kapita per bulan di bawah Garis Kemiskinan wilayah bersangkutan.",
    metodologi:
      "Perkalian antara persentase penduduk miskin (P0) dengan proyeksi jumlah penduduk pertengahan tahun dari hasil Sensus Penduduk.",
    sumberSurvei: "Susenas Maret & Proyeksi Penduduk SP2020 — BPS",
    jadwalRilis: "Tahunan",
    apiMapping: "Web API BPS RI · Domain 3300 · var=34 · turvar=50",
  },
  GARIS_MISKIN: {
    kode: "GARIS_MISKIN",
    definisi:
      "Batas minimum pengeluaran per kapita per bulan (Ribu Rp) untuk memenuhi kebutuhan dasar makanan (setara 2.100 kilokalori/kapita/hari) ditambah kebutuhan minimum non-makanan (perumahan, sandang, pendidikan, kesehatan).",
    metodologi:
      "Penjumlahan Garis Kemiskinan Makanan (GKM, 52 komoditas) dan Garis Kemiskinan Non-Makanan (GKNM, 51 komoditas perkotaan / 47 perdesaan).",
    sumberSurvei: "Susenas Maret — BPS Provinsi Jawa Tengah",
    jadwalRilis: "Tahunan",
    apiMapping: "Web API BPS RI · Domain 3300 · var=34 · turvar=49",
  },
  GINI: {
    kode: "GINI",
    definisi:
      "Ukuran ketimpangan distribusi pengeluaran penduduk yang bernilai antara 0 (pemerataan sempurna) hingga 1 (ketimpangan sempurna).",
    metodologi:
      "Dihitung berdasarkan Kurva Lorenz dari distribusi pengeluaran per kapita penduduk Susenas Maret. Nilai < 0,30 ketimpangan rendah, 0,30–0,40 sedang, > 0,40 tinggi.",
    sumberSurvei: "Susenas Maret — BPS Provinsi Jawa Tengah",
    jadwalRilis: "Tahunan",
    apiMapping: "Web API BPS RI · Domain 3300 · var=58",
  },
  IPM: {
    kode: "IPM",
    definisi:
      "Indeks komposit yang mengukur capaian pembangunan manusia berbasis 3 dimensi dasar: umur panjang dan hidup sehat (UHH), pengetahuan (HLS & RLS), serta standar hidup layak (pengeluaran per kapita disesuaikan).",
    metodologi:
      "Metode Baru (rata-rata geometrik 3 indeks dimensi) dengan pemutakhiran UHH berbasis hasil Long Form Sensus Penduduk 2020 (LF SP2020). Kategori: ≥80 Sangat Tinggi, 70–79,99 Tinggi, 60–69,99 Sedang.",
    sumberSurvei: "LF SP2020 & Susenas — BPS RI / BPS Prov. Jawa Tengah",
    jadwalRilis: "Tahunan (sekitar November–Desember)",
    apiMapping: "Web API BPS RI · Domain 3300 · var=2034 (Metode Baru)",
  },
  UHH: {
    kode: "UHH",
    definisi:
      "Rata-rata perkiraan banyak tahun yang dapat ditempuh oleh seorang bayi yang baru lahir untuk hidup jika pola mortalitas menurut umur tetap konstan.",
    metodologi:
      "Estimasi tidak langsung (metode demografi) berbasis data mortalitas Long Form Sensus Penduduk 2020 (LF SP2020).",
    sumberSurvei: "Long Form SP2020 — BPS RI",
    jadwalRilis: "Tahunan",
    apiMapping: "Web API BPS RI · Domain 3300 · var=2412",
  },
  HLS: {
    kode: "HLS",
    definisi:
      "Lamanya sekolah (dalam tahun) yang diharapkan akan dirasakan oleh anak pada umur 7 tahun di masa mendatang.",
    metodologi:
      "Dihitung dari Angka Partisipasi Sekolah (APS) menurut umur tunggal penduduk usia 7 tahun ke atas berdasarkan Susenas Maret.",
    sumberSurvei: "Susenas Maret — BPS",
    jadwalRilis: "Tahunan",
    apiMapping: "Web API BPS RI · Domain 3300 · var=2413",
  },
  RLS: {
    kode: "RLS",
    definisi:
      "Jumlah rata-rata tahun yang digunakan oleh penduduk usia 25 tahun ke atas dalam menjalani pendidikan formal.",
    metodologi:
      "Dihitung dari variabel ijazah/STTB tertinggi yang dimiliki serta tingkat/kelas tertinggi yang pernah diduduki pada Susenas Maret.",
    sumberSurvei: "Susenas Maret — BPS",
    jadwalRilis: "Tahunan",
    apiMapping: "Web API BPS RI · Domain 3300 · var=2414",
  },
  PDRB: {
    kode: "PDRB",
    definisi:
      "Persentase pertumbuhan nilai tambah bruto seluruh barang dan jasa yang dihasilkan di suatu kabupaten/kota berdasarkan harga konstan tahun dasar 2010 (ADHK 2010).",
    metodologi:
      "((PDRB ADHK tahun t − PDRB ADHK tahun t−1) / PDRB ADHK tahun t−1) × 100%, mencakup 17 kategori Lapangan Usaha (KBLI).",
    sumberSurvei: "Neraca Wilayah & Analisis Statistik — BPS Kab/Kota & Provinsi",
    jadwalRilis: "Tahunan (Februari–Maret untuk angka sementara tahun t−1)",
    apiMapping: "Web API BPS RI · Domain 3300 · var=1743",
  },
  PDRB_KAPITA: {
    kode: "PDRB_KAPITA",
    definisi:
      "Nilai Produk Domestik Regional Bruto Atas Dasar Harga Berlaku (ADHB) dibagi jumlah penduduk pertengahan tahun (Juta Rupiah/kapita/tahun).",
    metodologi:
      "PDRB ADHB total wilayah dibagi proyeksi penduduk pertengahan tahun. Mencerminkan besaran ekonomi per penduduk secara makro.",
    sumberSurvei: "Neraca Wilayah — BPS Provinsi Jawa Tengah",
    jadwalRilis: "Tahunan (Februari–Maret)",
    apiMapping: "Web API BPS RI · Domain 3300 · var=1746",
  },
  PENGELUARAN: {
    kode: "PENGELUARAN",
    definisi:
      "Rata-rata pengeluaran per kapita setahun yang telah disesuaikan dengan Paritas Daya Beli (PPP) berbasis 96 komoditas (Juta Rp/orang/tahun).",
    metodologi:
      "Komponen dimensi standar hidup layak dalam perhitungan IPM Metode Baru, dikonversi pada harga konstan 2012 dan daya beli setara antar wilayah.",
    sumberSurvei: "Susenas Maret & Indeks Harga Konsumen — BPS",
    jadwalRilis: "Tahunan",
    apiMapping: "Web API BPS RI · Domain 3300 · var=2415",
  },
  TPT: {
    kode: "TPT",
    definisi:
      "Persentase jumlah pengangguran terbuka terhadap total angkatan kerja (penduduk usia 15 tahun ke atas yang bekerja maupun sedang mencari/mempersiapkan pekerjaan).",
    metodologi:
      "(Jumlah Pengangguran Terbuka / Jumlah Angkatan Kerja) × 100% dari hasil Survei Angkatan Kerja Nasional (Sakernas) Agustus.",
    sumberSurvei: "Sakernas Agustus — BPS Provinsi Jawa Tengah",
    jadwalRilis: "Tahunan (November–Desember)",
    apiMapping: "Web API BPS RI · Domain 3300 · var=64",
  },
  TPAK: {
    kode: "TPAK",
    definisi:
      "Persentase penduduk usia kerja (15 tahun ke atas) yang aktif secara ekonomi (masuk dalam angkatan kerja: bekerja atau menganggur).",
    metodologi:
      "(Jumlah Angkatan Kerja / Jumlah Penduduk Usia 15+) × 100% dari hasil Sakernas Agustus.",
    sumberSurvei: "Sakernas Agustus — BPS Provinsi Jawa Tengah",
    jadwalRilis: "Tahunan",
    apiMapping: "Web API BPS RI · Domain 3300 · var=63",
  },
  UMK: {
    kode: "UMK",
    definisi:
      "Standar upah bulanan terendah bagi pekerja/buruh dengan masa kerja kurang dari 1 tahun di masing-masing kabupaten/kota (disajikan dalam Juta Rupiah).",
    metodologi:
      "Ditetapkan melalui Keputusan Gubernur Jawa Tengah berdasarkan formula pengupahan nasional (inflasi, pertumbuhan ekonomi, dan indeks tertentu).",
    sumberSurvei: "SK Gubernur Jawa Tengah / Kompilasi BPS Prov. Jawa Tengah",
    jadwalRilis: "Tahunan (berlaku efektif 1 Januari setiap tahun)",
    apiMapping: "Web API BPS RI · Domain 3300 · var=708",
  },
};

export function getBpsMetadata(kode: string): BpsIndicatorMetadata {
  return (
    BPS_INDICATOR_METADATA[kode] ?? {
      kode,
      definisi:
        "Indikator statistik strategis resmi Badan Pusat Statistik (BPS) untuk pemantauan kinerja pembangunan daerah.",
      metodologi:
        "Mengacu pada pedoman baku statistik resmi nasional BPS RI.",
      sumberSurvei: "Badan Pusat Statistik (BPS)",
      jadwalRilis: "Tahunan",
      apiMapping: "Web API BPS RI · Domain 3300",
    }
  );
}
