import * as ImageManipulator from 'expo-image-manipulator';
import { getNutritionCache, getUserProfile, setNutritionCache } from '@/db/database';
import { FoodItem } from '@/types';
export {
  calculateBulkingTargets,
  type BulkingTargetsInput,
  type BulkingTargetsResult,
} from '@/utils/nutritionCalculator';

export async function getActiveGeminiApiKey(): Promise<string> {
  try {
    const profile = await getUserProfile();
    if (profile.geminiApiKey && profile.geminiApiKey.trim().length > 0) {
      return profile.geminiApiKey.trim();
    }
  } catch {
    // Fallback ke env jika DB belum siap
  }
  return process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim() || '';
}

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
] as const;

const SEARCH_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'] as const;
const NO_TOOL_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
] as const;

export function mapGeminiErrorMessage(error: unknown): string {
  console.warn('[GeminiVision]', error);
  const raw =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : '';
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_empty')) {
    return 'API Key Gemini belum diisi. Masukkan API Key kamu di pengaturan Profil.';
  }

  if (
    lower.includes('auth_error') ||
    lower.includes('api_key_missing') ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('api key')
  ) {
    return 'Akses layanan AI tidak aktif atau kuota harian habis. Periksa konfigurasi kunci API.';
  }

  if (
    lower.includes('network_error') ||
    lower.includes('network request failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('aborterror') ||
    lower.includes('typeerror') ||
    lower.includes('timeout') ||
    lower.includes('koneksi')
  ) {
    return 'Koneksi internet terputus atau terlalu lambat. Periksa Wi-Fi atau data seluler lalu coba lagi.';
  }

  if (lower.includes('429') || lower.includes('rate_limit')) {
    return 'Batas pemakaian AI per menit tercapai. Tunggu sekitar 20 detik lalu coba lagi.';
  }

  if (lower.includes('413') || lower.includes('payload_too_large')) {
    return 'Ukuran foto terlalu besar untuk diproses. Coba ambil ulang foto makanan.';
  }

  if (
    lower.includes('500') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504') ||
    lower.includes('overloaded') ||
    lower.includes('server_error')
  ) {
    return 'Layanan analisis sedang padat sementara. Silakan coba beberapa saat lagi.';
  }

  return 'AI belum bisa mengenali detail makanan ini. Coba perjelas nama atau foto lalu ulangi.';
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJsonObject<T>(rawText: string): T {
  const match = rawText.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('INVALID_JSON');
  }
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    throw new Error('INVALID_JSON');
  }
}

async function postGeminiOnce(
  model: string,
  payload: Record<string, unknown>,
  apiKey: string
): Promise<{ ok: true; data: any } | { ok: false; status: number | null; networkError: boolean }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, status: null, networkError: true };
  }

  if (response.ok) {
    const data = await response.json();
    return { ok: true, data };
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error('AUTH_ERROR');
  }

  if (response.status === 413) {
    throw new Error('PAYLOAD_TOO_LARGE_413');
  }

  return { ok: false, status: response.status, networkError: false };
}

async function fetchFoodJsonWithFallback<T>(
  contents: unknown[],
  apiKey: string
): Promise<{ parsed: T; modelUsed: string }> {
  let lastStatus: number | null = null;
  let lastNetworkError = false;
  let lastParseError = false;

  // 1. Coba dulu dengan Google Search Grounding pada model utama
  for (const model of SEARCH_MODELS) {
    const res = await postGeminiOnce(
      model,
      {
        contents,
        tools: [{ google_search: {} }],
        generationConfig: {
          temperature: 0.2,
        },
      },
      apiKey
    );

    if (res.ok) {
      const rawText: string | undefined =
        res.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawText) {
        try {
          const parsed = extractJsonObject<T>(rawText);
          return { parsed, modelUsed: model };
        } catch {
          lastParseError = true;
          // Lanjut ke fallback JSON mode murni
          break;
        }
      } else {
        lastParseError = true;
        break;
      }
    }

    if (res.networkError) {
      lastNetworkError = true;
      continue;
    }

    lastStatus = res.status;

    // Jika 429 atau 400 dengan google_search, langsung hentikan loop search & fallback tanpa tools
    if (res.status === 429 || res.status === 400) {
      break;
    }
  }

  // 2. Fallback otomatis tanpa tools dengan responseMimeType: "application/json"
  for (const fallbackModel of NO_TOOL_FALLBACK_MODELS) {
    const fallbackRes = await postGeminiOnce(
      fallbackModel,
      {
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      },
      apiKey
    );

    if (fallbackRes.ok) {
      const rawText: string | undefined =
        fallbackRes.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawText) {
        try {
          const parsed = extractJsonObject<T>(rawText);
          return { parsed, modelUsed: fallbackModel };
        } catch {
          lastParseError = true;
          continue;
        }
      } else {
        lastParseError = true;
        continue;
      }
    }

    if (fallbackRes.networkError) {
      lastNetworkError = true;
    } else {
      lastStatus = fallbackRes.status;
    }
  }

  if (lastStatus === 429) throw new Error('RATE_LIMIT_429');
  if (
    lastStatus === 500 ||
    lastStatus === 502 ||
    lastStatus === 503 ||
    lastStatus === 504
  ) {
    throw new Error(`SERVER_ERROR_${lastStatus}`);
  }
  if (lastNetworkError) throw new Error('NETWORK_ERROR');
  if (lastParseError) throw new Error('INVALID_JSON');
  throw new Error('ALL_MODELS_FAILED');
}

