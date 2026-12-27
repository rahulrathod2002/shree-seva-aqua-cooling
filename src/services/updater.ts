import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';

import { APP_VERSION } from '@/constants/business';

export interface GitHubReleaseInfo {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  releaseNotes: string;
  releaseUrl: string;
  apkDownloadUrl: string | null;
  apkName: string | null;
  apkSizeBytes: number;
  publishedAt: string;
}

function parseSemver(version: string): [number, number, number] {
  const cleaned = version.trim().replace(/^v/i, '').split('-')[0];
  const parts = cleaned.split('.').map((p) => Number.parseInt(p, 10) || 0);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseSemver(latest);
  const b = parseSemver(current);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

export async function checkForGitHubUpdate(
  githubRepo: string,
  currentVersion: string = APP_VERSION,
): Promise<GitHubReleaseInfo | null> {
  const repo = githubRepo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/$/, '');
  if (!repo || !repo.includes('/')) return null;

  const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: {
      Accept: 'application/vnd.github+json',
    },
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Could not check updates (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    tag_name?: string;
    name?: string;
    body?: string;
    html_url?: string;
    published_at?: string;
    assets?: { name: string; browser_download_url: string; size: number }[];
  };

  const latestVersion = (data.tag_name || '').replace(/^v/i, '') || currentVersion;
  const apkAsset =
    data.assets?.find(
      (a) => a.name.toLowerCase().endsWith('.apk') && !a.name.toLowerCase().includes('32bit'),
    ) ||
    data.assets?.find((a) => a.name.toLowerCase().endsWith('.apk')) ||
    null;

  return {
    hasUpdate: isNewerVersion(latestVersion, currentVersion),
    currentVersion,
    latestVersion,
    releaseName: data.name || `v${latestVersion}`,
    releaseNotes: data.body || 'Bug fixes and performance improvements.',
    releaseUrl: data.html_url || `https://github.com/${repo}/releases/latest`,
    apkDownloadUrl: apkAsset?.browser_download_url || null,
    apkName: apkAsset?.name || null,
    apkSizeBytes: apkAsset?.size || 0,
    publishedAt: data.published_at || '',
  };
}

/**
 * Downloads the signed release APK from GitHub Releases directly on Android
 * and invokes the system package installer. Falls back to browser download URL if needed.
 */
export async function downloadAndInstallApk(
  apkUrl: string,
  fileName: string,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  if (Platform.OS !== 'android') {
    await Linking.openURL(apkUrl);
    return;
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'shree-seva-aqua-cooling.apk';
  const dir = FileSystem.cacheDirectory;
  if (!dir) {
    await Linking.openURL(apkUrl);
    return;
  }

  const targetUri = `${dir}${safeName}`;
  await FileSystem.deleteAsync(targetUri, { idempotent: true }).catch(() => {});

  const downloadResumable = FileSystem.createDownloadResumable(
    apkUrl,
    targetUri,
    {},
    (progress) => {
      if (progress.totalBytesExpectedToWrite > 0 && onProgress) {
        onProgress(progress.totalBytesWritten / progress.totalBytesExpectedToWrite);
      }
    },
  );

  const result = await downloadResumable.downloadAsync();
  if (!result || result.status !== 200) {
    throw new Error('APK download failed. Try opening the release page in your browser.');
  }

  const contentUri = await FileSystem.getContentUriAsync(result.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1 | 268435456, // FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK
    type: 'application/vnd.android.package-archive',
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
