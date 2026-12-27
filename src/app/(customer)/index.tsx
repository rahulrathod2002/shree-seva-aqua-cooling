import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';

import { PromoCarousel } from '@/components/PromoCarousel';
import {
  BannerNotice,
  Card,
  ScreenContainer,
  SectionHeader,
  ThemeToggleButton,
} from '@/components/ui/primitives';
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getCustomerBookingsPage } from '@/services/firestoreRepo';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';
import type { BookingRecord } from '@/types/models';
import { formatDateDisplay, getGreeting } from '@/utils/date';
import { formatINR } from '@/utils/money';

export default function CustomerHomeScreen() {
  const { colors, isDark } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);
  const customer = useAuthStore((s) => s.customer);
  const refreshCustomer = useAuthStore((s) => s.refreshCustomer);
  const settings = useAppConfigStore((s) => s.settings);
  const banners = useAppConfigStore((s) => s.banners);
  const loadConfig = useAppConfigStore((s) => s.loadConfig);

  const [recentBooking, setRecentBooking] = useState<BookingRecord | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const uid = profile?.uid;
  const loadLatest = useCallback(async () => {
    if (!uid) return;
    try {
      const page = await getCustomerBookingsPage(uid, 1);
      setRecentBooking(page.items[0] || null);
    } catch {
      // Offline — non-fatal
    }
  }, [uid]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLatest();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadLatest]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshCustomer(), loadConfig(true), loadLatest()]);
    setRefreshing(false);
  };

  const balancePaise = customer?.balancePaise ?? 0;
  const totalPaidPaise = customer?.totalPaidPaise ?? 0;
  const firstName = (profile?.name || 'Customer').split(' ')[0];

  const quickCards: {
    label: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    bg: string;
    onPress: () => void;
  }[] = [
    {
      label: 'Book Water',
      subtitle: 'Regular or urgent jars',
      icon: 'water',
      color: colors.primary,
      bg: colors.primaryContainer,
      onPress: () => router.push('/(customer)/book'),
    },
    {
      label: 'Event Supply',
      subtitle: '24h advance booking',
      icon: 'calendar',
      color: colors.purple,
      bg: colors.purpleBg,
      onPress: () => router.push({ pathname: '/(customer)/book', params: { event: '1' } }),
    },
    {
      label: 'My Bookings',
      subtitle: 'Track & manage orders',
      icon: 'receipt',
      color: colors.accent,
      bg: colors.accentContainer,
      onPress: () => router.push('/(customer)/bookings'),
    },
    {
      label: 'Delivery History',
      subtitle: `${customer?.totalJarsDelivered ?? 0} jars delivered`,
      icon: 'checkmark-done-circle',
      color: colors.success,
      bg: colors.successBg,
      onPress: () => router.push({ pathname: '/(customer)/balance', params: { tab: 'deliveries' } }),
    },
    {
      label: 'Total Paid',
      subtitle: formatINR(totalPaidPaise),
      icon: 'cash',
      color: colors.warning,
      bg: colors.warningBg,
      onPress: () => router.push({ pathname: '/(customer)/balance', params: { tab: 'payments' } }),
    },
    {
      label: 'Contact Us',
      subtitle: 'Call, WhatsApp & info',
      icon: 'call',
      color: colors.info,
      bg: colors.infoBg,
      onPress: () => router.push('/shared/contact'),
    },
  ];

  return (
    <ScreenContainer
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }>
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: Spacing.sm,
          paddingBottom: Spacing.md,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flex: 1 }}>
          <Image
            source={require('@/assets/images/brand/shree-emblem.png')}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF' }}
            contentFit="contain"
          />
          <View style={{ flex: 1 }}>
            <Text style={[Typography.micro, { color: colors.textMuted }]}>
              {getGreeting()}, {firstName}
            </Text>
            <Text numberOfLines={1} style={[Typography.subheading, { color: colors.text }]}>
              {settings.businessName}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
          <Pressable
            accessibilityLabel="Notifications"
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

      {!settings.serviceAvailable ? (
        <BannerNotice
          tone="danger"
          title="Service Temporarily Closed"
          message={
            settings.holidayNotice ||
            'Bookings are temporarily paused. Please check back soon or call us.'
          }
        />
      ) : settings.holidayNotice ? (
        <BannerNotice tone="warning" title="Notice" message={settings.holidayNotice} />
      ) : null}

      {/* Promotional 16:9 Carousel */}
      <PromoCarousel
        banners={banners}
        onBannerPress={(b) => {
          const isEvent =
            b.localAssetKey === 'events' ||
            b.localAssetKey === 'festival' ||
            /event|function|festival|कार्यक्रम|समारंभ|सण/i.test(b.title);
          router.push(
            isEvent
              ? { pathname: '/(customer)/book', params: { event: '1' } }
              : '/(customer)/book',
          );
        }}
      />

      {/* Single Consolidated Balance Card (clickable -> Ledger) */}
      <Pressable onPress={() => router.push('/(customer)/balance')}>
        <LinearGradient
          colors={
            balancePaise > 0
              ? isDark
                ? ['#0C3550', '#12466B']
                : ['#0369A1', '#0284C7']
              : isDark
                ? ['#064E3B', '#065F46']
                : ['#047857', '#059669']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: Radius.xl,
            padding: Spacing.lg,
            marginBottom: Spacing.md,
          }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={[Typography.caption, { color: 'rgba(255,255,255,0.85)' }]}>
                {balancePaise < 0 ? 'Advance Credit Balance' : 'Pending Amount'}
              </Text>
              <Text style={[Typography.display, { color: '#FFFFFF', marginTop: 2 }]}>
                {formatINR(Math.abs(balancePaise))}
              </Text>
            </View>
            <View
              style={{
                backgroundColor: 'rgba(255,255,255,0.18)',
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: Radius.pill,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
              }}>
              <Text style={[Typography.micro, { color: '#FFFFFF' }]}>View Ledger</Text>
              <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              marginTop: Spacing.md,
              paddingTop: Spacing.sm,
              borderTopWidth: 1,
              borderTopColor: 'rgba(255,255,255,0.2)',
              justifyContent: 'space-between',
            }}>
            <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.9)' }]}>
              {customer?.totalDeliveries ?? 0} Deliveries · {customer?.totalJarsDelivered ?? 0} Jars
            </Text>
            <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.9)' }]}>
              Paid {formatINR(totalPaidPaise)}
            </Text>
          </View>
        </LinearGradient>
      </Pressable>

      {/* Latest Booking Status Snapshot */}
      {recentBooking ? (
        <Card
          onPress={() =>
            router.push({ pathname: '/(customer)/booking/[id]', params: { id: recentBooking.id } })
          }
          style={{ marginBottom: Spacing.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={[Typography.micro, { color: colors.textMuted }]}>
                LATEST BOOKING · {recentBooking.bookingNumber}
              </Text>
              <Text style={[Typography.bodyStrong, { color: colors.text, marginTop: 2 }]}>
                {recentBooking.jars} jar(s) · {formatDateDisplay(recentBooking.requiredDate)}
              </Text>
            </View>
            <BookingStatusBadge status={recentBooking.status} />
          </View>
        </Card>
      ) : null}

      {/* Dashboard Action Cards */}
      <SectionHeader title="Quick Actions" />
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          rowGap: Spacing.sm,
        }}>
        {quickCards.map((item) => (
          <Card
            key={item.label}
            onPress={item.onPress}
            style={{ width: '48.5%', padding: Spacing.md }}>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: Radius.md,
                backgroundColor: item.bg,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: Spacing.sm,
              }}>
              <Ionicons name={item.icon} size={22} color={item.color} />
            </View>
            <Text style={[Typography.bodyStrong, { color: colors.text }]}>{item.label}</Text>
            <Text numberOfLines={1} style={[Typography.micro, { color: colors.textSecondary, marginTop: 2 }]}>
              {item.subtitle}
            </Text>
          </Card>
        ))}
      </View>

      {/* Water Quality Highlight */}
      <SectionHeader
        title="Our Water Quality"
        actionLabel="Learn More"
        onAction={() => router.push('/shared/contact')}
      />
      <Card style={{ gap: Spacing.sm }}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'center' }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: colors.accentContainer,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="shield-checkmark" size={24} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[Typography.bodyStrong, { color: colors.text }]}>
              TDS Control Active
            </Text>
            <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
              Balanced mineral taste with dedicated TDS control. Ozonation does not reduce TDS;
              both Ozone Treatment and UV Purification are upcoming features.
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginTop: 2 }}>
          <View
            style={{
              backgroundColor: colors.successBg,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: Radius.pill,
            }}>
            <Text style={[Typography.micro, { color: colors.success }]}>TDS Control · Active</Text>
          </View>
          <View
            style={{
              backgroundColor: colors.warningBg,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: Radius.pill,
            }}>
            <Text style={[Typography.micro, { color: colors.warning }]}>
              Ozone Treatment · Upcoming
            </Text>
          </View>
          <View
            style={{
              backgroundColor: colors.warningBg,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: Radius.pill,
            }}>
            <Text style={[Typography.micro, { color: colors.warning }]}>
              UV Purification · Upcoming
            </Text>
          </View>
        </View>
      </Card>
    </ScreenContainer>
  );
}
