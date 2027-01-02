# Rencana redesign dan refactor dashboard megaseafood

> **Status: Tahap 1 dengan arah desain Lapak | Resto.** Lingkup dokumen ini adalah dashboard internal. Dashboard gabungan dihapus dari alur utama; Tahap 2 menunggu review desain ini.

## Cara melanjutkan setelah compaction atau pindah agent

1. Baca **Target desain**, **Arsitektur**, dan **Status & handoff**. Cek `git status --short` dan diff sebelum mengedit untuk mengetahui apakah ada pekerjaan lain di worktree.
2. Kerjakan satu tahap dari **Urutan pengerjaan**. Cek kode aktual dan tes yang dirujuk; jangan mengandalkan ringkasan sesi untuk menentukan apa yang sudah selesai.
3. Setelah verifikasi, perbarui **Status & handoff** dengan hasil, file yang disentuh, keputusan yang berubah, blocker, dan satu langkah berikutnya. Tandai tahap selesai hanya setelah cek keluarnya terpenuhi.

## Tujuan dan batas lingkup

- **Produk:** Lapak dan Resto & Online masing-masing punya dashboard dan menu sendiri. Pemilih **Lapak | Resto** muncul tepat di atas daftar menu. Judul, data, serta tindakan utama halaman langsung terlihat. Desktop dan mobile memakai urutan menu yang sama.
- **Teknis:** setiap URL kanonis dashboard memilih fitur melalui file route App Router. Shell hanya merender kerangka bersama dan `children`. Komponen fitur punya tanggung jawab yang jelas, dan perhitungan bisnis tetap di domain/use case.
- **Styling:** Tailwind v4 menjadi default untuk layout dan styling komponen; shadcn/ui menjadi sumber komponen UI generik. Pertahankan wordmark, tanda ombak, dan Geist. Ikuti referensi gelap dengan aksen biru untuk shell dan kedua dashboard; halaman kerja Lapak ikut memakai palet gelap Dashboard; layar kerja Resto lama tetap terang.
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
╭───────────────────╮  ╭───────────────────────────────────────────────╮
│ megaseafood     ‹ │  │ [ Cari… ⌘K ]           [ Catat transaksi ] [A] │
│ [ Lapak | Resto ] │  ╰───────────────────────────────────────────────╯
│ Dashboard         │
│ Batch             │  ╭───────────────────────────────────────────────╮
│ Tagihan           │  │ Dashboard Lapak                               │
│ …                 │  │ [ Filter periode ]                            │
│                   │  │ [ Pendapatan ] [ Biaya ] [ Profit ]           │
╰───────────────────╯  ╰───────────────────────────────────────────────╯
```

- **Sidebar ≥1.024 px.** Rail charcoal berbentuk panel terpisah di atas frame hitam. Pemilih **Lapak | Resto** tetap di bawah logo dan hanya menu workspace aktif yang ditampilkan. Klik workspace membuka dashboard-nya. Sidebar bisa dipadatkan (64 px), dengan tooltip dan label aksesibel. Sidebar panjang menggulir di dalam navigasinya.
- **Bar utilitas.** Pencarian global (`Ctrl/⌘+K`) di kiri; **Catat transaksi** dan akun di kanan. Header dan konten adalah dua panel terpisah, masing-masing membulat, dengan gap 8 px yang sudah terlihat sebelum scroll. Frame mempertahankan padding bawah saat halaman panjang. Pengaturan tetap di menu Resto; tombol notifikasi dan bantuan tidak ditambahkan.
- **Area halaman.** Dari atas ke bawah: konteks/lokasi halaman jika perlu, satu `h1`, deskripsi opsional, tindakan utama, filter, lalu konten. Tindakan utama di kanan judul saat ruang cukup; di bawah judul ketika sempit. Tab atau filter lokal boleh berada di toolbar halaman. Breadcrumb detail membawa pengguna kembali ke daftar; judul halaman tetap berada di konten. Pakai lebar konten sekitar 1.440 px dengan padding 24–32 px pada desktop; tabel operasional dapat memakai lebar konten penuh.
- **Bentuk dan hierarki.** Shell serta dashboard Lapak/Resto memakai latar gelap, permukaan sederhana dengan garis pemisah, dan aksen biru untuk tindakan. Link aktif memakai permukaan netral dan bobot teks lebih kuat, tanpa garis indikator atau outline pinggir. Kartu Lapak memakai tren dari data tujuh hari dan panel Pengadaan terpisah. Merah/kuning/hijau dipakai untuk status bermakna; angka keuangan memakai `tabular-nums`.

### Mobile, keyboard, dan keadaan layar

- **<1.024 px.** Sidebar berubah menjadi shadcn `Sheet` dari kiri dengan pemilih **Lapak | Resto** dan menu yang sama. Bar satu baris berisi trigger menu, identitas pendek, akun, aksi cepat, dan cari. `Esc` atau aksi tutup mengembalikan fokus ke trigger. Tutup drawer setelah navigasi diterima, termasuk saat memilih halaman aktif. Jika pengguna batal meninggalkan draft, biarkan drawer dan draft tetap terbuka.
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
  page.tsx                            # Redirect ke /dashboard/lapak
  loading.tsx / error.tsx / not-found.tsx
  overview/                           # Kompatibilitas tautan lama, di luar pemilih workspace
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
- `/`, `/dashboard`, dan `/dashboard/overview` mengarah ke `/dashboard/lapak`. Pertahankan alias lain di `workspace-routing.ts` (mis. `/dashboard/lapak/b2c-sales` dan `/dashboard/resto/invoices/:id`) serta halaman lama Aktivitas dan Laporan untuk tautan tersimpan dan hasil pencarian catatan. Pertahankan encoding ID, termasuk ID yang memiliki `/`, dan 404 untuk path atau segmen tambahan yang tidak dikenal. Jika fallback catch-all dibutuhkan untuk alias/404, batasi ke redirect/`notFound()` pada kondisi akhir. Untuk URL detail yang valid dengan ID yang tidak tersedia, tentukan keadaan record dari data akun yang sudah siap. Rute Laporan Lapak tetap dapat dibuka lewat URL kanonis.
- Pindahkan pemakaian parser lama dari hot path secara bertahap. Saat route-root eksplisit masuk, cek benturan dengan optional catch-all. Hapus dispatcher lama setelah semua rute punya pemilik dan tes impor lama sudah dialihkan. Pakai `<Link>` untuk tujuan tetap dan router untuk aksi yang membawa intent; keduanya tetap melewati guard draft untuk navigasi in-app.
- Gunakan dokumentasi Next terpasang sebelum implementasi. Konfigurasi saat audit mengaktifkan `cacheComponents` dan `partialPrefetching`; cek kebutuhan Suspense di sekitar akses `params`/pathname dan uji detail dengan build produksi. Rute detail Invoice/Batch tidak perlu menginventarisasi ID privat saat build. Pertahankan route handler dan preview publik di luar layout dashboard.

### Pemisahan tanggung jawab

| Lokasi target | Tanggung jawab |
| --- | --- |
| `app/dashboard/` | Layout, pemilihan fitur melalui route, parsing parameter detail, dan fallback lifecycle Next.js. |
| `src/presentation/dashboard/shell/` | Kerangka dashboard, sidebar/drawer, bar utilitas, dan navigasi bertipe. Shell menerima `children` dan tidak mengimpor layar fitur. |
| `src/presentation/dashboard/session/` | Pertahankan `AuthGate` yang ada di batas dashboard. Satu provider client memasang `useLocalBusiness()` sekali untuk seluruh layout dan menyediakan state/readiness/commands ke fitur. Loading, retry, logout, dan pemisahan data akun tetap mengikuti store saat ini. |
| `src/presentation/dashboard/features/` | Layar per fitur. Pecah subfolder sebatas alur yang nyata, mis. `lapak/batch`, `lapak/tagihan`, dan `resto/invoice`. State filter, draft, form dan aksi record berada pada fitur pemilik; view murni menerima props bertipe. |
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
| **1. Shell dan fondasi UI** | Siapkan shadcn/Tailwind, layout dashboard, provider tunggal, sidebar/drawer dengan pemilih Lapak/Resto, bar utilitas dan aksi cepat. Catch-all menjadi adaptor sementara. Dashboard Lapak dan Resto jadi layar review desain. | Desktop dan mobile memakai menu yang sama; auth, data readiness, sesi, pencarian, aksi cepat, dan guard draft tetap lolos. Tinjau tampilan 360, 768, 1.024, dan 1.440 px. |
| **2. Rute eksplisit** | Pindahkan dashboard Lapak/Resto dan halaman lama yang masih digunakan ke route sendiri. Siapkan redirect/404, intent sekali pakai, dan pola route → fitur. Alihkan route yang belum diekstrak secara bertahap; adaptor sementara hanya menangani rute tersisa. | Refresh, deep link, back/forward, alias, ID terenkode, dan 404 diverifikasi. Shell tetap terpasang saat pindah halaman. Build Next memvalidasi struktur route. |
| **3. Lapak per fitur** | Migrasikan berurutan: Batch daftar/detail/editor, Tagihan buku/form, Komisi dan Pengeluaran, Pengadaan, Dana Plastik, lalu Laporan. Pindahkan form, tabel, filter, dan selector UI ke fitur terkait. | Buat/edit Batch, buat Batch lalu tambah transaksi, pengelompokan periode, restan, pengadaan, dan Dana Plastik mempertahankan hasil yang sedang dipakai. Tes lama merujuk ke layar baru. |
| **4. Resto per fitur** | Pecah Invoice jadi daftar, editor, detail, serta pembayaran. Migrasikan Stok, Utang, Pengeluaran, Restoran, Supplier, Laporan, dan Pengaturan; manfaatkan layar yang sudah cukup terpisah. | Invoice/detail/pembayaran, penerimaan stok, laporan, pengaturan, ekspor, PDF, dan preview publik tetap berjalan. Rute detail dan aksi cepat tidak kehilangan form atau record tujuan. |
| **5. Hapus adaptor dan CSS usang** | Hapus jalur render generik `WorkspacePage`, dispatch legacy di shell, dan selector lama yang sudah tidak dipakai. Selaraskan state loading/empty/error, header halaman, dan UI tabel lintas fitur. | Semua rute kanonis mengimpor fitur langsung. Shell tidak mengimpor layar fitur, dispatch tidak berdasarkan label, dan Dashboard memakai sistem styling yang sama di setiap layar yang dimigrasi. |

Urutan tahap adalah batas review, bukan satu diff besar. Setiap tahap dapat dibagi menurut route atau fitur selama rute lama dan rute baru bisa berjalan bersama. Saat menyentuh `WorkspacePage`, navigasi, atau tests terkait, cek implementasi Dana Plastik sebelum memindahkan kode.

## Verifikasi dan kriteria selesai

1. **Otomatis:** `npm test` dan `npm run lint` setiap tahap. Jalankan `npm run build` saat struktur routing berubah dan sebelum penutupan; cek tipe dengan `npx tsc --noEmit` bila build terhalang. Perbarui impor tes render yang masih menunjuk `WorkspacePage` agar tetap menguji layar sebenarnya. Pertahankan cakupan `tests/navigation.test.ts`, `tests/global-search.test.ts`, `tests/business-integrity.test.ts`, `tests/invoice-workflow.test.ts`, `tests/remote-business.test.ts`, dan tes terkait fitur.
2. **Navigasi:** masuk dari `/`, refresh pada detail Batch/Invoice, pindah workspace, kembali/maju tanpa draft, buka tautan alias, dan coba slug/segmen salah. Uji item aktif di sidebar dan drawer. Untuk aksesibilitas, uji skip link, fokus di drawer/dialog, dan navigasi keyboard.
3. **Draft dan intent:** membuka menu atau pencarian tidak mengganggu draft. Memilih tujuan navigasi, hasil pencarian, atau logout saat ada perubahan yang belum disimpan mempertahankan konfirmasi yang sudah ada; uji pilihan batal dan lanjut. Cek warning reload jika editor saat ini menggunakannya. Aksi cepat di rute yang sama maupun lintas rute membuka form tepat sekali; guard yang batal tidak meninggalkan intent tertunda.
4. **Data dan dokumen:** uji akun kosong, gagal memuat, retry, sesi habis, dan pergantian akun. Pastikan akun baru tidak melihat data akun sebelumnya dan kegagalan sinkronisasi dalam sesi aktif mempertahankan draft. Cek perhitungan Lapak/Resto terhadap baseline, preview invoice via tautan, cetak, dan PDF.
5. **Visual:** review desktop/mobile di Dashboard Lapak, Dashboard Resto, Batch detail, Invoice editor, dan satu tabel Resto. Gunakan judul/angka panjang dan data kosong. Lulus bila navigasi tidak berulang, CTA bisa ditemukan, tidak ada horizontal scroll halaman pada 360 px, dan semua kontrol penting bisa dijangkau dengan keyboard.

## Status & handoff

### Pengelompokan grafik batang dashboard

- Grafik dashboard Lapak, Resto, dan Online memakai satu baris: Harian dan Mingguan per hari, Bulanan per minggu kalender yang dipotong di batas bulan, dan Semua per bulan, kuartal, atau tahun dengan maksimum 12 batang. Rentang yang sangat panjang menggabungkan beberapa tahun per batang. KPI, tabel harian, laporan, dan grafik Deviden tetap memakai perhitungan masing-masing.
- Tooltip shadcn menampilkan rentang tanggal dan nominal saat di-hover atau difokuskan. Pada layar sempit dengan grafik padat, beberapa label tanggal disembunyikan agar tidak bertumpuk; semua batang tetap bisa difokuskan.
- Verifikasi: 185 tes, lint, typecheck, build Webpack, dan diff check lulus. Chrome dengan API simulasi memeriksa keempat filter, satu baris di 360 px, serta tooltip dengan hover dan fokus di ketiga dashboard. Toolbar dashboard masih bisa melebar pada layar 360 px; grafik tidak menambah lebar halaman.

### Pesanan Online detail dan editor full-page — 2026-12-27

- Daftar Pesanan Online kini membedakan daftar, detail, buat, dan edit berdasarkan route serta intent. Klik baris/nomor pesanan membuka `InvoiceDetail` full-page; Edit dan Catat Pesanan membuka `InvoiceEditor` full-page.
- Alur hapus memakai ulang `DeleteInvoice` agar persetujuan penghapusan, pengembalian stok, dan guard revision tetap sama. Guard perubahan belum disimpan tetap ditangani oleh navigasi shell.
- Online sekarang ikut `dashboard-resto-canvas`, sehingga token light mode untuk tabel, panel, form, link, dan permukaan invoice berlaku pada daftar/detail/editor.
- File utama: `src/presentation/dashboard/OnlineOrdersWorkspace.tsx`, `src/presentation/dashboard/InvoiceWorkspace.tsx`, `src/presentation/dashboard/shell/DashboardShell.tsx`, `src/presentation/dashboard/unsaved-changes.ts`, `app/globals.css`, `tests/invoice-workflow.test.ts`, dan `tests/navigation.test.ts`.
- Guard draft kini juga melindungi Back/Forward browser sebelum listener App Router memproses traversal dengan membalik delta `history.go()` tanpa mengganti entry; callback penghapusan menyerahkan reset state kepada navigasi yang sudah diterima.
- Verifikasi: `npm test` (**168/168**), `npm run lint`, `npx tsc --noEmit`, `npm run build -- --webpack`, dan `git diff --check` lulus. QA manual terautentikasi desktop/mobile belum dilakukan.
- Kandidat feedback Next.js dibuka untuk error `LayoutProps` pada typecheck awal sebelum generated types dibuat oleh build. Langkah berikut: QA browser pada deep link detail, Edit, Catat Pesanan, guard draft, hapus, dan kontras light mode.

### Deviden — 2027-01-02

- Halaman Deviden kini memakai filter periode dashboard di header (Harian/Mingguan/Bulanan/Semua; pemilih bulan dan tahun saat Bulanan). Satu filter berlaku untuk KPI, grafik, dan tabel.
- Lima KPI (Total profit bersih, Deviden, Lapak, Resto, Online) berada di atas satu grafik tiga garis dengan skala rupiah yang sama. Deviden dihitung dari total profit bersih dikurangi pengeluaran bersama periode. Harian menampilkan satu titik per channel; Mingguan dan Bulanan per hari; Semua per bulan.
- Tabel Deviden menampilkan pengeluaran bersama sesuai periode: tanggal, jenis (THR/Gaji/Bonus/Lainnya), penerima, keterangan, nominal, dan aksi memakai komponen `Table` shadcn. Ringkasan menampilkan pemasukan, total pengeluaran, dan sisa Deviden. Data lama tetap tampil sebagai jenis Lainnya dan penerima kosong hingga diedit.
- Grid KPI Deviden memakai lima kolom (3 kolom di tablet, 1 kolom di ponsel). Preset shadcn `b27GcrRq` diterapkan untuk komponen UI, token tema, dan font.
- Pengeluaran Deviden tersimpan sebagai koleksi terpisah di `BusinessState`; data lama tanpa koleksi baru dimigrasikan menjadi kosong. Biaya operasional channel tetap memengaruhi profit channel masing-masing dan tidak terpotong dua kali sebagai pengeluaran bersama.
- Route kanonis `/dashboard/deviden`, alias `/dashboard/overview/deviden`, dan posisi menu di atas pemilih workspace tetap dipertahankan. Tanggal awal WIB tetap dibaca setelah `io()` di dalam `Suspense` agar tidak menjadi error prerender.
- Verifikasi: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build -- --webpack`, dan `git diff --check` lulus.
- QA Chrome desktop dan mobile (360 px) dengan respons API simulasi lulus untuk filter periode, grafik tiga garis, data pengeluaran lama, tambah/edit/hapus pengeluaran, pembaruan sisa, dan scroll tabel di layar sempit. QA dengan data akun langsung belum dilakukan.
- Grafik menampilkan sumbu X/Y dengan label tanggal/bulan, skala rupiah, dan tooltip saat titik di-hover/di-fokus keyboard. Konfirmasi hapus memakai komponen reusable `ConfirmDialog` berbasis shadcn `AlertDialog`.

