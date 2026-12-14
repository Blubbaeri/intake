import React from 'react';
import { Linking, Modal, Pressable, Text, View } from 'react-native';
import { ExternalLink, KeyRound, X } from 'lucide-react-native';

interface ApiKeyGuideModalProps {
  visible: boolean;
  onClose: () => void;
}

const STEPS = [
  'Buka Google AI Studio (aistudio.google.com/apikey) dan masuk menggunakan akun Google biasa (gratis, tanpa kartu kredit).',
  'Tekan tombol "Create API key", lalu pilih proyek atau buat proyek baru.',
  'Salin kode kunci yang muncul (berawalan AIzaSy...).',
  'Kembali ke aplikasi ini, tempelkan pada kolom API Key, lalu lanjutkan masuk.',
];

export function ApiKeyGuideModal({ visible, onClose }: ApiKeyGuideModalProps) {
  const handleOpenAiStudio = () => {
    void Linking.openURL('https://aistudio.google.com/apikey');
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-center bg-black/80 px-5">
        <View className="rounded-xl border border-[#1E232D] bg-[#12151B] p-5">
          <View className="mb-3 flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <KeyRound color="#38BDF8" size={16} strokeWidth={1.75} />
              <Text className="text-xs font-bold uppercase tracking-widest text-[#38BDF8]">
                CARA AMBIL API KEY
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              className="rounded-lg border border-[#1E232D] bg-[#1A1E26] p-1.5"
            >
              <X color="#8B949E" size={15} strokeWidth={1.75} />
            </Pressable>
          </View>

          <Text className="mb-4 text-sm font-semibold text-[#F3F4F6]">
            Panduan Mendapatkan Kunci Gratis Google AI Studio
          </Text>

          <View className="gap-2.5">
            {STEPS.map((step, idx) => (
              <View
                key={idx}
                className="flex-row items-start gap-2.5 rounded-lg border border-[#1E232D] bg-[#1A1E26] p-3"
              >
                <View className="h-5 w-5 items-center justify-center rounded-md bg-[#F97316]/15">
                  <Text className="text-xs font-bold text-[#F97316] tabular-nums">
                    {idx + 1}
                  </Text>
                </View>
                <Text className="flex-1 text-xs leading-5 text-[#F3F4F6]">
                  {step}
                </Text>
              </View>
            ))}
          </View>

          <View className="mt-5 flex-row gap-2.5">
            <Pressable
              onPress={onClose}
              className="flex-1 items-center rounded-lg border border-[#1E232D] bg-[#1A1E26] py-3 active:opacity-80"
            >
              <Text className="text-xs font-semibold text-[#F3F4F6]">Tutup</Text>
            </Pressable>

            <Pressable
              onPress={handleOpenAiStudio}
              className="flex-[1.5] flex-row items-center justify-center gap-1.5 rounded-lg bg-[#F97316] py-3 active:opacity-90"
            >
              <ExternalLink color="#0A0B0E" size={14} strokeWidth={2} />
              <Text className="text-xs font-bold text-[#0A0B0E]">
                Buka Google AI Studio
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
