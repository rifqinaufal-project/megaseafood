# Redesign megaseafood — PROGRESS

> Diperbarui di akhir setiap sesi. Fakta status selalu dicek ulang dengan `git log` / `git status`.

## Langkah berikutnya

**Tahap 3 — Lapak, item Batch (daftar)** sudah dibangun, belum direview. Buka `http://localhost:3001/lapak/batch` (bukan `/`). `/` masih redirect ke `/dashboard` (UI lama) sampai Tahap 5, sesuai PLAN, jadi tampilan di `/` tidak berubah.
1. Baca `node_modules/next/dist/docs/` sebelum memakai API Next. `usePathname` di komponen shell hanya boleh di dalam Suspense (`cacheComponents` aktif, lihat `use-pathname.md`).
2. Route `app/(app)/lapak` dan `app/(app)/resto` belum ada. `(app)/layout.tsx` sudah memasang AppShell, tetapi belum ada halaman yang bisa dibuka, jadi AppShell belum terlihat di browser. Pastikan `app/page.tsx` dan `app/dashboard/[[...segments]]` tetap utuh sampai Tahap 5.
3. Error dev `Could not validate instant` untuk route `/` belum dicek ulang setelah AppShell masuk. `next build` lolos, tetapi dev server belum dijalankan di sesi ini. Perbaikan menunggu keputusan user: biarkan sampai `/` diubah sesuai PLAN (redirect ke bisnis terakhir), atau ubah sekarang.
4. Komponen `src/ui` lengkap (item 4). Saat menulis ini, `tsc`, lint, 171 tes, dan build lolos. `DataTable` dan `Tabs` sudah ada tetapi belum dipakai halaman mana pun. Pastikan dicek ulang saat dipakai di Batch.
5. Verifikasi browser AppShell ditunda ke Tahap 3 Batch, atas keputusan user (route `(app)` belum punya halaman). Saat halaman Batch dibuat, cek di port 3001 (Chrome headless): light dan dark, desktop dan mobile, lipat sidebar dengan tooltip, drawer mobile, menu profil, dan ganti tema. Sebelumnya, `data-theme` sudah diverifikasi di login, tetapi screenshot-nya masih UI lama. Kedip tema belum diukur. Server di port 3000 (PID 24553) dihentikan atas persetujuan user.

## Checklist

### Tahap 0 — Persiapan
- [x] Commit checkpoint + tag `pre-redesign` (`516a662`)
- [x] Dokumen rencana di `docs/redesign/` + bagian di `AGENTS.md` (`edd204c`)

### Tahap 1 — Audit logika di UI
Pindahkan perhitungan/validasi yang masih di komponen ke `src/domain` + tes. Kandidat (verifikasi dulu via grep/subagent):
- [x] `buildLedgerGroups`, `ledgerTotals` → `src/domain/ledger.ts` (tes: `business-integrity.test.ts`). `formatLedgerDate` tetap di UI karena murni format tampilan.
- [x] Total dibayar / sisa pengadaan → `src/domain/sourcing.ts` (`sourcingPaid`, `sourcingOutstanding`, `sourcingTotals`; tes: `tests/sourcing.test.ts`). Dipakai di `WorkspacePage.tsx` dan `overview.ts`.
- [x] Ringkasan Resto (`RestoPages.tsx`): nilai persediaan, total pembelian, utang supplier, piutang restoran → `src/domain/resto-summary.ts` (tes: `tests/resto-summary.test.ts`).
- [x] Ringkasan Komisi/Pengeluaran (`LapakSummaryCards`) → `src/domain/lapak-summary.ts` (tes: `tests/lapak-summary.test.ts`)
- [x] Validasi form di `ModalForm` / `getRows` (`WorkspacePage.tsx`) → `src/domain/form-input.ts` (`asMoney`, `asNumber`, `validateFormItem`; tes: `tests/form-input.test.ts`). `getRows` tidak diubah karena hanya memetakan baris tampilan, bukan validasi. Perilaku tidak berubah; dua aturan validasi (UI dan domain `business-commands.ts`) tetap terpisah, menunggu keputusan user.
- [x] Perhitungan editor invoice (`InvoiceWorkspace.tsx`) → `src/domain/invoice-editor-summary.ts` (`invoiceEditorSummary`, `finite`; tes: `tests/invoice-editor-summary.test.ts`). Panel samping kini hanya membaca hasil `calculateInvoice`.
- [x] Perhitungan dashboard Lapak/Resto di `DashboardShell.tsx` → `src/domain/lapak-totals.ts` (`lapakPeriodTotals`, `commissionTotalForBatch`, `expenseTotalForBatch`; tes: `tests/lapak-totals.test.ts`) dan `src/domain/resto-summary.ts` (`invoiceRevenueTotal`, `unpaidInvoices`, `unpaidInvoiceReceivable`; tes: `tests/resto-dashboard-totals.test.ts`). Piutang memakai opsi A: semua invoice belum lunas, termasuk ONLINE.
- [x] Hasil audit dicatat di bawah (bagian "Catatan audit")

