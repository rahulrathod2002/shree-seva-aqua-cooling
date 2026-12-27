import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { UpdateCheckerModal } from '@/components/UpdateCheckerModal';
import {
  Card,
  ConfirmDialog,
  PrimaryButton,
  ScreenContainer,
} from '@/components/ui/primitives';
import { APP_VERSION } from '@/constants/business';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { checkForGitHubUpdate, type GitHubReleaseInfo } from '@/services/updater';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';

export default function AdminMoreScreen() {
  const { colors, preference } = useAppTheme();
  const signOut = useAuthStore((s) => s.signOut);
  const githubRepo = useAppConfigStore((s) => s.settings.githubRepo);

  const [logoutVisible, setLogoutVisible] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [release, setRelease] = useState<GitHubReleaseInfo | null>(null);
  const [updateVisible, setUpdateVisible] = useState(false);

  const items: { label: string; icon: keyof typeof Ionicons.glyphMap; route: string }[] = [
    { label: 'Extra / Walk-in Bottle Sales', icon: 'bag-add-outline', route: '/(admin)/extra-sales' },
    { label: 'Pricing Management', icon: 'pricetag-outline', route: '/(admin)/pricing' },
    { label: 'Daily Availability & Capacity', icon: 'calendar-number-outline', route: '/(admin)/availability' },
    { label: 'Promotional Banners', icon: 'images-outline', route: '/(admin)/banners' },
    { label: 'Business Settings & Info', icon: 'business-outline', route: '/(admin)/settings' },
    { label: 'Modification & Complaints', icon: 'chatbox-ellipses-outline', route: '/(admin)/requests' },
    { label: 'Audit Logs', icon: 'shield-checkmark-outline', route: '/(admin)/audit-logs' },
    { label: 'Notifications', icon: 'notifications-outline', route: '/shared/notifications' },
    { label: `Theme Settings (${preference.toUpperCase()})`, icon: 'color-palette-outline', route: '/shared/theme-settings' },
    { label: 'Public Contact & Water Info', icon: 'information-circle-outline', route: '/shared/contact' },
  ];

  return (
    <ScreenContainer contentStyle={{ paddingTop: Spacing.md }}>
      <Text style={[Typography.title, { color: colors.text, marginBottom: Spacing.md }]}>
        Manage Business
      </Text>

      <View style={{ gap: Spacing.sm, marginBottom: Spacing.lg }}>
        {items.map((item) => (
          <Card
            key={item.label}
            onPress={() => router.push(item.route as never)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md }}>
            <Ionicons name={item.icon} size={22} color={colors.primary} />
            <Text style={[Typography.bodyStrong, { color: colors.text, flex: 1 }]}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        ))}
      </View>

      <View style={{ gap: Spacing.sm }}>
        <PrimaryButton
          label="Check for App Update (GitHub)"
          variant="secondary"
          icon="cloud-download-outline"
          loading={checkingUpdate}
          onPress={async () => {
            setCheckingUpdate(true);
            try {
              const info = await checkForGitHubUpdate(githubRepo);
              if (!info) {
                Alert.alert('No Releases Found', 'No published GitHub release yet.');
                return;
              }
              setRelease(info);
              setUpdateVisible(true);
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Unable to check.');
            } finally {
              setCheckingUpdate(false);
            }
          }}
        />
        <PrimaryButton
          label="Log Out"
          variant="danger"
          icon="log-out-outline"
          onPress={() => setLogoutVisible(true)}
        />
      </View>

      <Text style={[Typography.micro, { color: colors.textMuted, textAlign: 'center', marginTop: Spacing.xl }]}>
        Admin Console · v{APP_VERSION}
      </Text>

      <ConfirmDialog
        visible={logoutVisible}
        title="Log Out?"
        message="Are you sure you want to sign out of the Admin Console?"
        confirmLabel="Log Out"
        danger
        onConfirm={async () => {
          setLogoutVisible(false);
          await signOut();
          router.replace('/(auth)/login');
        }}
        onCancel={() => setLogoutVisible(false)}
      />

      <UpdateCheckerModal
        visible={updateVisible}
        release={release}
        onClose={() => setUpdateVisible(false)}
      />
    </ScreenContainer>
  );
}
