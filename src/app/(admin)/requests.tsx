import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SkeletonCard,
} from '@/components/ui/primitives';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  getModificationRequests,
  resolveModificationRequest,
} from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { ModificationRequestRecord } from '@/types/models';
import { formatDateTimeDisplay } from '@/utils/date';

export default function AdminRequestsScreen() {
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);
  const actor = { uid: profile?.uid || 'admin', name: profile?.name || 'Admin' };

  const [items, setItems] = useState<ModificationRequestRecord[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await getModificationRequests('ALL');
      setItems(list);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleResolve = async (req: ModificationRequestRecord, status: 'APPROVED' | 'REJECTED') => {
    try {
      await resolveModificationRequest(req, status, notes[req.id] || '', actor);
      Alert.alert('Updated', `Request marked ${status}.`);
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to resolve.');
    }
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
        <SkeletonCard height={120} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="chatbox-outline"
          title="No Requests"
          message="Customer modification, cancellation, and complaint requests appear here."
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {items.map((r) => (
            <Card key={r.id} style={{ padding: Spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={[Typography.micro, { color: colors.primary, fontWeight: '800' }]}>
                  {r.type} · {r.bookingNumber}
                </Text>
                <Text
                  style={[
                    Typography.micro,
                    {
                      color:
                        r.status === 'APPROVED'
                          ? colors.success
                          : r.status === 'REJECTED'
                            ? colors.danger
                            : colors.warning,
                    },
                  ]}>
                  {r.status}
                </Text>
              </View>
              <Text style={[Typography.bodyStrong, { color: colors.text, marginTop: 4 }]}>
                {r.customerName}
              </Text>
              <Text style={[Typography.body, { color: colors.textSecondary, marginTop: 4 }]}>
                {r.reason}
              </Text>
              {r.requestedChanges ? (
                <Text style={[Typography.caption, { color: colors.text, marginTop: 4 }]}>
                  Requested: {r.requestedChanges}
                </Text>
              ) : null}
              <Text style={[Typography.micro, { color: colors.textMuted, marginTop: 4 }]}>
                {formatDateTimeDisplay(r.createdAt)}
              </Text>

              {r.status === 'PENDING' ? (
                <View style={{ marginTop: Spacing.sm }}>
                  <FormInput
                    label="Admin Note"
                    value={notes[r.id] || ''}
                    onChangeText={(t) => setNotes((prev) => ({ ...prev, [r.id]: t }))}
                    containerStyle={{ marginBottom: Spacing.sm }}
                  />
                  <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                    <PrimaryButton
                      label="Approve"
                      variant="success"
                      size="sm"
                      style={{ flex: 1 }}
                      onPress={() => handleResolve(r, 'APPROVED')}
                    />
                    <PrimaryButton
                      label="Reject"
                      variant="danger"
                      size="sm"
                      style={{ flex: 1 }}
                      onPress={() => handleResolve(r, 'REJECTED')}
                    />
                  </View>
                </View>
              ) : r.adminNote ? (
                <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 6 }]}>
                  Admin note: {r.adminNote}
                </Text>
              ) : null}
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
