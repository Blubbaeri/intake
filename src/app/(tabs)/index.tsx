import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  Bell,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  PenLine,
  Plus,
  X,
} from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import {
  formatDateLabel,
  getOffsetDateString,
  getTodayDateString,
} from '@/data/mockData';
import { GuidebookModal } from '@/components/GuidebookModal';
import { ManualFoodLogModal } from '@/components/ManualFoodLogModal';
import { TactilePressable } from '@/components/TactilePressable';
import { TodayLogSheet } from '@/components/TodayLogSheet';
import { QuickMenu } from '@/types';

function QuickLogChip({
  menu,
  onPress,
}: {
  menu: QuickMenu;
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const [flashing, setFlashing] = useState(false);

  const handlePress = () => {
    setFlashing(true);
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.96,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 140,
        useNativeDriver: true,
      }),
    ]).start();
    setTimeout(() => setFlashing(false), 260);
    onPress();
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={handlePress}
        className={`min-w-[148px] max-w-[190px] rounded-lg border bg-[#12151B] px-3.5 py-2.5 ${
          flashing ? 'border-[#F97316]' : 'border-[#252A34]'
        }`}
      >
        <Text
          numberOfLines={1}
          className="text-sm font-medium text-[#F3F4F6]"
        >
          {menu.nama}
        </Text>
        <Text className="mt-1 text-xs text-[#8B949E] tabular-nums">
          +{menu.kalori} kkal · {menu.protein}g P
        </Text>
      </Pressable>
    </Animated.View>
  );
}

