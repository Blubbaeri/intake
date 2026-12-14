export type BodyType = 'ectomorph' | 'skinny_fat' | 'normal';
export type MenuCategory = 'makanan_berat' | 'kalori_cair' | 'camilan';
export type ActivityLevel = 'jarang_olahraga' | 'latihan_2_3x' | 'latihan_4_5x';
export type Gender = 'pria' | 'wanita';
export type GoalMode = 'cutting' | 'maintain' | 'bulking';

export interface MealSchedule {
  id: string;
  waktu: string; // format "HH:mm"
  label: string;
}

export interface UserProfile {
  namaPanggilan: string;
  jenisKelamin: Gender;
  goalMode: GoalMode;
  geminiApiKey: string;
  tinggiCm: number;
  usia: number;
  tingkatAktivitas: ActivityLevel;
  beratAwal: number;
  beratSekarang: number;
  beratTarget: number;
  tipeBadan: BodyType;
  targetKalori: number;
  targetProtein: number;
  jamBangun: string; // format "05:00"
  jamTidur: string;  // format "21:30"
  pantangan: string[];
  mealSchedules: MealSchedule[];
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
  tanggal: string; // "YYYY-MM-DD"
  waktu: string;   // "HH:mm"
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

export interface DailyHistory {
  tanggal: string; // "YYYY-MM-DD"
  hariLabel: string; // "Sen", "Sel", dst.
  totalKalori: number;
  totalProtein: number;
  logs: FoodLog[];
}
