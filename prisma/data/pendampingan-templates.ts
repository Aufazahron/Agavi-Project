// DRAF template checklist pendampingan (belum dari AGAVI; perlu divalidasi konsultan).
// Disusun dari ruang lingkup form Gap Analysis dan struktur umum standar terkait.
// Format tugas: [judul, panduan, prioritas, tenggat (hari dari mulai), jenis bukti]

type P = "TINGGI" | "SEDANG" | "RENDAH";
type Task = [string, string, P, number, string[]];

export interface PendampinganTemplateData {
  code: string;
  service: string;
  name: string;
  description: string;
  aspects: [string, Task[]][];
}

const DOC = ["DOKUMEN", "LINK"];
const FAC = ["FOTO", "VIDEO"];
const DOC_FOTO = ["DOKUMEN", "FOTO", "LINK"];

const NOTE = "DRAF - perlu divalidasi konsultan AGAVI sebelum dipakai sebagai standar.";

export const HACCP_PENDAMPINGAN: PendampinganTemplateData = {
  code: "TMP-004",
  service: "HACCP",
  name: "Checklist Pendampingan HACCP (draf)",
  description: `${NOTE} Mengikuti 12 langkah penerapan HACCP dan program prasyarat (SNI CXC 1:1969-2022).`,
  aspects: [
    [
      "Persiapan & Program Prasyarat",
      [
        ["SK pembentukan tim HACCP", "Unggah SK tim, struktur, dan uraian tanggung jawab anggota.", "TINGGI", 7, DOC],
        ["Kebijakan keamanan pangan", "Kebijakan ditandatangani pimpinan dan dikomunikasikan ke karyawan.", "SEDANG", 14, DOC],
        ["SOP sanitasi (SSOP)", "Prosedur pembersihan & disinfeksi area dan alat, termasuk jadwal dan penanggung jawab.", "TINGGI", 21, DOC],
        ["Program pengendalian hama", "Prosedur, denah titik umpan/perangkap, dan catatan pemantauan.", "SEDANG", 21, DOC_FOTO],
        ["Higiene karyawan & pemeriksaan kesehatan", "Aturan higiene, APD, dan catatan kesehatan karyawan.", "SEDANG", 21, DOC_FOTO],
        ["Perbaikan fasilitas sesuai temuan GA", "Foto/video sebelum dan sesudah perbaikan fasilitas.", "TINGGI", 45, FAC],
      ],
    ],
    [
      "Rencana HACCP",
      [
        ["Deskripsi produk", "Komposisi, alergen, daya simpan, penyimpanan, distribusi untuk tiap produk.", "TINGGI", 21, DOC],
        ["Identifikasi tujuan penggunaan & konsumen", "Siapa konsumen dan bagaimana produk digunakan.", "SEDANG", 21, DOC],
        ["Diagram alir proses", "Diagram alir lengkap tiap lini produk.", "TINGGI", 28, ["DIAGRAM", "DOKUMEN", "LINK"]],
        ["Verifikasi diagram alir di lapangan", "Bukti verifikasi on-site (foto/video tiap tahap).", "SEDANG", 35, FAC],
        ["Analisis bahaya", "Tabel identifikasi bahaya biologi, kimia, fisik dan tindakan pengendalian.", "TINGGI", 42, DOC],
        ["Penetapan CCP", "Pohon keputusan dan daftar CCP.", "TINGGI", 49, DOC],
        ["Batas kritis tervalidasi", "Batas kritis per CCP beserta dasar ilmiahnya.", "TINGGI", 56, DOC],
        ["Prosedur pemantauan CCP", "Metode, frekuensi, penanggung jawab, dan formulir pemantauan.", "TINGGI", 56, DOC],
        ["Tindakan koreksi", "Prosedur saat terjadi penyimpangan batas kritis.", "SEDANG", 63, DOC],
        ["Prosedur verifikasi & kalibrasi", "Jadwal verifikasi, kalibrasi alat ukur, dan sertifikatnya.", "SEDANG", 70, DOC],
      ],
    ],
    [
      "Implementasi & Evaluasi",
      [
        ["Rekaman pemantauan CCP (min. 1 bulan)", "Formulir pemantauan terisi selama periode implementasi.", "TINGGI", 80, DOC_FOTO],
        ["Pelatihan HACCP karyawan", "Materi, daftar hadir, dan foto pelatihan.", "SEDANG", 60, DOC_FOTO],
        ["Audit internal", "Laporan audit internal dan tindak lanjut temuan.", "SEDANG", 85, DOC],
        ["Tinjauan manajemen", "Notulen kaji ulang manajemen.", "RENDAH", 88, DOC],
      ],
    ],
  ],
};

