import { Platform } from 'react-native';

export interface AppColors {
  // Brand / Aqua
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primaryContainer: string;
  onPrimary: string;
  accent: string;
  accentContainer: string;

  // Surfaces
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  inputBg: string;
  border: string;
  borderStrong: string;
  divider: string;

  // Text
  text: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;

  // Status
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  info: string;
  infoBg: string;
  purple: string;
  purpleBg: string;

  // Specific
  tabBarBg: string;
  tabBarBorder: string;
  skeleton: string;
  overlay: string;
  shadow: string;
}

export const LightColors: AppColors = {
  primary: '#0284C7',
  primaryDark: '#0369A1',
  primaryLight: '#38BDF8',
  primaryContainer: '#E0F2FE',
  onPrimary: '#FFFFFF',
  accent: '#0891B2',
  accentContainer: '#CFFAFE',

  background: '#F4F8FB',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EAF2F8',
  inputBg: '#F8FBFE',
  border: '#D6E4F0',
  borderStrong: '#B6CCE0',
  divider: '#E5EFF7',

  text: '#0C2233',
  textSecondary: '#476177',
  textMuted: '#728A9E',
  textInverse: '#FFFFFF',

  success: '#059669',
  successBg: '#D1FAE5',
  warning: '#D97706',
  warningBg: '#FEF3C7',
  danger: '#DC2626',
  dangerBg: '#FEE2E2',
  info: '#0284C7',
  infoBg: '#E0F2FE',
  purple: '#7C3AED',
  purpleBg: '#EDE9FE',

  tabBarBg: '#FFFFFF',
  tabBarBorder: '#DDEAF4',
  skeleton: '#E2ECF5',
  overlay: 'rgba(12, 34, 51, 0.45)',
  shadow: '#0C2233',
};

export const DarkColors: AppColors = {
  primary: '#38BDF8',
  primaryDark: '#0EA5E9',
  primaryLight: '#7DD3FC',
  primaryContainer: '#0C3550',
  onPrimary: '#062033',
  accent: '#22D3EE',
  accentContainer: '#0B3A45',

  background: '#071521',
  surface: '#0E2233',
  surfaceElevated: '#132B40',
  surfaceMuted: '#163148',
  inputBg: '#0B1B2A',
  border: '#1F3E57',
  borderStrong: '#2D5575',
  divider: '#1A364C',

  text: '#EFF6FC',
  textSecondary: '#A8C3D8',
  textMuted: '#7898B2',
  textInverse: '#071521',

  success: '#34D399',
  successBg: '#063B2C',
  warning: '#FBBF24',
  warningBg: '#3D2B07',
  danger: '#F87171',
  dangerBg: '#3F1215',
  info: '#38BDF8',
  infoBg: '#0C3550',
  purple: '#A78BFA',
  purpleBg: '#26184C',

  tabBarBg: '#0A1C2B',
  tabBarBorder: '#1A354C',
  skeleton: '#183349',
  overlay: 'rgba(2, 8, 16, 0.72)',
  shadow: '#000000',
};

export const Colors = {
  light: LightColors,
  dark: DarkColors,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const Typography = {
  display: { fontSize: 28, fontWeight: '800' as const, lineHeight: 34 },
  title: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  heading: { fontSize: 18, fontWeight: '700' as const, lineHeight: 24 },
  subheading: { fontSize: 15, fontWeight: '600' as const, lineHeight: 21 },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  bodyStrong: { fontSize: 14, fontWeight: '600' as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 16 },
  micro: { fontSize: 11, fontWeight: '600' as const, lineHeight: 14 },
} as const;

export const cardShadow = (color: string) =>
  Platform.select({
    ios: {
      shadowColor: color,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
    },
    android: {
      elevation: 2,
    },
    default: {},
  });

export const MaxContentWidth = 720;
