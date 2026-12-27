import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { BookingTimeline } from '@/components/ui/BookingTimeline';
import {
  BannerNotice,
  Card,
  Chip,
  ConfirmDialog,
  FormInput,
  MetaRow,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SkeletonCard,
  TagPill,
} from '@/components/ui/primitives';
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { DELIVERY_TYPE_LABELS } from '@/constants/business';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  cancelPendingBookingByCustomer,
  createModificationRequest,
  deletePendingBookingByCustomer,
  getBookingById,
  updatePendingBookingByCustomer,
} from '@/services/firestoreRepo';
import type { BookingRecord, ModificationRequestType } from '@/types/models';
import { formatDateDisplay, formatDateTimeDisplay } from '@/utils/date';
import { formatINR } from '@/utils/money';

export default function CustomerBookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editJars, setEditJars] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [cancelVisible, setCancelVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);

  const [reqType, setReqType] = useState<ModificationRequestType>('MODIFY');
  const [reqReason, setReqReason] = useState('');
  const [reqChanges, setReqChanges] = useState('');
  const [reqSent, setReqSent] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getBookingById(id);
      setBooking(data);
      if (data) {
        setEditJars(String(data.jars));
        setEditAddress(data.deliveryAddress);
        setEditNotes(data.specialInstructions || '');
        setReqType(data.status === 'DELIVERED' ? 'COMPLAINT' : 'MODIFY');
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

  const handleSaveEdit = async () => {
    if (!booking) return;
    const jars = Math.trunc(Number.parseInt(editJars, 10) || 0);
    if (jars < 1 || jars > 500) {
      Alert.alert('Invalid Quantity', 'Enter between 1 and 500 jars.');
      return;
    }
    if (editAddress.trim().length < 8) {
      Alert.alert('Invalid Address', 'Enter your complete delivery address.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updatePendingBookingByCustomer(booking, {
        deliveryAddress: editAddress,
        jars,
        deliveryType: booking.deliveryType,
        requiredDate: booking.requiredDate,
        preferredTimeSlot: booking.preferredTimeSlot,
        specialInstructions: editNotes,
        distanceOutsideUrgentRadius: booking.distanceOutsideUrgentRadius,
      });
      setBooking(updated);
      setEditing(false);
      Alert.alert('Updated', 'Your pending booking has been updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update booking.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelPending = async () => {
    if (!booking) return;
    setSaving(true);
    try {
      await cancelPendingBookingByCustomer(booking, 'Cancelled by customer before confirmation');
      setCancelVisible(false);
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePending = async () => {
    if (!booking) return;
    setSaving(true);
    try {
      await deletePendingBookingByCustomer(booking);
      setDeleteVisible(false);
      router.replace('/(customer)/bookings');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to delete booking.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitRequest = async () => {
    if (!booking) return;
    if (reqReason.trim().length < 5) {
      Alert.alert('Add Details', 'Please explain your request or issue.');
      return;
    }
    setSaving(true);
    try {
      await createModificationRequest({
        booking,
        type: reqType,
        reason: reqReason,
        requestedChanges: reqChanges,
      });
      setReqSent(true);
      setReqReason('');
      setReqChanges('');
      Alert.alert('Request Sent', 'Admin has been notified and will review your request.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not send request.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
        <SkeletonCard height={180} />
        <SkeletonCard height={140} />
      </ScreenContainer>
    );
  }

  if (!booking) {
    return (
      <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
        <BannerNotice tone="danger" message="Booking not found or you do not have access." />
      </ScreenContainer>
    );
  }

  const isPending = booking.status === 'PENDING';
  const isConfirmedOrActive =
    booking.status === 'CONFIRMED' ||
    booking.status === 'ASSIGNED' ||
    booking.status === 'OUT_FOR_DELIVERY';
  const isDelivered = booking.status === 'DELIVERED';
  const jars = booking.actualJarsDelivered ?? booking.jars;

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card style={{ marginBottom: Spacing.md }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: Spacing.md,
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[Typography.micro, { color: colors.textMuted, fontWeight: '700' }]}>
              {booking.bookingNumber}
            </Text>
            {booking.isEventBooking ? <TagPill label="EVENT" tone="purple" /> : null}
          </View>
          <BookingStatusBadge status={booking.status} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: Radius.lg,
              backgroundColor: colors.primaryContainer,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="water" size={26} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[Typography.title, { color: colors.text }]}>
              {jars} Water {jars === 1 ? 'Jar' : 'Jars'}
            </Text>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>
              {DELIVERY_TYPE_LABELS[booking.deliveryType]}
            </Text>
          </View>
        </View>

        <BookingTimeline status={booking.status} />

        <View style={{ gap: 8, marginTop: Spacing.lg }}>
          <MetaRow
            icon="calendar-outline"
            tone="default"
            text={`${formatDateDisplay(booking.requiredDate)} · ${booking.deliveryType === 'URGENT' && booking.urgentWindow ? `Urgent (${booking.urgentWindow})` : booking.preferredTimeSlot}`}
          />
          <MetaRow icon="location-outline" tone="default" numberOfLines={3} text={booking.deliveryAddress} />
          <MetaRow
            icon="time-outline"
            text={`Booked on ${formatDateTimeDisplay(booking.createdAt)}`}
          />
          {booking.deliveredAt ? (
            <MetaRow
              icon="checkmark-done-outline"
              tone="success"
              text={`Delivered on ${formatDateTimeDisplay(booking.deliveredAt)}`}
            />
          ) : null}
          {booking.assignedDeliveryBoyName ? (
            <MetaRow
              icon="bicycle-outline"
              tone="primary"
              text={`Partner: ${booking.assignedDeliveryBoyName} (${booking.assignedDeliveryBoyCode})`}
            />
          ) : null}
          {booking.isEventBooking ? (
            <MetaRow
              icon="sparkles-outline"
              tone="default"
              text={`Event: ${booking.eventName}${booking.isSpecialAdvanceRequest ? ' (Special <24h request)' : ''}`}
            />
          ) : null}
          {booking.specialInstructions ? (
            <MetaRow
              icon="chatbubble-ellipses-outline"
              numberOfLines={4}
              text={booking.specialInstructions}
            />
          ) : null}
        </View>

        {booking.rejectionReason ? (
          <View style={{ marginTop: Spacing.md }}>
            <BannerNotice tone="danger" title="Rejection Reason" message={booking.rejectionReason} />
          </View>
        ) : null}
      </Card>

      {booking.needsRateConfirmation ? (
        <BannerNotice
          tone="warning"
          title="Delivery Rate Confirmation Pending"
          message="Your address is outside the urgent 1.5 km radius. Admin will confirm or revise the delivery charge."
        />
      ) : null}

      <SectionHeader title="Payment Summary" />
      <Card style={{ gap: Spacing.sm, marginBottom: Spacing.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>
            Water Amount ({jars} × {formatINR(booking.jarPricePaise)})
          </Text>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {formatINR(booking.finalWaterAmountPaise ?? booking.waterAmountPaise)}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>
            Delivery Charge ({jars} × {formatINR(booking.deliveryRatePaise)})
          </Text>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {formatINR(booking.finalDeliveryChargePaise ?? booking.deliveryChargePaise)}
          </Text>
        </View>
        {booking.additionalChargePaise > 0 ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[Typography.body, { color: colors.textSecondary }]}>Additional Charges</Text>
            <Text style={[Typography.bodyStrong, { color: colors.text }]}>
              {formatINR(booking.additionalChargePaise)}
            </Text>
          </View>
        ) : null}
        <View style={{ height: 1, backgroundColor: colors.divider, marginVertical: 2 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {isDelivered ? 'Final Total' : 'Estimated Total'}
          </Text>
          <Text style={[Typography.title, { color: colors.primary }]}>
            {formatINR(booking.finalTotalPaise ?? booking.orderTotalPaise)}
          </Text>
        </View>
        {isDelivered ? (
          <View style={{ marginTop: 2 }}>
            <TagPill
              label={
                booking.ledgerSynced
                  ? 'Finalized in your account ledger'
                  : 'Awaiting admin ledger verification'
              }
              tone={booking.ledgerSynced ? 'success' : 'warning'}
            />
          </View>
        ) : null}
      </Card>

      {isPending ? (
        <Card style={{ gap: Spacing.sm }}>
          <Text style={[Typography.heading, { color: colors.text }]}>Manage Pending Booking</Text>
          {editing ? (
            <>
              <FormInput
                label="Number of Jars"
                keyboardType="number-pad"
                value={editJars}
                onChangeText={(t) => setEditJars(t.replace(/[^\d]/g, ''))}
              />
              <FormInput
                label="Delivery Address"
                multiline
                value={editAddress}
                onChangeText={setEditAddress}
              />
              <FormInput
                label="Special Instructions"
                multiline
                value={editNotes}
                onChangeText={setEditNotes}
              />
              <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                <PrimaryButton
                  label="Cancel Edit"
                  variant="secondary"
                  onPress={() => setEditing(false)}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  label="Save Changes"
                  loading={saving}
                  onPress={handleSaveEdit}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : (
            <View style={{ gap: Spacing.sm }}>
              <PrimaryButton
                label="Edit Booking"
                icon="create-outline"
                onPress={() => setEditing(true)}
              />
              <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                <PrimaryButton
                  label="Cancel"
                  variant="outline"
                  icon="close-circle-outline"
                  onPress={() => setCancelVisible(true)}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  label="Delete"
                  variant="danger"
                  icon="trash-outline"
                  onPress={() => setDeleteVisible(true)}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          )}
        </Card>
      ) : null}

      {isConfirmedOrActive || isDelivered ? (
        <Card style={{ gap: Spacing.sm }}>
          <BannerNotice
            tone="info"
            message={
              isDelivered
                ? 'Delivered orders cannot be edited or deleted. Raise a complaint or contact admin below.'
                : 'Confirmed bookings cannot be edited or cancelled directly. Submit a request for admin approval.'
            }
          />
          {reqSent ? (
            <BannerNotice
              tone="success"
              message="Your request has been sent to the admin team."
            />
          ) : null}
          {!isDelivered ? (
            <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.xs }}>
              <Chip
                label="Request Change"
                selected={reqType === 'MODIFY'}
                onPress={() => setReqType('MODIFY')}
              />
              <Chip
                label="Request Cancel"
                selected={reqType === 'CANCEL'}
                onPress={() => setReqType('CANCEL')}
              />
            </View>
          ) : null}
          <FormInput
            label={isDelivered ? 'Describe Complaint / Issue' : 'Reason for Request'}
            placeholder="Share details so the admin can assist quickly"
            multiline
            value={reqReason}
            onChangeText={setReqReason}
          />
          {reqType === 'MODIFY' ? (
            <FormInput
              label="Requested Changes (Optional)"
              placeholder="e.g. Change quantity to 4 jars or move to evening slot"
              value={reqChanges}
              onChangeText={setReqChanges}
            />
          ) : null}
          <PrimaryButton
            label={isDelivered ? 'Raise Complaint' : 'Submit Request to Admin'}
            icon="send-outline"
            loading={saving}
            onPress={handleSubmitRequest}
          />
        </Card>
      ) : null}

      <ConfirmDialog
        visible={cancelVisible}
        title="Cancel Booking?"
        message="This will cancel your pending booking request."
        confirmLabel="Yes, Cancel"
        danger
        loading={saving}
        onConfirm={handleCancelPending}
        onCancel={() => setCancelVisible(false)}
      />

      <ConfirmDialog
        visible={deleteVisible}
        title="Delete Pending Booking?"
        message="This permanently removes your pending booking."
        confirmLabel="Delete"
        danger
        loading={saving}
        onConfirm={handleDeletePending}
        onCancel={() => setDeleteVisible(false)}
      />
    </ScreenContainer>
  );
}
