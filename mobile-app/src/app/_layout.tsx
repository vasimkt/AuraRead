import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuraProvider } from '@/context/AuraContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      <AuraProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: '#071510' },
            headerTintColor: '#ecfdf5',
            headerTitleStyle: { fontWeight: '800' },
            contentStyle: { backgroundColor: '#050d0a' },
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="auth" options={{ title: 'Account & Recovery', presentation: 'modal' }} />
          <Stack.Screen name="book/[id]" options={{ title: 'Book Details' }} />
          <Stack.Screen name="reader/[id]" options={{ title: 'E-Book Reader', headerShown: false }} />
          <Stack.Screen name="player/[id]" options={{ title: 'Audiobook Player' }} />
        </Stack>
      </AuraProvider>
    </SafeAreaProvider>
  );
}
