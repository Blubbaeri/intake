import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Calculator, Check, Clock, Eye, EyeOff, KeyRound } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import { ApiKeyGuideModal } from '@/components/ApiKeyGuideModal';
import { DarkTimePickerModal } from '@/components/DarkTimePickerModal';
import { calculateBulkingTargets } from '@/utils/nutritionCalculator';
import { buildDefaultSchedulesFromSleep } from '@/services/notifications';
import { ActivityLevel, BodyType, Gender, GoalMode } from '@/types';

const GOAL_MODE_OPTIONS: { key: GoalMode; label: string }[] = [
  { key: 'cutting', label: 'Cutting' },
  { key: 'maintain', label: 'Maintain' },
  { key: 'bulking', label: 'Bulking' },
];

const GENDER_OPTIONS: { key: Gender; label: string }[] = [
  { key: 'pria', label: 'Pria' },
  { key: 'wanita', label: 'Wanita' },
];

const ACTIVITY_OPTIONS: { key: ActivityLevel; label: string }[] = [
  { key: 'jarang_olahraga', label: 'Jarang Olahraga' },
  { key: 'latihan_2_3x', label: 'Latihan 2-3x / Minggu' },
  { key: 'latihan_4_5x', label: 'Latihan 4-5x / Minggu' },
];

const BODY_TYPES: { key: BodyType; label: string }[] = [
  { key: 'ectomorph', label: 'Ectomorph' },
  { key: 'skinny_fat', label: 'Skinny Fat' },
  { key: 'normal', label: 'Normal' },
];

