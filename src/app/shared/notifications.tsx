import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  ScreenContainer,
  SkeletonCard,
} from '@/components/ui/primitives';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  getNotificationsForUser,
  markNotificationRead,
} from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { NotificationRecord } from '@/types/models';
import { formatDateTimeDisplay } from '@/utils/date';

export default function NotificationsScreen() {
  const { colors } = useAppTheme();
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);

  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user || !role) return;
    try {
      const data = await getNotificationsForUser(user.uid, role, 40);
      setItems(data);
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, role]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleTap = async (item: NotificationRecord) => {
    if (item.read) return;
    setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
    await markNotificationRead(item.id).catch(() => {});
  };

  return (
    <ScreenContainer
      edges={['bottom']}
      contentStyle={{ paddingTop: Spacing.lg }}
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
      {loading ? (
        <>
          <SkeletonCard height={78} />
          <SkeletonCard height={78} />
          <SkeletonCard height={78} />
        </>
      ) : items.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          title="No Notifications Yet"
          message="Updates about bookings, deliveries, and payments will appear here."
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {items.map((n) => (
            <Card
              key={n.id}
              onPress={() => handleTap(n)}
              style={{
                borderLeftWidth: n.read ? 1 : 4,
                borderLeftColor: n.read ? colors.border : colors.primary,
                gap: 4,
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: Radius.pill,
                    backgroundColor: n.read ? colors.surfaceMuted : colors.primaryContainer,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Ionicons
                    name={n.read ? 'notifications-outline' : 'notifications'}
                    size={18}
                    color={n.read ? colors.textMuted : colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[Typography.bodyStrong, { color: colors.text }]}>{n.title}</Text>
                  <Text style={[Typography.micro, { color: colors.textMuted }]}>
                    {formatDateTimeDisplay(n.createdAt)}
                  </Text>
                </View>
                {!n.read ? (
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: colors.primary,
                    }}
                  />
                ) : null}
              </View>
              <Text style={[Typography.body, { color: colors.textSecondary, marginTop: 4 }]}>
                {n.body}
              </Text>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
