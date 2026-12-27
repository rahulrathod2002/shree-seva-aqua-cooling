import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { UpdateCheckerModal } from '@/components/UpdateCheckerModal';
import { useAppTheme } from '@/hooks/use-theme';
import { configureNotificationsHandler } from '@/services/notifications';
import { checkForGitHubUpdate, type GitHubReleaseInfo } from '@/services/updater';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotificationsHandler();

function RootNavigator() {
  const { colors, isDark } = useAppTheme();
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const themeHydrated = useThemeStore((s) => s.hydrated);
  const loadConfig = useAppConfigStore((s) => s.loadConfig);
  const githubRepo = useAppConfigStore((s) => s.settings.githubRepo);
  const startListener = useAuthStore((s) => s.startListener);
  const initialized = useAuthStore((s) => s.initialized);
  const role = useAuthStore((s) => s.role);

  const [updateRelease, setUpdateRelease] = useState<GitHubReleaseInfo | null>(null);
  const [updateModalVisible, setUpdateModalVisible] = useState(false);

  useEffect(() => {
    hydrateTheme();
    loadConfig(false);
    const unsub = startListener();
    return () => unsub();
  }, [hydrateTheme, loadConfig, startListener]);

  useEffect(() => {
    if (themeHydrated && initialized) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [themeHydrated, initialized]);

  // Silent non-blocking update check against GitHub Releases
  useEffect(() => {
    if (!githubRepo || !initialized) return;
    let active = true;
    checkForGitHubUpdate(githubRepo)
      .then((info) => {
        if (active && info?.hasUpdate) {
          setUpdateRelease(info);
          setUpdateModalVisible(true);
        }
      })
      .catch(() => {
        // Offline or no published release yet — ignore silently
      });
    return () => {
      active = false;
    };
  }, [githubRepo, initialized]);

  if (!themeHydrated || !initialized) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!role}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={role === 'customer'}>
          <Stack.Screen name="(customer)" />
        </Stack.Protected>
        <Stack.Protected guard={role === 'admin'}>
          <Stack.Screen name="(admin)" />
        </Stack.Protected>
        <Stack.Protected guard={role === 'deliveryBoy'}>
          <Stack.Screen name="(delivery)" />
        </Stack.Protected>
        <Stack.Screen
          name="shared/theme-settings"
          options={{
            headerShown: true,
            title: 'Appearance',
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
          }}
        />
        <Stack.Screen
          name="shared/notifications"
          options={{
            headerShown: true,
            title: 'Notifications',
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
          }}
        />
        <Stack.Screen
          name="shared/contact"
          options={{
            headerShown: true,
            title: 'Contact & Info',
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
          }}
        />
      </Stack>

      <UpdateCheckerModal
        visible={updateModalVisible}
        release={updateRelease}
        onClose={() => setUpdateModalVisible(false)}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <RootNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
