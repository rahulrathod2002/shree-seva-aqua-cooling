import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';

import { PromoCarousel } from '@/components/PromoCarousel';
import {
  Card,
  ScreenContainer,
  SectionHeader,
  SkeletonCard,
  ThemeToggleButton,
} from '@/components/ui/primitives';
import { DEFAULT_BANNERS } from '@/constants/business';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { computeAdminDashboardStats } from '@/services/firestoreRepo';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';
import type { DashboardStats } from '@/types/models';
import { formatINR } from '@/utils/money';

export default function AdminDashboardScreen() {
  const { colors, isDark } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);
  const banners = useAppConfigStore((s) => s.banners);
  const carouselBanners = banners.length > 0 ? banners : DEFAULT_BANNERS;

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await computeAdminDashboardStats();
      setStats(s);
    } catch {
      // Transient offline
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const kpis: {
    label: string;
    value: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    bg: string;
    onPress?: () => void;
  }[] = [
    {
      label: 'Pending Bookings',
      value: String(stats?.pendingBookings ?? 0),
      icon: 'time-outline',
      color: colors.warning,
      bg: colors.warningBg,
      onPress: () => router.push({ pathname: '/(admin)/bookings', params: { status: 'PENDING' } }),
    },
    {
      label: "Today's Bookings",
      value: String(stats?.todayBookingsCount ?? 0),
      icon: 'calendar-outline',
      color: colors.primary,
      bg: colors.primaryContainer,
      onPress: () => router.push('/(admin)/bookings'),
    },
    {
      label: 'Active / Confirmed',
      value: String(stats?.confirmedBookings ?? 0),
      icon: 'checkmark-circle-outline',
      color: colors.info,
      bg: colors.infoBg,
      onPress: () => router.push({ pathname: '/(admin)/bookings', params: { status: 'CONFIRMED' } }),
    },
    {
      label: "Today's Deliveries",
      value: String(stats?.todayDeliveriesCount ?? 0),
      icon: 'bicycle-outline',
      color: colors.accent,
      bg: colors.accentContainer,
    },
    {
      label: 'Completed Total',
      value: String(stats?.completedDeliveriesTotal ?? 0),
      icon: 'checkmark-done-outline',
      color: colors.success,
      bg: colors.successBg,
    },
    {
      label: 'Cancelled',
      value: String(stats?.cancelledBookingsTotal ?? 0),
      icon: 'close-circle-outline',
      color: colors.danger,
      bg: colors.dangerBg,
    },
    {
      label: 'Total Jars Delivered',
      value: String(stats?.totalJarsDelivered ?? 0),
      icon: 'water-outline',
      color: colors.primary,
      bg: colors.primaryContainer,
    },
    {
      label: 'Extra Sales Today',
      value: String(stats?.todayDirectSalesCount ?? 0),
      icon: 'bag-add-outline',
      color: colors.success,
      bg: colors.successBg,
      onPress: () => router.push('/(admin)/extra-sales' as never),
    },
    {
      label: 'Active Partners',
      value: String(stats?.activeDeliveryBoys ?? 0),
      icon: 'people-outline',
      color: colors.purple,
      bg: colors.purpleBg,
      onPress: () => router.push('/(admin)/delivery-boys'),
    },
  ];

  return (
    <ScreenContainer
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          tintColor={colors.primary}
        />
      }>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: Spacing.sm,
          marginBottom: Spacing.md,
        }}>
        <View style={{ flex: 1 }}>
          <Text style={[Typography.micro, { color: colors.primary, fontWeight: '800' }]}>
            ADMIN CONSOLE
          </Text>
          <Text style={[Typography.title, { color: colors.text }]}>
            {profile?.name || 'Administrator'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
          <Pressable
            onPress={() => router.push('/shared/notifications')}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: colors.surfaceMuted,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: colors.border,
            }}>
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
          </Pressable>
          <ThemeToggleButton />
        </View>
      </View>

      {/* Promotional Carousel with Shree Seva Aqua Cooling Banner right above Pending Balances */}
      <PromoCarousel
        banners={carouselBanners}
        onBannerPress={() => router.push('/(admin)/banners')}
      />

      <LinearGradient
        colors={isDark ? ['#0C3550', '#0A253A'] : ['#0369A1', '#0284C7']}
        style={{ borderRadius: Radius.xl, padding: Spacing.lg, marginBottom: Spacing.md }}>
        <Text style={[Typography.caption, { color: 'rgba(255,255,255,0.85)' }]}>
          Total Pending Customer Balances
        </Text>
        <Text style={[Typography.display, { color: '#FFFFFF', marginTop: 2 }]}>
          {formatINR(stats?.totalPendingBalancePaise ?? 0)}
        </Text>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginTop: Spacing.md,
            paddingTop: Spacing.sm,
            borderTopWidth: 1,
            borderTopColor: 'rgba(255,255,255,0.2)',
          }}>
          <View>
            <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.75)' }]}>
              TODAY REVENUE
            </Text>
            <Text style={[Typography.bodyStrong, { color: '#FFFFFF' }]}>
              {formatINR(stats?.todayRevenuePaise ?? 0)}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.75)' }]}>
              TOTAL RECEIVED
            </Text>
            <Text style={[Typography.bodyStrong, { color: '#FFFFFF' }]}>
              {formatINR(stats?.totalPaidPaise ?? 0)}
            </Text>
          </View>
        </View>
      </LinearGradient>

      <SectionHeader title="Business Snapshot" />
      {loading ? (
        <SkeletonCard height={180} />
      ) : (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            rowGap: Spacing.sm,
          }}>
          {kpis.map((k) => (
            <Card key={k.label} onPress={k.onPress} style={{ width: '48.5%', padding: Spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: Radius.sm,
                    backgroundColor: k.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Ionicons name={k.icon} size={18} color={k.color} />
                </View>
                <Text style={[Typography.title, { color: colors.text }]}>{k.value}</Text>
              </View>
              <Text style={[Typography.micro, { color: colors.textSecondary, marginTop: Spacing.sm }]}>
                {k.label}
              </Text>
            </Card>
          ))}
        </View>
      )}

      <SectionHeader title="Quick Management" />
      <View style={{ gap: Spacing.sm }}>
        {[
          { label: 'Extra / Walk-in Bottle Sales', icon: 'bag-add-outline' as const, path: '/(admin)/extra-sales' },
          { label: 'Event & Bulk Bookings', icon: 'sparkles-outline' as const, path: '/(admin)/bookings?event=1' },
          { label: 'Modification & Complaints', icon: 'chatbox-ellipses-outline' as const, path: '/(admin)/requests' },
          { label: 'Pricing Configuration', icon: 'pricetag-outline' as const, path: '/(admin)/pricing' },
          { label: 'Daily Availability & Capacity', icon: 'calendar-number-outline' as const, path: '/(admin)/availability' },
        ].map((item) => (
          <Card
            key={item.label}
            onPress={() => router.push(item.path as never)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md }}>
            <Ionicons name={item.icon} size={22} color={colors.primary} />
            <Text style={[Typography.bodyStrong, { color: colors.text, flex: 1 }]}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        ))}
      </View>
    </ScreenContainer>
  );
}
