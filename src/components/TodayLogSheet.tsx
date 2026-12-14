import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Camera, ChevronDown, ChevronUp, Plus, Trash2, Utensils } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import { formatDateLabel } from '@/data/mockData';
import { getFoodLogsByDate } from '@/db/database';
import { FoodLog } from '@/types';

const SCREEN_HEIGHT = Dimensions.get('window').height;
const SHEET_MIN_HEIGHT = Math.round(SCREEN_HEIGHT * 0.78);
const SHEET_MAX_HEIGHT = Math.round(SCREEN_HEIGHT * 0.85);

function AnimatedLogRow({
  log,
  onDelete,
}: {
  log: FoodLog;
  onDelete: (id: string) => void;
}) {
  const anim = useRef(new Animated.Value(1)).current;
  const [deleting, setDeleting] = useState(false);

  const handleDeletePress = () => {
    if (deleting) return;
    setDeleting(true);
    Animated.timing(anim, {
      toValue: 0,
      duration: 220,
      useNativeDriver: false,
    }).start(() => {
      onDelete(log.id);
    });
  };

  const itemNames = log.items.map((i) => i.nama).join(', ');

  return (
    <Animated.View
      style={{
        opacity: anim,
        maxHeight: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 100],
        }),
        marginBottom: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 10],
        }),
        overflow: 'hidden',
      }}
    >
      <View className="flex-row items-center justify-between gap-3 rounded-xl border border-[#252A34] bg-[#1A1E26] p-3">
        <View className="flex-row flex-1 items-center gap-3">
          {log.fotoUri ? (
            <Image
              source={{ uri: log.fotoUri }}
              className="h-10 w-10 rounded-lg border border-[#252A34]"
            />
          ) : (
            <View className="h-10 w-10 items-center justify-center rounded-lg border border-[#252A34] bg-[#12151B]">
              {log.metodeInput === 'ai_scan' ? (
                <Camera color="#F97316" size={18} strokeWidth={1.75} />
              ) : (
                <Utensils color="#8B949E" size={18} strokeWidth={1.75} />
              )}
            </View>
          )}
          <View className="flex-1">
            <Text
              numberOfLines={1}
              className="text-sm font-medium text-[#F3F4F6]"
            >
              {itemNames}
            </Text>
            <Text className="mt-0.5 text-xs tabular-nums">
              <Text className="text-[#8B949E]">{log.waktu} · </Text>
              <Text className="font-semibold text-[#F97316]">
                {log.totalKalori.toLocaleString('id-ID')} kkal
              </Text>
              <Text className="text-[#8B949E]"> · </Text>
              <Text className="font-semibold text-[#38BDF8]">
                {log.totalProtein}g P
              </Text>
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handleDeletePress}
          disabled={deleting}
          hitSlop={8}
          className="rounded-lg border border-[#252A34] bg-[#12151B] p-2 active:border-[#EF4444]"
        >
          <Trash2 color="#EF4444" size={16} strokeWidth={1.75} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

interface TodayLogSheetProps {
  hideDockedBar?: boolean;
  targetDateStr?: string | null;
  controlledVisible?: boolean;
  onControlledClose?: () => void;
  onAddMoreForDate?: (dateStr: string) => void;
}

