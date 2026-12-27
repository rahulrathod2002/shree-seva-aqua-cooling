import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SkeletonCard,
  TagPill,
} from '@/components/ui/primitives';
import {
  BookingStatusBadge,
  getBookingAccentColor,
} from '@/components/ui/StatusBadge';
import { Radius, Spacing, Typography } from '@/constants/theme';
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
  { key: 'EVENTS', label: 'Events' },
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
        pageSize: 30,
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
        pageSize: 30,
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
      contentStyle={{ paddingTop: Spacing.sm, paddingHorizontal: Spacing.md }}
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
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 4,
        }}>
        <Text style={[Typography.title, { color: colors.text }]}>Bookings</Text>
        <View
          style={{
            backgroundColor: colors.primaryContainer,
            paddingHorizontal: 9,
            paddingVertical: 3,
            borderRadius: Radius.pill,
          }}>
          <Text style={[Typography.micro, { color: colors.primary }]}>
            {filtered.length} shown
          </Text>
        </View>
      </View>

      <FormInput
        label=""
        placeholder="Search name, phone, ID, or date…"
        leftIcon="search-outline"
        value={search}
        onChangeText={setSearch}
        containerStyle={{ marginBottom: Spacing.sm, marginTop: -10 }}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: Spacing.sm }}
        contentContainerStyle={{ gap: 6, paddingRight: Spacing.sm }}>
        {STATUS_FILTERS.map((f) => {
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
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No Matching Bookings"
          message="Try a different status filter or search query."
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {filtered.map((bk) => {
            const accent = getBookingAccentColor(bk.status, colors);
            const jars = bk.actualJarsDelivered ?? bk.jars;
            const timeText = bk.deliveredAt
              ? `Del ${bk.deliveredTimeAMPM || formatTimeAMPM(bk.deliveredAt)}`
              : bk.bookedTimeAMPM || formatTimeAMPM(bk.createdAt);

            return (
              <Card
                key={bk.id}
                onPress={() =>
                  router.push({ pathname: '/(admin)/booking/[id]', params: { id: bk.id } })
                }
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderRadius: Radius.md,
                  borderLeftWidth: 3.5,
                  borderLeftColor: accent,
                  gap: 5,
                }}>
                {/* Row 1 */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, flexWrap: 'wrap' }}>
                    <Text style={[Typography.micro, { color: colors.textMuted, fontWeight: '700' }]}>
                      {bk.bookingNumber}
                    </Text>
                    {bk.isEventBooking ? <TagPill label="EVENT" tone="purple" /> : null}
                    {bk.needsRateConfirmation ? <TagPill label="RATE" tone="warning" /> : null}
                  </View>
                  <BookingStatusBadge status={bk.status} />
                </View>

                {/* Row 2 */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text numberOfLines={1} style={[Typography.bodyStrong, { color: colors.text, flex: 1 }]}>
                    {bk.customerName}{' '}
                    <Text style={{ color: colors.textSecondary, fontWeight: '500', fontSize: 12 }}>
                      · {jars}j · {bk.deliveryType}
                    </Text>
                  </Text>
                  <Text style={[Typography.subheading, { color: colors.primary, fontWeight: '800' }]}>
                    {formatINR(bk.finalTotalPaise ?? bk.orderTotalPaise)}
                  </Text>
                </View>

                {/* Row 3 */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <Text numberOfLines={1} style={[Typography.micro, { color: colors.textSecondary, flex: 1 }]}>
                    {bk.customerPhone} · {formatDateDisplay(bk.requiredDate)} · {timeText}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    {bk.status === 'DELIVERED' ? (
                      <TagPill
                        label={bk.ledgerSynced ? 'Finalized' : 'Verify'}
                        tone={bk.ledgerSynced ? 'success' : 'warning'}
                      />
                    ) : bk.assignedDeliveryBoyCode ? (
                      <TagPill label={bk.assignedDeliveryBoyCode} tone="info" />
                    ) : null}
                    <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                  </View>
                </View>
              </Card>
            );
          })}

          {hasMore ? (
            <PrimaryButton
              label="Load More Bookings"
              variant="secondary"
              size="sm"
              loading={loadingMore}
              onPress={loadMore}
            />
          ) : null}
        </View>
      )}
    </ScreenContainer>
  );
}
