import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { MealSchedule } from '@/types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function parseTimeToMinutes(timeStr: string, fallbackMinutes: number): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return fallbackMinutes;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return fallbackMinutes;
  }
  return h * 60 + m;
}

function formatMinutesToTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hour = Math.floor(normalized / 60);
  const minute = normalized % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function buildDefaultSchedulesFromSleep(
  jamBangun: string,
  jamTidur: string
): MealSchedule[] {
  const bangunMin = parseTimeToMinutes(jamBangun, 5 * 60);
  let tidurMin = parseTimeToMinutes(jamTidur, 21 * 60 + 30);
  if (tidurMin <= bangunMin) {
    tidurMin += 1440;
  }

  return [
    { id: 'sched-1', waktu: formatMinutesToTime(bangunMin + 60), label: 'Sarapan' },
    { id: 'sched-2', waktu: formatMinutesToTime(bangunMin + 420), label: 'Makan Siang' },
    { id: 'sched-3', waktu: formatMinutesToTime(tidurMin - 300), label: 'Asupan Sore' },
    { id: 'sched-4', waktu: formatMinutesToTime(tidurMin - 120), label: 'Makan Malam' },
    { id: 'sched-5', waktu: formatMinutesToTime(tidurMin - 60), label: 'Stop Minum Malam' },
  ];
}

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      try {
        await Notifications.setNotificationChannelAsync('bulking-reminders', {
          name: 'Pengingat Bulking',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#F97316',
        });
      } catch (err) {
        console.warn('Notification channel skipped:', err);
      }
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    if (existingStatus === 'granted') return true;

    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch (err) {
    console.warn('Notification permission skipped:', err);
    return false;
  }
}

export async function cancelAllNotifications(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (err) {
    console.warn('Cancel notifications skipped:', err);
  }
}

export async function syncDailyNotifications(
  schedules: MealSchedule[]
): Promise<void> {
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return;

    await Notifications.cancelAllScheduledNotificationsAsync();

    for (const item of schedules) {
      const match = /^(\d{1,2}):(\d{2})$/.exec(item.waktu.trim());
      if (!match) continue;
      const hour = parseInt(match[1], 10);
      const minute = parseInt(match[2], 10);
      if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
        continue;
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: item.label || 'Pengingat Bulking',
          body: `Jadwal ${item.waktu} - Catat asupan kalori dan protein harianmu.`,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
        },
      });
    }

    // Jadwalkan pengingat timbang mingguan setiap hari Minggu pukul 07:30
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Waktunya Timbang Mingguan',
        body: 'Catat berat badan pagi ini di Tracker Berat Badan sebelum sarapan.',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 1,
        hour: 7,
        minute: 30,
      },
    });
  } catch (err) {
    console.warn('Notification sync skipped:', err);
  }
}
