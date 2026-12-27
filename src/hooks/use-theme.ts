import { useColorScheme } from 'react-native';

import { type AppColors, DarkColors, LightColors } from '@/constants/theme';
import { useThemeStore } from '@/stores/themeStore';

export interface ResolvedTheme {
  colors: AppColors;
  isDark: boolean;
  scheme: 'light' | 'dark';
  preference: 'light' | 'dark' | 'system';
  setPreference: (pref: 'light' | 'dark' | 'system') => Promise<void>;
  cycleTheme: () => Promise<void>;
}

export function useAppTheme(): ResolvedTheme {
  const systemScheme = useColorScheme();
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  const cycle = useThemeStore((s) => s.cycleTheme);

  const scheme: 'light' | 'dark' =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
  const isDark = scheme === 'dark';

  return {
    colors: isDark ? DarkColors : LightColors,
    isDark,
    scheme,
    preference,
    setPreference,
    cycleTheme: () => cycle(isDark),
  };
}

/**
 * Compatibility helper for any legacy starter components.
 */
export function useTheme() {
  const { colors } = useAppTheme();
  return colors;
}
