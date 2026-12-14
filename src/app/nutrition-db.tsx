import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Database, Plus, Search, Trash2, X } from 'lucide-react-native';
import {
  deleteNutritionCacheItem,
  getAllNutritionCache,
  NutritionCacheEntry,
} from '@/db/database';
import { useApp } from '@/context/AppContext';

type SortKey =
  | 'terbaru'
  | 'terlama'
  | 'kalori_desc'
  | 'kalori_asc'
  | 'protein_desc'
  | 'protein_asc';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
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

export default function NutritionDbScreen() {
  const { addQuickMenu } = useApp();
  const [entries, setEntries] = useState<NutritionCacheEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('terbaru');
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    const data = await getAllNutritionCache();
    setEntries(data);
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const showBanner = (msg: string) => {
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(null), 2500);
  };

  const handleCopyToQuickMenu = (entry: NutritionCacheEntry) => {
    const { nama, porsi } = parseCacheKey(entry.cacheKey);
    addQuickMenu({
      nama,
      porsi,
      kalori: entry.calories,
      protein: entry.protein,
      kategori: 'camilan',
    });
    showBanner(`Disalin ke Quick Menu: ${nama}`);
  };

  const handleDelete = async (cacheKey: string) => {
    await deleteNutritionCacheItem(cacheKey);
    setEntries((prev) => prev.filter((item) => item.cacheKey !== cacheKey));
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? entries.filter((item) => item.cacheKey.toLowerCase().includes(q))
      : entries;

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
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
  }, [entries, searchQuery, sortBy]);

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#0A0B0E]">
      <View className="flex-1 px-4 pt-3">
        {/* Total Counter */}
        <Text className="mb-2.5 text-xs font-medium uppercase tracking-wider text-[#8B949E] tabular-nums">
          {entries.length} ITEM TERSIMPAN
        </Text>

        {/* Search Bar */}
        <View className="mb-3 flex-row items-center rounded-lg border border-[#2A303C] bg-[#12151B] px-3 py-2">
          <Search color="#8B949E" size={16} strokeWidth={1.75} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Cari nama makanan atau porsi..."
            placeholderTextColor="#8B949E"
            className="ml-2.5 flex-1 text-sm text-[#F3F4F6]"
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <X color="#8B949E" size={16} strokeWidth={1.75} />
            </Pressable>
          )}
        </View>

        {/* Baris Chip Sorting */}
        <View className="mb-3">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {SORT_OPTIONS.map((opt) => {
              const active = sortBy === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setSortBy(opt.key)}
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
          </ScrollView>
        </View>

        {/* Konfirmasi Banner */}
        {bannerMsg && (
          <View className="mb-3 rounded-lg border border-[#22C55E]/40 bg-[#12151B] px-3.5 py-2.5">
            <Text className="text-xs font-medium text-[#22C55E]">
              {bannerMsg}
            </Text>
          </View>
        )}

        {/* Daftar Cache */}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 28, gap: 10 }}
          showsVerticalScrollIndicator={false}
        >
          {filteredAndSorted.length === 0 ? (
            <View className="mt-4 items-center rounded-xl border border-[#252A34] bg-[#12151B] px-4 py-10">
              <Database color="#8B949E" size={24} strokeWidth={1.75} />
              <Text className="mt-2.5 text-sm font-medium text-[#F3F4F6]">
                {entries.length === 0
                  ? 'Database AI masih kosong'
                  : 'Tidak ada item yang cocok'}
              </Text>
              <Text className="mt-1 text-center text-xs leading-4 text-[#8B949E]">
                {entries.length === 0
                  ? 'Hasil Hitung Otomatis AI akan tersimpan otomatis di sini agar pencarian berikutnya instan.'
                  : 'Coba kata kunci pencarian lain.'}
              </Text>
            </View>
          ) : (
            filteredAndSorted.map((entry) => {
              const { nama, porsi } = parseCacheKey(entry.cacheKey);
              const dateLabel = formatUpdatedAt(entry.updatedAt);

              return (
                <View
                  key={entry.cacheKey}
                  className="rounded-xl border border-[#252A34] bg-[#12151B] p-3.5"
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

                  <View className="mt-3 flex-row items-center justify-end gap-2 border-t border-[#252A34] pt-2.5">
                    <Pressable
                      onPress={() => handleCopyToQuickMenu(entry)}
                      className="flex-row items-center gap-1 rounded-md border border-[#252A34] bg-[#1A1E26] px-2.5 py-1.5 active:border-[#F97316]"
                    >
                      <Plus color="#F97316" size={13} strokeWidth={2} />
                      <Text className="text-xs font-semibold text-[#F3F4F6]">
                        Quick Menu
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => void handleDelete(entry.cacheKey)}
                      hitSlop={8}
                      className="rounded-md border border-[#252A34] bg-[#1A1E26] p-1.5 active:border-[#EF4444]"
                    >
                      <Trash2 color="#EF4444" size={14} strokeWidth={1.75} />
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
