import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookOpen, X } from 'lucide-react-native';

interface GuidebookModalProps {
  visible: boolean;
  onClose: () => void;
}

const GUIDE_SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Tujuan Aplikasi',
    body: 'Membantu mencapai target surplus kalori dan kecukupan protein harian secara konsisten untuk menaikkan berat badan terukur.',
  },
  {
    title: 'Quick Menu',
    body: 'Daftar makanan, minuman, atau camilan rutin yang kamu simpan sendiri supaya tidak perlu memfoto atau menghitung ulang dari nol.',
  },
  {
    title: 'Katalog Gizi',
    body: 'Arsip otomatis seluruh makanan yang pernah dihitung AI beserta kalori dan proteinnya, lengkap dengan pencarian, urutan nutrisi, dan pintasan salin ke Quick Menu.',
  },
  {
    title: 'Quick Log',
    body: 'Tombol pintas 1-tap di halaman utama untuk langsung memasukkan item dari Quick Menu ke catatan makan hari ini.',
  },
  {
    title: 'Scan Makanan',
    body: 'Memotret atau memilih foto makanan agar AI menghitung estimasi kalori dan protein tiap lauk secara otomatis, lengkap dengan pengali porsi (0.75x, 1x, 1.5x) dan edit manual.',
  },
  {
    title: 'Log Hari Ini',
    body: 'Rincian seluruh makanan dan minuman yang sudah masuk hari ini; item bisa dihapus jika salah input.',
  },
  {
    title: 'Konsistensi Surplus',
    body: 'Grafik batang 7 hari terakhir yang memantau seberapa sering asupan harianmu mendekati atau mencapai target kalori.',
  },
  {
    title: 'Tracker Berat Badan',
    body: 'Catatan perubahan berat badan mingguan untuk memastikan surplus kalori benar-benar menaikkan berat badan (ideal diisi seminggu sekali setiap Minggu pagi).',
  },
  {
    title: 'Log Tanggal',
    body: 'Riwayat catatan makan dan total kalori/protein pada tanggal-tanggal sebelumnya.',
  },
  {
    title: 'Target Fisik & Nutrisi',
    body: 'Angka patokan berat awal, target berat badan, serta kebutuhan kalori dan protein harian yang bisa diubah di tab Profil.',
  },
  {
    title: 'Jadwal Harian',
    body: 'Pengingat waktu makan dan batas minum harian agar porsi kalori terbagi rata dari pagi sampai malam.',
  },
  {
    title: 'Daftar Pantangan',
    body: 'Daftar bahan makanan atau minuman yang kamu hindari; dipakai AI sebagai peringatan otomatis saat memindai foto makanan.',
  },
];

export function GuidebookModal({ visible, onClose }: GuidebookModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaView className="flex-1 bg-[#0A0B0E]">
        <View className="flex-row items-center justify-between border-b border-[#2A303C] bg-[#12151B] px-4 py-3.5">
          <View className="flex-row items-center gap-2.5">
            <BookOpen color="#F97316" size={18} strokeWidth={1.75} />
            <Text className="text-base font-semibold text-[#F3F4F6]">
              Panduan Bulking Tracker
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            className="rounded-lg border border-[#2A303C] bg-[#1A1E26] p-1.5"
          >
            <X color="#8B949E" size={16} strokeWidth={1.75} />
          </Pressable>
        </View>

        <ScrollView
          className="flex-1 px-4 pt-4"
          contentContainerStyle={{ paddingBottom: 32, gap: 12 }}
          showsVerticalScrollIndicator={false}
        >
          {GUIDE_SECTIONS.map((sec) => (
            <View
              key={sec.title}
              className="rounded-xl border border-[#2A303C] bg-[#12151B] p-4"
            >
              <Text className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                {sec.title}
              </Text>
              <Text className="mt-1.5 text-sm leading-5 text-[#F3F4F6]">
                {sec.body}
              </Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
