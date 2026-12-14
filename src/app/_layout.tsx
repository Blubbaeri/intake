import '../../global.css';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppProvider, useApp } from '@/context/AppContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

function AnimatedSplashOverlay({
  isReady,
  onFinished,
}: {
  isReady: boolean;
  onFinished: () => void;
}) {
  const logoScale = useRef(new Animated.Value(0.86)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const hasStartedExit = useRef(false);

  // Animasi masuk logo
  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 6,
        tension: 55,
        useNativeDriver: true,
      }),
    ]).start();
  }, [logoOpacity, logoScale]);

  // Animasi transisi keluar ke dalam aplikasi setelah SQLite siap
  useEffect(() => {
    if (!isReady || hasStartedExit.current) return;
    hasStartedExit.current = true;

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(logoScale, {
          toValue: 1.45,
          duration: 450,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 0,
          duration: 360,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 420,
          delay: 100,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        onFinished();
      });
    }, 850);

    return () => clearTimeout(timer);
  }, [isReady, logoOpacity, logoScale, onFinished, overlayOpacity]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: '#0A0B0E',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: overlayOpacity,
          zIndex: 999,
        },
      ]}
    >
      <Animated.View
        style={{
          opacity: logoOpacity,
          transform: [{ scale: logoScale }],
        }}
      >
        <Image
          source={require('../../assets/images/splash-icon.png')}
          style={{ width: 240, height: 240 }}
          resizeMode="contain"
        />
      </Animated.View>
    </Animated.View>
  );
}

function RootNavigator() {
  const { isLoading, profile } = useApp();
  const isDbReady = !isLoading;
  const [showSplash, setShowSplash] = useState(true);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (!isDbReady) return;
    SplashScreen.hideAsync().catch(() => {});
    const inOnboarding = segments[0] === 'onboarding';
    if (!profile.hasOnboarded && !inOnboarding) {
      router.replace('/onboarding' as never);
    }
  }, [isDbReady, profile.hasOnboarded, router, segments]);

  return (
    <View style={{ flex: 1, backgroundColor: '#0A0B0E' }}>
      {isDbReady && (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: '#0A0B0E' },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="onboarding"
            options={{
              headerShown: true,
              title: 'Setup Profil',
              headerStyle: { backgroundColor: '#0A0B0E' },
              headerTintColor: '#F3F4F6',
              headerShadowVisible: false,
              headerBackTitle: 'Kembali',
            }}
          />
          <Stack.Screen
            name="scan/index"
            options={{
              headerShown: true,
              title: 'Preview Makanan',
              headerStyle: { backgroundColor: '#0A0B0E' },
              headerTintColor: '#F3F4F6',
              headerShadowVisible: false,
              headerBackTitle: 'Kembali',
            }}
          />
          <Stack.Screen
            name="scan/confirm"
            options={{
              headerShown: true,
              title: 'Konfirmasi Porsi',
              headerStyle: { backgroundColor: '#0A0B0E' },
              headerTintColor: '#F3F4F6',
              headerShadowVisible: false,
              headerBackTitle: 'Kembali',
            }}
          />
          <Stack.Screen
            name="nutrition-db"
            options={{
              headerShown: true,
              title: 'Database AI',
              headerStyle: { backgroundColor: '#0A0B0E' },
              headerTintColor: '#F3F4F6',
              headerShadowVisible: false,
              headerBackTitle: 'Kembali',
            }}
          />
        </Stack>
      )}

      {showSplash && (
        <AnimatedSplashOverlay
          isReady={isDbReady}
          onFinished={() => setShowSplash(false)}
        />
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0A0B0E' }}>
      <AppProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </AppProvider>
    </GestureHandlerRootView>
  );
}
