import { router, useLocalSearchParams } from 'expo-router';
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
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  adminAssignDeliveryBoy,
  adminFinalizeDeliveryLedger,
  adminUpdateBookingStatus,
  getBookingById,
  getDeliveryBoysList,
} from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { BookingRecord, DeliveryBoyRecord, PaymentMethod } from '@/types/models';
import { formatDateDisplay } from '@/utils/date';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/utils/money';

export default function AdminBookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [partners, setPartners] = useState<DeliveryBoyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Admin overrides
  const [editJars, setEditJars] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editRateRupees, setEditRateRupees] = useState('');
  const [editAdditionalRupees, setEditAdditionalRupees] = useState('0');
  const [reasonText, setReasonText] = useState('');

  // Ledger finalization
  const [finalJars, setFinalJars] = useState('');
  const [collectedRupees, setCollectedRupees] = useState('0');
  const [colMethod, setColMethod] = useState<PaymentMethod>('CASH');

  const actor = { uid: profile?.uid || 'admin', name: profile?.name || 'Admin' };

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [bk, dbList] = await Promise.all([getBookingById(id), getDeliveryBoysList()]);
      setBooking(bk);
      setPartners(dbList.filter((d) => d.active));
      if (bk) {
        setEditJars(String(bk.jars));
        setEditDate(bk.requiredDate);
        setEditRateRupees(String(paiseToRupees(bk.deliveryRatePaise)));
        setEditAdditionalRupees(String(paiseToRupees(bk.additionalChargePaise || 0)));
        setFinalJars(String(bk.actualJarsDelivered ?? bk.jars));
        setCollectedRupees(String(paiseToRupees(bk.collectionReportedPaise || 0)));
        setColMethod(bk.collectionMethod || 'CASH');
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

  const handleConfirm = async () => {
    if (!booking) return;
    setBusy(true);
    try {
      await adminUpdateBookingStatus(booking, 'CONFIRMED', actor, {
        jars: Math.max(1, Number.parseInt(editJars, 10) || booking.jars),
        requiredDate: editDate || booking.requiredDate,
        deliveryRatePaise: rupeesToPaise(Number.parseFloat(editRateRupees) || 0),
        additionalChargePaise: rupeesToPaise(Number.parseFloat(editAdditionalRupees) || 0),
      });
      Alert.alert('Confirmed', 'Booking confirmed and customer notified.');
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!booking) return;
    setBusy(true);
    try {
      await adminUpdateBookingStatus(booking, 'REJECTED', actor, {
        rejectionReason: reasonText || 'Unable to fulfill at requested slot',
      });
      Alert.alert('Rejected', 'Booking rejected and customer notified.');
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!booking) return;
    setBusy(true);
    try {
      await adminUpdateBookingStatus(booking, 'CANCELLED', actor, {
        cancellationReason: reasonText || 'Cancelled by admin',
      });
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async (partner: DeliveryBoyRecord) => {
    if (!booking) return;
    setBusy(true);
    try {
      await adminAssignDeliveryBoy(booking, partner, actor);
      Alert.alert('Assigned', `Assigned to ${partner.name} (${partner.code}).`);
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Assignment failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleFinalizeLedger = async () => {
    if (!booking) return;
    setBusy(true);
    try {
      const res = await adminFinalizeDeliveryLedger(booking, actor, {
        actualJars: Math.max(1, Number.parseInt(finalJars, 10) || booking.jars),
        additionalChargePaise: rupeesToPaise(Number.parseFloat(editAdditionalRupees) || 0),
        confirmCollectionPaise: rupeesToPaise(Number.parseFloat(collectedRupees) || 0),
        collectionMethod: colMethod,
      });
      Alert.alert(
        res.alreadySynced ? 'Already Finalized' : 'Ledger Updated!',
        res.alreadySynced
          ? 'This delivery charge was already posted to the customer ledger.'
          : `Posted ${formatINR(res.chargePaise)} charge safely to ${booking.customerName}'s ledger.`,
      );
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Finalization failed.');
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

  if (!booking) {
    return (
      <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
        <BannerNotice tone="danger" message="Booking not found." />
      </ScreenContainer>
    );
  }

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
        <Text style={[Typography.caption, { color: colors.textSecondary }]}>
          {booking.customerPhone} · {formatDateDisplay(booking.requiredDate)} ({booking.preferredTimeSlot})
        </Text>
        <Text style={[Typography.body, { color: colors.text, marginTop: Spacing.sm }]}>
          {booking.deliveryAddress}
        </Text>
        {booking.isEventBooking ? (
          <BannerNotice
            tone={booking.isSpecialAdvanceRequest ? 'warning' : 'info'}
            title={`Event Booking: ${booking.eventName}`}
            message={`Deliveries requested: ${booking.eventDeliveriesCount || 1}${booking.isSpecialAdvanceRequest ? ' · Submitted within 24h window' : ''}`}
          />
        ) : null}
        {booking.needsRateConfirmation ? (
          <BannerNotice
            tone="warning"
            title="Outside Urgent Radius"
            message="Confirm or revise the delivery charge per jar below before confirming."
          />
        ) : null}
        <PrimaryButton
          label="Open Customer Ledger"
          variant="secondary"
          size="sm"
          icon="wallet-outline"
          onPress={() =>
            router.push({ pathname: '/(admin)/customer/[id]', params: { id: booking.customerId } })
          }
          style={{ marginTop: Spacing.md }}
        />
      </Card>

      {/* Review / Confirm / Edit */}
      {booking.status === 'PENDING' || booking.status === 'CONFIRMED' ? (
        <>
          <SectionHeader title="Confirm / Modify Booking" />
          <Card style={{ marginBottom: Spacing.md }}>
            <FormInput label="Jars" keyboardType="number-pad" value={editJars} onChangeText={setEditJars} />
            <FormInput label="Delivery Date (YYYY-MM-DD)" value={editDate} onChangeText={setEditDate} />
            <FormInput
              label="Delivery Charge per Jar (₹)"
              keyboardType="decimal-pad"
              value={editRateRupees}
              onChangeText={setEditRateRupees}
            />
            <FormInput
              label="Additional Charge (₹)"
              keyboardType="decimal-pad"
              value={editAdditionalRupees}
              onChangeText={setEditAdditionalRupees}
            />
            <FormInput
              label="Rejection / Cancellation Reason (optional)"
              value={reasonText}
              onChangeText={setReasonText}
            />
            <View style={{ gap: Spacing.sm }}>
              <PrimaryButton
                label={booking.status === 'PENDING' ? 'Confirm Booking' : 'Save Modifications'}
                icon="checkmark-circle-outline"
                loading={busy}
                onPress={handleConfirm}
              />
              {booking.status === 'PENDING' ? (
                <PrimaryButton
                  label="Reject Booking"
                  variant="danger"
                  loading={busy}
                  onPress={handleReject}
                />
              ) : (
                <PrimaryButton
                  label="Cancel Booking"
                  variant="danger"
                  loading={busy}
                  onPress={handleCancel}
                />
              )}
            </View>
          </Card>
        </>
      ) : null}

      {/* Assign Delivery Boy */}
      {booking.status === 'CONFIRMED' || booking.status === 'ASSIGNED' ? (
        <>
          <SectionHeader title="Assign Delivery Partner" />
          <Card style={{ gap: Spacing.sm, marginBottom: Spacing.md }}>
            {partners.length === 0 ? (
              <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                No active delivery boys found. Add one in the Delivery tab.
              </Text>
            ) : (
              partners.map((p) => {
                const selected = booking.assignedDeliveryBoyUid === p.uid;
                return (
                  <PrimaryButton
                    key={p.uid}
                    label={`${p.code} — ${p.name}${selected ? ' (Assigned)' : ''}`}
                    variant={selected ? 'success' : 'secondary'}
                    icon="bicycle-outline"
                    loading={busy}
                    onPress={() => handleAssign(p)}
                  />
                );
              })
            )}
          </Card>
        </>
      ) : null}

      {/* Finalize Delivery & Post Ledger Entry */}
      {!booking.ledgerSynced &&
      booking.status !== 'REJECTED' &&
      booking.status !== 'CANCELLED' ? (
        <>
          <SectionHeader title="Finalize Delivery & Post Ledger" />
          <Card style={{ marginBottom: Spacing.md }}>
            <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: Spacing.md }]}>
              Creates an idempotent immutable charge entry and records any verified collection.
              {booking.collectionReportedPaise
                ? ` Partner reported ${formatINR(booking.collectionReportedPaise)} (${booking.collectionMethod || 'CASH'}).`
                : ''}
            </Text>
            <FormInput
              label="Actual Jars Delivered"
              keyboardType="number-pad"
              value={finalJars}
              onChangeText={(t) => setFinalJars(t.replace(/[^\d]/g, ''))}
            />
            <FormInput
              label="Additional Charge (₹)"
              keyboardType="decimal-pad"
              value={editAdditionalRupees}
              onChangeText={setEditAdditionalRupees}
            />
            <FormInput
              label="Verified Payment Collected Now (₹)"
              keyboardType="decimal-pad"
              value={collectedRupees}
              onChangeText={setCollectedRupees}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md }}>
              {(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER'] as PaymentMethod[]).map((m) => (
                <Chip
                  key={m}
                  label={m.replace('_', ' ')}
                  selected={colMethod === m}
                  onPress={() => setColMethod(m)}
                />
              ))}
            </View>
            <PrimaryButton
              label="Finalize & Post to Ledger"
              variant="success"
              icon="shield-checkmark-outline"
              loading={busy}
              onPress={handleFinalizeLedger}
            />
          </Card>
        </>
      ) : booking.ledgerSynced ? (
        <BannerNotice
          tone="success"
          title="Ledger Finalized"
          message={`Final charge of ${formatINR(booking.finalTotalPaise ?? booking.orderTotalPaise)} has been posted to the customer's immutable ledger.`}
        />
      ) : null}
    </ScreenContainer>
  );
}