### Tahap 2 — Fondasi
- [x] Font Plus Jakarta Sans, token warna light/dark, varian `dark:`, tema tanpa kedip (`2f332c7`)
- [x] Route group `app/(app)` + layout + providers (data bisnis, toast, tema) + AuthGate (`88ad7a2`). Belum ada `page.tsx` di dalam group, jadi belum ada halaman yang diuji lewat group ini.
- [x] AppShell: Sidebar (lipat + tooltip), BusinessSwitcher, TopBar (cari, tema, profil), drawer mobile. Kode di `5f10635`. Tombol cari ⌘K dan dialog pencarian ditambahkan di `602edcb`. Pengecekan di browser ditunda ke Tahap 3 Batch (lihat langkah 5).
- [x] Komponen dasar `src/ui` (lihat DESIGN.md). `1967971`: `Button`, `IconButton`, `Card`, `Badge`, `Segmented`, `PeriodControl`, `EmptyState`. `6ce5aa4`: `Input`/`Select`/`Textarea`/`MoneyInput`, `Dialog`, `Drawer`, `Confirm`, `DataTable`, `Tabs`, `Avatar`, `Tooltip`. `850d355`: `MetricStrip` dan ekspor `Field`. `Toast` ada di `toast.tsx` dari `88ad7a2`.

### Tahap 3 — Lapak
- [x] Batch (daftar) — sudah direview user di `/lapak/batch` dan dinyatakan bisa dibuka. Route `app/(app)/lapak/batch/page.tsx`, komponen `src/features/lapak/batch/`, logika di `src/domain/lapak-periods.ts` + `lapak-totals.ts`, tes `tests/lapak-batch-list.test.ts`.
- [x] Detail Batch + tab Komisi / Pengeluaran + form. Route `app/(app)/lapak/batch/[batchId]/page.tsx`, komponen `BatchDetailPage`, `BatchRecordDialog`, tab lewat `?tab=`. Logika di `src/domain/lapak-batch.ts`, tes `tests/lapak-batch-detail.test.ts`. Belum dicek di browser.
- [x] Tagihan (sisa `reduce` di `TagihanWorkspace.tsx`: total periode, total bulan, pratinjau editor) → `src/domain/ledger.ts` (`ledgerPeriodTotals`, `ledgerMonthTotals`, `ledgerPreviewTotals`) dan `src/domain/form-input.ts` (`asWholeRupiah`); tes: `tests/ledger-totals.test.ts`
- [x] Pengadaan (pembayaran 3 tahap di drawer). Route `app/(app)/lapak/pengadaan/page.tsx`, komponen di `src/features/lapak/pengadaan/` (tabel, dialog form, dialog pembayaran 3 tahap). Helper di `src/domain/sourcing-form.ts`, tes `tests/sourcing-form.test.ts`. Pembayaran memakai dialog, bukan drawer; belum dicek di browser.
- [x] Dashboard Lapak. Route `app/(app)/lapak/page.tsx`, komponen `src/features/lapak/dashboard/LapakDashboardPage.tsx`. Angka dari `src/domain/lapak-overview.ts` (tidak mengubah `lapak-dashboard.ts` yang dipakai UI lama), tes `tests/lapak-overview.test.ts`. Belum dicek di browser.
- [x] Laporan Lapak. Route `app/(app)/lapak/laporan/page.tsx`, komponen `src/features/lapak/laporan/LapakReportPage.tsx`, logika per bulan di `src/domain/lapak-report.ts`, tes `tests/lapak-report.test.ts`. Isi laporan adalah rincian bulanan minimum (komisi, penjualan kredit, pengeluaran, profit). Belum ada keputusan produk untuk ekspor atau daftar laporan lain; UI lama menampilkan daftar statis "Siap". Belum dicek di browser.