async function fetchGeminiWithRetry(
  payload: Record<string, unknown>,
  apiKey: string
): Promise<{ data: any; modelUsed: string }> {
  let lastStatus: number | null = null;
  let lastNetworkError = false;

  for (let i = 0; i < GEMINI_MODELS.length; i++) {
    const model = GEMINI_MODELS[i];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
    } catch {
      lastNetworkError = true;
      continue;
    }

    if (response.ok) {
      const data = await response.json();
      return { data, modelUsed: model };
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error('AUTH_ERROR');
    }

    lastStatus = response.status;

    if (
      (response.status === 429 || response.status === 503) &&
      i < GEMINI_MODELS.length - 1
    ) {
      await delay(2000);
    }
  }

  if (lastStatus === 429) throw new Error('RATE_LIMIT_429');
  if (lastStatus === 503) throw new Error('OVERLOADED_503');
  if (lastNetworkError) throw new Error('NETWORK_ERROR');
  throw new Error('ALL_MODELS_FAILED');
}

interface GeminiFoodItemRaw {
  nama_makanan: string;
  porsi: string;
  metode_masak?: string;
  patokan_skala?: string;
  estimasi_gram?: number;
  kalori: number;
  protein: number;
}

interface GeminiFoodResponse {
  items: GeminiFoodItemRaw[];
  total_kalori: number;
  total_protein: number;
}

export interface AnalyzeFoodResult {
  items: FoodItem[];
  compressedUri: string;
  durationSec: string;
}

async function fetchImageAsBase64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Gagal mengunduh foto sampel dari internet.');
  }
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        const base64 = result.split(',')[1];
        if (base64) {
          resolve(base64);
          return;
        }
      }
      reject(new Error('Gagal mengonversi foto sampel ke base64.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca foto sampel.'));
    reader.readAsDataURL(blob);
  });
}

