import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  ScreenContainer,
  SkeletonCard,
} from '@/components/ui/primitives';
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getDeliveryBoyBookings } from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { BookingRecord } from '@/types/models';
import { formatDateTimeDisplay } from '@/utils/date';
import { formatINR } from '@/utils/money';

export default function DeliveryHistoryScreen() {
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);

  const [items, setItems] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    try {
      const list = await getDeliveryBoyBookings(profile.uid, 40);
      setItems(list.filter((b) => b.status === 'DELIVERED'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScreenContainer
      contentStyle={{ paddingTop: Spacing.md }}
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
      <Text style={[Typography.title, { color: colors.text, marginBottom: Spacing.md }]}>
        Delivery History
      </Text>

      {loading ? (
        <>
          <SkeletonCard height={92} />
          <SkeletonCard height={92} />
        </>
      ) : items.length === 0 ? (
        <EmptyState
          icon="checkmark-done-outline"
          title="No Completed Deliveries"
          message="Deliveries you complete will appear here."
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {items.map((bk) => (
            <Card key={bk.id} style={{ padding: Spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[Typography.micro, { color: colors.textMuted }]}>
                  {bk.bookingNumber}
                </Text>
                <BookingStatusBadge status={bk.status} />
              </View>
              <Text style={[Typography.bodyStrong, { color: colors.text, marginTop: 4 }]}>
                {bk.customerName} · {bk.actualJarsDelivered ?? bk.jars} jar(s)
              </Text>
              <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                {bk.deliveredAt
                  ? `${formatDateTimeDisplay(bk.deliveredAt)}${bk.deliveredTimeAMPM ? ` (${bk.deliveredTimeAMPM})` : ''}`
                  : bk.requiredDate}
                {bk.collectionReportedPaise
                  ? ` · Collected ${formatINR(bk.collectionReportedPaise)}`
                  : ''}
              </Text>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
