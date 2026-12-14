# UI/UX Design System & Anti-AI Guardrails (Dark Telemetry Theme)

Role: Senior Mobile Product Designer & React Native Engineer.
Stack: React Native, Expo (Expo Router di folder `src/app/`), TypeScript, NativeWind, `lucide-react-native`.
Visual Direction: Dark Telemetry / Sports Utility (terinspirasi dari Strava dan RideCheck: bersih, kontras tinggi, presisi data, bebas dekorasi berlebihan).

---

## 1. Aturan Struktur Project (Wajib)
- Root Expo Router berada di dalam folder **`src/app/`** (bukan `app/` di luar `src/`). Jangan pernah membuat folder `app/` baru di root project.
- Pastikan baris pertama di `src/app/_layout.tsx` selalu mengimpor `../../global.css`.

---

## 2. Larangan Keras (Strict Anti-Patterns)
- **DILARANG menggunakan emoji** di mana pun pada elemen UI (judul, tombol, badge, tab bar, placeholder, alert, maupun empty state). Gunakan ikon vektor monokrom dari `lucide-react-native` (`strokeWidth: 1.75`).
- **DILARANG menggunakan warna default signature AI** seperti `indigo-*`, `violet-*`, `purple-*`, `pink-*`, atau `blue-600`.
- **DILARANG menggunakan gradasi warna-warni dekoratif** (`LinearGradient` / `bg-gradient-*`) pada card, tombol, teks, maupun background.
- **DILARANG menggunakan drop shadow tebal** (`shadow-md`, `shadow-lg`, `shadow-xl`, atau `elevation` tinggi). Pisahkan kontainer memakai perbedaan warna surface dan garis batas tipis `1px` (`border`).
- **DILARANG membuat card bertumpuk** (card di dalam card). Maksimal 1 level kontainer.
- **DILARANG menulis microcopy motivasi klise** (contoh dilarang: "Ayo semangat!", "Luar biasa!", "Perjalanan sehatmu dimulai!"). Gunakan bahasa Indonesia ringkas, faktual, dan langsung ke angka.

---

## 3. Sistem Warna (Strava / RideCheck Inspired Dark Palette)
- **Canvas Utama (`bg-main`):** `#0A0B0E` (Obsidian Black)
- **Surface / Card (`bg-surface`):** `#12151B` (Dark Slate)
- **Surface Elevated / Input (`bg-elevated`):** `#1A1E26`
- **Border / Divider (`border-subtle`):** `#252A34` (`1px solid`)
- **Teks Utama (`text-primary`):** `#F3F4F6`
- **Teks Sekunder / Metadata (`text-secondary`):** `#8B949E`
- **Aksen Utama & Kalori (`accent-primary`):** `#F97316` (Signal Orange — dipakai untuk tombol CTA utama, tab aktif, dan progress bar Kalori)
- **Aksen Protein (`accent-protein`):** `#38BDF8` (Electric Cyan — khusus untuk progress bar dan angka Protein)
- **Status Target Tercapai (`status-success`):** `#22C55E` (Emerald — hanya muncul saat target surplus harian 100% tercapai atau indikator hari sukses di Recap)
- **Status Hapus / Warning (`status-danger`):** `#EF4444`

---

## 4. Tipografi & Presisi Angka
- **Hierarki Ukuran:**
  - Angka KPI Utama (Kalori): `text-3xl font-bold tracking-tight text-[#F3F4F6]`
  - Angka KPI Sekunder (Protein): `text-xl font-bold tracking-tight text-[#F3F4F6]`
  - Judul Layar: `text-lg font-semibold tracking-tight text-[#F3F4F6]`
  - Label Section (Overline): `text-xs font-medium uppercase tracking-wider text-[#8B949E]`
  - Body / Nama Menu: `text-sm font-medium text-[#F3F4F6]`
  - Metadata / Sisa Kurang: `text-xs text-[#8B949E]`
- **Tabular Numbers (Wajib):** Semua angka kalori, protein, gramasi, dan berat badan wajib memakai class `tabular-nums` (`fontVariant: ['tabular-nums']`) agar kolom angka rata lurus vertikal.

---

## 5. Layout, Spacing & Konsistensi Radius
- **Spacing:** Padding layar standar `px-4`, jarak antar section `gap-4` atau `gap-5`, padding internal card `p-4`.
- **Border Radius:**
  - Card & Bottom Sheet: `rounded-xl` (`12px`)
  - Input & Tombol Utama: `rounded-lg` (`8px`)
  - Pill / Chip: `rounded-md` (`6px`)