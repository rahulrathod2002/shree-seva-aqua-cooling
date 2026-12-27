import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, RefreshControl, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  MetaRow,
  PrimaryButton,
  ScreenContainer,
  SkeletonCard,
  TagPill,
  ThemeToggleButton,
} from '@/components/ui/primitives';
import {
  BookingStatusBadge,
  getBookingAccentColor,
} from '@/components/ui/StatusBadge';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getDeliveryBoyBookings } from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { BookingRecord } from '@/types/models';
import { formatDateDisplay, formatTimeAMPM } from '@/utils/date';
import { formatINR } from '@/utils/money';

export default function DeliveryAssignedScreen() {
  const { colors, isDark } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);
  const deliveryBoy = useAuthStore((s) => s.deliveryBoy);

  const [items, setItems] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const uid = profile?.uid;
  const load = useCallback(async () => {
    if (!uid) return;
    try {
      const list = await getDeliveryBoyBookings(uid, 40);
      setItems(list.filter((b) => b.status === 'ASSIGNED' || b.status === 'OUT_FOR_DELIVERY'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [uid]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const totalJarsToCarry = items.reduce((sum, b) => sum + (b.jars || 0), 0);
  const totalExpectedPaise = items.reduce((sum, b) => sum + (b.orderTotalPaise || 0), 0);

  return (
    <ScreenContainer
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void load();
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
          <Text
            style={[
              Typography.micro,
              { color: colors.primary, fontWeight: '800', letterSpacing: 0.6 },
            ]}>
            {deliveryBoy?.code || 'DELIVERY PARTNER'}
          </Text>
          <Text style={[Typography.title, { color: colors.text }]}>
            {profile?.name || 'Deliveries'}
          </Text>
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

      {/* Active Shift Summary Banner */}
      <LinearGradient
        colors={isDark ? ['#0C3550', '#0A253A'] : ['#0369A1', '#0284C7']}
        style={{
          borderRadius: Radius.xl,
          padding: Spacing.lg,
          marginBottom: Spacing.md,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}>
        <View>
          <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.78)' }]}>ACTIVE ORDERS</Text>
          <Text style={[Typography.display, { color: '#FFFFFF' }]}>{items.length}</Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.78)' }]}>JARS TO CARRY</Text>
          <Text style={[Typography.display, { color: '#FFFFFF' }]}>{totalJarsToCarry}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.78)' }]}>EST. VALUE</Text>
          <Text style={[Typography.heading, { color: '#FFFFFF', marginTop: 8 }]}>
            {formatINR(totalExpectedPaise)}
          </Text>
        </View>
      </LinearGradient>

      {loading ? (
        <View style={{ gap: Spacing.xs }}>
          <SkeletonCard height={138} />
          <SkeletonCard height={138} />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="bicycle-outline"
          title="No Active Deliveries"
          message="Assigned water jar deliveries from the admin will appear here. Use the Extra Sale tab to log walk-in bottle sales."
          actionLabel="Record Extra Sale"
          onAction={() => router.push('/(delivery)/extra-sale')}
        />
      ) : (
        <View style={{ gap: Spacing.md }}>
          {items.map((bk) => {
            const accent = getBookingAccentColor(bk.status, colors);
            return (
              <Card
                key={bk.id}
                onPress={() =>
                  router.push({ pathname: '/(delivery)/delivery/[id]', params: { id: bk.id } })
                }
                style={{
                  padding: Spacing.md,
                  borderLeftWidth: 4,
                  borderLeftColor: accent,
                  gap: Spacing.sm,
                }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' }}>
                    <Text style={[Typography.micro, { color: colors.textMuted, fontWeight: '700' }]}>
                      {bk.bookingNumber}
                    </Text>
                    {bk.deliveryType === 'URGENT' ? <TagPill label="URGENT" tone="warning" /> : null}
                  </View>
                  <BookingStatusBadge status={bk.status} />
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.heading, { color: colors.text }]}>
                      {bk.customerName}
                    </Text>
                    <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                      {bk.jars} {bk.jars === 1 ? 'jar' : 'jars'} ·{' '}
                      {bk.deliveryType === 'URGENT' && bk.urgentWindow
                        ? bk.urgentWindow
                        : bk.preferredTimeSlot}
                    </Text>
                  </View>
                  <Text style={[Typography.heading, { color: colors.primary }]}>
                    {formatINR(bk.orderTotalPaise)}
                  </Text>
                </View>

                <View style={{ gap: 4 }}>
                  <MetaRow icon="location-outline" tone="default" numberOfLines={2} text={bk.deliveryAddress} />
                  <MetaRow
                    icon="time-outline"
                    text={`${formatDateDisplay(bk.requiredDate)} · Booked ${bk.bookedTimeAMPM || formatTimeAMPM(bk.createdAt)}`}
                  />
                </View>

                <View style={{ flexDirection: 'row', gap: Spacing.sm, paddingTop: Spacing.xs }}>
                  <PrimaryButton
                    label="Call"
                    variant="success"
                    size="sm"
                    icon="call-outline"
                    onPress={() => Linking.openURL(`tel:${bk.customerPhone.replace(/\s+/g, '')}`)}
                    style={{ flex: 1 }}
                  />
                  <PrimaryButton
                    label="Update Status"
                    variant="secondary"
                    size="sm"
                    icon="arrow-forward-circle-outline"
                    onPress={() =>
                      router.push({ pathname: '/(delivery)/delivery/[id]', params: { id: bk.id } })
                    }
                    style={{ flex: 1.4 }}
                  />
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}
