import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import {
  Card,
  Chip,
  EmptyState,
  MetaRow,
  PageHeader,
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
            void fetchFirst(filter);
          }}
          tintColor={colors.primary}
        />
      }>
      <PageHeader
        eyebrow="Order History"
        title="My Bookings"
        subtitle={
          loading
            ? 'Loading your orders…'
            : `${items.length} order${items.length === 1 ? '' : 's'} shown`
        }
        rightSlot={
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(customer)/book')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: colors.primary,
              paddingHorizontal: 14,
              paddingVertical: 9,
              borderRadius: Radius.pill,
            }}>
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={[Typography.caption, { color: '#FFFFFF', fontWeight: '700' }]}>
              Book
            </Text>
          </Pressable>
        }
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: Spacing.md }}
        contentContainerStyle={{ gap: Spacing.sm, paddingRight: Spacing.md }}>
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
        <View style={{ gap: Spacing.xs }}>
          <SkeletonCard height={124} />
          <SkeletonCard height={124} />
          <SkeletonCard height={124} />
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
        <View style={{ gap: Spacing.md }}>
          {items.map((bk) => {
            const accent = getBookingAccentColor(bk.status, colors);
            const jars = bk.actualJarsDelivered ?? bk.jars;
            return (
              <Card
                key={bk.id}
                onPress={() =>
                  router.push({ pathname: '/(customer)/booking/[id]', params: { id: bk.id } })
                }
                style={{
                  padding: Spacing.md,
                  borderLeftWidth: 4,
                  borderLeftColor: accent,
                  gap: Spacing.sm,
                }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1 }}>
                    <Text style={[Typography.micro, { color: colors.textMuted, fontWeight: '700' }]}>
                      {bk.bookingNumber}
                    </Text>
                    {bk.isEventBooking ? <TagPill label="EVENT" tone="purple" /> : null}
                    {bk.deliveryType === 'URGENT' ? <TagPill label="URGENT" tone="warning" /> : null}
                  </View>
                  <BookingStatusBadge status={bk.status} />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: Radius.md,
                      backgroundColor: colors.primaryContainer,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Ionicons name="water" size={22} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.heading, { color: colors.text }]}>
                      {jars} {jars === 1 ? 'Jar' : 'Jars'}
                    </Text>
                    <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                      {DELIVERY_TYPE_LABELS[bk.deliveryType]}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[Typography.heading, { color: colors.primary }]}>
                      {formatINR(bk.finalTotalPaise ?? bk.orderTotalPaise)}
                    </Text>
                    <Text style={[Typography.micro, { color: colors.textMuted }]}>
                      {bk.status === 'DELIVERED' ? 'Final' : 'Estimated'}
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 5, paddingTop: Spacing.xs }}>
                  <MetaRow
                    icon="calendar-outline"
                    text={`${formatDateDisplay(bk.requiredDate)} · ${bk.preferredTimeSlot}`}
                  />
                  <MetaRow
                    icon="time-outline"
                    text={
                      bk.deliveredAt
                        ? `Booked ${bk.bookedTimeAMPM || formatTimeAMPM(bk.createdAt)} · Delivered ${bk.deliveredTimeAMPM || formatTimeAMPM(bk.deliveredAt)}`
                        : `Booked at ${bk.bookedTimeAMPM || formatTimeAMPM(bk.createdAt)}`
                    }
                  />
                  <MetaRow icon="location-outline" text={bk.deliveryAddress} />
                </View>

                {bk.needsRateConfirmation ? (
                  <View
                    style={{
                      paddingTop: Spacing.xs,
                      borderTopWidth: 1,
                      borderTopColor: colors.divider,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}>
                    <TagPill label="Rate pending admin check" tone="warning" />
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </View>
                ) : (
                  <View
                    style={{
                      paddingTop: Spacing.xs,
                      borderTopWidth: 1,
                      borderTopColor: colors.divider,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}>
                    <Text style={[Typography.micro, { color: colors.textMuted }]}>
                      Tap to view details & status timeline
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </View>
                )}
              </Card>
            );
          })}

          {hasMore ? (
            <PrimaryButton
              label="Load Older Bookings"
              variant="secondary"
              loading={loadingMore}
              onPress={loadMore}
            />
          ) : null}
        </View>
      )}
    </ScreenContainer>
  );
}
