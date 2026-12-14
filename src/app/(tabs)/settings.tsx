import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  UIManager,
  View,
} from 'react-native';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const animateLayout = () => {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
};
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Calculator,
  Check,
  Clock,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import { ApiKeyGuideModal } from '@/components/ApiKeyGuideModal';
import { DarkTimePickerModal } from '@/components/DarkTimePickerModal';
import {
  deleteNutritionCacheItem,
  getAllNutritionCache,
  NutritionCacheEntry,
} from '@/db/database';
import {
  calculateBulkingTargets,
  estimateSingleFoodItem,
  mapGeminiErrorMessage,
} from '@/services/geminiVision';
import { ActivityLevel, Gender, GoalMode, MealSchedule, MenuCategory } from '@/types';

const GOAL_MODE_OPTIONS: { key: GoalMode; label: string }[] = [
  { key: 'cutting', label: 'Cutting' },
  { key: 'maintain', label: 'Maintain' },
  { key: 'bulking', label: 'Bulking' },
];

const GOAL_MODE_DISPLAY: Record<GoalMode, string> = {
  cutting: 'Cutting (-400 kkal)',
  maintain: 'Maintain (0 kkal)',
  bulking: 'Bulking (+400 kkal)',
};

const GENDER_OPTIONS: { key: Gender; label: string }[] = [
  { key: 'pria', label: 'Pria' },
  { key: 'wanita', label: 'Wanita' },
];

type CatalogSortKey =
  | 'terbaru'
  | 'terlama'
  | 'kalori_desc'
  | 'kalori_asc'
  | 'protein_desc'
  | 'protein_asc';

const CATALOG_SORT_OPTIONS: { key: CatalogSortKey; label: string }[] = [
  { key: 'terbaru', label: 'Terbaru' },
  { key: 'terlama', label: 'Terlama' },
  { key: 'kalori_desc', label: 'Kalori Tertinggi' },
  { key: 'kalori_asc', label: 'Kalori Terendah' },
  { key: 'protein_desc', label: 'Protein Tertinggi' },
  { key: 'protein_asc', label: 'Protein Terendah' },
];