const PANTANGAN_OPTIONS = [
  'Roti-rotian',
  'Makanan Pedas',
  'Kacang-kacangan',
  'Susu Cair 1L',
  'Seafood',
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

export default function OnboardingScreen() {
  const router = useRouter();
  const { profile, updateProfile } = useApp();

  const [jenisKelamin, setJenisKelamin] = useState<Gender>(profile.jenisKelamin);
  const [goalMode, setGoalMode] = useState<GoalMode>(profile.goalMode);
  const [tinggiCm, setTinggiCm] = useState(String(profile.tinggiCm));
  const [usia, setUsia] = useState(String(profile.usia));
  const [beratAwal, setBeratAwal] = useState(String(profile.beratAwal));
  const [beratTarget, setBeratTarget] = useState(String(profile.beratTarget));
  const [tingkatAktivitas, setTingkatAktivitas] = useState<ActivityLevel>(
    profile.tingkatAktivitas
  );
  const [tipeBadan, setTipeBadan] = useState<BodyType>(profile.tipeBadan);
  const [targetKalori, setTargetKalori] = useState(String(profile.targetKalori));
  const [targetProtein, setTargetProtein] = useState(String(profile.targetProtein));

  const [jamBangun, setJamBangun] = useState(profile.jamBangun);
  const [jamTidur, setJamTidur] = useState(profile.jamTidur);
  const [timePickerTarget, setTimePickerTarget] = useState<
    'bangun' | 'tidur' | null
  >(null);
  const [pantangan, setPantangan] = useState<string[]>(profile.pantangan);
  const [apiKey, setApiKey] = useState<string>(
    () => profile.geminiApiKey || process.env.EXPO_PUBLIC_GEMINI_API_KEY || ''
  );
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyGuideVisible, setApiKeyGuideVisible] = useState(false);

  const isApiKeyValid = apiKey.trim().length >= 20;

  const [calcReason, setCalcReason] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    tinggiCm?: string;
    usia?: string;
    beratAwal?: string;
    beratTarget?: string;
    targetKalori?: string;
    targetProtein?: string;
    jadwal?: string;
  }>({});

  const togglePantangan = (item: string) => {
    setPantangan((prev) =>
      prev.includes(item) ? prev.filter((p) => p !== item) : [...prev, item]
    );
  };

  const validatePhysicalInputs = () => {
    const errors: typeof fieldErrors = {};
    const tinggi = parseInt(tinggiCm, 10);
    const age = parseInt(usia, 10);
    const awal = parseFloat(beratAwal);
    const target = parseFloat(beratTarget);

    if (isNaN(tinggi) || tinggi < 120 || tinggi > 230) {
      errors.tinggiCm = 'Tinggi badan harus 120 - 230 cm.';
    }
    if (isNaN(age) || age < 14 || age > 80) {
      errors.usia = 'Usia harus 14 - 80 tahun.';
    }
    if (isNaN(awal) || awal < 25 || awal > 250) {
      errors.beratAwal = 'Berat awal harus 25 - 250 kg.';
    }
    if (isNaN(target) || target < 25 || target > 250) {
      errors.beratTarget = 'Target berat harus 25 - 250 kg.';
    }

    return { errors, tinggi, age, awal, target };
  };

  const handleCalculateTargets = (modeOverride?: GoalMode) => {
    const { errors, tinggi, age, awal, target } = validatePhysicalInputs();
    if (Object.keys(errors).length > 0) {
      if (!modeOverride) {
        setFieldErrors(errors);
      }
      return;
    }

    setFieldErrors({});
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
    setCalcReason(res.alasanSingkat);
  };

  const handleSelectGoalMode = (mode: GoalMode) => {
    setGoalMode(mode);
    handleCalculateTargets(mode);
  };

  const handleSave = () => {
    const { errors, tinggi, age, awal, target } = validatePhysicalInputs();
    const kal = parseInt(targetKalori, 10);
    const prot = parseInt(targetProtein, 10);

    if (isNaN(kal) || kal < 800 || kal > 8000) {
      errors.targetKalori = 'Target kalori harus 800 - 8.000 kkal.';
    }
    if (isNaN(prot) || prot < 20 || prot > 400) {
      errors.targetProtein = 'Target protein harus 20 - 400 g.';
    }
    if (!/^\d{2}:\d{2}$/.test(jamBangun) || !/^\d{2}:\d{2}$/.test(jamTidur)) {
      errors.jadwal = 'Pilih jam bangun dan jam tidur yang valid.';
    } else if (jamBangun === jamTidur) {
      errors.jadwal = 'Jam bangun dan jam tidur tidak boleh sama.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    if (!isApiKeyValid) {
      return;
    }

    setFieldErrors({});
    updateProfile({
      jenisKelamin,
      goalMode,
      geminiApiKey: apiKey.trim(),
      tinggiCm: tinggi,
      usia: age,
      tingkatAktivitas,
      beratAwal: Math.round(awal * 10) / 10,
      beratSekarang: Math.round(awal * 10) / 10,
      beratTarget: Math.round(target * 10) / 10,
      tipeBadan,
      targetKalori: kal,
      targetProtein: prot,
      jamBangun,
      jamTidur,
      pantangan,
      mealSchedules: buildDefaultSchedulesFromSleep(jamBangun, jamTidur),
      hasOnboarded: true,
    });

    router.replace('/(tabs)' as never);
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#0A0B0E]">
      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Blok 1: Postur, Aktivitas & Target AI */}
        <View className="mb-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <Text className="mb-3 text-xs font-medium uppercase tracking-wider text-[#8B949E]">
            1. POSTUR & TARGET NUTRISI
          </Text>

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
                  className={`flex-1 items-center rounded-lg border py-2.5 ${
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

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs text-[#8B949E]">Tinggi (cm)</Text>
              <TextInput
                value={tinggiCm}
                onChangeText={(v) => setTinggiCm(sanitizeInteger(v))}
                keyboardType="number-pad"
                className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
              />
              {fieldErrors.tinggiCm && (
                <Text className="mt-1 text-xs text-[#EF4444]">
                  {fieldErrors.tinggiCm}
                </Text>
              )}
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs text-[#8B949E]">Usia (tahun)</Text>
              <TextInput
                value={usia}
                onChangeText={(v) => setUsia(sanitizeInteger(v))}
                keyboardType="number-pad"
                className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
              />
              {fieldErrors.usia && (
                <Text className="mt-1 text-xs text-[#EF4444]">
                  {fieldErrors.usia}
                </Text>
              )}
            </View>
          </View>

          <View className="mt-3 flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs text-[#8B949E]">Berat Awal (kg)</Text>
              <TextInput
                value={beratAwal}
                onChangeText={(v) => setBeratAwal(sanitizeDecimal(v))}
                keyboardType="decimal-pad"
                className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
              />
              {fieldErrors.beratAwal && (
                <Text className="mt-1 text-xs text-[#EF4444]">
                  {fieldErrors.beratAwal}
                </Text>
              )}
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs text-[#8B949E]">Target (kg)</Text>
              <TextInput
                value={beratTarget}
                onChangeText={(v) => setBeratTarget(sanitizeDecimal(v))}
                keyboardType="decimal-pad"
                className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
              />
              {fieldErrors.beratTarget && (
                <Text className="mt-1 text-xs text-[#EF4444]">
                  {fieldErrors.beratTarget}
                </Text>
              )}
            </View>
          </View>

          <Text className="mb-2 mt-4 text-xs text-[#8B949E]">Tingkat Aktivitas</Text>
          <View className="gap-2">
            {ACTIVITY_OPTIONS.map((opt) => {
              const active = tingkatAktivitas === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setTingkatAktivitas(opt.key)}
                  className={`rounded-lg border px-3 py-2.5 ${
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

          <Text className="mb-2 mt-4 text-xs text-[#8B949E]">Tipe Badan</Text>
          <View className="flex-row gap-2">
            {BODY_TYPES.map((bt) => {
              const active = tipeBadan === bt.key;
              return (
                <Pressable
                  key={bt.key}
                  onPress={() => setTipeBadan(bt.key)}
                  className={`flex-1 items-center rounded-lg border py-2.5 ${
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
                    {bt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Tombol Hitung Target Otomatis */}
          <Pressable
            onPress={() => handleCalculateTargets()}
            className="mt-4 flex-row items-center justify-center gap-2 rounded-lg bg-[#F97316] py-3 active:opacity-90"
          >
            <Calculator color="#0A0B0E" size={16} strokeWidth={2} />
            <Text className="text-sm font-bold text-[#0A0B0E]">
              Hitung Target Otomatis
            </Text>
          </Pressable>

          {calcReason && (
            <View className="mt-3 rounded-lg border border-[#38BDF8]/40 bg-[#1A1E26] p-2.5">
              <Text className="text-xs leading-4 text-[#F3F4F6] tabular-nums">
                {calcReason}
              </Text>
            </View>
          )}

          <View className="mt-4 flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs text-[#8B949E]">
                Target Kalori (kkal)
              </Text>
              <TextInput
                value={targetKalori}
                onChangeText={(v) => setTargetKalori(sanitizeInteger(v))}
                keyboardType="number-pad"
                className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-bold text-[#F97316] tabular-nums"
              />
              {fieldErrors.targetKalori && (
                <Text className="mt-1 text-xs text-[#EF4444]">
                  {fieldErrors.targetKalori}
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
                className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm font-bold text-[#38BDF8] tabular-nums"
              />
              {fieldErrors.targetProtein && (
                <Text className="mt-1 text-xs text-[#EF4444]">
                  {fieldErrors.targetProtein}
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Blok 2: Jadwal Tidur & Pengingat */}
        <View className="mb-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <Text className="mb-3 text-xs font-medium uppercase tracking-wider text-[#8B949E]">
            2. JADWAL TIDUR & PENGINGAT
          </Text>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs text-[#8B949E]">Jam Bangun</Text>
              <Pressable
                onPress={() => setTimePickerTarget('bangun')}
                className="flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 active:border-[#F97316]"
              >
                <Text className="text-sm font-bold text-[#F3F4F6] tabular-nums">
                  {jamBangun}
                </Text>
                <Clock color="#F97316" size={16} strokeWidth={1.75} />
              </Pressable>
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs text-[#8B949E]">Jam Tidur</Text>
              <Pressable
                onPress={() => setTimePickerTarget('tidur')}
                className="flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 active:border-[#F97316]"
              >
                <Text className="text-sm font-bold text-[#F3F4F6] tabular-nums">
                  {jamTidur}
                </Text>
                <Clock color="#F97316" size={16} strokeWidth={1.75} />
              </Pressable>
            </View>
          </View>

          {fieldErrors.jadwal && (
            <Text className="mt-2 text-xs text-[#EF4444]">
              {fieldErrors.jadwal}
            </Text>
          )}

          <View className="mt-3 rounded-lg border border-[#252A34] bg-[#1A1E26] p-3">
            <Text className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#8B949E]">
              PREVIEW JADWAL PENGINGAT
            </Text>
            <View className="gap-1.5">
              {buildDefaultSchedulesFromSleep(jamBangun, jamTidur).map((item) => (
                <View key={item.id} className="flex-row items-center justify-between">
                  <Text className="text-xs text-[#8B949E]">{item.label}</Text>
                  <Text className="text-xs font-semibold text-[#F3F4F6] tabular-nums">
                    {item.waktu}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Blok 3: Checklist Pantangan */}
        <View className="mb-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <Text className="mb-3 text-xs font-medium uppercase tracking-wider text-[#8B949E]">
            3. CHECKLIST PANTANGAN
          </Text>
          <View className="gap-2">
            {PANTANGAN_OPTIONS.map((item) => {
              const checked = pantangan.includes(item);
              return (
                <Pressable
                  key={item}
                  onPress={() => togglePantangan(item)}
                  className="flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3.5 py-2.5"
                >
                  <Text className="text-sm font-medium text-[#F3F4F6]">
                    {item}
                  </Text>
                  <View
                    className={`h-5 w-5 items-center justify-center rounded border ${
                      checked
                        ? 'border-[#F97316] bg-[#F97316]'
                        : 'border-[#252A34] bg-[#12151B]'
                    }`}
                  >
                    {checked && (
                      <Check color="#0A0B0E" size={13} strokeWidth={2.5} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Blok 4: Kunci Akses AI (Wajib) */}
        <View className="mb-5 rounded-xl border border-[#1E232D] bg-[#12151B] p-4">
          <View className="mb-2.5 flex-row items-center justify-between">
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              4. KUNCI AKSES AI (WAJIB)
            </Text>
            <Pressable
              onPress={() => setApiKeyGuideVisible(true)}
              className="flex-row items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-1"
            >
              <KeyRound color="#38BDF8" size={12} strokeWidth={2} />
              <Text className="text-[11px] font-semibold text-[#38BDF8]">
                Cara Ambil API Key
              </Text>
            </Pressable>
          </View>

          <View className="flex-row items-center rounded-lg border border-[#1E232D] bg-[#1A1E26] px-3">
            <TextInput
              value={apiKey}
              onChangeText={setApiKey}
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

          <Text className="mt-2 text-xs leading-4 text-[#8B949E]">
            {isApiKeyValid
              ? 'API Key terdeteksi dan akan disimpan secara lokal di perangkat ini.'
              : 'API Key wajib diisi (minimal 20 karakter) sebelum masuk ke aplikasi agar fitur Scan AI dapat digunakan.'}
          </Text>
        </View>

        {/* Tombol Simpan & Mulai Tracking */}
        <Pressable
          onPress={handleSave}
          disabled={!isApiKeyValid}
          className={`items-center rounded-lg py-3.5 ${
            isApiKeyValid ? 'bg-[#F97316] active:opacity-90' : 'bg-[#1A1E26]'
          }`}
        >
          <Text
            className={`text-sm font-bold ${
              isApiKeyValid ? 'text-[#0A0B0E]' : 'text-[#8B949E]'
            }`}
          >
            Simpan &amp; Mulai Tracking
          </Text>
        </Pressable>
      </ScrollView>

      {/* Modal Panduan Cara Ambil API Key */}
      <ApiKeyGuideModal
        visible={apiKeyGuideVisible}
        onClose={() => setApiKeyGuideVisible(false)}
      />

      {/* Custom Dark Telemetry Time Picker Modal */}
      <DarkTimePickerModal
        visible={timePickerTarget !== null}
        initialTime={timePickerTarget === 'tidur' ? jamTidur : jamBangun}
        onCancel={() => setTimePickerTarget(null)}
        onConfirm={(pickedTime) => {
          if (timePickerTarget === 'tidur') {
            setJamTidur(pickedTime);
          } else if (timePickerTarget === 'bangun') {
            setJamBangun(pickedTime);
          }
          setFieldErrors((prev) => ({ ...prev, jadwal: undefined }));
          setTimePickerTarget(null);
        }}
      />
    </SafeAreaView>
  );
}
