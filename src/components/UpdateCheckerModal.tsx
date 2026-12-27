import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Linking, Modal, ScrollView, Text, View } from 'react-native';

import { BannerNotice, PrimaryButton } from '@/components/ui/primitives';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  downloadAndInstallApk,
  formatBytes,
  type GitHubReleaseInfo,
} from '@/services/updater';

export function UpdateCheckerModal({
  visible,
  release,
  onClose,
}: {
  visible: boolean;
  release: GitHubReleaseInfo | null;
  onClose: () => void;
}) {
  const { colors } = useAppTheme();
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  if (!release) return null;

  const handleInstall = async () => {
    setError(null);
    if (!release.apkDownloadUrl) {
      await Linking.openURL(release.releaseUrl);
      return;
    }
    setDownloading(true);
    setProgress(0);
    try {
      await downloadAndInstallApk(
        release.apkDownloadUrl,
        release.apkName || `shree-seva-aqua-v${release.latestVersion}.apk`,
        setProgress,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to download update. Try opening GitHub Releases.',
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          justifyContent: 'center',
          padding: Spacing.xl,
        }}>
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: Radius.xl,
            padding: Spacing.xl,
            borderWidth: 1,
            borderColor: colors.border,
            maxHeight: '80%',
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: colors.primaryContainer,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Ionicons name="cloud-download-outline" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[Typography.heading, { color: colors.text }]}>
                {release.hasUpdate ? 'Update Available!' : 'App is Up to Date'}
              </Text>
              <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                v{release.currentVersion} → v{release.latestVersion}
                {release.apkSizeBytes ? ` · ${formatBytes(release.apkSizeBytes)}` : ''}
              </Text>
            </View>
          </View>

          <ScrollView style={{ marginVertical: Spacing.md, maxHeight: 200 }}>
            <Text style={[Typography.bodyStrong, { color: colors.text, marginBottom: 4 }]}>
              {release.releaseName}
            </Text>
            <Text style={[Typography.body, { color: colors.textSecondary }]}>
              {release.releaseNotes}
            </Text>
          </ScrollView>

          {error ? <BannerNotice tone="danger" message={error} /> : null}

          {downloading ? (
            <View style={{ marginBottom: Spacing.md }}>
              <Text style={[Typography.caption, { color: colors.primary, marginBottom: 6 }]}>
                Downloading APK… {Math.round(progress * 100)}%
              </Text>
              <View
                style={{
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: colors.surfaceMuted,
                  overflow: 'hidden',
                }}>
                <View
                  style={{
                    height: 8,
                    width: `${Math.max(5, Math.round(progress * 100))}%`,
                    backgroundColor: colors.primary,
                  }}
                />
              </View>
            </View>
          ) : null}

          <View style={{ gap: Spacing.sm }}>
            {release.apkDownloadUrl ? (
              <PrimaryButton
                label={downloading ? 'Downloading…' : 'Download & Install Update'}
                icon="download-outline"
                onPress={handleInstall}
                loading={downloading}
              />
            ) : null}
            <PrimaryButton
              label="Open GitHub Release Page"
              variant="secondary"
              icon="open-outline"
              onPress={() => Linking.openURL(release.releaseUrl)}
              disabled={downloading}
            />
            <PrimaryButton
              label={release.hasUpdate ? 'Later' : 'Close'}
              variant="outline"
              onPress={onClose}
              disabled={downloading}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
