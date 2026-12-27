import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  FormInput,
  MetaRow,
  PageHeader,
  ScreenContainer,
  SkeletonCard,
  TagPill,
} from '@/components/ui/primitives';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getCustomersList } from '@/services/firestoreRepo';
import type { CustomerRecord } from '@/types/models';
import { formatINR } from '@/utils/money';

export default function AdminCustomersScreen() {
  const { colors } = useAppTheme();
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await getCustomersList(100);
      setCustomers(list);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q),
    );
  }, [customers, search]);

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
      <PageHeader
        eyebrow="Accounts"
        title="Customers"
        subtitle={`${filtered.length} registered customer${filtered.length === 1 ? '' : 's'}`}
      />

      <FormInput
        label=""
        placeholder="Search by name, phone, or email…"
        leftIcon="search-outline"
        value={search}
        onChangeText={setSearch}
        containerStyle={{ marginBottom: Spacing.md, marginTop: -8 }}
      />

      {loading ? (
        <>
          <SkeletonCard height={86} />
          <SkeletonCard height={86} />
          <SkeletonCard height={86} />
        </>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No Customers Found"
          message="Registered customers will appear here."
        />
      ) : (
        <View style={{ gap: Spacing.md }}>
          {filtered.map((c) => (
            <Card
              key={c.uid}
              onPress={() =>
                router.push({ pathname: '/(admin)/customer/[id]', params: { id: c.uid } })
              }
              style={{
                padding: Spacing.md,
                borderLeftWidth: 4,
                borderLeftColor: !c.active
                  ? colors.danger
                  : c.balancePaise > 0
                    ? colors.warning
                    : colors.success,
                gap: 6,
              }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={[Typography.heading, { color: colors.text }]}>{c.name}</Text>
                    {!c.active ? <TagPill label="Disabled" tone="danger" /> : null}
                  </View>
                  <MetaRow icon="call-outline" text={c.phone} />
                  <MetaRow
                    icon="water-outline"
                    text={`${c.totalDeliveries} deliveries · ${c.totalJarsDelivered} jars`}
                  />
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[Typography.micro, { color: colors.textMuted }]}>Balance</Text>
                  <Text
                    style={[
                      Typography.heading,
                      { color: c.balancePaise > 0 ? colors.danger : colors.success },
                    ]}>
                    {formatINR(c.balancePaise)}
                  </Text>
                </View>
              </View>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
