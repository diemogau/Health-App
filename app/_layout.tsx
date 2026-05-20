import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { supabase } from '../src/lib/supabase';
import { useAuthStore } from '../src/store/useAuthStore';

export default function RootLayout() {
  const { setUser, refreshUser } = useAuthStore();

  useEffect(() => {
    refreshUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        await refreshUser();
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="auth/login" />
          <Stack.Screen name="auth/register" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="profiles/[id]"
            options={{
              headerShown: true,
              headerTransparent: true,
              headerTitle: '',
              headerBackTitle: 'Atrás',
            }}
          />
          <Stack.Screen
            name="profiles/create"
            options={{
              headerShown: true,
              headerTitle: 'Nuevo perfil',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="timeline/[id]"
            options={{
              headerShown: true,
              headerTransparent: true,
              headerTitle: '',
              headerBackTitle: 'Atrás',
            }}
          />
          <Stack.Screen
            name="timeline/create"
            options={{
              headerShown: true,
              headerTitle: 'Nuevo evento',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="emergency/[id]"
            options={{
              headerShown: true,
              headerTitle: 'QR Emergencia',
              headerBackTitle: 'Atrás',
            }}
          />
          <Stack.Screen
            name="preconsult/[id]"
            options={{
              headerShown: true,
              headerTitle: 'Pre consulta',
              headerBackTitle: 'Atrás',
            }}
          />
        </Stack>
        <Toast />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