export async function analyzeFoodImage(
  imageUri: string,
  catatanTambahan?: string,
  fallbackBase64?: string,
  pantangan?: string[]
): Promise<AnalyzeFoodResult> {
  const startTime = Date.now();
  const apiKey = await getActiveGeminiApiKey();
  if (!apiKey) {
    throw new Error('API_KEY_EMPTY');
  }

  let base64Data: string | undefined;
  let compressedUri = imageUri;

  const compressStart = Date.now();
  if (imageUri.startsWith('http://') || imageUri.startsWith('https://')) {
    base64Data = await fetchImageAsBase64(imageUri);
  } else {
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        imageUri,
        [{ resize: { width: 800 } }],
        {
          compress: 0.7,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );
      base64Data = manipulated.base64 ?? undefined;
      compressedUri = manipulated.uri;
    } catch {
      base64Data = fallbackBase64;
    }
  }
  const compressMs = Date.now() - compressStart;

  if (!base64Data && fallbackBase64) {
    base64Data = fallbackBase64;
  }

  if (!base64Data) {
    throw new Error('Gagal membaca data gambar untuk dianalisis.');
  }

  const catatanLine =
    catatanTambahan && catatanTambahan.trim().length > 0
      ? `\nCatatan tambahan dari pengguna: "${catatanTambahan.trim()}". Gunakan catatan ini untuk memperjelas jenis atau jumlah porsi.`
      : '';

  const pantanganLine =
    pantangan && pantangan.length > 0
      ? `\n3. Daftar pantangan pengguna: ${pantangan.join(', ')}. Jika ada item yang mengandung atau berpotensi mengandung bahan pantangan tersebut, tambahkan peringatan "[Peringatan Pantangan: <nama pantangan>]" pada field "porsi" item tersebut.`
      : '';

  const prompt = `Kamu adalah ahli gizi spesialis program bulking dan makanan Indonesia.
Tugasmu adalah menganalisis foto makanan ini dan mengestimasi kalori serta proteinnya secara presisi menggunakan pencarian web (Google Search).
Aturan analisis:
1. Gunakan benda di sekitar makanan (sendok makan, piring, mangkuk, atau gelas) sebagai patokan skala untuk memperkirakan gramasi.
2. Perhitungkan penyerapan minyak goreng, santan, atau saus pada makanan Indonesia (misal gorengan, tumisan, sambal).
3. Cari data Informasi Nilai Gizi resmi kemasan pabrik atau database FatSecret Indonesia agar nilai kalori dan protein presisi (selisih maksimal 5-8 kkal dari label kemasan asli).
4. Jika makanan merupakan masakan umum/rumahan yang memiliki rentang kalori antara estimasi dan referensi web, ambil angka batas bawah-tengah yang konservatif (bukan estimasi tertinggi) agar pengguna yang sedang bulking tidak mengalami overestimate.${pantanganLine}${catatanLine}

Kembalikan HANYA blok JSON valid tanpa teks pengantar atau penutup lain, dengan struktur persis seperti ini:
{
  "items": [
    {
      "nama_makanan": "string",
      "porsi": "string",
      "metode_masak": "string",
      "patokan_skala": "string",
      "estimasi_gram": number,
      "kalori": number,
      "protein": number
    }
  ],
  "total_kalori": number,
  "total_protein": number
}`;

  const payloadKb = Math.round((base64Data.length * 3) / 4 / 1024);
  const apiStart = Date.now();
  const { parsed, modelUsed } = await fetchFoodJsonWithFallback<GeminiFoodResponse>(
    [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Data,
            },
          },
        ],
      },
    ],
    apiKey
  );
  const apiMs = Date.now() - apiStart;
  console.log(
    `[GeminiVision] model=${modelUsed} compressMs=${compressMs}ms payload=${payloadKb}KB apiMs=${apiMs}ms`
  );

  if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
    throw new Error('Tidak ada item makanan yang terdeteksi pada foto.');
  }

  const items: FoodItem[] = parsed.items.map((item, idx) => ({
    id: `ai-${Date.now()}-${idx}`,
    nama: item.nama_makanan,
    porsi: item.porsi || '1 porsi',
    metodeMasak: item.metode_masak,
    estimasiGram: typeof item.estimasi_gram === 'number' ? item.estimasi_gram : undefined,
    baseKalori: Math.round(Number(item.kalori) || 0),
    baseProtein: Math.round((Number(item.protein) || 0) * 10) / 10,
    multiplier: 1,
  }));

  const elapsedMs = Date.now() - startTime;
  const durationSec = (elapsedMs / 1000).toFixed(1);

  return {
    items,
    compressedUri,
    durationSec,
  };
}

export interface SingleFoodEstimate {
  nama: string;
  porsi: string;
  kalori: number;
  protein: number;
}

const singleFoodCache = new Map<string, SingleFoodEstimate>();