function formatTodayHeader(): string {
  return new Date().toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    profile,
    selectedDate,
    setSelectedDate,
    todayTotals,
    quickMenus,
    addQuickLog,
    removeFoodLog,
    setPendingScanImage,
  } = useApp();

  const todayStr = getTodayDateString();
  const isViewingToday = selectedDate === todayStr;

  const [scanModalVisible, setScanModalVisible] = useState(false);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [reminderModalVisible, setReminderModalVisible] = useState(false);
  const [guidebookVisible, setGuidebookVisible] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    undoLogId?: string;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const kaloriBarAnim = useRef(new Animated.Value(0)).current;
  const proteinBarAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message: string, undoLogId?: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, undoLogId });
    toastAnim.setValue(0);
    Animated.timing(toastAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const handleQuickLog = (menu: QuickMenu) => {
    const created = addQuickLog(menu);
    showToast(`Ditambahkan: ${menu.nama} (+${menu.kalori} kkal)`, created.id);
  };

  const handleUndo = () => {
    if (toast?.undoLogId) {
      removeFoodLog(toast.undoLogId);
    }
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  };

  const remainingKalori = Math.max(0, profile.targetKalori - todayTotals.kalori);
  const excessKalori = Math.max(0, todayTotals.kalori - profile.targetKalori);
  const remainingProtein = Math.max(
    0,
    Math.round((profile.targetProtein - todayTotals.protein) * 10) / 10
  );
  const kaloriReached = todayTotals.kalori >= profile.targetKalori;
  const proteinReached = todayTotals.protein >= profile.targetProtein;

  const phaseHeaderLabel =
    profile.goalMode === 'cutting'
      ? 'Defisit Cutting'
      : profile.goalMode === 'maintain'
        ? 'Jaga Berat (Maintain)'
        : 'Surplus Bulking';

  const kaloriStatus = useMemo(() => {
    if (profile.goalMode === 'cutting') {
      if (excessKalori > 0) {
        return {
          text: `Melebihi batas +${excessKalori.toLocaleString('id-ID')} kkal`,
          textColor: 'text-[#EF4444]',
          barColor: 'bg-[#EF4444]',
        };
      }
      return {
        text: `Sisa batas ${remainingKalori.toLocaleString('id-ID')} kkal`,
        textColor: 'text-[#8B949E]',
        barColor: 'bg-[#F97316]',
      };
    }

    if (profile.goalMode === 'maintain') {
      if (excessKalori > 100) {
        return {
          text: `Melebihi +${excessKalori.toLocaleString('id-ID')} kkal`,
          textColor: 'text-[#F97316]',
          barColor: 'bg-[#F97316]',
        };
      }
      if (kaloriReached) {
        return {
          text: 'Target Tercapai',
          textColor: 'text-[#22C55E]',
          barColor: 'bg-[#22C55E]',
        };
      }
      return {
        text: `Sisa ${remainingKalori.toLocaleString('id-ID')} kkal`,
        textColor: 'text-[#8B949E]',
        barColor: 'bg-[#F97316]',
      };
    }

    // bulking
    return {
      text: kaloriReached
        ? 'Target Tercapai'
        : `Kurang ${remainingKalori.toLocaleString('id-ID')} kkal`,
      textColor: kaloriReached ? 'text-[#22C55E]' : 'text-[#8B949E]',
      barColor: kaloriReached ? 'bg-[#22C55E]' : 'bg-[#F97316]',
    };
  }, [excessKalori, kaloriReached, profile.goalMode, remainingKalori]);

  const kaloriPct = Math.min(100, (todayTotals.kalori / profile.targetKalori) * 100);
  const proteinPct = Math.min(100, (todayTotals.protein / profile.targetProtein) * 100);

  useEffect(() => {
    Animated.timing(kaloriBarAnim, {
      toValue: kaloriPct,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [kaloriBarAnim, kaloriPct]);

  useEffect(() => {
    Animated.timing(proteinBarAnim, {
      toValue: proteinPct,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [proteinBarAnim, proteinPct]);

  const kaloriBarWidth = kaloriBarAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });
  const proteinBarWidth = proteinBarAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  // Smart Gap Filler: filter out menus matching profile.pantangan
  const gapFillerSuggestion = useMemo(() => {
    if (remainingKalori <= 150) return null;

    const pantanganLower = profile.pantangan.map((p) => p.toLowerCase());
    const allowedMenus = quickMenus.filter((menu) => {
      const nameLower = menu.nama.toLowerCase();
      return !pantanganLower.some((p) => {
        if (p.includes('roti') && nameLower.includes('roti')) return true;
        if (p.includes('pedas') && nameLower.includes('sambal')) return true;
        if (p.includes('kacang') && nameLower.includes('kacang')) return true;
        if (p.includes('susu cair') && nameLower.includes('susu cair')) return true;
        return nameLower.includes(p);
      });
    });

    if (allowedMenus.length === 0) return null;

    // Pick up to 2 compact items that fit nicely toward remaining calories
    const sorted = [...allowedMenus].sort((a, b) => b.kalori - a.kalori);
    const chosen: QuickMenu[] = [];
    let sumKal = 0;

    for (const item of sorted) {
      if (chosen.length >= 2) break;
      if (sumKal + item.kalori <= remainingKalori + 100 || chosen.length === 0) {
        chosen.push(item);
        sumKal += item.kalori;
      }
    }

    const totalKalori = chosen.reduce((s, m) => s + m.kalori, 0);
    const totalProtein = Math.round(chosen.reduce((s, m) => s + m.protein, 0) * 10) / 10;

    return {
      menus: chosen,
      label: chosen.map((m) => m.nama).join(' + '),
      totalKalori,
      totalProtein,
    };
  }, [quickMenus, profile.pantangan, remainingKalori]);

  const handleAddGapFiller = () => {
    if (!gapFillerSuggestion) return;
    let lastId: string | undefined;
    gapFillerSuggestion.menus.forEach((menu) => {
      const log = addQuickLog(menu);
      lastId = log.id;
    });
    showToast(
      `Ditambahkan: Saran Tambalan (+${gapFillerSuggestion.totalKalori} kkal)`,
      lastId
    );
  };

  const handlePickCamera = async () => {
    setScanModalVisible(false);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showToast('Izin kamera diperlukan untuk mengambil foto.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPendingScanImage({
        uri: asset.uri,
        base64: asset.base64 ?? undefined,
      });
      router.push('/scan' as never);
    }
  };

  const handlePickGallery = async () => {
    setScanModalVisible(false);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast('Izin galeri diperlukan untuk memilih foto.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPendingScanImage({
        uri: asset.uri,
        base64: asset.base64 ?? undefined,
      });
      router.push('/scan' as never);
    }
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-[#0A0B0E]">
      <ScrollView
        className="flex-1 px-4 pt-3"
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Header Ringkas */}
        <View className="mb-3 flex-row items-center justify-between">
          <View>
            <Text className="text-base font-semibold text-[#F3F4F6]">
              {formatTodayHeader()}
            </Text>
            <Text className="text-xs text-[#8B949E]">{phaseHeaderLabel}</Text>
          </View>

          <View className="flex-row items-center gap-2">
            <View className="rounded-md border border-[#252A34] bg-[#12151B] px-2.5 py-1.5">
              <Text className="text-xs font-medium text-[#F3F4F6] tabular-nums">
                {profile.beratSekarang.toFixed(1)} → {profile.beratTarget.toFixed(1)} kg
              </Text>
            </View>
            <Pressable
              onPress={() => setGuidebookVisible(true)}
              hitSlop={6}
              className="rounded-md border border-[#252A34] bg-[#12151B] p-1.5 active:border-[#F97316]"
            >
              <BookOpen color="#8B949E" size={18} strokeWidth={1.75} />
            </Pressable>
            <Pressable
              onPress={() => setReminderModalVisible(true)}
              hitSlop={6}
              className="rounded-md border border-[#252A34] bg-[#12151B] p-1.5 active:border-[#F97316]"
            >
              <Bell color="#F3F4F6" size={18} strokeWidth={1.75} />
            </Pressable>
          </View>
        </View>

        {/* Bar Navigator Tanggal */}
        <View className="mb-4 flex-row items-center justify-between rounded-xl border border-[#1E232D] bg-[#12151B] px-2 py-1.5">
          <Pressable
            onPress={() => setSelectedDate(getOffsetDateString(-1, selectedDate))}
            hitSlop={8}
            className="rounded-lg border border-[#1E232D] bg-[#1A1E26] p-1.5 active:border-[#F97316]"
          >
            <ChevronLeft color="#F3F4F6" size={16} strokeWidth={1.75} />
          </Pressable>

          <View className="flex-row items-center gap-2">
            <Text className="text-xs font-semibold text-[#F3F4F6] tabular-nums">
              {formatDateLabel(selectedDate)}
            </Text>
            {!isViewingToday && (
              <Pressable
                onPress={() => setSelectedDate(todayStr)}
                className="rounded-md border border-[#F97316] bg-[#F97316]/15 px-2 py-0.5"
              >
                <Text className="text-[11px] font-semibold text-[#F97316]">
                  Hari Ini
                </Text>
              </Pressable>
            )}
          </View>

          <Pressable
            onPress={() => {
              if (!isViewingToday) {
                setSelectedDate(getOffsetDateString(1, selectedDate));
              }
            }}
            disabled={isViewingToday}
            hitSlop={8}
            className={`rounded-lg border border-[#1E232D] p-1.5 ${
              isViewingToday ? 'bg-[#0A0B0E] opacity-40' : 'bg-[#1A1E26] active:border-[#F97316]'
            }`}
          >
            <ChevronRight color="#F3F4F6" size={16} strokeWidth={1.75} />
          </Pressable>
        </View>

        {/* 2. Hero Progress Card */}
        <View className="mb-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          {/* Kalori */}
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              KALORI HARIAN
            </Text>
            <Text
              className={`text-xs font-medium tabular-nums ${kaloriStatus.textColor}`}
            >
              {kaloriStatus.text}
            </Text>
          </View>

          <View className="mt-1 flex-row items-baseline">
            <Text className="text-3xl font-bold tracking-tight text-[#F3F4F6] tabular-nums">
              {todayTotals.kalori.toLocaleString('id-ID')}
            </Text>
            <Text className="text-sm text-[#8B949E] tabular-nums">
              {' '}
              / {profile.targetKalori.toLocaleString('id-ID')} kkal
            </Text>
          </View>

          <View className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-[#1A1E26]">
            <Animated.View
              style={{ width: kaloriBarWidth }}
              className={`h-full ${kaloriStatus.barColor}`}
            />
          </View>

          {/* Protein */}
          <View className="mt-4 border-t border-[#252A34] pt-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
                PROTEIN HARIAN
              </Text>
              <Text
                className={`text-xs font-medium tabular-nums ${
                  proteinReached ? 'text-[#22C55E]' : 'text-[#8B949E]'
                }`}
              >
                {proteinReached ? 'Target Tercapai' : `Kurang ${remainingProtein} g`}
              </Text>
            </View>

            <View className="mt-1 flex-row items-baseline">
              <Text className="text-xl font-bold tracking-tight text-[#F3F4F6] tabular-nums">
                {todayTotals.protein}
              </Text>
              <Text className="text-sm text-[#8B949E] tabular-nums">
                {' '}
                / {profile.targetProtein} g
              </Text>
            </View>

            <View className="mt-2 h-1.5 w-full overflow-hidden rounded-sm bg-[#1A1E26]">
              <Animated.View
                style={{ width: proteinBarWidth }}
                className={`h-full ${proteinReached ? 'bg-[#22C55E]' : 'bg-[#38BDF8]'}`}
              />
            </View>
          </View>
        </View>

        {/* 3. 1-Tap Quick Log */}
        <View className="mb-5">
          <View className="mb-2.5 flex-row items-center justify-between">
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              QUICK LOG
            </Text>
            <Pressable onPress={() => router.push('/settings' as never)}>
              <Text className="text-xs font-medium text-[#F97316]">Atur Menu</Text>
            </Pressable>
          </View>

          {quickMenus.length === 0 ? (
            <View className="rounded-xl border border-[#252A34] bg-[#12151B] p-3.5">
              <Text className="text-xs leading-5 text-[#8B949E]">
                Belum ada Quick Menu. Tambahkan makanan atau minuman andalan di tab Profil agar bisa dicatat 1-tap.
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              {quickMenus.map((menu) => (
                <QuickLogChip
                  key={menu.id}
                  menu={menu}
                  onPress={() => handleQuickLog(menu)}
                />
              ))}
            </ScrollView>
          )}
        </View>

        {/* 4. Smart Gap Filler */}
        {gapFillerSuggestion && (
          <View className="mb-5 flex-row items-center justify-between gap-3 rounded-xl border border-[#F97316]/40 bg-[#12151B] p-3.5">
            <View className="flex-1">
              <Text className="text-[11px] font-semibold uppercase tracking-wider text-[#F97316]">
                SARAN TAMBALAN
              </Text>
              <Text
                numberOfLines={2}
                className="mt-0.5 text-sm font-medium text-[#F3F4F6]"
              >
                {gapFillerSuggestion.label}
              </Text>
              <Text className="mt-0.5 text-xs text-[#8B949E] tabular-nums">
                +{gapFillerSuggestion.totalKalori} kkal · {gapFillerSuggestion.totalProtein}g P
              </Text>
            </View>

            <Pressable
              onPress={handleAddGapFiller}
              className="flex-row items-center gap-1 rounded-lg border border-[#F97316] bg-[#F97316]/15 px-3 py-2 active:bg-[#F97316]/25"
            >
              <Plus color="#F97316" size={14} strokeWidth={2} />
              <Text className="text-xs font-semibold text-[#F97316]">Tambah</Text>
            </Pressable>
          </View>
        )}

        {/* Undo Toast (4 detik) */}
        {toast && (
          <Animated.View
            style={{
              opacity: toastAnim,
              transform: [
                {
                  translateY: toastAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                },
              ],
            }}
            className="mb-3 flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3.5 py-2.5"
          >
            <Text className="flex-1 text-xs font-medium text-[#F3F4F6]">
              {toast.message}
            </Text>
            {toast.undoLogId && (
              <Pressable onPress={handleUndo} className="ml-3 px-1.5 py-0.5">
                <Text className="text-xs font-bold text-[#F97316]">Undo</Text>
              </Pressable>
            )}
          </Animated.View>
        )}

        {/* 5. Tombol Aksi Ganda: Scan Makanan & Catat Manual */}
        <View className="flex-row gap-2.5">
          <TactilePressable
            containerStyle={{ flex: 1 }}
            onPress={() => setScanModalVisible(true)}
            className="flex-row items-center justify-center gap-2 rounded-lg bg-[#F97316] py-3.5"
          >
            <Camera color="#0A0B0E" size={18} strokeWidth={2} />
            <Text className="text-sm font-bold text-[#0A0B0E]">
              Scan Makanan
            </Text>
          </TactilePressable>

          <TactilePressable
            containerStyle={{ flex: 1 }}
            onPress={() => setManualModalVisible(true)}
            className="flex-row items-center justify-center gap-2 rounded-lg border border-[#1E232D] bg-[#12151B] py-3.5"
          >
            <PenLine color="#F3F4F6" size={17} strokeWidth={1.75} />
            <Text className="text-sm font-semibold text-[#F3F4F6]">
              Catat Manual
            </Text>
          </TactilePressable>
        </View>
      </ScrollView>

      {/* 6. Bottom Sheet: Log Hari Ini */}
      <TodayLogSheet />

      {/* Modal Pilihan Scan Makanan */}
      <Modal
        visible={scanModalVisible}
        transparent
        statusBarTranslucent
        animationType="slide"
        onRequestClose={() => setScanModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/75">
          <Pressable className="flex-1" onPress={() => setScanModalVisible(false)} />
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 24) + 12 }}
            className="w-full rounded-t-2xl border-t border-[#1E232D] bg-[#12151B] px-4 pt-4"
          >
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-base font-semibold text-[#F3F4F6]">
                Scan Makanan
              </Text>
              <Pressable
                onPress={() => setScanModalVisible(false)}
                className="rounded-lg border border-[#252A34] bg-[#1A1E26] p-1.5"
              >
                <X color="#8B949E" size={16} strokeWidth={1.75} />
              </Pressable>
            </View>

            <View className="gap-2.5">
              <Pressable
                onPress={handlePickCamera}
                className="flex-row items-center gap-3 rounded-lg border border-[#252A34] bg-[#1A1E26] px-4 py-3.5 active:border-[#F97316]"
              >
                <Camera color="#F97316" size={18} strokeWidth={1.75} />
                <Text className="text-sm font-medium text-[#F3F4F6]">
                  Ambil Foto Kamera
                </Text>
              </Pressable>

              <Pressable
                onPress={handlePickGallery}
                className="flex-row items-center gap-3 rounded-lg border border-[#252A34] bg-[#1A1E26] px-4 py-3.5 active:border-[#F97316]"
              >
                <ImageIcon color="#38BDF8" size={18} strokeWidth={1.75} />
                <Text className="text-sm font-medium text-[#F3F4F6]">
                  Pilih dari Galeri
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Jadwal Pengingat & Batas Minum Malam */}
      <Modal
        visible={reminderModalVisible}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setReminderModalVisible(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/70 px-4">
          <View className="w-full rounded-xl border border-[#252A34] bg-[#12151B] p-4">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="text-base font-semibold text-[#F3F4F6]">
                Jadwal Harian
              </Text>
              <Pressable
                onPress={() => setReminderModalVisible(false)}
                className="rounded-lg border border-[#252A34] bg-[#1A1E26] p-1.5"
              >
                <X color="#8B949E" size={16} strokeWidth={1.75} />
              </Pressable>
            </View>

            <View className="gap-2">
              {profile.mealSchedules.length === 0 ? (
                <Text className="py-2 text-xs text-[#8B949E]">
                  Belum ada jadwal pengingat. Atur di tab Profil.
                </Text>
              ) : (
                profile.mealSchedules.map((item) => (
                  <View
                    key={item.id}
                    className="flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3.5 py-2.5"
                  >
                    <Text className="text-xs font-medium text-[#F3F4F6]">
                      {item.label}
                    </Text>
                    <Text className="text-sm font-semibold text-[#F97316] tabular-nums">
                      {item.waktu}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        </View>
      </Modal>
      {/* Modal Catat Manual + Hitung AI */}
      <ManualFoodLogModal
        visible={manualModalVisible}
        onClose={() => setManualModalVisible(false)}
        onSaved={(count, kal, dateStr) =>
          showToast(
            `Dicatat ${count} item (+${kal.toLocaleString('id-ID')} kkal) ke ${formatDateLabel(dateStr)}`
          )
        }
      />

      {/* Modal Panduan Bulking Tracker */}
      <GuidebookModal
        visible={guidebookVisible}
        onClose={() => setGuidebookVisible(false)}
      />
    </SafeAreaView>
  );
}