function capitalizeWords(text: string): string {
  return text
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function parseCacheKey(cacheKey: string): { nama: string; porsi: string } {
  const [rawNama = '', rawPorsi = ''] = cacheKey.split('|');
  return {
    nama: capitalizeWords(rawNama.trim() || 'Item Makanan'),
    porsi: rawPorsi.trim() || '1 porsi',
  };
}

function formatUpdatedAt(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

const ACTIVITY_OPTIONS: { key: ActivityLevel; label: string }[] = [
  { key: 'jarang_olahraga', label: 'Jarang Olahraga' },
  { key: 'latihan_2_3x', label: 'Latihan 2-3x / Minggu' },
  { key: 'latihan_4_5x', label: 'Latihan 4-5x / Minggu' },
];

const CATEGORIES: { key: MenuCategory; label: string }[] = [
  { key: 'makanan_berat', label: 'Berat' },
  { key: 'kalori_cair', label: 'Cair' },
  { key: 'camilan', label: 'Camilan' },
];

function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(',', '.').replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

function sanitizeInteger(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

export default function ProfileScreen() {
  const router = useRouter();
  const {
    profile,
    updateProfile,
    quickMenus,
    addQuickMenu,
    removeQuickMenu,
    resetAppData,
  } = useApp();

  // 1. Target Fisik & Nutrisi (Read-only -> Edit)
  const [isEditingTargets, setIsEditingTargets] = useState(false);
  const [jenisKelamin, setJenisKelamin] = useState<Gender>(profile.jenisKelamin);
  const [goalMode, setGoalMode] = useState<GoalMode>(profile.goalMode);
  const [tinggiCm, setTinggiCm] = useState(String(profile.tinggiCm));
  const [usia, setUsia] = useState(String(profile.usia));
  const [tingkatAktivitas, setTingkatAktivitas] = useState<ActivityLevel>(
    profile.tingkatAktivitas
  );
  const [beratAwal, setBeratAwal] = useState(String(profile.beratAwal));
  const [beratTarget, setBeratTarget] = useState(String(profile.beratTarget));
  const [targetKalori, setTargetKalori] = useState(String(profile.targetKalori));
  const [targetProtein, setTargetProtein] = useState(String(profile.targetProtein));
  const [targetCalcReason, setTargetCalcReason] = useState<string | null>(null);
  const [targetErrors, setTargetErrors] = useState<{
    tinggiCm?: string;
    usia?: string;
    beratAwal?: string;
    beratTarget?: string;
    targetKalori?: string;
    targetProtein?: string;
  }>({});

  useEffect(() => {
    if (!isEditingTargets) {
      setJenisKelamin(profile.jenisKelamin);
      setGoalMode(profile.goalMode);
      setTinggiCm(String(profile.tinggiCm));
      setUsia(String(profile.usia));
      setTingkatAktivitas(profile.tingkatAktivitas);
      setBeratAwal(String(profile.beratAwal));
      setBeratTarget(String(profile.beratTarget));
      setTargetKalori(String(profile.targetKalori));
      setTargetProtein(String(profile.targetProtein));
    }
  }, [profile, isEditingTargets]);

  // 2. Jadwal Harian (Read-only -> Edit + Time Picker)
  const [isEditingSchedules, setIsEditingSchedules] = useState(false);
  const [showAddScheduleForm, setShowAddScheduleForm] = useState(false);
  const [newSchedTime, setNewSchedTime] = useState('07:30');
  const [newSchedLabel, setNewSchedLabel] = useState('');
  const [schedError, setSchedError] = useState<string | null>(null);

  const [editingSchedId, setEditingSchedId] = useState<string | null>(null);
  const [editSchedTime, setEditSchedTime] = useState('07:30');
  const [editSchedLabel, setEditSchedLabel] = useState('');
  const [editSchedError, setEditSchedError] = useState<string | null>(null);

  const [timePickerTarget, setTimePickerTarget] = useState<
    'new' | 'edit' | 'bangun' | 'tidur' | null
  >(null);

  // 3. Quick Menu & Katalog Gizi Segmented Tab
  const [activeMenuTab, setActiveMenuTab] = useState<'quick_menu' | 'katalog_gizi'>('quick_menu');
  const [catalogEntries, setCatalogEntries] = useState<NutritionCacheEntry[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogSort, setCatalogSort] = useState<CatalogSortKey>('terbaru');
  const [catalogBanner, setCatalogBanner] = useState<string | null>(null);

  const loadCatalogEntries = useCallback(async () => {
    const data = await getAllNutritionCache();
    setCatalogEntries(data);
  }, []);

  useEffect(() => {
    void loadCatalogEntries();
  }, [loadCatalogEntries, activeMenuTab]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const filtered = q
      ? catalogEntries.filter((item) => item.cacheKey.toLowerCase().includes(q))
      : catalogEntries;

    return [...filtered].sort((a, b) => {
      switch (catalogSort) {
        case 'terbaru':
          return b.updatedAt.localeCompare(a.updatedAt);
        case 'terlama':
          return a.updatedAt.localeCompare(b.updatedAt);
        case 'kalori_desc':
          return b.calories - a.calories;
        case 'kalori_asc':
          return a.calories - b.calories;
        case 'protein_desc':
          return b.protein - a.protein;
        case 'protein_asc':
          return a.protein - b.protein;
        default:
          return 0;
      }
    });
  }, [catalogEntries, catalogSearch, catalogSort]);

  const handleCopyCatalogToQuickMenu = (entry: NutritionCacheEntry) => {
    const { nama, porsi } = parseCacheKey(entry.cacheKey);
    addQuickMenu({
      nama,
      porsi,
      kalori: entry.calories,
      protein: entry.protein,
      kategori: 'camilan',
    });
    setCatalogBanner(`Disalin ke Quick Menu: ${nama}`);
    setTimeout(() => setCatalogBanner(null), 2500);
  };

  const handleDeleteCatalogItem = async (cacheKey: string) => {
    await deleteNutritionCacheItem(cacheKey);
    setCatalogEntries((prev) => prev.filter((item) => item.cacheKey !== cacheKey));
  };

  const [menuNama, setMenuNama] = useState('');
  const [menuPorsi, setMenuPorsi] = useState('');
  const [menuKalori, setMenuKalori] = useState('');
  const [menuProtein, setMenuProtein] = useState('');
  const [menuKategori, setMenuKategori] = useState<MenuCategory>('camilan');
  const [isEstimatingMenu, setIsEstimatingMenu] = useState(false);
  const [menuEstimateError, setMenuEstimateError] = useState<string | null>(null);

  // 4. Daftar Pantangan (Read-only -> Edit)
  const [isEditingPantangan, setIsEditingPantangan] = useState(false);
  const [newPantangan, setNewPantangan] = useState('');
  const [pantanganError, setPantanganError] = useState<string | null>(null);
  const [editingPantanganIdx, setEditingPantanganIdx] = useState<number | null>(
    null
  );
  const [editPantanganText, setEditPantanganText] = useState('');
  const [editPantanganError, setEditPantanganError] = useState<string | null>(
    null
  );

  // 5. Kunci Akses AI (BYOK)
  const [isEditingApiKey, setIsEditingApiKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(profile.geminiApiKey);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);
  const [apiKeyGuideVisible, setApiKeyGuideVisible] = useState(false);

  // 6. Reset Modal
  const [isResetModalVisible, setIsResetModalVisible] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    if (!isEditingApiKey) {
      setApiKeyInput(profile.geminiApiKey);
    }
  }, [profile.geminiApiKey, isEditingApiKey]);

  const handleSaveApiKey = () => {
    const trimmed = apiKeyInput.trim();
    if (trimmed.length < 20) {
      setApiKeyError('API Key minimal 20 karakter (berawalan AIza...).');
      return;
    }
    animateLayout();
    updateProfile({ geminiApiKey: trimmed });
    setApiKeyError(null);
    setIsEditingApiKey(false);
    setShowApiKey(false);
  };

  // Handlers: Target Fisik & Nutrisi
  const handleCancelTargets = () => {
    animateLayout();
    setJenisKelamin(profile.jenisKelamin);
    setGoalMode(profile.goalMode);
    setTinggiCm(String(profile.tinggiCm));
    setUsia(String(profile.usia));
    setTingkatAktivitas(profile.tingkatAktivitas);
    setBeratAwal(String(profile.beratAwal));
    setBeratTarget(String(profile.beratTarget));
    setTargetKalori(String(profile.targetKalori));
    setTargetProtein(String(profile.targetProtein));
    setTargetErrors({});
    setTargetCalcReason(null);
    setIsEditingTargets(false);
  };

  const handleCalculateTargets = (modeOverride?: GoalMode) => {
    const errors: typeof targetErrors = {};
    const tinggi = parseInt(tinggiCm, 10);
    const age = parseInt(usia, 10);
    const awal = parseFloat(beratAwal);
    const target = parseFloat(beratTarget);

    if (isNaN(tinggi) || tinggi < 120 || tinggi > 230) {
      errors.tinggiCm = 'Tinggi badan harus antara 120 - 230 cm.';
    }
    if (isNaN(age) || age < 14 || age > 80) {
      errors.usia = 'Usia harus antara 14 - 80 tahun.';
    }
    if (isNaN(awal) || awal < 25 || awal > 250) {
      errors.beratAwal = 'Berat awal harus antara 25 - 250 kg.';
    }
    if (isNaN(target) || target < 25 || target > 250) {
      errors.beratTarget = 'Target berat harus antara 25 - 250 kg.';
    }

    if (Object.keys(errors).length > 0) {
      if (!modeOverride) {
        setTargetErrors(errors);
      }
      return;
    }

    setTargetErrors({});
    const res = calculateBulkingTargets({
      jenisKelamin,
      goalMode: modeOverride ?? goalMode,
      tinggiCm: tinggi,
      beratAwalKg: awal,
      targetBeratKg: target,
      usia: age,
      tingkatAktivitas,
    });
    setTargetKalori(String(res.targetKalori));
    setTargetProtein(String(res.targetProtein));
    setTargetCalcReason(res.alasanSingkat);
  };

  const handleSelectGoalMode = (mode: GoalMode) => {
    setGoalMode(mode);
    handleCalculateTargets(mode);
  };

  const handleSaveTargets = () => {
    const errors: typeof targetErrors = {};
    const tinggi = parseInt(tinggiCm, 10);
    const age = parseInt(usia, 10);
    const awal = parseFloat(beratAwal);
    const target = parseFloat(beratTarget);
    const kal = parseInt(targetKalori, 10);
    const prot = parseInt(targetProtein, 10);

    if (isNaN(tinggi) || tinggi < 120 || tinggi > 230) {
      errors.tinggiCm = 'Tinggi badan harus antara 120 - 230 cm.';
    }
    if (isNaN(age) || age < 14 || age > 80) {
      errors.usia = 'Usia harus antara 14 - 80 tahun.';
    }
    if (isNaN(awal) || awal < 25 || awal > 250) {
      errors.beratAwal = 'Berat awal harus antara 25 - 250 kg.';
    }
    if (isNaN(target) || target < 25 || target > 250) {
      errors.beratTarget = 'Target berat harus antara 25 - 250 kg.';
    }
    if (isNaN(kal) || kal < 800 || kal > 8000) {
      errors.targetKalori = 'Target kalori harus antara 800 - 8.000 kkal.';
    }
    if (isNaN(prot) || prot < 20 || prot > 400) {
      errors.targetProtein = 'Target protein harus antara 20 - 400 g.';
    }

    if (Object.keys(errors).length > 0) {
      setTargetErrors(errors);
      return;
    }

    setTargetErrors({});
    setTargetCalcReason(null);
    updateProfile({
      jenisKelamin,
      goalMode,
      tinggiCm: tinggi,
      usia: age,
      tingkatAktivitas,
      beratAwal: Math.round(awal * 10) / 10,
      beratTarget: Math.round(target * 10) / 10,
      targetKalori: kal,
      targetProtein: prot,
    });
    animateLayout();
    setIsEditingTargets(false);
  };

  // Handlers: Jadwal Harian
  const handleAddSchedule = () => {
    const label = newSchedLabel.trim();
    if (label.length < 2) {
      setSchedError('Label pengingat minimal 2 karakter.');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(newSchedTime)) {
      setSchedError('Pilih waktu dalam format HH:MM.');
      return;
    }
    if (profile.mealSchedules.some((s) => s.waktu === newSchedTime)) {
      setSchedError(`Jadwal pada jam ${newSchedTime} sudah ada.`);
      return;
    }

    const next: MealSchedule[] = [
      ...profile.mealSchedules,
      { id: `sched-${Date.now()}`, waktu: newSchedTime, label },
    ].sort((a, b) => a.waktu.localeCompare(b.waktu));
    updateProfile({ mealSchedules: next });
    setNewSchedLabel('');
    setSchedError(null);
    setShowAddScheduleForm(false);
  };

  const handleStartEditSchedule = (item: MealSchedule) => {
    animateLayout();
    setEditingSchedId(item.id);
    setEditSchedTime(item.waktu);
    setEditSchedLabel(item.label);
    setEditSchedError(null);
  };

  const handleSaveEditSchedule = (id: string) => {
    const label = editSchedLabel.trim();
    if (label.length < 2) {
      setEditSchedError('Label pengingat minimal 2 karakter.');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(editSchedTime)) {
      setEditSchedError('Pilih waktu dalam format HH:MM.');
      return;
    }
    if (
      profile.mealSchedules.some(
        (s) => s.id !== id && s.waktu === editSchedTime
      )
    ) {
      setEditSchedError(`Jadwal pada jam ${editSchedTime} sudah ada.`);
      return;
    }

    const next = profile.mealSchedules
      .map((s) => (s.id === id ? { ...s, waktu: editSchedTime, label } : s))
      .sort((a, b) => a.waktu.localeCompare(b.waktu));
    updateProfile({ mealSchedules: next });
    setEditingSchedId(null);
    setEditSchedError(null);
  };

  const handleDeleteSchedule = (id: string) => {
    const next = profile.mealSchedules.filter((s) => s.id !== id);
    updateProfile({ mealSchedules: next });
    if (editingSchedId === id) setEditingSchedId(null);
  };

  // Handlers: Quick Menu
  const handleAutoEstimateMenu = async () => {
    if (!menuNama.trim()) {
      setMenuEstimateError('Isi nama menu terlebih dahulu.');
      return;
    }
    setMenuEstimateError(null);
    setIsEstimatingMenu(true);
    try {
      const est = await estimateSingleFoodItem(menuNama, menuPorsi);
      setMenuKalori(String(est.kalori));
      setMenuProtein(String(est.protein));
      if (!menuPorsi.trim() && est.porsi) {
        setMenuPorsi(est.porsi);
      }
    } catch (err) {
      setMenuEstimateError(mapGeminiErrorMessage(err));
    } finally {
      setIsEstimatingMenu(false);
    }
  };

  const handleAddMenu = () => {
    const kal = parseInt(menuKalori, 10);
    const prot = parseFloat(menuProtein.replace(',', '.'));
    if (!menuNama.trim() || isNaN(kal) || isNaN(prot)) return;

    addQuickMenu({
      nama: menuNama.trim(),
      porsi: menuPorsi.trim() || '1 porsi',
      kalori: kal,
      protein: prot,
      kategori: menuKategori,
    });
    setMenuNama('');
    setMenuPorsi('');
    setMenuKalori('');
    setMenuProtein('');
    setMenuEstimateError(null);
  };

  // Handlers: Daftar Pantangan
  const handleAddPantangan = () => {
    const trimmed = newPantangan.trim();
    if (trimmed.length < 2) {
      setPantanganError('Nama pantangan minimal 2 karakter.');
      return;
    }
    if (
      profile.pantangan.some((p) => p.toLowerCase() === trimmed.toLowerCase())
    ) {
      setPantanganError('Item pantangan sudah ada di daftar.');
      return;
    }
    updateProfile({ pantangan: [...profile.pantangan, trimmed] });
    setNewPantangan('');
    setPantanganError(null);
  };

  const handleStartEditPantangan = (idx: number, value: string) => {
    animateLayout();
    setEditingPantanganIdx(idx);
    setEditPantanganText(value);
    setEditPantanganError(null);
  };

  const handleSaveEditPantangan = (idx: number) => {
    const trimmed = editPantanganText.trim();
    if (trimmed.length < 2) {
      setEditPantanganError('Nama pantangan minimal 2 karakter.');
      return;
    }
    if (
      profile.pantangan.some(
        (p, i) => i !== idx && p.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setEditPantanganError('Item pantangan sudah ada di daftar.');
      return;
    }
    const next = profile.pantangan.map((p, i) => (i === idx ? trimmed : p));
    updateProfile({ pantangan: next });
    setEditingPantanganIdx(null);
    setEditPantanganError(null);
  };

  const handleDeletePantangan = (idx: number) => {
    const next = profile.pantangan.filter((_, i) => i !== idx);
    updateProfile({ pantangan: next });
    if (editingPantanganIdx === idx) setEditingPantanganIdx(null);
  };

  // Handler: Reset Semua Data
  const handleConfirmReset = async () => {
    setIsResetting(true);
    try {
      await resetAppData();
      setIsResetModalVisible(false);
      router.replace('/onboarding' as never);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-[#0A0B0E]">
      <ScrollView
        className="flex-1 px-4 pt-3"
        contentContainerStyle={{ paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text className="mb-4 text-lg font-semibold tracking-tight text-[#F3F4F6]">
          Profil
        </Text>

        {/* 1. Kartu Target Fisik & Nutrisi */}
        <View className="mb-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              TARGET FISIK & NUTRISI
            </Text>
            {!isEditingTargets && (
              <Pressable
                onPress={() => {
                  animateLayout();
                  setTargetErrors({});
                  setIsEditingTargets(true);
                }}
                className="flex-row items-center gap-1 rounded-md border border-[#252A34] bg-[#1A1E26] px-2.5 py-1 active:border-[#F97316]"
              >
                <Pencil color="#F97316" size={12} strokeWidth={2} />
                <Text className="text-xs font-semibold text-[#F3F4F6]">Edit</Text>
              </Pressable>
            )}
          </View>

          {!isEditingTargets ? (
            <View className="gap-3">
              <View className="flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5">
                <Text className="text-xs text-[#8B949E]">Fase Program</Text>
                <Text className="text-xs font-bold text-[#F97316] tabular-nums">
                  {GOAL_MODE_DISPLAY[profile.goalMode]}
                </Text>
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1 rounded-lg border border-[#252A34] bg-[#1A1E26] p-3">
                  <Text className="text-xs text-[#8B949E]">Berat Awal</Text>
                  <Text className="mt-1 text-base font-bold text-[#F3F4F6] tabular-nums">
                    {profile.beratAwal.toFixed(1)} kg
                  </Text>
                </View>
                <View className="flex-1 rounded-lg border border-[#252A34] bg-[#1A1E26] p-3">
                  <Text className="text-xs text-[#8B949E]">Target Berat</Text>
                  <Text className="mt-1 text-base font-bold text-[#F3F4F6] tabular-nums">
                    {profile.beratTarget.toFixed(1)} kg
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1 rounded-lg border border-[#252A34] bg-[#1A1E26] p-3">
                  <Text className="text-xs text-[#8B949E]">Target Kalori</Text>
                  <Text className="mt-1 text-base font-bold text-[#F97316] tabular-nums">
                    {profile.targetKalori.toLocaleString('id-ID')} kkal
                  </Text>
                </View>
                <View className="flex-1 rounded-lg border border-[#252A34] bg-[#1A1E26] p-3">
                  <Text className="text-xs text-[#8B949E]">Target Protein</Text>
                  <Text className="mt-1 text-base font-bold text-[#38BDF8] tabular-nums">
                    {profile.targetProtein} g
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View>
              <Text className="mb-1.5 text-xs text-[#8B949E]">Fase Program</Text>
              <View className="mb-3 flex-row rounded-lg border border-[#1E232D] bg-[#0A0B0E] p-1">
                {GOAL_MODE_OPTIONS.map((opt) => {
                  const active = goalMode === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => handleSelectGoalMode(opt.key)}
                      className={`flex-1 items-center rounded-md py-2 ${
                        active ? 'bg-[#F97316]' : 'bg-transparent'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          active ? 'text-[#0A0B0E]' : 'text-[#8B949E]'
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text className="mb-1.5 text-xs text-[#8B949E]">Jenis Kelamin</Text>
              <View className="mb-3 flex-row gap-2">
                {GENDER_OPTIONS.map((g) => {
                  const active = jenisKelamin === g.key;
                  return (
                    <Pressable
                      key={g.key}
                      onPress={() => setJenisKelamin(g.key)}
                      className={`flex-1 items-center rounded-lg border py-2 ${
                        active
                          ? 'border-[#F97316] bg-[#F97316]/15'
                          : 'border-[#252A34] bg-[#1A1E26]'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          active ? 'text-[#F97316]' : 'text-[#8B949E]'
                        }`}
                      >
                        {g.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View className="mb-3 flex-row gap-3">
                <View className="flex-1">
                  <Text className="mb-1 text-xs text-[#8B949E]">
                    Tinggi Badan (cm)
                  </Text>
                  <TextInput
                    value={tinggiCm}
                    onChangeText={(v) => setTinggiCm(sanitizeInteger(v))}
                    keyboardType="number-pad"
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
                  />
                  {targetErrors.tinggiCm && (
                    <Text className="mt-1 text-xs text-[#EF4444]">
                      {targetErrors.tinggiCm}
                    </Text>
                  )}
                </View>
                <View className="flex-1">
                  <Text className="mb-1 text-xs text-[#8B949E]">
                    Usia (tahun)
                  </Text>
                  <TextInput
                    value={usia}
                    onChangeText={(v) => setUsia(sanitizeInteger(v))}
                    keyboardType="number-pad"
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
                  />
                  {targetErrors.usia && (
                    <Text className="mt-1 text-xs text-[#EF4444]">
                      {targetErrors.usia}
                    </Text>
                  )}
                </View>
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="mb-1 text-xs text-[#8B949E]">
                    Berat Awal (kg)
                  </Text>
                  <TextInput
                    value={beratAwal}
                    onChangeText={(v) => setBeratAwal(sanitizeDecimal(v))}
                    keyboardType="decimal-pad"
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
                  />
                  {targetErrors.beratAwal && (
                    <Text className="mt-1 text-xs text-[#EF4444]">
                      {targetErrors.beratAwal}
                    </Text>
                  )}
                </View>
                <View className="flex-1">
                  <Text className="mb-1 text-xs text-[#8B949E]">
                    Target Berat (kg)
                  </Text>
                  <TextInput
                    value={beratTarget}
                    onChangeText={(v) => setBeratTarget(sanitizeDecimal(v))}
                    keyboardType="decimal-pad"
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
                  />
                  {targetErrors.beratTarget && (
                    <Text className="mt-1 text-xs text-[#EF4444]">
                      {targetErrors.beratTarget}
                    </Text>
                  )}
                </View>
              </View>

              <Text className="mb-1.5 mt-3 text-xs text-[#8B949E]">
                Tingkat Aktivitas
              </Text>
              <View className="gap-1.5">
                {ACTIVITY_OPTIONS.map((opt) => {
                  const active = tingkatAktivitas === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setTingkatAktivitas(opt.key)}
                      className={`rounded-lg border px-3 py-2 ${
                        active
                          ? 'border-[#F97316] bg-[#F97316]/15'
                          : 'border-[#252A34] bg-[#1A1E26]'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          active ? 'text-[#F97316]' : 'text-[#F3F4F6]'
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={() => handleCalculateTargets()}
                className="mt-3 flex-row items-center justify-center gap-2 rounded-lg bg-[#F97316] py-2.5 active:opacity-90"
              >
                <Calculator color="#0A0B0E" size={14} strokeWidth={2} />
                <Text className="text-xs font-bold text-[#0A0B0E]">
                  Hitung Target Otomatis
                </Text>
              </Pressable>

              {targetCalcReason && (
                <View className="mt-2.5 rounded-lg border border-[#38BDF8]/40 bg-[#1A1E26] p-2.5">
                  <Text className="text-xs leading-4 text-[#F3F4F6] tabular-nums">
                    {targetCalcReason}
                  </Text>
                </View>
              )}

              <View className="mt-3 flex-row gap-3">
                <View className="flex-1">
                  <Text className="mb-1 text-xs text-[#8B949E]">
                    Target Kalori (kkal)
                  </Text>
                  <TextInput
                    value={targetKalori}
                    onChangeText={(v) => setTargetKalori(sanitizeInteger(v))}
                    keyboardType="number-pad"
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
                  />
                  {targetErrors.targetKalori && (
                    <Text className="mt-1 text-xs text-[#EF4444]">
                      {targetErrors.targetKalori}
                    </Text>
                  )}
                </View>
                <View className="flex-1">
                  <Text className="mb-1 text-xs text-[#8B949E]">
                    Target Protein (g)
                  </Text>
                  <TextInput
                    value={targetProtein}
                    onChangeText={(v) => setTargetProtein(sanitizeInteger(v))}
                    keyboardType="number-pad"
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
                  />
                  {targetErrors.targetProtein && (
                    <Text className="mt-1 text-xs text-[#EF4444]">
                      {targetErrors.targetProtein}
                    </Text>
                  )}
                </View>
              </View>

              <View className="mt-4 flex-row gap-2.5">
                <Pressable
                  onPress={handleCancelTargets}
                  className="flex-1 items-center rounded-lg border border-[#252A34] bg-[#1A1E26] py-2.5 active:opacity-80"
                >
                  <Text className="text-sm font-semibold text-[#F3F4F6]">
                    Batal
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveTargets}
                  className="flex-1 items-center rounded-lg bg-[#F97316] py-2.5 active:opacity-90"
                >
                  <Text className="text-sm font-bold text-[#0A0B0E]">
                    Simpan
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* 2. Kartu Jadwal Harian */}
        <View className="mb-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              JADWAL HARIAN ({profile.mealSchedules.length})
            </Text>
            <Pressable
              onPress={() => {
                animateLayout();
                const nextState = !isEditingSchedules;
                setIsEditingSchedules(nextState);
                if (!nextState) {
                  setShowAddScheduleForm(false);
                  setEditingSchedId(null);
                  setSchedError(null);
                  setEditSchedError(null);
                }
              }}
              className="flex-row items-center gap-1 rounded-md border border-[#252A34] bg-[#1A1E26] px-2.5 py-1 active:border-[#F97316]"
            >
              {isEditingSchedules ? (
                <Text className="text-xs font-semibold text-[#F97316]">
                  Selesai
                </Text>
              ) : (
                <>
                  <Pencil color="#F97316" size={12} strokeWidth={2} />
                  <Text className="text-xs font-semibold text-[#F3F4F6]">
                    Edit
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          {/* Jam Bangun & Jam Tidur */}
          <View className="mb-3 flex-row gap-2.5">
            <View className="flex-1 rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5">
              <Text className="text-xs text-[#8B949E]">Jam Bangun</Text>
              {isEditingSchedules ? (
                <Pressable
                  onPress={() => setTimePickerTarget('bangun')}
                  className="mt-1 flex-row items-center justify-between rounded border border-[#252A34] bg-[#12151B] px-2.5 py-1.5 active:border-[#F97316]"
                >
                  <Text className="text-sm font-bold text-[#F3F4F6] tabular-nums">
                    {profile.jamBangun}
                  </Text>
                  <Clock color="#F97316" size={14} strokeWidth={1.75} />
                </Pressable>
              ) : (
                <Text className="mt-0.5 text-sm font-bold text-[#F3F4F6] tabular-nums">
                  {profile.jamBangun}
                </Text>
              )}
            </View>

            <View className="flex-1 rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5">
              <Text className="text-xs text-[#8B949E]">Jam Tidur</Text>
              {isEditingSchedules ? (
                <Pressable
                  onPress={() => setTimePickerTarget('tidur')}
                  className="mt-1 flex-row items-center justify-between rounded border border-[#252A34] bg-[#12151B] px-2.5 py-1.5 active:border-[#F97316]"
                >
                  <Text className="text-sm font-bold text-[#F3F4F6] tabular-nums">
                    {profile.jamTidur}
                  </Text>
                  <Clock color="#F97316" size={14} strokeWidth={1.75} />
                </Pressable>
              ) : (
                <Text className="mt-0.5 text-sm font-bold text-[#F3F4F6] tabular-nums">
                  {profile.jamTidur}
                </Text>
              )}
            </View>
          </View>

          <View className="gap-2">
            {profile.mealSchedules.map((sched) => {
              const isEditingRow = isEditingSchedules && editingSchedId === sched.id;
              return (
                <View
                  key={sched.id}
                  className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5"
                >
                  {isEditingRow ? (
          <View className="gap-2">
                      <View className="flex-row items-center gap-2">
                        <Pressable
                          onPress={() => setTimePickerTarget('edit')}
                          className="flex-row items-center gap-1.5 rounded-lg border border-[#252A34] bg-[#12151B] px-2.5 py-2"
                        >
                          <Clock color="#F97316" size={13} strokeWidth={1.75} />
                          <Text className="text-xs font-bold text-[#F3F4F6] tabular-nums">
                            {editSchedTime}
                          </Text>
                        </Pressable>
                        <TextInput
                          value={editSchedLabel}
                          onChangeText={setEditSchedLabel}
                          placeholder="Label pengingat"
                          placeholderTextColor="#8B949E"
                          className="flex-1 rounded-lg border border-[#252A34] bg-[#12151B] px-2.5 py-1.5 text-xs text-[#F3F4F6]"
                        />
                        <Pressable
                          onPress={() => handleSaveEditSchedule(sched.id)}
                          className="rounded-lg bg-[#F97316] p-2"
                        >
                          <Check color="#0A0B0E" size={14} strokeWidth={2.5} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setEditingSchedId(null);
                            setEditSchedError(null);
                          }}
                          className="rounded-lg border border-[#252A34] bg-[#12151B] p-2"
                        >
                          <X color="#8B949E" size={14} strokeWidth={1.75} />
                        </Pressable>
                      </View>
                      {editSchedError && (
                        <Text className="text-xs text-[#EF4444]">
                          {editSchedError}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center gap-3">
                        <Text className="text-sm font-bold text-[#F97316] tabular-nums">
                          {sched.waktu}
                        </Text>
                        <Text className="text-sm font-medium text-[#F3F4F6]">
                          {sched.label}
                        </Text>
                      </View>
                      {isEditingSchedules && (
                        <View className="flex-row items-center gap-1.5">
                          <Pressable
                            onPress={() => handleStartEditSchedule(sched)}
                            hitSlop={8}
                            className="rounded-lg border border-[#252A34] bg-[#12151B] p-1.5"
                          >
                            <Pencil color="#8B949E" size={14} strokeWidth={1.75} />
                          </Pressable>
                          <Pressable
                            onPress={() => handleDeleteSchedule(sched.id)}
                            hitSlop={8}
                            className="rounded-lg border border-[#252A34] bg-[#12151B] p-1.5"
                          >
                            <Trash2 color="#EF4444" size={14} strokeWidth={1.75} />
                          </Pressable>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          {isEditingSchedules && (
            <View className="mt-3">
              {!showAddScheduleForm ? (
                <Pressable
                  onPress={() => {
                    animateLayout();
                    setSchedError(null);
                    setShowAddScheduleForm(true);
                  }}
                  className="flex-row items-center justify-center gap-1.5 rounded-lg border border-[#252A34] bg-[#1A1E26] py-2.5 active:border-[#F97316]"
                >
                  <Plus color="#F97316" size={15} strokeWidth={2} />
                  <Text className="text-xs font-semibold text-[#F3F4F6]">
                    Tambah Jadwal
                  </Text>
                </Pressable>
              ) : (
                <View className="gap-2 rounded-lg border border-[#252A34] bg-[#1A1E26] p-3">
                  <View className="flex-row items-center gap-2">
                    <Pressable
                      onPress={() => setTimePickerTarget('new')}
                      className="flex-row items-center gap-1.5 rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2"
                    >
                      <Clock color="#F97316" size={14} strokeWidth={1.75} />
                      <Text className="text-sm font-bold text-[#F3F4F6] tabular-nums">
                        {newSchedTime}
                      </Text>
                    </Pressable>
                    <TextInput
                      value={newSchedLabel}
                      onChangeText={setNewSchedLabel}
                      placeholder="Label (mis. Sarapan)"
                      placeholderTextColor="#8B949E"
                      className="flex-1 rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2 text-sm text-[#F3F4F6]"
                    />
                  </View>
                  {schedError && (
                    <Text className="text-xs text-[#EF4444]">{schedError}</Text>
                  )}
                  <View className="flex-row gap-2">
                    <Pressable
                      onPress={() => {
                        setShowAddScheduleForm(false);
                        setSchedError(null);
                      }}
                      className="flex-1 items-center rounded-lg border border-[#252A34] bg-[#12151B] py-2"
                    >
                      <Text className="text-xs font-semibold text-[#8B949E]">
                        Batal
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleAddSchedule}
                      className="flex-1 items-center rounded-lg bg-[#F97316] py-2 active:opacity-90"
                    >
                      <Text className="text-xs font-bold text-[#0A0B0E]">
                        Tambahkan
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        {/* 3. Segmented Control: Quick Menu & Katalog Gizi */}
        <View className="mb-5">
          <View className="mb-3 flex-row rounded-xl border border-[#2A303C] bg-[#12151B] p-1">
            <Pressable
              onPress={() => setActiveMenuTab('quick_menu')}
              className={`flex-1 items-center rounded-lg py-2.5 ${
                activeMenuTab === 'quick_menu' ? 'bg-[#F97316]' : 'bg-transparent'
              }`}
            >
              <Text
                className={`text-xs font-bold tabular-nums ${
                  activeMenuTab === 'quick_menu'
                    ? 'text-[#0A0B0E]'
                    : 'text-[#8B949E]'
                }`}
              >
                Quick Menu ({quickMenus.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveMenuTab('katalog_gizi')}
              className={`flex-1 items-center rounded-lg py-2.5 ${
                activeMenuTab === 'katalog_gizi'
                  ? 'bg-[#F97316]'
                  : 'bg-transparent'
              }`}
            >
              <Text
                className={`text-xs font-bold tabular-nums ${
                  activeMenuTab === 'katalog_gizi'
                    ? 'text-[#0A0B0E]'
                    : 'text-[#8B949E]'
                }`}
              >
                Katalog Gizi ({catalogEntries.length})
              </Text>
            </Pressable>
          </View>

          {activeMenuTab === 'quick_menu' ? (
            <View className="rounded-xl border border-[#252A34] bg-[#12151B] p-4">

          <View className="mb-4 gap-2.5 rounded-lg border border-[#252A34] bg-[#1A1E26] p-3">
            <TextInput
              value={menuNama}
              onChangeText={setMenuNama}
              placeholder="Nama menu (mis. Susu Dancow 3 sdm)"
              placeholderTextColor="#8B949E"
              className="rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2 text-sm text-[#F3F4F6]"
            />
            <TextInput
              value={menuPorsi}
              onChangeText={setMenuPorsi}
              placeholder="Porsi / catatan (opsional)"
              placeholderTextColor="#8B949E"
              className="rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2 text-sm text-[#F3F4F6]"
            />

            <Pressable
              onPress={handleAutoEstimateMenu}
              disabled={isEstimatingMenu}
              className="flex-row items-center justify-center gap-2 rounded-lg border border-[#252A34] bg-[#12151B] py-2 active:border-[#F97316]"
            >
              {isEstimatingMenu ? (
                <ActivityIndicator color="#F97316" size="small" />
              ) : (
                <Sparkles color="#F97316" size={14} strokeWidth={1.75} />
              )}
              <Text className="text-xs font-semibold text-[#F3F4F6]">
                {isEstimatingMenu ? 'Menghitung...' : 'Hitung Otomatis'}
              </Text>
            </Pressable>

            {menuEstimateError && (
              <Text className="text-xs text-[#EF4444]">{menuEstimateError}</Text>
            )}

            <View className="flex-row gap-2">
              <TextInput
                value={menuKalori}
                onChangeText={(v) => setMenuKalori(sanitizeInteger(v))}
                keyboardType="number-pad"
                placeholder="Kalori (kkal)"
                placeholderTextColor="#8B949E"
                className="flex-1 rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2 text-sm text-[#F3F4F6] tabular-nums"
              />
              <TextInput
                value={menuProtein}
                onChangeText={(v) => setMenuProtein(sanitizeDecimal(v))}
                keyboardType="decimal-pad"
                placeholder="Protein (g)"
                placeholderTextColor="#8B949E"
                className="flex-1 rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2 text-sm text-[#F3F4F6] tabular-nums"
              />
            </View>

            <View className="flex-row items-center justify-between gap-2 pt-1">
              <View className="flex-row gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = menuKategori === cat.key;
                  return (
                    <Pressable
                      key={cat.key}
                      onPress={() => setMenuKategori(cat.key)}
                      className={`rounded-md border px-2.5 py-1.5 ${
                        active
                          ? 'border-[#F97316] bg-[#F97316]/15'
                          : 'border-[#252A34] bg-[#12151B]'
                      }`}
                    >
                      <Text
                        className={`text-xs font-medium ${
                          active ? 'text-[#F97316]' : 'text-[#8B949E]'
                        }`}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={handleAddMenu}
                className="flex-row items-center gap-1 rounded-lg bg-[#F97316] px-3 py-1.5 active:opacity-90"
              >
                <Plus color="#0A0B0E" size={14} strokeWidth={2} />
                <Text className="text-xs font-bold text-[#0A0B0E]">Tambah</Text>
              </Pressable>
            </View>
          </View>

          <View className="gap-2">
            {quickMenus.map((menu) => (
              <View
                key={menu.id}
                className="flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5"
              >
                <View className="flex-1 pr-2">
                  <Text
                    numberOfLines={1}
                    className="text-sm font-medium text-[#F3F4F6]"
                  >
                    {menu.nama}
                  </Text>
                  <Text className="mt-0.5 text-xs text-[#8B949E] tabular-nums">
                    {menu.porsi} · {menu.kalori} kkal · {menu.protein}g P
                  </Text>
                </View>

                <Pressable
                  onPress={() => removeQuickMenu(menu.id)}
                  hitSlop={8}
                  className="rounded-lg border border-[#252A34] bg-[#12151B] p-1.5 active:border-[#EF4444]"
                >
                  <Trash2 color="#EF4444" size={15} strokeWidth={1.75} />
                </Pressable>
              </View>
            ))}
          </View>
        </View>
          ) : (
            <View className="rounded-xl border border-[#252A34] bg-[#12151B] p-4">
              {/* Search Bar */}
              <View className="mb-3 flex-row items-center rounded-lg border border-[#2A303C] bg-[#1A1E26] px-3 py-2">
                <Search color="#8B949E" size={16} strokeWidth={1.75} />
                <TextInput
                  value={catalogSearch}
                  onChangeText={setCatalogSearch}
                  placeholder="Cari nama makanan atau porsi..."
                  placeholderTextColor="#8B949E"
                  className="ml-2.5 flex-1 text-sm text-[#F3F4F6]"
                />
                {catalogSearch.length > 0 && (
                  <Pressable onPress={() => setCatalogSearch('')} hitSlop={8}>
                    <X color="#8B949E" size={16} strokeWidth={1.75} />
                  </Pressable>
                )}
              </View>

              {/* 6 Chip Sorting */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
              >
                {CATALOG_SORT_OPTIONS.map((opt) => {
                  const active = catalogSort === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setCatalogSort(opt.key)}
                      className={`rounded-md border px-2.5 py-1.5 ${
                        active
                          ? 'border-[#F97316] bg-[#F97316]/15'
                          : 'border-[#252A34] bg-[#1A1E26]'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          active ? 'text-[#F97316]' : 'text-[#8B949E]'
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {catalogBanner && (
                <View className="mb-3 rounded-lg border border-[#22C55E]/40 bg-[#1A1E26] px-3 py-2">
                  <Text className="text-xs font-medium text-[#22C55E]">
                    {catalogBanner}
                  </Text>
                </View>
              )}

              {filteredCatalog.length === 0 ? (
                <View className="items-center rounded-lg border border-[#252A34] bg-[#1A1E26] px-4 py-8">
                  <Database color="#8B949E" size={22} strokeWidth={1.75} />
                  <Text className="mt-2 text-sm font-medium text-[#F3F4F6]">
                    {catalogEntries.length === 0
                      ? 'Katalog Gizi masih kosong'
                      : 'Tidak ada item yang cocok'}
                  </Text>
                  <Text className="mt-1 text-center text-xs leading-4 text-[#8B949E]">
                    {catalogEntries.length === 0
                      ? 'Hasil Hitung Otomatis AI akan tersimpan otomatis di sini.'
                      : 'Coba kata kunci pencarian lain.'}
                  </Text>
                </View>
              ) : (
                <View className="gap-2.5">
                  {filteredCatalog.map((entry) => {
                    const { nama, porsi } = parseCacheKey(entry.cacheKey);
                    const dateLabel = formatUpdatedAt(entry.updatedAt);

                    return (
                      <View
                        key={entry.cacheKey}
                        className="rounded-lg border border-[#252A34] bg-[#1A1E26] p-3"
                      >
                        <View className="flex-row items-start justify-between gap-2">
                          <View className="flex-1">
                            <Text className="text-sm font-semibold text-[#F3F4F6]">
                              {nama}
                            </Text>
                            <Text className="mt-0.5 text-xs text-[#8B949E]">
                              {porsi}
                              {dateLabel ? ` · ${dateLabel}` : ''}
                            </Text>
                          </View>

                          <View className="items-end">
                            <Text className="text-sm font-bold text-[#F97316] tabular-nums">
                              {entry.calories.toLocaleString('id-ID')} kkal
                            </Text>
                            <Text className="text-xs font-semibold text-[#38BDF8] tabular-nums">
                              {entry.protein} g P
                            </Text>
                          </View>
                        </View>

                        <View className="mt-2.5 flex-row items-center justify-end gap-2 border-t border-[#252A34] pt-2">
                          <Pressable
                            onPress={() => handleCopyCatalogToQuickMenu(entry)}
                            className="flex-row items-center gap-1 rounded-md border border-[#252A34] bg-[#12151B] px-2.5 py-1.5 active:border-[#F97316]"
                          >
                            <Plus color="#F97316" size={13} strokeWidth={2} />
                            <Text className="text-xs font-semibold text-[#F3F4F6]">
                              Quick Menu
                            </Text>
                          </Pressable>

                          <Pressable
                            onPress={() => void handleDeleteCatalogItem(entry.cacheKey)}
                            hitSlop={8}
                            className="rounded-md border border-[#252A34] bg-[#12151B] p-1.5 active:border-[#EF4444]"
                          >
                            <Trash2 color="#EF4444" size={14} strokeWidth={1.75} />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </View>

        {/* 4. Kartu Daftar Pantangan (Read-only -> Edit) */}
        <View className="mb-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              DAFTAR PANTANGAN ({profile.pantangan.length})
            </Text>
            <Pressable
              onPress={() => {
                animateLayout();
                const nextState = !isEditingPantangan;
                setIsEditingPantangan(nextState);
                if (!nextState) {
                  setEditingPantanganIdx(null);
                  setPantanganError(null);
                  setEditPantanganError(null);
                }
              }}
              className="flex-row items-center gap-1 rounded-md border border-[#252A34] bg-[#1A1E26] px-2.5 py-1 active:border-[#F97316]"
            >
              {isEditingPantangan ? (
                <Text className="text-xs font-semibold text-[#F97316]">
                  Selesai
                </Text>
              ) : (
                <>
                  <Pencil color="#F97316" size={12} strokeWidth={2} />
                  <Text className="text-xs font-semibold text-[#F3F4F6]">
                    Edit
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          <Text className="mb-3 mt-1 text-xs text-[#8B949E]">
            Digunakan AI untuk menandai bahan pantangan saat memindai foto makanan.
          </Text>

          {isEditingPantangan && (
            <View className="mb-3">
              <View className="flex-row gap-2">
                <TextInput
                  value={newPantangan}
                  onChangeText={setNewPantangan}
                  placeholder="Tambah pantangan baru..."
                  placeholderTextColor="#8B949E"
                  className="flex-1 rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2 text-sm text-[#F3F4F6]"
                />
                <Pressable
                  onPress={handleAddPantangan}
                  className="items-center justify-center rounded-lg bg-[#F97316] px-3 active:opacity-90"
                >
                  <Plus color="#0A0B0E" size={16} strokeWidth={2.25} />
                </Pressable>
              </View>
              {pantanganError && (
                <Text className="mt-1 text-xs text-[#EF4444]">
                  {pantanganError}
                </Text>
              )}
            </View>
          )}

          <View className="gap-2">
            {profile.pantangan.map((item, idx) => {
              const isEditingRow =
                isEditingPantangan && editingPantanganIdx === idx;
              return (
                <View
                  key={`${item}-${idx}`}
                  className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5"
                >
                  {isEditingRow ? (
                    <View className="gap-1.5">
                      <View className="flex-row items-center gap-2">
                        <TextInput
                          value={editPantanganText}
                          onChangeText={setEditPantanganText}
                          className="flex-1 rounded border border-[#252A34] bg-[#12151B] px-2 py-1 text-xs text-[#F3F4F6]"
                        />
                        <Pressable
                          onPress={() => handleSaveEditPantangan(idx)}
                          className="rounded bg-[#F97316] p-1.5"
                        >
                          <Check color="#0A0B0E" size={14} strokeWidth={2.5} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setEditingPantanganIdx(null);
                            setEditPantanganError(null);
                          }}
                          className="rounded border border-[#252A34] bg-[#12151B] p-1.5"
                        >
                          <X color="#8B949E" size={14} strokeWidth={1.75} />
                        </Pressable>
                      </View>
                      {editPantanganError && (
                        <Text className="text-xs text-[#EF4444]">
                          {editPantanganError}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <View className="flex-row items-center justify-between">
                      <Text className="flex-1 pr-2 text-sm font-medium text-[#F3F4F6]">
                        {item}
                      </Text>
                      {isEditingPantangan && (
                        <View className="flex-row items-center gap-1.5">
                          <Pressable
                            onPress={() => handleStartEditPantangan(idx, item)}
                            hitSlop={8}
                            className="rounded-lg border border-[#252A34] bg-[#12151B] p-1.5"
                          >
                            <Pencil color="#8B949E" size={14} strokeWidth={1.75} />
                          </Pressable>
                          <Pressable
                            onPress={() => handleDeletePantangan(idx)}
                            hitSlop={8}
                            className="rounded-lg border border-[#252A34] bg-[#12151B] p-1.5"
                          >
                            <Trash2 color="#EF4444" size={14} strokeWidth={1.75} />
                          </Pressable>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* 5. Kunci Akses AI (BYOK) */}
        <View className="mb-5 rounded-xl border border-[#1E232D] bg-[#12151B] p-4">
          <View className="mb-2.5 flex-row items-center justify-between">
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              KUNCI AKSES AI
            </Text>
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={() => setApiKeyGuideVisible(true)}
                className="flex-row items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-1"
              >
                <KeyRound color="#38BDF8" size={12} strokeWidth={2} />
                <Text className="text-[11px] font-semibold text-[#38BDF8]">
                  Cara Ambil API Key
                </Text>
              </Pressable>
              {!isEditingApiKey && (
                <Pressable
                  onPress={() => {
                    animateLayout();
                    setApiKeyError(null);
                    setIsEditingApiKey(true);
                  }}
                  className="flex-row items-center gap-1 rounded-md border border-[#252A34] bg-[#1A1E26] px-2.5 py-1 active:border-[#F97316]"
                >
                  <Pencil color="#F97316" size={12} strokeWidth={2} />
                  <Text className="text-xs font-semibold text-[#F3F4F6]">
                    Edit
                  </Text>
                </Pressable>
              )}
            </View>
          </View>

          {!isEditingApiKey ? (
            <View className="flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5">
              <Text className="flex-1 text-xs font-medium text-[#F3F4F6] tabular-nums">
                {profile.geminiApiKey
                  ? showApiKey
                    ? profile.geminiApiKey
                    : `${profile.geminiApiKey.slice(0, 8)}••••••••••••${profile.geminiApiKey.slice(-4)}`
                  : 'Menggunakan konfigurasi bawaan / belum diisi'}
              </Text>
              {profile.geminiApiKey.length > 0 && (
                <Pressable
                  onPress={() => setShowApiKey((prev) => !prev)}
                  hitSlop={8}
                  className="pl-2"
                >
                  {showApiKey ? (
                    <EyeOff color="#8B949E" size={15} strokeWidth={1.75} />
                  ) : (
                    <Eye color="#8B949E" size={15} strokeWidth={1.75} />
                  )}
                </Pressable>
              )}
            </View>
          ) : (
            <View className="gap-2.5">
              <View className="flex-row items-center rounded-lg border border-[#252A34] bg-[#1A1E26] px-3">
                <TextInput
                  value={apiKeyInput}
                  onChangeText={setApiKeyInput}
                  secureTextEntry={!showApiKey}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="Tempel API Key Google AI Studio (AIza...)"
                  placeholderTextColor="#8B949E"
                  className="flex-1 py-2.5 text-sm text-[#F3F4F6]"
                />
                <Pressable
                  onPress={() => setShowApiKey((prev) => !prev)}
                  hitSlop={8}
                  className="pl-2"
                >
                  {showApiKey ? (
                    <EyeOff color="#8B949E" size={16} strokeWidth={1.75} />
                  ) : (
                    <Eye color="#8B949E" size={16} strokeWidth={1.75} />
                  )}
                </Pressable>
              </View>

              {apiKeyError && (
                <Text className="text-xs text-[#EF4444]">{apiKeyError}</Text>
              )}

              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => {
                    animateLayout();
                    setApiKeyInput(profile.geminiApiKey);
                    setApiKeyError(null);
                    setIsEditingApiKey(false);
                  }}
                  className="flex-1 items-center rounded-lg border border-[#252A34] bg-[#1A1E26] py-2.5"
                >
                  <Text className="text-xs font-semibold text-[#F3F4F6]">
                    Batal
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveApiKey}
                  className="flex-1 items-center rounded-lg bg-[#F97316] py-2.5 active:opacity-90"
                >
                  <Text className="text-xs font-bold text-[#0A0B0E]">
                    Simpan Key
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* 6. Zona Bahaya */}
        <View className="rounded-xl border border-[#EF4444]/40 bg-[#12151B] p-4">
          <Text className="mb-1 text-xs font-medium uppercase tracking-wider text-[#EF4444]">
            ZONA BAHAYA
          </Text>
          <Text className="mb-3 text-xs text-[#8B949E]">
            Menghapus seluruh data lokal SQLite, jadwal notifikasi, dan mengembalikan aplikasi ke pengaturan awal.
          </Text>
          <Pressable
            onPress={() => setIsResetModalVisible(true)}
            className="items-center rounded-lg border border-[#EF4444] bg-[#EF4444]/15 py-3 active:opacity-80"
          >
            <Text className="text-sm font-semibold text-[#EF4444]">
              Reset Semua Data
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Modal Panduan Cara Ambil API Key */}
      <ApiKeyGuideModal
        visible={apiKeyGuideVisible}
        onClose={() => setApiKeyGuideVisible(false)}
      />

      {/* Custom Dark Telemetry Time Picker Modal */}
      <DarkTimePickerModal
        visible={timePickerTarget !== null}
        initialTime={
          timePickerTarget === 'edit'
            ? editSchedTime
            : timePickerTarget === 'bangun'
              ? profile.jamBangun
              : timePickerTarget === 'tidur'
                ? profile.jamTidur
                : newSchedTime
        }
        onCancel={() => setTimePickerTarget(null)}
        onConfirm={(pickedTime) => {
          if (timePickerTarget === 'edit') {
            setEditSchedTime(pickedTime);
          } else if (timePickerTarget === 'new') {
            setNewSchedTime(pickedTime);
          } else if (timePickerTarget === 'bangun') {
            updateProfile({ jamBangun: pickedTime });
          } else if (timePickerTarget === 'tidur') {
            updateProfile({ jamTidur: pickedTime });
          }
          setTimePickerTarget(null);
        }}
      />

      {/* Custom Dark Telemetry Reset Confirmation Modal */}
      <Modal
        visible={isResetModalVisible}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => {
          if (!isResetting) setIsResetModalVisible(false);
        }}
      >
        <View className="flex-1 justify-center bg-black/80 px-5">
          <View className="rounded-xl border border-[#EF4444]/40 bg-[#12151B] p-5">
            <Text className="text-xs font-bold uppercase tracking-widest text-[#EF4444]">
              KONFIRMASI RESET
            </Text>
            <Text className="mt-1.5 text-lg font-bold text-[#F3F4F6]">
              Hapus Semua Data Permanen?
            </Text>
            <Text className="mt-2 text-sm leading-5 text-[#8B949E]">
              Profil, seluruh log makanan harian, riwayat berat badan, quick menu, dan jadwal pengingat akan dihapus dari perangkat dan aplikasi kembali ke layar awal.
            </Text>

            <View className="mt-6 flex-row gap-3">
              <Pressable
                onPress={() => setIsResetModalVisible(false)}
                disabled={isResetting}
                className="flex-1 items-center rounded-lg border border-[#2A303C] bg-[#1A1F29] py-3 active:opacity-80"
              >
                <Text className="text-sm font-semibold text-[#F3F4F6]">
                  Batal
                </Text>
              </Pressable>

              <Pressable
                onPress={handleConfirmReset}
                disabled={isResetting}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-lg bg-[#EF4444] py-3 active:opacity-90"
              >
                {isResetting ? (
                  <ActivityIndicator color="#0A0B0E" size="small" />
                ) : null}
                <Text className="text-sm font-bold text-[#0A0B0E]">
                  {isResetting ? 'Menghapus...' : 'Ya, Reset Data'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