export function TodayLogSheet({
  hideDockedBar = false,
  targetDateStr,
  controlledVisible,
  onControlledClose,
  onAddMoreForDate,
}: TodayLogSheetProps = {}) {
  const { selectedDate, todayLogs, todayTotals, removeFoodLog } = useApp();
  const [internalExpanded, setInternalExpanded] = useState(false);
  const [externalLogs, setExternalLogs] = useState<FoodLog[]>([]);
  const translateY = useRef(new Animated.Value(0)).current;

  const isControlled = controlledVisible !== undefined;
  const expanded = isControlled ? controlledVisible : internalExpanded;
  const activeDate = targetDateStr ?? selectedDate;

  useEffect(() => {
    if (isControlled && expanded && targetDateStr) {
      void getFoodLogsByDate(targetDateStr).then(setExternalLogs);
    }
  }, [isControlled, expanded, targetDateStr]);

  const displayedLogs = isControlled ? externalLogs : todayLogs;
  const displayedTotals = isControlled
    ? externalLogs.reduce(
        (acc, log) => ({
          kalori: Math.round((acc.kalori + log.totalKalori) * 10) / 10,
          protein: Math.round((acc.protein + log.totalProtein) * 10) / 10,
        }),
        { kalori: 0, protein: 0 }
      )
    : todayTotals;

  const handleDeleteLog = (logId: string) => {
    if (isControlled) {
      setExternalLogs((prev) => prev.filter((l) => l.id !== logId));
    }
    removeFoodLog(logId);
  };

  useEffect(() => {
    if (expanded) {
      translateY.setValue(0);
    }
  }, [expanded, translateY]);

  const closeSheet = () => {
    if (isControlled) {
      onControlledClose?.();
    } else {
      setInternalExpanded(false);
    }
    translateY.setValue(0);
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
            toValue: SHEET_MAX_HEIGHT,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            closeSheet();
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

  const dateTitle = formatDateLabel(activeDate);

  return (
    <>
      {/* Collapsed Docked Bar */}
      {!hideDockedBar && (
        <Pressable
          onPress={() => setInternalExpanded(true)}
          className="border-t border-[#252A34] bg-[#12151B] px-4 pb-3 pt-2.5 rounded-t-2xl active:bg-[#1A1E26]"
        >
          <View className="mb-2 items-center">
            <View className="h-1 w-9 rounded-full bg-[#252A34]" />
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-[#F3F4F6]">
              Log {dateTitle} ({displayedLogs.length})
            </Text>
            <View className="flex-row items-center gap-2">
              <Text className="text-xs font-semibold tabular-nums">
                <Text className="text-[#F97316]">
                  {displayedTotals.kalori.toLocaleString('id-ID')} kkal
                </Text>
                <Text className="text-[#8B949E]"> · </Text>
                <Text className="text-[#38BDF8]">
                  {displayedTotals.protein}g P
                </Text>
              </Text>
              <ChevronUp color="#8B949E" size={16} strokeWidth={1.75} />
            </View>
          </View>
        </Pressable>
      )}

      {/* Expanded Bottom Sheet Modal */}
      <Modal
        visible={expanded}
        transparent
        statusBarTranslucent
        animationType="slide"
        onRequestClose={closeSheet}
      >
        <View className="flex-1 justify-end bg-black/70">
          <Pressable className="flex-1" onPress={closeSheet} />
          <Animated.View
            style={{
              minHeight: SHEET_MIN_HEIGHT,
              maxHeight: SHEET_MAX_HEIGHT,
              backgroundColor: '#12151B',
              borderTopWidth: 1,
              borderTopColor: '#1E232D',
              transform: [{ translateY }],
            }}
            className="w-full rounded-t-2xl px-4 pb-8 pt-3"
          >
            {/* Area Handle Bar & Header khusus Swipe-Down */}
            <View {...handlePanResponder.panHandlers} className="mb-3">
              <View className="items-center pb-3 pt-1">
                <View className="h-1.5 w-10 rounded-full bg-[#2A303C]" />
              </View>
              <View className="w-full flex-row items-center justify-between">
                <View>
                  <Text className="text-base font-semibold text-[#F3F4F6]">
                    Log {dateTitle} ({displayedLogs.length})
                  </Text>
                  <Text className="mt-0.5 text-xs font-semibold tabular-nums">
                    <Text className="text-[#8B949E]">Total: </Text>
                    <Text className="text-[#F97316]">
                      {displayedTotals.kalori.toLocaleString('id-ID')} kkal
                    </Text>
                    <Text className="text-[#8B949E]"> · </Text>
                    <Text className="text-[#38BDF8]">
                      {displayedTotals.protein}g Protein
                    </Text>
                  </Text>
                </View>
                <View className="flex-row items-center gap-2">
                  {onAddMoreForDate && (
                    <Pressable
                      onPress={() => {
                        closeSheet();
                        onAddMoreForDate(activeDate);
                      }}
                      className="flex-row items-center gap-1 rounded-lg bg-[#F97316] px-2.5 py-2"
                    >
                      <Plus color="#0A0B0E" size={14} strokeWidth={2.5} />
                      <Text className="text-xs font-bold text-[#0A0B0E]">
                        Tambah
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={closeSheet}
                    hitSlop={8}
                    className="rounded-lg border border-[#252A34] bg-[#1A1E26] p-2"
                  >
                    <ChevronDown color="#8B949E" size={18} strokeWidth={1.75} />
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Log List (ScrollView bebas dari PanResponder) */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              {displayedLogs.length === 0 ? (
                <View className="items-center rounded-xl border border-[#252A34] bg-[#1A1E26] px-4 py-8">
                  <Utensils color="#8B949E" size={24} strokeWidth={1.75} />
                  <Text className="mt-2 text-sm font-medium text-[#F3F4F6]">
                    Belum ada log pada {dateTitle}
                  </Text>
                  <Text className="mt-1 text-center text-xs text-[#8B949E]">
                    Gunakan Quick Log, Catat Manual, atau Scan Makanan untuk mencatat asupan.
                  </Text>
                </View>
              ) : (
                displayedLogs.map((log) => (
                  <AnimatedLogRow
                    key={log.id}
                    log={log}
                    onDelete={handleDeleteLog}
                  />
                ))
              )}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}