### Alur Pesanan Online lunas di muka — 2026-12-16

- Online kini hanya menampilkan **Pesanan**, tanpa menu atau halaman kanonis Pembayaran. Route lama `/dashboard/online/payments` dan `/dashboard/online/pembayaran` tetap dapat dibuka, tetapi diarahkan ke daftar Pesanan untuk menjaga bookmark historis.
- Pesanan Online baru dan hasil edit otomatis berstatus lunas dengan `paidAmount` mengikuti total dan `outstandingAmount` nol. Model internal `Invoice`, nomor dokumen lama, data pembayaran historis, dan utang supplier tetap dipertahankan.
- Form Online tidak lagi meminta jatuh tempo. Detail, daftar, dashboard, laporan, export, dan aksi tabel memakai istilah pesanan/status operasional; status Baru, Dikemas, Dikirim, Selesai, dan Dibatalkan tetap terpisah dari pembayaran.
- Resto tetap mempertahankan Invoice, Pembayaran, jatuh tempo, dan Piutang.
- File utama: `business-commands.ts`, `invoice.ts`, `InvoiceWorkspace.tsx`, `RestoReports.tsx`, `WorkspacePage.tsx`, `workspace-navigation.ts`, `workspace-routing.ts`, serta tes workflow/navigasi/laporan.
- Verifikasi: `npm test` (**162/162**), `npm run lint`, `npx tsc --noEmit`, `npm run build -- --webpack`, dan `git diff --check` lulus. Tidak ada kandidat feedback Next.js dari perubahan ini.
- Langkah berikut: QA manual dengan sesi terautentikasi pada desktop/mobile, khususnya daftar/detail Pesanan Online, status operasional, route bookmark pembayaran lama, dan export.

