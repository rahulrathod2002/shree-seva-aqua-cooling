import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, RefreshControl, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  ScreenContainer,
  SkeletonCard,
  ThemeToggleButton,
} from '@/components/ui/primitives';
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getDeliveryBoyBookings } from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { BookingRecord } from '@/types/models';
import { formatDateDisplay } from '@/utils/date';
import { formatINR } from '@/utils/money';

export default function DeliveryAssignedScreen() {
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);
  const deliveryBoy = useAuthStore((s) => s.deliveryBoy);

  const [items, setItems] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    try {
      const list = await getDeliveryBoyBookings(profile.uid, 40);
      setItems(list.filter((b) => b.status === 'ASSIGNED' || b.status === 'OUT_FOR_DELIVERY'));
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
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: Spacing.sm,
          marginBottom: Spacing.md,
        }}>
        <View style={{ flex: 1 }}>
          <Text style={[Typography.micro, { color: colors.primary, fontWeight: '800' }]}>
            {deliveryBoy?.code || 'DELIVERY PARTNER'}
          </Text>
          <Text style={[Typography.title, { color: colors.text }]}>
            {profile?.name || 'Deliveries'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
          <Pressable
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

      {loading ? (
        <>
          <SkeletonCard height={120} />
          <SkeletonCard height={120} />
        </>
      ) : items.length === 0 ? (
        <EmptyState
          icon="bicycle-outline"
          title="No Active Deliveries"
          message="Assigned water jar deliveries from the admin will appear here."
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {items.map((bk) => (
            <Card
              key={bk.id}
              onPress={() =>
                router.push({ pathname: '/(delivery)/delivery/[id]', params: { id: bk.id } })
              }
              style={{ padding: Spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[Typography.micro, { color: colors.textMuted }]}>
                  {bk.bookingNumber} · {bk.preferredTimeSlot}
                </Text>
                <BookingStatusBadge status={bk.status} />
              </View>
              <Text style={[Typography.heading, { color: colors.text, marginTop: 4 }]}>
                {bk.customerName} — {bk.jars} jar(s)
              </Text>
              <Text style={[Typography.body, { color: colors.textSecondary, marginTop: 2 }]}>
                {bk.deliveryAddress}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: Spacing.sm,
                  paddingTop: Spacing.sm,
                  borderTopWidth: 1,
                  borderTopColor: colors.divider,
                }}>
                <Text style={[Typography.caption, { color: colors.primary, fontWeight: '700' }]}>
                  {formatDateDisplay(bk.requiredDate)} · {formatINR(bk.orderTotalPaise)}
                </Text>
                <Pressable
                  onPress={() => Linking.openURL(`tel:${bk.customerPhone.replace(/\s+/g, '')}`)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    backgroundColor: colors.successBg,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 999,
                  }}>
                  <Ionicons name="call" size={14} color={colors.success} />
                  <Text style={[Typography.micro, { color: colors.success }]}>Call</Text>
                </Pressable>
              </View>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
