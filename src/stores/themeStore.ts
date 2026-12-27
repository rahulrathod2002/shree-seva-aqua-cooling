import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { CACHE_KEYS } from '@/constants/business';
import type { ThemePreference } from '@/types/models';

interface ThemeState {
  preference: ThemePreference;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setPreference: (pref: ThemePreference) => Promise<void>;
  cycleTheme: (resolvedDark: boolean) => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: 'system',
  hydrated: false,

  hydrate: async () => {
    try {
      const saved = await AsyncStorage.getItem(CACHE_KEYS.THEME);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        set({ preference: saved, hydrated: true });
        return;
      }
    } catch {
      // Ignore storage read failure; default to system
    }
    set({ hydrated: true });
  },

  setPreference: async (preference) => {
    set({ preference });
    try {
      await AsyncStorage.setItem(CACHE_KEYS.THEME, preference);
    } catch {
      // Non-fatal
    }
  },

  cycleTheme: async (resolvedDark) => {
    const current = get().preference;
    const next: ThemePreference =
      current === 'system' ? (resolvedDark ? 'light' : 'dark') : current === 'light' ? 'dark' : 'light';
    await get().setPreference(next);
  },
}));