### Pesanan Online sebagai tabel pencatatan — 2026-12-20

- Daftar Pesanan Online kini memakai tabel pencatatan khusus dengan kolom tanggal, nomor pesanan, pelanggan, ringkasan produk, total, dan status operasional.
- `Catat Pesanan` dan `Edit` membuka panel di halaman yang sama. Deep link detail lama tetap membuka panel edit, tetapi alur Online tidak lagi menampilkan detail invoice, PDF, WhatsApp, pembayaran, piutang, atau jatuh tempo.
- `InvoiceEditor` tetap dipakai sebagai editor embedded agar validasi produk, stok, HPP, dan command auto-lunas tidak diduplikasi. Resto tetap memakai `InvoiceWorkspace` dan alur invoice/pembayaran.
- Penutupan panel melalui tombol tutup, backdrop, atau Escape menghormati guard perubahan belum disimpan; modal juga mengelola fokus awal, trap Tab, dan pengembalian fokus. Deep link dengan ID pesanan yang tidak valid menampilkan keadaan tidak ditemukan, bukan tabel yang ambigu.
- File utama: `src/presentation/dashboard/OnlineOrdersWorkspace.tsx`, `InvoiceWorkspace.tsx`, `WorkspacePage.tsx`, serta tes workflow dan navigasi.
- Verifikasi: tes fokus, `npm run lint`, typecheck, dan `git diff --check` lulus. QA manual desktop/mobile masih diperlukan untuk panel, tabel kosong, dan deep link.

### Latar menu aksi — 2026-12-13

- Menu aksi Resto/Online yang dirender melalui portal memakai token permukaan dashboard agar latarnya tidak transparan pada tema terang maupun gelap. QA visual interaktif masih diperlukan.

### Snapshot HPP invoice dan label profit Lapak — 2026-12-13

- Profit Lapak diberi label Profit bersih (komisi dikurangi pengeluaran). HPP per item invoice/pesanan dapat disesuaikan dan tersimpan sebagai snapshot profit, terpisah dari biaya stok historis untuk koreksi/penghapusan; invoice lama memakai HPP tersimpan sebagai biaya stok fallback.
- Verifikasi otomatis mencakup snapshot Resto/Online, perubahan HPP produk, validasi, penyimpanan, koreksi dan pengembalian stok. QA interaktif form desktop/mobile masih diperlukan.

### Pemilih bulan dashboard — 2026-12-13

- Dashboard Lapak, Resto, dan Online memiliki pemilih bulan dan tahun saat Bulanan aktif; default bulan berjalan. Data transaksi memakai seluruh bulan kalender terpilih, dengan pembanding bulan kalender sebelumnya di Resto/Online. Snapshot stok tetap kondisi saat ini.
- Kontrol periode dan pemilih bulan ditata berdampingan bila ruang cukup, lalu tersusun di layar kecil; bulan dan tahun dapat diubah dengan keyboard.
- Halaman laporan Resto/Online tetap menggunakan filter 30 hari yang sudah ada; pilihan dashboard tidak dipindahkan ke halaman lain.
- Verifikasi: 158 tes, lint, typecheck, build Webpack dan `git diff --check` lulus. QA interaktif pada desktop/mobile dan variasi browser untuk input bulan masih diperlukan.

### Pesanan Online dan status operasional — 2026-12-13

- Menu dan layar utama Online menggunakan istilah Pesanan; Resto tetap Invoice. Route dan nomor invoice lama dipertahankan.
- Status opsional Baru, Dikemas, Dikirim, Selesai, Dibatalkan terpisah dari pembayaran. Dapat diisi saat membuat/mengedit, diubah pada detail, dan difilter di daftar; data lama tetap tanpa status. Perubahan status tidak memengaruhi stok, laporan, piutang atau refund, termasuk Dibatalkan.
- Verifikasi: 156 tes, lint, typecheck, build Webpack dan `git diff --check` lulus; tes mencakup penyimpanan, data lama, validasi, revision conflict, isolasi channel, dan render. QA interaktif desktop/mobile dengan sesi terautentikasi masih diperlukan.

### Audit filter periode dashboard — 2026-12-13

- Dashboard Lapak: grafik, total harian, profit dan mutasi Buku Tagihan mengikuti periode yang dipilih; mutasi periode diberi label selisih, bukan restan aktual. Buku Tagihan tetap mempertahankan saldo berjalan historisnya.
- Dashboard dan laporan Resto/Online: periode 1/7/30 hari kini dihitung dari hari ini, bukan tanggal transaksi terakhir; Semua mencakup seluruh tanggal. Modal laporan memakai HPP invoice periode, tanpa mencampur nilai stok saat ini. Kartu stok diberi penanda snapshot saat ini; piutang/utang menunjukkan sisa saat ini atas dokumen di periode terpilih.
- Laporan penerimaan/utang memfilter channel penerimaan, dengan data lama tanpa channel tetap Resto. Rincian profit invoice diselaraskan dengan biaya langsung.
- Verifikasi: `npm test` (154 tes), `npm run lint`, `npx tsc --noEmit`, build Webpack dan `git diff --check`. QA interaksi dengan sesi terautentikasi masih diperlukan, termasuk dataset lama, periode kosong, dan desktop/mobile.

### Pemisahan workspace Resto | Online — 2026-12-13

- Workspace utama sekarang **Lapak | Resto | Online**. Resto dan Online sama-sama menampilkan Dashboard, Stok, Invoice, Pembayaran, Pengeluaran, Supplier, Utang, dan Laporan; Resto juga memiliki Restoran. Komponen operasional dapat dipakai ulang, tetapi route kanonis tetap mempertahankan workspace asal (`/dashboard/resto/*` atau `/dashboard/online/*`). Deep link invoice mendukung kedua workspace.
- Invoice memiliki `inventoryMode` eksplisit. Editor Resto baru menyimpan `NON_STOCK`: tidak ada validasi, saldo, atau mutasi stok, dan HPP berasal dari `manualCost`. Editor Online menyimpan `STOCK` dan mempertahankan validasi/mutasi persediaan. Invoice lawas tanpa mode diperlakukan sebagai `STOCK`, sehingga perubahan pemisahan tidak membalikkan dampak stok historis.
- Dashboard, daftar invoice/pembayaran, laporan, pengeluaran, pencarian global, navigation, dan aksi cepat menggunakan channel yang sesuai. Pengeluaran baru membawa `salesChannel`; entri historis tanpa channel tetap berada di Resto agar tidak dibagi secara spekulatif. Kartu stok dan utang supplier hanya ada di Online.
- File utama: `src/domain/{business-state,invoice,resto-reports,global-search,dashboard}.ts`, `src/application/use-cases/business-commands.ts`, `src/presentation/dashboard/{InvoiceWorkspace,WorkspacePage,RestoPages,RestoReports,workspace-routing,workspace-navigation}.tsx`, serta shell/navigation/dialog terkait. Tes navigasi, invoice, laporan, dan inventaris disesuaikan.
- Verifikasi: `npm test` (**148/148**), `npm run lint`, `npx tsc --noEmit`, `npm run build -- --webpack`, dan `git diff --check` lulus. Tidak ada kandidat feedback Next.js dari perubahan ini.
- Langkah berikut: QA manual dengan sesi terautentikasi pada desktop/mobile—terutama switcher tiga workspace, navigasi halaman Stok/Supplier/Utang tanpa berpindah workspace, invoice lintas channel dengan produk stok/non-stok, serta pembacaan histori setelah migrasi.

### Katalog produk dan ledger stok bersama — 2026-12-13