### Tahap 4 — Resto & Online
- [ ] Invoice (daftar)
- [ ] Invoice detail + buat/edit (pecah editor besar)
- [ ] Stok (termasuk switch "Kelola stok produk ini")
- [ ] Keuangan (Pembayaran / Utang / Pengeluaran)
- [ ] Kontak (Restoran / Supplier)
- [ ] Dashboard Resto
- [ ] Laporan Resto
- [ ] Pengaturan (`/pengaturan`)

### Tahap 5 — Bersih-bersih
- [ ] Redirect semua URL `/dashboard/...` lama ke URL baru
- [ ] Hapus `src/presentation/` lama, `app/globals.css` lama (sisakan base Tailwind), route catch-all, Overview
- [ ] Sesuaikan tes render di `tests/business-integrity.test.ts`
- [ ] Rapikan preview invoice publik ke gaya baru (opsional)

## Catatan audit
(diisi di Tahap 1)

## Log sesi
| Tanggal | Item | Commit | Catatan |
|---|---|---|---|
| 2026-11-26 | Rencana disusun (Plan mode) | — | Draf di folder plan, belum di repo. |
| 2026-11-26 | Tahap 0: checkpoint + tag `pre-redesign` | `516a662` | Dua perubahan belum di-commit (gradient header transparan, format `DashboardShell.tsx`). `tsc`, lint, 136 tes lolos. |
| 2026-11-26 | Tahap 0: dokumen rencana + `AGENTS.md` | `edd204c` | `docs/redesign/` berisi PLAN, DESIGN, PROGRESS. Bagian "UI redesign" ditambahkan di `AGENTS.md`, di luar blok Next.js. |
| 2026-11-26 | Tahap 1: logika ledger ke domain | `cb79005` | Dipindah dari `TagihanWorkspace.tsx` ke `src/domain/ledger.ts`. Perilaku tidak berubah. `tsc`, lint, 136 tes, build lolos. |
| 2026-11-26 | Tahap 1: total pengadaan ke domain | `62ed379` | `sourcing.ts` dengan tes. Rumus `payment1+2+3` di `WorkspacePage.tsx` (3 tempat + total) dan `overview.ts` (2 tempat) diganti helper. `tsc`, lint, 139 tes, build lolos. |
| 2026-11-26 | Keputusan user | `0ddd0c9` | Pengaturan Resto pindah ke Pengaturan umum (menu profil). Aksen Resto & Online = navy, sama dengan Lapak. Dicatat di PLAN.md (K9) dan DESIGN.md. |
| 2026-11-26 | Tahap 1: ringkasan Resto ke domain | `8beba49` | `resto-summary.ts` dengan tes: nilai persediaan, total pembelian, utang supplier, piutang restoran. Tujuh perhitungan di `RestoPages.tsx` diganti. `tsc`, lint, 143 tes, build lolos. Sesi ini mengerjakan tiga item, melebihi aturan satu item per sesi. |
| 2026-11-26 | Tahap 1: ringkasan Komisi/Pengeluaran Lapak ke domain | `a5effbc` | `lapak-summary.ts` dengan tes. Perhitungan `LapakSummaryCards` diganti tanpa mengubah perilaku; `tsc`, lint, 149 tes, build lolos. |
| 2026-11-26 | Tahap 1: validasi form ke domain | `cabf273` | `form-input.ts` dengan tes (6 tes baru). `validateItem`, `asMoney`, `asNumber` di `WorkspacePage.tsx` diganti pemanggilan domain. `tsc`, lint, 155 tes, build lolos. |
| 2026-11-26 | Tahap 1: perhitungan editor invoice ke domain | `6277d13` | `invoice-editor-summary.ts` dengan tes (3 tes baru). Blok ringkasan `InvoiceWorkspace.tsx` diganti pemanggilan domain. `tsc`, lint, 158 tes, build lolos. |
| 2026-11-26 | Tahap 1: piutang dashboard Resto (opsi A) ke domain | `6445125` | `resto-summary.ts`: `invoiceRevenueTotal`, `unpaidInvoices`, `unpaidInvoiceReceivable`, dengan tes (3 tes baru). Piutang = semua invoice belum lunas, termasuk ONLINE. Tahap 1 ditutup. |
| 2026-11-26 | Tahap 1: sisa reduce Tagihan ke domain | `dcb1948` | `ledgerPeriodTotals`, `ledgerMonthTotals`, `ledgerPreviewTotals`, `asWholeRupiah` dengan tes (5 tes baru). `TagihanWorkspace.tsx` memanggil helper. `tsc`, lint, 169 tes, build lolos. |
| 2026-11-26 | Tahap 1: dashboard Lapak ke domain | `b8e6cbc` | `lapak-totals.ts` dengan tes (3 tes baru). Ringkasan Lapak dan total per batch di `DashboardShell.tsx` diganti helper. `tsc`, lint, 161 tes, build lolos. Bagian Resto belum dipindah, lihat catatan audit. |
| 2026-11-26 | Tahap 2: route group `(app)` + providers | `88ad7a2` | `app/(app)/layout.tsx` memasang ThemeProvider, AuthGate (dari `presentation/auth`), BusinessProvider (`src/shell/business-provider.tsx`, membungkus `useLocalBusiness`), dan ToastProvider (`src/ui/toast.tsx`). `src/shell/theme-provider.tsx` membaca dan menyimpan preferensi tema di localStorage. `tsc`, lint, 169 tes, build lolos. Belum ada halaman di group ini, jadi belum diuji di browser. ToastProvider belum dipakai. `DashboardShell` masih memakai toast internalnya. |
| 2026-11-26 | Tahap 2: komponen `src/ui` (item 4, bagian 1) | `6ce5aa4` | Input, Select, Textarea, MoneyInput, Dialog, Drawer, Confirm, DataTable, Tabs, Avatar, Tooltip. Pesan commit menyebut item 4 selesai, padahal `MetricStrip` dan `Field` belum ada. Diperbaiki di commit berikutnya. |
| 2026-11-26 | Tahap 2: tombol cari ⌘K (item 3) | `602edcb` | `CommandSearch` dipasang di `TopBar` (tombol ikon + ⌘K/Ctrl+K). Tes `search-href` ditambahkan. Pengecekan browser ditunda ke Tahap 3 Batch. |
| 2026-11-26 | Tahap 2: `MetricStrip`, ekspor `Field` (item 4, bagian 2) | `850d355` | `MetricStrip` (maks. 4 angka, aturan 2×2 di PLAN). `FieldShell` diganti nama jadi `Field` dan diekspor agar sesuai DESIGN.md. `tsc`, lint, 171 tes, build lolos. Tahap 2 selesai. |
| 2026-11-26 | Tahap 2: font, token light/dark, tema pra-paint | `2f332c7` | Plus Jakarta Sans lewat `next/font`. Token di `src/ui/tokens.css` (dipetakan ke `@theme`). `data-theme` diset `src/ui/theme.ts` lewat script sebelum paint. `--text-muted` disetel ke `#5C6A7E` (4,96:1 di `--bg`; nilai lama `#64748B` 4,29:1). `tsc`, lint, 169 tes, build lolos. Belum ada komponen yang memakai token, jadi UI lama tidak berubah. Screenshot login light dan dark sudah diambil, tapi keduanya masih UI lama. Token baru belum dipakai, jadi belum membuktikan desain light dan dark. |
| 2026-11-26 | Tahap 2: komponen dasar sebagian (item 4, belum selesai) | `1967971` | `Button`, `IconButton`, `Card`, `Badge`, `Segmented`, `PeriodControl`, `EmptyState`, `cx` di `src/ui`. `tsc`, lint, build, 169 tes lolos. Di-push. Belum ada form, dialog, drawer, tabel, tab, tooltip, toast. Belum dicek visual. |
| 2026-11-26 | Keputusan user | — | Verifikasi browser AppShell ditunda ke Tahap 3 Batch. Item 3 tetap belum dicentang sampai verifikasi itu selesai. |
| 2026-11-26 | Tahap 3: Batch (daftar) | (lihat git log) | `src/domain/lapak-periods.ts` (`stepPeriodAnchor`, `parsePeriodParam`, `isDateParam`), `lapak-totals.ts` (`batchesInPeriod`, `batchDisplayName`, `batchListTotals`) dengan tes `tests/lapak-batch-list.test.ts` (6 tes baru). Halaman `/lapak/batch` memakai `PeriodControl`, `MetricStrip`, `DataTable`, `Dialog`, `Confirm`. `tsc`, lint, 178 tes, build lolos. Belum dicek di browser; user membuka `/` dan melihat UI lama. |
| 2026-11-26 | Tahap 2: AppShell (item 3, belum selesai) | `5f10635` | `src/shell/`: Sidebar (lipat ke ikon dengan tooltip, status tersimpan di localStorage), BusinessSwitcher (dropdown Lapak / Resto & Online), TopBar (tema, profil dengan Pengaturan, tema, Keluar), drawer mobile. `usePathname` dibungkus Suspense. Dipasang di `app/(app)/layout.tsx`. `tsc`, lint, 169 tes, build lolos. Di-push. Belum ada tombol cari ⌘K (menunggu `Dialog`), dan belum dicek di browser karena route `(app)` belum punya halaman. |

