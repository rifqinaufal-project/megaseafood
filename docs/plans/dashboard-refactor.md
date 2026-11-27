# Rencana redesign dan refactor dashboard megaseafood

> **Status: draft siap direview.** Scope dokumen ini adalah dashboard internal. Implementasi belum dimulai. Keputusan di bawah menjadi acuan implementasi setelah disetujui. Jika ada perubahan arahan, perbarui dokumen ini sebelum mengerjakan tahap terkait.

## Cara melanjutkan setelah compaction atau pindah agent

1. Baca **Target desain**, **Arsitektur**, dan **Status & handoff**. Cek `git status --short` dan diff sebelum mengedit untuk mengetahui apakah ada pekerjaan lain di worktree.
2. Kerjakan satu tahap dari **Urutan pengerjaan**. Cek kode aktual dan tes yang dirujuk; jangan mengandalkan ringkasan sesi untuk menentukan apa yang sudah selesai.
3. Setelah verifikasi, perbarui **Status & handoff** dengan hasil, file yang disentuh, keputusan yang berubah, blocker, dan satu langkah berikutnya. Tandai tahap selesai hanya setelah cek keluarnya terpenuhi.

## Tujuan dan batas lingkup

- **Produk:** Overview, Lapak, dan Resto & Online punya satu tempat untuk navigasi. Judul, data, serta tindakan utama halaman langsung terlihat. Desktop dan mobile memakai urutan menu yang sama.
- **Teknis:** setiap URL kanonis dashboard memilih fitur melalui file route App Router. Shell hanya merender kerangka bersama dan `children`. Komponen fitur punya tanggung jawab yang jelas, dan perhitungan bisnis tetap di domain/use case.
- **Styling:** Tailwind v4 menjadi default untuk layout dan styling komponen; shadcn/ui menjadi sumber komponen UI generik. Gunakan kembali identitas megaseafood: wordmark, tanda ombak, Geist, dan aksen biru laut.
- **Kontrak:** pertahankan URL yang dibagikan, sesi/login, pencarian, aksi cepat, dan alur CRUD. Auth, API, sinkronisasi data, rumus bisnis, model penyimpanan, invoice publik, PDF, dan print tetap memakai kontrak saat ini.

### Baseline yang ditemukan

| Lokasi | Kondisi saat audit |
| --- | --- |
| `app/dashboard/[[...segments]]/page.tsx` | App Router sudah aktif. Satu optional catch-all memvalidasi URL lalu merender shell client yang memilih hampir semua layar. Belum ada layout khusus dashboard. |
| `src/presentation/dashboard/DashboardShell.tsx` | ±1.466 baris: chrome, pemilih workspace, routing client, pencarian, aksi cepat, notifikasi, Overview, dan dashboard Lapak. |
| `src/presentation/dashboard/WorkspacePage.tsx` | ±3.302 baris: dispatch berdasarkan label, form lintas fitur, tabel, dan layar Lapak. |
| `src/presentation/dashboard/InvoiceWorkspace.tsx`, `TagihanWorkspace.tsx` | ±2.392 dan ±1.096 baris. Layar, form, dan state UI berkumpul dalam satu file per workspace. |
| `app/globals.css` | ±7.003 baris. Tailwind v4 aktif, namun sebagian besar UI dashboard memakai selector CSS global. Belum ada konfigurasi shadcn/ui. |

## Target desain

### Komposisi desktop

```text
┌─────────────────────────┬──────────────────────────────────────────────────┐
│ ~240 px                 │ bar ~56 px          [ Cari…  ⌘K ] [ Akun ▾ ]    │
│ megaseafood          ‹  ├──────────────────────────────────────────────────┤
│                         │                                                  │
│ Overview                │ Lapak / Batch                                    │
│ Lapak                   │ Batch                         [ Tambah batch ]   │
│   Dashboard             │ Deskripsi singkat                                │
│   Batch         aktif   │                                                  │
│   Tagihan               │ [ Filter sesuai fitur ]                          │
│   …                     │                                                  │
│ Resto & Online          │ [ Ringkasan / tabel / konten halaman ]           │
└─────────────────────────┴──────────────────────────────────────────────────┘
```