- Produk kembali menjadi satu katalog `products` untuk Resto dan Online. `trackStock` dan `manualCost` tetap menentukan perilaku produk; invoice baru memilih produk dari katalog bersama, dan produk berstok mengubah ledger stok bersama di kedua workspace.
- Resto dan Online sekarang memiliki menu Stok, Supplier, Utang, Invoice, Pembayaran, Pengeluaran, dan Laporan. Supplier, penerimaan, utang supplier, dan pengeluaran diberi `salesChannel`; data lama tanpa channel dimigrasikan sebagai Resto agar histori tidak terbagi secara spekulatif.
- Katalog sementara `restoProducts` dihapus dari state/UI. Migrasi menggabungkan produk sementara ke katalog bersama, memetakan ID invoice yang bertabrakan ke produk bersama berdasarkan nama/kategori/ukuran, lalu menghapus container lama. Screenshot `CleanShot 2026-11-09 at 11.36.44@2x.png` dipertahankan.
- File utama: `business-state.ts`, `invoice.ts`, `business-commands.ts`, `local-business-store.ts`, `InvoiceWorkspace.tsx`, `RestoPages.tsx`, `resto-dialogs.tsx`, `WorkspacePage.tsx`, navigasi/routing, dan tes inventaris/invoice/navigation.
- Verifikasi: `npm test` (**151/151**), `npm run lint`, `npx tsc --noEmit`, `npm run build -- --webpack`, dan `git diff --check` lulus. Tidak ada kandidat feedback Next.js dari perubahan ini.
- Langkah berikut: QA manual dengan sesi terautentikasi pada desktop/mobile, terutama visibilitas menu tiga workspace, invoice lintas channel dengan produk stok/non-stok, isolasi supplier/utang, dan pembacaan histori setelah migrasi.

### Navigasi halaman reusable mempertahankan workspace — 2026-12-13

- Menghapus fallback routing yang sebelumnya mengubah `/dashboard/resto/{stok,supplier,utang}` menjadi route Online. Komponen halaman tetap reusable dan menerima `channel`, tetapi URL serta workspace aktif dipertahankan.
- Hasil pencarian Produk dan Mutasi Stok kini mengikuti workspace Resto/Online yang sedang aktif; hasil invoice, supplier, penerimaan, pembayaran, dan pengeluaran tetap mengikuti ownership datanya.
- Tes navigasi dan global search ditambah untuk mencegah regresi perpindahan workspace yang tidak diminta.
- Verifikasi: `npm test` (**152/152**), `npm run lint`, `npx tsc --noEmit`, `npm run build -- --webpack`, dan `git diff --check` lulus.

| Item | Status |
| --- | --- |
| Audit kode dan baseline | Selesai: `npm test` **137/137 lulus** dan `npm run lint` bersih pada worktree sebelum implementasi. Build dan review browser belum dijalankan dalam audit ini. |
| Arah desain terbaru | Referensi gelap dengan pemilih Lapak/Resto menggantikan Overview gabungan; aksen biru menggantikan lavender dan state aktif sidebar dibuat tanpa garis. Implementasi dibatasi sampai Tahap 1. |
| Tahap 1 — Shell dan fondasi UI | Revisi Lapak/Resto selesai dan siap direview. `npm test` **138/138 lulus**, `npm run lint` bersih, `npm run build` lulus dengan Cache Components dan Partial Prefetching aktif. |
| Tahap 2–5 | Belum dimulai. |

### Koreksi arah Dashboard Resto mengikuti Lapak — 2026-11-29

- Resto tidak lagi memakai komposisi “performance hero” yang berdiri sendiri. Dashboard memakai struktur overview dan bento Lapak secara langsung: header dengan kontrol periode di kanan, grid utama/samping yang asimetris, tile charcoal/lavender, radius, padding, dan jarak yang sama. Data Resto tetap berupa order, pendapatan, laba, ringkasan keuangan, persediaan, invoice terbuka, dan biaya operasional.
- Aksi **Buat Invoice**, filter periode, tautan laporan/stok/invoice, serta navigasi invoice per pelanggan tetap terhubung. Grafik penjualan untuk halaman Laporan dipisah dari komponen grafik Dashboard agar perubahan UI Dashboard tidak merusak halaman Laporan.
- File: `RestoReports.tsx`, `resto.css`, dan `tests/resto-reports.test.ts`. Tes render sekarang memastikan dashboard memakai struktur tile/bento Lapak dan halaman laporan tetap merender grafiknya.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (**143/143**), `npm run build -- --webpack`, dan `git diff --check` lulus. QA visual melalui browser terautentikasi belum dilakukan; tidak ada klaim bahwa tampilan sudah diperiksa langsung di browser.
- Langkah berikut: review Dashboard Resto berdampingan dengan Dashboard Lapak pada viewport desktop dan mobile; lakukan penyesuaian visual dari hasil review tanpa mengubah alur bisnis.

### Kanvas light mode dan aksi tabel Resto — 2026-11-29

- Kanvas light mode sebelumnya terlalu dekat dengan permukaan tile putih. Token `--dashboard-canvas` kini `#e9ebf0` untuk seluruh halaman shell/dashboard, sehingga halaman kerja Stok dan Resto mengikuti kontras yang sama; permukaan tile tetap putih dan dark mode tidak berubah.
- Tambah `ActionButton` reusable berbasis dropdown untuk merapikan enam ikon aksi per baris menjadi satu tombol ellipsis. Dipakai di Stok, harga khusus, Invoice/Pembayaran, Supplier/Restoran, penerimaan supplier, dan Pengeluaran. Tindakan, konfirmasi hapus, dan navigasi bisnis tetap sama; CTA halaman seperti Tambah produk/Terima stok tetap terlihat.
- File: `app/globals.css`, `src/presentation/dashboard/resto-ui.tsx`, `RestoPages.tsx`, `InvoiceWorkspace.tsx`, dan `tests/resto-inventory.test.ts`.
- Verifikasi: lint, typecheck, 143 tes, build Webpack, dan `git diff --check` lulus. Browser lokal meminta sign-in, jadi pemeriksaan visual/interaksi menu pada akun terautentikasi belum dilakukan.
- Langkah berikut: review Stok di sesi masuk, terutama menu Aksi pada lebar desktop dan mobile.

### Header theme toggle dan menu general

- Header utility bar memakai switch icon-only berbentuk pill dua posisi: matahari untuk light, bulan untuk dark. Label visual “Light mode” dihapus; nama aksesibel tetap tersedia pada switch. Catat transaksi tidak dirender di sidebar.
- **Pengaturan** dikeluarkan dari daftar Resto dan dipindahkan ke menu general paling bawah sidebar/drawer pada route kanonis `/dashboard/pengaturan`. URL lama Resto/settings tetap redirect ke route umum.
- Catat transaksi tidak muncul di sidebar. Sidebar compact kini tetap menampilkan ikon semua halaman dan Pengaturan di bagian bawah; daftar tengah menggulir terpisah.
- Audit Chrome pada 10 route Resto di light mode tidak menemukan panel gelap tersisa. Modal Supplier memakai putih/pale-gray fields, status pills memakai pastel, popup filter Lapak serta menu akun ikut theme; compact rail 64px menampilkan semua ikon dan item Settings terlihat di dasar rail.
- QA route: `/dashboard/resto/pengaturan`, `/dashboard/resto/settings`, dan `/dashboard/resto/pengaturan-resto` menuju `/dashboard/pengaturan`; route umum menampilkan Profil bisnis dan menandai Pengaturan sebagai aktif. Lint, typecheck, 143 tes, build Webpack, dan diff check lulus.

### Konsistensi CTA Buat Invoice

- Tombol utama **Buat Invoice** pada Dashboard Resto kini memakai lavender dan teks gelap yang sama dengan aksi utama Lapak, termasuk saat hover dan di light mode. Flow pembukaan form invoice tetap sama.
- File: `RestoReports.tsx`, `resto.css`, dan assertion render pada `tests/resto-reports.test.ts`. `npm run lint`, `npx tsc --noEmit`, `npm test` (143 tes), `npm run build -- --webpack`, dan `git diff --check` lulus. Browser lokal menuju ke layar sign-in, jadi pemeriksaan visual CTA setelah autentikasi belum dilakukan.
- Berikutnya: lanjutkan review Resto setelah tersedia sesi dashboard yang sudah masuk.

### Audit konsistensi dark mode dan komponen Resto — 2026-11-29