export const CPPOB_PENDAMPINGAN: PendampinganTemplateData = {
  code: "TMP-005",
  service: "CPPOB",
  name: "Checklist Pendampingan CPPOB (draf)",
  description: `${NOTE} Tindak lanjut per aspek Permenperin No. 75/2010.`,
  aspects: [
    [
      "Sarana & Fasilitas",
      [
        ["Perbaikan lokasi & bangunan", "Foto lantai, dinding, langit-langit, pintu, jendela setelah perbaikan.", "TINGGI", 45, FAC],
        ["Fasilitas sanitasi", "Foto toilet, fasilitas cuci tangan, ganti pakaian, pembilas sepatu.", "TINGGI", 45, FAC],
        ["Mesin & peralatan", "Daftar mesin dan foto kondisi permukaan kontak pangan.", "SEDANG", 30, DOC_FOTO],
        ["Hasil uji air", "Laporan uji kualitas air bersih dari laboratorium.", "TINGGI", 30, DOC],
      ],
    ],
    [
      "Dokumen & Prosedur",
      [
        ["SOP proses produksi", "SOP tiap proses produksi produk.", "TINGGI", 21, DOC],
        ["SSOP & program pengendalian hama", "Prosedur sanitasi dan pengendalian hama beserta catatannya.", "TINGGI", 28, DOC],
        ["Spesifikasi bahan & produk akhir", "Spesifikasi bahan baku dan produk akhir.", "SEDANG", 28, DOC],
        ["Pengemas & label", "Spesifikasi kemasan dan rancangan label sesuai PP 69/1999.", "SEDANG", 35, DOC_FOTO],
        ["Sistem penyimpanan & kartu stok", "Foto area simpan dan contoh kartu stok bahan/produk.", "SEDANG", 35, DOC_FOTO],
        ["SOP penarikan produk", "Prosedur recall dan simulasi penelusuran.", "SEDANG", 42, DOC],
      ],
    ],
    [
      "Rekaman & SDM",
      [
        ["Rekaman produksi & distribusi", "Catatan bahan masuk, produksi per batch, dan distribusi.", "TINGGI", 60, DOC],
        ["Rekaman inspeksi, pengujian & kalibrasi", "Hasil uji produk akhir dan sertifikat kalibrasi.", "SEDANG", 60, DOC],
        ["Pelatihan higiene & GMP", "Materi, daftar hadir, dan foto pelatihan karyawan.", "SEDANG", 45, DOC_FOTO],
        ["Kesehatan karyawan", "Catatan pemeriksaan kesehatan karyawan.", "RENDAH", 45, DOC],
        ["Dokumentasi pelaksanaan CPPOB", "Bukti tanggung jawab manajemen dan karyawan atas CPPOB.", "RENDAH", 80, DOC],
      ],
    ],
  ],
};

export const HALAL_PENDAMPINGAN: PendampinganTemplateData = {
  code: "TMP-006",
  service: "HALAL",
  name: "Checklist Pendampingan Halal / SJPH (draf)",
  description: `${NOTE} Penyusunan dan penerapan Sistem Jaminan Produk Halal hingga pengajuan.`,
  aspects: [
    [
      "Komitmen & SDM",
      [
        ["Kebijakan halal", "Kebijakan halal ditandatangani pimpinan dan bukti sosialisasinya.", "TINGGI", 7, DOC_FOTO],
        ["Penetapan Penyelia Halal", "SK penyelia halal dan sertifikat pelatihannya.", "TINGGI", 14, DOC],
        ["Pelatihan internal SJPH", "Materi, daftar hadir, dan foto pelatihan personel.", "SEDANG", 30, DOC_FOTO],
      ],
    ],
    [
      "Bahan",
      [
        ["Daftar bahan & status halal", "Daftar seluruh bahan beserta sertifikat halal/dokumen pendukung.", "TINGGI", 21, DOC],
        ["Prosedur bahan", "Prosedur bahan baru, pembelian, pemeriksaan kedatangan, dan penyimpanan.", "SEDANG", 28, DOC],
      ],
    ],
    [
      "Proses Produk Halal",
      [
        ["Pemisahan fasilitas halal / tidak halal", "Foto/video area dan alat produksi, penyimpanan, distribusi.", "TINGGI", 35, FAC],
        ["Prosedur PPH & penyucian fasilitas", "Prosedur produksi, penyucian najis, dan alur proses produksi.", "TINGGI", 35, DOC],
        ["Diagram alir proses produksi", "Diagram alir tiap produk yang diajukan.", "SEDANG", 28, ["DIAGRAM", "DOKUMEN", "LINK"]],
      ],
    ],
    [
      "Produk & Ketertelusuran",
      [
        ["Kemasan & label halal", "Desain kemasan/label sesuai ketentuan.", "SEDANG", 42, DOC_FOTO],
        ["Ketertelusuran & produk tidak sesuai", "Prosedur ketertelusuran, penanganan produk tidak memenuhi kriteria, dan penarikan.", "SEDANG", 42, DOC],
      ],
    ],
    [
      "Evaluasi & Pengajuan",
      [
        ["Audit internal SJPH", "Laporan audit internal dan tindak lanjut.", "SEDANG", 60, DOC],
        ["Kaji ulang manajemen", "Notulen kaji ulang manajemen.", "RENDAH", 65, DOC],
        ["Manual SJPH final", "Dokumen manual SJPH lengkap.", "TINGGI", 70, DOC],
        ["Persiapan pengajuan SIHALAL", "Kelengkapan akun dan dokumen pengajuan di SIHALAL.", "TINGGI", 80, DOC],
      ],
    ],
  ],
};

export const PENDAMPINGAN_TEMPLATES = [HACCP_PENDAMPINGAN, CPPOB_PENDAMPINGAN, HALAL_PENDAMPINGAN];
