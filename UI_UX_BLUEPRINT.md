# UI/UX Blueprint & Screen Specifications — Weight Gain Tracker (Phase 1)

## 1. Tech Stack & Scope Fase 1
- **Stack:** React Native, Expo (Expo Router di `src/app/`), TypeScript, NativeWind, `lucide-react-native`, `expo-image-picker`, `react-native-gesture-handler`, `react-native-reanimated`.
- **Scope:** Fokus 100% pada tracking surplus kalori & protein untuk menaikkan berat badan (modul workout belum termasuk di fase ini).
- **Arsitektur Data Fase 1:** Menggunakan React Context (`src/context/AppContext.tsx`) + Mock Data lokal realistis (`src/data/mockData.ts`) agar seluruh interaksi dapat diuji penuh secara visual sebelum integrasi `expo-sqlite` dan Gemini Vision API.
- **Aturan Visual:** Wajib mematuhi seluruh aturan pada `AGENTS.md` (Dark Telemetry theme dengan aksen Signal Orange `#F97316` dan Electric Cyan `#38BDF8`, nol emoji, nol gradasi, nol drop shadow tebal).

---

## 2. Struktur Folder & Navigasi (`src/app/`)

```text
src/
├── app/
│   ├── _layout.tsx              # Root Stack (import "../../global.css") + GestureHandlerRootView + AppProvider
│   ├── onboarding.tsx           # Setup profil awal (dapat dibuka ulang dari tab Menu)
│   ├── (tabs)/
│   │   ├── _layout.tsx          # Bottom Tab Bar (3 Tab: Hari Ini, Recap, Menu)
│   │   ├── index.tsx            # Screen 1: Home Dashboard (Clean Layout + Bottom Sheet Log)
│   │   ├── recap.tsx            # Screen 2: Recap 7 Hari & Tracker Berat Badan
│   │   └── settings.tsx         # Screen 3: Kelola Quick Menu, Target & Pantangan
│   └── scan/
│       ├── index.tsx            # Preview Foto (dari Kamera/Galeri) + Catatan Singkat Opsional
│       └── confirm.tsx          # Layar Konfirmasi & Pengali Porsi Hasil AI
├── components/
│   └── TodayLogSheet.tsx        # Bottom sheet interaktif untuk melihat & menghapus log makan hari ini
├── context/
│   └── AppContext.tsx           # State global profil, log hari ini, quick menus, riwayat 7 hari, berat badan
├── data/
│   └── mockData.ts              # Data dummy awal realistis
└── types/
    └── index.ts                 # TypeScript interfaces
```

### Bottom Tab Bar (`src/app/(tabs)/_layout.tsx`)
- Tinggi `62px`, background `#12151B`, garis atas `border-t border-[#252A34]`.
- 3 Tab saja:
  1. `Hari Ini` — ikon `Flame`
  2. `Recap` — ikon `BarChart2`
  3. `Menu` — ikon `SlidersHorizontal`
- Warna tab aktif: `#F97316` (Signal Orange), non-aktif: `#8B949E`.

---

## 3. Data Models & Default Mock Data

### Interfaces (`src/types/index.ts`)
```ts
export type BodyType = 'ectomorph' | 'skinny_fat' | 'normal';
export type MenuCategory = 'makanan_berat' | 'kalori_cair' | 'camilan';

export interface UserProfile {
  tinggiCm: number;
  beratAwal: number;
  beratSekarang: number;
  beratTarget: number;
  tipeBadan: BodyType;
  targetKalori: number;
  targetProtein: number;
  jamBangun: string;      // format "05:00"
  jamTidur: string;       // format "21:30"
  pantangan: string[];    // contoh: ["Roti-rotian", "Makanan Pedas", "Kacang-kacangan", "Susu Cair 1L"]
  hasOnboarded: boolean;
}

export interface FoodItem {
  id: string;
  nama: string;
  porsi: string;
  metodeMasak?: string;
  estimasiGram?: number;
  baseKalori: number;
  baseProtein: number;
  multiplier: 0.75 | 1 | 1.5;
}

export interface FoodLog {
  id: string;
  tanggal: string;        // "YYYY-MM-DD"
  waktu: string;          // "HH:mm"
  metodeInput: 'ai_scan' | 'quick_log';
  fotoUri?: string;
  items: FoodItem[];
  totalKalori: number;
  totalProtein: number;
}

export interface QuickMenu {
  id: string;
  nama: string;
  porsi: string;
  kalori: number;
  protein: number;
  kategori: MenuCategory;
}

export interface WeightEntry {
  tanggal: string;
  beratKg: number;
}
```