- **Sidebar ≥1.024 px.** Rail menempel ke tepi kiri dan sejajar dengan bar konten, dengan satu garis pemisah. Logo di atas, tiga workspace tampil di urutan tetap, dan hanya submenu workspace aktif yang terbuka. Klik workspace menuju halaman awalnya. Overview tetap memakai kerangka yang sama saat pindah workspace. Sidebar bisa dipadatkan lewat tombol eksplisit (sekitar 64 px); mode ringkas mempertahankan indikator workspace, label aksesibel, dan tooltip. Klik workspace lain saat rail padat membuka submenu workspace tujuan setelah navigasi berhasil. Sidebar panjang menggulir di dalam area navigasinya.
- **Bar utilitas.** Area atas hanya berisi pencarian global (`Ctrl/⌘+K`) dan menu akun di kanan; versi desktop menampilkan teks aksi pencarian. Letakkan Pengaturan di submenu Resto & Online. Tombol Notifikasi dan Pusat bantuan saat ini hanya memunculkan pesan placeholder; keduanya tidak tampil dalam desain ini.
- **Area halaman.** Dari atas ke bawah: konteks/lokasi halaman jika perlu, satu `h1`, deskripsi opsional, tindakan utama, filter, lalu konten. Tindakan utama di kanan judul saat ruang cukup; di bawah judul ketika sempit. Tab atau filter lokal boleh berada di toolbar halaman. Breadcrumb detail membawa pengguna kembali ke daftar; judul halaman tetap berada di konten. Pakai lebar konten sekitar 1.440 px dengan padding 24–32 px pada desktop; tabel operasional dapat memakai lebar konten penuh.
- **Bentuk dan hierarki.** Pertahankan Geist, komposisi terang, dan biru laut sebagai aksen tautan/aksi. Bar dan sidebar berupa bidang rata dengan garis pemisah. Link aktif memakai latar aksen tipis, bobot teks lebih kuat, serta penanda nonwarna. Gunakan sudut moderat (sekitar 6–8 px untuk kontrol, 8–12 px untuk panel). Bayangan tipis untuk overlay. Merah/kuning/hijau hanya untuk status yang punya makna dan selalu disertai label. Angka nilai dan rupiah rata kanan serta memakai `tabular-nums`.

### Mobile, keyboard, dan keadaan layar

- **<1.024 px.** Sidebar berubah menjadi shadcn `Sheet` dari kiri. Bar satu baris berisi trigger menu, identitas pendek, ikon cari, dan akun. Drawer memakai daftar menu yang sama; `Esc` atau aksi tutup mengembalikan fokus ke trigger. Tutup drawer setelah navigasi diterima, termasuk saat memilih halaman aktif. Jika pengguna batal meninggalkan draft, biarkan drawer dan draft tetap terbuka.
- **Lebar 360–767 px.** Padding konten sekitar 16 px. Judul dan aksi boleh turun baris; ringkasan responsif. Tabel yang butuh ruang menggulir di pembungkusnya, bukan seluruh halaman. Pertahankan label, nilai, dan tindakan penting pada tabel versi sempit.
- **Keyboard dan aksesibilitas.** Sediakan skip link, fokus yang terlihat, satu landmark `main`, link dengan `aria-current="page"`, dan nama untuk trigger ikon. Batch/Invoice yang sedang dibuka tetap menandai menu induknya secara visual, dengan breadcrumb detail menandai halaman aktual. Gunakan target sentuh sekitar 44 px untuk kontrol utama mobile. `Sheet`, `Dialog`, dan dropdown harus mendukung keyboard, `Esc`, dan pemulihan fokus.
- **Keadaan layar.** Pisahkan loading route, loading data sesi, dan kegagalan penyimpanan. Ganti konten route dengan skeleton saat transisi yang lambat tanpa menghilangkan shell. Empty state menjelaskan data yang belum ada dan menawarkan tindakan bila ada. Error data memakai pesan aktual dan aksi coba lagi; form gagal tetap mempertahankan input.

**Keputusan terhadap spesifikasi lama:** jika referensi produk lama menaruh module switcher di header, ikuti penempatan baru dalam rencana ini setelah disetujui. Navigasi per workspace, sidebar desktop yang bisa dipadatkan, drawer mobile, dan pemisahan data antar-workspace tetap berlaku.

## Arsitektur

### App Router sebagai pemilik halaman

Pola target (segmen statis dikelompokkan agar daftar mudah dipindai):

