# Intake

Aplikasi pelacak nutrisi harian (kalori, protein, dan berat badan) untuk Android berbasis React Native + Expo dengan desain **Dark Telemetry** yang bersih, cepat, dan 100% menyimpan data secara lokal di perangkat (SQLite).

## Filosofi Nama

**Intake** diambil dari dua makna yang saling beririsan: saluran asupan bahan bakar pada mesin presisi (*mechanical intake*) dan asupan nutrisi harian (*nutritional intake*). Nama ini merepresentasikan tubuh manusia yang bekerja layaknya sistem presisi—di mana setiap kalori dan gram protein yang masuk adalah bahan bakar terukur untuk membentuk performa dan komposisi tubuh, baik pada fase *Cutting*, *Maintain*, maupun *Bulking*.

## Fitur Utama

- **Scan Makanan AI:** Ambil foto dari kamera atau pilih dari galeri agar Gemini Vision mengestimasi kalori & protein tiap lauk secara otomatis, lengkap dengan pengali porsi (`0.75x`, `1x`, `1.5x`), edit item, dan peringatan bahan pantangan.
- **Catat Manual Multi-Card:** Tulis beberapa makanan sekaligus dalam satu teks (contoh: `"nasi putih 1 porsi, ayam goreng paha, es teh manis"`), biarkan AI memecahnya menjadi kartu item terpisah yang bisa diedit/dihapus sebelum disimpan, atau tambahkan card kosong secara manual.
- **3 Fase Program (`Cutting` / `Maintain` / `Bulking`):** Kalkulator BMR & TDEE lokal (Mifflin-St Jeor) yang menyesuaikan target kalori dan protein harian secara instan dan offline.
- **1-Tap Quick Log & Katalog Gizi:** Simpan menu rutin agar bisa dicatat sekali ketuk, plus arsip otomatis hasil perhitungan AI (`nutrition_cache`) lengkap dengan pencarian dan pengurutan.
- **Navigator Tanggal & Riwayat Harian:** Catat dan tinjau log makan untuk hari ini, kemarin, maupun tanggal-tanggal sebelumnya dari tab **Hari Ini** dan **Recap**.
- **100% Offline SQLite & Privasi Terjaga:** Seluruh profil, log makan, berat badan, dan API Key disimpan secara lokal di perangkat tanpa server pihak ketiga.
- **Dark Telemetry UI:** Palet kontras tinggi (`#0A0B0E`, `#12151B`, `#F97316`, `#38BDF8`), angka `tabular-nums`, dan animasi ringan 60fps.

## Cara Unduh & Install APK (GitHub Releases)

1. Buka halaman [GitHub Releases Intake](https://github.com/blubbaeri/intake/releases).
2. Unduh file `.apk` versi terbaru dari bagian **Assets**.
3. Install file `.apk` di perangkat Android (aktifkan *Install from unknown sources* jika diminta).

## Cara Mendapatkan API Key Gemini Gratis (Saat Pertama Membuka Intake)

Intake menggunakan sistem **BYOK (Bring Your Own Key)** sehingga setiap pengguna memakai kuota gratis Google AI Studio masing-masing:

1. Buka [Google AI Studio](https://aistudio.google.com/apikey) dan masuk dengan akun Google biasa (gratis, tanpa kartu kredit).
2. Tekan tombol **Create API key**, lalu pilih proyek atau buat proyek baru.
3. Salin kode kunci yang muncul (berawalan `AIzaSy...`).
4. Tempelkan pada kolom **Kunci Akses AI** di halaman Onboarding (atau ubah kapan saja di tab **Profil**).

## Menjalankan Proyek Secara Lokal (Development)

Pastikan Node.js (v22+) sudah terpasang:

```bash
# 1. Clone repositori
git clone https://github.com/blubbaeri/intake.git
cd intake

# 2. Install dependensi
npm install

# 3. (Opsional) Salin file .env.example menjadi .env dan isi API Key lokal
cp .env.example .env

# 4. Jalankan server Expo
npx expo start
```

### Build APK dengan EAS

- Build pribadi (menggunakan environment `preview`):
  ```bash
  eas build -p android --profile preview
  ```
- Build publik (tanpa API Key tertanam / BYOK murni):
  ```bash
  eas build -p android --profile public
  ```
