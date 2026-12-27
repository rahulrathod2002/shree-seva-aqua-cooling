import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, RefreshControl, Text, View } from 'react-native';

import {
  BannerNotice,
  Card,
  Chip,
  EmptyState,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SkeletonCard,
} from '@/components/ui/primitives';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { createDirectSale, getAllDirectSales } from '@/services/firestoreRepo';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';
import type { DirectSaleRecord, PaymentMethod } from '@/types/models';
import {
  formatDateDisplay,
  formatTimeAMPM,
  generateIdempotencyKey,
} from '@/utils/date';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/utils/money';

export default function AdminExtraSalesScreen() {
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);
  const pricing = useAppConfigStore((s) => s.settings.pricing);

  const [sales, setSales] = useState<DirectSaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [jarsText, setJarsText] = useState('1');
  const [unitPriceText, setUnitPriceText] = useState(
    String(paiseToRupees(pricing.jarPricePaise)),
  );
  const [deliveryChargeText, setDeliveryChargeText] = useState('0');
  const [amountPaidText, setAmountPaidText] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');
  const [currentTime, setCurrentTime] = useState('');

  const idempotencyRef = useRef(generateIdempotencyKey('ex'));

  useEffect(() => {
    const sync = () => setCurrentTime(formatTimeAMPM(Date.now()));
    const init = setTimeout(sync, 0);
    const t = setInterval(sync, 30000);
    return () => {
      clearTimeout(init);
      clearInterval(t);
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const list = await getAllDirectSales(60);
      setSales(list);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const jars = Math.max(0, Math.trunc(Number.parseInt(jarsText, 10) || 0));
  const unitPricePaise = rupeesToPaise(Number.parseFloat(unitPriceText) || 0);
  const deliveryChargePaise = rupeesToPaise(Number.parseFloat(deliveryChargeText) || 0);
  const totalPaise = jars * unitPricePaise + deliveryChargePaise;
  const effectivePaidPaise =
    amountPaidText.trim() === ''
      ? totalPaise
      : Math.max(0, Math.min(totalPaise, rupeesToPaise(Number.parseFloat(amountPaidText) || 0)));

  const handleSave = async () => {
    setErrorMsg(null);
    if (jars < 1 || unitPricePaise <= 0) {
      setErrorMsg('Enter valid jars quantity and price per jar.');
      return;
    }
    setSaving(true);
    try {
      const sale = await createDirectSale({
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim() || undefined,
        jars,
        unitPricePaise,
        deliveryChargePaise,
        amountPaidPaise: effectivePaidPaise,
        paymentMethod: method,
        notes: notes.trim() || undefined,
        seller: {
          uid: profile?.uid || 'admin',
          role: 'admin',
          name: profile?.name || 'Admin',
        },
        idempotencyKey: idempotencyRef.current,
      });
      idempotencyRef.current = generateIdempotencyKey('ex');
      Alert.alert(
        'Sale Saved!',
        `${sale.saleNumber}\n${sale.jars} jar(s) sold at ${sale.soldTimeAMPM}\nTotal: ${formatINR(sale.totalAmountPaise)}`,
      );
      setCustomerName('');
      setCustomerPhone('');
      setJarsText('1');
      setDeliveryChargeText('0');
      setAmountPaidText('');
      setNotes('');
      setShowForm(false);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save sale.');
    } finally {
      setSaving(false);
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
            void load();
          }}
          tintColor={colors.primary}
        />
      }>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: Spacing.md,
        }}>
        <Text style={[Typography.heading, { color: colors.text }]}>
          Walk-in / Extra Sales ({sales.length})
        </Text>
        <PrimaryButton
          label={showForm ? 'Close' : '+ Record Sale'}
          size="sm"
          variant={showForm ? 'secondary' : 'primary'}
          onPress={() => setShowForm((v) => !v)}
        />
      </View>

      {showForm ? (
        <Card style={{ marginBottom: Spacing.md }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: Spacing.sm,
            }}>
            <Text style={[Typography.bodyStrong, { color: colors.text }]}>
              New Extra Bottle Sale
            </Text>
            <View
              style={{
                backgroundColor: colors.primaryContainer,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: Radius.pill,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
              }}>
              <Ionicons name="time-outline" size={13} color={colors.primary} />
              <Text style={[Typography.micro, { color: colors.primary }]}>
                {currentTime || 'Now'}
              </Text>
            </View>
          </View>
          {errorMsg ? <BannerNotice tone="danger" message={errorMsg} /> : null}
          <FormInput label="Customer Name (optional)" placeholder="Walk-in Customer" value={customerName} onChangeText={setCustomerName} />
          <FormInput label="Phone (optional)" keyboardType="phone-pad" value={customerPhone} onChangeText={setCustomerPhone} />
          <FormInput label="Jars / Bottles Sold *" keyboardType="number-pad" value={jarsText} onChangeText={(t) => setJarsText(t.replace(/[^\d]/g, ''))} />
          <FormInput label="Price per Jar (₹) *" keyboardType="decimal-pad" value={unitPriceText} onChangeText={setUnitPriceText} />
          <FormInput label="Delivery Charge (₹, optional)" keyboardType="decimal-pad" value={deliveryChargeText} onChangeText={setDeliveryChargeText} />
          <FormInput label={`Amount Paid (₹, blank = ${formatINR(totalPaise)})`} keyboardType="decimal-pad" value={amountPaidText} onChangeText={setAmountPaidText} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md }}>
            {(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER'] as PaymentMethod[]).map((m) => (
              <Chip key={m} label={m.replace('_', ' ')} selected={method === m} onPress={() => setMethod(m)} />
            ))}
          </View>
          <FormInput label="Notes (optional)" value={notes} onChangeText={setNotes} />
          <PrimaryButton
            label={`Save Sale (${formatINR(totalPaise)})`}
            icon="checkmark-circle-outline"
            loading={saving}
            onPress={handleSave}
          />
        </Card>
      ) : null}

      <SectionHeader title="All Extra Sales (with AM/PM Time)" />
      {loading ? (
        <>
          <SkeletonCard height={92} />
          <SkeletonCard height={92} />
        </>
      ) : sales.length === 0 ? (
        <EmptyState
          icon="bag-add-outline"
          title="No Extra Sales Yet"
          message="Walk-in bottle sales recorded by Admin or Delivery Boys appear here with exact AM/PM timestamps."
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {sales.map((s) => (
            <Card key={s.id} style={{ padding: Spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[Typography.micro, { color: colors.primary, fontWeight: '800' }]}>
                  {s.saleNumber} · {s.soldTimeAMPM}
                </Text>
                <Text style={[Typography.micro, { color: colors.textMuted }]}>
                  {formatDateDisplay(s.soldAt)}
                </Text>
              </View>
              <Text style={[Typography.bodyStrong, { color: colors.text, marginTop: 4 }]}>
                {s.customerName} · {s.jars} jar(s)
              </Text>
              <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                By {s.soldByCode ? `${s.soldByCode} (${s.soldByName})` : s.soldByName} · {s.paymentMethod}
                {s.pendingAmountPaise > 0 ? ` · Due ${formatINR(s.pendingAmountPaise)}` : ' · Paid'}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: Spacing.xs,
                  paddingTop: Spacing.xs,
                  borderTopWidth: 1,
                  borderTopColor: colors.divider,
                }}>
                <Text style={[Typography.micro, { color: colors.textMuted }]}>
                  {s.notes || (s.customerPhone ? s.customerPhone : 'Direct sale')}
                </Text>
                <Text style={[Typography.bodyStrong, { color: colors.success }]}>
                  {formatINR(s.totalAmountPaise)}
                </Text>
              </View>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
