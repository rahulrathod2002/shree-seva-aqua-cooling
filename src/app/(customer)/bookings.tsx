import { router } from 'expo-router';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import {
  Card,
  Chip,
  EmptyState,
  PrimaryButton,
  ScreenContainer,
  SkeletonCard,
} from '@/components/ui/primitives';
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { DELIVERY_TYPE_LABELS } from '@/constants/business';
import { Spacing, Typography } from '@/constants/theme';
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
        const page = await getCustomerBookingsPage(uid, 15, null, activeFilter);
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
      const page = await getCustomerBookingsPage(profile.uid, 15, lastDoc, filter);
      setItems((prev) => [...prev, ...page.items]);
      setLastDoc(page.lastDoc);
      setHasMore(page.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <ScreenContainer
      contentStyle={{ paddingTop: Spacing.md }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchFirst(filter);
          }}
          tintColor={colors.primary}
        />
      }>
      <Text style={[Typography.title, { color: colors.text, marginBottom: Spacing.sm }]}>
        My Bookings
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: Spacing.md }}
        contentContainerStyle={{ gap: Spacing.sm }}>
        {FILTERS.map((f) => (
          <Chip
            key={f.key}
            label={f.label}
            selected={filter === f.key}
            onPress={() => setFilter(f.key)}
          />
        ))}
      </ScrollView>

      {loading ? (
        <>
          <SkeletonCard height={106} />
          <SkeletonCard height={106} />
          <SkeletonCard height={106} />
        </>
      ) : items.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No Bookings Found"
          message={
            filter === 'ALL'
              ? 'You have not placed any water jar bookings yet.'
              : `No ${filter.toLowerCase()} bookings right now.`
          }
          actionLabel="Book Water Now"
          onAction={() => router.push('/(customer)/book')}
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {items.map((bk) => (
            <Card
              key={bk.id}
              onPress={() =>
                router.push({ pathname: '/(customer)/booking/[id]', params: { id: bk.id } })
              }>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                }}>
                <Text style={[Typography.micro, { color: colors.textMuted }]}>
                  {bk.bookingNumber}
                  {bk.isEventBooking ? ' · EVENT' : ''}
                </Text>
                <BookingStatusBadge status={bk.status} />
              </View>
              <Text style={[Typography.bodyStrong, { color: colors.text }]}>
                {bk.actualJarsDelivered ?? bk.jars} jar(s) · {DELIVERY_TYPE_LABELS[bk.deliveryType]}
              </Text>
              <Text
                numberOfLines={1}
                style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                {formatDateDisplay(bk.requiredDate)} · {bk.preferredTimeSlot} · Booked{' '}
                {bk.bookedTimeAMPM || formatTimeAMPM(bk.createdAt)}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: Spacing.sm,
                  paddingTop: Spacing.sm,
                  borderTopWidth: 1,
                  borderTopColor: colors.divider,
                }}>
                <Text style={[Typography.micro, { color: colors.textMuted }]}>
                  {bk.needsRateConfirmation ? 'Rate pending admin check' : 'Estimated / Final'}
                </Text>
                <Text style={[Typography.bodyStrong, { color: colors.primary }]}>
                  {formatINR(bk.finalTotalPaise ?? bk.orderTotalPaise)}
                </Text>
              </View>
            </Card>
          ))}

          {hasMore ? (
            <PrimaryButton
              label="Load Older Bookings"
              variant="secondary"
              loading={loadingMore}
              onPress={loadMore}
              style={{ marginTop: Spacing.sm }}
            />
          ) : null}
        </View>
      )}
    </ScreenContainer>
  );
}
