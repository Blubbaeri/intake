import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

interface DarkTimePickerModalProps {
  visible: boolean;
  initialTime?: string; // "HH:mm"
  onCancel: () => void;
  onConfirm: (time: string) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export function DarkTimePickerModal({
  visible,
  initialTime = '07:00',
  onCancel,
  onConfirm,
}: DarkTimePickerModalProps) {
  const [selectedHour, setSelectedHour] = useState('07');
  const [selectedMinute, setSelectedMinute] = useState('00');

  useEffect(() => {
    if (!visible) return;
    const match = /^(\d{1,2}):(\d{2})$/.exec(initialTime.trim());
    if (match) {
      const h = Math.min(23, Math.max(0, parseInt(match[1], 10)));
      const m = Math.min(59, Math.max(0, parseInt(match[2], 10)));
      setSelectedHour(String(h).padStart(2, '0'));
      setSelectedMinute(String(m).padStart(2, '0'));
    } else {
      setSelectedHour('07');
      setSelectedMinute('00');
    }
  }, [visible, initialTime]);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View className="flex-1 justify-center bg-black/80 px-5">
        <View className="rounded-xl border border-[#2A303C] bg-[#12151B] p-5">
          <Text className="text-xs font-bold uppercase tracking-widest text-[#8B949E]">
            PILIH WAKTU
          </Text>
          <Text className="mt-1 text-2xl font-bold text-[#F97316] tabular-nums">
            {selectedHour}:{selectedMinute}
          </Text>

          <View className="mt-4 flex-row gap-3">
            {/* Kolom Jam */}
            <View className="flex-1">
              <Text className="mb-1.5 text-center text-xs font-medium uppercase tracking-wider text-[#8B949E]">
                JAM
              </Text>
              <ScrollView
                className="h-44 rounded-lg border border-[#2A303C] bg-[#0A0B0E]"
                showsVerticalScrollIndicator={false}
              >
                {HOURS.map((h) => {
                  const active = h === selectedHour;
                  return (
                    <Pressable
                      key={h}
                      onPress={() => setSelectedHour(h)}
                      className={`items-center py-2.5 ${
                        active ? 'bg-[#F97316]' : 'bg-transparent'
                      }`}
                    >
                      <Text
                        className={`text-sm tabular-nums ${
                          active
                            ? 'font-bold text-[#0A0B0E]'
                            : 'font-medium text-[#F3F4F6]'
                        }`}
                      >
                        {h}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Kolom Menit */}
            <View className="flex-1">
              <Text className="mb-1.5 text-center text-xs font-medium uppercase tracking-wider text-[#8B949E]">
                MENIT
              </Text>
              <ScrollView
                className="h-44 rounded-lg border border-[#2A303C] bg-[#0A0B0E]"
                showsVerticalScrollIndicator={false}
              >
                {MINUTES.map((m) => {
                  const active = m === selectedMinute;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setSelectedMinute(m)}
                      className={`items-center py-2.5 ${
                        active ? 'bg-[#F97316]' : 'bg-transparent'
                      }`}
                    >
                      <Text
                        className={`text-sm tabular-nums ${
                          active
                            ? 'font-bold text-[#0A0B0E]'
                            : 'font-medium text-[#F3F4F6]'
                        }`}
                      >
                        {m}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>

          <View className="mt-5 flex-row gap-3">
            <Pressable
              onPress={onCancel}
              className="flex-1 items-center rounded-lg border border-[#2A303C] bg-[#1A1F29] py-3 active:opacity-80"
            >
              <Text className="text-sm font-semibold text-[#F3F4F6]">Batal</Text>
            </Pressable>
            <Pressable
              onPress={() => onConfirm(`${selectedHour}:${selectedMinute}`)}
              className="flex-1 items-center rounded-lg bg-[#F97316] py-3 active:opacity-90"
            >
              <Text className="text-sm font-bold text-[#0A0B0E]">
                Pilih Waktu
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
