import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AlertCircle, Camera, RefreshCw, Sparkles } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import { analyzeFoodImage, mapGeminiErrorMessage } from '@/services/geminiVision';

export default function ScanPreviewScreen() {
  const router = useRouter();
  const { profile, pendingScanImage, setPendingScanImage } = useApp();
  const imageUri = pendingScanImage?.uri;
  const [notes, setNotes] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isAnalyzing) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  const formatTimer = (totalSec: number) => {
    const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const handleAnalyze = async () => {
    if (!imageUri || imageUri.trim() === '') {
      setErrorMsg('Pilih atau ambil foto makanan terlebih dahulu sebelum menganalisis.');
      return;
    }

    setErrorMsg(null);
    setElapsedSeconds(0);
    setIsAnalyzing(true);
    try {
      const result = await analyzeFoodImage(
        imageUri,
        notes,
        pendingScanImage?.base64,
        profile.pantangan
      );
      setPendingScanImage({
        uri: result.compressedUri,
        base64: pendingScanImage?.base64,
      });
      router.push({
        pathname: '/scan/confirm' as never,
        params: {
          items: JSON.stringify(result.items),
          durationSec: result.durationSec,
        },
      });
    } catch (err) {
      setErrorMsg(mapGeminiErrorMessage(err));
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#0A0B0E]">
      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Preview Foto */}
        <View className="h-56 w-full overflow-hidden rounded-xl border border-[#252A34] bg-[#12151B]">
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              className="h-full w-full"
              resizeMode="cover"
            />
          ) : (
            <View className="flex-1 items-center justify-center gap-2">
              <Camera color="#8B949E" size={32} strokeWidth={1.75} />
              <Text className="text-xs font-medium text-[#8B949E]">
                Tidak ada foto dipilih
              </Text>
            </View>
          )}
        </View>

        {/* Input Catatan Tambahan */}
        <View className="mt-5">
          <Text className="mb-2 text-xs font-medium uppercase tracking-wider text-[#8B949E]">
            CATATAN TAMBAHAN (OPSIONAL)
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Contoh: telor 2 ceplok, lele goreng, nasi 1 porsi"
            placeholderTextColor="#8B949E"
            editable={!isAnalyzing}
            className="rounded-lg border border-[#252A34] bg-[#1A1E26] px-3.5 py-3 text-sm text-[#F3F4F6]"
          />
        </View>

        {/* Banner Error Datar */}
        {errorMsg && (
          <View className="mt-4 rounded-xl border border-[#EF4444] bg-[#12151B] p-3.5">
            <View className="flex-row items-start gap-2.5">
              <AlertCircle color="#EF4444" size={18} strokeWidth={1.75} />
              <Text className="flex-1 text-xs leading-5 text-[#F3F4F6]">
                {errorMsg}
              </Text>
            </View>
            <Pressable
              onPress={handleAnalyze}
              className="mt-3 items-center rounded-lg border border-[#EF4444] bg-[#EF4444]/15 py-2 active:opacity-80"
            >
              <Text className="text-xs font-semibold text-[#EF4444]">
                Coba Lagi
              </Text>
            </Pressable>
          </View>
        )}

        {/* Loading Skeleton Datar */}
        {isAnalyzing ? (
          <View className="mt-6 gap-3 rounded-xl border border-[#252A34] bg-[#12151B] p-4">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <Sparkles color="#F97316" size={16} strokeWidth={1.75} />
                <Text className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
                  MENGANALISIS FOTO · {formatTimer(elapsedSeconds)}
                </Text>
              </View>
              <Text className="text-lg font-bold text-[#F97316] tabular-nums">
                {formatTimer(elapsedSeconds)}
              </Text>
            </View>
            <View className="h-4 w-3/4 rounded bg-[#1A1E26]" />
            <View className="h-4 w-1/2 rounded bg-[#1A1E26]" />
            <View className="h-4 w-2/3 rounded bg-[#1A1E26]" />
          </View>
        ) : (
          /* 2 Tombol Aksi */
          <View className="mt-6 flex-row gap-3">
            <Pressable
              onPress={() => router.back()}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-lg border border-[#252A34] bg-[#12151B] py-3.5 active:border-[#F97316]"
            >
              <RefreshCw color="#F3F4F6" size={16} strokeWidth={1.75} />
              <Text className="text-sm font-semibold text-[#F3F4F6]">
                Ganti Foto
              </Text>
            </Pressable>

            <Pressable
              onPress={handleAnalyze}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-lg bg-[#F97316] py-3.5 active:opacity-90"
            >
              <Sparkles color="#0A0B0E" size={16} strokeWidth={2} />
              <Text className="text-sm font-bold text-[#0A0B0E]">
                Analisis Kalori
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
