import { router, useLocalSearchParams } from 'expo-router';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import {
  Card,
  Chip,
  EmptyState,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SkeletonCard,
} from '@/components/ui/primitives';
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getAllBookingsPage } from '@/services/firestoreRepo';
import type { BookingRecord, BookingStatus } from '@/types/models';
import { formatDateDisplay, formatTimeAMPM } from '@/utils/date';
import { formatINR } from '@/utils/money';

const STATUS_FILTERS: { key: BookingStatus | 'ALL' | 'EVENTS'; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'ASSIGNED', label: 'Assigned' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'EVENTS', label: 'Events/Bulk' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export default function AdminBookingsScreen() {
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ status?: string; event?: string }>();

  const initialFilter: BookingStatus | 'ALL' | 'EVENTS' =
    params.event === '1'
      ? 'EVENTS'
      : (params.status as BookingStatus) || 'ALL';

  const [filter, setFilter] = useState<BookingStatus | 'ALL' | 'EVENTS'>(initialFilter);
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<BookingRecord[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (params.event === '1') setFilter('EVENTS');
      else if (params.status) setFilter(params.status as BookingStatus);
    }, 0);
    return () => clearTimeout(timer);
  }, [params.event, params.status]);

  const loadFirst = useCallback(async (f: BookingStatus | 'ALL' | 'EVENTS') => {
    try {
      const page = await getAllBookingsPage({
        pageSize: 25,
        status: f === 'EVENTS' ? 'ALL' : f,
        eventOnly: f === 'EVENTS',
      });
      setItems(page.items);
      setLastDoc(page.lastDoc);
      setHasMore(page.hasMore);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      void loadFirst(filter);
    }, 0);
    return () => clearTimeout(timer);
  }, [filter, loadFirst]);

  const loadMore = async () => {
    if (!lastDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await getAllBookingsPage({
        pageSize: 25,
        lastDoc,
        status: filter === 'EVENTS' ? 'ALL' : filter,
        eventOnly: filter === 'EVENTS',
      });
      setItems((prev) => [...prev, ...page.items]);
      setLastDoc(page.lastDoc);
      setHasMore(page.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (b) =>
        b.customerName.toLowerCase().includes(q) ||
        b.customerPhone.toLowerCase().includes(q) ||
        b.bookingNumber.toLowerCase().includes(q) ||
        b.requiredDate.includes(q),
    );
  }, [items, search]);

  return (
    <ScreenContainer
      contentStyle={{ paddingTop: Spacing.md }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadFirst(filter);
          }}
          tintColor={colors.primary}
        />
      }>
      <Text style={[Typography.title, { color: colors.text, marginBottom: Spacing.sm }]}>
        Manage Bookings
      </Text>

      <FormInput
        label=""
        placeholder="Search name, phone, booking ID, or date…"
        leftIcon="search-outline"
        value={search}
        onChangeText={setSearch}
        containerStyle={{ marginBottom: Spacing.sm }}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: Spacing.md }}
        contentContainerStyle={{ gap: Spacing.sm }}>
        {STATUS_FILTERS.map((f) => (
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
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No Matching Bookings"
          message="Try a different status filter or search query."
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {filtered.map((bk) => (
            <Card
              key={bk.id}
              onPress={() =>
                router.push({ pathname: '/(admin)/booking/[id]', params: { id: bk.id } })
              }
              style={{ padding: Spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[Typography.micro, { color: colors.textMuted }]}>
                  {bk.bookingNumber}
                  {bk.isEventBooking ? ' · EVENT' : ''}
                  {bk.needsRateConfirmation ? ' · RATE CHECK' : ''}
                </Text>
                <BookingStatusBadge status={bk.status} />
              </View>
              <Text style={[Typography.bodyStrong, { color: colors.text, marginTop: 4 }]}>
                {bk.customerName} · {bk.actualJarsDelivered ?? bk.jars} jar(s)
              </Text>
              <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                {bk.customerPhone} · {formatDateDisplay(bk.requiredDate)} · Booked{' '}
                {bk.bookedTimeAMPM || formatTimeAMPM(bk.createdAt)}
                {bk.deliveredAt
                  ? ` · Delivered ${bk.deliveredTimeAMPM || formatTimeAMPM(bk.deliveredAt)}`
                  : ''}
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
                <Text
                  style={[
                    Typography.micro,
                    {
                      color:
                        bk.status === 'DELIVERED' && !bk.ledgerSynced
                          ? colors.warning
                          : colors.textMuted,
                    },
                  ]}>
                  {bk.status === 'DELIVERED'
                    ? bk.ledgerSynced
                      ? 'Ledger Finalized'
                      : 'Needs Finalization'
                    : bk.assignedDeliveryBoyName
                      ? `Assigned: ${bk.assignedDeliveryBoyName}`
                      : bk.deliveryType}
                </Text>
                <Text style={[Typography.bodyStrong, { color: colors.primary }]}>
                  {formatINR(bk.finalTotalPaise ?? bk.orderTotalPaise)}
                </Text>
              </View>
            </Card>
          ))}

          {hasMore ? (
            <PrimaryButton
              label="Load More Bookings"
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
