import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  UIManager,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import {
  formatDateLabel,
  getOffsetDateString,
  getTodayDateString,
} from '@/data/mockData';
import {
  estimateMultipleFoodItemsFromText,
  mapGeminiErrorMessage,
} from '@/services/geminiVision';
import { FoodItem } from '@/types';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const MULTIPLIERS: (0.75 | 1 | 1.5)[] = [0.75, 1, 1.5];
const SHEET_MAX_HEIGHT = Math.round(Dimensions.get('window').height * 0.88);

interface ManualFoodLogModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved?: (count: number, totalKalori: number, dateStr: string) => void;
}

function sanitizeInteger(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(',', '.').replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

export function ManualFoodLogModal({
  visible,
  onClose,
  onSaved,
}: ManualFoodLogModalProps) {
  const insets = useSafeAreaInsets();
  const { selectedDate, addAiScanLog } = useApp();

  const todayStr = getTodayDateString();
  const yesterdayStr = getOffsetDateString(-1);

  const [promptText, setPromptText] = useState('');
  const [items, setItems] = useState<FoodItem[]>([]);
  const [targetDate, setTargetDate] = useState<string>(selectedDate);

  const [isEstimating, setIsEstimating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inline edit state per card
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editPorsi, setEditPorsi] = useState('');
  const [editKalori, setEditKalori] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      setTargetDate(selectedDate);
    }
  }, [visible, selectedDate, translateY]);

  const resetForm = () => {
    setPromptText('');
    setItems([]);
    setEditingId(null);
    setEditError(null);
    setErrorMsg(null);
  };

  const handleClose = () => {
    if (isEstimating) return;
    resetForm();
    translateY.setValue(0);
    onClose();
  };

  // PanResponder khusus di area handle bar atas agar tidak bentrok dengan ScrollView
  const handlePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 4,
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy > 0) {
          translateY.setValue(gesture.dy);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > 70 || gesture.vy > 0.6) {
          Animated.timing(translateY, {
            toValue: 400,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            handleClose();
          });
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            friction: 7,
            tension: 100,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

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

  const handleAutoEstimate = async () => {
    if (promptText.trim().length < 2) {
      setErrorMsg('Tuliskan minimal satu nama makanan terlebih dahulu.');
      return;
    }
    setErrorMsg(null);
    setIsEstimating(true);
    try {
      const detected = await estimateMultipleFoodItemsFromText(promptText);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setItems((prev) => [...prev, ...detected]);
      setPromptText('');
    } catch (err) {
      setErrorMsg(mapGeminiErrorMessage(err));
    } finally {
      setIsEstimating(false);
    }
  };

  const handleAddBlankCard = () => {
    const newId = `manual-blank-${Date.now()}`;
    const blankItem: FoodItem = {
      id: newId,
      nama: 'Item Baru',
      porsi: '1 porsi',
      baseKalori: 0,
      baseProtein: 0,
      multiplier: 1,
    };
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setItems((prev) => [...prev, blankItem]);
    setEditingId(newId);
    setEditNama('');
    setEditPorsi('1 porsi');
    setEditKalori('');
    setEditProtein('');
    setEditError(null);
  };

  const handleStartEdit = (item: FoodItem) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setEditingId(item.id);
    setEditNama(item.nama === 'Item Baru' ? '' : item.nama);
    setEditPorsi(item.porsi);
    setEditKalori(item.baseKalori > 0 ? String(item.baseKalori) : '');
    setEditProtein(item.baseProtein > 0 ? String(item.baseProtein) : '');
    setEditError(null);
  };

  const handleSaveEdit = (id: string) => {
    const cleanNama = editNama.trim();
    const kal = parseInt(editKalori, 10);
    const prot =
      editProtein.trim() === '' ? 0 : parseFloat(editProtein.replace(',', '.'));

    if (!cleanNama) {
      setEditError('Nama makanan wajib diisi.');
      return;
    }
    if (isNaN(kal) || kal <= 0) {
      setEditError('Kalori harus angka lebih dari 0.');
      return;
    }

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              nama: cleanNama,
              porsi: editPorsi.trim() || '1 porsi',
              baseKalori: kal,
              baseProtein:
                isNaN(prot) || prot < 0 ? 0 : Math.round(prot * 10) / 10,
            }
          : item
      )
    );
    setEditingId(null);
    setEditError(null);
  };

  const handleMultiplierChange = (id: string, multiplier: 0.75 | 1 | 1.5) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, multiplier } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (editingId === id) setEditingId(null);
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const validItems = items.filter(
    (item) => item.nama.trim().length > 0 && item.baseKalori > 0
  );
  const canSave = validItems.length > 0 && !isEstimating && editingId === null;

  const handleSaveAll = () => {
    if (!canSave) return;
    addAiScanLog(validItems, undefined, targetDate);
    const count = validItems.length;
    const savedKal = totals.kalori;
    const savedDate = targetDate;
    resetForm();
    onClose();
    onSaved?.(count, savedKal, savedDate);
  };

  const dateOptions = useMemo(() => {
    const opts: { dateStr: string; label: string }[] = [
      { dateStr: todayStr, label: 'Hari Ini' },
      { dateStr: yesterdayStr, label: 'Kemarin' },
    ];
    if (selectedDate !== todayStr && selectedDate !== yesterdayStr) {
      opts.push({ dateStr: selectedDate, label: formatDateLabel(selectedDate) });
    }
    return opts;
  }, [selectedDate, todayStr, yesterdayStr]);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1 justify-end bg-black/75"
      >
        <Pressable className="flex-1" onPress={handleClose} />
        <Animated.View
          style={{
            maxHeight: SHEET_MAX_HEIGHT,
            paddingBottom: Math.max(insets.bottom, 16) + 10,
            transform: [{ translateY }],
          }}
          className="w-full rounded-t-2xl border-t border-[#1E232D] bg-[#12151B] px-4 pt-3"
        >
          {/* Area Handle Bar khusus Swipe-Down */}
          <View {...handlePanResponder.panHandlers} className="mb-3">
            <View className="items-center pb-3 pt-1">
              <View className="h-1.5 w-10 rounded-full bg-[#2A303C]" />
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-semibold text-[#F3F4F6]">
                Catat Makanan Manual
              </Text>
              <Pressable
                onPress={handleClose}
                hitSlop={8}
                className="rounded-lg border border-[#1E232D] bg-[#1A1E26] p-1.5"
              >
                <X color="#8B949E" size={16} strokeWidth={1.75} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
          >
            {/* Input Teks Multi-Item + Hitung Otomatis AI */}
            <View className="gap-2.5 rounded-xl border border-[#1E232D] bg-[#0A0B0E] p-3">
              <TextInput
                value={promptText}
                onChangeText={setPromptText}
                multiline
                placeholder="Contoh: nasi putih 1 porsi, ayam goreng paha, es teh manis"
                placeholderTextColor="#8B949E"
                className="min-h-[56px] rounded-lg border border-[#1E232D] bg-[#12151B] px-3 py-2.5 text-sm text-[#F3F4F6]"
              />

              <View className="flex-row gap-2">
                <Pressable
                  onPress={handleAutoEstimate}
                  disabled={isEstimating}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg bg-[#F97316] py-2.5 active:opacity-90"
                >
                  {isEstimating ? (
                    <ActivityIndicator color="#0A0B0E" size="small" />
                  ) : (
                    <Sparkles color="#0A0B0E" size={14} strokeWidth={2} />
                  )}
                  <Text className="text-xs font-bold text-[#0A0B0E]">
                    {isEstimating ? 'Memproses...' : 'Hitung Otomatis AI'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleAddBlankCard}
                  disabled={isEstimating}
                  className="flex-row items-center justify-center gap-1 rounded-lg border border-[#1E232D] bg-[#12151B] px-3 py-2.5 active:border-[#F97316]"
                >
                  <Plus color="#F97316" size={14} strokeWidth={2} />
                  <Text className="text-xs font-semibold text-[#F3F4F6]">
                    Card Kosong
                  </Text>
                </Pressable>
              </View>

              {errorMsg && (
                <View className="rounded-lg border border-[#EF4444] bg-[#12151B] p-2.5">
                  <Text className="text-xs text-[#EF4444]">{errorMsg}</Text>
                </View>
              )}
            </View>

            {/* Daftar Kartu Item */}
            {items.length > 0 && (
              <View className="gap-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-medium uppercase tracking-wider text-[#8B949E]">
                    DAFTAR ITEM ({items.length})
                  </Text>
                  <Text className="text-xs font-semibold tabular-nums">
                    <Text className="text-[#F97316]">
                      {totals.kalori.toLocaleString('id-ID')} kkal
                    </Text>
                    <Text className="text-[#8B949E]"> · </Text>
                    <Text className="text-[#38BDF8]">{totals.protein}g P</Text>
                  </Text>
                </View>

                {items.map((item) => {
                  const isEditing = editingId === item.id;
                  const itemKal = Math.round(item.baseKalori * item.multiplier);
                  const itemProt =
                    Math.round(item.baseProtein * item.multiplier * 10) / 10;

                  return (
                    <View
                      key={item.id}
                      className="rounded-xl border border-[#252A34] bg-[#1A1E26] p-3.5"
                    >
                      {isEditing ? (
                        <View className="gap-2">
                          <TextInput
                            value={editNama}
                            onChangeText={setEditNama}
                            placeholder="Nama makanan"
                            placeholderTextColor="#8B949E"
                            className="rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2 text-sm text-[#F3F4F6]"
                          />
                          <TextInput
                            value={editPorsi}
                            onChangeText={setEditPorsi}
                            placeholder="Porsi (mis. 1 porsi)"
                            placeholderTextColor="#8B949E"
                            className="rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2 text-xs text-[#F3F4F6]"
                          />
                          <View className="flex-row gap-2">
                            <TextInput
                              value={editKalori}
                              onChangeText={(v) => setEditKalori(sanitizeInteger(v))}
                              keyboardType="numeric"
                              placeholder="Kalori (kkal)"
                              placeholderTextColor="#8B949E"
                              className="flex-1 rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2 text-sm font-bold text-[#F97316] tabular-nums"
                            />
                            <TextInput
                              value={editProtein}
                              onChangeText={(v) => setEditProtein(sanitizeDecimal(v))}
                              keyboardType="numeric"
                              placeholder="Protein (g)"
                              placeholderTextColor="#8B949E"
                              className="flex-1 rounded-lg border border-[#252A34] bg-[#12151B] px-3 py-2 text-sm font-bold text-[#38BDF8] tabular-nums"
                            />
                          </View>
                          {editError && (
                            <Text className="text-xs text-[#EF4444]">
                              {editError}
                            </Text>
                          )}
                          <View className="flex-row gap-2 pt-1">
                            <Pressable
                              onPress={() => {
                                if (item.baseKalori === 0 && item.nama === 'Item Baru') {
                                  handleRemoveItem(item.id);
                                } else {
                                  setEditingId(null);
                                  setEditError(null);
                                }
                              }}
                              className="flex-1 items-center rounded-lg border border-[#252A34] bg-[#12151B] py-2"
                            >
                              <Text className="text-xs font-semibold text-[#8B949E]">
                                Batal
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => handleSaveEdit(item.id)}
                              className="flex-1 flex-row items-center justify-center gap-1 rounded-lg bg-[#F97316] py-2"
                            >
                              <Check color="#0A0B0E" size={14} strokeWidth={2.5} />
                              <Text className="text-xs font-bold text-[#0A0B0E]">
                                Simpan Card
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ) : (
                        <>
                          <View className="flex-row items-start justify-between gap-2">
                            <View className="flex-1">
                              <Text className="text-sm font-semibold text-[#F3F4F6]">
                                {item.nama}
                              </Text>
                              <Text className="mt-0.5 text-xs text-[#8B949E]">
                                {item.porsi}
                                {item.metodeMasak ? ` · ${item.metodeMasak}` : ''}
                              </Text>
                            </View>
                            <View className="flex-row gap-1.5">
                              <Pressable
                                onPress={() => handleStartEdit(item)}
                                hitSlop={8}
                                className="rounded-lg border border-[#252A34] bg-[#12151B] p-1.5"
                              >
                                <Pencil color="#8B949E" size={14} strokeWidth={1.75} />
                              </Pressable>
                              <Pressable
                                onPress={() => handleRemoveItem(item.id)}
                                hitSlop={8}
                                className="rounded-lg border border-[#252A34] bg-[#12151B] p-1.5"
                              >
                                <Trash2 color="#EF4444" size={14} strokeWidth={1.75} />
                              </Pressable>
                            </View>
                          </View>

                          <View className="mt-2.5 flex-row items-center justify-between border-t border-[#252A34] pt-2.5">
                            <Text className="text-xs font-semibold tabular-nums">
                              <Text className="text-[#F97316]">{itemKal} kkal</Text>
                              <Text className="text-[#8B949E]"> · </Text>
                              <Text className="text-[#38BDF8]">{itemProt}g P</Text>
                            </Text>

                            <View className="flex-row rounded-lg border border-[#252A34] bg-[#12151B] p-0.5">
                              {MULTIPLIERS.map((mult) => {
                                const active = item.multiplier === mult;
                                return (
                                  <Pressable
                                    key={mult}
                                    onPress={() =>
                                      handleMultiplierChange(item.id, mult)
                                    }
                                    className={`rounded-md px-2 py-1 ${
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
            )}

            {/* Pemilih Tanggal Tujuan Simpan */}
            <View>
              <Text className="mb-1.5 text-xs text-[#8B949E]">
                Simpan ke Tanggal
              </Text>
              <View className="flex-row gap-2">
                {dateOptions.map((opt) => {
                  const active = targetDate === opt.dateStr;
                  return (
                    <Pressable
                      key={opt.dateStr}
                      onPress={() => setTargetDate(opt.dateStr)}
                      className={`flex-1 items-center rounded-lg border py-2 ${
                        active
                          ? 'border-[#F97316] bg-[#F97316]/15'
                          : 'border-[#1E232D] bg-[#1A1E26]'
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
            </View>
          </ScrollView>

          {/* Tombol Simpan Semua ke Log */}
          <View className="mt-2 border-t border-[#1E232D] pt-3">
            <Pressable
              onPress={handleSaveAll}
              disabled={!canSave}
              className={`items-center rounded-lg py-3.5 ${
                canSave ? 'bg-[#F97316] active:opacity-90' : 'bg-[#1A1E26]'
              }`}
            >
              <Text
                className={`text-sm font-bold tabular-nums ${
                  canSave ? 'text-[#0A0B0E]' : 'text-[#8B949E]'
                }`}
              >
                {canSave
                  ? `Simpan Semua ke Log (${totals.kalori.toLocaleString('id-ID')} kkal · ${totals.protein}g P)`
                  : 'Simpan Semua ke Log'}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
