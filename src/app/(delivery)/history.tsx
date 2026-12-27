import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  MetaRow,
  PageHeader,
  ScreenContainer,
  SkeletonCard,
  TagPill,
} from '@/components/ui/primitives';
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getDeliveryBoyBookings } from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { BookingRecord } from '@/types/models';
import { formatDateTimeDisplay, formatTimeAMPM } from '@/utils/date';
import { formatINR } from '@/utils/money';

export default function DeliveryHistoryScreen() {
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);

  const [items, setItems] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const uid = profile?.uid;
  const load = useCallback(async () => {
    if (!uid) return;
    try {
      const list = await getDeliveryBoyBookings(uid, 40);
      setItems(list.filter((b) => b.status === 'DELIVERED'));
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

  return (
    <ScreenContainer
      contentStyle={{ paddingTop: Spacing.md }}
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
      <PageHeader
        eyebrow="Completed"
        title="Delivery History"
        subtitle={`${items.length} completed deliver${items.length === 1 ? 'y' : 'ies'}`}
      />

      {loading ? (
        <View style={{ gap: Spacing.xs }}>
          <SkeletonCard height={106} />
          <SkeletonCard height={106} />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="checkmark-done-outline"
          title="No Completed Deliveries"
          message="Deliveries you complete will appear here with exact AM/PM timestamps."
        />
      ) : (
        <View style={{ gap: Spacing.md }}>
          {items.map((bk) => {
            const jars = bk.actualJarsDelivered ?? bk.jars;
            return (
              <Card
                key={bk.id}
                style={{
                  padding: Spacing.md,
                  borderLeftWidth: 4,
                  borderLeftColor: colors.success,
                  gap: Spacing.xs,
                }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[Typography.micro, { color: colors.textMuted, fontWeight: '700' }]}>
                    {bk.bookingNumber}
                  </Text>
                  <BookingStatusBadge status={bk.status} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                  <Text style={[Typography.heading, { color: colors.text }]}>
                    {bk.customerName}
                  </Text>
                  <TagPill label={`${jars} ${jars === 1 ? 'jar' : 'jars'}`} tone="success" />
                </View>
                <MetaRow
                  icon="time-outline"
                  text={
                    bk.deliveredAt
                      ? `Delivered ${formatDateTimeDisplay(bk.deliveredAt)}${bk.deliveredTimeAMPM ? ` (${bk.deliveredTimeAMPM})` : ''}`
                      : `Booked ${bk.bookedTimeAMPM || formatTimeAMPM(bk.createdAt)}`
                  }
                />
                {bk.collectionReportedPaise ? (
                  <MetaRow
                    icon="cash-outline"
                    tone="success"
                    text={`Collected ${formatINR(bk.collectionReportedPaise)} (${bk.collectionMethod || 'CASH'})`}
                  />
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}
