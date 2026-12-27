import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  ScreenContainer,
  SkeletonCard,
} from '@/components/ui/primitives';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getAuditLogs } from '@/services/firestoreRepo';
import type { AuditLogRecord } from '@/types/models';
import { formatDateTimeDisplay } from '@/utils/date';

export default function AdminAuditLogsScreen() {
  const { colors } = useAppTheme();
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await getAuditLogs(60);
      setLogs(list);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
        </>
      ) : logs.length === 0 ? (
        <EmptyState
          icon="shield-outline"
          title="No Audit Logs Yet"
          message="Important admin and delivery actions are recorded automatically."
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {logs.map((log) => (
            <Card key={log.id} style={{ padding: Spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={[Typography.micro, { color: colors.primary, fontWeight: '800' }]}>
                  {log.action}
                </Text>
                <Text style={[Typography.micro, { color: colors.textMuted }]}>
                  {formatDateTimeDisplay(log.createdAt)}
                </Text>
              </View>
              <Text style={[Typography.caption, { color: colors.text, marginTop: 4 }]}>
                {log.details}
              </Text>
              <Text style={[Typography.micro, { color: colors.textSecondary, marginTop: 4 }]}>
                By {log.actorName} ({log.actorRole})
              </Text>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