export async function estimateSingleFoodItem(
  namaMakanan: string,
  porsiCatatan?: string
): Promise<SingleFoodEstimate> {
  const apiKey = await getActiveGeminiApiKey();
  if (!apiKey) {
    throw new Error('API_KEY_EMPTY');
  }

  const namaTrimmed = namaMakanan.trim();
  if (!namaTrimmed) {
    throw new Error('Nama makanan wajib diisi untuk menghitung estimasi otomatis.');
  }

  const cacheKey = `${namaTrimmed.toLowerCase()}|${(porsiCatatan ?? '').trim().toLowerCase()}`;
  const cachedMem = singleFoodCache.get(cacheKey);
  if (cachedMem) {
    return cachedMem;
  }

  const cachedDb = await getNutritionCache(cacheKey);
  if (cachedDb) {
    const dbResult: SingleFoodEstimate = {
      nama: namaTrimmed,
      porsi: porsiCatatan?.trim() || '1 porsi',
      kalori: cachedDb.calories,
      protein: cachedDb.protein,
    };
    singleFoodCache.set(cacheKey, dbResult);
    return dbResult;
  }

  const porsiLine =
    porsiCatatan && porsiCatatan.trim().length > 0
      ? `Porsi / catatan cara masak: "${porsiCatatan.trim()}".`
      : 'Porsi standar 1 sajian di Indonesia.';

  const prompt = `Kamu adalah ahli gizi spesialis bulking dan makanan Indonesia.
Hitung estimasi kalori (kkal) dan protein (gram) secara presisi untuk satu item makanan/minuman berikut menggunakan pencarian web (Google Search):
Nama makanan: "${namaTrimmed}"
${porsiLine}
Aturan estimasi:
1. Cari data Informasi Nilai Gizi resmi kemasan pabrik atau database FatSecret Indonesia agar nilai kalori dan protein presisi (selisih maksimal 5-8 kkal dari label kemasan asli).
2. Perhitungkan penyerapan minyak goreng, santan, gula, atau saus jika relevan.
3. Jika makanan merupakan masakan umum/rumahan yang memiliki rentang kalori antara estimasi dan referensi web, ambil angka batas bawah-tengah yang konservatif (bukan estimasi tertinggi) agar pengguna yang sedang bulking tidak mengalami overestimate.

Kembalikan HANYA blok JSON valid tanpa teks pengantar atau penutup lain, dengan struktur persis:
{
  "nama": "string",
  "porsi": "string",
  "kalori": number,
  "protein": number
}`;

  const { parsed } = await fetchFoodJsonWithFallback<Partial<SingleFoodEstimate>>(
    [
      {
        parts: [{ text: prompt }],
      },
    ],
    apiKey
  );

  const kalori = Math.round(Number(parsed.kalori) || 0);
  const protein = Math.round((Number(parsed.protein) || 0) * 10) / 10;

  if (kalori <= 0) {
    throw new Error('INVALID_ESTIMATE');
  }

  const result: SingleFoodEstimate = {
    nama: parsed.nama?.trim() || namaTrimmed,
    porsi: parsed.porsi?.trim() || porsiCatatan?.trim() || '1 porsi',
    kalori,
    protein: Math.max(0, protein),
  };

  singleFoodCache.set(cacheKey, result);
  await setNutritionCache(cacheKey, result.kalori, Math.round(result.protein));
  return result;
}

export async function estimateMultipleFoodItemsFromText(
  teksMakanan: string,
  catatanTambahan?: string
): Promise<FoodItem[]> {
  const apiKey = await getActiveGeminiApiKey();
  if (!apiKey) {
    throw new Error('API_KEY_EMPTY');
  }

  const trimmed = teksMakanan.trim();
  if (!trimmed) {
    throw new Error('Deskripsi makanan wajib diisi.');
  }

  const catatanLine =
    catatanTambahan && catatanTambahan.trim().length > 0
      ? `\nCatatan tambahan: "${catatanTambahan.trim()}".`
      : '';

  const prompt = `Kamu adalah ahli gizi spesialis bulking dan makanan Indonesia.
Pengguna menuliskan daftar makanan/minuman berikut:
"${trimmed}"${catatanLine}

Tugasmu:
1. Pecah setiap makanan atau minuman yang disebutkan menjadi item-item terpisah di dalam array "items".
2. Cari data Informasi Nilai Gizi resmi kemasan pabrik atau database FatSecret Indonesia agar nilai kalori dan protein presisi (selisih maksimal 5-8 kkal untuk produk kemasan).
3. Untuk masakan umum/rumahan yang memiliki rentang kalori, ambil angka batas bawah-tengah yang konservatif.
4. Perhitungkan minyak goreng, santan, gula, atau saus jika relevan.

Kembalikan HANYA blok JSON valid tanpa teks pengantar atau penutup lain, dengan struktur persis:
{
  "items": [
    {
      "nama_makanan": "string",
      "porsi": "string",
      "metode_masak": "string",
      "kalori": number,
      "protein": number
    }
  ],
  "total_kalori": number,
  "total_protein": number
}`;

  const { parsed } = await fetchFoodJsonWithFallback<GeminiFoodResponse>(
    [
      {
        parts: [{ text: prompt }],
      },
    ],
    apiKey
  );

  if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
    throw new Error('INVALID_JSON');
  }

  return parsed.items.map((item, idx) => ({
    id: `manual-ai-${Date.now()}-${idx}`,
    nama: item.nama_makanan || 'Item Makanan',
    porsi: item.porsi || '1 porsi',
    metodeMasak: item.metode_masak,
    baseKalori: Math.max(0, Math.round(Number(item.kalori) || 0)),
    baseProtein: Math.max(0, Math.round((Number(item.protein) || 0) * 10) / 10),
    multiplier: 1,
  }));
}