```text
app/dashboard/
  layout.tsx                          # Server Component, membungkus children dengan shell dashboard
  page.tsx                            # Overview
  loading.tsx / error.tsx / not-found.tsx
  overview/
    aktivitas/page.tsx
    laporan/page.tsx
  lapak/
    page.tsx                          # Dashboard Lapak
    batch/page.tsx
    batch/[batchId]/page.tsx
    {tagihan,komisi,pengadaan,pengeluaran,dana-plastik,laporan}/page.tsx
  resto/
    page.tsx                          # Dashboard Resto & Online
    invoice/page.tsx
    invoice/[invoiceId]/page.tsx
    {stok,pembayaran,utang,pengeluaran,restoran,supplier,laporan,pengaturan}/page.tsx
```

- File `page.tsx` memilih layar dengan impor langsung; route detail memberikan ID dari `params` kepada fitur. URL menentukan workspace, layar, dan record aktif. `usePathname()` boleh dipakai oleh chrome untuk menandai item aktif. Gunakan konfigurasi navigasi bertipe dengan URL kanonis sebagai satu sumber untuk sidebar/drawer, breadcrumb, dan target pencarian/aksi cepat. Label hanya untuk tampilan.
- Pertahankan `/` → `/dashboard` dan seluruh alias terdaftar di `workspace-routing.ts` (mis. `/dashboard/overview`, `/dashboard/lapak/b2c-sales`, dan `/dashboard/resto/invoices/:id`). Pertahankan encoding ID, termasuk ID yang memiliki `/`, dan 404 untuk path atau segmen tambahan yang tidak dikenal. Jika fallback catch-all dibutuhkan untuk alias/404, batasi ke redirect/`notFound()` pada kondisi akhir. Verifikasi urutan pencocokan pada App Router aktual. Untuk URL detail yang valid dengan ID yang tidak tersedia, tentukan keadaan record dari data akun yang sudah siap. Pertahankan visibilitas menu yang ada: rute Laporan Lapak tetap dapat dibuka lewat URL kanonis; penambahan item menu baru perlu keputusan tersendiri.
- Pindahkan pemakaian parser lama dari hot path secara bertahap. Saat route-root eksplisit masuk, cek benturan dengan optional catch-all. Hapus dispatcher lama setelah semua rute punya pemilik dan tes impor lama sudah dialihkan. Pakai `<Link>` untuk tujuan tetap dan router untuk aksi yang membawa intent; keduanya tetap melewati guard draft untuk navigasi in-app.
- Gunakan dokumentasi Next terpasang sebelum implementasi. Konfigurasi saat audit mengaktifkan `cacheComponents` dan `partialPrefetching`; cek kebutuhan Suspense di sekitar akses `params`/pathname dan uji detail dengan build produksi. Rute detail Invoice/Batch tidak perlu menginventarisasi ID privat saat build. Pertahankan route handler dan preview publik di luar layout dashboard.

### Pemisahan tanggung jawab

| Lokasi target | Tanggung jawab |
| --- | --- |
| `app/dashboard/` | Layout, pemilihan fitur melalui route, parsing parameter detail, dan fallback lifecycle Next.js. |
| `src/presentation/dashboard/shell/` | Kerangka dashboard, sidebar/drawer, bar utilitas, dan navigasi bertipe. Shell menerima `children` dan tidak mengimpor layar fitur. |
| `src/presentation/dashboard/session/` | Pertahankan `AuthGate` yang ada di batas dashboard. Satu provider client memasang `useLocalBusiness()` sekali untuk seluruh layout dan menyediakan state/readiness/commands ke fitur. Loading, retry, logout, dan pemisahan data akun tetap mengikuti store saat ini. |
| `src/presentation/dashboard/features/overview/`, `lapak/`, `resto/` | Layar per fitur. Pecah subfolder sebatas alur yang nyata, mis. `lapak/batch`, `lapak/tagihan`, dan `resto/invoice`. State filter, draft, form dan aksi record berada pada fitur pemilik; view murni menerima props bertipe. |
| `src/presentation/dashboard/components/` | UI bisnis bersama seperti `WorkspaceHeader`, `SummaryStats`, format tabel bisnis berulang, dan empty state. |
| `src/components/ui/` | Primitive shadcn/ui yang dipakai lintas fitur. Selaraskan alias `components.json` dengan `tsconfig.json` yang sekarang memetakan `@/*` ke root. |
| `src/domain/`, `src/application/`, `src/infrastructure/` | Tetap menjadi pemilik aturan/perhitungan, commands, serta akses data. Gunakan ulang selector seperti `buildOverview`, `searchBusiness`, dan perhitungan periode Lapak. |

