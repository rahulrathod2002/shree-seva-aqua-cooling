import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import {
  BannerNotice,
  Card,
  Chip,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SkeletonCard,
} from '@/components/ui/primitives';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  adminRecordPayment,
  adminToggleCustomerActive,
  getCustomerById,
  getCustomerLedgerPage,
} from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type {
  CustomerRecord,
  LedgerEntryRecord,
  PaymentMethod,
  PaymentType,
} from '@/types/models';
import { formatDateTimeDisplay } from '@/utils/date';
import { formatINR, rupeesToPaise } from '@/utils/money';

export default function AdminCustomerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);

  const [customer, setCustomer] = useState<CustomerRecord | null>(null);
  const [ledger, setLedger] = useState<LedgerEntryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [amountRupees, setAmountRupees] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [payType, setPayType] = useState<PaymentType>('PAYMENT');
  const [notes, setNotes] = useState('');

  const actor = { uid: profile?.uid || 'admin', name: profile?.name || 'Admin' };

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [cust, lPage] = await Promise.all([
        getCustomerById(id),
        getCustomerLedgerPage(id, 30),
      ]);
      setCustomer(cust);
      setLedger(lPage.items);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleRecordPayment = async () => {
    if (!customer) return;
    const paise = rupeesToPaise(Number.parseFloat(amountRupees) || 0);
    if (paise <= 0) {
      Alert.alert('Invalid Amount', 'Enter an amount greater than ₹0.');
      return;
    }
    setBusy(true);
    try {
      await adminRecordPayment({
        customerId: customer.uid,
        customerName: customer.name,
        amountPaise: paise,
        method,
        type: payType,
        notes: notes.trim() || undefined,
        actor,
      });
      setAmountRupees('');
      setNotes('');
      Alert.alert('Recorded', `${payType} of ${formatINR(paise)} posted to ledger.`);
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async () => {
    if (!customer) return;
    setBusy(true);
    try {
      await adminToggleCustomerActive(customer, !customer.active, actor);
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
        <SkeletonCard height={140} />
        <SkeletonCard height={180} />
      </ScreenContainer>
    );
  }

  if (!customer) {
    return (
      <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
        <BannerNotice tone="danger" message="Customer not found." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card style={{ marginBottom: Spacing.md }}>
        <Text style={[Typography.title, { color: colors.text }]}>{customer.name}</Text>
        <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
          {customer.phone} · {customer.email}
        </Text>
        <Text style={[Typography.body, { color: colors.text, marginTop: 6 }]}>
          {customer.address}
        </Text>

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginTop: Spacing.md,
            paddingTop: Spacing.md,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
          }}>
          <View>
            <Text style={[Typography.micro, { color: colors.textMuted }]}>BILLED</Text>
            <Text style={[Typography.bodyStrong, { color: colors.text }]}>
              {formatINR(customer.totalBilledPaise)}
            </Text>
          </View>
          <View>
            <Text style={[Typography.micro, { color: colors.textMuted }]}>PAID</Text>
            <Text style={[Typography.bodyStrong, { color: colors.success }]}>
              {formatINR(customer.totalPaidPaise)}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[Typography.micro, { color: colors.textMuted }]}>BALANCE</Text>
            <Text
              style={[
                Typography.heading,
                { color: customer.balancePaise > 0 ? colors.danger : colors.success },
              ]}>
              {formatINR(customer.balancePaise)}
            </Text>
          </View>
        </View>

        <PrimaryButton
          label={customer.active ? 'Disable Account' : 'Reactivate Account'}
          variant={customer.active ? 'outline' : 'success'}
          size="sm"
          loading={busy}
          onPress={handleToggleActive}
          style={{ marginTop: Spacing.md }}
        />
      </Card>

      <SectionHeader title="Record Payment / Adjustment" />
      <Card style={{ marginBottom: Spacing.md }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md }}>
          {(['PAYMENT', 'ADVANCE', 'REFUND', 'ADJUSTMENT'] as PaymentType[]).map((t) => (
            <Chip key={t} label={t} selected={payType === t} onPress={() => setPayType(t)} />
          ))}
        </View>
        <FormInput
          label="Amount (₹)"
          placeholder="e.g. 250"
          keyboardType="decimal-pad"
          leftIcon="cash-outline"
          value={amountRupees}
          onChangeText={setAmountRupees}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md }}>
          {(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER'] as PaymentMethod[]).map((m) => (
            <Chip
              key={m}
              label={m.replace('_', ' ')}
              selected={method === m}
              onPress={() => setMethod(m)}
            />
          ))}
        </View>
        <FormInput
          label="Notes (Optional)"
          placeholder="UPI ref, receipt note, or adjustment reason"
          value={notes}
          onChangeText={setNotes}
        />
        <PrimaryButton
          label={`Record ${payType}`}
          icon="checkmark-circle-outline"
          loading={busy}
          onPress={handleRecordPayment}
        />
      </Card>

      <SectionHeader title="Ledger History" />
      <View style={{ gap: Spacing.sm }}>
        {ledger.length === 0 ? (
          <Text style={[Typography.caption, { color: colors.textSecondary }]}>
            No ledger entries yet.
          </Text>
        ) : (
          ledger.map((e) => {
            const isCredit = e.direction === 'CREDIT';
            return (
              <Card key={e.id} style={{ padding: Spacing.md }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.bodyStrong, { color: colors.text }]}>
                      {e.description}
                    </Text>
                    <Text style={[Typography.micro, { color: colors.textMuted }]}>
                      {formatDateTimeDisplay(e.occurredAt)}
                      {e.method ? ` · ${e.method}` : ''}
                    </Text>
                  </View>
                  <Text
                    style={[
                      Typography.bodyStrong,
                      { color: isCredit ? colors.success : colors.danger },
                    ]}>
                    {isCredit ? '-' : '+'}
                    {formatINR(e.amountPaise)}
                  </Text>
                </View>
              </Card>
            );
          })
        )}
      </View>
    </ScreenContainer>
  );
}
