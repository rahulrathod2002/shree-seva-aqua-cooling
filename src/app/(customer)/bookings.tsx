import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  PrimaryButton,
  ScreenContainer,
  SkeletonCard,
  TagPill,
} from '@/components/ui/primitives';
import {
  BookingStatusBadge,
  getBookingAccentColor,
} from '@/components/ui/StatusBadge';
import { DELIVERY_TYPE_LABELS } from '@/constants/business';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getCustomerBookingsPage } from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { BookingRecord, BookingStatus } from '@/types/models';
import { formatDateDisplay, formatTimeAMPM } from '@/utils/date';
import { formatINR } from '@/utils/money';

const FILTERS: { key: BookingStatus | 'ALL'; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'ASSIGNED', label: 'Assigned' },
  { key: 'OUT_FOR_DELIVERY', label: 'On Way' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export default function MyBookingsScreen() {
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);

  const [filter, setFilter] = useState<BookingStatus | 'ALL'>('ALL');
  const [items, setItems] = useState<BookingRecord[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const uid = profile?.uid;
  const fetchFirst = useCallback(
    async (activeFilter: BookingStatus | 'ALL') => {
      if (!uid) return;
      try {
        const page = await getCustomerBookingsPage(uid, 20, null, activeFilter);
        setItems(page.items);
        setLastDoc(page.lastDoc);
        setHasMore(page.hasMore);
      } catch {
        // Offline / retry
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [uid],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      void fetchFirst(filter);
    }, 0);
    return () => clearTimeout(timer);
  }, [filter, fetchFirst]);

  const loadMore = async () => {
    if (!profile?.uid || !lastDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await getCustomerBookingsPage(profile.uid, 20, lastDoc, filter);
      setItems((prev) => [...prev, ...page.items]);
      setLastDoc(page.lastDoc);
      setHasMore(page.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <ScreenContainer
      contentStyle={{ paddingTop: Spacing.sm, paddingHorizontal: Spacing.md }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void fetchFirst(filter);
          }}
          tintColor={colors.primary}
        />
      }>
      {/* Compact Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: Spacing.sm,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
          <Text style={[Typography.title, { color: colors.text }]}>My Bookings</Text>
          {!loading ? (
            <View
              style={{
                backgroundColor: colors.primaryContainer,
                paddingHorizontal: 8,
                paddingVertical: 2,
                borderRadius: Radius.pill,
              }}>
              <Text style={[Typography.micro, { color: colors.primary }]}>{items.length}</Text>
            </View>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(customer)/book')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 3,
            backgroundColor: colors.primary,
            paddingHorizontal: 12,
            paddingVertical: 7,
            borderRadius: Radius.pill,
          }}>
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={[Typography.caption, { color: '#FFFFFF', fontWeight: '700' }]}>Book</Text>
        </Pressable>
      </View>

      {/* Compact Filter Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: Spacing.sm }}
        contentContainerStyle={{ gap: 6, paddingRight: Spacing.sm }}>
        {FILTERS.map((f) => {
          const selected = filter === f.key;
          return (
            <Pressable
              key={f.key}
              accessibilityRole="button"
              onPress={() => setFilter(f.key)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: Radius.pill,
                backgroundColor: selected ? colors.primary : colors.surface,
                borderWidth: 1,
                borderColor: selected ? colors.primary : colors.border,
              }}>
              <Text
                style={[
                  Typography.micro,
                  { color: selected ? '#FFFFFF' : colors.textSecondary, fontWeight: '700' },
                ]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={{ gap: 2 }}>
          <SkeletonCard height={78} />
          <SkeletonCard height={78} />
          <SkeletonCard height={78} />
          <SkeletonCard height={78} />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No Bookings Found"
          message={
            filter === 'ALL'
              ? 'You have not placed any water jar bookings yet.'
              : `No ${filter.toLowerCase().replace('_', ' ')} bookings right now.`
          }
          actionLabel="Book Water Now"
          onAction={() => router.push('/(customer)/book')}
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {items.map((bk) => {
            const accent = getBookingAccentColor(bk.status, colors);
            const jars = bk.actualJarsDelivered ?? bk.jars;
            const timeText = bk.deliveredAt
              ? `Del ${bk.deliveredTimeAMPM || formatTimeAMPM(bk.deliveredAt)}`
              : bk.bookedTimeAMPM || formatTimeAMPM(bk.createdAt);

            return (
              <Card
                key={bk.id}
                onPress={() =>
                  router.push({ pathname: '/(customer)/booking/[id]', params: { id: bk.id } })
                }
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderRadius: Radius.md,
                  borderLeftWidth: 3.5,
                  borderLeftColor: accent,
                  gap: 6,
                }}>
                {/* Row 1: ID + Badges + Status */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, flexWrap: 'wrap' }}>
                    <Text style={[Typography.micro, { color: colors.textMuted, fontWeight: '700' }]}>
                      {bk.bookingNumber}
                    </Text>
                    {bk.isEventBooking ? <TagPill label="EVENT" tone="purple" /> : null}
                    {bk.deliveryType === 'URGENT' ? <TagPill label="URGENT" tone="warning" /> : null}
                  </View>
                  <BookingStatusBadge status={bk.status} />
                </View>

                {/* Row 2: Jars + Type + Total */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: Radius.sm,
                      backgroundColor: colors.primaryContainer,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Ionicons name="water" size={16} color={colors.primary} />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[Typography.bodyStrong, { color: colors.text, flex: 1 }]}>
                    {jars} {jars === 1 ? 'Jar' : 'Jars'}{' '}
                    <Text style={{ color: colors.textSecondary, fontWeight: '500', fontSize: 12 }}>
                      · {DELIVERY_TYPE_LABELS[bk.deliveryType]}
                    </Text>
                  </Text>
                  <Text style={[Typography.subheading, { color: colors.primary, fontWeight: '800' }]}>
                    {formatINR(bk.finalTotalPaise ?? bk.orderTotalPaise)}
                  </Text>
                </View>

                {/* Row 3: Compact Date / Time / Chevron */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                  }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 }}>
                    <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
                    <Text numberOfLines={1} style={[Typography.micro, { color: colors.textSecondary }]}>
                      {formatDateDisplay(bk.requiredDate)} ·{' '}
                      {bk.deliveryType === 'URGENT' && bk.urgentWindow
                        ? bk.urgentWindow
                        : bk.preferredTimeSlot}{' '}
                      · {timeText}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    {bk.needsRateConfirmation ? <TagPill label="Rate Check" tone="warning" /> : null}
                    <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                  </View>
                </View>
              </Card>
            );
          })}

          {hasMore ? (
            <PrimaryButton
              label="Load Older Bookings"
              variant="secondary"
              size="sm"
              loading={loadingMore}
              onPress={loadMore}
              style={{ marginTop: 4 }}
            />
          ) : null}
        </View>
      )}
    </ScreenContainer>
  );
}
