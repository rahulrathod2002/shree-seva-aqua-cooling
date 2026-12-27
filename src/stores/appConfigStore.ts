import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, doc, getDoc, getDocs, orderBy, query, where } from 'firebase/firestore';
import { create } from 'zustand';

import {
  BUSINESS_DEFAULTS,
  CACHE_KEYS,
  CACHE_TTL_MS,
  DEFAULT_BANNERS,
} from '@/constants/business';
import { db } from '@/services/firebase';
import type { BannerRecord, BusinessSettings } from '@/types/models';

interface AppConfigState {
  settings: BusinessSettings;
  banners: BannerRecord[];
  loaded: boolean;
  loading: boolean;
  loadConfig: (force?: boolean) => Promise<void>;
  setLocalSettings: (settings: BusinessSettings) => Promise<void>;
  setLocalBanners: (banners: BannerRecord[]) => Promise<void>;
}

export const useAppConfigStore = create<AppConfigState>((set, get) => ({
  settings: BUSINESS_DEFAULTS,
  banners: DEFAULT_BANNERS,
  loaded: false,
  loading: false,

  loadConfig: async (force = false) => {
    if (get().loading) return;
    set({ loading: true });

    try {
      // Remove legacy cache keys so stale pricing/banners never linger across updates
      AsyncStorage.multiRemove([
        '@ssac_business_settings',
        '@ssac_business_settings_ts',
        '@ssac_business_settings_v2',
        '@ssac_business_settings_ts_v2',
        '@ssac_business_settings_v3',
        '@ssac_business_settings_ts_v3',
        '@ssac_business_settings_v4',
        '@ssac_business_settings_ts_v4',
        '@ssac_banners',
        '@ssac_banners_ts',
        '@ssac_banners_v2',
        '@ssac_banners_ts_v2',
        '@ssac_banners_v3',
        '@ssac_banners_ts_v3',
        '@ssac_banners_v4',
        '@ssac_banners_ts_v4',
      ]).catch(() => {});

      const now = Date.now();
      let cachedSettings: BusinessSettings | null = null;
      let cachedBanners: BannerRecord[] | null = null;
      let settingsFresh = false;
      let bannersFresh = false;

      if (!force) {
        const [sRaw, sTsRaw, bRaw, bTsRaw] = await AsyncStorage.multiGet([
          CACHE_KEYS.SETTINGS,
          CACHE_KEYS.SETTINGS_TS,
          CACHE_KEYS.BANNERS,
          CACHE_KEYS.BANNERS_TS,
        ]);

        if (sRaw[1]) {
          try {
            cachedSettings = JSON.parse(sRaw[1]) as BusinessSettings;
            const age = now - Number(sTsRaw[1] || 0);
            settingsFresh = age < CACHE_TTL_MS.SETTINGS;
          } catch {
            // Invalid cache
          }
        }
        if (bRaw[1]) {
          try {
            cachedBanners = JSON.parse(bRaw[1]) as BannerRecord[];
            const age = now - Number(bTsRaw[1] || 0);
            bannersFresh = age < CACHE_TTL_MS.BANNERS;
          } catch {
            // Invalid cache
          }
        }
      }

      if (cachedSettings) set({ settings: { ...BUSINESS_DEFAULTS, ...cachedSettings } });
      if (cachedBanners && cachedBanners.length > 0) set({ banners: cachedBanners });

      // Only hit Firestore when cache is stale or forced (saves Spark free-tier reads!)
      if (!settingsFresh || force) {
        try {
          const snap = await getDoc(doc(db, 'businessSettings', 'public'));
          if (snap.exists()) {
            const data = snap.data() as Partial<BusinessSettings>;
            const merged: BusinessSettings = {
              ...BUSINESS_DEFAULTS,
              ...data,
              pricing: {
                ...BUSINESS_DEFAULTS.pricing,
                ...(data.pricing || {}),
              },
              purifierFeatures:
                data.purifierFeatures && data.purifierFeatures.length > 0
                  ? data.purifierFeatures
                  : BUSINESS_DEFAULTS.purifierFeatures,
            };
            set({ settings: merged });
            await AsyncStorage.multiSet([
              [CACHE_KEYS.SETTINGS, JSON.stringify(merged)],
              [CACHE_KEYS.SETTINGS_TS, String(now)],
            ]);
          } else {
            // Cache negative lookup briefly so we don't keep reading a missing doc
            await AsyncStorage.setItem(CACHE_KEYS.SETTINGS_TS, String(now));
          }
        } catch {
          // Offline or closed rules; keep cached/default settings
        }
      }

      if (!bannersFresh || force) {
        try {
          const q = query(
            collection(db, 'banners'),
            where('active', '==', true),
            orderBy('sortOrder', 'asc'),
          );
          const snap = await getDocs(q);
          if (!snap.empty) {
            const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BannerRecord);
            set({ banners: list });
            await AsyncStorage.multiSet([
              [CACHE_KEYS.BANNERS, JSON.stringify(list)],
              [CACHE_KEYS.BANNERS_TS, String(now)],
            ]);
          } else {
            await AsyncStorage.setItem(CACHE_KEYS.BANNERS_TS, String(now));
          }
        } catch {
          // Fall back to default local banners
        }
      }
    } finally {
      set({ loaded: true, loading: false });
    }
  },

  setLocalSettings: async (settings) => {
    set({ settings });
    try {
      await AsyncStorage.multiSet([
        [CACHE_KEYS.SETTINGS, JSON.stringify(settings)],
        [CACHE_KEYS.SETTINGS_TS, String(Date.now())],
      ]);
    } catch {
      // Non-fatal
    }
  },

  setLocalBanners: async (banners) => {
    const active = banners.filter((b) => b.active).sort((a, b) => a.sortOrder - b.sortOrder);
    set({ banners: active.length > 0 ? active : DEFAULT_BANNERS });
    try {
      await AsyncStorage.multiSet([
        [CACHE_KEYS.BANNERS, JSON.stringify(active)],
        [CACHE_KEYS.BANNERS_TS, String(Date.now())],
      ]);
    } catch {
      // Non-fatal
    }
  },
}));