**Batas client/server:** layout dan route mulai sebagai Server Components; shell interaktif, session provider, pencarian, serta editor tetap client. State privat tetap di store yang dipakai sekarang. Jangan memindahkan data bisnis ke cache bersama, menambah store per halaman, atau menambah library state untuk menggantikan mekanisme yang sudah bekerja.

**Intent aksi cepat:** pertahankan tiga pilihan yang ada—Batch Lapak, Invoice/pesanan, Pengeluaran Resto—dan shortcut stok/pembayaran yang sudah ada di fitur. Simpan intent sementara bertipe di batas navigasi dashboard: tujuan kanonis lengkap (termasuk ID bila ada), aksi dan data awal yang dibutuhkan. Eksekusi sekali saat layar tujuan aktif, termasuk jika tujuan sama dengan layar saat ini. Buang intent setelah dikonsumsi atau saat navigasi lain menggantikannya. Simpan draft di editor. Saat guard menolak navigasi, pertahankan URL, draft, dan overlay yang sedang dipakai. Untuk alur **buat Batch lalu tambah transaksi**, kirim ID batch baru dan jenis form ke detail yang tepat.

**Pencarian:** gunakan `searchBusiness` dari domain dan buat hasilnya hanya saat dialog diperlukan. Pertahankan tujuan record spesifik untuk hasil Batch/Invoice. Pemilihan hasil melalui guard yang sama dengan sidebar. Escape, empty state, pemulihan fokus, dan hotkey tetap diuji.

### Standar styling dan komponen

- Tetapkan token semantik Tailwind v4 untuk `background`, `foreground`, `border`, `muted`, `primary`, `ring`, dan status. Petakan token shell/shadcn ke palet saat ini dan periksa kontras; pindahkan token global lama hanya setelah pemakainya teridentifikasi. Gunakan skala spacing dan tipografi yang sama di komponen baru.
- Mulai dari shadcn `Button`, `Input`, `DropdownMenu`, `Dialog`, dan `Sheet`; tambahkan `Select`, `Tabs`, `Badge`, `Table`, atau primitive lain saat ada penggunaan konkret. Pakai ikon Lucide yang sudah tersedia dengan ukuran dan stroke konsisten. Domain-specific table/field boleh mengomposisi primitive.
- Pindahkan layout, spacing, warna, dan state interaktif ke utility Tailwind. Saat migrasi, CSS global masih menampung token/base dan legacy yang belum dipindah. Cetak invoice, chart, atau kebutuhan yang memang perlu CSS khusus ditempatkan dekat fitur. Hapus selector legacy setelah cek pemakaian dan tampilan; jangan lakukan penghapusan massal berdasarkan nama kelas semata.

## Urutan pengerjaan

| Tahap | Perubahan | Syarat selesai |
| --- | --- | --- |
| **1. Shell dan fondasi UI** | Siapkan shadcn/Tailwind, layout dashboard, provider tunggal, sidebar/drawer, bar utilitas, menu akun, dan dialog pencarian. Ekstrak kerangka dari `DashboardShell` dan izinkan catch-all lama menjadi adaptor sementara. Overview jadi layar pertama untuk review desain. | Desktop dan mobile memakai menu yang sama; auth, data readiness, sesi, pencarian, aksi cepat lama, dan guard draft tetap lolos. Tinjau tampilan 360, 768, 1.024, dan 1.440 px. |
| **2. Rute eksplisit & Overview** | Pindahkan Overview/aktivitas/laporan dan dashboard modul ke route sendiri. Siapkan redirect/404, intent sekali pakai, dan pola route → fitur. Alihkan route yang belum diekstrak secara bertahap; adaptor sementara hanya menangani rute tersisa. | Refresh, deep link, back/forward, alias, ID terenkode, dan 404 diverifikasi. Shell tetap terpasang saat pindah halaman. Build Next memvalidasi struktur route. |
| **3. Lapak per fitur** | Migrasikan berurutan: Batch daftar/detail/editor, Tagihan buku/form, Komisi dan Pengeluaran, Pengadaan, Dana Plastik, lalu Laporan. Pindahkan form, tabel, filter, dan selector UI ke fitur terkait. | Buat/edit Batch, buat Batch lalu tambah transaksi, pengelompokan periode, restan, pengadaan, dan Dana Plastik mempertahankan hasil yang sedang dipakai. Tes lama merujuk ke layar baru. |
| **4. Resto per fitur** | Pecah Invoice jadi daftar, editor, detail, serta pembayaran. Migrasikan Stok, Utang, Pengeluaran, Restoran, Supplier, Laporan, dan Pengaturan; manfaatkan layar yang sudah cukup terpisah. | Invoice/detail/pembayaran, penerimaan stok, laporan, pengaturan, ekspor, PDF, dan preview publik tetap berjalan. Rute detail dan aksi cepat tidak kehilangan form atau record tujuan. |
| **5. Hapus adaptor dan CSS usang** | Hapus jalur render generik `WorkspacePage`, dispatch legacy di shell, dan selector lama yang sudah tidak dipakai. Selaraskan state loading/empty/error, header halaman, dan UI tabel lintas fitur. | Semua rute kanonis mengimpor fitur langsung. Shell tidak mengimpor layar fitur, dispatch tidak berdasarkan label, dan Dashboard memakai sistem styling yang sama di setiap layar yang dimigrasi. |

