import * as SQLite from 'expo-sqlite';
import {
  DEFAULT_MEAL_SCHEDULES,
  DEFAULT_PROFILE,
  getTodayDateString,
} from '@/data/mockData';
import {
  ActivityLevel,
  BodyType,
  DailyHistory,
  FoodItem,
  FoodLog,
  Gender,
  GoalMode,
  MealSchedule,
  MenuCategory,
  QuickMenu,
  UserProfile,
  WeightEntry,
} from '@/types';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('bulking.db');
  }
  return dbPromise;
}

export async function initDatabase(): Promise<void> {
  const db = await getDb();

  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      nama_panggilan TEXT NOT NULL DEFAULT '',
      jenis_kelamin TEXT NOT NULL DEFAULT 'pria',
      goal_mode TEXT NOT NULL DEFAULT 'bulking',
      gemini_api_key TEXT NOT NULL DEFAULT '',
      tinggi_cm INTEGER NOT NULL,
      usia INTEGER NOT NULL DEFAULT 22,
      tingkat_aktivitas TEXT NOT NULL DEFAULT 'latihan_2_3x',
      berat_awal REAL NOT NULL,
      berat_sekarang REAL NOT NULL,
      berat_target REAL NOT NULL,
      tipe_badan TEXT NOT NULL,
      target_kalori INTEGER NOT NULL,
      target_protein INTEGER NOT NULL,
      jam_bangun TEXT NOT NULL,
      jam_tidur TEXT NOT NULL,
      pantangan_json TEXT NOT NULL,
      meal_schedules_json TEXT NOT NULL DEFAULT '[]',
      has_onboarded INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS quick_menus (
      id TEXT PRIMARY KEY,
      nama TEXT NOT NULL,
      porsi TEXT NOT NULL,
      kalori INTEGER NOT NULL,
      protein REAL NOT NULL,
      kategori TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS food_logs (
      id TEXT PRIMARY KEY,
      tanggal TEXT NOT NULL,
      waktu TEXT NOT NULL,
      metode_input TEXT NOT NULL,
      foto_uri TEXT,
      total_kalori INTEGER NOT NULL,
      total_protein REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS food_log_items (
      id TEXT PRIMARY KEY,
      log_id TEXT NOT NULL,
      nama TEXT NOT NULL,
      porsi TEXT NOT NULL,
      metode_masak TEXT,
      estimasi_gram INTEGER,
      base_kalori INTEGER NOT NULL,
      base_protein REAL NOT NULL,
      multiplier REAL NOT NULL DEFAULT 1,
      FOREIGN KEY (log_id) REFERENCES food_logs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS weight_logs (
      tanggal TEXT PRIMARY KEY,
      berat_kg REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS nutrition_cache (
      cache_key TEXT PRIMARY KEY,
      calories INTEGER NOT NULL,
      protein INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Migrasi aman untuk database lama yang belum memiliki kolom baru
  try {
    await db.execAsync(
      "ALTER TABLE user_profile ADD COLUMN nama_panggilan TEXT NOT NULL DEFAULT ''"
    );
  } catch {
    // Kolom sudah ada
  }
  try {
    await db.execAsync(
      "ALTER TABLE user_profile ADD COLUMN meal_schedules_json TEXT NOT NULL DEFAULT '[]'"
    );
  } catch {
    // Kolom sudah ada
  }
  try {
    await db.execAsync(
      'ALTER TABLE user_profile ADD COLUMN usia INTEGER NOT NULL DEFAULT 22'
    );
  } catch {
    // Kolom sudah ada
  }
  try {
    await db.execAsync(
      "ALTER TABLE user_profile ADD COLUMN tingkat_aktivitas TEXT NOT NULL DEFAULT 'latihan_2_3x'"
    );
  } catch {
    // Kolom sudah ada
  }
  try {
    await db.execAsync(
      "ALTER TABLE user_profile ADD COLUMN jenis_kelamin TEXT NOT NULL DEFAULT 'pria'"
    );
  } catch {
    // Kolom sudah ada
  }
  try {
    await db.execAsync(
      "ALTER TABLE user_profile ADD COLUMN goal_mode TEXT NOT NULL DEFAULT 'bulking'"
    );
  } catch {
    // Kolom sudah ada
  }
  try {
    await db.execAsync(
      "ALTER TABLE user_profile ADD COLUMN gemini_api_key TEXT NOT NULL DEFAULT ''"
    );
  } catch {
    // Kolom sudah ada
  }
}

export async function getUserProfile(): Promise<UserProfile> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    nama_panggilan: string | null;
    jenis_kelamin: string | null;
    goal_mode: string | null;
    gemini_api_key: string | null;
    tinggi_cm: number;
    usia: number | null;
    tingkat_aktivitas: string | null;
    berat_awal: number;
    berat_sekarang: number;
    berat_target: number;
    tipe_badan: string;
    target_kalori: number;
    target_protein: number;
    jam_bangun: string;
    jam_tidur: string;
    pantangan_json: string;
    meal_schedules_json: string | null;
    has_onboarded: number;
  }>('SELECT * FROM user_profile WHERE id = 1');

  if (!row) {
    return {
      ...DEFAULT_PROFILE,
      hasOnboarded: false,
    };
  }

  let pantangan: string[] = DEFAULT_PROFILE.pantangan;
  try {
    pantangan = JSON.parse(row.pantangan_json);
  } catch {
    pantangan = DEFAULT_PROFILE.pantangan;
  }

  let mealSchedules: MealSchedule[] = DEFAULT_MEAL_SCHEDULES;
  try {
    const parsedSchedules = row.meal_schedules_json
      ? JSON.parse(row.meal_schedules_json)
      : [];
    if (Array.isArray(parsedSchedules) && parsedSchedules.length > 0) {
      mealSchedules = parsedSchedules;
    }
  } catch {
    mealSchedules = DEFAULT_MEAL_SCHEDULES;
  }

  return {
    namaPanggilan: row.nama_panggilan ?? '',
    jenisKelamin: (row.jenis_kelamin as Gender) || 'pria',
    goalMode: (row.goal_mode as GoalMode) || 'bulking',
    geminiApiKey: row.gemini_api_key ?? '',
    tinggiCm: row.tinggi_cm,
    usia: row.usia ?? 22,
    tingkatAktivitas: (row.tingkat_aktivitas as ActivityLevel) || 'latihan_2_3x',
    beratAwal: row.berat_awal,
    beratSekarang: row.berat_sekarang,
    beratTarget: row.berat_target,
    tipeBadan: row.tipe_badan as BodyType,
    targetKalori: row.target_kalori,
    targetProtein: row.target_protein,
    jamBangun: row.jam_bangun,
    jamTidur: row.jam_tidur,
    pantangan,
    mealSchedules,
    hasOnboarded: row.has_onboarded === 1,
  };
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO user_profile (
      id, nama_panggilan, jenis_kelamin, goal_mode, gemini_api_key, tinggi_cm, usia, tingkat_aktivitas, berat_awal, berat_sekarang, berat_target,
      tipe_badan, target_kalori, target_protein, jam_bangun, jam_tidur,
      pantangan_json, meal_schedules_json, has_onboarded
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nama_panggilan = excluded.nama_panggilan,
      jenis_kelamin = excluded.jenis_kelamin,
      goal_mode = excluded.goal_mode,
      gemini_api_key = excluded.gemini_api_key,
      tinggi_cm = excluded.tinggi_cm,
      usia = excluded.usia,
      tingkat_aktivitas = excluded.tingkat_aktivitas,
      berat_awal = excluded.berat_awal,
      berat_sekarang = excluded.berat_sekarang,
      berat_target = excluded.berat_target,
      tipe_badan = excluded.tipe_badan,
      target_kalori = excluded.target_kalori,
      target_protein = excluded.target_protein,
      jam_bangun = excluded.jam_bangun,
      jam_tidur = excluded.jam_tidur,
      pantangan_json = excluded.pantangan_json,
      meal_schedules_json = excluded.meal_schedules_json,
      has_onboarded = excluded.has_onboarded`,
    [
      profile.namaPanggilan,
      profile.jenisKelamin,
      profile.goalMode,
      profile.geminiApiKey,
      profile.tinggiCm,
      profile.usia,
      profile.tingkatAktivitas,
      profile.beratAwal,
      profile.beratSekarang,
      profile.beratTarget,
      profile.tipeBadan,
      profile.targetKalori,
      profile.targetProtein,
      profile.jamBangun,
      profile.jamTidur,
      JSON.stringify(profile.pantangan),
      JSON.stringify(profile.mealSchedules),
      profile.hasOnboarded ? 1 : 0,
    ]
  );
}

export async function resetAllData(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    DELETE FROM food_log_items;
    DELETE FROM food_logs;
    DELETE FROM weight_logs;
    DELETE FROM quick_menus;
    DELETE FROM user_profile;
    DELETE FROM nutrition_cache;
  `);
}

export interface NutritionCacheEntry {
  cacheKey: string;
  calories: number;
  protein: number;
  updatedAt: string;
}

export async function getAllNutritionCache(): Promise<NutritionCacheEntry[]> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<{
      cache_key: string;
      calories: number;
      protein: number;
      updated_at: string;
    }>('SELECT cache_key, calories, protein, updated_at FROM nutrition_cache ORDER BY updated_at DESC');
    return rows.map((r) => ({
      cacheKey: r.cache_key,
      calories: r.calories,
      protein: r.protein,
      updatedAt: r.updated_at,
    }));
  } catch {
    return [];
  }
}

export async function deleteNutritionCacheItem(cacheKey: string): Promise<void> {
  try {
    const db = await getDb();
    await db.runAsync('DELETE FROM nutrition_cache WHERE cache_key = ?', [cacheKey]);
  } catch {
    // Abaikan error hapus cache
  }
}

export async function getNutritionCache(
  cacheKey: string
): Promise<{ calories: number; protein: number } | null> {
  try {
    const db = await getDb();
    const row = await db.getFirstAsync<{ calories: number; protein: number }>(
      'SELECT calories, protein FROM nutrition_cache WHERE cache_key = ?',
      [cacheKey]
    );
    return row ?? null;
  } catch {
    return null;
  }
}

export async function setNutritionCache(
  cacheKey: string,
  calories: number,
  protein: number
): Promise<void> {
  try {
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO nutrition_cache (cache_key, calories, protein, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(cache_key) DO UPDATE SET
         calories = excluded.calories,
         protein = excluded.protein,
         updated_at = excluded.updated_at`,
      [cacheKey, Math.round(calories), Math.round(protein), new Date().toISOString()]
    );
  } catch {
    // Abaikan error cache agar tidak mengganggu alur utama
  }
}

export async function getQuickMenus(): Promise<QuickMenu[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    nama: string;
    porsi: string;
    kalori: number;
    protein: number;
    kategori: string;
  }>('SELECT * FROM quick_menus');

  return rows.map((r) => ({
    id: r.id,
    nama: r.nama,
    porsi: r.porsi,
    kalori: r.kalori,
    protein: r.protein,
    kategori: r.kategori as MenuCategory,
  }));
}

export async function insertQuickMenu(menu: QuickMenu): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO quick_menus (id, nama, porsi, kalori, protein, kategori)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [menu.id, menu.nama, menu.porsi, menu.kalori, menu.protein, menu.kategori]
  );
}

export async function deleteQuickMenu(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM quick_menus WHERE id = ?', [id]);
}

export async function insertFoodLog(log: FoodLog): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO food_logs (id, tanggal, waktu, metode_input, foto_uri, total_kalori, total_protein)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      log.id,
      log.tanggal,
      log.waktu,
      log.metodeInput,
      log.fotoUri ?? null,
      log.totalKalori,
      log.totalProtein,
    ]
  );

  for (const item of log.items) {
    await db.runAsync(
      `INSERT INTO food_log_items (
        id, log_id, nama, porsi, metode_masak, estimasi_gram,
        base_kalori, base_protein, multiplier
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.id,
        log.id,
        item.nama,
        item.porsi,
        item.metodeMasak ?? null,
        item.estimasiGram ?? null,
        item.baseKalori,
        item.baseProtein,
        item.multiplier,
      ]
    );
  }
}

export async function deleteFoodLog(logId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM food_log_items WHERE log_id = ?', [logId]);
  await db.runAsync('DELETE FROM food_logs WHERE id = ?', [logId]);
}

export async function getFoodLogsByDate(tanggal: string): Promise<FoodLog[]> {
  const db = await getDb();
  const logRows = await db.getAllAsync<{
    id: string;
    tanggal: string;
    waktu: string;
    metode_input: string;
    foto_uri: string | null;
    total_kalori: number;
    total_protein: number;
  }>('SELECT * FROM food_logs WHERE tanggal = ? ORDER BY waktu DESC, id DESC', [
    tanggal,
  ]);

  const logs: FoodLog[] = [];
  for (const r of logRows) {
    const itemRows = await db.getAllAsync<{
      id: string;
      nama: string;
      porsi: string;
      metode_masak: string | null;
      estimasi_gram: number | null;
      base_kalori: number;
      base_protein: number;
      multiplier: number;
    }>('SELECT * FROM food_log_items WHERE log_id = ?', [r.id]);

    const items: FoodItem[] = itemRows.map((i) => ({
      id: i.id,
      nama: i.nama,
      porsi: i.porsi,
      metodeMasak: i.metode_masak ?? undefined,
      estimasiGram: i.estimasi_gram ?? undefined,
      baseKalori: i.base_kalori,
      baseProtein: i.base_protein,
      multiplier: (i.multiplier as 0.75 | 1 | 1.5) || 1,
    }));

    logs.push({
      id: r.id,
      tanggal: r.tanggal,
      waktu: r.waktu,
      metodeInput: r.metode_input as 'ai_scan' | 'quick_log',
      fotoUri: r.foto_uri ?? undefined,
      items,
      totalKalori: r.total_kalori,
      totalProtein: r.total_protein,
    });
  }

  return logs;
}

const HARI_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export async function get7DayHistory(): Promise<DailyHistory[]> {
  const todayStr = getTodayDateString();
  const [year, month, day] = todayStr.split('-').map(Number);
  const baseDate = new Date(year, month - 1, day);

  const history: DailyHistory[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${dd}`;
    const hariLabel = HARI_LABELS[d.getDay()];

    const logs = await getFoodLogsByDate(dateStr);
    const totalKalori = logs.reduce((sum, l) => sum + l.totalKalori, 0);
    const totalProtein =
      Math.round(logs.reduce((sum, l) => sum + l.totalProtein, 0) * 10) / 10;

    history.push({
      tanggal: dateStr,
      hariLabel,
      totalKalori,
      totalProtein,
      logs,
    });
  }

  return history;
}

export interface DailySummary {
  tanggal: string;
  itemCount: number;
  totalKalori: number;
  totalProtein: number;
}

export async function getRecentDailySummaries(
  limit = 14
): Promise<DailySummary[]> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<{
      tanggal: string;
      item_count: number;
      total_kalori: number;
      total_protein: number;
    }>(
      `SELECT
         fl.tanggal,
         COUNT(fli.id) AS item_count,
         COALESCE(SUM(fl.total_kalori), 0) AS total_kalori,
         COALESCE(SUM(fl.total_protein), 0) AS total_protein
       FROM (
         SELECT tanggal, SUM(total_kalori) AS total_kalori, SUM(total_protein) AS total_protein
         FROM food_logs
         GROUP BY tanggal
       ) fl
       LEFT JOIN food_logs f2 ON f2.tanggal = fl.tanggal
       LEFT JOIN food_log_items fli ON fli.log_id = f2.id
       GROUP BY fl.tanggal
       ORDER BY fl.tanggal DESC
       LIMIT ?`,
      [limit]
    );

    // Query terpisah untuk akurasi total tanpa duplikasi join
    const summaryRows = await db.getAllAsync<{
      tanggal: string;
      log_count: number;
      total_kalori: number;
      total_protein: number;
    }>(
      `SELECT
         tanggal,
         COUNT(id) AS log_count,
         COALESCE(SUM(total_kalori), 0) AS total_kalori,
         COALESCE(SUM(total_protein), 0) AS total_protein
       FROM food_logs
       GROUP BY tanggal
       ORDER BY tanggal DESC
       LIMIT ?`,
      [limit]
    );

    const itemCountMap = new Map<string, number>();
    rows.forEach((r) => itemCountMap.set(r.tanggal, r.item_count));

    return summaryRows.map((r) => ({
      tanggal: r.tanggal,
      itemCount: itemCountMap.get(r.tanggal) || r.log_count,
      totalKalori: Math.round(r.total_kalori),
      totalProtein: Math.round(r.total_protein * 10) / 10,
    }));
  } catch {
    return [];
  }
}

export async function getWeightLogs(): Promise<WeightEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ tanggal: string; berat_kg: number }>(
    'SELECT tanggal, berat_kg FROM weight_logs ORDER BY tanggal ASC'
  );
  return rows.map((r) => ({
    tanggal: r.tanggal,
    beratKg: r.berat_kg,
  }));
}

export async function upsertWeightLog(entry: WeightEntry): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO weight_logs (tanggal, berat_kg)
     VALUES (?, ?)
     ON CONFLICT(tanggal) DO UPDATE SET berat_kg = excluded.berat_kg`,
    [entry.tanggal, entry.beratKg]
  );
}