- Bukti visual yang diberikan untuk daftar Invoice memperlihatkan CTA **Buat Invoice** masih bertulisan putih di atas lavender dan track progres tagihan berwarna hampir putih di panel charcoal. Capture disimpan sebagai `/tmp/megaseafood-resto-audit-2026-11-29/01-invoice-list-dark.png`.
- Pemeriksaan kode lintas Dashboard, Invoice/Pembayaran, Stok, Supplier, Restoran, Utang, Pengeluaran, Laporan, dan Pengaturan menemukan reusable `PageHead`, `Stats`, `SearchBox`, `SelectFilter`, `Tabs`, `Table`, `Cell`, `IconAction`, `Pager`, `FormField`, `MoneyInput`, `Combobox`, `Modal`, dan `ModalActions`. Sebagian elemen laporan (Metric, grafik, dan tabel berbasis perhitungan khusus) serta field editor invoice memang tetap spesifik fitur; jadi tidak semua markup perlu dipaksa jadi satu komponen generik. Masalahnya: tombol utama masih memakai kelas legacy di banyak layar, dan beberapa header belum memakai `PageHead`.
- Tambah `RestoPrimaryButton` berbasis primitive Button dan gunakan pada Dashboard, Invoice/Pembayaran, Stok, Supplier, Restoran, Utang, Pengeluaran, Settings, serta actions modal. Header Dashboard/Laporan/Invoice list/editor memakai `PageHead`. Track progres mengikuti token permukaan sesuai tema. Toggle stok di dialog portaled mendapat permukaan sesuai dark/light, dan outline action pada modal gelap tidak lagi mengambil warna fallback yang berbeda.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (143/143), `npm run build -- --webpack`, dan `git diff --check` lulus. Pemeriksaan browser pascaperubahan belum lengkap: preview lokal yang tersedia meminta sign-in, jadi tidak dilakukan login atau klaim inspeksi visual seluruh state; screenshot pengguna menjadi satu-satunya bukti visual langsung pada audit ini.

### Penyelarasan penuh Resto dengan Lapak

- Semua route Resto memakai canvas charcoal yang sama dengan Lapak: Dashboard, Stok, Invoice, Pembayaran, Utang, Pengeluaran, Restoran, Supplier, Laporan, dan Pengaturan. Primitive reusable Resto (`PageHead`, `Stats`, `SearchBox`, `SelectFilter`, `Tabs`, `Table`, `Cell`, `Modal`, `FormField`, `Pager`) tetap dipakai; `Modal` sekarang menggunakan overlay charcoal dan ukuran field yang sama.
- Toolbar, tab, tabel, hover, status chip, kartu ringkasan, invoice editor/detail, report cards, settings panels, combobox, dan empty state diselaraskan melalui `src/presentation/dashboard/resto.css`, tanpa mengubah command/domain atau kontrak route. Halaman publik invoice dan mode print tetap dikecualikan.
- Preview Chrome dengan fixture sintetis memeriksa seluruh 10 route pada 1.440 px: tidak ada permukaan terang di layar utama, kanvas Resto `rgb(20, 20, 20)`, dialog Stok charcoal `rgb(36, 36, 36)` dengan input `rgb(52, 52, 52)`, serta layout Stok tampil tanpa horizontal overflow halaman. Lint, typecheck, 142 tes, build Webpack, dan diff check lulus.

### Modal pembayaran Pengadaan

- Tombol **Tambah pembayaran** membuka `LapakFormDialog` di tahap kosong pertama; **Lihat rincian** membuka riwayat dalam modal yang sama tanpa masuk edit. Tabel tidak lagi menambah baris ketika pembayaran dibuka. Validasi dan penyimpanan tetap memakai command pengadaan yang sama.
- Chrome dengan data sintetis pada 1.440 dan 390 px: fokus nominal, warna field, jumlah baris tetap, validasi kelebihan bayar, Escape, pembukaan rincian, dan prefill edit lulus. Lint, 142 tes, dan build Webpack lulus. Browser tidak menyimpan transaksi; berikutnya review Safari dengan sesi pengguna.

### Aksi pembayaran Pengadaan

- Kolom Dibayar menampilkan status dan tombol **Tambah pembayaran** jika masih ada sisa dan tahap kosong. Tombol membuka editor inline di tahap kosong pertama; **Lihat rincian** tetap untuk riwayat serta edit pembayaran. Validasi nominal dan tanggal tetap lewat command yang sama; pesan gagal tampil di editor.
- Lint, 142 tes, dan build Webpack lulus. Preview Chrome data sintetis di 1.440 dan 390 px dengan Tailwind dikompilasi terpisah: klik tambah langsung membuka tahap 2 dan memfokuskan nominal; pembayaran berlebih ditolak inline; batal dan edit pembayaran yang sudah ada berfungsi. Tidak ada penulisan ke akun pengguna. Berikutnya: review di Safari.

### Pengadaan, Pengeluaran, dan Dana Plastik

- Tiga halaman memakai modal `LapakFormDialog` charcoal yang sama; Pengadaan tidak lagi jatuh ke modal legacy. Field Batch/jenis/select/input memakai tinggi dan lebar konsisten.
- Legacy CSS memberi latar terang pada kartu baris tabel di viewport ≤720 px. Override khusus Lapak sekarang mewarnai baris Pengadaan dan tabel transaksi, termasuk hover serta pemisah tanggal. Form Pengadaan satu item tidak lagi memakai bingkai luar ganda.
- Preview Chrome dengan data sintetis dan CSS Tailwind yang dikompilasi terpisah: Pengadaan, Pengeluaran, Dana Plastik, dan Komisi pada lebar 1.440 dan 390 px. Diperiksa kondisi normal dan hover, dialog tambah/edit dengan nilai awal, pembatalan, tinggi field 40 px, dan editor pembayaran inline Pengadaan. Tidak ada penulisan data.
- Lint, 141 tes, dan diff check lulus. Langkah berikut: review di Safari dengan sesi pengguna.

### Halaman Komisi

- Koreksi setelah review: jalur tambah/edit Komisi sekarang memakai `compactBatchForm` dan `LapakFormDialog`, sehingga tidak kembali ke modal legacy. Jarak header bulan ke tabel diberi 14px agar subtotal tidak menempel ke header kolom.

- Komisi sekarang mengikuti pola Batch/Tagihan: summary cards, search dan Filter reusable, filter tanggal di dalam dropdown, grouping per bulan, dan modal tambah/edit memakai `LapakFormDialog` charcoal. Alur CRUD dan validasi tidak berubah.
- Verifikasi: lint, 141 tes, dan build Webpack lulus. Langkah berikut: cek visual Komisi dengan data terisi di browser.

### Review Buku Tagihan

- Tambah/Edit Transaksi Tagihan memakai `LapakFormDialog`, diekstrak dari dialog Batch dan dipakai kembali di kedua fitur. Native select **Jenis** sekarang memakai wrapper/icon dan tinggi 40px yang sama dengan field input lain, termasuk Safari. Preview desktop sintetis memverifikasi tampilan charcoal, tambah baris, batal, dan nilai awal edit. Lint, 141 tes, dan build Webpack lulus; simpan tidak dijalankan pada fixture read-only.

- Hover baris Tagihan tidak lagi memakai aturan tabel terang lama. Batch dan Tagihan berbagi `LapakFilterPopover`; tanggal, jenis, dan urutan Tagihan masuk ke satu dropdown nonmodal. Browser desktop dengan transaksi sintetis mengonfirmasi semua sel saat hover tetap charcoal, panel Riwayat gelap, filter Debit dan urutan bisa diterapkan, dan Reset memulihkan kedua baris.

- Header kartu pelanggan dan panel Riwayat memakai permukaan charcoal yang sama dengan Lapak. Border saat kartu terbuka ikut palet gelap. Perubahan dibatasi ke mode layar; layout, alur, dan versi cetak tetap.
- Lint, 141 tes, dan `git diff --check` lulus. Langkah berikut: cek warna header dan Riwayat pada Buku Tagihan dengan data terisi di browser.

### Koreksi header tabel dan navigasi Batch

- Warna header dibatasi pada `thead`; sel identitas Batch tetap `th scope="row"` tetapi mengikuti latar baris, termasuk saat hover/fokus. Create, Detail, dan kondisi Batch tidak ditemukan memakai `BatchBackButton` yang sama.
- Lint, 141 tes, dan `git diff --check` lulus. Langkah berikut: cek ulang perbedaan warna di browser dengan daftar Batch terisi.

### Tabel bersama Batch dan Buku Tagihan

- Keduanya memakai `LapakDataTable` dan `LapakTableToolbar`: latar header kontras, jarak sel desktop sama, pencarian kiri, serta aksi dan filter kanan. Batch tetap punya kolom tanggal, kelompok bulan, ringkasan sesuai filter, dan klik pada sel mana pun untuk membuka detail (aksi hapus tetap terpisah).
- Ubah nama/tanggal melalui dialog dari detail; overlay Batch berbagi token charcoal shell. Preview desktop sintetis memverifikasi klik sel tanggal, pembukaan dialog edit, popup filter, dan toolbar Tagihan. Fixture Tagihan kosong; tabel berisi data tetap dicakup tes render. Langkah berikut: review dengan data terisi dan layar kecil.

### Review Batch Lapak

- Daftar Batch memakai satu tabel dengan kelompok bulan, kolom tanggal dan toolbar pencarian. Filter nonmodal di samping pencarian mencakup tanggal, hasil profit dan urutan per bulan. Detail memakai aksi kembali ringkas dan dialog transaksi baru tanpa mengganti perhitungan atau penyimpanan.
- File: `BatchListPage.tsx`, `WorkspacePage.tsx`, `lapak.css`, dan `tests/business-integrity.test.ts`. Browser desktop data sintetis: filter Impas, buka detail, buka/batal dua form, dan kembali ke daftar. Lint dan 140 tes lulus. Langkah berikut: review Batch dengan data pengguna dan layar kecil.

### Penyelarasan penuh halaman Lapak