### Default `src/data/mockData.ts`
- **Profil Default:** `tinggiCm: 168`, `beratAwal: 54.0`, `beratSekarang: 54.0`, `beratTarget: 60.0`, `tipeBadan: 'ectomorph'`, `targetKalori: 2400`, `targetProtein: 100`, `jamBangun: '05:00'`, `jamTidur: '21:30'`, `pantangan: ['Roti-rotian', 'Makanan Pedas', 'Kacang-kacangan', 'Susu Cair 1L']`, `hasOnboarded: true`.
- **7 Quick Menus:**
  1. `Susu Bubuk Dancow Vanilla (3 sdm)` (`160 kkal`, `7g P`, `kalori_cair`)
  2. `Nescafe Ice Roast + Dancow Vanilla` (`170 kkal`, `7g P`, `kalori_cair`)
  3. `Telur Ceplok / Rebus (2 butir)` (`185 kkal`, `12.5g P`, `makanan_berat`)
  4. `Nasi + Lele Goreng + Sambal Tomat` (`495 kkal`, `22g P`, `makanan_berat`)
  5. `Koko Krunch + Susu Bubuk Seduh` (`280 kkal`, `9g P`, `camilan`)
  6. `Walens Choco Soes (1 bungkus)` (`210 kkal`, `3g P`, `camilan`)
  7. `Pisang (1 buah sedang)` (`105 kkal`, `1.3g P`, `camilan`)
- **Log Hari Ini Awal:** 2 log (`Nescafe + Dancow` 170 kkal & `Nasi + Lele + 2 Telur` 680 kkal = total `850 / 2.400 kkal`, `41.5 / 100 g` protein).
- **Riwayat 7 Hari:** Data dummy 7 hari terakhir dengan variasi tercapai (`#22C55E`), mendekati (`#F97316`), dan kurang (`#4B5563`).
- **Dummy AI Scan Response:** Mengembalikan 3–4 item makanan Indonesia beserta estimasi gram dan metode masak untuk diuji di layar `/scan/confirm`.

---

## 4. Spesifikasi Layar Detail

### Screen 1: Home Dashboard (`src/app/(tabs)/index.tsx`)
Layout dibuat **sangat lega (uncluttered)** di atas canvas `#0A0B0E`:
1. **Header Ringkas (`flex-row justify-between items-center mb-4`):**
   - Kiri: Tanggal hari ini (`text-base font-semibold text-[#F3F4F6]`) + sub-label `Surplus Bulking`.
   - Kanan: Pill status berat badan `54.0 -> 60.0 kg` (`bg-[#12151B] border border-[#252A34] px-2.5 py-1.5 rounded-md text-xs font-medium text-[#F3F4F6] tabular-nums`) + tombol ikon `Bell` untuk modal jadwal pengingat makan & batas minum malam.
2. **Hero Progress Card (`bg-[#12151B] border border-[#252A34] rounded-xl p-4 mb-5`):**
   - **Kalori (Hitung Maju + Info Sisa Halus):**
     - Baris atas: `KALORI HARIAN` (`text-xs uppercase tracking-wider text-[#8B949E]`) di kiri; teks kecil `Kurang 1.550 kkal` (`text-xs text-[#8B949E] tabular-nums`) di kanan (berubah menjadi `Target Tercapai` berwarna `#22C55E` jika >= target).
     - Baris angka: `850` (`text-3xl font-bold text-[#F3F4F6] tabular-nums`) + ` / 2.400 kkal` (`text-sm text-[#8B949E] tabular-nums`).
     - Bar horizontal tipis: `h-2 w-full bg-[#1A1E26] rounded-sm overflow-hidden mt-2`, fill `bg-[#F97316] h-full`.
   - **Protein (`mt-4 pt-4 border-t border-[#252A34]`):**
     - Baris atas: `PROTEIN HARIAN` (`text-xs uppercase tracking-wider text-[#8B949E]`) di kiri; teks kecil `Kurang 58.5 g` (`text-xs text-[#8B949E] tabular-nums`) di kanan.
     - Baris angka: `41.5` (`text-xl font-bold text-[#F3F4F6] tabular-nums`) + ` / 100 g` (`text-sm text-[#8B949E] tabular-nums`).
     - Bar horizontal tipis: `h-1.5 w-full bg-[#1A1E26] rounded-sm overflow-hidden mt-2`, fill `bg-[#38BDF8] h-full`.
3. **1-Tap Quick Log (`mb-5`):**
   - Header: `QUICK LOG` (kiri) + `Atur Menu` (kanan, link ke tab Menu).
   - Horizontal `ScrollView` berisi chip datar (`bg-[#12151B] border border-[#252A34] active:border-[#F97316] rounded-lg px-3.5 py-2.5 min-w-[148px]`): nama menu di atas, `+160 kkal · 7g P` (`tabular-nums`) di bawah.
   - **Interaksi:** Sekali tap langsung menambah log hari ini + memunculkan **Undo Toast** selama 4 detik di atas tombol Scan (`Ditambahkan: Dancow Vanilla (+160 kkal)` + tombol `Undo`).
