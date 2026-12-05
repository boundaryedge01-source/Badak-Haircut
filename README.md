# Badak Haircut — Web + Aplikasi Kasir (AAB)

Next.js (static export) + Firebase (Auth, Firestore, Storage). Website yang sama dibungkus Capacitor jadi aplikasi Android untuk HP kasir.

## Halaman

| URL | Untuk | Isi |
| --- | --- | --- |
| `/pesan/?s=S01` | Customer (dari QR meja) | Pilih layanan → nama & WA → sambutan poin + tukar merchandise → voucher → total + QRIS → layar berubah otomatis saat kasir klik Sukses |
| `/poin/` | Customer | Saldo poin, mutasi poin, merchandise yang bisa ditukar, banner promo |
| `/kasir/` | Kasir | Antrean pembayaran realtime (ada bunyi), cek total vs notif BNI, 3 foto wajib, nomor bukti redeem, Sukses/Batal |
| `/kasir/riwayat/`, `/kasir/galeri/` | Kasir | Transaksi per tanggal, riwayat gaya rambut pelanggan |
| `/admin/` | Admin | Ringkasan, laporan penjualan, komisi sales, mutasi poin, galeri, pelanggan, layanan, sales + cetak QR meja, voucher, promo, pengaturan QRIS & poin, akun staf |

Semua laporan bisa per tanggal atau periode, diunduh CSV (buka di Excel), dan dicetak.

## Cara kerja penting

- **QR meja = kode sales.** Isi QR: `SITE_URL/pesan/?s=KODE`. Buat dan unduh kartunya di Admin → Layanan & sales → Sales & QR meja.
- **Komisi** = nominal tetap per layanan × jumlah, disimpan saat transaksi (ubah komisi tidak mengubah laporan lama).
- **Poin** = (subtotal − voucher) ÷ "Nominal per 1 poin", dibulatkan ke bawah. Atur di Pengaturan.
- **Redeem** hanya bersamaan transaksi. Customer memilih merchandise dan mencentang persetujuan di HP-nya sendiri; kasir wajib mengisi nomor bukti redeem sebelum bisa klik Sukses. Poin dipotong dari saldo sebelum transaksi ini.
- **Kode unik Rp1–99** dipotong dari total supaya tiap notifikasi BNI mudah dicocokkan. Bisa dimatikan di Pengaturan.
- **Nomor nota** otomatis `BDK-YYMMDD-001`, urut per hari.
- Kasir HP melihat peringatan bila harga di pesanan beda dengan daftar layanan.

## 1. Siapkan Firebase

1. Buat project di console.firebase.google.com → tambah **Web app** → salin config.
2. **Authentication** → Sign-in method → aktifkan **Email/Password**.
3. **Firestore Database** → buat (region `asia-southeast2` Jakarta).
4. **Storage** → aktifkan (butuh paket Blaze; pemakaian kecil tetap gratis).
5. Pasang rules: `npm i -g firebase-tools`, `firebase login`, `firebase use --add`, lalu `firebase deploy --only firestore:rules,storage`. Atau salin isi `firestore.rules` dan `storage.rules` ke tab Rules di console.
6. **Admin pertama:** Authentication → Add user (email + sandi) → salin UID. Firestore → koleksi `staff` → dokumen dengan ID = UID itu, isi field `nama` (string), `email` (string), `role` = `admin`. Akun kasir berikutnya dibuat dari Admin → Pengaturan.

## 2. Jalankan & online-kan website

```bash
npm install
cp .env.example .env.local   # isi config Firebase + NEXT_PUBLIC_SITE_URL
npm run dev                  # http://localhost:3000
npm run build                # hasil statis di folder out/
```

Deploy: **Vercel** (import repo GitHub, isi Environment Variables yang sama) atau `firebase deploy --only hosting`.

Lalu di Admin: unggah QRIS BNI (Pengaturan), isi layanan + komisi, buat sales/meja dan cetak QR-nya, tambah merchandise, voucher, promo.

## 3. Build AAB lewat GitHub Actions

File: `.github/workflows/android-aab.yml`. Menghasilkan **AAB** (Play Store) dan **APK** (pasang langsung di HP kasir). Ikon & splash dibuat otomatis dari `public/logo.png`.

1. Push proyek ke repo GitHub.
2. Buat keystore sekali saja dan **simpan baik-baik** (hilang = tidak bisa update di Play Store):
   ```bash
   keytool -genkeypair -v -keystore badak.keystore -alias badak -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 badak.keystore > keystore.txt     # macOS: base64 -i badak.keystore > keystore.txt
   ```
3. Repo → Settings → Secrets and variables → Actions → **New repository secret**:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_SITE_URL`
   - `ANDROID_KEYSTORE_BASE64` (isi keystore.txt), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`badak`), `ANDROID_KEY_PASSWORD`
4. Tab **Actions** → *Build Android (AAB + APK)* → **Run workflow** (atau push tag `v1.0.0`).
5. Setelah selesai (±8 menit), unduh di bagian **Artifacts**. Tanpa secret keystore, hasilnya versi unsigned.

Aplikasi Android langsung membuka layar kasir. `appId`: `id.badakhaircut.kasir` (ubah di `capacitor.config.ts` sebelum rilis pertama bila perlu).

## Struktur data Firestore

`settings/main`, `layanan`, `sales/{KODE}`, `vouchers/{KODE}`, `promos`, `customers/{62812...}` (+ subkoleksi `mutasi`), `mutasi_poin`, `orders`, `counters/nota-YYMMDD`, `staff/{uid}`.

## Catatan keamanan

Saldo poin bisa dicek siapa pun yang tahu nomor WA-nya (seperti kartu member). Kalau klien ingin lebih ketat, tambahkan PIN atau OTP WhatsApp (perlu gateway seperti Fonnte).
