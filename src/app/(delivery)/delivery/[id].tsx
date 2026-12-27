import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';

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
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  deliveryBoyCompleteDelivery,
  deliveryBoyMarkOutForDelivery,
  deliveryBoyReportIssue,
  getBookingById,
} from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { BookingRecord, PaymentMethod } from '@/types/models';
import { formatDateDisplay, formatTimeAMPM } from '@/utils/date';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/utils/money';

export default function DeliveryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const deliveryBoy = useAuthStore((s) => s.deliveryBoy);

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [actualJars, setActualJars] = useState('');
  const [collectedRupees, setCollectedRupees] = useState('0');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const bk = await getBookingById(id);
      setBooking(bk);
      if (bk) {
        setActualJars(String(bk.actualJarsDelivered ?? bk.jars));
        setCollectedRupees(String(paiseToRupees(bk.orderTotalPaise)));
        setNotes(bk.deliveryNotes || '');
      }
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

  if (loading) {
    return (
      <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
        <SkeletonCard height={140} />
      </ScreenContainer>
    );
  }

  if (!booking || !deliveryBoy) {
    return (
      <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
        <BannerNotice tone="danger" message="Assigned delivery not found." />
      </ScreenContainer>
    );
  }

  const canAct = booking.status === 'ASSIGNED' || booking.status === 'OUT_FOR_DELIVERY';

  const handleStartDelivery = async () => {
    setBusy(true);
    try {
      await deliveryBoyMarkOutForDelivery(booking, deliveryBoy);
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async () => {
    const qty = Math.trunc(Number.parseInt(actualJars, 10) || 0);
    if (qty <= 0 || qty > booking.jars) {
      Alert.alert('Invalid Quantity', `Enter between 1 and ${booking.jars} jar(s).`);
      return;
    }
    const outcome = qty < booking.jars ? 'PARTIAL' : 'FULL';
    setBusy(true);
    try {
      await deliveryBoyCompleteDelivery(booking, deliveryBoy, {
        actualJarsDelivered: qty,
        outcome,
        collectionReportedPaise: rupeesToPaise(Number.parseFloat(collectedRupees) || 0),
        collectionMethod: method,
        notes: notes.trim() || undefined,
      });
      Alert.alert(
        outcome === 'PARTIAL' ? 'Partial Delivery Recorded' : 'Delivery Completed!',
        `${qty}/${booking.jars} jar(s) recorded. Admin will verify and finalize the ledger.`,
        [{ text: 'OK', onPress: () => router.replace('/(delivery)') }],
      );
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to complete delivery.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssue = async (outcome: 'CUSTOMER_UNAVAILABLE' | 'FAILED') => {
    if (notes.trim().length < 4) {
      Alert.alert('Add Note', 'Please enter a brief note explaining the issue.');
      return;
    }
    setBusy(true);
    try {
      await deliveryBoyReportIssue(booking, deliveryBoy, outcome, notes);
      Alert.alert('Issue Reported', 'Admin has been notified.');
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to report issue.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card style={{ marginBottom: Spacing.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[Typography.micro, { color: colors.textMuted }]}>{booking.bookingNumber}</Text>
          <BookingStatusBadge status={booking.status} />
        </View>
        <Text style={[Typography.title, { color: colors.text, marginTop: 4 }]}>
          {booking.customerName}
        </Text>
        <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
          {booking.customerPhone} · {formatDateDisplay(booking.requiredDate)} (
          {booking.deliveryType === 'URGENT' && booking.urgentWindow
            ? `Urgent: ${booking.urgentWindow}`
            : booking.preferredTimeSlot}
          )
        </Text>
        <Text style={[Typography.micro, { color: colors.textMuted, marginTop: 2 }]}>
          Booked at {booking.bookedTimeAMPM || formatTimeAMPM(booking.createdAt)}
        </Text>
        <Text style={[Typography.body, { color: colors.text, marginTop: Spacing.sm }]}>
          {booking.deliveryAddress}
        </Text>
        {booking.specialInstructions ? (
          <BannerNotice tone="info" title="Customer Note" message={booking.specialInstructions} />
        ) : null}

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginTop: Spacing.md,
            paddingTop: Spacing.sm,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
          }}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            Ordered: {booking.jars} jar(s)
          </Text>
          <Text style={[Typography.bodyStrong, { color: colors.primary }]}>
            Order Total: {formatINR(booking.orderTotalPaise)}
          </Text>
        </View>

        <PrimaryButton
          label="Call Customer"
          variant="success"
          size="sm"
          icon="call"
          onPress={() => Linking.openURL(`tel:${booking.customerPhone.replace(/\s+/g, '')}`)}
          style={{ marginTop: Spacing.md }}
        />
      </Card>

      {canAct ? (
        <>
          {booking.status === 'ASSIGNED' ? (
            <PrimaryButton
              label="Mark Out for Delivery"
              icon="navigate-outline"
              loading={busy}
              onPress={handleStartDelivery}
              style={{ marginBottom: Spacing.md }}
            />
          ) : null}

          <SectionHeader title="Complete Delivery / Report Issue" />
          <Card>
            <FormInput
              label={`Actual Jars Delivered (max ${booking.jars})`}
              keyboardType="number-pad"
              value={actualJars}
              onChangeText={(t) => setActualJars(t.replace(/[^\d]/g, ''))}
            />
            <FormInput
              label="Collection Received (₹, enter 0 if unpaid)"
              keyboardType="decimal-pad"
              value={collectedRupees}
              onChangeText={setCollectedRupees}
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
              label="Delivery Notes (required if reporting an issue)"
              multiline
              placeholder="Left at gate, partial quantity requested, customer not home, etc."
              value={notes}
              onChangeText={setNotes}
            />
            <View style={{ gap: Spacing.sm }}>
              <PrimaryButton
                label="Mark Delivered"
                variant="success"
                icon="checkmark-circle-outline"
                loading={busy}
                onPress={handleComplete}
              />
              <PrimaryButton
                label="Customer Unavailable"
                variant="secondary"
                icon="person-remove-outline"
                loading={busy}
                onPress={() => handleIssue('CUSTOMER_UNAVAILABLE')}
              />
              <PrimaryButton
                label="Report Failed Delivery"
                variant="danger"
                icon="alert-circle-outline"
                loading={busy}
                onPress={() => handleIssue('FAILED')}
              />
            </View>
          </Card>
        </>
      ) : (
        <BannerNotice
          tone="success"
          title="Delivery Recorded"
          message={`Outcome: ${booking.deliveryOutcome || booking.status}. Actual jars delivered: ${booking.actualJarsDelivered ?? booking.jars}.${booking.deliveredAt ? ` Time: ${booking.deliveredTimeAMPM || formatTimeAMPM(booking.deliveredAt)}` : ''}`}
        />
      )}
    </ScreenContainer>
  );
}
