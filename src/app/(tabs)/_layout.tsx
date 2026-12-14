import { Tabs } from 'expo-router';
import { BarChart2, Flame, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 12);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        tabBarStyle: {
          height: 60 + bottomInset,
          backgroundColor: '#12151B',
          borderTopWidth: 1,
          borderTopColor: '#1E232D',
          paddingTop: 8,
          paddingBottom: bottomInset + 4,
        },
        tabBarActiveTintColor: '#F97316',
        tabBarInactiveTintColor: '#8B949E',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hari Ini',
          tabBarIcon: ({ color, size }) => (
            <Flame color={color} size={size ?? 20} strokeWidth={1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="recap"
        options={{
          title: 'Recap',
          tabBarIcon: ({ color, size }) => (
            <BarChart2 color={color} size={size ?? 20} strokeWidth={1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, size }) => (
            <User color={color} size={size ?? 20} strokeWidth={1.75} />
          ),
        }}
      />
    </Tabs>
  );
}
