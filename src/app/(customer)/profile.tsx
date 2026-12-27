import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { UpdateCheckerModal } from '@/components/UpdateCheckerModal';
import {
  BannerNotice,
  Card,
  ConfirmDialog,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui/primitives';
import { APP_VERSION } from '@/constants/business';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  requestPasswordReset,
  updateCustomerProfile,
} from '@/services/authService';
import { checkForGitHubUpdate, type GitHubReleaseInfo } from '@/services/updater';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';
import { formatDateDisplay } from '@/utils/date';

export default function CustomerProfileScreen() {
  const { colors, preference } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);
  const refreshProfileLocally = useAuthStore((s) => s.refreshProfileLocally);
  const signOut = useAuthStore((s) => s.signOut);
  const githubRepo = useAppConfigStore((s) => s.settings.githubRepo);

  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);

  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [releaseInfo, setReleaseInfo] = useState<GitHubReleaseInfo | null>(null);
  const [updateVisible, setUpdateVisible] = useState(false);

  const handleSave = async () => {
    if (!profile) return;
    if (name.trim().length < 2 || phone.replace(/\D/g, '').length < 10 || address.trim().length < 8) {
      Alert.alert('Invalid Details', 'Check your name, 10-digit phone number, and delivery address.');
      return;
    }
    setSaving(true);
    setSavedMsg(false);
    try {
      const updated = await updateCustomerProfile(profile.uid, { name, phone, address });
      refreshProfileLocally(updated);
      setSavedMsg(true);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const info = await checkForGitHubUpdate(githubRepo);
      if (!info) {
        Alert.alert('No Releases Found', 'No published GitHub release was found yet.');
        return;
      }
      setReleaseInfo(info);
      setUpdateVisible(true);
    } catch (err) {
      Alert.alert('Update Check Failed', err instanceof Error ? err.message : 'Check your connection.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <ScreenContainer contentStyle={{ paddingTop: Spacing.md }}>
      <Text style={[Typography.title, { color: colors.text, marginBottom: Spacing.md }]}>
        My Profile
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
          <Ionicons name="person" size={28} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[Typography.heading, { color: colors.text }]}>{profile?.name}</Text>
          <Text style={[Typography.caption, { color: colors.textSecondary }]}>{profile?.email}</Text>
          <Text style={[Typography.micro, { color: colors.textMuted, marginTop: 2 }]}>
            Member since {profile?.createdAt ? formatDateDisplay(profile.createdAt) : '—'}
          </Text>
        </View>
      </Card>

      <SectionHeader title="Personal & Delivery Details" />
      <Card style={{ marginBottom: Spacing.md }}>
        {savedMsg ? (
          <BannerNotice tone="success" message="Profile updated successfully." />
        ) : null}
        <FormInput label="Full Name" value={name} onChangeText={setName} leftIcon="person-outline" />
        <FormInput
          label="Phone Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          leftIcon="call-outline"
        />
        <FormInput
          label="Default Delivery Address"
          value={address}
          onChangeText={setAddress}
          multiline
          leftIcon="location-outline"
        />
        <PrimaryButton label="Save Changes" onPress={handleSave} loading={saving} icon="save-outline" />
      </Card>

      <SectionHeader title="App & Account" />
      <Card style={{ gap: Spacing.sm }}>
        <PrimaryButton
          label={`Theme Settings (${preference.toUpperCase()})`}
          variant="secondary"
          icon="color-palette-outline"
          onPress={() => router.push('/shared/theme-settings')}
        />
        <PrimaryButton
          label="Check for App Update (GitHub)"
          variant="secondary"
          icon="cloud-download-outline"
          loading={checkingUpdate}
          onPress={handleCheckUpdate}
        />
        <PrimaryButton
          label="Send Password Reset Email"
          variant="outline"
          icon="key-outline"
          onPress={async () => {
            if (!profile?.email) return;
            await requestPasswordReset(profile.email);
            Alert.alert('Email Sent', `Password reset link sent to ${profile.email}.`);
          }}
        />
        <PrimaryButton
          label="Contact Shree Seva Aqua Cooling"
          variant="outline"
          icon="call-outline"
          onPress={() => router.push('/shared/contact')}
        />
        <PrimaryButton
          label="Log Out"
          variant="danger"
          icon="log-out-outline"
          onPress={() => setLogoutVisible(true)}
        />
      </Card>

      <Text
        style={[
          Typography.micro,
          { color: colors.textMuted, textAlign: 'center', marginTop: Spacing.xl },
        ]}>
        App Version v{APP_VERSION}
      </Text>

      <ConfirmDialog
        visible={logoutVisible}
        title="Log Out?"
        message="You will need to sign in again to book water or view your balance."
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
        release={releaseInfo}
        onClose={() => setUpdateVisible(false)}
      />
    </ScreenContainer>
  );
}
