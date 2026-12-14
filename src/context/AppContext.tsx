import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_PROFILE,
  getCurrentTimeString,
  getTodayDateString,
} from '@/data/mockData';
import {
  DailySummary,
  deleteFoodLog,
  deleteQuickMenu,
  get7DayHistory,
  getFoodLogsByDate,
  getQuickMenus,
  getRecentDailySummaries,
  getUserProfile,
  getWeightLogs,
  initDatabase,
  insertFoodLog,
  insertQuickMenu,
  resetAllData,
  saveUserProfile,
  upsertWeightLog,
} from '@/db/database';
import {
  cancelAllNotifications,
  syncDailyNotifications,
} from '@/services/notifications';
import {
  DailyHistory,
  FoodItem,
  FoodLog,
  QuickMenu,
  UserProfile,
  WeightEntry,
} from '@/types';

export interface PendingScanImage {
  uri: string;
  base64?: string;
}

interface AppContextValue {
  isLoading: boolean;
  profile: UserProfile;
  updateProfile: (partial: Partial<UserProfile>) => void;
  selectedDate: string;
  setSelectedDate: (dateStr: string) => void;
  todayLogs: FoodLog[];
  todayTotals: {
    kalori: number;
    protein: number;
  };
  quickMenus: QuickMenu[];
  addQuickMenu: (menu: Omit<QuickMenu, 'id'>) => void;
  removeQuickMenu: (id: string) => void;
  addQuickLog: (menu: QuickMenu, targetDate?: string) => FoodLog;
  addAiScanLog: (items: FoodItem[], fotoUri?: string, targetDate?: string) => FoodLog;
  removeFoodLog: (logId: string) => void;
  history7Days: DailyHistory[];
  recentSummaries: DailySummary[];
  refreshHistory: () => Promise<void>;
  weightEntries: WeightEntry[];
  addWeightEntry: (beratKg: number) => void;
  pendingScanImage: PendingScanImage | null;
  setPendingScanImage: (img: PendingScanImage | null) => void;
  resetAppData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [selectedDate, setSelectedDateState] = useState<string>(() =>
    getTodayDateString()
  );
  const [todayLogs, setTodayLogs] = useState<FoodLog[]>([]);
  const [quickMenus, setQuickMenus] = useState<QuickMenu[]>([]);
  const [history7Days, setHistory7Days] = useState<DailyHistory[]>([]);
  const [recentSummaries, setRecentSummaries] = useState<DailySummary[]>([]);
  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>([]);
  const [pendingScanImage, setPendingScanImage] =
    useState<PendingScanImage | null>(null);

  const refreshHistory = useCallback(async () => {
    const [hist, summaries] = await Promise.all([
      get7DayHistory(),
      getRecentDailySummaries(14),
    ]);
    setHistory7Days(hist);
    setRecentSummaries(summaries);
  }, []);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        await initDatabase();
        const today = getTodayDateString();
        const [
          loadedProfile,
          loadedMenus,
          loadedTodayLogs,
          loadedHistory,
          loadedSummaries,
          loadedWeights,
        ] = await Promise.all([
          getUserProfile(),
          getQuickMenus(),
          getFoodLogsByDate(today),
          get7DayHistory(),
          getRecentDailySummaries(14),
          getWeightLogs(),
        ]);

        if (!mounted) return;
        setProfile(loadedProfile);
        setQuickMenus(loadedMenus);
        setTodayLogs(loadedTodayLogs);
        setHistory7Days(loadedHistory);
        setRecentSummaries(loadedSummaries);
        setWeightEntries(loadedWeights);

