# Menyambungkan Victoria Swimming Club ke Firebase (± 10 menit, gratis)

Selama Firebase belum disambungkan, aplikasi berjalan dalam **Mode Demo** (data contoh, hanya di perangkat itu).

## 1. Buat proyek
1. Buka https://console.firebase.google.com dan masuk dengan akun Google.
2. Klik **Create a project / Buat proyek**, beri nama (mis. `victoria-swimming-club`), Google Analytics boleh dimatikan.

## 2. Aktifkan login
**Build → Authentication → Get started → Sign-in method**, aktifkan:
- **Google**
- **Email/Password**

Lalu di tab **Settings → Authorized domains**, klik **Add domain** dan tambahkan: `maswahid05.github.io`

## 3. Aktifkan database
**Build → Firestore Database → Create database** → pilih lokasi `asia-southeast2 (Jakarta)` → **Start in production mode**.
Buka tab **Rules**, hapus isinya, tempel seluruh isi file `firestore.rules`, lalu **Publish**.

## 4. Ambil konfigurasi
**Project settings** (ikon gerigi) → bagian **Your apps** → klik ikon **</>** (Web) → beri nama → **Register app**.
Salin nilai `firebaseConfig` (apiKey, authDomain, projectId, dst.) dan kirimkan ke Claude, atau tempel sendiri di `assets/js/config.js`.
(Nilai ini memang aman berada di web publik — keamanannya dijaga oleh aturan di langkah 3.)

## 5. Masuk pertama kali
Orang **pertama** yang masuk otomatis menjadi **Pemilik** (admin) — jadi pastikan Anda yang masuk duluan.
Kurikulum 7 level sudah terisi otomatis. Setelah itu:
- Pengaturan → Tampilan: unggah logo & nama akademi.
- Pelatih → Undang via Email: undang pelatih lain.
- Siswa → Hubungkan Ortu: beri akses orang tua.

Foto kegiatan dikompres dan disimpan langsung di database, jadi **tidak perlu** paket berbayar Firebase Storage.
