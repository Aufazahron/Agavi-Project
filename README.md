# AGAVI — Gap Analysis & Tracking Pendampingan

Website untuk alur layanan food safety AGAVI: **Gap Analysis → Proyek Pendampingan (checklist progress) → Penutupan & Evaluasi**, dengan tiga role: Admin, Konsultan, dan Client. Tampilan mengikuti desain Figma AGAVI, responsif dari HP sampai laptop, dan data di layar diperbarui otomatis tanpa perlu refresh.

**Stack:** Next.js 16 (frontend + backend), Tailwind CSS 4, TanStack Query, Prisma 7, PostgreSQL 17, Better Auth. Berjalan di **2 container Docker**: `app` dan `db`.

## Menjalankan

### Cara 1 — semua lewat Docker (paling mudah)

Prasyarat: Docker Desktop.

```bash
cp .env.example .env          # lalu isi BETTER_AUTH_SECRET dengan string acak panjang
docker compose up --build
```

Buka http://localhost:3000. Saat container `app` start, migrasi database dan seed dijalankan otomatis (aman diulang).

### Cara 2 — development (hot reload)

Prasyarat: Node.js 20+ dan Docker Desktop.

```bash
npm install
docker compose up -d db       # hanya database
npx prisma migrate dev        # buat tabel
npm run db:seed               # layanan, template, akun admin, data demo
npm run dev
```

## Akun demo (dari seed)

Semua password demo: `agavi12345`. **Ganti sebelum dipakai sungguhan**, dan set `SEED_DEMO=false` di produksi.

| Role | Email |
| --- | --- |
| Admin | `admin@agavi.local` |
| Konsultan (lead) | `konsultan.a@contoh.test` |
| Konsultan | `konsultan.b@contoh.test` |
| Client PT Roti Makmur | `dina@contoh.test` |
| Client PT Sentosa Food | `adi@contoh.test` |

Akun baru dibuat Admin di menu **Pengguna**. Tautan aktivasi dikirim lewat email; bila SMTP belum diatur, tautan ditulis di log server dan juga ditampilkan ke Admin untuk disalin dan dikirim lewat WhatsApp.

## Alur yang sudah berjalan

1. **Admin** mendaftarkan perusahaan (termasuk jawaban form chat per layanan dari Excel AGAVI), membuat akun PIC, lalu menugaskan Gap Analysis (template, konsultan, metode Remote/Site Visit).
2. **Client** wajib melengkapi profil (NIB, skala usaha, ruang lingkup) sebelum mengisi. Lalu mengisi jawaban per item dengan keterangan wajib dan bukti (foto, video, PDF, diagram alir, link Google Docs). Bukti draft bisa dihapus/diganti, lalu seluruh checklist dikirim sekaligus.
3. **Konsultan** menilai per item (opsi jawaban mengikuti template; Halal memakai Y/T/TR) dengan catatan & rekomendasi wajib, atau meminta klarifikasi per item. Setelah semua ditinjau, hasil diterbitkan dengan **% kesiapan** per aspek dan total (tanpa bobot; item Tidak Relevan tidak dihitung).
4. Client memilih **Lanjut** atau **Tunda** pendampingan. Konsultan/Admin membuat **proyek** dari template pendampingan dan/atau temuan GA, dengan lead + anggota, lalu menekan Mulai Proyek.
5. **Tracking:** client mengirim bukti per tugas; konsultan memberi **ACC** atau **Perlu Revisi** (catatan + tenggat revisi wajib). Progress = tugas ACC ÷ tugas berlaku. Prioritas ditentukan konsultan; indikator tenggat hijau/kuning/merah dihitung otomatis.
6. **Penutupan:** lead mengunggah laporan akhir (PDF), client menyetujui atau memberi tanggapan, lead mengajukan penutupan, lalu **Admin memberi ACC**. Client kemudian diarahkan ke form testimoni AGAVI.

Fitur lain: catatan internal konsultan (tidak terlihat client), perubahan status oleh konsultan lewat ACC Admin, target selesai hanya diubah Admin (tercatat di riwayat), notifikasi in-app + email, pengingat tenggat harian pukul 07.00 WIB, riwayat aktivitas (pelaku, waktu, status sebelum → sesudah), serta editor template untuk Admin/Konsultan.

## Template

- **Gap Analysis** (status Aktif): disusun dari form AGAVI — HACCP (SNI CXC 1:1969-2022, 66 item), CPPOB (Permenperin 75/2010, 18 aspek), Halal (SJPH UU 33/2014, opsi Y/T/TR).
- **Pendampingan** (status **Draf**): HACCP, CPPOB, Halal. Ini usulan awal karena AGAVI belum punya template proyek, jadi **perlu divalidasi konsultan AGAVI** dan bisa diubah langsung di menu Template Checklist.

## Struktur

```
prisma/schema.prisma        struktur database
prisma/seed.ts, data/       layanan (dari Excel), template, data demo
src/app/(auth)/             login & aktivasi akun
src/app/(app)/              halaman (satu URL per objek; tampilan menyesuaikan role)
src/app/api/rpc/[name]      satu pintu API: query (GET) & mutation (POST)
src/app/api/upload, files   upload stream ke disk & sajian file dengan cek akses (Range)
src/server/procs/           logika bisnis: admin, assessments, projects, closing
src/server/access.ts        hak akses: konsultan hanya proyek/GA yang ditugaskan, client hanya perusahaannya
src/lib/domain.ts           aturan murni: progress, % kesiapan, tenggat, label (ada unit test)
```

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server development |
| `npm run build` | Build produksi |
| `npm test` | Unit test aturan bisnis |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run db:migrate` | Migrasi database (dev) |
| `npm run db:seed` | Isi data awal |
| `npx prisma studio` | Lihat/edit isi database di browser |

## Konfigurasi (`.env`)

`DATABASE_URL`, `BETTER_AUTH_SECRET`, `APP_URL`, `UPLOAD_DIR`, `MAX_FILE_MB` (default 20), `MAX_VIDEO_MB` (default 1024), `TESTIMONI_URL`, `SMTP_HOST/PORT/USER/PASS`, `MAIL_FROM`, `SEED_DEMO`. File upload disimpan di volume Docker `uploads`.

## Masih perlu dikonfirmasi ke AGAVI

- Aturan persetujuan otomatis 7 hari kerja (belum diterapkan; persetujuan client masih manual).
- Daftar final perubahan status yang butuh ACC Admin (saat ini: penutupan dan perubahan status oleh konsultan).
- Isi template pendampingan (masih draf) dan format laporan hasil GA versi cetak.
- Notifikasi WhatsApp (saat ini in-app + email).