        if (loadedProfile.hasOnboarded) {
          syncDailyNotifications(loadedProfile.mealSchedules).catch((err) =>
            console.warn('Notification sync skipped:', err)
          );
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    bootstrap();

    return () => {
      mounted = false;
    };
  }, []);

  const setSelectedDate = useCallback((dateStr: string) => {
    setSelectedDateState(dateStr);
    void getFoodLogsByDate(dateStr).then((logs) => {
      setTodayLogs(logs);
    });
  }, []);

  const todayTotals = useMemo(() => {
    return todayLogs.reduce(
      (acc, log) => ({
        kalori: Math.round((acc.kalori + log.totalKalori) * 10) / 10,
        protein: Math.round((acc.protein + log.totalProtein) * 10) / 10,
      }),
      { kalori: 0, protein: 0 }
    );
  }, [todayLogs]);

  const updateProfile = (partial: Partial<UserProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...partial };
      void saveUserProfile(next);
      if (next.hasOnboarded) {
        syncDailyNotifications(next.mealSchedules).catch((err) =>
          console.warn('Notification sync skipped:', err)
        );
      }
      return next;
    });
  };

  const addQuickMenu = (menu: Omit<QuickMenu, 'id'>) => {
    const newMenu: QuickMenu = {
      ...menu,
      id: `qm-${Date.now()}`,
    };
    setQuickMenus((prev) => [...prev, newMenu]);
    void insertQuickMenu(newMenu);
  };

  const removeQuickMenu = (id: string) => {
    setQuickMenus((prev) => prev.filter((item) => item.id !== id));
    void deleteQuickMenu(id);
  };

  const addQuickLog = (menu: QuickMenu, targetDate?: string): FoodLog => {
    const logDate = targetDate ?? selectedDate;
    const newLog: FoodLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tanggal: logDate,
      waktu: getCurrentTimeString(),
      metodeInput: 'quick_log',
      items: [
        {
          id: `item-${Date.now()}`,
          nama: menu.nama,
          porsi: menu.porsi,
          baseKalori: menu.kalori,
          baseProtein: menu.protein,
          multiplier: 1,
        },
      ],
      totalKalori: menu.kalori,
      totalProtein: menu.protein,
    };

    if (logDate === selectedDate) {
      setTodayLogs((prev) => [newLog, ...prev]);
    }
    void insertFoodLog(newLog).then(() => refreshHistory());
    return newLog;
  };

  const addAiScanLog = (
    items: FoodItem[],
    fotoUri?: string,
    targetDate?: string
  ): FoodLog => {
    const logDate = targetDate ?? selectedDate;
    const totalKalori = items.reduce(
      (sum, item) => sum + Math.round(item.baseKalori * item.multiplier),
      0
    );
    const totalProtein =
      Math.round(
        items.reduce((sum, item) => sum + item.baseProtein * item.multiplier, 0) * 10
      ) / 10;

    const newLog: FoodLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tanggal: logDate,
      waktu: getCurrentTimeString(),
      metodeInput: 'ai_scan',
      fotoUri,
      items,
      totalKalori,
      totalProtein,
    };

    if (logDate === selectedDate) {
      setTodayLogs((prev) => [newLog, ...prev]);
    }
    void insertFoodLog(newLog).then(() => refreshHistory());
    return newLog;
  };

  const removeFoodLog = (logId: string) => {
    setTodayLogs((prev) => prev.filter((log) => log.id !== logId));
    void deleteFoodLog(logId).then(() => refreshHistory());
  };

  const addWeightEntry = (beratKg: number) => {
    const today = getTodayDateString();
    const entry: WeightEntry = { tanggal: today, beratKg };
    setWeightEntries((prev) => {
      const filtered = prev.filter((e) => e.tanggal !== today);
      return [...filtered, entry];
    });
    setProfile((prev) => {
      const next = { ...prev, beratSekarang: beratKg };
      void saveUserProfile(next);
      return next;
    });
    void upsertWeightLog(entry);
  };

  const resetAppData = async () => {
    await resetAllData();
    await cancelAllNotifications();
    await initDatabase();
    const today = getTodayDateString();
    const [freshMenus, freshHistory, freshSummaries] = await Promise.all([
      getQuickMenus(),
      get7DayHistory(),
      getRecentDailySummaries(14),
    ]);
    setSelectedDateState(today);
    setProfile({ ...DEFAULT_PROFILE, hasOnboarded: false });
    setTodayLogs([]);
    setWeightEntries([]);
    setQuickMenus(freshMenus);
    setHistory7Days(freshHistory);
    setRecentSummaries(freshSummaries);
    setPendingScanImage(null);
  };

  const value: AppContextValue = {
    isLoading,
    profile,
    updateProfile,
    selectedDate,
    setSelectedDate,
    todayLogs,
    todayTotals,
    quickMenus,
    addQuickMenu,
    removeQuickMenu,
    addQuickLog,
    addAiScanLog,
    removeFoodLog,
    history7Days,
    recentSummaries,
    refreshHistory,
    weightEntries,
    addWeightEntry,
    pendingScanImage,
    setPendingScanImage,
    resetAppData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