Urutan tahap adalah batas review, bukan satu diff besar. Setiap tahap dapat dibagi menurut route atau fitur selama rute lama dan rute baru bisa berjalan bersama. Saat menyentuh `WorkspacePage`, navigasi, atau tests terkait, cek implementasi Dana Plastik sebelum memindahkan kode.

## Verifikasi dan kriteria selesai

1. **Otomatis:** `npm test` dan `npm run lint` setiap tahap. Jalankan `npm run build` saat struktur routing berubah dan sebelum penutupan; cek tipe dengan `npx tsc --noEmit` bila build terhalang. Perbarui impor tes render yang masih menunjuk `WorkspacePage` agar tetap menguji layar sebenarnya. Pertahankan cakupan `tests/navigation.test.ts`, `tests/global-search.test.ts`, `tests/business-integrity.test.ts`, `tests/invoice-workflow.test.ts`, `tests/remote-business.test.ts`, dan tes terkait fitur.
2. **Navigasi:** masuk dari `/`, refresh pada detail Batch/Invoice, pindah workspace, kembali/maju tanpa draft, buka tautan alias, dan coba slug/segmen salah. Uji item aktif di sidebar dan drawer. Untuk aksesibilitas, uji skip link, fokus di drawer/dialog, dan navigasi keyboard.
3. **Draft dan intent:** membuka menu atau pencarian tidak mengganggu draft. Memilih tujuan navigasi, hasil pencarian, atau logout saat ada perubahan yang belum disimpan mempertahankan konfirmasi yang sudah ada; uji pilihan batal dan lanjut. Cek warning reload jika editor saat ini menggunakannya. Aksi cepat di rute yang sama maupun lintas rute membuka form tepat sekali; guard yang batal tidak meninggalkan intent tertunda.
4. **Data dan dokumen:** uji akun kosong, gagal memuat, retry, sesi habis, dan pergantian akun. Pastikan akun baru tidak melihat data akun sebelumnya dan kegagalan sinkronisasi dalam sesi aktif mempertahankan draft. Cek perhitungan Lapak/Resto terhadap baseline, preview invoice via tautan, cetak, dan PDF.
5. **Visual:** review desktop/mobile di Overview, Batch detail, Invoice editor, dan satu tabel Resto. Gunakan judul/angka panjang dan data kosong. Lulus bila navigasi tidak berulang, CTA bisa ditemukan, tidak ada horizontal scroll halaman pada 360 px, dan semua kontrol penting bisa dijangkau dengan keyboard.

## Status & handoff

| Item | Status |
| --- | --- |
| Audit kode dan baseline | Selesai: `npm test` **137/137 lulus** dan `npm run lint` bersih pada worktree sebelum implementasi. Build dan review browser belum dijalankan dalam audit ini. |
| Persetujuan arah desain dan arsitektur | Menunggu review rencana. |
| Implementasi tahap 1–5 | Belum dimulai. |

- **Checkpoint Dana Plastik:** commit `ba890ab` menyimpan fitur di domain, use case, repository, navigasi, UI, dan tes. Fitur ini bagian dari baseline yang perlu dibawa ke rute/fitur baru. Beberapa file referensi masih bersifat lokal.
- **Risiko pertama:** layout persisten mengubah siklus hidup state. Cek reset akun, guard draft, dan pembukaan form lintas route saat mengekstrak shell, terutama bila route yang sama dipakai dua kali berturut-turut.
- **Langkah berikut:** setelah arah desain disetujui, mulai tahap 1 dari fondasi UI dan shell, lalu ambil tangkapan layar Overview desktop dan mobile untuk direview sebelum memperluas migrasi ke fitur transaksi.
