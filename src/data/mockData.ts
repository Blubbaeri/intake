import { MealSchedule, QuickMenu, UserProfile } from '@/types';

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateString(offsetDays: number, fromDateStr?: string): string {
  const base = fromDateStr
    ? (() => {
        const [y, m, d] = fromDateStr.split('-').map(Number);
        return new Date(y, m - 1, d);
      })()
    : new Date();
  base.setDate(base.getDate() + offsetDays);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateLabel(dateStr: string): string {
  const today = getTodayDateString();
  const yesterday = getOffsetDateString(-1);
  if (dateStr === today) return 'Hari Ini';
  if (dateStr === yesterday) return 'Kemarin';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function getCurrentTimeString(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export const DEFAULT_MEAL_SCHEDULES: MealSchedule[] = [
  { id: 'sched-1', waktu: '07:00', label: 'Sarapan' },
  { id: 'sched-2', waktu: '12:30', label: 'Makan Siang' },
  { id: 'sched-3', waktu: '16:30', label: 'Asupan Sore' },
  { id: 'sched-4', waktu: '19:30', label: 'Makan Malam' },
  { id: 'sched-5', waktu: '20:30', label: 'Stop Minum Malam' },
];

export const DEFAULT_PROFILE: UserProfile = {
  namaPanggilan: '',
  jenisKelamin: 'pria',
  goalMode: 'bulking',
  geminiApiKey: '',
  tinggiCm: 168,
  usia: 22,
  tingkatAktivitas: 'latihan_2_3x',
  beratAwal: 54.0,
  beratSekarang: 54.0,
  beratTarget: 60.0,
  tipeBadan: 'ectomorph',
  targetKalori: 2400,
  targetProtein: 100,
  jamBangun: '05:00',
  jamTidur: '21:30',
  pantangan: ['Roti-rotian', 'Makanan Pedas', 'Kacang-kacangan', 'Susu Cair 1L'],
  mealSchedules: DEFAULT_MEAL_SCHEDULES,
  hasOnboarded: false,
};

export const DEFAULT_QUICK_MENUS: QuickMenu[] = [
  {
    id: 'qm-1',
    nama: 'Susu Bubuk Dancow Vanilla',
    porsi: '3 sdm',
    kalori: 160,
    protein: 7,
    kategori: 'kalori_cair',
  },
  {
    id: 'qm-2',
    nama: 'Nescafe Ice Roast + Dancow Vanilla',
    porsi: '1 gelas',
    kalori: 170,
    protein: 7,
    kategori: 'kalori_cair',
  },
  {
    id: 'qm-3',
    nama: 'Telur Ceplok / Rebus',
    porsi: '2 butir',
    kalori: 185,
    protein: 12.5,
    kategori: 'makanan_berat',
  },
  {
    id: 'qm-4',
    nama: 'Nasi + Lele Goreng + Sambal Tomat',
    porsi: '1 porsi',
    kalori: 495,
    protein: 22,
    kategori: 'makanan_berat',
  },
  {
    id: 'qm-5',
    nama: 'Koko Krunch + Susu Bubuk Seduh',
    porsi: '1 mangkuk',
    kalori: 280,
    protein: 9,
    kategori: 'camilan',
  },
  {
    id: 'qm-6',
    nama: 'Walens Choco Soes',
    porsi: '1 bungkus',
    kalori: 210,
    protein: 3,
    kategori: 'camilan',
  },
  {
    id: 'qm-7',
    nama: 'Pisang',
    porsi: '1 buah sedang',
    kalori: 105,
    protein: 1.3,
    kategori: 'camilan',
  },
];
