import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, Text, View } from 'react-native';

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
import { createDirectSale, getDirectSalesBySeller } from '@/services/firestoreRepo';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';
import type { DirectSaleRecord, PaymentMethod } from '@/types/models';
import {
  formatDateDisplay,
  formatTimeAMPM,
  generateIdempotencyKey,
} from '@/utils/date';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/utils/money';

export default function DeliveryExtraSaleScreen() {
  const { colors } = useAppTheme();
  const deliveryBoy = useAuthStore((s) => s.deliveryBoy);
  const pricing = useAppConfigStore((s) => s.settings.pricing);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [jarsText, setJarsText] = useState('1');
  const [unitPriceText, setUnitPriceText] = useState(
    String(paiseToRupees(pricing.jarPricePaise + pricing.regularDeliveryChargePaise)),
  );
  const [amountPaidText, setAmountPaidText] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');
  const [currentTime, setCurrentTime] = useState('');

  const [sales, setSales] = useState<DirectSaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const sellerUid = deliveryBoy?.uid;
  const load = useCallback(async () => {
    if (!sellerUid) return;
    try {
      const list = await getDirectSalesBySeller(sellerUid, 30);
      setSales(list);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [sellerUid]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const jars = Math.max(0, Math.trunc(Number.parseInt(jarsText, 10) || 0));
  const unitPricePaise = rupeesToPaise(Number.parseFloat(unitPriceText) || 0);
  const totalPaise = jars * unitPricePaise;
  const effectivePaidPaise =
    amountPaidText.trim() === ''
      ? totalPaise
      : Math.max(0, Math.min(totalPaise, rupeesToPaise(Number.parseFloat(amountPaidText) || 0)));
  const pendingPaise = Math.max(0, totalPaise - effectivePaidPaise);

  const handleSaveSale = async () => {
    setErrorMsg(null);
    if (!deliveryBoy) {
      setErrorMsg('Delivery partner session not found.');
      return;
    }
    if (jars < 1 || jars > 500) {
      setErrorMsg('Enter between 1 and 500 bottles/jars.');
      return;
    }
    if (unitPricePaise <= 0) {
      setErrorMsg('Enter a valid price per bottle/jar.');
      return;
    }
    setSaving(true);
    try {
      const sale = await createDirectSale({
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim() || undefined,
        jars,
        unitPricePaise,
        deliveryChargePaise: 0,
        amountPaidPaise: effectivePaidPaise,
        paymentMethod: method,
        notes: notes.trim() || undefined,
        seller: {
          uid: deliveryBoy.uid,
          role: 'deliveryBoy',
          code: deliveryBoy.code,
          name: deliveryBoy.name,
        },
        idempotencyKey: idempotencyRef.current,
      });
      idempotencyRef.current = generateIdempotencyKey('ex');
      Alert.alert(
        'Extra Sale Recorded!',
        `${sale.saleNumber}\n${sale.jars} jar(s) sold to ${sale.customerName}\nTime: ${sale.soldTimeAMPM}\nTotal: ${formatINR(sale.totalAmountPaise)} (Paid: ${formatINR(sale.amountPaidPaise)})`,
      );
      setCustomerName('');
      setCustomerPhone('');
      setJarsText('1');
      setAmountPaidText('');
      setNotes('');
      setCurrentTime(formatTimeAMPM(Date.now()));
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to record sale.');
    } finally {
      setSaving(false);
    }
  };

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
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: Spacing.md,
        }}>
        <View>
          <Text style={[Typography.title, { color: colors.text }]}>Extra Bottle Sale</Text>
          <Text style={[Typography.caption, { color: colors.textSecondary }]}>
            Sell directly to walk-in / extra customers
          </Text>
        </View>
        <View
          style={{
            backgroundColor: colors.primaryContainer,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: Radius.pill,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
          }}>
          <Ionicons name="time-outline" size={14} color={colors.primary} />
          <Text style={[Typography.micro, { color: colors.primary }]}>{currentTime}</Text>
        </View>
      </View>

      <Card style={{ marginBottom: Spacing.md }}>
        {errorMsg ? <BannerNotice tone="danger" message={errorMsg} /> : null}

        <FormInput
          label="Customer Name (optional)"
          placeholder="Walk-in Customer"
          leftIcon="person-outline"
          value={customerName}
          onChangeText={setCustomerName}
        />
        <FormInput
          label="Phone Number (optional)"
          placeholder="10-digit mobile"
          leftIcon="call-outline"
          keyboardType="phone-pad"
          value={customerPhone}
          onChangeText={setCustomerPhone}
        />

        <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}>
          Bottles / Jars Sold *
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.md }}>
          <Pressable
            onPress={() => setJarsText(String(Math.max(1, jars - 1)))}
            style={{
              width: 48,
              height: 48,
              borderRadius: Radius.md,
              backgroundColor: colors.surfaceMuted,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: colors.border,
            }}>
            <Ionicons name="remove" size={22} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <FormInput
              label=""
              containerStyle={{ marginBottom: 0 }}
              keyboardType="number-pad"
              value={jarsText}
              onChangeText={(t) => setJarsText(t.replace(/[^\d]/g, ''))}
              style={{ textAlign: 'center', fontWeight: '700', fontSize: 18 }}
            />
          </View>
          <Pressable
            onPress={() => setJarsText(String(Math.min(500, jars + 1)))}
            style={{
              width: 48,
              height: 48,
              borderRadius: Radius.md,
              backgroundColor: colors.primaryContainer,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="add" size={22} color={colors.primary} />
          </Pressable>
        </View>

        <FormInput
          label="Price per Bottle / Jar (₹) *"
          keyboardType="decimal-pad"
          leftIcon="pricetag-outline"
          value={unitPriceText}
          onChangeText={setUnitPriceText}
        />
        <FormInput
          label={`Amount Paid (₹, blank = full ${formatINR(totalPaise)})`}
          keyboardType="decimal-pad"
          leftIcon="cash-outline"
          value={amountPaidText}
          onChangeText={setAmountPaidText}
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
          label="Notes (optional)"
          placeholder="Landmark, bottle deposit note, etc."
          value={notes}
          onChangeText={setNotes}
        />

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingVertical: Spacing.sm,
            marginBottom: Spacing.sm,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
          }}>
          <View>
            <Text style={[Typography.micro, { color: colors.textMuted }]}>TOTAL AMOUNT</Text>
            <Text style={[Typography.title, { color: colors.primary }]}>
              {formatINR(totalPaise)}
            </Text>
          </View>
          {pendingPaise > 0 ? (
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[Typography.micro, { color: colors.danger }]}>PENDING</Text>
              <Text style={[Typography.bodyStrong, { color: colors.danger }]}>
                {formatINR(pendingPaise)}
              </Text>
            </View>
          ) : (
            <Text style={[Typography.caption, { color: colors.success, fontWeight: '700' }]}>
              Paid in Full
            </Text>
          )}
        </View>

        <PrimaryButton
          label={`Record Sale (${formatINR(totalPaise)})`}
          icon="checkmark-circle-outline"
          loading={saving}
          onPress={handleSaveSale}
        />
      </Card>

      <SectionHeader title={`My Recent Extra Sales (${sales.length})`} />
      {loading ? (
        <SkeletonCard height={86} />
      ) : sales.length === 0 ? (
        <EmptyState
          icon="water-outline"
          title="No Extra Sales Yet"
          message="Direct walk-in bottle sales you record will show here with exact AM/PM timestamps."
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
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                  {s.paymentMethod} · Paid {formatINR(s.amountPaidPaise)}
                  {s.pendingAmountPaise > 0 ? ` · Due ${formatINR(s.pendingAmountPaise)}` : ''}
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