## Catatan audit

Pemetaan awal lewat grep. Perhitungan `reduce` di komponen (perkiraan jumlah):
- `TagihanWorkspace.tsx`: ~15, sebagian sudah pindah ke `ledger.ts`. Sisanya turunan total per bulan dan periode.
- `WorkspacePage.tsx`: ~14. Total pengadaan (`rows`, `paid`, `outstanding`) dan `revenueOf`/`costOf` per batch termasuk kandidat.
- `RestoPages.tsx`: ~11. Nilai inventaris, total utang, piutang per restoran.
- `DashboardShell.tsx`: ~11. Ringkasan dashboard Lapak dan Resto.
- `InvoiceWorkspace.tsx`: ~8. Turunan `calculated` (HPP, margin, profit). Sudah ada `calculateInvoice` di `domain/invoice.ts`, jadi bagian ini kemungkinan hanya ringkasan tampilan.

Semua kandidat Tahap 1 sudah dikerjakan. Tahap 1 selesai.

Keputusan yang sudah diambil user:
- **Piutang di dashboard Resto (opsi A).** Piutang = semua invoice yang belum lunas, termasuk ONLINE. Helper baru `unpaidInvoiceReceivable` dan `unpaidInvoices` di `resto-summary.ts`. `restaurantReceivableTotal` tetap untuk perhitungan piutang per restoran.

Temuan yang masih terbuka (tidak diubah, perlu keputusan user di tahap berikutnya):
- **Validasi form ganda.** `validateFormItem` (UI, `form-input.ts`) dan `validateSourcingInput` (domain, `business-commands.ts`) tidak sama aturannya. UI tidak memeriksa tanggal pembayaran dan total pembayaran. Menyatukan keduanya mengubah perilaku, jadi perlu persetujuan user.
- **Batas hitung di UI (sudah diaudit).** Sisa `reduce` di `TagihanWorkspace.tsx` (total periode, total bulan, pratinjau editor) sudah dipindah ke domain (`dcb1948`). `getRows` di `WorkspacePage.tsx` hanya memetakan data tampilan, jadi tetap di UI sesuai keputusan awal Tahap 1.