- Dashboard tetap, termasuk empat pilihan periodenya. Batch, Tagihan, Komisi, Pengadaan, Pengeluaran, dan Dana Plastik memakai kanvas, header konten, tile, tabel, dan form gelap dari arah desain Dashboard. Resto dan chrome tidak ikut berubah.
- Halaman daftar memulai tanpa batas tanggal dan menampilkan kelompok bulan terbaru dulu. Filter tanggal awal–akhir bisa diterapkan atau dihapus tanpa mengganti kelompok bulan. Tagihan membagi transaksi pelanggan per bulan tanpa mereset restan sepanjang riwayat.
- File utama: `lapak.css`, `LapakDateFilter.tsx`, `WorkspacePage.tsx`, `TagihanWorkspace.tsx`, `DashboardShell.tsx`, dan `tests/business-integrity.test.ts`.
- Verifikasi: lint dan 140 tes lulus; build Webpack lulus. Preview desktop dengan data sintetis memeriksa kanvas keenam layar dan penerapan/reset filter Batch. Turbopack tetap terhalang socket lokal. Berikutnya: review mobile dan cetak dengan data terisi.

### Penyempurnaan enam halaman kerja Lapak

- Setelah komposisi dashboard disetujui, hanya kontrol periodenya diganti menjadi empat pilihan langsung di kanan, dengan tanggal acuan hari berjalan. Batch, Tagihan, Komisi, Pengadaan, Pengeluaran, dan Dana Plastik memakai masthead gelap, aksi utama terpisah dari filter, serta toolbar daftar dan pengelompokan transaksi yang lebih jelas. Dialog tanggal tetap tersedia pada halaman kerja. Shell, Resto, route, rumus, dan alur transaksi tidak diubah.
- File: `LapakDashboard.tsx`, `WorkspacePage.tsx`, `TagihanWorkspace.tsx`, `lapak.css`, dan `tests/business-integrity.test.ts`.
- Verifikasi: 139 tes lulus dan lint bersih. Build Webpack berhasil; build Turbopack masih terhalang socket internal. Semua enam rute dibuka di preview desktop read-only dengan akun kosong sintetis, dan pilihan Mingguan dicek pada Dashboard. Berikutnya: review visual dengan data terisi dan pada perangkat sempit.

### Redesign Lapak setelah review shell

- Arah baru: pertahankan sidebar dan header yang sudah disukai. Rombak isi Dashboard Lapak menjadi bento (KPI, grafik profit aktual tujuh hari, pengadaan, peringkat batch, rincian harian dan batch). Halaman kerja Lapak tetap terang dengan lapisan visual terpadu. Resto dan migrasi route tidak ikut diubah.
- Kontrol periode berulang diganti satu tombol di area aksi. Dialog tetap menyediakan Harian/Mingguan/Bulanan/Semua, pemilihan tanggal/bulan, periode sebelumnya/berikutnya, dan Hari ini. Batch detail tidak mendapat filter baru. Lookup, CRUD, print, ekspor, dan formula tetap memakai alur yang ada.
- File utama: `LapakDashboard.tsx`, `LapakPeriodControl.tsx`, `lapak.css`, `LegacyDashboardPage.tsx`, `WorkspacePage.tsx` dan `TagihanWorkspace.tsx`. Shell hanya menandai panel aktif untuk palet Lapak; header dan sidebar tidak berubah.
- Verifikasi: 138 tes dan lint lulus; build Webpack lulus kompilasi dan TypeScript. Build Turbopack terkendala socket internal. Preview desktop 1280 × 720 memakai data kosong sintetis dan Tailwind yang dikompilasi terpisah: Dashboard dan Buku Tagihan tampil, kontrol periode menggeser tanggal, navigasi bekerja, dan form Tambah Transaksi terbuka serta dapat dibatalkan tanpa menyimpan.
- Langkah berikut: review dengan data terisi dan viewport mobile, termasuk Batch, Pengadaan, Dana Plastik, laporan dan print, sebelum lanjut ke Resto.

### Handoff review 2026-11-27

- Koreksi komposisi setelah review: hapus lapisan override bento lama. Sidebar, header, dan panel konten sekarang merupakan permukaan terpisah; header dan konten berjarak 8 px sejak awal. Search di kiri, transaksi dan avatar di kanan. File: `app/globals.css`, shell/dashboard navigation, dan grid statistik Lapak.
- QA visual revisi ini tertahan di layar loading pada preview lokal. Hasil build/test sebelumnya di bawah bukan verifikasi visual revisi ini. Langkah berikut: buka kedua dashboard pada sesi yang berfungsi, lalu cek posisi awal/akhir scroll serta viewport mobile.


- Refinement visual Tahap 1 selesai pada shell dan dua layar home dashboard tanpa mengubah kontrak route, state, atau domain. Shell kini memakai komposisi bento dengan padding luar desktop, sidebar sebagai panel terpisah, dan panel konten utama dengan radius yang konsisten. Surface shell kemudian diselaraskan ke referensi Equa: sidebar/header/content memakai keluarga charcoal yang sama, outer frame hitam pekat, kartu lebih gelap, gap dipadatkan, dan area kanan mengisi tinggi panel tanpa efek floating berlebihan.
- File disentuh: `src/presentation/dashboard/shell/DashboardShell.tsx`, `src/presentation/dashboard/shell/DashboardNavigation.tsx`, dan `app/globals.css`.
- Keputusan desain: shell memakai kanvas gelap netral, sidebar dan utility bar terpisah, pemilih Lapak/Resto tetap berada di atas menu workspace, item aktif memakai lavender, dan dashboard memakai kartu gelap dengan radius lebih kecil serta angka tabular.
- Verifikasi: `npm test` 138/138 lulus, `npm run lint` bersih, dan `npm run build` lulus pada 27 November 2026.
- Langkah berikutnya: review visual di browser pada 360, 768, 1.024, dan 1.440 px; setelah disetujui lanjutkan pemisahan route eksplisit Tahap 2.

- **Checkpoint Dana Plastik:** commit `ba890ab` menyimpan fitur di domain, use case, repository, navigasi, UI, dan tes. Fitur ini bagian dari baseline yang perlu dibawa ke rute/fitur baru. Beberapa file referensi masih bersifat lokal.
- **Perubahan:** `app/dashboard/layout.tsx` memasang `AuthGate`, satu provider bisnis per akun, dan shell persisten. `DashboardNavigation.tsx` memasang pemilih Lapak/Resto di sidebar dan `Sheet` mobile. `DashboardShell.tsx` menyimpan akun, aksi cepat, dan pencarian di bar atas. `LapakDashboard.tsx` dan `RestoReports.tsx` menjadi halaman awal masing-masing dengan palet gelap. `workspace-routing.ts` mengarahkan URL dashboard gabungan lama ke Lapak; catch-all tetap menjadi adaptor dan menjaga halaman lama Aktivitas/Laporan.
- **Temuan routing dan draft:** pada Next.js terpasang, parameter ID optional catch-all masih membawa encoding URL. Adaptor mendekode ID sekali sebelum membentuk lokasi dan redirect, dengan tes regresi untuk slash dan persen. Router juga bisa mempertahankan DOM halaman lama dalam keadaan tersembunyi; guard memeriksa editor yang masih terlihat, dan adaptor mereset editor lama ketika halaman dikunjungi kembali. URL tidak dikenal menampilkan layar 404 dengan `noindex`; respons streaming Next.js dapat tetap berstatus HTTP 200.
- **Verifikasi revisi (Chrome, build produksi, API simulasi):** Dashboard Lapak dan Resto diperiksa pada **360, 768, 1.024, dan 1.440 px** tanpa gulir horizontal halaman. Lulus: perpindahan workspace dengan satu kali muat data, `Esc` dan pemulihan fokus drawer, rail ringkas, pencarian dan akun, aksi cepat Invoice, pembatalan dan penerimaan guard draft, Dana Plastik, serta redirect `/`, `/dashboard`, dan `/dashboard/overview`. Tangkapan tersedia untuk kedua dashboard pada keempat lebar serta Lapak dengan akun kosong.
- **Verifikasi sebelum revisi visual:** skip link, ketiga aksi cepat, buat Batch → Komisi, login, pergantian akun, sesi habis, retry, reload Invoice dengan draft, back/forward, alias ID terenkode, dan mode cetak turut diperiksa pada shell Tahap 1. Tes otomatis mencakup PDF dan isi invoice publik.
- **Batas verifikasi:** pengujian browser memakai data sintetis dan respons API simulasi. Login ke database live, penerbitan tautan invoice publik secara end-to-end, dan cetak fisik belum dijalankan.
- **Langkah berikut:** review desain Dashboard Lapak dan Resto. Mulai Tahap 2 dan pindahkan rute kanonis ke file eksplisit setelah persetujuan lanjutan.

### Audit konsistensi light/dark seluruh dashboard — 2026-11-29

