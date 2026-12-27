import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import {
  Card,
  Chip,
  EmptyState,
  MetaRow,
  PageHeader,
  PrimaryButton,
  ScreenContainer,
  SkeletonCard,
  TagPill,
} from '@/components/ui/primitives';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  getCustomerDeliveries,
  getCustomerLedgerPage,
  getCustomerPaymentsPage,
} from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type {
  DeliveryRecord,
  LedgerEntryRecord,
  PaymentRecord,
} from '@/types/models';
import { formatDateTimeDisplay } from '@/utils/date';
import { formatINR } from '@/utils/money';

type TabKey = 'ledger' | 'payments' | 'deliveries';

export default function BalanceLedgerScreen() {
  const { colors, isDark } = useAppTheme();
  const params = useLocalSearchParams<{ tab?: TabKey }>();
  const profile = useAuthStore((s) => s.profile);
  const customer = useAuthStore((s) => s.customer);
  const refreshCustomer = useAuthStore((s) => s.refreshCustomer);

  const [tab, setTab] = useState<TabKey>(params.tab || 'ledger');
  const [ledger, setLedger] = useState<LedgerEntryRecord[]>([]);
  const [ledgerCursor, setLedgerCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [ledgerMore, setLedgerMore] = useState(false);

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [payCursor, setPayCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [payMore, setPayMore] = useState(false);

  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (params.tab === 'ledger' || params.tab === 'payments' || params.tab === 'deliveries') {
        setTab(params.tab);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [params.tab]);

  const loadData = useCallback(async () => {
    if (!profile?.uid) return;
    try {
      const [lPage, pPage, dList] = await Promise.all([
        getCustomerLedgerPage(profile.uid, 20),
        getCustomerPaymentsPage(profile.uid, 20),
        getCustomerDeliveries(profile.uid, 25),
      ]);
      setLedger(lPage.items);
      setLedgerCursor(lPage.lastDoc);
      setLedgerMore(lPage.hasMore);

      setPayments(pPage.items);
      setPayCursor(pPage.lastDoc);
      setPayMore(pPage.hasMore);

      setDeliveries(dList);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshCustomer(), loadData()]);
  };

  const loadMoreLedger = async () => {
    if (!profile?.uid || !ledgerCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await getCustomerLedgerPage(profile.uid, 20, ledgerCursor);
      setLedger((prev) => [...prev, ...next.items]);
      setLedgerCursor(next.lastDoc);
      setLedgerMore(next.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const loadMorePayments = async () => {
    if (!profile?.uid || !payCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await getCustomerPaymentsPage(profile.uid, 20, payCursor);
      setPayments((prev) => [...prev, ...next.items]);
      setPayCursor(next.lastDoc);
      setPayMore(next.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const balance = customer?.balancePaise ?? 0;

  return (
    <ScreenContainer
      contentStyle={{ paddingTop: Spacing.md }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }>
      <PageHeader
        eyebrow="Financials"
        title="Account Ledger"
        subtitle="Consolidated charges, payments & deliveries"
      />

      <LinearGradient
        colors={
          balance > 0
            ? isDark
              ? ['#0C3550', '#134A70']
              : ['#0369A1', '#0284C7']
            : ['#047857', '#059669']
        }
        style={{ borderRadius: Radius.xl, padding: Spacing.lg, marginBottom: Spacing.md }}>
        <Text style={[Typography.caption, { color: 'rgba(255,255,255,0.85)' }]}>
          {balance < 0 ? 'Advance Credit' : 'Remaining Balance'}
        </Text>
        <Text style={[Typography.display, { color: '#FFFFFF', marginTop: 2 }]}>
          {formatINR(Math.abs(balance))}
        </Text>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            marginTop: Spacing.md,
            paddingTop: Spacing.md,
            borderTopWidth: 1,
            borderTopColor: 'rgba(255,255,255,0.2)',
            rowGap: Spacing.sm,
          }}>
          <View style={{ width: '50%' }}>
            <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.75)' }]}>TOTAL BILLED</Text>
            <Text style={[Typography.bodyStrong, { color: '#FFFFFF' }]}>
              {formatINR(customer?.totalBilledPaise ?? 0)}
            </Text>
          </View>
          <View style={{ width: '50%' }}>
            <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.75)' }]}>TOTAL PAID</Text>
            <Text style={[Typography.bodyStrong, { color: '#FFFFFF' }]}>
              {formatINR(customer?.totalPaidPaise ?? 0)}
            </Text>
          </View>
          <View style={{ width: '50%' }}>
            <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.75)' }]}>DELIVERIES</Text>
            <Text style={[Typography.bodyStrong, { color: '#FFFFFF' }]}>
              {customer?.totalDeliveries ?? 0}
            </Text>
          </View>
          <View style={{ width: '50%' }}>
            <Text style={[Typography.micro, { color: 'rgba(255,255,255,0.75)' }]}>
              JARS DELIVERED
            </Text>
            <Text style={[Typography.bodyStrong, { color: '#FFFFFF' }]}>
              {customer?.totalJarsDelivered ?? 0}
            </Text>
          </View>
        </View>
      </LinearGradient>

      <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md }}>
        <Chip label="Ledger" selected={tab === 'ledger'} onPress={() => setTab('ledger')} />
        <Chip label="Payments" selected={tab === 'payments'} onPress={() => setTab('payments')} />
        <Chip
          label="Deliveries"
          selected={tab === 'deliveries'}
          onPress={() => setTab('deliveries')}
        />
      </View>

      {loading ? (
        <>
          <SkeletonCard height={78} />
          <SkeletonCard height={78} />
          <SkeletonCard height={78} />
        </>
      ) : tab === 'ledger' ? (
        ledger.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="No Ledger Entries"
            message="Finalized deliveries and recorded payments appear here."
          />
        ) : (
          <View style={{ gap: Spacing.md }}>
            {ledger.map((e) => {
              const isCredit = e.direction === 'CREDIT';
              return (
                <Card
                  key={e.id}
                  style={{
                    padding: Spacing.md,
                    borderLeftWidth: 4,
                    borderLeftColor: isCredit ? colors.success : colors.danger,
                  }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        backgroundColor: isCredit ? colors.successBg : colors.dangerBg,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Ionicons
                        name={isCredit ? 'arrow-down-outline' : 'arrow-up-outline'}
                        size={18}
                        color={isCredit ? colors.success : colors.danger}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[Typography.bodyStrong, { color: colors.text }]}>
                        {e.description}
                      </Text>
                      <MetaRow
                        icon="time-outline"
                        text={`${formatDateTimeDisplay(e.occurredAt)}${e.method ? ` · ${e.method}` : ''}`}
                      />
                    </View>
                    <Text
                      style={[
                        Typography.heading,
                        { color: isCredit ? colors.success : colors.danger },
                      ]}>
                      {isCredit ? '-' : '+'}
                      {formatINR(e.amountPaise)}
                    </Text>
                  </View>
                </Card>
              );
            })}
            {ledgerMore ? (
              <PrimaryButton
                label="Load More Entries"
                variant="secondary"
                loading={loadingMore}
                onPress={loadMoreLedger}
              />
            ) : null}
          </View>
        )
      ) : tab === 'payments' ? (
        payments.length === 0 ? (
          <EmptyState
            icon="cash-outline"
            title="No Payments Recorded"
            message="Your cash, UPI, and bank transfer payments will show up here."
          />
        ) : (
          <View style={{ gap: Spacing.sm }}>
            {payments.map((p) => (
              <Card key={p.id} style={{ padding: Spacing.md }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.bodyStrong, { color: colors.text }]}>
                      {p.type} · {p.method}
                    </Text>
                    <Text style={[Typography.micro, { color: colors.textMuted, marginTop: 2 }]}>
                      {formatDateTimeDisplay(p.paidAt)}
                      {p.bookingNumber ? ` · ${p.bookingNumber}` : ''}
                    </Text>
                    {p.notes ? (
                      <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                        {p.notes}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[Typography.heading, { color: colors.success }]}>
                    {formatINR(p.amountPaise)}
                  </Text>
                </View>
              </Card>
            ))}
            {payMore ? (
              <PrimaryButton
                label="Load More Payments"
                variant="secondary"
                loading={loadingMore}
                onPress={loadMorePayments}
              />
            ) : null}
          </View>
        )
      ) : deliveries.length === 0 ? (
        <EmptyState
          icon="checkmark-done-outline"
          title="No Deliveries Yet"
          message="Completed water jar deliveries appear here."
        />
      ) : (
        <View style={{ gap: Spacing.md }}>
          {deliveries.map((d) => (
            <Card
              key={d.bookingId}
              style={{
                padding: Spacing.md,
                borderLeftWidth: 4,
                borderLeftColor: d.verifiedByAdmin ? colors.success : colors.warning,
                gap: 5,
              }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[Typography.bodyStrong, { color: colors.text }]}>
                  {d.actualJarsDelivered} jar(s) delivered
                </Text>
                <TagPill
                  label={d.verifiedByAdmin ? 'Finalized' : 'Verifying'}
                  tone={d.verifiedByAdmin ? 'success' : 'warning'}
                />
              </View>
              <MetaRow
                icon="time-outline"
                text={`${d.bookingNumber} · ${formatDateTimeDisplay(d.deliveredAt)}`}
              />
              {d.collectionReportedPaise > 0 ? (
                <MetaRow
                  icon="cash-outline"
                  tone="success"
                  text={`Collection reported: ${formatINR(d.collectionReportedPaise)} (${d.collectionMethod || 'CASH'})`}
                />
              ) : null}
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
