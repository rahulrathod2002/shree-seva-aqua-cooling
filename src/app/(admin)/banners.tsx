import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';

import {
  Card,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui/primitives';
import { DEFAULT_BANNERS } from '@/constants/business';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  deleteBannerAdmin,
  getAllBannersAdmin,
  saveBannerAdmin,
} from '@/services/firestoreRepo';
import { useAppConfigStore } from '@/stores/appConfigStore';
import type { BannerRecord } from '@/types/models';

export default function AdminBannersScreen() {
  const { colors } = useAppTheme();
  const setLocalBanners = useAppConfigStore((s) => s.setLocalBanners);

  const [banners, setBanners] = useState<BannerRecord[]>([]);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [ctaLabel, setCtaLabel] = useState('आता बुक करा');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const list = await getAllBannersAdmin();
    setBanners(list);
    await setLocalBanners(list);
  }, [setLocalBanners]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleSeedDefaults = async () => {
    setBusy(true);
    try {
      for (const b of DEFAULT_BANNERS) {
        await saveBannerAdmin({ ...b, updatedAt: Date.now() });
      }
      await load();
      Alert.alert('Seeded', '5 default promotional banners added to Firestore.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async () => {
    if (title.trim().length < 3 || subtitle.trim().length < 3) {
      Alert.alert('Invalid Banner', 'Enter a title and subtitle.');
      return;
    }
    if (imageUrl.trim() && !imageUrl.trim().startsWith('https://')) {
      Alert.alert('Invalid URL', 'Banner image URL must start with https://');
      return;
    }
    setBusy(true);
    try {
      const id = `banner_${Date.now()}`;
      await saveBannerAdmin({
        id,
        title: title.trim(),
        subtitle: subtitle.trim(),
        ctaLabel: ctaLabel.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        localAssetKey: 'pure',
        sortOrder: Math.max(1, Number.parseInt(sortOrder, 10) || banners.length + 1),
        active: true,
        updatedAt: Date.now(),
      });
      setTitle('');
      setSubtitle('');
      setImageUrl('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card style={{ marginBottom: Spacing.md }}>
        <Text style={[Typography.heading, { color: colors.text, marginBottom: Spacing.sm }]}>
          Add Promotional Banner
        </Text>
        <FormInput label="Title *" value={title} onChangeText={setTitle} />
        <FormInput label="Subtitle *" value={subtitle} onChangeText={setSubtitle} />
        <FormInput label="Button Label" value={ctaLabel} onChangeText={setCtaLabel} />
        <FormInput
          label="HTTPS Image URL (optional — uses bundled aqua art if blank)"
          value={imageUrl}
          onChangeText={setImageUrl}
          autoCapitalize="none"
        />
        <FormInput
          label="Sort Order"
          keyboardType="number-pad"
          value={sortOrder}
          onChangeText={setSortOrder}
        />
        <View style={{ gap: Spacing.sm }}>
          <PrimaryButton label="Add Banner" loading={busy} onPress={handleAdd} />
          {banners.length === 0 ? (
            <PrimaryButton
              label="Load 5 Default Banners"
              variant="secondary"
              loading={busy}
              onPress={handleSeedDefaults}
            />
          ) : null}
        </View>
      </Card>

      <SectionHeader title={`Banners (${banners.length})`} />
      <View style={{ gap: Spacing.sm }}>
        {banners.map((b) => (
          <Card key={b.id} style={{ padding: Spacing.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1, paddingRight: Spacing.sm }}>
                <Text style={[Typography.bodyStrong, { color: colors.text }]}>{b.title}</Text>
                <Text style={[Typography.caption, { color: colors.textSecondary }]}>{b.subtitle}</Text>
              </View>
              <Switch
                value={b.active}
                onValueChange={async (val) => {
                  await saveBannerAdmin({ ...b, active: val });
                  await load();
                }}
              />
            </View>
            <PrimaryButton
              label="Delete"
              variant="danger"
              size="sm"
              style={{ marginTop: Spacing.sm }}
              onPress={async () => {
                await deleteBannerAdmin(b.id);
                await load();
              }}
            />
          </Card>
        ))}
      </View>
    </ScreenContainer>
  );
}
