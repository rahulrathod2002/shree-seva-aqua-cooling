import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import {
  Card,
  Chip,
  EmptyState,
  FormInput,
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
    params.event === '1' ? 'EVENTS' : (params.status as BookingStatus) || 'ALL';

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
            void loadFirst(filter);
          }}
          tintColor={colors.primary}
        />
      }>
      <PageHeader
        eyebrow="Operations"
        title="Manage Bookings"
        subtitle={
          loading
            ? 'Fetching bookings…'
            : `${filtered.length} result${filtered.length === 1 ? '' : 's'}${filter !== 'ALL' ? ` · ${filter}` : ''}`
        }
      />

      <FormInput
        label=""
        placeholder="Search name, phone, booking ID, or date…"
        leftIcon="search-outline"
        value={search}
        onChangeText={setSearch}
        containerStyle={{ marginBottom: Spacing.sm, marginTop: -8 }}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: Spacing.md }}
        contentContainerStyle={{ gap: Spacing.sm, paddingRight: Spacing.md }}>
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
        <View style={{ gap: Spacing.xs }}>
          <SkeletonCard height={126} />
          <SkeletonCard height={126} />
          <SkeletonCard height={126} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No Matching Bookings"
          message="Try a different status filter or search query."
        />
      ) : (
        <View style={{ gap: Spacing.md }}>
          {filtered.map((bk) => {
            const accent = getBookingAccentColor(bk.status, colors);
            const jars = bk.actualJarsDelivered ?? bk.jars;
            return (
              <Card
                key={bk.id}
                onPress={() =>
                  router.push({ pathname: '/(admin)/booking/[id]', params: { id: bk.id } })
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
                    {bk.needsRateConfirmation ? <TagPill label="RATE CHECK" tone="warning" /> : null}
                  </View>
                  <BookingStatusBadge status={bk.status} />
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: Spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.heading, { color: colors.text }]}>
                      {bk.customerName}
                    </Text>
                    <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                      {jars} {jars === 1 ? 'jar' : 'jars'} · {bk.deliveryType}
                    </Text>
                  </View>
                  <Text style={[Typography.heading, { color: colors.primary }]}>
                    {formatINR(bk.finalTotalPaise ?? bk.orderTotalPaise)}
                  </Text>
                </View>

                <View style={{ gap: 4 }}>
                  <MetaRow icon="call-outline" text={bk.customerPhone} />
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
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: Spacing.xs,
                    borderTopWidth: 1,
                    borderTopColor: colors.divider,
                  }}>
                  {bk.status === 'DELIVERED' ? (
                    <TagPill
                      label={bk.ledgerSynced ? 'Ledger Finalized' : 'Needs Finalization'}
                      tone={bk.ledgerSynced ? 'success' : 'warning'}
                    />
                  ) : bk.assignedDeliveryBoyName ? (
                    <TagPill label={`Partner: ${bk.assignedDeliveryBoyName}`} tone="info" />
                  ) : (
                    <TagPill label="Unassigned" tone="neutral" />
                  )}
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </View>
              </Card>
            );
          })}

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
