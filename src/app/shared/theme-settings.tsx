import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card, ScreenContainer } from '@/components/ui/primitives';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import type { ThemePreference } from '@/types/models';

const OPTIONS: {
  key: ThemePreference;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    key: 'system',
    title: 'System Default',
    subtitle: 'Automatically match your Android device appearance.',
    icon: 'contrast-outline',
  },
  {
    key: 'light',
    title: 'Light Theme',
    subtitle: 'Clean bright aqua surfaces for sunny daylight use.',
    icon: 'sunny-outline',
  },
  {
    key: 'dark',
    title: 'Dark Theme',
    subtitle: 'Deep navy palette comfortable for night-time viewing.',
    icon: 'moon-outline',
  },
];

export default function ThemeSettingsScreen() {
  const { colors, preference, setPreference } = useAppTheme();

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Text style={[Typography.body, { color: colors.textSecondary, marginBottom: Spacing.lg }]}>
        Your theme choice is saved locally on this device and applied immediately across all screens.
      </Text>

      <View style={{ gap: Spacing.md }}>
        {OPTIONS.map((opt) => {
          const selected = preference === opt.key;
          return (
            <Pressable key={opt.key} onPress={() => setPreference(opt.key)}>
              <Card
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: Spacing.md,
                  borderColor: selected ? colors.primary : colors.border,
                  borderWidth: selected ? 2 : 1,
                }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: Radius.md,
                    backgroundColor: selected ? colors.primaryContainer : colors.surfaceMuted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Ionicons
                    name={opt.icon}
                    size={22}
                    color={selected ? colors.primary : colors.textSecondary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[Typography.bodyStrong, { color: colors.text }]}>{opt.title}</Text>
                  <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                    {opt.subtitle}
                  </Text>
                </View>
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={24}
                  color={selected ? colors.primary : colors.borderStrong}
                />
              </Card>
            </Pressable>
          );
        })}
      </View>
    </ScreenContainer>
  );
}
