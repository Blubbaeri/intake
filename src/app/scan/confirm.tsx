import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  LayoutAnimation,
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, Check, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import {
  formatDateLabel,
  getOffsetDateString,
  getTodayDateString,
} from '@/data/mockData';
import {
  estimateSingleFoodItem,
  mapGeminiErrorMessage,
} from '@/services/geminiVision';
import { FoodItem } from '@/types';

const MULTIPLIERS: (0.75 | 1 | 1.5)[] = [0.75, 1, 1.5];

export default function ScanConfirmScreen() {
  const router = useRouter();
  const { items: itemsParam, durationSec } = useLocalSearchParams<{
    items?: string;
    durationSec?: string;
  }>();
  const {
    selectedDate,
    addAiScanLog,
    pendingScanImage,
    setPendingScanImage,
  } = useApp();
  const imageUri = pendingScanImage?.uri;

  const todayStr = getTodayDateString();
  const yesterdayStr = getOffsetDateString(-1);
  const [targetDate, setTargetDate] = useState<string>(selectedDate);

  const [items, setItems] = useState<FoodItem[]>(() => {
    if (!itemsParam) return [];
    try {
      const parsed = JSON.parse(itemsParam);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [showManualForm, setShowManualForm] = useState(false);
  const [manualNama, setManualNama] = useState('');
  const [manualPorsi, setManualPorsi] = useState('');
  const [manualKalori, setManualKalori] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const [isEstimatingManual, setIsEstimatingManual] = useState(false);

  // State Edit Item Inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editPorsi, setEditPorsi] = useState('');
  const [editKalori, setEditKalori] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isEstimatingEdit, setIsEstimatingEdit] = useState(false);

  const totals = useMemo(() => {
    const kalori = items.reduce(
      (sum, item) => sum + Math.round(item.baseKalori * item.multiplier),
      0
    );
    const protein =
      Math.round(
        items.reduce((sum, item) => sum + item.baseProtein * item.multiplier, 0) * 10
      ) / 10;
    return { kalori, protein };
  }, [items]);

  const handleMultiplierChange = (id: string, multiplier: 0.75 | 1 | 1.5) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, multiplier } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    if (editingId === id) setEditingId(null);
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleStartEdit = (item: FoodItem) => {
    animateLayout();
    setEditingId(item.id);
    setEditNama(item.nama);
    setEditPorsi(item.porsi);
    setEditKalori(String(item.baseKalori));
    setEditProtein(String(item.baseProtein));
    setEditError(null);
  };

  const handleSaveEdit = (id: string) => {
    const namaTrimmed = editNama.trim();
    const kal = parseInt(editKalori, 10);
    const prot =
      editProtein.trim() === '' ? 0 : parseFloat(editProtein.replace(',', '.'));

    if (!namaTrimmed) {
      setEditError('Nama makanan wajib diisi.');
      return;
    }
    if (isNaN(kal) || kal <= 0) {
      setEditError('Kalori dasar harus berupa angka lebih dari 0.');
      return;
    }

    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              nama: namaTrimmed,
              porsi: editPorsi.trim() || '1 porsi',
              baseKalori: kal,
              baseProtein:
                isNaN(prot) || prot < 0 ? 0 : Math.round(prot * 10) / 10,
            }
          : item
      )
    );
    animateLayout();
    setEditingId(null);
    setEditError(null);
  };

  const handleAutoEstimateEdit = async () => {
    if (editNama.trim().length < 2) {
      setEditError('Nama makanan minimal 2 karakter untuk hitung otomatis.');
      return;
    }
    setEditError(null);
    setIsEstimatingEdit(true);
    try {
      const est = await estimateSingleFoodItem(editNama, editPorsi);
      setEditKalori(String(est.kalori));
      setEditProtein(String(est.protein));
      if (!editPorsi.trim() && est.porsi) {
        setEditPorsi(est.porsi);
      }
    } catch (err) {
      setEditError(mapGeminiErrorMessage(err));
    } finally {
      setIsEstimatingEdit(false);
    }
  };

  const handleAutoEstimateManual = async () => {
    if (!manualNama.trim()) {
      setManualError('Isi nama makanan terlebih dahulu untuk hitung otomatis.');
      return;
    }
    setManualError(null);
    setIsEstimatingManual(true);
    try {
      const est = await estimateSingleFoodItem(manualNama, manualPorsi);
      setManualKalori(String(est.kalori));
      setManualProtein(String(est.protein));
      if (!manualPorsi.trim() && est.porsi) {
        setManualPorsi(est.porsi);
      }
    } catch (err) {
      setManualError(mapGeminiErrorMessage(err));
    } finally {
      setIsEstimatingManual(false);
    }
  };

  const handleAddManualItem = () => {
    const namaTrimmed = manualNama.trim();
    const kal = parseInt(manualKalori, 10);
    const prot = manualProtein.trim() === '' ? 0 : parseFloat(manualProtein.replace(',', '.'));

    if (!namaTrimmed) {
      setManualError('Nama makanan wajib diisi.');
      return;
    }
    if (isNaN(kal) || kal <= 0) {
      setManualError('Kalori harus berupa angka lebih dari 0.');
      return;
    }

    const newItem: FoodItem = {
      id: `manual-${Date.now()}`,
      nama: namaTrimmed,
      porsi: manualPorsi.trim() || '1 porsi',
      baseKalori: kal,
      baseProtein: isNaN(prot) || prot < 0 ? 0 : Math.round(prot * 10) / 10,
      multiplier: 1,
    };

    setItems((prev) => [...prev, newItem]);
    setManualNama('');
    setManualPorsi('');
    setManualKalori('');
    setManualProtein('');
    setManualError(null);
    setShowManualForm(false);
  };

  const handleSave = () => {
    if (items.length === 0) return;
    addAiScanLog(items, imageUri || undefined, targetDate);
    setPendingScanImage(null);
    router.dismissAll();
    router.replace('/(tabs)' as never);
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#0A0B0E]">
      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Thumbnail & Bar Total Dinamis */}
        <View className="mb-5 flex-row items-center gap-3.5 rounded-xl border border-[#252A34] bg-[#12151B] p-3.5">
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              className="h-14 w-14 rounded-lg border border-[#252A34]"
              resizeMode="cover"
            />
          ) : (
            <View className="h-14 w-14 items-center justify-center rounded-lg border border-[#252A34] bg-[#1A1E26]">
              <Camera color="#F97316" size={20} strokeWidth={1.75} />
            </View>
          )}

          <View className="flex-1">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
                ESTIMASI TOTAL
              </Text>
              {durationSec && (
                <Text className="text-xs text-[#8B949E] tabular-nums">
                  Selesai dalam {durationSec} dtk
                </Text>
              )}
            </View>
            <View className="mt-1 flex-row items-baseline gap-2">
              <Text className="text-xl font-bold text-[#F3F4F6] tabular-nums">
                {totals.kalori.toLocaleString('id-ID')} kkal
              </Text>
              <Text className="text-sm font-semibold text-[#38BDF8] tabular-nums">
                · {totals.protein}g Protein
              </Text>
            </View>
          </View>
        </View>

        {/* Daftar Item Hasil AI */}
        <Text className="mb-2.5 text-xs font-medium uppercase tracking-wider text-[#8B949E]">
          ITEM TERDETEKSI ({items.length})
        </Text>

        <View className="gap-3">
          {items.map((item) => {
            const itemKal = Math.round(item.baseKalori * item.multiplier);
            const itemProt = Math.round(item.baseProtein * item.multiplier * 10) / 10;
            const isEditing = editingId === item.id;

            return (
              <View
                key={item.id}
                className="rounded-xl border border-[#252A34] bg-[#12151B] p-4"
              >
                {isEditing ? (
                  <View className="gap-2.5">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
                        EDIT ITEM
                      </Text>
                      <Pressable
                        onPress={() => setEditingId(null)}
                        hitSlop={8}
                        className="rounded-lg border border-[#252A34] bg-[#1A1E26] p-1"
                      >
                        <X color="#8B949E" size={14} strokeWidth={1.75} />
                      </Pressable>
                    </View>

                    <View>
                      <Text className="mb-1 text-xs text-[#8B949E]">
                        Nama Makanan
                      </Text>
                      <TextInput
                        value={editNama}
                        onChangeText={setEditNama}
                        className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2 text-sm text-[#F3F4F6]"
                      />
                    </View>

                    <View>
                      <Text className="mb-1 text-xs text-[#8B949E]">Porsi</Text>
                      <TextInput
                        value={editPorsi}
                        onChangeText={setEditPorsi}
                        className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2 text-sm text-[#F3F4F6]"
                      />
                    </View>

                    <Pressable
                      onPress={handleAutoEstimateEdit}
                      disabled={isEstimatingEdit}
                      className="flex-row items-center justify-center gap-2 rounded-lg border border-[#252A34] bg-[#1A1E26] py-2 active:border-[#F97316]"
                    >
                      {isEstimatingEdit ? (
                        <ActivityIndicator color="#F97316" size="small" />
                      ) : (
                        <Sparkles color="#F97316" size={14} strokeWidth={1.75} />
                      )}
                      <Text className="text-xs font-semibold text-[#F3F4F6]">
                        {isEstimatingEdit ? 'Menghitung...' : 'Hitung Otomatis'}
                      </Text>
                    </Pressable>

                    <View className="flex-row gap-3">
                      <View className="flex-1">
                        <Text className="mb-1 text-xs text-[#8B949E]">
                          Kalori Dasar (kkal)
                        </Text>
                        <TextInput
                          value={editKalori}
                          onChangeText={setEditKalori}
                          keyboardType="number-pad"
                          className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2 text-sm text-[#F3F4F6] tabular-nums"
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="mb-1 text-xs text-[#8B949E]">
                          Protein Dasar (g)
                        </Text>
                        <TextInput
                          value={editProtein}
                          onChangeText={setEditProtein}
                          keyboardType="decimal-pad"
                          className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2 text-sm text-[#F3F4F6] tabular-nums"
                        />
                      </View>
                    </View>

                    {editError && (
                      <View className="rounded-lg border border-[#EF4444] bg-[#1A1E26] p-2.5">
                        <Text className="text-xs text-[#EF4444]">
                          {editError}
                        </Text>
                      </View>
                    )}

                    <View className="mt-1 flex-row gap-2">
                      <Pressable
                        onPress={() => setEditingId(null)}
                        disabled={isEstimatingEdit}
                        className="flex-1 items-center rounded-lg border border-[#252A34] bg-[#1A1E26] py-2"
                      >
                        <Text className="text-xs font-semibold text-[#8B949E]">
                          Batal
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleSaveEdit(item.id)}
                        disabled={isEstimatingEdit}
                        className="flex-1 items-center rounded-lg bg-[#F97316] py-2 active:opacity-90"
                      >
                        <Text className="text-xs font-bold text-[#0A0B0E]">
                          Simpan Perubahan
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <>
                    <View className="flex-row items-start justify-between gap-3">
                      <View className="flex-1">
                        <Text className="text-sm font-semibold text-[#F3F4F6]">
                          {item.nama}
                        </Text>
                        <Text className="mt-0.5 text-xs text-[#8B949E] tabular-nums">
                          {item.porsi}
                          {item.estimasiGram ? ` · ~${item.estimasiGram}g` : ''}
                          {item.metodeMasak ? ` · ${item.metodeMasak}` : ''}
                        </Text>
                      </View>

                      <View className="flex-row items-center gap-1.5">
                        <Pressable
                          onPress={() => handleStartEdit(item)}
                          hitSlop={8}
                          className="rounded-lg border border-[#252A34] bg-[#1A1E26] p-1.5 active:border-[#F97316]"
                        >
                          <Pencil color="#8B949E" size={15} strokeWidth={1.75} />
                        </Pressable>
                        <Pressable
                          onPress={() => handleRemoveItem(item.id)}
                          hitSlop={8}
                          className="rounded-lg border border-[#252A34] bg-[#1A1E26] p-1.5 active:border-[#EF4444]"
                        >
                          <Trash2 color="#EF4444" size={15} strokeWidth={1.75} />
                        </Pressable>
                      </View>
                    </View>

                    <View className="mt-3 flex-row items-center justify-between border-t border-[#252A34] pt-3">
                      <Text className="text-xs font-medium text-[#F3F4F6] tabular-nums">
                        {itemKal} kkal ·{' '}
                        <Text className="text-[#38BDF8]">{itemProt}g P</Text>
                      </Text>

                      {/* Segmented Multiplier Control */}
                      <View className="flex-row rounded-lg border border-[#252A34] bg-[#1A1E26] p-0.5">
                        {MULTIPLIERS.map((mult) => {
                          const active = item.multiplier === mult;
                          return (
                            <Pressable
                              key={mult}
                              onPress={() => handleMultiplierChange(item.id, mult)}
                              className={`rounded-md px-2.5 py-1 ${
                                active ? 'bg-[#F97316]' : 'bg-transparent'
                              }`}
                            >
                              <Text
                                className={`text-xs tabular-nums ${
                                  active
                                    ? 'font-semibold text-[#0A0B0E]'
                                    : 'font-medium text-[#8B949E]'
                                }`}
                              >
                                {mult}x
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </>
                )}
              </View>
            );
          })}
        </View>

        {/* Tombol / Form Tambah Item Manual */}
        {!showManualForm ? (
          <Pressable
            onPress={() => {
              animateLayout();
              setManualError(null);
              setShowManualForm(true);
            }}
            className="mt-3 flex-row items-center justify-center gap-2 rounded-xl border border-[#252A34] bg-[#12151B] py-3 active:border-[#F97316]"
          >
            <Plus color="#F97316" size={16} strokeWidth={2} />
            <Text className="text-sm font-semibold text-[#F3F4F6]">
              Tambah Item Manual
            </Text>
          </Pressable>
        ) : (
          <View className="mt-3 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
                TAMBAH ITEM MANUAL
              </Text>
              <Pressable
                onPress={() => setShowManualForm(false)}
                hitSlop={8}
                className="rounded-lg border border-[#252A34] bg-[#1A1E26] p-1"
              >
                <X color="#8B949E" size={14} strokeWidth={1.75} />
              </Pressable>
            </View>

            <View className="gap-2.5">
              <View>
                <Text className="mb-1 text-xs text-[#8B949E]">Nama Makanan</Text>
                <TextInput
                  value={manualNama}
                  onChangeText={setManualNama}
                  placeholder="Telor Dadar 2 Butir"
                  placeholderTextColor="#8B949E"
                  className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm text-[#F3F4F6]"
                />
              </View>

              <View>
                <Text className="mb-1 text-xs text-[#8B949E]">
                  Porsi / Catatan (Opsional)
                </Text>
                <TextInput
                  value={manualPorsi}
                  onChangeText={setManualPorsi}
                  placeholder="2 butir, goreng minyak"
                  placeholderTextColor="#8B949E"
                  className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm text-[#F3F4F6]"
                />
              </View>

              <Pressable
                onPress={handleAutoEstimateManual}
                disabled={isEstimatingManual}
                className="flex-row items-center justify-center gap-2 rounded-lg border border-[#252A34] bg-[#1A1E26] py-2.5 active:border-[#F97316]"
              >
                {isEstimatingManual ? (
                  <ActivityIndicator color="#F97316" size="small" />
                ) : (
                  <Sparkles color="#F97316" size={14} strokeWidth={1.75} />
                )}
                <Text className="text-xs font-semibold text-[#F3F4F6]">
                  {isEstimatingManual ? 'Menghitung...' : 'Hitung Otomatis'}
                </Text>
              </Pressable>

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="mb-1 text-xs text-[#8B949E]">
                    Kalori (kkal)
                  </Text>
                  <TextInput
                    value={manualKalori}
                    onChangeText={setManualKalori}
                    keyboardType="number-pad"
                    placeholder="185"
                    placeholderTextColor="#8B949E"
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm text-[#F3F4F6] tabular-nums"
                  />
                </View>

                <View className="flex-1">
                  <Text className="mb-1 text-xs text-[#8B949E]">Protein (g)</Text>
                  <TextInput
                    value={manualProtein}
                    onChangeText={setManualProtein}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor="#8B949E"
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3 py-2.5 text-sm text-[#F3F4F6] tabular-nums"
                  />
                </View>
              </View>

              {manualError && (
                <Text className="text-xs font-medium text-[#EF4444]">
                  {manualError}
                </Text>
              )}

              <Pressable
                onPress={handleAddManualItem}
                className="mt-1 items-center rounded-lg bg-[#F97316] py-2.5 active:opacity-90"
              >
                <Text className="text-sm font-bold text-[#0A0B0E]">
                  Tambahkan Item
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Pemilih Tanggal & Tombol Simpan */}
      <View className="border-t border-[#252A34] bg-[#0A0B0E] px-4 py-3">
        <View className="mb-2.5 flex-row items-center gap-2">
          <Text className="text-xs text-[#8B949E]">Tanggal:</Text>
          {[
            { dateStr: todayStr, label: 'Hari Ini' },
            { dateStr: yesterdayStr, label: 'Kemarin' },
            ...(selectedDate !== todayStr && selectedDate !== yesterdayStr
              ? [{ dateStr: selectedDate, label: formatDateLabel(selectedDate) }]
              : []),
          ].map((opt) => {
            const active = targetDate === opt.dateStr;
            return (
              <Pressable
                key={opt.dateStr}
                onPress={() => setTargetDate(opt.dateStr)}
                className={`rounded-md border px-3 py-1.5 ${
                  active
                    ? 'border-[#F97316] bg-[#F97316]/15'
                    : 'border-[#252A34] bg-[#12151B]'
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
        </View>

        <Pressable
          onPress={handleSave}
          disabled={items.length === 0}
          className={`flex-row items-center justify-center gap-2 rounded-lg py-3.5 ${
            items.length === 0 ? 'bg-[#1A1E26]' : 'bg-[#F97316] active:opacity-90'
          }`}
        >
          <Check
            color={items.length === 0 ? '#8B949E' : '#0A0B0E'}
            size={18}
            strokeWidth={2}
          />
          <Text
            className={`text-sm font-bold ${
              items.length === 0 ? 'text-[#8B949E]' : 'text-[#0A0B0E]'
            }`}
          >
            Simpan ke Log ({formatDateLabel(targetDate)})
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
