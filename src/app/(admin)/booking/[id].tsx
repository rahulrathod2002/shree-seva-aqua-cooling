import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';

import { BookingTimeline } from '@/components/ui/BookingTimeline';
import {
  BannerNotice,
  Card,
  Chip,
  FormInput,
  MetaRow,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SkeletonCard,
  TagPill,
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
import { formatDateDisplay, formatDateTimeDisplay } from '@/utils/date';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/utils/money';

export default function AdminBookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [partners, setPartners] = useState<DeliveryBoyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [editJars, setEditJars] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editRateRupees, setEditRateRupees] = useState('');
  const [editAdditionalRupees, setEditAdditionalRupees] = useState('0');
  const [reasonText, setReasonText] = useState('');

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
        <SkeletonCard height={180} />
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

  const jars = booking.actualJarsDelivered ?? booking.jars;

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card style={{ marginBottom: Spacing.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[Typography.micro, { color: colors.textMuted, fontWeight: '700' }]}>
              {booking.bookingNumber}
            </Text>
            {booking.isEventBooking ? <TagPill label="EVENT" tone="purple" /> : null}
          </View>
          <BookingStatusBadge status={booking.status} />
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: Spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Text style={[Typography.title, { color: colors.text }]}>{booking.customerName}</Text>
            <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
              {jars} {jars === 1 ? 'jar' : 'jars'} · {booking.deliveryType}
            </Text>
          </View>
          <Text style={[Typography.title, { color: colors.primary }]}>
            {formatINR(booking.finalTotalPaise ?? booking.orderTotalPaise)}
          </Text>
        </View>

        <BookingTimeline status={booking.status} />

        <View style={{ gap: 7, marginTop: Spacing.md }}>
          <MetaRow icon="call-outline" tone="default" text={booking.customerPhone} />
          <MetaRow
            icon="calendar-outline"
            tone="default"
            text={`${formatDateDisplay(booking.requiredDate)} · ${booking.deliveryType === 'URGENT' && booking.urgentWindow ? `Urgent (${booking.urgentWindow})` : booking.preferredTimeSlot}`}
          />
          <MetaRow icon="location-outline" tone="default" numberOfLines={3} text={booking.deliveryAddress} />
          <MetaRow icon="time-outline" text={`Booked on ${formatDateTimeDisplay(booking.createdAt)}`} />
          {booking.deliveredAt ? (
            <MetaRow
              icon="checkmark-done-outline"
              tone="success"
              text={`Delivered on ${formatDateTimeDisplay(booking.deliveredAt)}`}
            />
          ) : null}
        </View>

        {booking.isEventBooking ? (
          <View style={{ marginTop: Spacing.md }}>
            <BannerNotice
              tone={booking.isSpecialAdvanceRequest ? 'warning' : 'info'}
              title={`Event Booking: ${booking.eventName}`}
              message={`Deliveries requested: ${booking.eventDeliveriesCount || 1}${booking.isSpecialAdvanceRequest ? ' · Submitted within 24h window' : ''}`}
            />
          </View>
        ) : null}
        {booking.needsRateConfirmation ? (
          <View style={{ marginTop: Spacing.sm }}>
            <BannerNotice
              tone="warning"
              title="Outside Urgent Radius"
              message="Confirm or revise the delivery charge per jar below before confirming."
            />
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md }}>
          <PrimaryButton
            label="Call Customer"
            variant="success"
            size="sm"
            icon="call-outline"
            onPress={() => Linking.openURL(`tel:${booking.customerPhone.replace(/\s+/g, '')}`)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            label="Customer Ledger"
            variant="secondary"
            size="sm"
            icon="wallet-outline"
            onPress={() =>
              router.push({ pathname: '/(admin)/customer/[id]', params: { id: booking.customerId } })
            }
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      {booking.status === 'PENDING' || booking.status === 'CONFIRMED' ? (
        <>
          <SectionHeader title="Confirm / Modify Booking" />
          <Card style={{ marginBottom: Spacing.md }}>
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              <FormInput
                label="Jars"
                keyboardType="number-pad"
                value={editJars}
                onChangeText={setEditJars}
                containerStyle={{ flex: 1 }}
              />
              <FormInput
                label="Date (YYYY-MM-DD)"
                value={editDate}
                onChangeText={setEditDate}
                containerStyle={{ flex: 1.4 }}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              <FormInput
                label="Delivery Rate (₹/jar)"
                keyboardType="decimal-pad"
                value={editRateRupees}
                onChangeText={setEditRateRupees}
                containerStyle={{ flex: 1 }}
              />
              <FormInput
                label="Additional (₹)"
                keyboardType="decimal-pad"
                value={editAdditionalRupees}
                onChangeText={setEditAdditionalRupees}
                containerStyle={{ flex: 1 }}
              />
            </View>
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
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              <FormInput
                label="Actual Jars"
                keyboardType="number-pad"
                value={finalJars}
                onChangeText={(t) => setFinalJars(t.replace(/[^\d]/g, ''))}
                containerStyle={{ flex: 1 }}
              />
              <FormInput
                label="Additional (₹)"
                keyboardType="decimal-pad"
                value={editAdditionalRupees}
                onChangeText={setEditAdditionalRupees}
                containerStyle={{ flex: 1 }}
              />
            </View>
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
