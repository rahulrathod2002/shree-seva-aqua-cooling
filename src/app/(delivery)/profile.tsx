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

export default function DeliveryProfileScreen() {
  const { colors, preference } = useAppTheme();
  const deliveryBoy = useAuthStore((s) => s.deliveryBoy);
  const signOut = useAuthStore((s) => s.signOut);
  const githubRepo = useAppConfigStore((s) => s.settings.githubRepo);

  const [logoutVisible, setLogoutVisible] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [release, setRelease] = useState<GitHubReleaseInfo | null>(null);
  const [updateVisible, setUpdateVisible] = useState(false);

  return (
    <ScreenContainer contentStyle={{ paddingTop: Spacing.md }}>
      <Text style={[Typography.title, { color: colors.text, marginBottom: Spacing.md }]}>
        Partner Profile
      </Text>

      <Card style={{ marginBottom: Spacing.md, flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: colors.primaryContainer,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Ionicons name="bicycle" size={28} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[Typography.micro, { color: colors.primary, fontWeight: '800' }]}>
            ID: {deliveryBoy?.code}
          </Text>
          <Text style={[Typography.heading, { color: colors.text }]}>{deliveryBoy?.name}</Text>
          <Text style={[Typography.caption, { color: colors.textSecondary }]}>
            {deliveryBoy?.phone} · {deliveryBoy?.totalDeliveries ?? 0} deliveries
          </Text>
        </View>
      </Card>

      <Card style={{ gap: Spacing.sm }}>
        <PrimaryButton
          label={`Theme Settings (${preference.toUpperCase()})`}
          variant="secondary"
          icon="color-palette-outline"
          onPress={() => router.push('/shared/theme-settings')}
        />
        <PrimaryButton
          label="Notifications"
          variant="secondary"
          icon="notifications-outline"
          onPress={() => router.push('/shared/notifications')}
        />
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
      </Card>

      <Text style={[Typography.micro, { color: colors.textMuted, textAlign: 'center', marginTop: Spacing.xl }]}>
        Delivery Partner App · v{APP_VERSION}
      </Text>

      <ConfirmDialog
        visible={logoutVisible}
        title="Log Out?"
        message="You will need your Delivery Boy ID and password to sign back in."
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