- Implementasi sweep theme menemukan penyebab utama campuran warna: `.dashboard-workspace-canvas` memaksa token dan background light pada halaman operasional walau shell dark; Resto memaksa `color-scheme: dark` di halaman/hover tabel; beberapa portal memakai fallback navy, dan hover kontrol Lapak memakai warna gelap tetap.
- Kanvas operasional kini mewarisi token theme shell. `.dashboard-night` menjadi sumber warna charcoal tunggal untuk shell dan portal; native controls di Dashboard Resto mewarisi `color-scheme` theme. Filter tanggal Lapak dan drawer mobile mendapat konteks portal yang sama. Hover tabel/editor, tombol period, dan kontrol aksi memakai token permukaan, bukan warna tetap yang berlawanan dengan mode.
- Pemilih Lapak/Resto sekarang memiliki permukaan aktif yang jelas (charcoal + teks terang di dark, putih + teks gelap di light), border, indikator lavender, dan state aksesibel. Menu workspace pada halaman detail tetap diberi `aria-current` pada halaman induknya. Tab Resto dan theme switch juga lebih konsisten.
- File: `app/globals.css`, `src/presentation/dashboard/lapak.css`, `src/presentation/dashboard/resto.css`, `src/presentation/dashboard/LapakDateFilter.tsx`, `src/presentation/dashboard/shell/DashboardNavigation.tsx`, dan `DashboardShell.tsx`. Tidak ada perubahan pada route, data, perhitungan, atau alur CRUD.
- Verifikasi otomatis: `npm run lint`, `npx tsc --noEmit`, `npm test` (**143/143**), `npm run build -- --webpack`, dan `git diff --check` lulus. Endpoint sesi preview lokal menyatakan `authenticated: false`; tidak dilakukan login, sehingga screenshot visual pascaperubahan untuk semua route dan state masih perlu review pada sesi masuk.
- Langkah berikut: review UI terautentikasi pada light/dark untuk Dashboard Lapak/Resto, Batch detail, Invoice editor, tabel Resto, portal filter/modal, serta drawer mobile; cek terutama hover, fokus keyboard, dan selector workspace di viewport 360–1.440 px.

### Koreksi tema pada editor Invoice baru — 2026-11-29

- Pemeriksaan source pada alur **Invoice baru** menemukan beberapa selector legacy yang masih mengunci putih/cream: input Qty/HPP/Harga di tabel item, input biaya internal, area diskon, footer aksi, dan highlight HPP. Karena itu, halaman tampak putih meskipun panel luarnya sudah charcoal.
- Editor sekarang memakai token permukaan Resto untuk input, kartu baris mobile, area diskon, empty state, footer, dan badge. Highlight HPP tetap amber sebagai makna data tetapi memakai permukaan gelap di dark mode dan pastel terang di light mode. Pesan validasi juga memakai token status sesuai tema. CRUD dan perhitungan invoice tidak berubah.
- File: `src/presentation/dashboard/resto.css` dan token light mode di `app/globals.css`.
- Verifikasi: lint, typecheck, 143 tes, build Webpack, dan `git diff --check` lulus. Browser route `/dashboard/resto/invoice` menampilkan login karena sesi lokal `authenticated: false`; tidak dilakukan login atau klaim QA visual setelah patch.
- Langkah berikut: cek ulang editor Invoice baru dengan sesi masuk, baik dark maupun light, terutama tabel produk, biaya internal, highlight HPP, diskon, dan footer Simpan/Batal.

### Sweep kedua form Invoice setelah feedback — 2026-11-29

- Sweep lanjutan menemukan celah yang sebelumnya terlewat di bagian dalam editor: input Combobox pilih produk masih memiliki selector putih global; ringkasan internal memakai `.side-card` putih dan kartu laba hijau pastel; track laba juga terang. Inilah sebabnya invoice baru masih tampak bercampur setelah patch awal.
- Tambahkan aturan spesifik dengan specificity di atas legacy untuk Combobox produk, semua input item/biaya, `.side-card` Subtotal Produk/Pendapatan, kartu laba dan progress track, margin, HPP, diskon, empty state, serta tombol footer. Token success/amber sekarang ikut berubah sesuai dark/light; tanda `—` tetap dipakai hanya untuk nilai kalkulasi yang belum tersedia.
- File: `src/presentation/dashboard/resto.css` dan token tema di `app/globals.css`. Alur simpan, hitung invoice, stok, dan data tidak berubah.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (**143/143**), `npm run build -- --webpack`, dan `git diff --check` lulus. Preview `/dashboard/resto/invoice` kembali tertahan di login (`authenticated: false`), jadi QA visual terhadap nilai/ringkasan dengan sesi terisi tetap belum terkonfirmasi.
- Langkah berikut: setelah sesi login tersedia, cek langsung Invoice baru dalam dark dan light, khususnya Combobox pilih produk dan kartu Subtotal Produk/Pendapatan.

### Lebar field Channel dan Restoran pada Invoice — 2026-11-29

- Field `Channel penjualan` dan `Restoran` sebelumnya berada di kolom setengah lebar pada grid invoice yang sama dengan field pendek; pilihan restoran jadi terasa terjepit. Keduanya sekarang mengambil satu baris penuh, sementara nama pelanggan/tanggal tetap memakai grid dua kolom. Semua kontrol Invoice memakai tinggi minimum 44px, lebar penuh parent, dan `min-width: 0` agar tidak menyusut atau overflow.
- Perubahan dilakukan lewat prop `fullWidth` pada Field lokal yang sama, jadi berlaku di create/edit tanpa menggandakan markup. Tes render memastikan tepat dua field lebar penuh.
- File: `src/presentation/dashboard/InvoiceWorkspace.tsx`, `src/presentation/dashboard/resto.css`, dan `tests/invoice-workflow.test.ts`.
- Verifikasi: lint, typecheck, 143 tes, build Webpack, dan `git diff --check` lulus. Preview tetap belum terautentikasi, sehingga ukuran akhir belum bisa saya konfirmasi dari screenshot.

### Aksen biru dan sidebar minimalis — 2026-11-29

- Seluruh aksen lavender/ungu pada tema dark dan light diganti ke palet biru bertoken, termasuk aksi utama, indikator fokus, grafik, kartu sorotan Lapak/Resto, kontrol tema, filter, dan state terpilih. Warna status hijau/amber/merah tidak diubah.
- Sidebar tidak lagi menampilkan garis vertikal di sisi item aktif atau outline pinggir pada pemilih workspace. Halaman/menu aktif tetap dibedakan lewat permukaan netral dan bobot teks.
- File: `app/globals.css`, `src/presentation/dashboard/lapak.css`, `src/presentation/dashboard/resto.css`, `src/presentation/dashboard/shell/DashboardNavigation.tsx`, dan dokumen plan ini. Tidak ada perubahan pada route, data, atau alur bisnis.
- Verifikasi: lint, `npx tsc --noEmit`, 143 tes, build Webpack, pemindaian warna ungu, dan `git diff --check` lulus. Review visual browser terautentikasi belum dilakukan.
- Langkah berikut: review light/dark pada sidebar dan dashboard Lapak/Resto dengan sesi pengguna aktif; cek hover serta fokus keyboard.

### Pendalaman aksen biru tua — 2026-11-29

- Aksen biru terang pada tombol dan grafik diperdalam menjadi navy/dark blue (`#1f4f8f` pada dark, `#1d4f91` pada light) dengan teks putih pada aksi utama. Surface biru muda hanya dipakai sebagai latar lembut di light mode agar hierarki tetap terbaca.
- File utama: `app/globals.css` dan `src/presentation/dashboard/resto.css`; fungsi dan state sidebar tetap sama.

### Persistensi sidebar dan audit log Lapak — 2026-11-29

- State sidebar compact sekarang hidup di shell persisten dan tidak lagi di-reset ketika berpindah antara Lapak, Resto, atau halaman lain. Klik workspace baru mempertahankan rail yang sudah dipadatkan.
- Halaman Pengaturan umum tetap menampilkan menu workspace terakhir yang dipakai, sehingga menu Lapak/Resto tidak hilang saat route `/dashboard/pengaturan` aktif. Pemilih workspace tetap tersedia dan Pengaturan tetap menjadi menu umum di bawah.
- Audit log Settings sekarang menerima seluruh mutasi Lapak yang sebelumnya belum dicatat: Batch, Komisi, Pengadaan, pembayaran Pengadaan, Pengeluaran Lapak, Dana Plastik, dan Buku Tagihan. Label aktivitas ditampilkan dalam Bahasa Indonesia.
- File: `src/presentation/dashboard/shell/DashboardShell.tsx`, `src/presentation/dashboard/shell/DashboardNavigation.tsx`, `src/application/use-cases/business-commands.ts`, `src/domain/settings.ts`, `src/presentation/dashboard/RestoSettings.tsx`, `tests/internal-costs-settings.test.ts`, dan dokumen plan ini.
- Verifikasi: lint, `npx tsc --noEmit`, 143 tes, build Webpack, dan `git diff --check` lulus. Review visual browser terautentikasi belum dilakukan.

### Produksi / konversi stok dan HPP — 2026-11-29

