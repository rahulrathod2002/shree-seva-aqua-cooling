import { Stack } from 'expo-router';
import React from 'react';

import { useAppTheme } from '@/hooks/use-theme';

export default function AuthLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" options={{ headerShown: true, title: 'Create Account', headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text }} />
      <Stack.Screen name="delivery-login" options={{ headerShown: true, title: 'Delivery Partner Login', headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text }} />
      <Stack.Screen name="forgot-password" options={{ headerShown: true, title: 'Reset Password', headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text }} />
    </Stack>
  );
}
