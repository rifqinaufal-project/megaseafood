# Deviden

## Tujuan

Ubah halaman **Deviden** menjadi rekap sistem tahunan yang mengikuti struktur Excel: pemasukan profit bersih per bulan, pengeluaran bersama dengan keterangannya, dan sisa per bulan serta total tahun. Halaman tetap mudah dijangkau dari sidebar.

## Lingkup dan aturan

- **Pemasukan bulanan** dihitung otomatis dari profit bersih Lapak, Resto, dan Online untuk bulan kalender yang sama. Gunakan perhitungan domain yang sudah ada; jangan input ulang pemasukan.
- **Pengeluaran bersama** adalah pembayaran yang diambil dari Deviden (mis. gaji/THR) dan tidak dimiliki oleh channel. Simpan terpisah agar tidak mengubah atau menggandakan biaya operasional channel.
- **Total bulan** = pemasukan bulan − jumlah pengeluaran bersama bulan itu. **Total tahun** adalah jumlah total 12 bulan.
- Pilih tahun kalender; tampilkan 12 bulan agar akun kosong dan bulan tanpa transaksi tetap terlihat. Per bulan tampilkan Pemasukan, Pengeluaran, Keterangan, dan Total. Detail bulan menguraikan profit per channel dan semua pengeluaran bersama.
- Pengeluaran bersama dapat ditambah, dikoreksi, dan dihapus. Tanggal, keterangan, serta nominal wajib valid; nominal harus positif.
- Filter **Harian**, **Mingguan**, **Bulanan**, dan **Semua** yang sudah ada tetap tersedia untuk menelusuri profit channel.
- Tanggal default memakai zona waktu bisnis **Asia/Jakarta**, dihitung di server dan dikirim sebagai nilai awal agar server dan browser memulai dari tanggal yang sama.
- Route `/dashboard/deviden`, alias, menu workspace, serta rumus dan transaksi channel yang sudah ada tetap dipertahankan.
- Screenshot menjadi acuan struktur. Impor/migrasi data historis dari workbook Excel tidak termasuk karena file workbook sumber belum disediakan.

## Pendekatan

- **Memakai Overview lama:** ditolak karena mencampur channel dan periode.
- **Menjadikan biaya operasional channel sebagai pengeluaran Deviden:** ditolak karena bisa mengubah laporan dan menghitung biaya dua kali.
- **Ledger pengeluaran Deviden terpisah + pemasukan terhitung:** dipilih. Data channel tetap menjadi sumber pemasukan; satu koleksi kecil menyimpan pengeluaran bersama dan selector domain menyusun rekap tahun.

## Tampilan dan navigasi

- Pilih tahun pada header; tampilkan jumlah Deviden tahun itu.
- Tabel bulanan mengikuti kolom **Bulan / Pemasukan / Pengeluaran / Keterangan / Total**.
- Buka baris bulan untuk melihat rincian channel dan mengelola pengeluaran bersama. Tabel tetap dapat digulir di dalam pembungkus pada layar sempit.
- Filter periode lama tersedia dalam bagian ringkasan yang dapat dibuka, agar eksplorasi harian/mingguan tetap ada tanpa mengaburkan rekap tahunan.

## Verifikasi

Tes domain mencakup pemasukan/biaya pada batas bulan dan tahun, bulan kosong, total tahunan, serta pengeluaran yang terisolasi dari profit channel. Tes command mencakup validasi, koreksi, hapus, dan normalisasi data lama. Tes render mencakup 12 bulan, kolom, total, filter, serta form pengeluaran. Jalankan seluruh tes, lint, typecheck, build Next.js, dan `git diff --check`.