- Halaman **Stok & produk** sekarang memiliki aksi **Produksi / konversi**. Proses dapat mengurangi bahan mentah, menambah produk output yang sudah ada atau membuat produk output baru, dan menghitung HPP output dari HPP bahan + biaya proses.
- Biaya proses mendukung beberapa baris bebas, termasuk thinwall, sehingga biaya kemasan masuk ke HPP produk olahan dan tidak tercatat sebagai biaya invoice ganda. Yield, total biaya, HPP output, bahan, output, catatan, dan tanggal disimpan sebagai riwayat produksi.
- Produk output memakai moving average saat sudah memiliki stok. Mutasi stok baru `PRODUCTION_CONSUME` dan `PRODUCTION_OUTPUT` muncul di tab Mutasi Stok; tab Produksi menampilkan riwayat proses. Resep opsional dapat disimpan dari modal dan dipilih kembali untuk proses berikutnya.
- File: `src/domain/business-state.ts`, `src/domain/inventory.ts`, `src/application/use-cases/business-commands.ts`, `src/infrastructure/repositories/local-business-store.ts`, `src/presentation/dashboard/RestoPages.tsx`, `src/presentation/dashboard/resto-dialogs.tsx`, `src/presentation/dashboard/resto.css`, dan tes inventory.
- Verifikasi: lint, typecheck, **146 tes**, build Webpack, dan `git diff --check` lulus. QA visual browser terautentikasi belum dilakukan.

### Dashboard overview monokrom dan grafik batang — 2026-11-30

- Arah visual terbaru dari review: aksen biru pada Dashboard Lapak/Resto diganti menjadi hitam/monokrom. Status bermakna (hijau, amber, merah) tetap dipertahankan; tombol utama, periode aktif, indikator dan chart memakai token monokrom agar tidak ada aksen biru yang mengganggu.
- Tren keuangan Lapak diubah dari batang vertikal yang bergantung pada hover menjadi daftar batang horizontal. Setiap tanggal menampilkan batang, nilai profit di sampingnya, dan tooltip detail pendapatan/biaya/profit tetap tersedia untuk hover/fokus keyboard.
- Dashboard Resto diselaraskan ulang dengan komposisi overview Lapak: empat KPI seragam (Order, Pendapatan, Laba bersih, Piutang), header dengan periode Harian/Mingguan/Bulanan/Semua, dua grafik batang horizontal Pendapatan dan Profit, panel ringkasan keuangan/persediaan, serta aktivitas operasional.
- Data, rumus, route, navigasi, CTA, dan flow bisnis tidak diubah. Halaman Laporan Resto tetap mempertahankan grafik khususnya; perubahan bentuk grafik hanya untuk dashboard home.
- File utama: `app/globals.css`, `src/presentation/dashboard/lapak.css`, `src/presentation/dashboard/resto.css`, `src/presentation/dashboard/LapakDashboard.tsx`, `src/presentation/dashboard/RestoReports.tsx`, `tests/business-integrity.test.ts`, dan `tests/resto-reports.test.ts`.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (**147/147**), `npm run build -- --webpack`, dan `git diff --check` lulus. QA visual akun terautentikasi tetap belum dilakukan karena preview lokal tidak menyediakan sesi login.
- Langkah berikutnya: review visual kedua dashboard pada sesi masuk di 1.440 px dan mobile, terutama kontras tombol hitam di dark/light mode, panjang label nominal, serta tinggi daftar batang saat periode memiliki banyak tanggal.

### Penyamaan kanvas dashboard pada light mode — 2026-11-30

- Background sidebar, utility bar, dan area kanan dashboard pada light mode kini memakai `--dashboard-surface: #F7F7F7`, mengikuti referensi visual. `--dashboard-canvas` tetap putih untuk frame luar dan state aktif navigasi.
- Card overview, KPI, chart, dan tabel light mode kembali memakai permukaan putih (`--card`/`--tile`), dengan `--dashboard-muted` untuk inner surface, header tabel, input, dan area raised agar hierarchy tetap terbaca.
- Workspace switcher Lapak/Resto pada light mode tetap memakai container putih; hanya link aktif yang memakai `#F7F7F7` dengan padding internal seperti state aktif dark mode.
- Toolbar filter pada Komisi, Pengadaan, Pengeluaran, dan Dana Plastik diberi card putih sendiri agar tombol filter dan ringkasan daftar konsisten dengan halaman Lapak lain.
- File: `app/globals.css` dan `src/presentation/dashboard/shell/DashboardNavigation.tsx`. Tidak ada perubahan pada dark mode, route, data, atau alur bisnis.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (**147/147**), dan `git diff --check` lulus.

### Redesign minimal Dashboard Lapak — 2026-11-30

- Dashboard Lapak lama diganti dengan overview minimalis yang berorientasi keputusan: empat KPI ringkas, kartu profit tujuh hari, aktivitas terbaru, batch yang perlu diperhatikan, dan total harian.
- Komposisi lama yang terlalu banyak section dan pengulangan dihapus dari layar Dashboard Lapak. Data, perhitungan periode, navigasi detail Batch, CTA Buat batch, dan link Pengadaan tetap memakai kontrak yang sama.
- Empty state tetap informatif untuk akun baru, sementara setiap baris profit/aktivitas/batch tetap bisa diakses lewat keyboard dan memiliki fokus yang terlihat.
- File: `src/presentation/dashboard/LapakDashboard.tsx`, `src/presentation/dashboard/lapak.css`, dan `tests/business-integrity.test.ts`.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (**147/147**), build Webpack, dan `git diff --check` lulus.

### Refinement grafik profit Dashboard Lapak — 2026-11-30

- Grafik Profit kotor direvisi setelah review visual: bar horizontal yang tampak seperti daftar tabel diganti menjadi chart kolom tujuh hari dengan baseline, grid halus, label nominal di atas, dan tanggal di bawah.
- Batang positif memakai aksen utama, batang negatif memakai warna status merah, tooltip dan fokus keyboard tetap dipertahankan.
- File: `src/presentation/dashboard/LapakDashboard.tsx` dan `src/presentation/dashboard/lapak.css`.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (**147/147**) lulus.

### Redesign minimal Dashboard Resto — 2026-11-30

- Dashboard Resto lama diganti dengan komposisi minimal yang mengikuti pola Lapak: header dan periode, empat KPI, chart penjualan harian, ringkasan laba, chart profit harian, persediaan, lalu operasi yang perlu ditindaklanjuti.
- Revenue tile, profit insight, dan grid operasi lama tidak lagi menjadi struktur utama dashboard. Data invoice, piutang, stok, biaya operasional, laporan, CTA invoice, dan navigasi detail tetap dipertahankan.
- Chart Dashboard Resto memakai primitive khusus dengan kolom harian dan tidak memakai selector bar legacy agar tinggi/warna chart konsisten.
- File: `src/presentation/dashboard/RestoReports.tsx`, `src/presentation/dashboard/resto.css`, dan `tests/resto-reports.test.ts`.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (**147/147**), build Webpack, dan `git diff --check` lulus.

### Penyelarasan penuh halaman kerja Resto — 2026-11-30

- Halaman Stok, Invoice, Pembayaran, Utang, Pengeluaran, Restoran, Supplier, dan Laporan sekarang memakai satu bahasa visual Resto: card surface konsisten, toolbar terintegrasi, select/dropdown tidak lagi memakai pill berlebihan, tombol export/action mengikuti hierarchy card, dan tabel memiliki header/row spacing yang sama.
- Combobox produk, input invoice, tab aktif, menu action, pager, dan state hover/focus diselaraskan ke token surface Resto tanpa mengubah flow bisnis atau validasi.
- File utama: `src/presentation/dashboard/resto.css`, plus komponen halaman yang sudah memakai primitive bersama di `resto-ui.tsx`.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (**147/147**), build Webpack, dan `git diff --check` lulus.

### Koreksi audit pendapatan Lapak dan Buku Tagihan — 2026-11-30

- Audit menemukan bahwa KREDIT Buku Tagihan sebelumnya ikut dijumlahkan sebagai pendapatan Lapak pada KPI dan total harian. Ini tidak sesuai makna bisnis: KREDIT adalah piutang/tagihan pelanggan, sedangkan DEBIT adalah pembayaran yang masuk ke kas.
- Definisi baru Dashboard Lapak: **Pendapatan Komisi** hanya berasal dari Komisi; **Profit kotor** = Komisi − Pengeluaran Lapak; transaksi Buku Tagihan tidak ikut revenue, profit, batch ranking, atau total harian.
- Buku Tagihan sekarang menjadi KPI terpisah dengan **saldo piutang seluruh periode** (`total KREDIT − total DEBIT`) dan tombol **Buka Buku Tagihan**. Debit tetap dihitung sebagai kas masuk pada Overview, bukan pendapatan/profit.
- Copy dashboard dan regresi test diperbarui supaya memakai istilah Komisi, bukan Pendapatan, ketika merujuk pada metrik Lapak. Grid KPI diberi override khusus Dashboard Lapak agar lima card tersusun seimbang dan tidak meninggalkan satu card sendirian di baris kedua.
- File utama: `src/domain/lapak-dashboard.ts`, `src/domain/overview.ts`, `src/presentation/dashboard/LapakDashboard.tsx`, `src/presentation/dashboard/BatchListPage.tsx`, `src/presentation/dashboard/WorkspacePage.tsx`, `src/presentation/dashboard/lapak.css`, `tests/business-integrity.test.ts`, dan `tests/overview.test.ts`.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (**148/148**), `npm run build -- --webpack`, dan `git diff --check` lulus.
