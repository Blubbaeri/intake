import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Calendar, ChevronRight, Scale, Utensils, X } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import { TodayLogSheet } from '@/components/TodayLogSheet';
import { formatDateLabel, getTodayDateString } from '@/data/mockData';
import { FoodLog } from '@/types';

function AnimatedChartBar({
  heightPct,
  barColor,
  index,
}: {
  heightPct: number;
  barColor: string;
  index: number;
}) {
  const heightAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(heightAnim, {
      toValue: heightPct,
      duration: 380,
      delay: index * 45,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [heightAnim, heightPct, index]);

  const heightStyle = heightAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View className="h-24 w-full justify-end overflow-hidden rounded-md bg-[#1A1E26] p-1">
      <Animated.View
        style={{ height: heightStyle }}
        className={`w-full rounded-sm ${barColor}`}
      />
    </View>
  );
}

export default function RecapScreen() {
  const router = useRouter();
  const {
    profile,
    history7Days,
    recentSummaries,
    selectedDate: activeHomeDate,
    setSelectedDate: setHomeDate,
    todayLogs,
    todayTotals,
    addWeightEntry,
  } = useApp();
  const todayStr = getTodayDateString();

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedLog, setSelectedLog] = useState<FoodLog | null>(null);
  const [sheetDate, setSheetDate] = useState<string | null>(null);
  const [weightInput, setWeightInput] = useState<string>(
    profile.beratSekarang.toFixed(1)
  );
  const [weightSavedMsg, setWeightSavedMsg] = useState<string | null>(null);

  const mergedHistory = useMemo(() => {
    return history7Days.map((day) => {
      if (day.tanggal === activeHomeDate) {
        return {
          ...day,
          totalKalori: todayTotals.kalori,
          totalProtein: todayTotals.protein,
          logs: todayLogs,
        };
      }
      return day;
    });
  }, [activeHomeDate, history7Days, todayLogs, todayTotals]);

  const selectedDay = useMemo(() => {
    return (
      mergedHistory.find((d) => d.tanggal === selectedDate) ??
      mergedHistory[mergedHistory.length - 1]
    );
  }, [mergedHistory, selectedDate]);

  const weightProgressPct = useMemo(() => {
    const totalGainNeeded = profile.beratTarget - profile.beratAwal;
    if (totalGainNeeded <= 0) return 100;
    const gained = profile.beratSekarang - profile.beratAwal;
    return Math.min(100, Math.max(0, (gained / totalGainNeeded) * 100));
  }, [profile.beratAwal, profile.beratSekarang, profile.beratTarget]);

  const handleSaveWeight = () => {
    const parsed = parseFloat(weightInput.replace(',', '.'));
    if (isNaN(parsed) || parsed < 25 || parsed > 250) return;
    const rounded = Math.round(parsed * 10) / 10;
    addWeightEntry(rounded);
    setWeightInput(rounded.toFixed(1));
    setWeightSavedMsg(`Tercatat: ${rounded.toFixed(1)} kg`);
    setTimeout(() => setWeightSavedMsg(null), 3000);
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-[#0A0B0E]">
      <ScrollView
        className="flex-1 px-4 pt-3"
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="mb-4 text-lg font-semibold tracking-tight text-[#F3F4F6]">
          Recap 7 Hari
        </Text>

        {/* 1. 7-Day Consistency Strip */}
        <View className="mb-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              {profile.goalMode === 'cutting'
                ? 'KONSISTENSI CUTTING'
                : profile.goalMode === 'maintain'
                  ? 'KONSISTENSI MAINTAIN'
                  : 'KONSISTENSI SURPLUS'}
            </Text>
            <Text className="text-xs text-[#8B949E] tabular-nums">
              Target {profile.targetKalori.toLocaleString('id-ID')} kkal
            </Text>
          </View>

          <View className="h-32 flex-row items-end justify-between gap-2 pt-2">
            {mergedHistory.map((day, idx) => {
              const ratio = day.totalKalori / profile.targetKalori;
              const heightPct = Math.min(100, Math.max(12, Math.round(ratio * 100)));
              const isSelected = day.tanggal === selectedDate;

              let barColor = 'bg-[#4B5563]';
              if (ratio >= 0.95) {
                barColor = 'bg-[#22C55E]';
              } else if (ratio >= 0.75) {
                barColor = 'bg-[#F97316]';
              }

              return (
                <Pressable
                  key={day.tanggal}
                  onPress={() => setSelectedDate(day.tanggal)}
                  className="flex-1 items-center"
                >
                  <AnimatedChartBar
                    heightPct={heightPct}
                    barColor={barColor}
                    index={idx}
                  />
                  <Text
                    className={`mt-2 text-xs tabular-nums ${
                      isSelected
                        ? 'font-bold text-[#F97316]'
                        : 'font-medium text-[#8B949E]'
                    }`}
                  >
                    {day.hariLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 2. Tracker Berat Badan */}
        <View className="mb-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <View className="mb-3 flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Scale color="#38BDF8" size={16} strokeWidth={1.75} />
              <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
                TRACKER BERAT BADAN
              </Text>
            </View>
            {weightSavedMsg && (
              <Text className="text-xs font-medium text-[#22C55E] tabular-nums">
                {weightSavedMsg}
              </Text>
            )}
          </View>

          <Text className="mb-3 text-xs leading-4 text-[#8B949E]">
            Waktu timbang ideal: 1x seminggu setiap hari Minggu pagi setelah bangun tidur &amp; buang air, sebelum makan atau minum.
          </Text>

          <View className="flex-row justify-between">
            <View>
              <Text className="text-xs text-[#8B949E]">Awal</Text>
              <Text className="mt-0.5 text-base font-bold text-[#F3F4F6] tabular-nums">
                {profile.beratAwal.toFixed(1)} kg
              </Text>
            </View>
            <View className="items-center">
              <Text className="text-xs text-[#8B949E]">Saat Ini</Text>
              <Text className="mt-0.5 text-base font-bold text-[#38BDF8] tabular-nums">
                {profile.beratSekarang.toFixed(1)} kg
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-xs text-[#8B949E]">Target</Text>
              <Text className="mt-0.5 text-base font-bold text-[#F3F4F6] tabular-nums">
                {profile.beratTarget.toFixed(1)} kg
              </Text>
            </View>
          </View>

          <View className="mt-3 h-1.5 w-full overflow-hidden rounded-sm bg-[#1A1E26]">
            <View
              style={{ width: `${weightProgressPct}%` }}
              className="h-full bg-[#38BDF8]"
            />
          </View>

          <View className="mt-4 flex-row items-center gap-2.5">
            <TextInput
              value={weightInput}
              onChangeText={setWeightInput}
              keyboardType="decimal-pad"
              placeholder="54.0"
              placeholderTextColor="#8B949E"
              className="flex-1 rounded-lg border border-[#252A34] bg-[#1A1E26] px-3.5 py-2.5 text-sm font-medium text-[#F3F4F6] tabular-nums"
            />
            <Pressable
              onPress={handleSaveWeight}
              className="rounded-lg bg-[#F97316] px-5 py-2.5 active:opacity-90"
            >
              <Text className="text-sm font-bold text-[#0A0B0E]">Catat</Text>
            </Pressable>
          </View>
        </View>

        {/* 3. Rincian Log Tanggal Terpilih */}
        <View className="rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              LOG TANGGAL {selectedDay.hariLabel.toUpperCase()} ({selectedDay.tanggal})
            </Text>
          </View>

          <View className="mb-4 flex-row items-baseline gap-2 border-b border-[#252A34] pb-3">
            <Text className="text-xl font-bold text-[#F97316] tabular-nums">
              {selectedDay.totalKalori.toLocaleString('id-ID')} kkal
            </Text>
            <Text className="text-sm font-semibold text-[#38BDF8] tabular-nums">
              · {selectedDay.totalProtein}g Protein
            </Text>
          </View>

          {selectedDay.logs.length === 0 ? (
            <View className="items-center py-4">
              <Utensils color="#8B949E" size={20} strokeWidth={1.75} />
              <Text className="mt-2 text-xs text-[#8B949E]">
                Ringkasan harian tersimpan ({selectedDay.totalKalori.toLocaleString('id-ID')} kkal).
              </Text>
            </View>
          ) : (
            <View className="gap-2.5">
              {selectedDay.logs.map((log) => (
                <Pressable
                  key={log.id}
                  onPress={() => setSelectedLog(log)}
                  className="flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 active:border-[#F97316]"
                >
                  <View className="flex-1 pr-3">
                    <Text
                      numberOfLines={1}
                      className="text-sm font-medium text-[#F3F4F6]"
                    >
                      {log.items.map((i) => i.nama).join(', ')}
                    </Text>
                    <Text className="mt-0.5 text-xs text-[#8B949E] tabular-nums">
                      {log.waktu} · {log.items.length} item
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1.5">
                    <Text className="text-xs font-semibold tabular-nums">
                      <Text className="text-[#F97316]">
                        {log.totalKalori.toLocaleString('id-ID')} kkal
                      </Text>
                      <Text className="text-[#8B949E]"> · </Text>
                      <Text className="text-[#38BDF8]">{log.totalProtein}g P</Text>
                    </Text>
                    <ChevronRight color="#8B949E" size={14} strokeWidth={1.75} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* 4. Riwayat Harian (Buka TodayLogSheet untuk tanggal mana pun) */}
        <View className="mt-5 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
          <View className="mb-3 flex-row items-center gap-2">
            <Calendar color="#F97316" size={15} strokeWidth={1.75} />
            <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
              RIWAYAT HARIAN
            </Text>
          </View>

          {recentSummaries.length === 0 ? (
            <Text className="py-2 text-xs text-[#8B949E]">
              Belum ada riwayat log makan tersimpan.
            </Text>
          ) : (
            <View className="gap-2">
              {recentSummaries.map((item) => (
                <Pressable
                  key={item.tanggal}
                  onPress={() => setSheetDate(item.tanggal)}
                  className="flex-row items-center justify-between rounded-lg border border-[#1E232D] bg-[#1A1E26] px-3 py-2.5 active:border-[#F97316]"
                >
                  <View>
                    <Text className="text-sm font-semibold text-[#F3F4F6]">
                      {formatDateLabel(item.tanggal)}
                    </Text>
                    <Text className="mt-0.5 text-xs text-[#8B949E] tabular-nums">
                      {item.tanggal} · {item.itemCount} item
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <View className="items-end">
                      <Text className="text-xs font-bold text-[#F97316] tabular-nums">
                        {item.totalKalori.toLocaleString('id-ID')} kkal
                      </Text>
                      <Text className="text-xs font-semibold text-[#38BDF8] tabular-nums">
                        {item.totalProtein}g P
                      </Text>
                    </View>
                    <ChevronRight color="#8B949E" size={14} strokeWidth={1.75} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* TodayLogSheet untuk melihat & edit/hapus log hari lampau */}
      <TodayLogSheet
        hideDockedBar
        targetDateStr={sheetDate}
        controlledVisible={sheetDate !== null}
        onControlledClose={() => setSheetDate(null)}
        onAddMoreForDate={(dateStr) => {
          setHomeDate(dateStr);
          router.push('/' as never);
        }}
      />

      {/* Modal Detail Log Makanan */}
      <Modal
        visible={selectedLog !== null}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setSelectedLog(null)}
      >
        <View className="flex-1 justify-center bg-black/80 px-4">
          <View className="max-h-[80%] rounded-xl border border-[#2A303C] bg-[#12151B] p-4">
            {selectedLog && (
              <>
                <View className="mb-3 flex-row items-center justify-between border-b border-[#252A34] pb-3">
                  <View>
                    <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
                      DETAIL LOG MAKAN
                    </Text>
                    <Text className="mt-0.5 text-sm font-semibold text-[#F3F4F6] tabular-nums">
                      {selectedLog.tanggal} · {selectedLog.waktu} (
                      {selectedLog.metodeInput === 'ai_scan'
                        ? 'Scan AI'
                        : 'Quick Log'}
                      )
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setSelectedLog(null)}
                    hitSlop={8}
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] p-1.5"
                  >
                    <X color="#8B949E" size={16} strokeWidth={1.75} />
                  </Pressable>
                </View>

                {selectedLog.fotoUri ? (
                  <Image
                    source={{ uri: selectedLog.fotoUri }}
                    className="mb-3 h-40 w-full rounded-lg border border-[#252A34]"
                    resizeMode="cover"
                  />
                ) : null}

                <View className="mb-3 flex-row items-baseline gap-2 rounded-lg border border-[#252A34] bg-[#1A1E26] px-3.5 py-2.5">
                  <Text className="text-lg font-bold text-[#F97316] tabular-nums">
                    {selectedLog.totalKalori.toLocaleString('id-ID')} kkal
                  </Text>
                  <Text className="text-sm font-semibold text-[#38BDF8] tabular-nums">
                    · {selectedLog.totalProtein}g Protein
                  </Text>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {selectedLog.items.map((item) => {
                    const itemKal = Math.round(item.baseKalori * item.multiplier);
                    const itemProt =
                      Math.round(item.baseProtein * item.multiplier * 10) / 10;

                    return (
                      <View
                        key={item.id}
                        className="flex-row items-center justify-between rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5"
                      >
                        <View className="flex-1 pr-3">
                          <Text className="text-sm font-medium text-[#F3F4F6]">
                            {item.nama}
                          </Text>
                          <Text className="mt-0.5 text-xs text-[#8B949E] tabular-nums">
                            {item.porsi}
                            {item.estimasiGram ? ` · ~${item.estimasiGram}g` : ''}
                            {item.metodeMasak ? ` · ${item.metodeMasak}` : ''}
                            {item.multiplier !== 1 ? ` · ${item.multiplier}x` : ''}
                          </Text>
                        </View>
                        <View className="items-end">
                          <Text className="text-xs font-bold text-[#F97316] tabular-nums">
                            {itemKal} kkal
                          </Text>
                          <Text className="text-xs font-semibold text-[#38BDF8] tabular-nums">
                            {itemProt}g P
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