4. **Smart Gap Filler / Saran Tambalan (`mb-5`):**
   - Muncul otomatis jika sisa kalori > `150 kkal`, memfilter menu yang ada di `profile.pantangan`.
   - Kontainer `bg-[#12151B] border border-[#F97316]/40 rounded-xl p-3.5 flex-row items-center justify-between gap-3`: label `SARAN TAMBALAN` (`text-[11px] font-semibold uppercase tracking-wider text-[#F97316]`), kombinasi menu, total (`+345 kkal · 19.5g P`), dan tombol compact `Tambah` (`bg-[#F97316]/15 border border-[#F97316] text-[#F97316]`).
5. **Tombol Utama Scan Makanan (dengan Pilihan Kamera / Galeri):**
   - Tombol penuh `bg-[#F97316] rounded-lg py-3.5 flex-row items-center justify-center gap-2` dengan ikon `Camera` (`#0A0B0E`) dan teks `Scan Makanan` (`text-sm font-bold text-[#0A0B0E]`).
   - **Interaksi:** Saat ditekan, membuka modal/action sheet pilihan bersih 2 opsi menggunakan `expo-image-picker`:
     1. `Ambil Foto Kamera` (`launchCameraAsync`)
     2. `Pilih dari Galeri` (`launchImageLibraryAsync`)
     *(Sertakan juga 1 tombol kecil `Gunakan Foto Sampel` khusus untuk testing cepat).*
6. **Bottom Sheet: Log Hari Ini (`src/components/TodayLogSheet.tsx`):**
   - Menempel rapi di bagian bawah layar tepat di atas Tab Bar (`bg-[#12151B] border-t border-[#252A34] rounded-t-2xl`):
   - **Collapsed State (Default):** Handle bar tipis di tengah atas + 1 baris ringkasan `Log Hari Ini (2)` di kiri dan `850 kkal · 41.5g P` + ikon `ChevronUp` di kanan.
   - **Expanded State (Saat di-tap atau digeser ke atas):** Membuka panel hingga ~65% tinggi layar menampilkan daftar lengkap makanan yang sudah dimakan hari ini (thumbnail/ikon, nama item, jam, kalori, protein, dan tombol hapus `Trash2`).

### Screen 2: Preview Foto & Konteks Singkat (`src/app/scan/index.tsx`)
- Menerima `imageUri` dari pilihan Kamera atau Galeri.
- Menampilkan preview foto (`h-56 w-full rounded-xl bg-[#12151B] border border-[#252A34]`).
- Input 1 baris di bawah foto:
  - Label: `CATATAN TAMBAHAN (OPSIONAL)`
  - Input: `Placeholder: Contoh: telor 2 ceplok, lele goreng, nasi 1 porsi`
- 2 Tombol aksi: `Ganti Foto` (outline) dan `Analisis Kalori` (`bg-[#F97316]`).
- State loading 1.2 detik dengan skeleton placeholder datar sebelum masuk ke `/scan/confirm`.

### Screen 3: Konfirmasi & Pengali Porsi (`src/app/scan/confirm.tsx`)
- Thumbnail foto di atas + bar total dinamis (`Total: 680 kkal · 34.5g Protein`, `tabular-nums`).
- Daftar item hasil AI: tiap item memiliki nama, gramasi/metode masak, kalori/protein item, dan **Segmented Multiplier Control** (`0.75x` | `1x` | `1.5x`) di mana opsi aktif memakai `bg-[#F97316] text-[#0A0B0E] font-semibold`.
- Tombol `Simpan ke Log Hari Ini` (`bg-[#F97316]`).

### Screen 4: Recap 7 Hari & Berat Badan (`src/app/(tabs)/recap.tsx`)
- **7-Day Consistency Strip:** 7 kolom bar vertikal (`Sen` – `Min`) yang bisa diklik. Warna bar: `#22C55E` (surplus tercapai >= 95%), `#F97316` (mendekati 75%–94%), `#4B5563` (kurang < 75%).
- **Tracker Berat Badan:** Angka `Awal: 54.0 kg`, `Saat Ini: 54.0 kg`, `Target: 60.0 kg` (`tabular-nums`) + input cepat catat berat pagi (`kg`).
- **Detail Log Tanggal Terpilih:** Menampilkan rincian makanan pada hari yang diklik di strip 7 hari.

### Screen 5: Menu Andalan & Pengaturan (`src/app/(tabs)/settings.tsx`)
- Kelola daftar `Quick Menu` (tambah/hapus menu), edit target kalori/protein & jam bangun/tidur, atur checklist pantangan, dan tombol `Buka Ulang Onboarding`.

### Screen 6: Onboarding (`src/app/onboarding.tsx`)
- 3 blok form datar (Postur & Tipe Badan, Jadwal Tidur & Pengingat, Checklist Pantangan) + tombol `Simpan & Mulai Tracking` (`bg-[#F97316]`).